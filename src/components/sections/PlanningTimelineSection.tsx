import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Columns3,
  GitBranch,
  LayoutGrid,
  Link2,
  List,
  Plus,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  PlanTuple,
  Project,
  TimelineColumn,
  TimelineConnection,
  TimelineItemMeta,
  TimelineMeta,
} from '../../types/nanto';

interface PlanningTimelineSectionProps {
  items: PlanTuple[];
  meta?: TimelineMeta;
  projects: Project[];
  onChange: (nextItems: PlanTuple[], nextMeta: TimelineMeta) => void;
}

type ViewMode = 'timeline' | 'columns' | 'board' | 'list';

const DEFAULT_COLUMNS: TimelineColumn[] = [
  { id: 'pendiente', title: 'Pendiente', color: '#D8C56A' },
  { id: 'en-proceso', title: 'En proceso', color: '#8AAFD9' },
  { id: 'terminado', title: 'Terminado', color: '#2E8B57' },
];

const NODE_COLORS = [
  { hex: '#D8C56A', label: 'Dorado' },
  { hex: '#F59E0B', label: 'Ámbar' },
  { hex: '#2E8B57', label: 'Hito clave' },
  { hex: '#8AAFD9', label: 'Azul' },
  { hex: '#9C8FD6', label: 'Lavanda' },
  { hex: '#D98C8C', label: 'Coral' },
] as const;

const SLOT_WIDTH = 210;
const AXIS_Y = 230;
const CANVAS_HEIGHT = 460;
const CARD_WIDTH = 192;

function ensureMeta(items: PlanTuple[], meta?: TimelineMeta): TimelineMeta {
  const columns: TimelineColumn[] =
    Array.isArray(meta?.columns) && meta.columns.length > 0
      ? meta.columns.map((c, i) => ({
          id: String(c.id || `col-${i}`),
          title: String(c.title || `Columna ${i + 1}`),
          color: c.color || NODE_COLORS[i % NODE_COLORS.length].hex,
        }))
      : DEFAULT_COLUMNS;

  const validColIds = new Set(columns.map((c) => c.id));
  const fallbackColId = columns[0].id;

  const existing = meta?.items || [];
  const normalizedItems: TimelineItemMeta[] = items.map((_, i) => {
    const prev = existing[i] || {};
    return {
      color: prev.color || (i % 2 === 0 ? '#D8C56A' : '#F59E0B'),
      side: prev.side || (i % 2 === 0 ? 'top' : 'bottom'),
      shape: prev.shape || 'chevron',
      x: typeof prev.x === 'number' ? prev.x : 48 + (i % 4) * 240,
      y: typeof prev.y === 'number' ? prev.y : 48 + Math.floor(i / 4) * 165,
      highlight: Boolean(prev.highlight),
      columnId:
        prev.columnId && validColIds.has(prev.columnId)
          ? prev.columnId
          : fallbackColId,
    };
  });

  const validConnections = (meta?.connections || []).filter(
    (c) =>
      c.from >= 0 &&
      c.to >= 0 &&
      c.from < items.length &&
      c.to < items.length &&
      c.from !== c.to
  );

  return {
    items: normalizedItems,
    connections: validConnections,
    columns,
    hideTip: Boolean(meta?.hideTip),
  };
}

/** Tarjeta en forma de banderín/flecha (chevron) con contorno SVG nítido */
const ChevronCard: React.FC<{
  title: string;
  subtitle?: string;
  borderColor: string;
  selected: boolean;
  connectingSource: boolean;
  shape: 'chevron' | 'card';
  onClick: () => void;
}> = ({
  title,
  subtitle,
  borderColor,
  selected,
  connectingSource,
  shape,
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative w-48 h-[86px] text-center focus:outline-none transition-transform hover:-translate-y-0.5"
    >
      <svg
        viewBox="0 0 192 86"
        className="absolute inset-0 w-full h-full overflow-visible drop-shadow-sm"
        aria-hidden="true"
      >
        {shape === 'chevron' ? (
          <polygon
            points="2,2 168,2 190,43 168,84 2,84"
            className="fill-light-surface-container-low dark:fill-dark-surface-container"
            stroke={connectingSource ? '#4ADE80' : borderColor}
            strokeWidth={selected || connectingSource ? 2.5 : 1.75}
            strokeLinejoin="round"
          />
        ) : (
          <rect
            x="2"
            y="2"
            width="188"
            height="82"
            rx="10"
            className="fill-light-surface-container-low dark:fill-dark-surface-container"
            stroke={connectingSource ? '#4ADE80' : borderColor}
            strokeWidth={selected || connectingSource ? 2.5 : 1.75}
          />
        )}
      </svg>
      <div
        className={`relative z-10 h-full flex flex-col items-center justify-center gap-0.5 ${
          shape === 'chevron' ? 'pl-3 pr-7' : 'px-3.5'
        }`}
      >
        <span className="font-title text-[13px] font-semibold leading-snug text-light-on-surface dark:text-dark-on-surface line-clamp-2">
          {title || 'Sin título'}
        </span>
        {subtitle && (
          <span className="text-[11px] leading-tight text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-1">
            {subtitle}
          </span>
        )}
      </div>
    </button>
  );
};

