import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Eye,
  EyeOff,
  FileDiff,
  FlaskConical,
  GitCompare,
  HelpCircle,
  Link2,
  List,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CanonEntry,
  CanonStatus,
  ChapterSnapshot,
  CharacterItem,
  ClueKind,
  ClueStatus,
  DetectiveClue,
  DetectiveLink,
  EditorTab,
  Project,
  ProjectAdvancedMeta,
} from '../../types/nanto';
import { countWords } from '../../lib/nantoUtils';

function makeAdvId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

const CANON_META: Record<
  CanonStatus,
  { label: string; color: string; border: string; icon: React.ReactNode }
> = {
  canon: {
    label: 'Canónico',
    color: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/40',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  provisional: {
    label: 'Provisional',
    color: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/40',
    icon: <HelpCircle className="w-3.5 h-3.5" />,
  },
  descartado: {
    label: 'Descartado',
    color: 'text-zinc-500 dark:text-zinc-400',
    border: 'border-zinc-500/35',
    icon: <Archive className="w-3.5 h-3.5" />,
  },
  secreto: {
    label: 'Secreto',
    color: 'text-purple-600 dark:text-purple-400',
    border: 'border-purple-500/40',
    icon: <Lock className="w-3.5 h-3.5" />,
  },
};

const CANON_CATEGORIES: CanonEntry['category'][] = [
  'Hecho',
  'Regla',
  'Personaje',
  'Lugar',
  'Evento',
  'Objeto',
];

