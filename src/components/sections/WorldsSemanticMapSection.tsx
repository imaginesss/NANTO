import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  GitFork,
  Link2,
  List,
  MapPin,
  Network,
  Plus,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  PlaceMap,
  Project,
  SemanticEdge,
  SemanticMapMeta,
  SemanticNodeMeta,
  WorldTuple,
} from '../../types/nanto';
import { PlaceMapsView } from './PlaceMapsView';

interface WorldsSemanticMapSectionProps {
  items: WorldTuple[];
  meta?: SemanticMapMeta;
  placeMaps?: PlaceMap[];
  projects: Project[];
  onChange: (nextItems: WorldTuple[], nextMeta: SemanticMapMeta) => void;
  onChangeMaps?: (nextMaps: PlaceMap[]) => void;
}

type ViewMode = 'map' | 'atlas' | 'list';

const MAP_COLORS = [
  { hex: '#D8C56A', label: 'Dorado' },
  { hex: '#9C8FD6', label: 'Lavanda' },
  { hex: '#7FB8A4', label: 'Salvia' },
  { hex: '#D98C8C', label: 'Coral' },
  { hex: '#8AAFD9', label: 'Azul' },
  { hex: '#F59E0B', label: 'Ámbar' },
] as const;

const RELATION_PRESETS = [
  'pertenece a',
  'limita con',
  'controla',
  'conecta con',
  'depende de',
  'rival de',
  'prohíbe',
  'origina',
] as const;

const CENTER_X = 500;
const CENTER_Y = 270;

function radialPosition(index: number, total: number): { x: number; y: number } {
  if (index === 0) return { x: CENTER_X, y: CENTER_Y };
  const ringCapacity = 6;
  const zeroBased = index - 1;
  const ring = Math.floor(zeroBased / ringCapacity);
  const posInRing = zeroBased % ringCapacity;
  const countInRing = Math.min(ringCapacity, total - 1 - ring * ringCapacity);
  const radius = 195 + ring * 145;
  const angle =
    (posInRing / Math.max(1, countInRing)) * 2 * Math.PI -
    Math.PI / 2 +
    (ring % 2) * 0.45;
  return {
    x: Math.round(CENTER_X + radius * Math.cos(angle)),
    y: Math.round(CENTER_Y + radius * Math.sin(angle) * 0.78),
  };
}

function nodeSize(level?: 'central' | 'branch' | 'detail'): {
  w: number;
  h: number;
} {
  if (level === 'central') return { w: 204, h: 84 };
  if (level === 'detail') return { w: 152, h: 60 };
  return { w: 176, h: 72 };
}

function ensureSemanticMeta(
  items: WorldTuple[],
  meta?: SemanticMapMeta
): SemanticMapMeta {
  const existing = meta?.nodes || [];
  const nodes: SemanticNodeMeta[] = items.map((_, i) => {
    const prev = existing[i] || {};
    const fallback = radialPosition(i, items.length);
    return {
      x: typeof prev.x === 'number' ? prev.x : fallback.x,
      y: typeof prev.y === 'number' ? prev.y : fallback.y,
      color: prev.color || MAP_COLORS[i % MAP_COLORS.length].hex,
      level: prev.level || (i === 0 ? 'central' : 'branch'),
      shape: prev.shape || (i === 0 ? 'pill' : 'box'),
    };
  });

  const edges = (meta?.edges || []).filter(
    (e) =>
      e.from >= 0 &&
      e.to >= 0 &&
      e.from < items.length &&
      e.to < items.length &&
      e.from !== e.to
  );

  return {
    nodes,
    edges,
    hideTip: Boolean(meta?.hideTip),
  };
}

export const WorldsSemanticMapSection: React.FC<
  WorldsSemanticMapSectionProps
