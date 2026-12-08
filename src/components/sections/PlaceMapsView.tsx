import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Castle,
  Compass,
  ImagePlus,
  Landmark,
  Layers,
  MapPin,
  Plus,
  RotateCcw,
  Route,
  Sparkles,
  Trash2,
  Trees,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  MAP_LAYERS,
  MAP_PIN_CATEGORIES,
  NANTO_COLORS,
  PlaceMap,
  PlaceMapCanvasStyle,
  PlaceMapPin,
  PlaceMapRoute,
  Project,
  WorldTuple,
} from '../../types/nanto';
import { pickAndResizeImage } from '../../lib/nantoUtils';

interface PlaceMapsViewProps {
  maps: PlaceMap[];
  projects: Project[];
  worldItems: WorldTuple[];
  onChange: (nextMaps: PlaceMap[]) => void;
}

const BASE_STYLES: Array<{
  id: PlaceMapCanvasStyle;
  label: string;
}> = [
  { id: 'topographic', label: 'Topográfico' },
  { id: 'parchment', label: 'Pergamino' },
  { id: 'stellar', label: 'Estelar' },
  { id: 'grid', label: 'Cuadrícula' },
];

const PIN_PALETTE = [
  ...NANTO_COLORS,
  '#F59E0B',
  '#E3E2E9',
] as const;

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

function renderCategoryIcon(category: string, className = 'w-3.5 h-3.5') {
  switch (category) {
    case 'Ciudad':
      return <Landmark className={className} />;
    case 'Fortaleza':
      return <Castle className={className} />;
    case 'Naturaleza':
      return <Trees className={className} />;
    case 'Puerto':
      return <Anchor className={className} />;
    case 'Santuario':
      return <Sparkles className={className} />;
    case 'Ruina':
      return <Compass className={className} />;
    default:
      return <MapPin className={className} />;
  }
}