export const PlanningTimelineSection: React.FC<PlanningTimelineSectionProps> = ({
  items,
  meta,
  projects,
  onChange,
}) => {
  const safeMeta = useMemo(() => ensureMeta(items, meta), [items, meta]);
  const [viewMode, setViewMode] = useState<ViewMode>('timeline');
  const [workFilter, setWorkFilter] = useState<string>('ALL');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(
    items.length > 0 ? 0 : null
  );
  const [selectedConnId, setSelectedConnId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectFrom, setConnectFrom] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState('');
  const [newColumnColor, setNewColumnColor] = useState<string>(NODE_COLORS[4].hex);
  const [confirmDeleteColId, setConfirmDeleteColId] = useState<string | null>(null);
  const [dragItemIdx, setDragItemIdx] = useState<number | null>(null);
  const [dragOverColId, setDragOverColId] = useState<string | null>(null);

  const columns = safeMeta.columns || DEFAULT_COLUMNS;
  const boardRef = useRef<HTMLDivElement>(null);

  // Atajo de teclado L para conectar (como en la referencia) y Escape para cancelar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (typing) return;

      if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        setConnectMode((prev) => !prev);
        setConnectFrom(null);
      } else if (e.key === 'Escape') {
        setConnectMode(false);
        setConnectFrom(null);
        setSelectedConnId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const workOptions = useMemo(() => {
    const names = new Set<string>();
    projects.forEach((p) => {
      if (p.t?.trim()) names.add(p.t.trim());
    });
    items.forEach((it) => {
      if (it[3]?.trim()) names.add(it[3].trim());
    });
    return Array.from(names);
  }, [projects, items]);

  const visibleIndices = useMemo(() => {
    return items
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) =>
        workFilter === 'ALL' ? true : (item[3] || '').trim() === workFilter
      )
      .map(({ idx }) => idx);
  }, [items, workFilter]);

  const activeSelected =
    selectedIdx !== null && items[selectedIdx] ? selectedIdx : null;

  const activeConn =
    selectedConnId !== null
      ? safeMeta.connections.find((c) => c.id === selectedConnId) || null
      : null;

  const commit = (nextItems: PlanTuple[], nextMeta: TimelineMeta) => {
    onChange(nextItems, nextMeta);
  };

  const addEvent = (shape: 'chevron' | 'card' = 'chevron', columnId?: string) => {
    const nextIdx = items.length;
    const defaultWork = workFilter !== 'ALL' ? workFilter : projects[0]?.t || '';
    const targetColId =
      columnId && columns.some((c) => c.id === columnId)
        ? columnId
        : columns[0].id;
    const newTuple: PlanTuple = [
      shape === 'chevron' ? `Hito ${nextIdx + 1}` : `Nota ${nextIdx + 1}`,
      `Día ${String(nextIdx + 1).padStart(2, '0')}`,
      '',
      defaultWork,
    ];
    const newMetaItem: TimelineItemMeta = {
      color: nextIdx % 2 === 0 ? '#D8C56A' : '#F59E0B',
      side: nextIdx % 2 === 0 ? 'top' : 'bottom',
      shape,
      x: 48 + (nextIdx % 4) * 240,
      y: 48 + Math.floor(nextIdx / 4) * 165,
      highlight: false,
      columnId: targetColId,
    };
    commit([...items, newTuple], {
      ...safeMeta,
      items: [...safeMeta.items, newMetaItem],
    });
    setSelectedIdx(nextIdx);
    setSelectedConnId(null);
  };

  const addColumn = () => {
    const title = newColumnTitle.trim();
    if (!title) return;
    const id = `col-${Date.now()}`;
    commit(items, {
      ...safeMeta,
      columns: [...columns, { id, title: title.slice(0, 40), color: newColumnColor }],
    });
    setNewColumnTitle('');
    setAddingColumn(false);
  };

  const updateColumn = (id: string, patch: Partial<TimelineColumn>) => {
    commit(items, {
      ...safeMeta,
      columns: columns.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const moveColumn = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= columns.length) return;
    const next = [...columns];
    [next[index], next[target]] = [next[target], next[index]];
    commit(items, { ...safeMeta, columns: next });
  };

  const deleteColumn = (id: string) => {
    if (columns.length <= 1) return;
    const remaining = columns.filter((c) => c.id !== id);
    const fallbackId = remaining[0].id;
    const nextMetaItems = safeMeta.items.map((m) =>
      m.columnId === id ? { ...m, columnId: fallbackId } : m
    );
    commit(items, {
      ...safeMeta,
      columns: remaining,
      items: nextMetaItems,
    });
    setConfirmDeleteColId(null);
  };

  const updateTuple = (idx: number, col: number, value: string) => {
    const nextItems = items.map((row, i) => {
      if (i !== idx) return row;
      const copy: PlanTuple = [...row];
      copy[col] = value;
      return copy;
    });
    commit(nextItems, safeMeta);
  };

  const updateItemMeta = (idx: number, patch: Partial<TimelineItemMeta>) => {
    const nextMetaItems = safeMeta.items.map((m, i) =>
      i === idx ? { ...m, ...patch } : m
    );
    commit(items, { ...safeMeta, items: nextMetaItems });
  };

  const deleteEvent = (idx: number) => {
    const nextItems = items.filter((_, i) => i !== idx);
    const nextMetaItems = safeMeta.items.filter((_, i) => i !== idx);
    const nextConns = safeMeta.connections
      .filter((c) => c.from !== idx && c.to !== idx)
      .map((c) => ({
        ...c,
        from: c.from > idx ? c.from - 1 : c.from,
        to: c.to > idx ? c.to - 1 : c.to,
      }));
    commit(nextItems, {
      ...safeMeta,
      items: nextMetaItems,
      connections: nextConns,
    });
    setConfirmDeleteIdx(null);
    setSelectedIdx(
      nextItems.length === 0 ? null : Math.min(idx, nextItems.length - 1)
    );
  };

  const moveEventOrder = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= items.length) return;
    const nextItems = [...items];
    const nextMetaItems = [...safeMeta.items];
    [nextItems[idx], nextItems[target]] = [nextItems[target], nextItems[idx]];
    [nextMetaItems[idx], nextMetaItems[target]] = [
      nextMetaItems[target],
      nextMetaItems[idx],
    ];
    const remap = (n: number) => (n === idx ? target : n === target ? idx : n);
    const nextConns = safeMeta.connections.map((c) => ({
      ...c,
      from: remap(c.from),
      to: remap(c.to),
    }));
    commit(nextItems, {
      ...safeMeta,
      items: nextMetaItems,
      connections: nextConns,
    });
    setSelectedIdx(target);
  };

  const autoSortByMoment = () => {
    const pairs = items.map((tuple, origIdx) => ({
      tuple,
      meta: safeMeta.items[origIdx],
      origIdx,
    }));
    pairs.sort((a, b) =>
      (a.tuple[1] || '').localeCompare(b.tuple[1] || '', 'es', { numeric: true })
    );
    const indexMap = new Map<number, number>();
    pairs.forEach((p, newIdx) => indexMap.set(p.origIdx, newIdx));

    const nextItems = pairs.map((p) => p.tuple);
    const nextMetaItems = pairs.map((p, newIdx) => ({
      ...p.meta,
      side: (newIdx % 2 === 0 ? 'top' : 'bottom') as 'top' | 'bottom',
    }));
    const nextConns = safeMeta.connections.map((c) => ({
      ...c,
      from: indexMap.get(c.from) ?? c.from,
      to: indexMap.get(c.to) ?? c.to,
    }));

    commit(nextItems, {
      ...safeMeta,
      items: nextMetaItems,
      connections: nextConns,
    });
    if (selectedIdx !== null && indexMap.has(selectedIdx)) {
      setSelectedIdx(indexMap.get(selectedIdx) ?? null);
    }
  };

  const distributeBoard = () => {
    const nextMetaItems = safeMeta.items.map((m, i) => ({
      ...m,
      x: 44 + (i % 4) * 240,
      y: 44 + Math.floor(i / 4) * 168,
    }));
    commit(items, { ...safeMeta, items: nextMetaItems });
  };

  const handleCardClick = (idx: number) => {
    if (connectMode) {
      if (connectFrom === null) {
        setConnectFrom(idx);
        return;
      }
      if (connectFrom === idx) {
        setConnectFrom(null);
        return;
      }
      const exists = safeMeta.connections.some(
        (c) =>
          (c.from === connectFrom && c.to === idx) ||
          (c.from === idx && c.to === connectFrom)
      );
      if (!exists) {
        const newConn: TimelineConnection = {
          id: `${connectFrom}-${idx}-${Date.now()}`,
          from: connectFrom,
          to: idx,
          style: 'dashed',
          label: '',
        };
        commit(items, {
          ...safeMeta,
          connections: [...safeMeta.connections, newConn],
        });
        setSelectedConnId(newConn.id);
      }
      setConnectFrom(null);
      setConnectMode(false);
      return;
    }

    setSelectedIdx(idx);
    setSelectedConnId(null);
    setConfirmDeleteIdx(null);
  };

  const updateConnection = (
    id: string,
    patch: Partial<TimelineConnection>
  ) => {
    commit(items, {
      ...safeMeta,
      connections: safeMeta.connections.map((c) =>
        c.id === id ? { ...c, ...patch } : c
      ),
    });
  };

  const deleteConnection = (id: string) => {
    commit(items, {
      ...safeMeta,
      connections: safeMeta.connections.filter((c) => c.id !== id),
    });
    setSelectedConnId(null);
  };

  const startBoardDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    idx: number,
    cardEl: HTMLDivElement | null
  ) => {
    if (connectMode || !cardEl || !boardRef.current) return;
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') return;

    e.preventDefault();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = safeMeta.items[idx]?.x ?? 48;
    const origY = safeMeta.items[idx]?.y ?? 48;
    let moved = false;
    let curX = origX;
    let curY = origY;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / zoom;
      const dy = (ev.clientY - startY) / zoom;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      curX = Math.max(16, Math.round(origX + dx));
      curY = Math.max(16, Math.round(origY + dy));
      cardEl.style.left = `${curX}px`;
      cardEl.style.top = `${curY}px`;
    };

    const onUp = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      if (moved) {
        updateItemMeta(idx, { x: curX, y: curY });
      } else {
        setSelectedIdx(idx);
        setSelectedConnId(null);
      }
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  };

  // Dimensiones del lienzo horizontal de línea de tiempo
  const timelineWidth = Math.max(
    860,
    visibleIndices.length * SLOT_WIDTH + 180
  );
  const slotCenterX = (posInVisible: number) => 120 + posInVisible * SLOT_WIDTH;

  // Dimensiones del lienzo libre estilo Milanote
  const boardDimensions = useMemo(() => {
    let maxX = 960;
    let maxY = 500;
    visibleIndices.forEach((idx) => {
      const m = safeMeta.items[idx];
      if (!m) return;
      maxX = Math.max(maxX, (m.x ?? 48) + 280);
      maxY = Math.max(maxY, (m.y ?? 48) + 200);
    });
    return { width: maxX, height: maxY };
  }, [visibleIndices, safeMeta.items]);

  const dotGridStyle: React.CSSProperties = {
    backgroundImage:
      'radial-gradient(circle, rgba(216, 197, 106, 0.22) 1px, transparent 1px)',
    backgroundSize: '20px 20px',
  };

  return (
    <div className="max-w-7xl w-full mx-auto flex flex-col gap-5">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-3xl sm:text-4xl font-medium">
            Storycards y línea de tiempo
          </h1>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums mt-0.5">
            {visibleIndices.length}{' '}
            {visibleIndices.length === 1 ? 'evento' : 'eventos'} ·{' '}
            {safeMeta.connections.length}{' '}
            {safeMeta.connections.length === 1 ? 'conexión' : 'conexiones'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filtro por obra */}
          {workOptions.length > 0 && (
            <select
              aria-label="Filtrar por obra"
              value={workFilter}
              onChange={(e) => setWorkFilter(e.target.value)}
              className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-xs font-medium"
            >
              <option value="ALL">Todas las obras</option>
              {workOptions.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          )}

          {/* Selector de vista */}
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            {(
              [
                ['timeline', 'Línea de tiempo', GitBranch],
                ['columns', 'Columnas', Columns3],
                ['board', 'Tablero', LayoutGrid],
                ['list', 'Lista', List],
              ] as const
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setViewMode(mode);
                  setConnectMode(false);
                  setConnectFrom(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  viewMode === mode
                    ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => addEvent('chevron')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo hito</span>
          </button>
        </div>
      </div>

      {/* Barra de herramientas estilo Milanote */}
      {(viewMode === 'timeline' || viewMode === 'board') && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => addEvent('chevron')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Banderín</span>
            </button>
            <button
              type="button"
              onClick={() => addEvent('card')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tarjeta nota</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setConnectMode((p) => !p);
                setConnectFrom(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                connectMode
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>
                {connectMode
                  ? connectFrom === null
                    ? 'Elige origen…'
                    : 'Elige destino…'
                  : 'Conectar (L)'}
              </span>
            </button>
            {viewMode === 'timeline' ? (
              <button
                type="button"
                onClick={autoSortByMoment}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Ordenar por fecha</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={distributeBoard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Alinear tarjetas</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Alejar"
              onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.1).toFixed(2)))}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-2 py-1 text-xs font-mono tabular-nums rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Acercar"
              onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(2)))}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Nota de consejos descartable (inspirada en tu referencia) */}
      {(viewMode === 'timeline' || viewMode === 'board') && !safeMeta.hideTip && (
        <div className="rounded-xl border border-accent-gold/40 bg-light-surface-container dark:bg-dark-surface-container px-4 py-3 flex items-start justify-between gap-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <p className="leading-relaxed">
            <strong className="text-light-on-surface dark:text-dark-on-surface">
              Consejos para tu línea de tiempo:
            </strong>{' '}
            Haz clic en cualquier hito para editar su título, fecha, color o
            posición (arriba/abajo). Pulsa la tecla{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px]">
              L
            </kbd>{' '}
            para crear una conexión entre dos eventos y haz clic sobre una línea
            para cambiar su estilo o quitarla. En <em>Tablero</em> puedes
            arrastrar las tarjetas libremente estilo Milanote.
          </p>
          <button
            type="button"
            aria-label="Ocultar consejos"
            onClick={() => commit(items, { ...safeMeta, hideTip: true })}
            className="w-6 h-6 inline-flex items-center justify-center rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. VISTA LÍNEA DE TIEMPO HORIZONTAL (estilo imagen + Milanote) */}
      {viewMode === 'timeline' && (
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-[#0B0C10] overflow-x-auto">
          {visibleIndices.length === 0 ? (
            <div
              style={dotGridStyle}
              className="h-80 flex flex-col items-center justify-center gap-3 p-6 text-center"
            >
              <p className="font-headline text-2xl">
                Tu línea de tiempo está lista
              </p>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
                Añade tu primer hito para construir el eje cronológico con
                nodos, fechas alternadas y tarjetas banderín arriba y abajo.
              </p>
              <button
                type="button"
                onClick={() => addEvent('chevron')}
                className="px-5 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
              >
                + Añadir primer hito
              </button>
            </div>
          ) : (
            <div
              style={{
                width: `${timelineWidth * zoom}px`,
                height: `${CANVAS_HEIGHT * zoom}px`,
                ...dotGridStyle,
              }}
              className="relative"
            >
              <div
                style={{
                  width: `${timelineWidth}px`,
                  height: `${CANVAS_HEIGHT}px`,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                }}
                className="relative"
              >
                {/* Capa SVG: eje principal con flecha, líneas punteadas verticales y conexiones extra */}
                <svg
                  width={timelineWidth}
                  height={CANVAS_HEIGHT}
                  className="absolute inset-0 pointer-events-none"
                >
                  <defs>
                    <marker
                      id="nanto-axis-arrow"
                      markerWidth="10"
                      markerHeight="8"
                      refX="8"
                      refY="4"
                      orient="auto"
                    >
                      <polygon
                        points="0 0, 10 4, 0 8"
                        className="fill-light-on-surface dark:fill-dark-on-surface"
                      />
                    </marker>
                    <marker
                      id="nanto-conn-arrow"
                      markerWidth="8"
                      markerHeight="6"
                      refX="7"
                      refY="3"
                      orient="auto"
                    >
                      <polygon points="0 0, 8 3, 0 6" fill="#D8C56A" />
                    </marker>
                  </defs>

                  {/* Eje horizontal central con punta de flecha */}
                  <line
                    x1={40}
                    y1={AXIS_Y}
                    x2={timelineWidth - 36}
                    y2={AXIS_Y}
                    className="stroke-light-on-surface dark:stroke-dark-on-surface"
                    strokeWidth={2.5}
                    markerEnd="url(#nanto-axis-arrow)"
                  />

                  {/* Líneas verticales punteadas de cada nodo hacia su tarjeta */}
                  {visibleIndices.map((idx, pos) => {
                    const cx = slotCenterX(pos);
                    const isTop = (safeMeta.items[idx]?.side || 'top') === 'top';
                    const y1 = isTop ? AXIS_Y - 12 : AXIS_Y + 12;
                    const y2 = isTop ? 128 : CANVAS_HEIGHT - 128;
                    return (
                      <line
                        key={`stem-${idx}`}
                        x1={cx}
                        y1={y1}
                        x2={cx}
                        y2={y2}
                        className="stroke-light-on-surface/75 dark:stroke-dark-on-surface/75"
                        strokeWidth={1.75}
                        strokeDasharray="6 5"
                      />
                    );
                  })}

                  {/* Conexiones personalizadas entre hitos (arcos suaves) */}
                  {safeMeta.connections.map((conn) => {
                    const posA = visibleIndices.indexOf(conn.from);
                    const posB = visibleIndices.indexOf(conn.to);
                    if (posA < 0 || posB < 0) return null;
                    const x1 = slotCenterX(posA);
                    const x2 = slotCenterX(posB);
                    const midX = (x1 + x2) / 2;
                    const span = Math.abs(x2 - x1);
                    const curveOffset = Math.min(110, 42 + span * 0.14);
                    const above = posA % 2 === 0;
                    const cy = above
                      ? AXIS_Y - curveOffset
                      : AXIS_Y + curveOffset;
                    const isSel = selectedConnId === conn.id;
                    const d = `M ${x1} ${AXIS_Y} Q ${midX} ${cy} ${x2} ${AXIS_Y}`;
                    return (
                      <g key={conn.id} className="pointer-events-auto cursor-pointer">
                        <path
                          d={d}
                          fill="none"
                          stroke="transparent"
                          strokeWidth={14}
                          onClick={() => {
                            setSelectedConnId(conn.id);
                            setSelectedIdx(null);
                          }}
                        />
                        <path
                          d={d}
                          fill="none"
                          stroke={isSel ? '#F5E183' : '#D8C56A'}
                          strokeWidth={isSel ? 3 : 2}
                          strokeDasharray={
                            conn.style === 'dashed' ? '5 4' : undefined
                          }
                          markerEnd="url(#nanto-conn-arrow)"
                          onClick={() => {
                            setSelectedConnId(conn.id);
                            setSelectedIdx(null);
                          }}
                        />
                        {conn.label && (
                          <text
                            x={midX}
                            y={above ? cy + 16 : cy - 10}
                            textAnchor="middle"
                            fontSize={11}
                            fill="#D8C56A"
                            onClick={() => {
                              setSelectedConnId(conn.id);
                              setSelectedIdx(null);
                            }}
                          >
                            {conn.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Nodos, fechas alternadas y tarjetas banderín */}
                {visibleIndices.map((idx, pos) => {
                  const tuple = items[idx];
                  const m = safeMeta.items[idx];
                  const cx = slotCenterX(pos);
                  const isTop = (m?.side || 'top') === 'top';
                  const nodeColor = m?.color || '#D8C56A';
                  const isSelected = activeSelected === idx;
                  const isSource = connectFrom === idx;

                  return (
                    <React.Fragment key={`node-${idx}`}>
                      {/* Tarjeta banderín arriba o abajo */}
                      <div
                        style={{
                          left: `${cx - CARD_WIDTH / 2}px`,
                          top: isTop ? '42px' : `${CANVAS_HEIGHT - 128}px`,
                        }}
                        className="absolute"
                      >
                        <ChevronCard
                          title={tuple[0]}
                          subtitle={tuple[2] || tuple[3]}
                          borderColor={nodeColor}
                          selected={isSelected}
                          connectingSource={isSource}
                          shape={m?.shape || 'chevron'}
                          onClick={() => handleCardClick(idx)}
                        />
                      </div>

                      {/* Nodo circular sobre el eje */}
                      <button
                        type="button"
                        aria-label={`Seleccionar ${tuple[0] || 'hito'}`}
                        onClick={() => handleCardClick(idx)}
                        style={{
                          left: `${cx - 11}px`,
                          top: `${AXIS_Y - 11}px`,
                          backgroundColor: nodeColor,
                        }}
                        className={`absolute w-[22px] h-[22px] rounded-full border-2 border-light-on-surface dark:border-dark-on-surface transition-transform hover:scale-125 ${
                          isSelected || isSource
                            ? 'ring-4 ring-accent-gold/50 scale-110'
                            : ''
                        }`}
                      />

                      {/* Fecha / momento en el lado opuesto de la tarjeta */}
                      <button
                        type="button"
                        onClick={() => handleCardClick(idx)}
                        style={{
                          left: `${cx - 72}px`,
                          top: isTop ? `${AXIS_Y + 20}px` : `${AXIS_Y - 38}px`,
                        }}
                        className={`absolute w-36 text-center font-mono text-xs font-semibold tabular-nums truncate ${
                          m?.highlight
                            ? 'text-[#E06C53] dark:text-[#F28B72]'
                            : 'text-light-on-surface dark:text-dark-on-surface'
                        }`}
                      >
                        {tuple[1] || 'Sin fecha'}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 1B. VISTA COLUMNAS PERSONALIZABLES (estilo Milanote / Kanban) */}
      {viewMode === 'columns' && (
        <div
          style={dotGridStyle}
          className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-[#0B0C10] p-4 overflow-x-auto"
        >
          <div className="flex items-start gap-4 min-w-max pb-2">
            {columns.map((col, colIdx) => {
              const colItemIndices = visibleIndices.filter(
                (idx) =>
                  (safeMeta.items[idx]?.columnId || columns[0].id) === col.id
              );
              const isDropTarget = dragOverColId === col.id;
              const confirmingColDel = confirmDeleteColId === col.id;

              return (
                <section
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverColId !== col.id) setDragOverColId(col.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverColId === col.id) setDragOverColId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverColId(null);
                    if (dragItemIdx !== null && items[dragItemIdx]) {
                      updateItemMeta(dragItemIdx, { columnId: col.id });
                    }
                    setDragItemIdx(null);
                  }}
                  className={`w-72 shrink-0 rounded-xl border bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 p-3 flex flex-col gap-3 transition-colors ${
                    isDropTarget
                      ? 'border-accent-gold ring-2 ring-accent-gold/40'
                      : 'border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  {/* Cabecera editable de columna */}
                  <div className="flex flex-col gap-2 pb-2 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        title="Cambiar color de columna"
                        aria-label={`Cambiar color de ${col.title}`}
                        onClick={() => {
                          const curColorIdx = NODE_COLORS.findIndex(
                            (c) => c.hex === col.color
                          );
                          const nextColor =
                            NODE_COLORS[(curColorIdx + 1) % NODE_COLORS.length]
                              .hex;
                          updateColumn(col.id, { color: nextColor });
                        }}
                        style={{ backgroundColor: col.color || '#D8C56A' }}
                        className="w-3.5 h-3.5 rounded-full shrink-0 hover:scale-110 transition-transform"
                      />
                      <input
                        type="text"
                        maxLength={40}
                        aria-label="Nombre de columna"
                        value={col.title}
                        onChange={(e) =>
                          updateColumn(col.id, { title: e.target.value })
                        }
                        className="flex-1 min-w-0 bg-transparent font-title text-sm font-semibold focus:outline-none focus:bg-light-surface dark:focus:bg-black rounded px-1 py-0.5"
                      />
                      <span className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                        {colItemIndices.length}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={colIdx === 0}
                          onClick={() => moveColumn(colIdx, -1)}
                          title="Mover columna a la izquierda"
                          className="w-6 h-6 inline-flex items-center justify-center rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-30"
                        >
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={colIdx === columns.length - 1}
                          onClick={() => moveColumn(colIdx, 1)}
                          title="Mover columna a la derecha"
                          className="w-6 h-6 inline-flex items-center justify-center rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-30"
                        >
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                      {columns.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirmingColDel) {
                              setConfirmDeleteColId(col.id);
                              return;
                            }
                            deleteColumn(col.id);
                          }}
                          onBlur={() => {
                            if (confirmingColDel) setConfirmDeleteColId(null);
                          }}
                          className={`px-2 py-0.5 rounded transition-colors ${
                            confirmingColDel
                              ? 'bg-red-600 text-white'
                              : 'hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                          }`}
                        >
                          {confirmingColDel ? '¿Eliminar?' : 'Eliminar'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Tarjetas Storycards dentro de la columna */}
                  <div className="flex flex-col gap-2.5 min-h-[120px]">
                    {colItemIndices.length === 0 ? (
                      <div className="flex-1 rounded-lg border border-dashed border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-4 text-center text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center justify-center">
                        Arrastra una nota aquí o crea una nueva
                      </div>
                    ) : (
                      colItemIndices.map((idx) => {
                        const tuple = items[idx];
                        const m = safeMeta.items[idx];
                        const isSel = activeSelected === idx;
                        return (
                          <article
                            key={`col-card-${idx}`}
                            draggable
                            onDragStart={() => setDragItemIdx(idx)}
                            onDragEnd={() => {
                              setDragItemIdx(null);
                              setDragOverColId(null);
                            }}
                            onClick={() => {
                              setSelectedIdx(idx);
                              setSelectedConnId(null);
                              setConfirmDeleteIdx(null);
                            }}
                            className={`rounded-xl border bg-light-surface dark:bg-dark-surface-container p-3 flex flex-col gap-1.5 cursor-grab active:cursor-grabbing transition-colors ${
                              isSel
                                ? 'border-accent-gold ring-1 ring-accent-gold/50'
                                : 'border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                                {tuple[1] || 'Sin fecha'}
                              </span>
                              <span
                                style={{ backgroundColor: m?.color || '#D8C56A' }}
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                              />
                            </div>
                            <h3 className="font-headline text-lg font-medium leading-snug line-clamp-2">
                              {tuple[0] || 'Sin título'}
                            </h3>
                            {tuple[2] && (
                              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-3">
                                {tuple[2]}
                              </p>
                            )}
                            <div className="flex items-center justify-between gap-2 pt-1.5 mt-0.5 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
                              <span className="text-[11px] text-light-primary dark:text-dark-primary truncate">
                                {tuple[3] || 'General'}
                              </span>
                              <select
                                aria-label="Mover a columna"
                                value={m?.columnId || columns[0].id}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  updateItemMeta(idx, {
                                    columnId: e.target.value,
                                  })
                                }
                                className="max-w-[120px] rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-1.5 py-0.5 text-[11px]"
                              >
                                {columns.map((opt) => (
                                  <option key={opt.id} value={opt.id}>
                                    {opt.title || 'Sin nombre'}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>

                  {/* Añadir nota directamente en esta columna */}
                  <button
                    type="button"
                    onClick={() => addEvent('card', col.id)}
                    className="w-full py-2 rounded-lg border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
                  >
                    + Añadir nota
                  </button>
                </section>
              );
            })}

            {/* Crear nueva columna personalizable */}
            <div className="w-72 shrink-0">
              {!addingColumn ? (
                <button
                  type="button"
                  onClick={() => setAddingColumn(true)}
                  className="w-full h-24 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/60 dark:bg-dark-surface-container-low/60 flex items-center justify-center gap-2 text-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nueva columna</span>
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addColumn();
                  }}
                  className="rounded-xl border border-accent-gold bg-light-surface-container-low dark:bg-dark-surface-container-low p-3.5 flex flex-col gap-3"
                >
                  <input
                    type="text"
                    autoFocus
                    maxLength={40}
                    value={newColumnTitle}
                    onChange={(e) => setNewColumnTitle(e.target.value)}
                    placeholder="Ej. En revisión, Ideas, Acto I…"
                    className="w-full rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                  />
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Color:
                    </span>
                    {NODE_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        aria-label={c.label}
                        onClick={() => setNewColumnColor(c.hex)}
                        style={{ backgroundColor: c.hex }}
                        className={`w-5 h-5 rounded-full ${
                          newColumnColor === c.hex
                            ? 'ring-2 ring-offset-2 ring-light-on-surface dark:ring-white dark:ring-offset-dark-surface-container-low'
                            : ''
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAddingColumn(false);
                        setNewColumnTitle('');
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs border border-light-outline-variant dark:border-dark-outline-variant"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-accent-gold text-light-on-primary-container"
                    >
                      Crear columna
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. VISTA TABLERO LIBRE (estilo Milanote con arrastre y conexiones) */}
      {viewMode === 'board' && (
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-[#0B0C10] overflow-auto">
          {visibleIndices.length === 0 ? (
            <div
              style={dotGridStyle}
              className="h-80 flex flex-col items-center justify-center gap-3 p-6 text-center"
            >
              <p className="font-headline text-2xl">Tablero vacío</p>
              <button
                type="button"
                onClick={() => addEvent('card')}
                className="px-5 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
              >
                + Añadir primera tarjeta
              </button>
            </div>
          ) : (
            <div
              ref={boardRef}
              style={{
                width: `${boardDimensions.width * zoom}px`,
                height: `${boardDimensions.height * zoom}px`,
                ...dotGridStyle,
              }}
              className="relative"
            >
              <div
                style={{
                  width: `${boardDimensions.width}px`,
                  height: `${boardDimensions.height}px`,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                }}
                className="relative"
              >
                <svg
                  width={boardDimensions.width}
                  height={boardDimensions.height}
                  className="absolute inset-0 pointer-events-none"
                >
                  <defs>
                    <marker
                      id="nanto-board-arrow"
                      markerWidth="9"
                      markerHeight="7"
                      refX="8"
                      refY="3.5"
                      orient="auto"
                    >
                      <polygon points="0 0, 9 3.5, 0 7" fill="#D8C56A" />
                    </marker>
                  </defs>
                  {safeMeta.connections.map((conn) => {
                    if (
                      !visibleIndices.includes(conn.from) ||
                      !visibleIndices.includes(conn.to)
                    ) {
                      return null;
                    }
                    const a = safeMeta.items[conn.from];
                    const b = safeMeta.items[conn.to];
                    const x1 = (a?.x ?? 48) + 104;
                    const y1 = (a?.y ?? 48) + 56;
                    const x2 = (b?.x ?? 48) + 104;
                    const y2 = (b?.y ?? 48) + 56;
                    const isSel = selectedConnId === conn.id;
                    return (
                      <g
                        key={conn.id}
                        className="pointer-events-auto cursor-pointer"
                      >
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="transparent"
                          strokeWidth={14}
                          onClick={() => {
                            setSelectedConnId(conn.id);
                            setSelectedIdx(null);
                          }}
                        />
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={isSel ? '#F5E183' : '#D8C56A'}
                          strokeWidth={isSel ? 3 : 2}
                          strokeDasharray={
                            conn.style === 'dashed' ? '6 4' : undefined
                          }
                          markerEnd="url(#nanto-board-arrow)"
                          onClick={() => {
                            setSelectedConnId(conn.id);
                            setSelectedIdx(null);
                          }}
                        />
                        {conn.label && (
                          <text
                            x={(x1 + x2) / 2}
                            y={(y1 + y2) / 2 - 6}
                            textAnchor="middle"
                            fontSize={11}
                            fill="#D8C56A"
                          >
                            {conn.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {visibleIndices.map((idx) => {
                  const tuple = items[idx];
                  const m = safeMeta.items[idx];
                  const isSel = activeSelected === idx;
                  const isSource = connectFrom === idx;
                  return (
                    <div
                      key={`board-${idx}`}
                      style={{
                        left: `${m?.x ?? 48}px`,
                        top: `${m?.y ?? 48}px`,
                        borderColor: isSource
                          ? '#4ADE80'
                          : isSel
                            ? m?.color || '#D8C56A'
                            : undefined,
                        touchAction: 'none',
                      }}
                      onPointerDown={(e) =>
                        startBoardDrag(e, idx, e.currentTarget)
                      }
                      onClick={() => {
                        if (connectMode) handleCardClick(idx);
                      }}
                      className={`absolute w-52 rounded-xl border bg-light-surface-container-low dark:bg-dark-surface-container p-3.5 shadow-md select-none flex flex-col gap-1.5 ${
                        connectMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
                      } ${
                        isSel || isSource
                          ? 'border-2'
                          : 'border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-medium tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {tuple[1] || 'Sin fecha'}
                        </span>
                        <span
                          style={{ backgroundColor: m?.color || '#D8C56A' }}
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                        />
                      </div>
                      <div className="font-headline text-lg font-medium leading-tight line-clamp-2">
                        {tuple[0] || 'Sin título'}
                      </div>
                      {tuple[2] && (
                        <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-3">
                          {tuple[2]}
                        </p>
                      )}
                      {tuple[3] && (
                        <span className="text-[11px] text-light-primary dark:text-dark-primary truncate pt-0.5">
                          {tuple[3]}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Editor de conexión seleccionada */}
      {viewMode !== 'list' && activeConn && (
        <section className="rounded-xl border border-accent-gold bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium">
              Conexión: {items[activeConn.from]?.[0] || 'Hito'} →{' '}
              {items[activeConn.to]?.[0] || 'Hito'}
            </span>
            <input
              type="text"
              value={activeConn.label || ''}
              onChange={(e) =>
                updateConnection(activeConn.id, { label: e.target.value })
              }
              placeholder="Etiqueta opcional…"
              className="rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1 text-xs"
            />
            <button
              type="button"
              onClick={() =>
                updateConnection(activeConn.id, {
                  style: activeConn.style === 'dashed' ? 'solid' : 'dashed',
                })
              }
              className="px-3 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
            >
              Estilo: {activeConn.style === 'dashed' ? 'Punteada' : 'Sólida'}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => deleteConnection(activeConn.id)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs text-red-600 dark:text-red-400 border border-red-500/40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Quitar</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedConnId(null)}
              className="w-7 h-7 inline-flex items-center justify-center rounded-lg"
              aria-label="Cerrar editor de conexión"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Inspector / editor del hito seleccionado (para vistas visuales) */}
      {viewMode !== 'list' && activeSelected !== null && items[activeSelected] && (
        <section className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                style={{
                  backgroundColor:
                    safeMeta.items[activeSelected]?.color || '#D8C56A',
                }}
                className="w-3 h-3 rounded-full"
              />
              <h2 className="font-title text-sm font-semibold">
                Editar evento #{activeSelected + 1}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={activeSelected === 0}
                onClick={() => moveEventOrder(activeSelected, -1)}
                title="Mover a la izquierda"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-35"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={activeSelected === items.length - 1}
                onClick={() => moveEventOrder(activeSelected, 1)}
                title="Mover a la derecha"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-35"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateItemMeta(activeSelected, {
                    side:
                      safeMeta.items[activeSelected]?.side === 'top'
                        ? 'bottom'
                        : 'top',
                  })
                }
                className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
              >
                Lado:{' '}
                {safeMeta.items[activeSelected]?.side === 'top'
                  ? 'Arriba'
                  : 'Abajo'}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateItemMeta(activeSelected, {
                    shape:
                      safeMeta.items[activeSelected]?.shape === 'card'
                        ? 'chevron'
                        : 'card',
                  })
                }
                className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
              >
                Forma:{' '}
                {safeMeta.items[activeSelected]?.shape === 'card'
                  ? 'Tarjeta'
                  : 'Banderín'}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateItemMeta(activeSelected, {
                    highlight: !safeMeta.items[activeSelected]?.highlight,
                  })
                }
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                  safeMeta.items[activeSelected]?.highlight
                    ? 'border-[#E06C53] text-[#E06C53] dark:text-[#F28B72]'
                    : 'border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Destacar fecha</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Título del hito
              </span>
              <input
                type="text"
                value={items[activeSelected][0] || ''}
                onChange={(e) =>
                  updateTuple(activeSelected, 0, e.target.value)
                }
                placeholder="Ej. Inicio del viaje"
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Fecha / momento
              </span>
              <input
                type="text"
                value={items[activeSelected][1] || ''}
                onChange={(e) =>
                  updateTuple(activeSelected, 1, e.target.value)
                }
                placeholder="Ej. 2026.03.01 o Día 04"
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Estado / columna
              </span>
              <select
                value={safeMeta.items[activeSelected]?.columnId || columns[0].id}
                onChange={(e) =>
                  updateItemMeta(activeSelected, { columnId: e.target.value })
                }
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              >
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title || 'Sin nombre'}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Obra
              </span>
              <input
                type="text"
                list="nanto-timeline-works"
                value={items[activeSelected][3] || ''}
                onChange={(e) =>
                  updateTuple(activeSelected, 3, e.target.value)
                }
                placeholder="Vincular a una obra"
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              />
              <datalist id="nanto-timeline-works">
                {workOptions.map((w) => (
                  <option key={w} value={w} />
                ))}
              </datalist>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Qué pasa / detalles
            </span>
            <textarea
              rows={2}
              value={items[activeSelected][2] || ''}
              onChange={(e) => updateTuple(activeSelected, 2, e.target.value)}
              placeholder="Describe brevemente el acontecimiento o escena…"
              className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Color del nodo:
              </span>
              {NODE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.label}
                  aria-label={c.label}
                  onClick={() =>
                    updateItemMeta(activeSelected, { color: c.hex })
                  }
                  style={{ backgroundColor: c.hex }}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    safeMeta.items[activeSelected]?.color === c.hex
                      ? 'ring-2 ring-offset-2 ring-light-on-surface dark:ring-white dark:ring-offset-dark-surface-container-low scale-110'
                      : ''
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (confirmDeleteIdx !== activeSelected) {
                  setConfirmDeleteIdx(activeSelected);
                  return;
                }
                deleteEvent(activeSelected);
              }}
              onBlur={() => setConfirmDeleteIdx(null)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                confirmDeleteIdx === activeSelected
                  ? 'bg-red-600 text-white'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {confirmDeleteIdx === activeSelected
                  ? 'Pulsa otra vez para eliminar'
                  : 'Eliminar evento'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* 3. VISTA LISTA (conservada de la versión original) */}
      {viewMode === 'list' && (
        <div className="max-w-3xl w-full mx-auto flex flex-col gap-4">
          {visibleIndices.length === 0 ? (
            <div className="p-8 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-center text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Aún no hay entradas. Pulsa «Nuevo hito» para crear la primera.
            </div>
          ) : (
            visibleIndices.map((idx) => {
              const row = items[idx];
              return (
                <div
                  key={idx}
                  className="p-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3"
                >
                  {(
                    [
                      ['Título', 0],
                      ['Momento (ej. Día 04)', 1],
                      ['Qué pasa', 2],
                      ['Obra', 3],
                    ] as const
                  ).map(([label, col]) => (
                    <label key={label} className="flex flex-col gap-1 text-sm">
                      <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {label}
                      </span>
                      <textarea
                        rows={col === 2 ? 2 : 1}
                        value={row[col] || ''}
                        onChange={(e) => updateTuple(idx, col, e.target.value)}
                        className="w-full rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                      />
                    </label>
                  ))}
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Estado / columna
                    </span>
                    <select
                      value={safeMeta.items[idx]?.columnId || columns[0].id}
                      onChange={(e) =>
                        updateItemMeta(idx, { columnId: e.target.value })
                      }
                      className="w-full rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                    >
                      {columns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title || 'Sin nombre'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmDeleteIdx !== idx) {
                        setConfirmDeleteIdx(idx);
                        return;
                      }
                      deleteEvent(idx);
                    }}
                    onBlur={() => {
                      if (confirmDeleteIdx === idx) setConfirmDeleteIdx(null);
                    }}
                    className="self-start text-xs underline text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    {confirmDeleteIdx === idx
                      ? 'Toca otra vez para eliminar'
                      : 'Eliminar'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