> = ({ items, meta, placeMaps = [], projects, onChange, onChangeMaps }) => {
  const safeMeta = useMemo(
    () => ensureSemanticMeta(items, meta),
    [items, meta]
  );

  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [workFilter, setWorkFilter] = useState<string>('ALL');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(
    items.length > 0 ? 0 : null
  );
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectFrom, setConnectFrom] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);

  // Posiciones temporales durante arrastre para que las líneas SVG sigan en vivo sin escribir en localStorage por frame
  const [draggingPos, setDraggingPos] = useState<{
    idx: number;
    x: number;
    y: number;
  } | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);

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
        setSelectedEdgeId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const workOptions = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => {
      if (p.t?.trim()) set.add(p.t.trim());
    });
    items.forEach((it) => {
      if (it[3]?.trim()) set.add(it[3].trim());
    });
    return Array.from(set);
  }, [projects, items]);

  const visibleIndices = useMemo(
    () =>
      items
        .map((it, idx) => ({ it, idx }))
        .filter(({ it }) =>
          workFilter === 'ALL' ? true : (it[3] || '').trim() === workFilter
        )
        .map(({ idx }) => idx),
    [items, workFilter]
  );

  const activeSelected =
    selectedIdx !== null && items[selectedIdx] ? selectedIdx : null;

  const activeEdge =
    selectedEdgeId !== null
      ? safeMeta.edges.find((e) => e.id === selectedEdgeId) || null
      : null;

  const commit = (nextItems: WorldTuple[], nextMeta: SemanticMapMeta) => {
    onChange(nextItems, nextMeta);
  };

  const getNodeCenter = (idx: number): { x: number; y: number } => {
    if (draggingPos && draggingPos.idx === idx) {
      return { x: draggingPos.x, y: draggingPos.y };
    }
    const n = safeMeta.nodes[idx];
    return { x: n?.x ?? CENTER_X, y: n?.y ?? CENTER_Y };
  };

  const addNode = (options?: {
    level?: 'central' | 'branch' | 'detail';
    parentIdx?: number;
  }) => {
    const nextIdx = items.length;
    const level =
      options?.level || (nextIdx === 0 ? 'central' : 'branch');
    const defaultWork =
      workFilter !== 'ALL' ? workFilter : projects[0]?.t || '';

    let pos = radialPosition(nextIdx, nextIdx + 1);
    let color: string = MAP_COLORS[nextIdx % MAP_COLORS.length].hex;
    const nextEdges = [...safeMeta.edges];

    if (
      typeof options?.parentIdx === 'number' &&
      safeMeta.nodes[options.parentIdx]
    ) {
      const parent = safeMeta.nodes[options.parentIdx];
      const existingChildren = safeMeta.edges.filter(
        (e) => e.from === options.parentIdx || e.to === options.parentIdx
      ).length;
      const angle = (existingChildren * 1.15) - Math.PI / 3;
      const dist = level === 'detail' ? 175 : 215;
      pos = {
        x: Math.max(110, Math.round((parent.x ?? CENTER_X) + Math.cos(angle) * dist)),
        y: Math.max(70, Math.round((parent.y ?? CENTER_Y) + Math.sin(angle) * dist * 0.85)),
      };
      color = parent.color || color;
      nextEdges.push({
        id: `edge-${options.parentIdx}-${nextIdx}-${Date.now()}`,
        from: options.parentIdx,
        to: nextIdx,
        label: level === 'detail' ? 'incluye' : 'se relaciona con',
        style: 'solid',
        arrow: 'one',
      });
    }

    const newTuple: WorldTuple = [
      level === 'central'
        ? 'Concepto central'
        : level === 'detail'
          ? `Detalle ${nextIdx + 1}`
          : `Concepto ${nextIdx + 1}`,
      level === 'central' ? 'Universo' : 'Lugar / regla',
      '',
      defaultWork,
    ];

    const newNodeMeta: SemanticNodeMeta = {
      x: pos.x,
      y: pos.y,
      color,
      level,
      shape: level === 'central' ? 'pill' : level === 'detail' ? 'box' : 'pill',
    };

    commit([...items, newTuple], {
      ...safeMeta,
      nodes: [...safeMeta.nodes, newNodeMeta],
      edges: nextEdges,
    });
    setSelectedIdx(nextIdx);
    setSelectedEdgeId(null);
  };

  const updateTuple = (idx: number, col: number, value: string) => {
    const nextItems = items.map((row, i) => {
      if (i !== idx) return row;
      const copy: WorldTuple = [...row];
      copy[col] = value;
      return copy;
    });
    commit(nextItems, safeMeta);
  };

  const updateNodeMeta = (idx: number, patch: Partial<SemanticNodeMeta>) => {
    const nextNodes = safeMeta.nodes.map((n, i) =>
      i === idx ? { ...n, ...patch } : n
    );
    commit(items, { ...safeMeta, nodes: nextNodes });
  };

  const deleteNode = (idx: number) => {
    const nextItems = items.filter((_, i) => i !== idx);
    const nextNodes = safeMeta.nodes.filter((_, i) => i !== idx);
    const nextEdges = safeMeta.edges
      .filter((e) => e.from !== idx && e.to !== idx)
      .map((e) => ({
        ...e,
        from: e.from > idx ? e.from - 1 : e.from,
        to: e.to > idx ? e.to - 1 : e.to,
      }));
    commit(nextItems, {
      ...safeMeta,
      nodes: nextNodes,
      edges: nextEdges,
    });
    setConfirmDeleteIdx(null);
    setSelectedIdx(
      nextItems.length === 0 ? null : Math.min(idx, nextItems.length - 1)
    );
  };

  const organizeRadial = () => {
    if (visibleIndices.length === 0) return;
    // Priorizar el primer nodo marcado como 'central' en el centro
    const centralIdx =
      visibleIndices.find((i) => safeMeta.nodes[i]?.level === 'central') ??
      visibleIndices[0];
    const ordered = [
      centralIdx,
      ...visibleIndices.filter((i) => i !== centralIdx),
    ];
    const nextNodes = [...safeMeta.nodes];
    ordered.forEach((origIdx, slot) => {
      const pos = radialPosition(slot, ordered.length);
      nextNodes[origIdx] = {
        ...nextNodes[origIdx],
        x: pos.x,
        y: pos.y,
      };
    });
    commit(items, { ...safeMeta, nodes: nextNodes });
  };

  const handleConnectClick = (idx: number) => {
    if (connectFrom === null) {
      setConnectFrom(idx);
      return;
    }
    if (connectFrom === idx) {
      setConnectFrom(null);
      return;
    }
    const duplicate = safeMeta.edges.some(
      (e) =>
        (e.from === connectFrom && e.to === idx) ||
        (e.from === idx && e.to === connectFrom)
    );
    if (!duplicate) {
      const newEdge: SemanticEdge = {
        id: `edge-${connectFrom}-${idx}-${Date.now()}`,
        from: connectFrom,
        to: idx,
        label: 'se relaciona con',
        style: 'solid',
        arrow: 'one',
      };
      commit(items, {
        ...safeMeta,
        edges: [...safeMeta.edges, newEdge],
      });
      setSelectedEdgeId(newEdge.id);
      setSelectedIdx(null);
    }
    setConnectFrom(null);
    setConnectMode(false);
  };

  const updateEdge = (id: string, patch: Partial<SemanticEdge>) => {
    commit(items, {
      ...safeMeta,
      edges: safeMeta.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    });
  };

  const deleteEdge = (id: string) => {
    commit(items, {
      ...safeMeta,
      edges: safeMeta.edges.filter((e) => e.id !== id),
    });
    setSelectedEdgeId(null);
  };

  const startNodeDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    idx: number
  ) => {
    if (connectMode) {
      e.stopPropagation();
      handleConnectClick(idx);
      return;
    }
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origX = safeMeta.nodes[idx]?.x ?? CENTER_X;
    const origY = safeMeta.nodes[idx]?.y ?? CENTER_Y;
    let moved = false;
    let curX = origX;
    let curY = origY;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startClientX) / zoom;
      const dy = (ev.clientY - startClientY) / zoom;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      curX = Math.max(115, Math.round(origX + dx));
      curY = Math.max(60, Math.round(origY + dy));
      setDraggingPos({ idx, x: curX, y: curY });
    };

    const onUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
      setDraggingPos(null);
      if (moved) {
        updateNodeMeta(idx, { x: curX, y: curY });
      }
      setSelectedIdx(idx);
      setSelectedEdgeId(null);
      setConfirmDeleteIdx(null);
    };

    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  };

  const canvasBounds = useMemo(() => {
    let maxX = 1000;
    let maxY = 540;
    visibleIndices.forEach((idx) => {
      const n = safeMeta.nodes[idx];
      if (!n) return;
      maxX = Math.max(maxX, (n.x ?? CENTER_X) + 180);
      maxY = Math.max(maxY, (n.y ?? CENTER_Y) + 130);
    });
    return { width: maxX, height: maxY };
  }, [visibleIndices, safeMeta.nodes]);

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
            Universos y mapa semántico
          </h1>
          <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            {visibleIndices.length}{' '}
            {visibleIndices.length === 1 ? 'concepto' : 'conceptos'} ·{' '}
            {safeMeta.edges.length}{' '}
            {safeMeta.edges.length === 1 ? 'relación' : 'relaciones'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <div className="inline-flex p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'map'
                  ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              <span>Mapa semántico</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('atlas');
                setConnectMode(false);
                setConnectFrom(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'atlas'
                  ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Atlas y pines</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('list');
                setConnectMode(false);
                setConnectFrom(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'list'
                  ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista</span>
            </button>
          </div>

          {viewMode !== 'atlas' && (
            <button
              type="button"
              onClick={() => addNode()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo nodo</span>
            </button>
          )}
        </div>
      </div>

      {viewMode === 'atlas' && (
        <PlaceMapsView
          maps={placeMaps}
          projects={projects}
          worldItems={items}
          onChange={(next) => onChangeMaps?.(next)}
        />
      )}

      {/* Barra de herramientas del mapa semántico */}
      {viewMode === 'map' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => addNode({ level: 'central' })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nodo central</span>
            </button>
            <button
              type="button"
              disabled={activeSelected === null}
              onClick={() =>
                activeSelected !== null &&
                addNode({
                  level:
                    safeMeta.nodes[activeSelected]?.level === 'central'
                      ? 'branch'
                      : 'detail',
                  parentIdx: activeSelected,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-40 whitespace-nowrap"
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>+ Sub-rama</span>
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
                    ? 'Elige nodo origen…'
                    : 'Elige nodo destino…'
                  : 'Conectar (L)'}
              </span>
            </button>
            <button
              type="button"
              onClick={organizeRadial}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Organizar radial</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Alejar"
              onClick={() =>
                setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(2)))
              }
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
              onClick={() =>
                setZoom((z) => Math.min(1.45, +(z + 0.1).toFixed(2)))
              }
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Consejo rápido descartable */}
      {viewMode === 'map' && !safeMeta.hideTip && (
        <div className="rounded-xl border border-accent-gold/40 bg-light-surface-container dark:bg-dark-surface-container px-4 py-2.5 flex items-start justify-between gap-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <p className="leading-relaxed">
            <strong className="text-light-on-surface dark:text-dark-on-surface">
              Mapa semántico:
            </strong>{' '}
            Arrastra cualquier concepto para organizarlo a tu gusto. Selecciona
            un nodo y pulsa <em>+ Sub-rama</em> para expandirlo radialmente, o
            usa{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px]">
              L
            </kbd>{' '}
            para unir dos nodos con una relación personalizada. Haz clic en una
            línea para editar su palabra de enlace.
          </p>
          <button
            type="button"
            aria-label="Ocultar consejo"
            onClick={() => commit(items, { ...safeMeta, hideTip: true })}
            className="w-6 h-6 inline-flex items-center justify-center rounded shrink-0 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* VISTA MAPA SEMÁNTICO */}
      {viewMode === 'map' && (
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-[#0B0C10] overflow-auto">
          {visibleIndices.length === 0 ? (
            <div
              style={dotGridStyle}
              className="h-96 flex flex-col items-center justify-center gap-3 p-6 text-center"
            >
              <p className="font-headline text-2xl">
                Construye tu mapa semántico
              </p>
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
                Empieza con un concepto central (un reino, ciudad, sistema de
                magia o facción) y despliega sub-ramas con relaciones
                personalizadas.
              </p>
              <button
                type="button"
                onClick={() => addNode({ level: 'central' })}
                className="px-5 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
              >
                + Crear concepto central
              </button>
            </div>
          ) : (
            <div
              ref={canvasRef}
              style={{
                width: `${canvasBounds.width * zoom}px`,
                height: `${canvasBounds.height * zoom}px`,
                ...dotGridStyle,
              }}
              className="relative"
            >
              <div
                style={{
                  width: `${canvasBounds.width}px`,
                  height: `${canvasBounds.height}px`,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                }}
                className="relative"
              >
                {/* Capa SVG de ramas y palabras de enlace */}
                <svg
                  width={canvasBounds.width}
                  height={canvasBounds.height}
                  className="absolute inset-0 pointer-events-none"
                >
                  <defs>
                    <marker
                      id="sem-arrow-end"
                      markerWidth="9"
                      markerHeight="7"
                      refX="8"
                      refY="3.5"
                      orient="auto"
                    >
                      <polygon points="0 0, 9 3.5, 0 7" fill="#D8C56A" />
                    </marker>
                    <marker
                      id="sem-arrow-start"
                      markerWidth="9"
                      markerHeight="7"
                      refX="1"
                      refY="3.5"
                      orient="auto"
                    >
                      <polygon points="9 0, 0 3.5, 9 7" fill="#D8C56A" />
                    </marker>
                  </defs>

                  {safeMeta.edges.map((edge) => {
                    if (
                      !visibleIndices.includes(edge.from) ||
                      !visibleIndices.includes(edge.to)
                    ) {
                      return null;
                    }
                    const a = getNodeCenter(edge.from);
                    const b = getNodeCenter(edge.to);
                    const dx = b.x - a.x;
                    const dy = b.y - a.y;
                    const len = Math.hypot(dx, dy) || 1;
                    const sizeA = nodeSize(safeMeta.nodes[edge.from]?.level);
                    const sizeB = nodeSize(safeMeta.nodes[edge.to]?.level);
                    const padA = Math.min(sizeA.w, sizeA.h) * 0.52;
                    const padB = Math.min(sizeB.w, sizeB.h) * 0.56;
                    const sx = a.x + (dx / len) * padA;
                    const sy = a.y + (dy / len) * padA;
                    const ex = b.x - (dx / len) * padB;
                    const ey = b.y - (dy / len) * padB;
                    const mx = (sx + ex) / 2;
                    const my = (sy + ey) / 2;
                    const isSel = selectedEdgeId === edge.id;
                    const strokeColor = isSel
                      ? '#F5E183'
                      : safeMeta.nodes[edge.from]?.color || '#D8C56A';
                    const labelText = edge.label?.trim() || '';
                    const pillW = Math.max(46, labelText.length * 6.8 + 16);

                    return (
                      <g
                        key={edge.id}
                        className="pointer-events-auto cursor-pointer"
                        onClick={() => {
                          setSelectedEdgeId(edge.id);
                          setSelectedIdx(null);
                        }}
                      >
                        <line
                          x1={sx}
                          y1={sy}
                          x2={ex}
                          y2={ey}
                          stroke="transparent"
                          strokeWidth={16}
                        />
                        <line
                          x1={sx}
                          y1={sy}
                          x2={ex}
                          y2={ey}
                          stroke={strokeColor}
                          strokeOpacity={isSel ? 1 : 0.8}
                          strokeWidth={isSel ? 3 : 2}
                          strokeDasharray={
                            edge.style === 'dashed' ? '6 4' : undefined
                          }
                          markerEnd={
                            edge.arrow === 'none'
                              ? undefined
                              : 'url(#sem-arrow-end)'
                          }
                          markerStart={
                            edge.arrow === 'both'
                              ? 'url(#sem-arrow-start)'
                              : undefined
                          }
                        />
                        {labelText && (
                          <g transform={`translate(${mx}, ${my})`}>
                            <rect
                              x={-pillW / 2}
                              y={-11}
                              width={pillW}
                              height={22}
                              rx={6}
                              className="fill-light-background dark:fill-[#121318]"
                              stroke={strokeColor}
                              strokeOpacity={isSel ? 1 : 0.45}
                              strokeWidth={1}
                            />
                            <text
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontSize={10.5}
                              className="fill-light-on-surface dark:fill-dark-on-surface font-body"
                            >
                              {labelText}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Nodos semánticos arrastrables */}
                {visibleIndices.map((idx) => {
                  const tuple = items[idx];
                  const n = safeMeta.nodes[idx];
                  const level = n?.level || 'branch';
                  const shape = n?.shape || 'box';
                  const color = n?.color || '#D8C56A';
                  const { w, h } = nodeSize(level);
                  const center = getNodeCenter(idx);
                  const isSel = activeSelected === idx;
                  const isSource = connectFrom === idx;

                  return (
                    <div
                      key={`sem-node-${idx}`}
                      style={{
                        left: `${center.x - w / 2}px`,
                        top: `${center.y - h / 2}px`,
                        width: `${w}px`,
                        height: `${h}px`,
                        touchAction: 'none',
                      }}
                      onPointerDown={(e) => startNodeDrag(e, idx)}
                      className={`absolute select-none ${
                        connectMode
                          ? 'cursor-crosshair'
                          : 'cursor-grab active:cursor-grabbing'
                      }`}
                    >
                      <svg
                        viewBox={`0 0 ${w} ${h}`}
                        className="absolute inset-0 w-full h-full overflow-visible drop-shadow-sm"
                        aria-hidden="true"
                      >
                        {shape === 'pill' && (
                          <>
                            <rect
                              x={2}
                              y={2}
                              width={w - 4}
                              height={h - 4}
                              rx={(h - 4) / 2}
                              className="fill-light-surface-container-low dark:fill-dark-surface-container"
                              stroke={isSource ? '#4ADE80' : color}
                              strokeWidth={
                                isSel || isSource
                                  ? 3
                                  : level === 'central'
                                    ? 2.5
                                    : 1.75
                              }
                            />
                            {level === 'central' && (
                              <rect
                                x={6}
                                y={6}
                                width={w - 12}
                                height={h - 12}
                                rx={(h - 12) / 2}
                                fill="none"
                                stroke={color}
                                strokeOpacity={0.45}
                                strokeWidth={1}
                              />
                            )}
                          </>
                        )}
                        {shape === 'box' && (
                          <rect
                            x={2}
                            y={2}
                            width={w - 4}
                            height={h - 4}
                            rx={12}
                            className="fill-light-surface-container-low dark:fill-dark-surface-container"
                            stroke={isSource ? '#4ADE80' : color}
                            strokeWidth={isSel || isSource ? 3 : 1.75}
                          />
                        )}
                        {shape === 'hex' && (
                          <polygon
                            points={`20,2 ${w - 20},2 ${w - 2},${h / 2} ${w - 20},${h - 2} 20,${h - 2} 2,${h / 2}`}
                            className="fill-light-surface-container-low dark:fill-dark-surface-container"
                            stroke={isSource ? '#4ADE80' : color}
                            strokeWidth={isSel || isSource ? 3 : 1.75}
                            strokeLinejoin="round"
                          />
                        )}
                      </svg>

                      <div className="relative z-10 h-full px-5 flex flex-col items-center justify-center text-center gap-0.5 pointer-events-none">
                        <span
                          className={`font-headline font-semibold leading-tight text-light-on-surface dark:text-dark-on-surface line-clamp-2 ${
                            level === 'central'
                              ? 'text-lg'
                              : level === 'detail'
                                ? 'text-sm'
                                : 'text-base'
                          }`}
                        >
                          {tuple[0] || 'Sin nombre'}
                        </span>
                        {tuple[1] && (
                          <span className="text-[10.5px] leading-tight text-light-on-surface-variant dark:text-dark-on-surface-variant truncate max-w-full">
                            {tuple[1]}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Editor de relación seleccionada */}
      {viewMode === 'map' && activeEdge && (
        <section className="rounded-xl border border-accent-gold bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Relación: {items[activeEdge.from]?.[0] || 'Nodo'} →{' '}
              {items[activeEdge.to]?.[0] || 'Nodo'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => deleteEdge(activeEdge.id)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs text-red-600 dark:text-red-400 border border-red-500/40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Quitar enlace</span>
              </button>
              <button
                type="button"
                aria-label="Cerrar editor de relación"
                onClick={() => setSelectedEdgeId(null)}
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              maxLength={40}
              value={activeEdge.label || ''}
              onChange={(e) =>
                updateEdge(activeEdge.id, { label: e.target.value })
              }
              placeholder="Palabra de enlace (ej. pertenece a, controla…)"
              className="flex-1 min-w-[200px] rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
            <button
              type="button"
              onClick={() =>
                updateEdge(activeEdge.id, {
                  style: activeEdge.style === 'dashed' ? 'solid' : 'dashed',
                })
              }
              className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
            >
              Línea: {activeEdge.style === 'dashed' ? 'Punteada' : 'Sólida'}
            </button>
            <button
              type="button"
              onClick={() =>
                updateEdge(activeEdge.id, {
                  arrow:
                    activeEdge.arrow === 'one'
                      ? 'both'
                      : activeEdge.arrow === 'both'
                        ? 'none'
                        : 'one',
                })
              }
              className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
            >
              Flecha:{' '}
              {activeEdge.arrow === 'both'
                ? '↔ Doble'
                : activeEdge.arrow === 'none'
                  ? '— Ninguna'
                  : '→ Simple'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {RELATION_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => updateEdge(activeEdge.id, { label: preset })}
                className="px-2.5 py-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant text-[11px] hover:border-accent-gold transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Inspector del nodo seleccionado */}
      {viewMode === 'map' && activeSelected !== null && items[activeSelected] && (
        <section className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                style={{
                  backgroundColor:
                    safeMeta.nodes[activeSelected]?.color || '#D8C56A',
                }}
                className="w-3 h-3 rounded-full"
              />
              <h2 className="font-title text-sm font-semibold">
                Personalizar concepto
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  addNode({
                    level:
                      safeMeta.nodes[activeSelected]?.level === 'central'
                        ? 'branch'
                        : 'detail',
                    parentIdx: activeSelected,
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                <GitFork className="w-3.5 h-3.5" />
                <span>+ Sub-rama</span>
              </button>
              <select
                aria-label="Nivel jerárquico"
                value={safeMeta.nodes[activeSelected]?.level || 'branch'}
                onChange={(e) =>
                  updateNodeMeta(activeSelected, {
                    level: e.target.value as 'central' | 'branch' | 'detail',
                  })
                }
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="central">Nivel: Central</option>
                <option value="branch">Nivel: Rama</option>
                <option value="detail">Nivel: Detalle</option>
              </select>
              <select
                aria-label="Forma del nodo"
                value={safeMeta.nodes[activeSelected]?.shape || 'box'}
                onChange={(e) =>
                  updateNodeMeta(activeSelected, {
                    shape: e.target.value as 'pill' | 'box' | 'hex',
                  })
                }
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="pill">Forma: Óvalo</option>
                <option value="box">Forma: Rectángulo</option>
                <option value="hex">Forma: Hexágono</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nombre del concepto / lugar
              </span>
              <input
                type="text"
                value={items[activeSelected][0] || ''}
                onChange={(e) =>
                  updateTuple(activeSelected, 0, e.target.value)
                }
                placeholder="Ej. Reino de Valia"
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tipo (ciudad, grupo, regla, magia)
              </span>
              <input
                type="text"
                value={items[activeSelected][1] || ''}
                onChange={(e) =>
                  updateTuple(activeSelected, 1, e.target.value)
                }
                placeholder="Ej. Ciudad portuaria"
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Obra
              </span>
              <input
                type="text"
                list="nanto-world-works"
                value={items[activeSelected][3] || ''}
                onChange={(e) =>
                  updateTuple(activeSelected, 3, e.target.value)
                }
                placeholder="Vincular a una obra"
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              />
              <datalist id="nanto-world-works">
                {workOptions.map((w) => (
                  <option key={w} value={w} />
                ))}
              </datalist>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Descripción / notas de lore
            </span>
            <textarea
              rows={2}
              value={items[activeSelected][2] || ''}
              onChange={(e) => updateTuple(activeSelected, 2, e.target.value)}
              placeholder="Historia, reglas, geografía o detalles clave…"
              className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Color:
              </span>
              {MAP_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.label}
                  aria-label={c.label}
                  onClick={() =>
                    updateNodeMeta(activeSelected, { color: c.hex })
                  }
                  style={{ backgroundColor: c.hex }}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    safeMeta.nodes[activeSelected]?.color === c.hex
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
                deleteNode(activeSelected);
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
                  : 'Eliminar nodo'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* VISTA LISTA (conservada) */}
      {viewMode === 'list' && (
        <div className="max-w-3xl w-full mx-auto flex flex-col gap-4">
          {visibleIndices.length === 0 ? (
            <div className="p-8 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-center text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Aún no hay lugares o conceptos. Pulsa «Nuevo nodo» para empezar.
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
                      ['Nombre', 0],
                      ['Tipo (ciudad, grupo, regla)', 1],
                      ['Descripción', 2],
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
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmDeleteIdx !== idx) {
                        setConfirmDeleteIdx(idx);
                        return;
                      }
                      deleteNode(idx);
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
