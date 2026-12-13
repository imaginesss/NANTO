import React, { useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileUp,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  NantoData,
  PROJECT_TYPES,
  Project,
  WritingMode,
} from '../../types/nanto';
import { projectWordCount, validateBackupJson } from '../../lib/nantoUtils';
import {
  ImportedProjectPreview,
  importFilesToProject,
} from '../../lib/importProject';

interface LibrarySectionProps {
  data: NantoData;
  onOpenProject: (index: number) => void;
  onOpenNewProject: () => void;
  onDeleteProject: (index: number) => void;
  onRestoreBackup: (next: NantoData) => void;
  onImportProject?: (project: Project) => void;
}

export const LibrarySection: React.FC<LibrarySectionProps> = ({
  data,
  onOpenProject,
  onOpenNewProject,
  onDeleteProject,
  onRestoreBackup,
  onImportProject,
}) => {
  const [query, setQuery] = useState('');
  const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);
  const [backupText, setBackupText] = useState('');
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [backupMessage, setBackupMessage] = useState('');

  // Estado para importar obra (.txt, .md, .pdf, imágenes)
  const [importOpen, setImportOpen] = useState(false);
  const [importTitle, setImportTitle] = useState('');
  const [importCategory, setImportCategory] = useState<string>('Novela');
  const [importMode, setImportMode] = useState<WritingMode>('texto');
  const [importPreview, setImportPreview] =
    useState<ImportedProjectPreview | null>(null);
  const [importError, setImportError] = useState('');
  const [importingBusy, setImportingBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const projectImportInputRef = useRef<HTMLInputElement>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const grouped = PROJECT_TYPES.map((type) => {
    const items = data.p
      .map((project, index) => ({ project, index }))
      .filter(({ project }) => (project.k || 'Novela') === type)
      .filter(({ project }) => {
        if (!normalizedQuery) return true;
        return (
          (project.t || '').toLowerCase().includes(normalizedQuery) ||
          (project.g || '').toLowerCase().includes(normalizedQuery) ||
          (project.tags || '').toLowerCase().includes(normalizedQuery)
        );
      });
    return { type, items };
  }).filter((g) => g.items.length > 0);

  const handleCopyBackup = async () => {
    const serialized = JSON.stringify(data);
    setBackupText(serialized);
    setConfirmRestore(false);
    try {
      await navigator.clipboard.writeText(serialized);
      setBackupMessage('Respaldo copiado al portapapeles.');
    } catch {
      setBackupMessage('Copia manualmente el texto del cuadro.');
    }
  };

  const handleDownloadJson = () => {
    const serialized = JSON.stringify(data, null, 2);
    const blob = new Blob([serialized], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `nanto-respaldo-${dateStamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage('Archivo de respaldo descargado.');
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBackupText(reader.result);
        setConfirmRestore(false);
        setBackupMessage(
          'Archivo cargado en el cuadro. Pulsa "Restaurar respaldo" para confirmar.'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRestore = () => {
    const parsed = validateBackupJson(backupText);
    if (!parsed) {
      setConfirmRestore(false);
      setBackupMessage('Ese texto no es un respaldo válido de NANTO.');
      return;
    }
    if (!confirmRestore) {
      setConfirmRestore(true);
      setBackupMessage(
        'Esto reemplazará tus datos actuales. Pulsa otra vez para confirmar.'
      );
      return;
    }
    onRestoreBackup(parsed);
    setConfirmRestore(false);
    setBackupMessage('Respaldo restaurado correctamente.');
  };

  const handleSelectImportFiles = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    setImportError('');
    setImportingBusy(true);
    try {
      const preview = await importFilesToProject(selected);
      setImportPreview(preview);
      setImportTitle(preview.project.t);
      const nextCat = preview.project.k || 'Novela';
      setImportCategory(nextCat);
      setImportMode(preview.project.mode || 'texto');
    } catch (err) {
      setImportPreview(null);
      setImportError(
        err instanceof Error ? err.message : 'No se pudo procesar el archivo.'
      );
    } finally {
      setImportingBusy(false);
    }
  };

  const handleConfirmImport = () => {
    if (!importPreview) return;
    const finalTitle =
      importTitle.trim() || importPreview.project.t || 'Obra importada';
    const finalProject: Project = {
      ...importPreview.project,
      t: finalTitle,
      k: importCategory,
      mode: importMode,
      c: importPreview.project.c.map((ch) => ({
        ...ch,
        mode: importMode,
      })),
    };

    if (onImportProject) {
      onImportProject(finalProject);
    } else {
      const nextProjects = [...data.p, finalProject];
      onRestoreBackup({
        ...data,
        p: nextProjects,
        cur: nextProjects.length - 1,
        ch: 0,
      });
    }

    setImportOpen(false);
    setImportPreview(null);
    setImportTitle('');
    setImportError('');
    setBackupMessage(`Obra «${finalTitle}» importada en tu biblioteca.`);
  };

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-3xl sm:text-4xl font-medium">
            Biblioteca
          </h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums">
            {data.p.length} {data.p.length === 1 ? 'obra' : 'obras'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setImportError('');
              setImportPreview(null);
              setImportTitle('');
              setImportOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-sm font-medium hover:border-accent-gold transition-colors"
          >
            <FileUp className="w-4 h-4" />
            <span>Importar obra</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewProject}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva obra</span>
          </button>
        </div>
      </div>

      {data.p.length > 0 && (
        <label className="relative block">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por título, género o etiquetas…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
          />
        </label>
      )}

      {/* Listado agrupado por tipo */}
      {data.p.length === 0 ? (
        <div className="p-8 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-center flex flex-col items-center gap-3">
          <p className="font-headline text-xl">Tu biblioteca está vacía</p>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            Crea tu primera novela, cuento, guion o cómic, importa un archivo
            TXT/PDF/imágenes, o restaura un respaldo JSON.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onOpenNewProject}
              className="px-5 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
            >
              Crear mi primera obra
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="px-5 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-sm font-medium"
            >
              Importar archivo
            </button>
          </div>
        </div>
      ) : grouped.length === 0 ? (
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          No hay obras que coincidan con «{query}».
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          {grouped.map(({ type, items }) => (
            <section key={type} className="flex flex-col gap-2.5">
              <h2 className="font-headline text-2xl font-medium">{type}</h2>
              <div className="flex flex-col gap-2.5">
                {items.map(({ project, index }) => {
                  const words = projectWordCount(project);
                  const isCurrent = index === data.cur;
                  const confirming = confirmDeleteIdx === index;
                  return (
                    <div
                      key={index}
                      className={`rounded-xl border p-4 flex items-center justify-between gap-4 transition-colors ${
                        isCurrent
                          ? 'border-accent-gold bg-light-surface-container dark:bg-dark-surface-container'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenProject(index)}
                        className="flex items-center gap-3.5 min-w-0 flex-1 text-left"
                      >
                        {project.cover ? (
                          <img
                            src={project.cover}
                            alt={`Portada de ${project.t || 'Sin título'}`}
                            className="w-11 h-14 rounded object-cover shrink-0 border border-light-outline-variant dark:border-dark-outline-variant"
                          />
                        ) : (
                          <div className="w-11 h-14 rounded shrink-0 bg-gradient-to-br from-accent-gold to-[#9C8FD6] flex items-center justify-center text-black font-headline text-lg font-semibold">
                            {(project.t || 'N')[0].toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-headline text-xl font-medium truncate">
                            {project.t || 'Sin título'}
                          </div>
                          <div className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums truncate">
                            {project.c.length} cap. · {words.toLocaleString('es')}{' '}
                            palabras · {project.st || 'En progreso'}
                            {project.g ? ` · ${project.g}` : ''}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!confirming) {
                            setConfirmDeleteIdx(index);
                            return;
                          }
                          setConfirmDeleteIdx(null);
                          onDeleteProject(index);
                        }}
                        onBlur={() => {
                          if (confirming) setConfirmDeleteIdx(null);
                        }}
                        aria-label={`Eliminar ${project.t || 'obra'}`}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                          confirming
                            ? 'bg-red-600 text-white'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{confirming ? '¿Confirmar?' : 'Eliminar'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Respaldo JSON compatible con nanto-datos original */}
      <section className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-3">
        <div>
          <h2 className="font-title text-base font-semibold">
            Copia de seguridad (JSON compatible con NANTO)
          </h2>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            Exporta o restaura tus obras, personajes, universos y notas en el
            mismo formato <span className="font-mono">nanto-datos</span> de la
            versión HTML anterior.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar respaldo</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar .json</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Cargar archivo .json</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleUploadFile}
            className="hidden"
          />
        </div>

        <textarea
          rows={3}
          value={backupText}
          onChange={(e) => {
            setBackupText(e.target.value);
            setConfirmRestore(false);
          }}
          placeholder="Pega aquí tu respaldo JSON de NANTO para restaurar…"
          className="w-full rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant p-3 font-mono text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleRestore}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              confirmRestore
                ? 'bg-red-600 text-white'
                : 'bg-light-surface-container-high dark:bg-dark-surface-container-high hover:opacity-90'
            }`}
          >
            {confirmRestore ? 'Confirmar restauración' : 'Restaurar respaldo'}
          </button>
          {backupMessage && (
            <span
              role="status"
              className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              {backupMessage}
            </span>
          )}
        </div>
      </section>

      {/* Modal de importación de obra (.txt, .md, .pdf, imágenes) */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container p-5 sm:p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-2xl font-medium">
                Importar obra
              </h2>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="p-1.5 rounded-full hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Elige un archivo <strong>.txt</strong> o <strong>.md</strong>{' '}
              (detecta capítulos automáticamente), un <strong>.pdf</strong> o una o
              varias <strong>imágenes</strong> (.png, .jpg, .webp) para crear
              viñetas.
            </p>

            <input
              ref={projectImportInputRef}
              type="file"
              multiple
              accept=".txt,.md,.pdf,image/png,image/jpeg,image/webp,text/plain,text/markdown,application/pdf"
              onChange={(e) => void handleSelectImportFiles(e)}
              className="hidden"
            />

            <button
              type="button"
              disabled={importingBusy}
              onClick={() => projectImportInputRef.current?.click()}
              className="w-full py-3 px-4 rounded-2xl border border-dashed border-accent-gold/70 bg-accent-gold/10 text-xs font-semibold hover:bg-accent-gold/15 transition-colors"
            >
              {importingBusy
                ? 'Procesando archivo…'
                : 'Seleccionar archivo(s) para importar'}
            </button>

            {importError && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {importError}
              </p>
            )}

            {importPreview && (
              <div className="flex flex-col gap-3 text-xs rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface p-3.5">
                <div className="text-[11px] font-mono text-accent-gold">
                  Origen: {importPreview.sourceLabel} ·{' '}
                  {importPreview.project.c.length}{' '}
                  {importPreview.project.c.length === 1
                    ? 'capítulo'
                    : 'capítulos'}
                </div>

                {importPreview.warning && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5">
                    {importPreview.warning}
                  </p>
                )}

                <label className="flex flex-col gap-1">
                  <span>Título de la obra</span>
                  <input
                    type="text"
                    value={importTitle}
                    onChange={(e) => setImportTitle(e.target.value)}
                    className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container-low px-3 py-2 text-xs"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span>Tipo de obra</span>
                    <select
                      value={importCategory}
                      onChange={(e) => setImportCategory(e.target.value)}
                      className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container-low px-3 py-2 text-xs"
                    >
                      {PROJECT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span>Modo de lectura/edición</span>
                    <select
                      value={importMode}
                      onChange={(e) =>
                        setImportMode(e.target.value as WritingMode)
                      }
                      className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container-low px-3 py-2 text-xs"
                    >
                      <option value="texto">Texto clásico</option>
                      <option value="manhwa_texto">Manhwa texto</option>
                      <option value="manhwa_imagen">Manhwa ilustrado</option>
                    </select>
                  </label>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!importPreview || importingBusy}
                onClick={handleConfirmImport}
                className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold disabled:opacity-40"
              >
                Añadir a la biblioteca
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