const BaseCanvasSvg: React.FC<{ styleId: PlaceMapCanvasStyle }> = ({
  styleId,
}) => {
  if (styleId === 'parchment') {
    return (
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block select-none pointer-events-none"
      >
        <defs>
          <radialGradient id="parchBg" cx="50%" cy="45%" r="70%">
            <stop offset="0%" stopColor="#efe4c8" />
            <stop offset="100%" stopColor="#d4c196" />
          </radialGradient>
        </defs>
        <rect width="1000" height="600" fill="url(#parchBg)" />
        <rect
          x="18"
          y="18"
          width="964"
          height="564"
          fill="none"
          stroke="#7b643b"
          strokeWidth="2"
          strokeOpacity="0.45"
        />
        <rect
          x="26"
          y="26"
          width="948"
          height="548"
          fill="none"
          stroke="#7b643b"
          strokeWidth="1"
          strokeDasharray="6 4"
          strokeOpacity="0.35"
        />
        <path
          d="M 140 420 Q 240 280 390 310 T 680 240 T 880 350"
          fill="none"
          stroke="#8a6f42"
          strokeWidth="1.5"
          strokeOpacity="0.28"
        />
        <path
          d="M 110 210 Q 320 120 520 190 T 890 150"
          fill="none"
          stroke="#8a6f42"
          strokeWidth="1"
          strokeDasharray="3 5"
          strokeOpacity="0.25"
        />
        {/* Rosa de los vientos */}
        <g transform="translate(910, 510)" stroke="#6d5630" strokeOpacity="0.45">
          <circle r="30" fill="none" strokeWidth="1" />
          <line x1="0" y1="-36" x2="0" y2="36" strokeWidth="1.2" />
          <line x1="-36" y1="0" x2="36" y2="0" strokeWidth="1.2" />
          <polygon points="0,-30 6,-8 -6,-8" fill="#6d5630" fillOpacity="0.5" />
          <text
            x="0"
            y="-40"
            textAnchor="middle"
            fontSize="11"
            fill="#5b4623"
            fontFamily="serif"
          >
            N
          </text>
        </g>
      </svg>
    );
  }

  if (styleId === 'stellar') {
    const stars = [
      [80, 90, 1.5], [160, 210, 1], [230, 70, 2], [310, 420, 1.2],
      [420, 130, 1.8], [510, 310, 1.4], [620, 80, 1], [710, 190, 2.1],
      [840, 120, 1.3], [910, 260, 1.6], [140, 500, 1.4], [280, 540, 1],
      [460, 480, 1.8], [600, 520, 1.2], [780, 430, 1.7], [890, 490, 1.1],
      [360, 260, 1], [540, 180, 1.5], [670, 360, 1.3], [190, 340, 1.6],
      [760, 90, 1.2], [930, 70, 1.4], [55, 320, 1.1], [480, 60, 1.3],
    ];
    return (
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block select-none pointer-events-none"
      >
        <defs>
          <radialGradient id="stellarBg" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#1b1c2a" />
            <stop offset="100%" stopColor="#090a10" />
          </radialGradient>
        </defs>
        <rect width="1000" height="600" fill="url(#stellarBg)" />
        <g stroke="#D8C56A" strokeOpacity="0.12" fill="none">
          <circle cx="500" cy="300" r="95" />
          <circle cx="500" cy="300" r="190" strokeDasharray="4 6" />
          <circle cx="500" cy="300" r="285" />
          <line x1="500" y1="0" x2="500" y2="600" />
          <line x1="0" y1="300" x2="1000" y2="300" />
        </g>
        {stars.map(([x, y, r], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={r}
            fill={i % 4 === 0 ? '#D8C56A' : '#E3E2E9'}
            fillOpacity={0.55}
          />
        ))}
      </svg>
    );
  }

  if (styleId === 'grid') {
    return (
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block select-none pointer-events-none"
      >
        <defs>
          <pattern
            id="nantoGrid"
            width="40"
            height="40"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="#8f8a7a"
              strokeWidth="0.6"
              strokeOpacity="0.22"
            />
          </pattern>
        </defs>
        <rect width="1000" height="600" fill="#18191e" />
        <rect width="1000" height="600" fill="url(#nantoGrid)" />
        <line
          x1="500"
          y1="0"
          x2="500"
          y2="600"
          stroke="#D8C56A"
          strokeOpacity="0.18"
          strokeDasharray="6 6"
        />
        <line
          x1="0"
          y1="300"
          x2="1000"
          y2="300"
          stroke="#D8C56A"
          strokeOpacity="0.18"
          strokeDasharray="6 6"
        />
      </svg>
    );
  }

  // Topográfico (por defecto)
  return (
    <svg
      viewBox="0 0 1000 600"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full block select-none pointer-events-none"
    >
      <rect width="1000" height="600" fill="#14181a" />
      <g fill="none" stroke="#7FB8A4" strokeOpacity="0.18" strokeWidth="1.2">
        <path d="M 110 310 C 160 150, 360 110, 480 210 C 590 300, 490 480, 310 470 C 170 460, 70 420, 110 310 Z" />
        <path d="M 165 305 C 200 200, 345 165, 435 235 C 510 295, 440 425, 315 415 C 215 405, 135 380, 165 305 Z" />
        <path d="M 225 300 C 248 242, 330 220, 385 262 C 428 295, 388 368, 315 362 C 258 358, 208 340, 225 300 Z" />
        <path d="M 590 190 C 660 95, 845 100, 895 215 C 940 315, 860 465, 725 460 C 610 455, 535 280, 590 190 Z" />
        <path d="M 645 215 C 695 145, 815 150, 848 230 C 878 300, 818 405, 730 400 C 655 395, 608 275, 645 215 Z" />
        <path d="M 700 245 C 728 205, 785 210, 800 250 C 815 290, 782 340, 738 338 C 700 335, 680 278, 700 245 Z" />
      </g>
      <path
        d="M 0 510 Q 250 470 500 520 T 1000 490"
        fill="none"
        stroke="#8AAFD9"
        strokeOpacity="0.22"
        strokeWidth="2"
      />
      <g transform="translate(925, 525)" stroke="#D8C56A" strokeOpacity="0.45">
        <circle r="24" fill="none" strokeWidth="1" />
        <polygon points="0,-20 5,-5 -5,-5" fill="#D8C56A" fillOpacity="0.55" />
        <text
          x="0"
          y="-28"
          textAnchor="middle"
          fontSize="10"
          fill="#D8C56A"
          fontFamily="monospace"
        >
          N
        </text>
      </g>
    </svg>
  );
};

