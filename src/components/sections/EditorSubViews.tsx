import React, { useMemo, useState } from 'react';
import {
  Chapter,
  CharacterItem,
  ConnectionView,
  EditorTab,
  GlossaryEntry,
  NANTO_COLORS,
  NantoData,
  Project,
  RELATION_TYPES,
  SectionId,
  WORLD_FOLDERS,
  WritingMode,
} from '../../types/nanto';
import {
  analyzeNarrativeReadOnly,
  projectWordCount,
} from '../../lib/nantoUtils';
import { AIReviewPanel } from './AIReviewPanel';
import { ComicReadStrip } from './ComicManhwaView';

/* ---------- 1. MODO LECTURA ---------- */
export const ReadView: React.FC<{
  chapter: Chapter;
  fontSize: number;
  initialMode?: WritingMode;
  characters?: CharacterItem[];
  onBack: () => void;
}> = ({ chapter, fontSize, initialMode = 'texto', characters = [], onBack }) => {
  const [readMode, setReadMode] = useState<WritingMode>(initialMode);
  const blocks = chapter.b?.length ? chapter.b : [{ t: chapter.x }];

  const renderInline = (text: string) =>
    text.split(/(\*\*[^*]+\*\*|_[^_]+_)/).map((part, idx) => {
      if (/^\*\*.+\*\*$/.test(part)) {
        return <strong key={idx}>{part.slice(2, -2)}</strong>;
      }
      if (/^_.+_$/.test(part)) {
        return <em key={idx}>{part.slice(1, -1)}</em>;
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });

  return (
    <div className="flex flex-col gap-5 max-w-2xl mx-auto w-full py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
        >
          ← Seguir escribiendo
        </button>

        <div
          role="tablist"
          aria-label="Formato de lectura"
          className="inline-flex gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs"
        >
          {(
            [
              ['texto', 'Novela'],
              ['manhwa_texto', 'Manhwa texto'],
              ['manhwa_imagen', 'Viñetas'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={readMode === id}
              onClick={() => setReadMode(id)}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${
                readMode === id
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <h2 className="font-headline text-3xl sm:text-4xl text-center font-medium">
        {chapter.t || 'Sin título'}
      </h2>

      {readMode === 'texto' ? (
        <div className="flex flex-col gap-4">
          {blocks.map((block, idx) => {
            if (block.img) {
              return (
                <figure key={idx} className="flex flex-col items-center gap-1.5">
                  <img
                    src={block.img}
                    alt={block.caption || 'Imagen del capítulo'}
                    className="max-w-full self-center rounded-lg"
                  />
                  {block.caption && (
                    <figcaption className="text-xs italic text-light-on-surface-variant dark:text-dark-on-surface-variant font-headline">
                      {block.caption}
                    </figcaption>
                  )}
                </figure>
              );
            }
            if (block.sfx && !block.t) {
              return (
                <p
                  key={idx}
                  className="text-center font-black italic uppercase tracking-widest text-xl text-light-primary dark:text-accent-gold py-2"
                >
                  {block.sfx}
                </p>
              );
            }
            const raw = block.t || '';
            const isHeading = raw.startsWith('# ');
            const text = isHeading ? raw.slice(2) : raw;
            const alignClass =
              block.al === 'center'
                ? 'text-center'
                : block.al === 'right'
                  ? 'text-right'
                  : block.al === 'justify'
                    ? 'text-justify'
                    : 'text-left';

            return (
              <p
                key={idx}
                style={{
                  fontSize: isHeading ? undefined : `${fontSize}px`,
                  textIndent: block.ind ? '2em' : undefined,
                }}
                className={`font-headline whitespace-pre-wrap leading-relaxed ${alignClass} ${
                  isHeading ? 'text-2xl font-semibold mt-2' : ''
                } ${
                  block.w
                    ? 'pl-4 py-1 rounded-r bg-light-surface-container-low/70 dark:bg-dark-surface-container-low/70'
                    : ''
                }`}
              >
                {block.w && (
                  <span className="block font-label text-xs font-semibold text-light-primary dark:text-accent-gold mb-0.5">
                    {block.w}
                  </span>
                )}
                {renderInline(text)}
              </p>
            );
          })}
        </div>
      ) : (
        <ComicReadStrip
          blocks={blocks}
          characters={characters}
          variant={readMode}
          fontSize={fontSize}
        />
      )}
    </div>
  );
};

/* ---------- 2. HISTORIA (EXPORTAR / IMPORTAR # ) ---------- */
export const StoryView: React.FC<{
  project: Project;
  onSelectTab: (tab: EditorTab) => void;
  onUpdateProject: (patch: Partial<Project>) => void;
  onImportChapters: (markdown: string) => number;
}> = ({ project, onSelectTab, onUpdateProject, onImportChapters }) => {
  const [box, setBox] = useState('');
  const [msg, setMsg] = useState('');
  const total = projectWordCount(project);

  const handleExport = async () => {
    const text = project.c
      .map((ch, i) => `# ${ch.t || `Capítulo ${i + 1}`}\n${ch.x}`)
      .join('\n\n');
    setBox(text);
    try {
      await navigator.clipboard.writeText(text);
      setMsg('Historia copiada al portapapeles.');
    } catch {
      setMsg('Copia el texto desde el cuadro.');
    }
  };

  const handleDownloadMd = () => {
    const text = project.c
      .map((ch, i) => `# ${ch.t || `Capítulo ${i + 1}`}\n\n${ch.x}`)
      .join('\n\n---\n\n');
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (project.t || 'obra')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '');
    a.href = url;
    a.download = `${slug || 'obra'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg('Archivo Markdown descargado.');
  };

  const handleImport = () => {
    const count = onImportChapters(box);
    if (count === 0) {
      setMsg('Pega texto con encabezados que empiecen con "# ".');
      return;
    }
    setBox('');
    setMsg(`${count} ${count === 1 ? 'capítulo importado' : 'capítulos importados'}.`);
  };

  return (
    <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full">
      {project.cover ? (
        <img
          src={project.cover}
          alt={`Portada de ${project.t || 'Sin título'}`}
          className="w-40 self-center rounded-lg shadow-lg border border-light-outline-variant dark:border-dark-outline-variant"
        />
      ) : (
        <div className="w-40 h-56 self-center rounded-lg bg-gradient-to-br from-accent-gold to-[#9C8FD6] flex items-center justify-center text-black font-headline text-xl font-medium p-4 text-center shadow">
          {project.t || 'Sin título'}
        </div>
      )}

      <div className="text-center">
        <h2 className="font-headline text-3xl font-medium">
          {project.t || 'Sin título'}
        </h2>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums mt-1">
          {project.c.length} capítulos · {total.toLocaleString('es')} palabras ·
          aprox. {Math.ceil(total / 250)} páginas · {project.st || 'En progreso'}
        </p>
      </div>

      <div className="flex flex-wrap gap-2 justify-center">
        {(['Escribir', 'Capítulos', 'Obra', 'Mundo'] as EditorTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onSelectTab(t)}
            className="px-3.5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleExport}
          className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
        >
          Exportar (copiar texto)
        </button>
        <button
          type="button"
          onClick={handleDownloadMd}
          className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
        >
          Descargar .md
        </button>
      </div>

      <textarea
        rows={5}
        value={box}
        onChange={(e) => setBox(e.target.value)}
        placeholder="Para importar, pega aquí. Cada línea que empiece con # abre un capítulo."
        className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleImport}
          className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
        >
          Importar capítulos
        </button>
        {msg && (
          <span
            role="status"
            className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            {msg}
          </span>
        )}
      </div>

      <label className="flex flex-col gap-1.5 pt-2">
        <span className="text-sm font-medium">
          Canciones de la historia (títulos o enlaces)
        </span>
        <textarea
          rows={4}
          value={project.songs || ''}
          onChange={(e) => onUpdateProject({ songs: e.target.value })}
          className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
        />
      </label>
    </div>
  );
};

/* ---------- 3. EL MUNDO (10 CARPETAS DE COLORES) ---------- */
export const WorldFoldersView: React.FC<{
  project: Project;
  onUpdateProject: (patch: Partial<Project>) => void;
  onSelectTab: (tab: EditorTab) => void;
  onNavigate: (section: SectionId) => void;
}> = ({ project, onUpdateProject, onSelectTab, onNavigate }) => {
  const [activeFolder, setActiveFolder] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);

  if (activeFolder) {
    const items = project.w?.[activeFolder] || [];
    const setItems = (next: Array<{ n: string; d: string }>) => {
      onUpdateProject({
        w: {
          ...(project.w || {}),
          [activeFolder]: next,
        },
      });
    };

    return (
      <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveFolder(null);
              setConfirmDel(null);
            }}
            className="px-3.5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-sm"
          >
            ← Carpetas
          </button>
          <button
            type="button"
            onClick={() => setItems([...items, { n: '', d: '' }])}
            className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
          >
            + Añadir
          </button>
        </div>

        <h2 className="font-headline text-3xl font-medium">{activeFolder}</h2>

        {items.length === 0 ? (
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Aún no hay elementos en {activeFolder.toLowerCase()}.
          </p>
        ) : (
          items.map((item, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3"
            >
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Nombre
                </span>
                <input
                  type="text"
                  value={item.n}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx] = { ...item, n: e.target.value };
                    setItems(copy);
                  }}
                  className="w-full rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Detalles
                </span>
                <textarea
                  rows={3}
                  value={item.d}
                  onChange={(e) => {
                    const copy = [...items];
                    copy[idx] = { ...item, d: e.target.value };
                    setItems(copy);
                  }}
                  className="w-full rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  if (confirmDel !== idx) {
                    setConfirmDel(idx);
                    return;
                  }
                  setConfirmDel(null);
                  setItems(items.filter((_, i) => i !== idx));
                }}
                onBlur={() => {
                  if (confirmDel === idx) setConfirmDel(null);
                }}
                className="self-start text-xs underline text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                {confirmDel === idx ? 'Toca otra vez para eliminar' : 'Eliminar'}
              </button>
            </div>
          ))
        )}
      </div>
    );
  }

  const handleOpenFolder = (folder: string) => {
    if (folder === 'Personajes') return onNavigate('personajes');
    if (folder === 'Lugares') return onNavigate('universos');
    if (folder === 'Glosario') return onSelectTab('Glosario');
    if (folder === 'Conexiones') return onSelectTab('Conexiones');
    setActiveFolder(folder);
  };

  return (
    <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full">
      <h2 className="font-headline text-3xl font-medium">El mundo</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {WORLD_FOLDERS.map((folder, i) => {
          const count = project.w?.[folder]?.length;
          return (
            <button
              key={folder}
              type="button"
              onClick={() => handleOpenFolder(folder)}
              style={{ backgroundColor: NANTO_COLORS[i % NANTO_COLORS.length] }}
              className="h-24 p-3 rounded-lg rounded-tl-none border-t-8 border-black/25 text-black font-medium text-sm flex flex-col justify-between text-left hover:opacity-95 transition-opacity"
            >
              <span>{folder}</span>
              {typeof count === 'number' && count > 0 && (
                <span className="text-xs font-mono opacity-75 tabular-nums">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ---------- 4. CONEXIONES (MAPA SEMÁNTICO / ÁRBOL / ROMANCE) ---------- */
export const ConnectionsView: React.FC<{
  data: NantoData;
  project: Project;
  onUpdateProject: (patch: Partial<Project>) => void;
  onNavigate: (section: SectionId) => void;
  onOpenCharacter?: (name: string) => void;
}> = ({ data, project, onUpdateProject, onNavigate, onOpenCharacter }) => {
  const [view, setView] = useState<ConnectionView>('Mapa');
  const [customPositions, setCustomPositions] = useState<
    Record<string, [number, number]>
  >({});
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [relationInput, setRelationInput] = useState<string>(RELATION_TYPES[0]);

  const charMap = useMemo(() => {
    const map = new Map<string, { rol?: string; color?: string }>();
    data.x.personajes.forEach((c) => {
      if (c.v?.Nombre?.trim()) {
        map.set(c.v.Nombre.trim(), { rol: c.rol, color: c.color });
      }
    });
    return map;
  }, [data.x.personajes]);

  const worldMap = useMemo(() => {
    const map = new Map<string, { tipo?: string }>();
    data.x.universos.forEach((u) => {
      if (u[0]?.trim()) {
        map.set(u[0].trim(), { tipo: u[1] });
      }
    });
    return map;
  }, [data.x.universos]);

  const names = useMemo(
    () =>
      Array.from(
        new Set([...Array.from(charMap.keys()), ...Array.from(worldMap.keys())])
      ),
    [charMap, worldMap]
  );

  const [first, setFirst] = useState(names[0] || '');
  const [second, setSecond] = useState(names[1] || names[0] || '');

  const effectiveFirst = names.includes(first) ? first : names[0] || '';
  const effectiveSecond = names.includes(second)
    ? second
    : names[1] || names[0] || '';

  const links = project.links || [];
  const visibleLinks = links.filter(
    (l) =>
      view === 'Mapa' ||
      (view === 'Romance'
        ? l[2] === 'Romance'
        : l[2] === 'Es padre o madre de')
  );

  const nodes = Array.from(new Set(visibleLinks.flatMap((l) => [l[0], l[1]])));
  const getPos = (name: string): [number, number] => {
    if (customPositions[name]) return customPositions[name];
    const idx = nodes.indexOf(name);
    if (nodes.length > 2 && idx === 0) return [240, 190];
    const outerCount = nodes.length > 2 ? nodes.length - 1 : nodes.length;
    const outerIdx = nodes.length > 2 ? idx - 1 : idx;
    const angle =
      (outerIdx / Math.max(1, outerCount)) * 2 * Math.PI - Math.PI / 2;
    return [240 + 150 * Math.cos(angle), 190 + 125 * Math.sin(angle)];
  };

  const startDragSvgNode = (
    e: React.PointerEvent<SVGGElement>,
    name: string
  ) => {
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg) return;
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const rect = svg.getBoundingClientRect();

    const onMove = (ev: PointerEvent) => {
      const x = Math.max(
        52,
        Math.min(428, ((ev.clientX - rect.left) / rect.width) * 480)
      );
      const y = Math.max(
        34,
        Math.min(346, ((ev.clientY - rect.top) / rect.height) * 380)
      );
      setCustomPositions((prev) => ({ ...prev, [name]: [x, y] }));
    };

    const onUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
      setSelectedNode(name);
    };

    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  };

  const renderTreeNode = (
    name: string,
    seen: string[],
    key: string
  ): React.ReactNode => (
    <li key={key} className="mt-2">
      <span className="inline-block px-3 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-sm">
        {name}
      </span>
      {!seen.includes(name) && (
        <ul className="ml-5 pl-3 border-l border-accent-gold">
          {visibleLinks
            .filter((l) => l[0] === name)
            .map((l, i) =>
              renderTreeNode(l[1], [...seen, name], `${key}-${l[1]}-${i}`)
            )}
        </ul>
      )}
    </li>
  );

  const roots = Array.from(new Set(visibleLinks.map((l) => l[0]))).filter(
    (n) => !visibleLinks.some((l) => l[1] === n)
  );

  const selectedIsChar = selectedNode ? charMap.has(selectedNode) : false;
  const selectedIsWorld = selectedNode ? worldMap.has(selectedNode) : false;

  return (
    <div className="flex flex-col gap-4 max-w-3xl mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-headline text-3xl font-medium">Conexiones</h2>
        <div className="flex gap-2">
          {(['Mapa', 'Árbol', 'Romance'] as ConnectionView[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                view === v
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {visibleLinks.length === 0 ? (
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Todavía no hay conexiones en esta vista.
        </p>
      ) : view === 'Árbol' ? (
        <ul>
          {(roots.length ? roots : [visibleLinks[0][0]]).map((r, i) =>
            renderTreeNode(r, [], `root-${r}-${i}`)
          )}
        </ul>
      ) : (
        <div className="flex flex-col gap-3">
          <svg
            viewBox="0 0 480 380"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(216, 197, 106, 0.22) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
            className="w-full rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-[#0B0C10] fill-current select-none"
          >
            {visibleLinks.map((l, idx) => {
              const [x1, y1] = getPos(l[0]);
              const [x2, y2] = getPos(l[1]);
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              const stroke =
                l[2] === 'Romance'
                  ? '#D98C8C'
                  : l[2] === 'Rivales'
                    ? '#D9A15B'
                    : l[2] === 'Familia' || l[2] === 'Es padre o madre de'
                      ? '#7FB8A4'
                      : '#9C8FD6';
              const labelW = Math.max(44, l[2].length * 5.8 + 14);
              return (
                <g key={idx}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={stroke}
                    strokeWidth={2}
                  />
                  <rect
                    x={mx - labelW / 2}
                    y={my - 9}
                    width={labelW}
                    height={18}
                    rx={5}
                    className="fill-light-background dark:fill-[#121318]"
                    stroke={stroke}
                    strokeOpacity={0.6}
                    strokeWidth={1}
                  />
                  <text
                    x={mx}
                    y={my}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={9.5}
                  >
                    {l[2]}
                  </text>
                </g>
              );
            })}
            {nodes.map((n) => {
              const [cx, cy] = getPos(n);
              const color = charMap.get(n)?.color || '#D8C56A';
              const isSel = selectedNode === n;
              const pillW = Math.max(76, Math.min(130, n.length * 7.2 + 24));
              return (
                <g
                  key={n}
                  onPointerDown={(e) => startDragSvgNode(e, n)}
                  style={{ touchAction: 'none' }}
                  className="cursor-grab active:cursor-grabbing"
                >
                  <rect
                    x={cx - pillW / 2}
                    y={cy - 18}
                    width={pillW}
                    height={36}
                    rx={18}
                    className="fill-light-surface-container-low dark:fill-dark-surface-container"
                    stroke={color}
                    strokeWidth={isSel ? 3 : 2}
                  />
                  <text
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={11.5}
                    fontWeight={600}
                  >
                    {n.length > 16 ? `${n.slice(0, 15)}…` : n}
                  </text>
                </g>
              );
            })}
          </svg>

          {selectedNode && (
            <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-headline text-lg font-medium truncate">
                  {selectedNode}
                </div>
                <div className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {selectedIsChar
                    ? `Personaje${charMap.get(selectedNode)?.rol ? ` · ${charMap.get(selectedNode)?.rol}` : ''}`
                    : selectedIsWorld
                      ? `Universo${worldMap.get(selectedNode)?.tipo ? ` · ${worldMap.get(selectedNode)?.tipo}` : ''}`
                      : 'Nodo conectado'}
                </div>
              </div>
              {(selectedIsChar || selectedIsWorld) && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedIsChar && onOpenCharacter) {
                      onOpenCharacter(selectedNode);
                    } else {
                      onNavigate(selectedIsChar ? 'personajes' : 'universos');
                    }
                  }}
                  className="px-4 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium shrink-0"
                >
                  Abrir ficha
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {names.length < 2 ? (
        <div className="p-4 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-start gap-2.5">
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Crea al menos dos personajes o lugares para conectarlos.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('personajes')}
            className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
          >
            Crear personaje
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select
            aria-label="Primero"
            value={effectiveFirst}
            onChange={(e) => setFirst(e.target.value)}
            className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm"
          >
            {names.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <input
            type="text"
            list="nanto-relation-presets"
            aria-label="Tipo de relación"
            value={relationInput}
            onChange={(e) => setRelationInput(e.target.value)}
            placeholder="Relación personalizada…"
            className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm"
          />
          <datalist id="nanto-relation-presets">
            {RELATION_TYPES.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
          <select
            aria-label="Segundo"
            value={effectiveSecond}
            onChange={(e) => setSecond(e.target.value)}
            className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm"
          >
            {names.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const rel = relationInput.trim() || RELATION_TYPES[0];
              if (
                !effectiveFirst ||
                !effectiveSecond ||
                effectiveFirst === effectiveSecond
              ) {
                return;
              }
              onUpdateProject({
                links: [...links, [effectiveFirst, effectiveSecond, rel]],
              });
            }}
            className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
          >
            Conectar
          </button>
        </div>
      )}

      {visibleLinks.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {visibleLinks.map((l, idx) => (
            <button
              key={`${l[0]}-${l[1]}-${l[2]}-${idx}`}
              type="button"
              onClick={() => {
                const origIdx = links.indexOf(l);
                if (origIdx >= 0) {
                  onUpdateProject({
                    links: links.filter((_, i) => i !== origIdx),
                  });
                }
              }}
              className="flex items-center justify-between text-left px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
            >
              <span>
                {l[0]} · {l[2]} · {l[1]}
              </span>
              <span className="text-xs opacity-60">✕</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/* ---------- 5. GLOSARIO (ESTANTE DE LIBROS) ---------- */
export const GlossaryView: React.FC<{
  project: Project;
  onUpdateProject: (patch: Partial<Project>) => void;
}> = ({ project, onUpdateProject }) => {
  const glossary = project.gl || [];
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  const selected: GlossaryEntry | null =
    selectedIdx !== null && glossary[selectedIdx] ? glossary[selectedIdx] : null;

  if (selected && selectedIdx !== null) {
    const updateEntry = (patch: Partial<GlossaryEntry>) => {
      const next = [...glossary];
      next[selectedIdx] = { ...selected, ...patch };
      onUpdateProject({ gl: next });
    };

    return (
      <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full">
        <button
          type="button"
          onClick={() => {
            setSelectedIdx(null);
            setConfirmDel(false);
          }}
          className="self-start px-3.5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-sm"
        >
          ← Volver al estante
        </button>

        <div className="flex flex-col gap-3 p-6 rounded-r-2xl border border-[#8B6B47]/40 bg-[#F7F0DC] text-black">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium opacity-75">Término</span>
            <input
              type="text"
              value={selected.w}
              onChange={(e) => updateEntry({ w: e.target.value })}
              className="w-full rounded-lg bg-white/60 border border-black/20 px-3 py-2 text-base font-headline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium opacity-75">Significado</span>
            <textarea
              rows={8}
              value={selected.def}
              onChange={(e) => updateEntry({ def: e.target.value })}
              className="w-full rounded-lg bg-white/60 border border-black/20 px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              if (!confirmDel) {
                setConfirmDel(true);
                return;
              }
              onUpdateProject({
                gl: glossary.filter((_, i) => i !== selectedIdx),
              });
              setSelectedIdx(null);
              setConfirmDel(false);
            }}
            onBlur={() => setConfirmDel(false)}
            className="self-start text-xs underline opacity-80"
          >
            {confirmDel ? 'Toca otra vez para eliminar' : 'Eliminar término'}
          </button>
        </div>
      </div>
    );
  }

  const indexed = glossary
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => (a.entry.w || '').localeCompare(b.entry.w || '', 'es'));

  const letters = Array.from(
    new Set(indexed.map(({ entry }) => (entry.w || '?')[0].toUpperCase()))
  );

  return (
    <div className="flex flex-col gap-5 max-w-2xl mx-auto w-full">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-headline text-3xl font-medium">Glosario</h2>
        <button
          type="button"
          onClick={() => {
            const next = [...glossary, { w: '', def: '' }];
            onUpdateProject({ gl: next });
            setSelectedIdx(next.length - 1);
          }}
          className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
        >
          + Nuevo término
        </button>
      </div>

      {letters.length === 0 ? (
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Añade términos inventados, conceptos o lugares clave para construir tu
          estante de glosario.
        </p>
      ) : (
        letters.map((letter) => (
          <div key={letter} className="flex flex-col gap-2">
            <div className="font-headline text-2xl font-medium">{letter}</div>
            <div className="flex items-end gap-1.5 flex-wrap px-2 border-b-8 border-[#8B6B47] rounded-sm">
              {indexed
                .filter(
                  ({ entry }) => (entry.w || '?')[0].toUpperCase() === letter
                )
                .map(({ entry, idx }, i) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    style={{
                      height: `${130 + (i % 3) * 14}px`,
                      backgroundColor:
                        NANTO_COLORS[(letter.charCodeAt(0) + i) % NANTO_COLORS.length],
                    }}
                    className="nanto-spine w-11 py-3 rounded-t-md overflow-hidden text-black font-headline text-sm border-y-4 border-black/25 hover:-translate-y-0.5 transition-transform"
                  >
                    {entry.w || 'Sin nombre'}
                  </button>
                ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

/* ---------- 6. REVISOR NARRATIVO LOCAL (SOLO LECTURA) ---------- */
export const ReviewReadOnlyView: React.FC<{
  chapterTitle: string;
  text: string;
}> = ({ chapterTitle, text }) => {
  const report = useMemo(() => analyzeNarrativeReadOnly(text), [text]);

  return (
    <div className="flex flex-col gap-5 max-w-2xl mx-auto w-full">
      <div>
        <h2 className="font-headline text-3xl font-medium">
          Revisión (Solo lectura)
        </h2>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
          Análisis de «{chapterTitle || 'Sin título'}». Tu manuscrito nunca se
          modifica automáticamente.
        </p>
      </div>

      {/* Métricas reales */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Palabras', value: report.totalWords },
          { label: 'Caracteres', value: report.totalChars },
          { label: 'Oraciones', value: report.sentenceCount },
          { label: 'Media pal./oración', value: report.avgSentenceWords },
        ].map((stat) => (
          <div
            key={stat.label}
            className="p-3.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low"
          >
            <div className="font-mono text-xl font-medium tabular-nums">
              {stat.value.toLocaleString('es')}
            </div>
            <div className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* Palabras consecutivas */}
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          Palabras repetidas seguidas ({report.consecutive.length})
        </h3>
        {report.consecutive.length === 0 ? (
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No se detectaron palabras duplicadas consecutivas.
          </p>
        ) : (
          report.consecutive.map((item, idx) => (
            <div
              key={idx}
              className="p-3 rounded-lg border border-warning/50 bg-light-surface-container-low dark:bg-dark-surface-container-low text-sm"
            >
              <span className="font-medium text-warning">«{item.word}»</span>{' '}
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                …{item.snippet}…
              </span>
            </div>
          ))
        )}
      </section>

      {/* Repeticiones cercanas */}
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          Repeticiones cercanas (en ≤ 12 palabras)
        </h3>
        {report.nearRepeats.length === 0 ? (
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No hay ecos cercanos destacados.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {report.nearRepeats.map((item) => (
              <div
                key={item.word}
                className="p-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-sm flex justify-between"
              >
                <span>«{item.word}»</span>
                <span className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  a {item.distance} pal.
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Palabras frecuentes (3 o más veces) */}
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          Palabras repetidas 3 veces o más
        </h3>
        {report.frequent.length === 0 ? (
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No hay palabras de 4+ letras repetidas 3 veces o más.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {report.frequent.map((item) => (
              <div
                key={item.word}
                className="p-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-sm flex justify-between"
              >
                <span>«{item.word}»</span>
                <span className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {item.count} veces
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Oraciones muy largas */}
      {report.longSentences.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">
            Oraciones extensas (+38 palabras)
          </h3>
          {report.longSentences.map((s, idx) => (
            <div
              key={idx}
              className="p-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs flex flex-col gap-1"
            >
              <span className="font-mono tabular-nums text-light-primary dark:text-dark-primary">
                {s.wordCount} palabras — considera dividir para dar respiro
              </span>
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {s.preview}
              </span>
            </div>
          ))}
        </section>
      )}

      {/* Diagnóstico asistido con IA (solo lectura, opcional) */}
      <AIReviewPanel chapterTitle={chapterTitle} text={text} />
    </div>
  );
};