const AdvancedNavBar: React.FC<{
  active: 'Canon' | 'Laboratorio' | 'Detective';
  onChangeTab: (tab: EditorTab) => void;
}> = ({ active, onChangeTab }) => (
  <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant self-start text-xs">
    {(
      [
        ['Canon', 'Sistema de Canon', <ShieldCheck key="c" className="w-3.5 h-3.5" />],
        ['Laboratorio', 'Laboratorio', <FlaskConical key="l" className="w-3.5 h-3.5" />],
        ['Detective', 'Modo Detective', <Search key="d" className="w-3.5 h-3.5" />],
      ] as const
    ).map(([id, label, icon]) => (
      <button
        key={id}
        type="button"
        onClick={() => onChangeTab(id)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
          active === id
            ? 'bg-accent-gold text-light-on-primary-container'
            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
        }`}
      >
        {icon}
        {label}
      </button>
    ))}
  </div>
);

/* ==================== 1. SISTEMA DE CANON ==================== */
export const CanonView: React.FC<{
  project: Project;
  onUpdateProject: (patch: Partial<Project>) => void;
  onChangeTab: (tab: EditorTab) => void;
}> = ({ project, onUpdateProject, onChangeTab }) => {
  const adv: ProjectAdvancedMeta = project.adv || {};
  const entries = adv.canonEntries || [];
  const chapterCanon = adv.chapterCanon || {};

  const [filter, setFilter] = useState<'all' | CanonStatus>('all');
  const [queryText, setQueryText] = useState('');
  const [hideSecrets, setHideSecrets] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CanonEntry['category']>('Hecho');
  const [status, setStatus] = useState<CanonStatus>('canon');
  const [chapterRef, setChapterRef] = useState('');
  const [summary, setSummary] = useState('');
  const [notes, setNotes] = useState('');

  const patchAdv = (next: Partial<ProjectAdvancedMeta>) => {
    onUpdateProject({ adv: { ...adv, ...next } });
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const item: CanonEntry = {
      id: makeAdvId('can'),
      title: title.trim(),
      category,
      status,
      summary: summary.trim(),
      chapterRef: chapterRef.trim() || undefined,
      notes: notes.trim() || undefined,
    };
    patchAdv({ canonEntries: [item, ...entries] });
    setTitle('');
    setSummary('');
    setNotes('');
    setChapterRef('');
  };

  const updateEntryStatus = (id: string, nextStatus: CanonStatus) => {
    patchAdv({
      canonEntries: entries.map((e) =>
        e.id === id ? { ...e, status: nextStatus } : e
      ),
    });
  };

  const deleteEntry = (id: string) => {
    patchAdv({ canonEntries: entries.filter((e) => e.id !== id) });
  };

  const setChapterStatus = (idx: number, nextStatus: CanonStatus) => {
    patchAdv({
      chapterCanon: { ...chapterCanon, [String(idx)]: nextStatus },
    });
  };

  const counts = useMemo(() => {
    const c = { canon: 0, provisional: 0, descartado: 0, secreto: 0 };
    entries.forEach((e) => {
      c[e.status] = (c[e.status] || 0) + 1;
    });
    return c;
  }, [entries]);

  const visibleEntries = entries.filter((e) => {
    if (hideSecrets && e.status === 'secreto') return false;
    if (filter !== 'all' && e.status !== filter) return false;
    if (queryText.trim()) {
      const q = queryText.toLowerCase();
      return (
        e.title.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.notes || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-5 max-w-4xl mx-auto w-full pb-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-headline text-3xl font-medium">
            Sistema de Canon
          </h2>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 font-mono tabular-nums">
            {counts.canon} canónicos · {counts.provisional} provisionales ·{' '}
            {counts.descartado} descartados · {counts.secreto} secretos
          </p>
        </div>
        <AdvancedNavBar active="Canon" onChangeTab={onChangeTab} />
      </div>

      {/* Estado de canon por capítulo */}
      <section className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Estado canónico de capítulos
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {project.c.map((ch, idx) => {
            const st: CanonStatus = chapterCanon[String(idx)] || 'provisional';
            const meta = CANON_META[st];
            return (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-background dark:bg-dark-background px-3 py-2 text-xs"
              >
                <span className="truncate font-medium">
                  {idx + 1}. {ch.t || 'Sin título'}
                </span>
                <select
                  value={st}
                  onChange={(e) =>
                    setChapterStatus(idx, e.target.value as CanonStatus)
                  }
                  className={`rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-2 py-0.5 text-[11px] font-medium ${meta.color}`}
                >
                  {(Object.keys(CANON_META) as CanonStatus[]).map((k) => (
                    <option key={k} value={k}>
                      {CANON_META[k].label}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </section>

      {/* Registrar nueva ficha de canon */}
      <form
        onSubmit={handleAddEntry}
        className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3 text-xs"
      >
        <h3 className="font-semibold text-sm">Registrar hecho o regla</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            required
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. La magia exige recuerdo…"
            className="sm:col-span-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 text-xs outline-none focus:border-accent-gold"
          />
          <select
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as CanonEntry['category'])
            }
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-2 text-xs"
          >
            {CANON_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as CanonStatus)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-2 text-xs"
          >
            {(Object.keys(CANON_META) as CanonStatus[]).map((k) => (
              <option key={k} value={k}>
                {CANON_META[k].label}
              </option>
            ))}
          </select>
        </div>

        <textarea
          rows={2}
          maxLength={1500}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Definición oficial, consecuencias o detalles que no deben contradecirse…"
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 text-xs outline-none focus:border-accent-gold"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <select
              value={chapterRef}
              onChange={(e) => setChapterRef(e.target.value)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-1.5 text-xs"
            >
              <option value="">Sin capítulo asignado</option>
              {project.c.map((c, i) => (
                <option key={i} value={`Cap. ${i + 1}: ${c.t || 'Sin título'}`}>
                  Cap. {i + 1}: {c.t || 'Sin título'}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nota de continuidad o motivo de descarte (opcional)"
              className="flex-1 min-w-[180px] rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-1.5 text-xs"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Añadir al canon
          </button>
        </div>
      </form>

      {/* Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs">
          {(['all', 'canon', 'provisional', 'descartado', 'secreto'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`px-2.5 py-1 rounded-lg font-medium ${
                  filter === st
                    ? 'bg-accent-gold text-light-on-primary-container'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {st === 'all' ? 'Todos' : CANON_META[st].label}
              </button>
            )
          )}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Buscar en el canon…"
            className="w-44 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={() => setHideSecrets((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs ${
              hideSecrets
                ? 'border-accent-gold bg-accent-gold/15'
                : 'border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            {hideSecrets ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            {hideSecrets ? 'Secretos ocultos' : 'Sin spoilers'}
          </button>
        </div>
      </div>

      {/* Lista de entradas */}
      {visibleEntries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-8 text-center text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          No hay registros de canon en esta vista.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {visibleEntries.map((item) => {
            const meta = CANON_META[item.status];
            return (
              <article
                key={item.id}
                className={`rounded-xl border ${meta.border} bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-2 ${
                  item.status === 'descartado' ? 'opacity-65' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${meta.color}`}
                    >
                      {meta.icon}
                      {meta.label} · {item.category}
                      {item.chapterRef ? ` · ${item.chapterRef}` : ''}
                    </span>
                    <h4
                      className={`font-headline text-lg font-semibold ${
                        item.status === 'descartado' ? 'line-through' : ''
                      }`}
                    >
                      {item.title}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      value={item.status}
                      onChange={(e) =>
                        updateEntryStatus(item.id, e.target.value as CanonStatus)
                      }
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2 py-1 text-[11px]"
                    >
                      {(Object.keys(CANON_META) as CanonStatus[]).map((k) => (
                        <option key={k} value={k}>
                          {CANON_META[k].label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => deleteEntry(item.id)}
                      className="p-1.5 text-red-500 hover:bg-red-500/15 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {item.summary && (
                  <p className="text-sm font-headline leading-relaxed whitespace-pre-wrap">
                    {item.summary}
                  </p>
                )}
                {item.notes && (
                  <p className="text-xs italic text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Nota: {item.notes}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ==================== 2. LABORATORIO DE ESCRITURA Y PERSONAJES ==================== */
function computeParagraphDiff(oldText: string, newText: string) {
  const a = oldText.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  const b = newText.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  const maxLen = Math.max(a.length, b.length);
  const rows: Array<{
    idx: number;
    left: string;
    right: string;
    kind: 'same' | 'modified' | 'added' | 'removed';
  }> = [];
  for (let i = 0; i < maxLen; i++) {
    const left = a[i] ?? '';
    const right = b[i] ?? '';
    if (left === right) rows.push({ idx: i + 1, left, right, kind: 'same' });
    else if (!left && right) rows.push({ idx: i + 1, left, right, kind: 'added' });
    else if (left && !right) rows.push({ idx: i + 1, left, right, kind: 'removed' });
    else rows.push({ idx: i + 1, left, right, kind: 'modified' });
  }
  return rows;
}

function estimatePacingTension(text: string): number {
  const clean = text.trim();
  if (!clean) return 1;
  const sentences = clean.split(/[.!?¡¿…]+/).filter((s) => s.trim().length > 0);
  const words = countWords(clean);
  const avgLen = sentences.length > 0 ? words / sentences.length : 15;
  const exclam = (clean.match(/[!¡?¿—]/g) || []).length;
  const exclamRatio = words > 0 ? exclam / Math.max(1, words / 40) : 0;
  const shortBonus = avgLen < 11 ? 3 : avgLen < 16 ? 1.5 : 0;
  return Math.max(1, Math.min(10, Math.round(3.5 + shortBonus + Math.min(4, exclamRatio))));
}

const TENSION_BEATS = [
  'Calma',
  'Introducción',
  'Intriga',
  'Conflicto',
  'Acción',
  'Revelación',
  'Clímax',
  'Desenlace',
];

export const WritingLabView: React.FC<{
  project: Project;
  currentChapterIdx: number;
  characters: CharacterItem[];
  onUpdateProject: (patch: Partial<Project>) => void;
  onRestoreChapterText: (chapterIdx: number, text: string) => void;
  onChangeTab: (tab: EditorTab) => void;
}> = ({
  project,
  currentChapterIdx,
  characters,
  onUpdateProject,
  onRestoreChapterText,
  onChangeTab,
}) => {
  const adv: ProjectAdvancedMeta = project.adv || {};
  const snapshots = adv.snapshots || [];
  const tensionMap = adv.chapterTension || {};

  const [labTab, setLabTab] = useState<'diff' | 'tension' | 'chars'>('diff');
  const [snapLabel, setSnapLabel] = useState('');
  const [leftId, setLeftId] = useState<string>(snapshots[0]?.id || 'current');
  const [rightId, setRightId] = useState<string>('current');
  const [charAIdx, setCharAIdx] = useState(0);
  const [charBIdx, setCharBIdx] = useState(characters.length > 1 ? 1 : 0);
  const [toast, setToast] = useState('');

  const curChap = project.c[currentChapterIdx];
  const patchAdv = (next: Partial<ProjectAdvancedMeta>) => {
    onUpdateProject({ adv: { ...adv, ...next } });
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((p) => (p === msg ? '' : p)), 2600);
  };

  const handleSaveSnapshot = () => {
    if (!curChap) return;
    const snap: ChapterSnapshot = {
      id: makeAdvId('snap'),
      chapterIdx: currentChapterIdx,
      chapterTitle: curChap.t || `Capítulo ${currentChapterIdx + 1}`,
      label:
        snapLabel.trim() ||
        `Versión ${
          snapshots.filter((s) => s.chapterIdx === currentChapterIdx).length + 1
        }`,
      text: (curChap.x || '').slice(0, 25000),
      wordCount: countWords(curChap.x),
      createdAt: new Date().toISOString(),
    };
    const next = [snap, ...snapshots].slice(0, 30);
    patchAdv({ snapshots: next });
    setLeftId(snap.id);
    setRightId('current');
    setSnapLabel('');
    showToast('Versión guardada.');
  };

  const handleRestoreSnapshot = (snap: ChapterSnapshot) => {
    const targetChap = project.c[snap.chapterIdx];
    if (!targetChap) return;
    // Guardar respaldo automático antes de restaurar
    const backup: ChapterSnapshot = {
      id: makeAdvId('snap'),
      chapterIdx: snap.chapterIdx,
      chapterTitle: targetChap.t || `Capítulo ${snap.chapterIdx + 1}`,
      label: `Respaldo antes de «${snap.label}»`,
      text: (targetChap.x || '').slice(0, 25000),
      wordCount: countWords(targetChap.x),
      createdAt: new Date().toISOString(),
    };
    patchAdv({ snapshots: [backup, ...snapshots].slice(0, 30) });
    onRestoreChapterText(snap.chapterIdx, snap.text);
    showToast('Versión restaurada (se guardó un respaldo automático).');
  };

  const resolveVersionText = (id: string) => {
    if (id === 'current') return curChap?.x || '';
    return snapshots.find((s) => s.id === id)?.text || '';
  };

  const diffRows = useMemo(
    () =>
      computeParagraphDiff(
        resolveVersionText(leftId),
        resolveVersionText(rightId)
      ),
    [leftId, rightId, snapshots, curChap?.x]
  );

  // Datos para la curva SVG de tensión
  const tensionPoints = project.c.map((ch, idx) => {
    const saved = tensionMap[String(idx)];
    const autoScore = estimatePacingTension(ch.x || '');
    return {
      idx,
      title: ch.t || `Cap. ${idx + 1}`,
      score: saved?.score ?? autoScore,
      beat: saved?.beat || 'Introducción',
      isManual: Boolean(saved),
      autoScore,
      words: countWords(ch.x),
    };
  });

  const charA = characters[charAIdx];
  const charB = characters[charBIdx];
  const allAspectKeys = useMemo(() => {
    const set = new Set<string>();
    (charA?.on || []).forEach((k) => set.add(k));
    (charB?.on || []).forEach((k) => set.add(k));
    return Array.from(set).filter((k) => k !== 'Nombre');
  }, [charA, charB]);

  return (
    <div className="flex flex-col gap-5 max-w-4xl mx-auto w-full pb-12">
      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-light-on-surface dark:bg-dark-on-surface text-light-background dark:text-dark-background text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-headline text-3xl font-medium">
            Laboratorio de escritura
          </h2>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            Compara versiones por párrafo, visualiza la tensión narrativa y
            contrasta personajes.
          </p>
        </div>
        <AdvancedNavBar active="Laboratorio" onChangeTab={onChangeTab} />
      </div>

      {/* Sub-pestañas del laboratorio */}
      <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant self-start text-xs">
        <button
          type="button"
          onClick={() => setLabTab('diff')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium ${
            labTab === 'diff'
              ? 'bg-accent-gold text-light-on-primary-container'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          <FileDiff className="w-3.5 h-3.5" />
          Versiones y Diff ({snapshots.length})
        </button>
        <button
          type="button"
          onClick={() => setLabTab('tension')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium ${
            labTab === 'tension'
              ? 'bg-accent-gold text-light-on-primary-container'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          Tensión narrativa
        </button>
        <button
          type="button"
          onClick={() => setLabTab('chars')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium ${
            labTab === 'chars'
              ? 'bg-accent-gold text-light-on-primary-container'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Comparador de personajes
        </button>
      </div>

      {/* 1) VERSIONES Y COMPARADOR */}
      {labTab === 'diff' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-wrap items-center gap-2.5 text-xs">
            <input
              type="text"
              maxLength={80}
              value={snapLabel}
              onChange={(e) => setSnapLabel(e.target.value)}
              placeholder={`Etiqueta (ej. Borrador 1 de ${curChap?.t || 'Cap.'})`}
              className="flex-1 min-w-[200px] rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={handleSaveSnapshot}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container font-medium"
            >
              <Save className="w-3.5 h-3.5" />
              Guardar versión del cap. actual
            </button>
          </div>

          {snapshots.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Historial guardado (máx. 30 instantáneas)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {snapshots.map((sn) => (
                  <div
                    key={sn.id}
                    className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="block font-semibold truncate">
                        {sn.label}
                      </span>
                      <span className="block text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {sn.chapterTitle} · {sn.wordCount} pal. ·{' '}
                        {new Date(sn.createdAt).toLocaleDateString('es')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRestoreSnapshot(sn)}
                        title="Restaurar en el capítulo (crea respaldo previo)"
                        className="p-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patchAdv({
                            snapshots: snapshots.filter((x) => x.id !== sn.id),
                          })
                        }
                        title="Eliminar versión"
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/15"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Comparador lado a lado por párrafo */}
          <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="flex flex-col gap-1">
                <span className="font-medium flex items-center gap-1">
                  <GitCompare className="w-3.5 h-3.5 text-accent-gold" />
                  Versión A (base)
                </span>
                <select
                  value={leftId}
                  onChange={(e) => setLeftId(e.target.value)}
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-1.5 text-xs"
                >
                  <option value="current">
                    Borrador actual · {curChap?.t || 'Cap.'}
                  </option>
                  {snapshots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.chapterTitle} · {s.wordCount} pal.)
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-medium">Versión B (comparar)</span>
                <select
                  value={rightId}
                  onChange={(e) => setRightId(e.target.value)}
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-1.5 text-xs"
                >
                  <option value="current">
                    Borrador actual · {curChap?.t || 'Cap.'}
                  </option>
                  {snapshots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.chapterTitle} · {s.wordCount} pal.)
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {diffRows.length === 0 ? (
              <p className="text-xs text-center opacity-65 py-6">
                Guarda una versión de tu capítulo y edítalo para comparar
                cambios párrafo por párrafo.
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-1">
                {diffRows.map((row) => (
                  <div
                    key={row.idx}
                    className={`grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border p-2.5 text-xs font-headline leading-relaxed ${
                      row.kind === 'added'
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : row.kind === 'removed'
                          ? 'border-red-500/40 bg-red-500/5'
                          : row.kind === 'modified'
                            ? 'border-accent-gold/50 bg-accent-gold/5'
                            : 'border-light-outline-variant/50 dark:border-dark-outline-variant/50'
                    }`}
                  >
                    <div className={row.kind === 'removed' ? 'line-through opacity-75' : ''}>
                      <span className="font-mono text-[10px] opacity-50 mr-1.5">
                        ¶{row.idx}
                      </span>
                      {row.left || <span className="italic opacity-40">—</span>}
                    </div>
                    <div className="sm:border-l sm:border-light-outline-variant/50 dark:sm:border-dark-outline-variant/50 sm:pl-2.5">
                      {row.right || <span className="italic opacity-40">—</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2) CURVA DE TENSIÓN NARRATIVA */}
      {labTab === 'tension' && (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Curva dramática de la obra</span>
              <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Dorado: tu tensión · Punteada: ritmo automático
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${Math.max(460, tensionPoints.length * 90)} 210`}
                className="w-full h-52 min-w-[380px]"
              >
                {[2, 4, 6, 8, 10].map((level) => {
                  const y = 180 - ((level - 1) / 9) * 150;
                  return (
                    <g key={level}>
                      <line
                        x1="32"
                        x2={Math.max(440, tensionPoints.length * 90 - 20)}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity="0.12"
                        strokeWidth="1"
                      />
                      <text
                        x="10"
                        y={y + 4}
                        fontSize="10"
                        fill="currentColor"
                        fillOpacity="0.45"
                      >
                        {level}
                      </text>
                    </g>
                  );
                })}

                {tensionPoints.length > 1 && (
                  <>
                    <polyline
                      fill="none"
                      stroke="#9C8FD6"
                      strokeOpacity="0.55"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                      points={tensionPoints
                        .map((pt, i) => {
                          const w = Math.max(400, tensionPoints.length * 90 - 64);
                          const x = 44 + (i / (tensionPoints.length - 1)) * w;
                          const y = 180 - ((pt.autoScore - 1) / 9) * 150;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                    <polyline
                      fill="none"
                      stroke="#D8C56A"
                      strokeWidth="3"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={tensionPoints
                        .map((pt, i) => {
                          const w = Math.max(400, tensionPoints.length * 90 - 64);
                          const x = 44 + (i / (tensionPoints.length - 1)) * w;
                          const y = 180 - ((pt.score - 1) / 9) * 150;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  </>
                )}

                {tensionPoints.map((pt, i) => {
                  const w = Math.max(400, tensionPoints.length * 90 - 64);
                  const x =
                    tensionPoints.length === 1
                      ? 220
                      : 44 + (i / (tensionPoints.length - 1)) * w;
                  const y = 180 - ((pt.score - 1) / 9) * 150;
                  return (
                    <g key={pt.idx}>
                      <circle
                        cx={x}
                        cy={y}
                        r="5.5"
                        fill="#D8C56A"
                        stroke="#121318"
                        strokeWidth="1.5"
                      />
                      <text
                        x={x}
                        y={y - 10}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill="currentColor"
                      >
                        {pt.score}
                      </text>
                      <text
                        x={x}
                        y="198"
                        textAnchor="middle"
                        fontSize="10"
                        fill="currentColor"
                        fillOpacity="0.65"
                      >
                        C{i + 1}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {tensionPoints.map((pt) => (
              <div
                key={pt.idx}
                className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">
                    {pt.idx + 1}. {pt.title}
                  </span>
                  <span className="block text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {pt.words} pal. · ritmo estimado: {pt.autoScore}/10
                  </span>
                </div>
                <select
                  value={pt.beat}
                  onChange={(e) =>
                    patchAdv({
                      chapterTension: {
                        ...tensionMap,
                        [String(pt.idx)]: {
                          score: pt.score,
                          beat: e.target.value,
                        },
                      },
                    })
                  }
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2 py-1 text-xs"
                >
                  {TENSION_BEATS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2">
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={pt.score}
                    onChange={(e) =>
                      patchAdv({
                        chapterTension: {
                          ...tensionMap,
                          [String(pt.idx)]: {
                            score: Number(e.target.value),
                            beat: pt.beat,
                          },
                        },
                      })
                    }
                    className="w-24 accent-accent-gold"
                  />
                  <span className="w-8 font-mono tabular-nums font-semibold text-right">
                    {pt.score}/10
                  </span>
                </label>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3) COMPARADOR DE PERSONAJES + PRUEBA DE VOZ */}
      {labTab === 'chars' && (
        <div className="flex flex-col gap-4">
          {characters.length < 2 ? (
            <div className="rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-8 text-center text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Necesitas al menos 2 fichas en la sección <strong>Personajes</strong>{' '}
              para compararlos lado a lado.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <select
                  value={Math.min(charAIdx, characters.length - 1)}
                  onChange={(e) => setCharAIdx(Number(e.target.value))}
                  className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2.5 text-sm font-medium"
                >
                  {characters.map((c, i) => (
                    <option key={i} value={i}>
                      {c.v?.Nombre || `Personaje ${i + 1}`}
                    </option>
                  ))}
                </select>
                <select
                  value={Math.min(charBIdx, characters.length - 1)}
                  onChange={(e) => setCharBIdx(Number(e.target.value))}
                  className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2.5 text-sm font-medium"
                >
                  {characters.map((c, i) => (
                    <option key={i} value={i}>
                      {c.v?.Nombre || `Personaje ${i + 1}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60 text-xs">
                <div className="grid grid-cols-2 bg-light-surface-container dark:bg-dark-surface-container p-3 font-medium">
                  <div>
                    <span className="font-headline text-lg block">
                      {charA?.v?.Nombre || 'Personaje A'}
                    </span>
                    <span className="opacity-70">
                      {charA?.rol || 'Sin rol'} · {charA?.origen || 'Original'}
                    </span>
                  </div>
                  <div className="border-l border-light-outline-variant/60 dark:border-dark-outline-variant/60 pl-3">
                    <span className="font-headline text-lg block">
                      {charB?.v?.Nombre || 'Personaje B'}
                    </span>
                    <span className="opacity-70">
                      {charB?.rol || 'Sin rol'} · {charB?.origen || 'Original'}
                    </span>
                  </div>
                </div>
                {allAspectKeys.map((key) => (
                  <div
                    key={key}
                    className="grid grid-cols-2 bg-light-surface-container-low dark:bg-dark-surface-container-low p-3"
                  >
                    <div className="pr-2">
                      <span className="block text-[10px] uppercase tracking-wider text-light-primary dark:text-accent-gold mb-0.5">
                        {key}
                      </span>
                      <p className="whitespace-pre-wrap leading-relaxed">
                        {charA?.v?.[key] || '—'}
                      </p>
                    </div>
                    <div className="border-l border-light-outline-variant/60 dark:border-dark-outline-variant/60 pl-3">
                      <span className="block text-[10px] uppercase tracking-wider text-light-primary dark:text-accent-gold mb-0.5">
                        {key}
                      </span>
                      <p className="whitespace-pre-wrap leading-relaxed">
                        {charB?.v?.[key] || '—'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Bloc de prueba de voz / escena experimental */}
          <label className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-2 text-xs">
            <span className="font-semibold text-sm">
              Escena de prueba / Laboratorio de voz (no altera tus capítulos)
            </span>
            <textarea
              rows={5}
              maxLength={8000}
              value={adv.labScratchpad || ''}
              onChange={(e) => patchAdv({ labScratchpad: e.target.value })}
              placeholder="Prueba un diálogo entre estos personajes, un giro alternativo o un monólogo…"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background p-3 font-headline text-base leading-relaxed outline-none focus:border-accent-gold"
            />
          </label>
        </div>
      )}
    </div>
  );
};

/* ==================== 3. MODO DETECTIVE (PISTAS Y SECRETOS) ==================== */
const CLUE_KINDS: ClueKind[] = [
  'Pista',
  'Secreto',
  'Revelación',
  'Pista falsa',
  'Sospechoso',
  'Coartada',
];
const CLUE_STATUSES: ClueStatus[] = [
  'Oculta',
  'Sembrada',
  'Sospechada',
  'Revelada',
];
const CLUE_COLORS = ['#D98C8C', '#D8C56A', '#9C8FD6', '#7FB8A4', '#8AAFD9'];

export const DetectiveBoardView: React.FC<{
  project: Project;
  characters: CharacterItem[];
  onUpdateProject: (patch: Partial<Project>) => void;
  onChangeTab: (tab: EditorTab) => void;
}> = ({ project, characters, onUpdateProject, onChangeTab }) => {
  const adv: ProjectAdvancedMeta = project.adv || {};
  const clues = adv.clues || [];
  const links = adv.clueLinks || [];

  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [connectLabel, setConnectLabel] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ClueKind>('Pista');
  const [status, setStatus] = useState<ClueStatus>('Sembrada');
  const [notes, setNotes] = useState('');
  const [plantedChapter, setPlantedChapter] = useState('');
  const [revealChapter, setRevealChapter] = useState('');
  const [color, setColor] = useState(CLUE_COLORS[0]);
  const [linkedChar, setLinkedChar] = useState('');

  const boardRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const patchAdv = (next: Partial<ProjectAdvancedMeta>) => {
    onUpdateProject({ adv: { ...adv, ...next } });
  };

  const looseEnds = clues.filter(
    (c) =>
      c.kind !== 'Pista falsa' &&
      c.status !== 'Revelada' &&
      !c.revealChapter
  ).length;

  const handleAddClue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const col = clues.length % 3;
    const row = Math.floor(clues.length / 3);
    const next: DetectiveClue = {
      id: makeAdvId('clue'),
      title: title.trim(),
      kind,
      status,
      notes: notes.trim(),
      plantedChapter: plantedChapter || undefined,
      revealChapter: revealChapter || undefined,
      linkedCharacters: linkedChar ? [linkedChar] : undefined,
      x: 40 + col * 245,
      y: 40 + row * 175,
      color,
    };
    patchAdv({ clues: [...clues, next] });
    setTitle('');
    setNotes('');
    setPlantedChapter('');
    setRevealChapter('');
    setLinkedChar('');
    setFormOpen(false);
    setSelectedId(next.id);
  };

  const updateClue = (id: string, patch: Partial<DetectiveClue>) => {
    patchAdv({
      clues: clues.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const deleteClue = (id: string) => {
    patchAdv({
      clues: clues.filter((c) => c.id !== id),
      clueLinks: links.filter((l) => l.fromId !== id && l.toId !== id),
    });
    if (selectedId === id) setSelectedId(null);
    if (connectFromId === id) setConnectFromId(null);
  };

  const handleCardClick = (id: string) => {
    if (connectFromId) {
      if (connectFromId !== id) {
        const exists = links.some(
          (l) =>
            (l.fromId === connectFromId && l.toId === id) ||
            (l.fromId === id && l.toId === connectFromId)
        );
        if (!exists) {
          const newLink: DetectiveLink = {
            id: makeAdvId('clk'),
            fromId: connectFromId,
            toId: id,
            label: connectLabel.trim() || undefined,
            style: 'solid',
            color: '#D98C8C',
          };
          patchAdv({ clueLinks: [...links, newLink] });
        }
      }
      setConnectFromId(null);
      setConnectLabel('');
      return;
    }
    setSelectedId(id);
  };

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    clue: DetectiveClue
  ) => {
    if (connectFromId) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: clue.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: clue.x,
      origY: clue.y,
    };
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st) return;
    const nx = Math.max(12, Math.min(920, st.origX + (e.clientX - st.startX)));
    const ny = Math.max(12, Math.min(720, st.origY + (e.clientY - st.startY)));
    updateClue(st.id, { x: Math.round(nx), y: Math.round(ny) });
  };

  const handleCardPointerUp = () => {
    dragRef.current = null;
  };

  const selectedClue = clues.find((c) => c.id === selectedId);
  const charNames = characters
    .map((c) => c.v?.Nombre?.trim())
    .filter((n): n is string => Boolean(n));

  return (
    <div className="flex flex-col gap-5 max-w-5xl mx-auto w-full pb-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-headline text-3xl font-medium">Modo Detective</h2>
          <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            {clues.length} pistas y secretos · {links.length} hilos
            {looseEnds > 0 ? ` · ${looseEnds} sin capítulo de revelación` : ' · todo atado'}
          </p>
        </div>
        <AdvancedNavBar active="Detective" onChangeTab={onChangeTab} />
      </div>

      {/* Barra de acciones */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs">
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`px-3 py-1 rounded-lg font-medium ${
              viewMode === 'board'
                ? 'bg-accent-gold text-light-on-primary-container'
                : ''
            }`}
          >
            Mapa de secretos
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg font-medium ${
              viewMode === 'list'
                ? 'bg-accent-gold text-light-on-primary-container'
                : ''
            }`}
          >
            <List className="w-3.5 h-3.5" />
            Lista
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {connectFromId && (
            <div className="flex items-center gap-1.5 text-xs bg-rose-500/15 border border-rose-500/40 rounded-lg px-2.5 py-1">
              <input
                type="text"
                maxLength={60}
                value={connectLabel}
                onChange={(e) => setConnectLabel(e.target.value)}
                placeholder="Etiqueta del hilo (opcional)"
                className="bg-transparent outline-none w-36 text-xs"
              />
              <button
                type="button"
                onClick={() => setConnectFromId(null)}
                className="text-rose-500 font-medium"
              >
                Cancelar
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva pista / secreto
          </button>
        </div>
      </div>

      {/* Formulario nueva pista */}
      {formOpen && (
        <form
          onSubmit={handleAddClue}
          className="rounded-xl border border-accent-gold/50 bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Llave rota en el estudio"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 text-xs"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as ClueKind)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-2 text-xs"
            >
              {CLUE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ClueStatus)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-2 text-xs"
            >
              {CLUE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  Estado: {s}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={plantedChapter}
              onChange={(e) => setPlantedChapter(e.target.value)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-2 text-xs"
            >
              <option value="">Sembrada en…</option>
              {project.c.map((c, i) => (
                <option key={i} value={`Cap. ${i + 1}: ${c.t || 'Sin título'}`}>
                  Cap. {i + 1}: {c.t || 'Sin título'}
                </option>
              ))}
            </select>
            <select
              value={revealChapter}
              onChange={(e) => setRevealChapter(e.target.value)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-2 text-xs"
            >
              <option value="">Revelada en… (sin asignar)</option>
              {project.c.map((c, i) => (
                <option key={i} value={`Cap. ${i + 1}: ${c.t || 'Sin título'}`}>
                  Cap. {i + 1}: {c.t || 'Sin título'}
                </option>
              ))}
            </select>
            <input
              type="text"
              list="nanto-det-chars"
              value={linkedChar}
              onChange={(e) => setLinkedChar(e.target.value)}
              placeholder="Personaje vinculado (opcional)"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 text-xs"
            />
            <datalist id="nanto-det-chars">
              {charNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </div>

          <textarea
            rows={2}
            maxLength={1200}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Qué descubre el lector, qué oculta el narrador, implicaciones…"
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 text-xs"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {CLUE_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setColor(col)}
                  className={`w-5 h-5 rounded-full border-2 ${
                    color === col ? 'border-white ring-2 ring-accent-gold' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container font-medium"
              >
                Añadir al tablero
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TABLERO VISUAL INTERACTIVO */}
      {viewMode === 'board' ? (
        <div className="flex flex-col gap-3">
          <div
            ref={boardRef}
            className="relative h-[540px] w-full rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-high/60 dark:bg-[#121318] overflow-auto select-none"
          >
            <div
              className="relative min-w-[960px] min-h-[760px]"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(216,197,106,0.18) 1px, transparent 1px)',
                backgroundSize: '26px 26px',
              }}
            >
              {/* Hilos SVG */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                {links.map((lk) => {
                  const a = clues.find((c) => c.id === lk.fromId);
                  const b = clues.find((c) => c.id === lk.toId);
                  if (!a || !b) return null;
                  const x1 = a.x + 108;
                  const y1 = a.y + 52;
                  const x2 = b.x + 108;
                  const y2 = b.y + 52;
                  const mx = (x1 + x2) / 2;
                  const my = (y1 + y2) / 2;
                  return (
                    <g key={lk.id} className="pointer-events-auto cursor-pointer">
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={lk.color || '#D98C8C'}
                        strokeWidth="2.2"
                        strokeDasharray={lk.style === 'dashed' ? '6 4' : undefined}
                        onClick={() =>
                          patchAdv({
                            clueLinks: links.filter((x) => x.id !== lk.id),
                          })
                        }
                      />
                      {lk.label && (
                        <text
                          x={mx}
                          y={my - 5}
                          textAnchor="middle"
                          fontSize="10"
                          fill="#F5E183"
                          className="font-mono"
                        >
                          {lk.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {clues.length === 0 ? (
                <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Añade pistas, secretos o sospechosos y arrástralos libremente.
                  Usa el ícono de enlace en cualquier tarjeta para tender hilos
                  de investigación.
                </div>
              ) : (
                clues.map((clue) => {
                  const isLoose =
                    clue.kind !== 'Pista falsa' &&
                    clue.status !== 'Revelada' &&
                    !clue.revealChapter;
                  const isSel = selectedId === clue.id;
                  const isConn = connectFromId === clue.id;
                  return (
                    <div
                      key={clue.id}
                      onPointerDown={(e) => handleCardPointerDown(e, clue)}
                      onPointerMove={handleCardPointerMove}
                      onPointerUp={handleCardPointerUp}
                      onPointerCancel={handleCardPointerUp}
                      onClick={() => handleCardClick(clue.id)}
                      style={{
                        left: `${clue.x}px`,
                        top: `${clue.y}px`,
                        borderTopWidth: '4px',
                        borderTopColor: clue.color,
                      }}
                      className={`absolute w-[216px] rounded-xl border bg-light-background dark:bg-dark-surface-container p-3 shadow-md touch-none ${
                        connectFromId
                          ? 'cursor-pointer hover:ring-2 hover:ring-rose-400'
                          : 'cursor-grab active:cursor-grabbing'
                      } ${
                        isConn
                          ? 'border-rose-500 ring-2 ring-rose-500'
                          : isSel
                            ? 'border-accent-gold ring-1 ring-accent-gold'
                            : 'border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <span>
                          {clue.kind} · {clue.status}
                        </span>
                        <div
                          className="flex items-center gap-0.5"
                          onPointerDown={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            title="Conectar con otra tarjeta"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConnectFromId(
                                connectFromId === clue.id ? null : clue.id
                              );
                            }}
                            className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
                          >
                            <Link2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Eliminar"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteClue(clue.id);
                            }}
                            className="p-0.5 rounded text-red-500 hover:bg-red-500/15"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <h4 className="font-headline text-sm font-semibold leading-snug mt-1 line-clamp-2">
                        {clue.title}
                      </h4>
                      {clue.notes && (
                        <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2 mt-1">
                          {clue.notes}
                        </p>
                      )}
                      {isLoose && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400 mt-1.5">
                          <AlertTriangle className="w-3 h-3" />
                          Cabo suelto
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {selectedClue && (
            <div className="rounded-xl border border-accent-gold/50 bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  Editando: {selectedClue.title}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={selectedClue.status}
                  onChange={(e) =>
                    updateClue(selectedClue.id, {
                      status: e.target.value as ClueStatus,
                    })
                  }
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-1.5"
                >
                  {CLUE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      Estado: {s}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedClue.plantedChapter || ''}
                  onChange={(e) =>
                    updateClue(selectedClue.id, {
                      plantedChapter: e.target.value || undefined,
                    })
                  }
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-1.5"
                >
                  <option value="">Sembrada en…</option>
                  {project.c.map((c, i) => (
                    <option
                      key={i}
                      value={`Cap. ${i + 1}: ${c.t || 'Sin título'}`}
                    >
                      Cap. {i + 1}: {c.t || 'Sin título'}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedClue.revealChapter || ''}
                  onChange={(e) =>
                    updateClue(selectedClue.id, {
                      revealChapter: e.target.value || undefined,
                    })
                  }
                  className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2.5 py-1.5"
                >
                  <option value="">Revelada en…</option>
                  {project.c.map((c, i) => (
                    <option
                      key={i}
                      value={`Cap. ${i + 1}: ${c.t || 'Sin título'}`}
                    >
                      Cap. {i + 1}: {c.t || 'Sin título'}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                value={selectedClue.notes}
                onChange={(e) =>
                  updateClue(selectedClue.id, { notes: e.target.value })
                }
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 text-xs"
              />
              <p className="text-[11px] opacity-65">
                Consejo: haz clic sobre cualquier hilo rojo del tablero para
                eliminarlo.
              </p>
            </div>
          )}
        </div>
      ) : (
        /* VISTA LISTA */
        <div className="flex flex-col gap-2.5">
          {clues.length === 0 ? (
            <div className="rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-8 text-center text-xs opacity-70">
              No hay pistas registradas todavía.
            </div>
          ) : (
            clues.map((c) => {
              const isLoose =
                c.kind !== 'Pista falsa' &&
                c.status !== 'Revelada' &&
                !c.revealChapter;
              return (
                <article
                  key={c.id}
                  style={{ borderLeftWidth: '4px', borderLeftColor: c.color }}
                  className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {c.kind} · {c.status}
                      {c.plantedChapter ? ` · Sembrada: ${c.plantedChapter}` : ''}
                      {c.revealChapter ? ` · Revelada: ${c.revealChapter}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteClue(c.id)}
                      className="p-1 text-red-500 hover:bg-red-500/15 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h4 className="font-headline text-lg font-semibold">
                    {c.title}
                  </h4>
                  {c.notes && (
                    <p className="text-sm font-headline leading-relaxed">
                      {c.notes}
                    </p>
                  )}
                  {isLoose && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Cabo suelto (sin capítulo de revelación asignado)
                    </span>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