export const PlaceMapsView: React.FC<PlaceMapsViewProps> = ({
  maps,
  projects,
  worldItems,
  onChange,
}) => {
  const [activeMapId, setActiveMapId] = useState<string>(maps[0]?.id || '');
  const [tool, setTool] = useState<'select' | 'pin' | 'route'>('select');
  const [routeFromId, setRouteFromId] = useState<string | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [hiddenLayers, setHiddenLayers] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [confirmDeleteMap, setConfirmDeleteMap] = useState(false);

  const [draggingPin, setDraggingPin] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);

  const surfaceRef = useRef<HTMLDivElement>(null);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const activeMap = useMemo(
    () => maps.find((m) => m.id === activeMapId) || maps[0] || null,
    [maps, activeMapId]
  );

  useEffect(() => {
    if (activeMap && activeMap.id !== activeMapId) {
      setActiveMapId(activeMap.id);
    }
  }, [activeMap, activeMapId]);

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
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setTool((prev) => (prev === 'route' ? 'select' : 'route'));
        setRouteFromId(null);
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setTool((prev) => (prev === 'pin' ? 'select' : 'pin'));
        setRouteFromId(null);
      } else if (e.key === 'Escape') {
        setTool('select');
        setRouteFromId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const updateActiveMap = (updater: (m: PlaceMap) => PlaceMap) => {
    if (!activeMap) return;
    onChange(maps.map((m) => (m.id === activeMap.id ? updater(m) : m)));
  };

  const createMap = (style: PlaceMapCanvasStyle = 'topographic') => {
    const newMap: PlaceMap = {
      id: makeId('map'),
      name: `Mapa ${maps.length + 1}`,
      work: projects[0]?.t || '',
      baseStyle: style,
      pins: [],
      routes: [],
    };
    onChange([...maps, newMap]);
    setActiveMapId(newMap.id);
    setSelectedPinId(null);
    setSelectedRouteId(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setConfirmDeleteMap(false);
  };

  const deleteActiveMap = () => {
    if (!activeMap) return;
    const next = maps.filter((m) => m.id !== activeMap.id);
    onChange(next);
    setActiveMapId(next[0]?.id || '');
    setSelectedPinId(null);
    setSelectedRouteId(null);
    setConfirmDeleteMap(false);
  };

  const handleUploadMapImage = () => {
    pickAndResizeImage({ maxSize: 1100, quality: 0.72 }, (src) => {
      if (!activeMap) {
        const newMap: PlaceMap = {
          id: makeId('map'),
          name: `Mapa ${maps.length + 1}`,
          work: projects[0]?.t || '',
          baseStyle: 'grid',
          image: src,
          pins: [],
          routes: [],
        };
        onChange([...maps, newMap]);
        setActiveMapId(newMap.id);
      } else {
        updateActiveMap((m) => ({ ...m, image: src }));
      }
    });
  };

  const toggleLayer = (layer: string) => {
    setHiddenLayers((prev) => {
      const next = new Set(prev);
      if (next.has(layer)) next.delete(layer);
      else next.add(layer);
      return next;
    });
  };

  const clientToPercent = (
    clientX: number,
    clientY: number
  ): { x: number; y: number } | null => {
    const el = surfaceRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = Math.max(
      2,
      Math.min(98, ((clientX - rect.left) / rect.width) * 100)
    );
    const y = Math.max(
      2,
      Math.min(98, ((clientY - rect.top) / rect.height) * 100)
    );
    return {
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
    };
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeMap) return;
    if (tool !== 'pin') return;
    const coords = clientToPercent(e.clientX, e.clientY);
    if (!coords) return;
    const newPin: PlaceMapPin = {
      id: makeId('pin'),
      label: `Lugar ${activeMap.pins.length + 1}`,
      category: 'Ciudad',
      layer: 'Geografía',
      x: coords.x,
      y: coords.y,
      color: NANTO_COLORS[activeMap.pins.length % NANTO_COLORS.length],
      notes: '',
    };
    updateActiveMap((m) => ({ ...m, pins: [...m.pins, newPin] }));
    setSelectedPinId(newPin.id);
    setSelectedRouteId(null);
    setTool('select');
  };

  const handleSurfacePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tool !== 'select') return;
    if ((e.target as HTMLElement).closest('[data-pin],[data-route]')) return;
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleSurfacePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingPin) {
      const coords = clientToPercent(e.clientX, e.clientY);
      if (coords) {
        setDraggingPin({ id: draggingPin.id, x: coords.x, y: coords.y });
      }
      return;
    }
    if (panDragRef.current) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      setPan({
        x: panDragRef.current.origX + dx,
        y: panDragRef.current.origY + dy,
      });
    }
  };

  const handleSurfacePointerUp = () => {
    if (draggingPin) {
      const finalPin = draggingPin;
      setDraggingPin(null);
      updateActiveMap((m) => ({
        ...m,
        pins: m.pins.map((p) =>
          p.id === finalPin.id ? { ...p, x: finalPin.x, y: finalPin.y } : p
        ),
      }));
    }
    panDragRef.current = null;
  };

  const handlePinClick = (pin: PlaceMapPin, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!activeMap) return;
    if (tool === 'route') {
      if (!routeFromId) {
        setRouteFromId(pin.id);
        return;
      }
      if (routeFromId === pin.id) {
        setRouteFromId(null);
        return;
      }
      const newRoute: PlaceMapRoute = {
        id: makeId('rt'),
        fromPinId: routeFromId,
        toPinId: pin.id,
        label: '',
        style: 'dashed',
        color: '#D8C56A',
      };
      updateActiveMap((m) => ({ ...m, routes: [...m.routes, newRoute] }));
      setRouteFromId(null);
      setSelectedRouteId(newRoute.id);
      setSelectedPinId(null);
      setTool('select');
      return;
    }
    setSelectedPinId(pin.id);
    setSelectedRouteId(null);
  };

  const visiblePins = useMemo(() => {
    if (!activeMap) return [];
    return activeMap.pins.filter((p) => !hiddenLayers.has(p.layer || 'Geografía'));
  }, [activeMap, hiddenLayers]);

  const pinCoordsMap = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    for (const p of visiblePins) {
      if (draggingPin && draggingPin.id === p.id) {
        map.set(p.id, { x: draggingPin.x, y: draggingPin.y });
      } else {
        map.set(p.id, { x: p.x, y: p.y });
      }
    }
    return map;
  }, [visiblePins, draggingPin]);

  const selectedPin =
    activeMap?.pins.find((p) => p.id === selectedPinId) || null;
  const selectedRoute =
    activeMap?.routes.find((r) => r.id === selectedRouteId) || null;

  if (!activeMap) {
    return (
      <section className="rounded-2xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-8 sm:p-10 flex flex-col items-center text-center gap-4">
        <Compass className="w-10 h-10 text-accent-gold" />
        <div className="max-w-md flex flex-col gap-1.5">
          <h2 className="font-headline text-2xl font-medium">
            Atlas interactivo de lugares
          </h2>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Crea un lienzo cartográfico (topográfico, pergamino, estelar o
            cuadrícula) o sube tu propio mapa para colocar pines, capas y rutas
            de viaje.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => createMap('topographic')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Crear mapa base
          </button>
          <button
            type="button"
            onClick={handleUploadMapImage}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:border-accent-gold"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            Subir imagen de mapa
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Selector de mapas y metadatos */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <select
            aria-label="Seleccionar mapa"
            value={activeMap.id}
            onChange={(e) => {
              setActiveMapId(e.target.value);
              setSelectedPinId(null);
              setSelectedRouteId(null);
              setRouteFromId(null);
              setConfirmDeleteMap(false);
            }}
            className="rounded-lg bg-light-background dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs font-medium"
          >
            {maps.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.pins.length} pines)
              </option>
            ))}
          </select>

          <input
            type="text"
            aria-label="Nombre del mapa"
            value={activeMap.name}
            maxLength={100}
            onChange={(e) =>
              updateActiveMap((m) => ({ ...m, name: e.target.value }))
            }
            placeholder="Nombre del mapa"
            className="rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs font-medium min-w-[140px]"
          />

          {projects.length > 0 && (
            <select
              aria-label="Obra vinculada"
              value={activeMap.work || ''}
              onChange={(e) =>
                updateActiveMap((m) => ({ ...m, work: e.target.value }))
              }
              className="rounded-lg bg-light-background dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs"
            >
              <option value="">Sin obra vinculada</option>
              {projects.map((p, i) => (
                <option key={i} value={p.t}>
                  {p.t || 'Sin título'}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => createMap('topographic')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:border-accent-gold"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo mapa
          </button>
          <button
            type="button"
            onClick={() => {
              if (!confirmDeleteMap) {
                setConfirmDeleteMap(true);
                return;
              }
              deleteActiveMap();
            }}
            onBlur={() => setConfirmDeleteMap(false)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              confirmDeleteMap
                ? 'bg-red-600 text-white'
                : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {confirmDeleteMap ? 'Confirmar' : 'Eliminar'}
          </button>
        </div>
      </div>

      {/* Barra de herramientas */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTool((t) => (t === 'pin' ? 'select' : 'pin'));
              setRouteFromId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              tool === 'pin'
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'border border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            {tool === 'pin' ? 'Haz clic en el mapa…' : 'Colocar pin (P)'}
          </button>

          <button
            type="button"
            onClick={() => {
              setTool((t) => (t === 'route' ? 'select' : 'route'));
              setRouteFromId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              tool === 'route'
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'border border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold'
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            {tool === 'route'
              ? routeFromId
                ? 'Elige pin destino…'
                : 'Elige pin origen…'
              : 'Trazar ruta (R)'}
          </button>

          <button
            type="button"
            onClick={handleUploadMapImage}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:border-accent-gold"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            {activeMap.image ? 'Cambiar imagen' : 'Subir imagen'}
          </button>

          {activeMap.image ? (
            <button
              type="button"
              onClick={() =>
                updateActiveMap((m) => ({ ...m, image: undefined }))
              }
              className="text-xs underline text-light-on-surface-variant dark:text-dark-on-surface-variant px-1"
            >
              Usar lienzo base
            </button>
          ) : (
            <select
              aria-label="Estilo de lienzo base"
              value={activeMap.baseStyle}
              onChange={(e) =>
                updateActiveMap((m) => ({
                  ...m,
                  baseStyle: e.target.value as PlaceMapCanvasStyle,
                }))
              }
              className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs"
            >
              {BASE_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  Lienzo: {s.label}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Zoom y reinicio */}
        <div className="inline-flex items-center gap-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant p-0.5">
          <button
            type="button"
            aria-label="Alejar"
            onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))}
            className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono tabular-nums px-1.5">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Acercar"
            onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.2).toFixed(1)))}
            className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Restablecer vista"
            title="Centrar mapa"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="w-7 h-7 inline-flex items-center justify-center rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Filtro de capas */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <Layers className="w-3.5 h-3.5" />
          Capas:
        </span>
        {MAP_LAYERS.map((layer) => {
          const active = !hiddenLayers.has(layer);
          return (
            <button
              key={layer}
              type="button"
              onClick={() => toggleLayer(layer)}
              className={`px-2.5 py-1 rounded-md border text-xs transition-colors ${
                active
                  ? 'border-accent-gold/60 bg-accent-gold/10 text-light-on-surface dark:text-dark-on-surface'
                  : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant/60 dark:text-dark-on-surface-variant/60 line-through'
              }`}
            >
              {layer}
            </button>
          );
        })}
      </div>

      {/* Lienzo + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div
          className={`${
            selectedPin || selectedRoute ? 'lg:col-span-8' : 'lg:col-span-12'
          } relative rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-black/90 overflow-hidden aspect-[16/10] min-h-[340px] touch-none ${
            tool === 'pin'
              ? 'cursor-crosshair'
              : tool === 'select'
                ? 'cursor-grab active:cursor-grabbing'
                : 'cursor-pointer'
          }`}
          onPointerDown={handleSurfacePointerDown}
          onPointerMove={handleSurfacePointerMove}
          onPointerUp={handleSurfacePointerUp}
          onPointerCancel={handleSurfacePointerUp}
        >
          <div
            ref={surfaceRef}
            onClick={handleSurfaceClick}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="relative w-full h-full transition-transform duration-75"
          >
            {activeMap.image ? (
              <img
                src={activeMap.image}
                alt={activeMap.name}
                draggable={false}
                className="w-full h-full object-contain select-none pointer-events-none"
              />
            ) : (
              <BaseCanvasSvg styleId={activeMap.baseStyle} />
            )}

            {/* Capa SVG de rutas */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              {activeMap.routes.map((rt) => {
                const a = pinCoordsMap.get(rt.fromPinId);
                const b = pinCoordsMap.get(rt.toPinId);
                if (!a || !b) return null;
                const isSelected = rt.id === selectedRouteId;
                return (
                  <g key={rt.id} data-route={rt.id}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="transparent"
                      strokeWidth="3"
                      className="pointer-events-auto cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRouteId(rt.id);
                        setSelectedPinId(null);
                      }}
                    />
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={rt.color || '#D8C56A'}
                      strokeWidth={isSelected ? '0.85' : '0.55'}
                      strokeDasharray={rt.style === 'solid' ? undefined : '1.8 1.2'}
                      strokeLinecap="round"
                      strokeOpacity={isSelected ? 1 : 0.85}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Etiquetas de rutas */}
            {activeMap.routes.map((rt) => {
              if (!rt.label?.trim()) return null;
              const a = pinCoordsMap.get(rt.fromPinId);
              const b = pinCoordsMap.get(rt.toPinId);
              if (!a || !b) return null;
              return (
                <button
                  key={`lbl-${rt.id}`}
                  type="button"
                  data-route={rt.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedRouteId(rt.id);
                    setSelectedPinId(null);
                  }}
                  style={{
                    left: `${(a.x + b.x) / 2}%`,
                    top: `${(a.y + b.y) / 2}%`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-black/75 text-[#F5E183] text-[10px] font-medium whitespace-nowrap border border-white/15"
                >
                  {rt.label}
                </button>
              );
            })}

            {/* Pines */}
            {visiblePins.map((pin) => {
              const pos = pinCoordsMap.get(pin.id) || { x: pin.x, y: pin.y };
              const isSelected = pin.id === selectedPinId;
              const isRouteOrigin = pin.id === routeFromId;
              return (
                <div
                  key={pin.id}
                  data-pin={pin.id}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                  onPointerDown={(e) => {
                    if (tool !== 'select') return;
                    e.stopPropagation();
                    setDraggingPin({ id: pin.id, x: pin.x, y: pin.y });
                    (e.currentTarget as HTMLElement).setPointerCapture(
                      e.pointerId
                    );
                  }}
                  onClick={(e) => handlePinClick(pin, e)}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 select-none cursor-pointer group"
                >
                  <span
                    style={{ backgroundColor: pin.color || '#D8C56A' }}
                    className={`w-7 h-7 rounded-full text-black inline-flex items-center justify-center shadow-md border-2 transition-transform ${
                      isSelected || isRouteOrigin
                        ? 'border-white scale-125'
                        : 'border-black/60 group-hover:scale-110'
                    }`}
                  >
                    {renderCategoryIcon(pin.category)}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-medium whitespace-nowrap max-w-[120px] truncate shadow">
                    {pin.label || 'Lugar'}
                  </span>
                </div>
              );
            })}
          </div>

          {activeMap.pins.length === 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4">
              <span className="px-3 py-1 rounded-full bg-black/75 text-white/90 text-xs">
                Pulsa «Colocar pin (P)» y haz clic sobre el mapa para marcar tu
                primer lugar.
              </span>
            </div>
          )}
        </div>

        {/* Inspector lateral de pin */}
        {selectedPin && (
          <aside className="lg:col-span-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-xl font-medium truncate">
                Editar pin
              </h3>
              <button
                type="button"
                aria-label="Cerrar inspector"
                onClick={() => setSelectedPinId(null)}
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nombre del lugar
              </span>
              <input
                type="text"
                maxLength={80}
                value={selectedPin.label}
                onChange={(e) =>
                  updateActiveMap((m) => ({
                    ...m,
                    pins: m.pins.map((p) =>
                      p.id === selectedPin.id
                        ? { ...p, label: e.target.value }
                        : p
                    ),
                  }))
                }
                className="rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1.5 text-sm"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Categoría
                </span>
                <select
                  value={selectedPin.category}
                  onChange={(e) =>
                    updateActiveMap((m) => ({
                      ...m,
                      pins: m.pins.map((p) =>
                        p.id === selectedPin.id
                          ? { ...p, category: e.target.value }
                          : p
                      ),
                    }))
                  }
                  className="rounded-lg bg-light-background dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-2 py-1.5 text-xs"
                >
                  {MAP_PIN_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Capa
                </span>
                <select
                  value={selectedPin.layer}
                  onChange={(e) =>
                    updateActiveMap((m) => ({
                      ...m,
                      pins: m.pins.map((p) =>
                        p.id === selectedPin.id
                          ? { ...p, layer: e.target.value }
                          : p
                      ),
                    }))
                  }
                  className="rounded-lg bg-light-background dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-2 py-1.5 text-xs"
                >
                  {MAP_LAYERS.map((layer) => (
                    <option key={layer} value={layer}>
                      {layer}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {worldItems.length > 0 && (
              <label className="flex flex-col gap-1 text-xs">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Vincular a nodo de Universo
                </span>
                <select
                  value={selectedPin.worldRef || ''}
                  onChange={(e) =>
                    updateActiveMap((m) => ({
                      ...m,
                      pins: m.pins.map((p) =>
                        p.id === selectedPin.id
                          ? { ...p, worldRef: e.target.value || undefined }
                          : p
                      ),
                    }))
                  }
                  className="rounded-lg bg-light-background dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-2 py-1.5 text-xs"
                >
                  <option value="">Ninguno</option>
                  {worldItems.map((w, i) => (
                    <option key={i} value={w[0]}>
                      {w[0] || `Elemento ${i + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Color
              </span>
              <div className="flex flex-wrap gap-2">
                {PIN_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Color ${hex}`}
                    onClick={() =>
                      updateActiveMap((m) => ({
                        ...m,
                        pins: m.pins.map((p) =>
                          p.id === selectedPin.id ? { ...p, color: hex } : p
                        ),
                      }))
                    }
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full border border-black/20 ${
                      selectedPin.color === hex
                        ? 'ring-2 ring-offset-1 ring-light-on-surface dark:ring-white dark:ring-offset-black'
                        : ''
                    }`}
                  />
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Notas del lugar
              </span>
              <textarea
                rows={3}
                maxLength={1000}
                value={selectedPin.notes || ''}
                onChange={(e) =>
                  updateActiveMap((m) => ({
                    ...m,
                    pins: m.pins.map((p) =>
                      p.id === selectedPin.id
                        ? { ...p, notes: e.target.value }
                        : p
                    ),
                  }))
                }
                placeholder="Clima, habitantes, secretos, escenas que ocurren aquí…"
                className="rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-xs"
              />
            </label>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                ({selectedPin.x}%, {selectedPin.y}%)
              </span>
              <button
                type="button"
                onClick={() => {
                  const id = selectedPin.id;
                  updateActiveMap((m) => ({
                    ...m,
                    pins: m.pins.filter((p) => p.id !== id),
                    routes: m.routes.filter(
                      (r) => r.fromPinId !== id && r.toPinId !== id
                    ),
                  }));
                  setSelectedPinId(null);
                }}
                className="inline-flex items-center gap-1 text-xs text-red-500 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar pin
              </button>
            </div>
          </aside>
        )}

        {/* Inspector lateral de ruta */}
        {selectedRoute && (
          <aside className="lg:col-span-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-headline text-xl font-medium">Editar ruta</h3>
              <button
                type="button"
                aria-label="Cerrar inspector"
                onClick={() => setSelectedRouteId(null)}
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Etiqueta o duración de viaje
              </span>
              <input
                type="text"
                maxLength={80}
                value={selectedRoute.label || ''}
                onChange={(e) =>
                  updateActiveMap((m) => ({
                    ...m,
                    routes: m.routes.map((r) =>
                      r.id === selectedRoute.id
                        ? { ...r, label: e.target.value }
                        : r
                    ),
                  }))
                }
                placeholder="Ej. 3 días a caballo · Ruta comercial"
                className="rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1.5 text-sm"
              />
            </label>

            <div className="flex gap-2">
              {(['dashed', 'solid'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() =>
                    updateActiveMap((m) => ({
                      ...m,
                      routes: m.routes.map((r) =>
                        r.id === selectedRoute.id ? { ...r, style: st } : r
                      ),
                    }))
                  }
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium border ${
                    (selectedRoute.style || 'dashed') === st
                      ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
                      : 'border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  {st === 'dashed' ? 'Punteada' : 'Sólida'}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {PIN_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Color ruta ${hex}`}
                  onClick={() =>
                    updateActiveMap((m) => ({
                      ...m,
                      routes: m.routes.map((r) =>
                        r.id === selectedRoute.id ? { ...r, color: hex } : r
                      ),
                    }))
                  }
                  style={{ backgroundColor: hex }}
                  className={`w-6 h-6 rounded-full border border-black/20 ${
                    (selectedRoute.color || '#D8C56A') === hex
                      ? 'ring-2 ring-offset-1 ring-light-on-surface dark:ring-white dark:ring-offset-black'
                      : ''
                  }`}
                />
              ))}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  const id = selectedRoute.id;
                  updateActiveMap((m) => ({
                    ...m,
                    routes: m.routes.filter((r) => r.id !== id),
                  }));
                  setSelectedRouteId(null);
                }}
                className="inline-flex items-center gap-1 text-xs text-red-500 hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar ruta
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
