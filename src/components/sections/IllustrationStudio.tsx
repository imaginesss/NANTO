import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eraser,
  Film,
  Hand,
  Layers,
  Lock,
  Minus,
  Paintbrush,
  PenTool,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Upload,
} from 'lucide-react';
import { SectionId } from '../../types/nanto';

export interface StudioLaunchTarget {
  projectIdx?: number;
  chapterIdx?: number;
  label?: string;
  openArtId?: string;
}

export interface CustomBrush {
  id: string;
  name: string;
  category: 'Básico' | 'Tinta' | 'Textura' | 'Importado';
  size: number;
  opacity: number;
  spacing: number;
  hardness: number;
  stabilizer: number;
  tipImageUrl?: string;
  lockedByAd?: boolean;
  source?: 'built-in' | 'ibispaint-import' | 'image-tip';
}

export interface IllustrationStudioProps {
  launchTarget?: StudioLaunchTarget | null;
  previousSection?: SectionId;
  onBack?: () => void;
  onNavigate?: (section: SectionId) => void;
  onSaveArtwork?: (dataUrl: string, artId: string) => void;
}

interface DrawPoint {
  x: number;
  y: number;
}

const BRUSHES_STORAGE_KEY = 'nanto_ibis_brushes_v1';
const UNLOCKED_ADS_STORAGE_KEY = 'nanto_unlocked_ad_brushes_v1';
const CANVAS_W = 1024;
const CANVAS_H = 1024;
const MAX_HISTORY = 12;

const DEFAULT_BRUSHES: CustomBrush[] = [
  {
    id: 'pen-fade',
    name: 'Pluma Desvanecida',
    category: 'Tinta',
    size: 6,
    opacity: 0.95,
    spacing: 0.14,
    hardness: 0.9,
    stabilizer: 0.45,
    source: 'built-in',
  },
  {
    id: 'dip-pen-hard',
    name: 'Estilográfica Firme',
    category: 'Tinta',
    size: 5,
    opacity: 1,
    spacing: 0.12,
    hardness: 0.98,
    stabilizer: 0.35,
    source: 'built-in',
  },
  {
    id: 'airbrush-soft',
    name: 'Aerógrafo Suave',
    category: 'Básico',
    size: 38,
    opacity: 0.25,
    spacing: 0.18,
    hardness: 0.06,
    stabilizer: 0.25,
    source: 'built-in',
  },
  {
    id: 'marker-felt',
    name: 'Rotulador de Trazo',
    category: 'Básico',
    size: 20,
    opacity: 0.65,
    spacing: 0.18,
    hardness: 0.75,
    stabilizer: 0.2,
    source: 'built-in',
  },
  {
    id: 'halftone-pro',
    name: 'Trama Manga / Grit',
    category: 'Textura',
    size: 24,
    opacity: 0.85,
    spacing: 0.34,
    hardness: 0.85,
    stabilizer: 0.2,
    lockedByAd: true,
    source: 'built-in',
  },
  {
    id: 'watercolor-bloom',
    name: 'Acuarela Expandida',
    category: 'Textura',
    size: 42,
    opacity: 0.35,
    spacing: 0.24,
    hardness: 0.2,
    stabilizer: 0.4,
    lockedByAd: true,
    source: 'built-in',
  },
];

const SWATCHES = [
  '#141416',
  '#FFFFFF',
  '#E53935',
  '#FB8C00',
  '#FDD835',
  '#43A047',
  '#1E88E5',
  '#8E24AA',
  '#F48FB1',
  '#8D6E63',
];

function distPts(a: DrawPoint, b: DrawPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export const IllustrationStudio: React.FC<IllustrationStudioProps> = ({
  launchTarget,
  previousSection,
  onBack,
  onNavigate,
  onSaveArtwork,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const transformRef = useRef<HTMLDivElement | null>(null);
  const tipCacheRef = useRef>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const historyRef = useRef<ImageData[]>([]);
  const redoRef = useRef<ImageData[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const [brushes, setBrushes] = useState<CustomBrush[]>(() => {
    try {
      const saved = localStorage.getItem(BRUSHES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CustomBrush[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignora errores
    }
    return DEFAULT_BRUSHES;
  });

  const [unlockedAdIds, setUnlockedAdIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(UNLOCKED_ADS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [activeBrushId, setActiveBrushId] = useState<string>(
    DEFAULT_BRUSHES[0].id
  );
  const [toolMode, setToolMode] = useState<'brush' | 'eraser' | 'pan'>('brush');
  const [color, setColor] = useState<string>('#141416');
  const [brushSize, setBrushSize] = useState<number>(6);
  const [brushOpacity, setBrushOpacity] = useState<number>(0.95);
  const [stabilizer, setStabilizer] = useState<number>(0.45);
  const [showBrushDrawer, setShowBrushDrawer] = useState<boolean>(false);
  const [showExtraSliders, setShowExtraSliders] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [zoomPercent, setZoomPercent] = useState<number>(100);

  const [pendingAdBrush, setPendingAdBrush] = useState<CustomBrush | null>(null);
  const [adSecondsLeft, setAdSecondsLeft] = useState<number>(0);

  // Transformación en ref para mover/zoom con 2 dedos sin trabas
  const viewRef = useRef<{ scale: number; x: number; y: number }>({
    scale: 1,
    x: 0,
    y: 0,
  });
  const rafRef = useRef<number | null>(null);

  const isDrawingRef = useRef<boolean>(false);
  const isPanningRef = useRef<boolean>(false);
  const lastPtRef = useRef<DrawPoint | null>(null);
  const smoothPtRef = useRef<DrawPoint | null>(null);
  const carryDistRef = useRef<number>(0);
  const pointersRef = useRef>(new Map());
  const pinchRef = useRef<{
    startDist: number;
    startScale: number;
    startMid: DrawPoint;
    startView: { scale: number; x: number; y: number };
  } | null>(null);

  const activeBrush = useMemo(
    () => brushes.find((b) => b.id === activeBrushId) || brushes[0],
    [brushes, activeBrushId]
  );

  const isBrushLocked = useCallback(
    (brush: CustomBrush) =>
      Boolean(brush.lockedByAd) && !unlockedAdIds.includes(brush.id),
    [unlockedAdIds]
  );

  const applyTransform = useCallback((updateZoomText = false) => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const el = transformRef.current;
      const { scale, x, y } = viewRef.current;
      if (el) {
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(
          1
        )}px, 0) scale(${scale.toFixed(3)})`;
      }
      if (updateZoomText) {
        setZoomPercent(Math.round(scale * 100));
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(BRUSHES_STORAGE_KEY, JSON.stringify(brushes));
    } catch {
      // ignora errores
    }
  }, [brushes]);

  useEffect(() => {
    try {
      localStorage.setItem(
        UNLOCKED_ADS_STORAGE_KEY,
        JSON.stringify(unlockedAdIds)
      );
    } catch {
      // ignora errores
    }
  }, [unlockedAdIds]);

  useEffect(() => {
    brushes.forEach((b) => {
      if (b.tipImageUrl && !tipCacheRef.current.has(b.id)) {
        const img = new Image();
        img.src = b.tipImageUrl;
        img.onload = () => {
          tipCacheRef.current.set(b.id, img);
        };
      }
    });
  }, [brushes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    historyRef.current = [ctx.getImageData(0, 0, CANVAS_W, CANVAS_H)];
    redoRef.current = [];
    setCanUndo(false);
    setCanRedo(false);
  }, []);

  useEffect(() => {
    if (!pendingAdBrush || adSecondsLeft <= 0) return;
    const timer = window.setTimeout(() => {
      setAdSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pendingAdBrush, adSecondsLeft]);

  const syncHistory = () => {
    setCanUndo(historyRef.current.length > 1);
    setCanRedo(redoRef.current.length > 0);
  };

  const pushHistory = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    historyRef.current = [...historyRef.current.slice(-(MAX_HISTORY - 1)), snap];
    redoRef.current = [];
    syncHistory();
  };

  const handleUndo = () => {
    if (historyRef.current.length <= 1) return;
    const ctx = canvasRef.current?.getContext('2d', {
      willReadFrequently: true,
    });
    if (!ctx) return;
    const popped = historyRef.current.pop();
    if (popped) redoRef.current = [...redoRef.current, popped];
    const prev = historyRef.current[historyRef.current.length - 1];
    if (prev) ctx.putImageData(prev, 0, 0);
    syncHistory();
  };

  const handleRedo = () => {
    if (redoRef.current.length === 0) return;
    const ctx = canvasRef.current?.getContext('2d', {
      willReadFrequently: true,
    });
    if (!ctx) return;
    const next = redoRef.current.pop();
    if (next) {
      historyRef.current = [...historyRef.current, next];
      ctx.putImageData(next, 0, 0);
    }
    syncHistory();
  };

  const handleClear = () => {
    const ctx = canvasRef.current?.getContext('2d', {
      willReadFrequently: true,
    });
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    pushHistory();
  };

  const handleSelectBrush = (brush: CustomBrush) => {
    if (isBrushLocked(brush)) {
      setPendingAdBrush(brush);
      setAdSecondsLeft(4);
      return;
    }
    setActiveBrushId(brush.id);
    setToolMode('brush');
    setBrushSize(brush.size);
    setBrushOpacity(brush.opacity);
    setStabilizer(brush.stabilizer);
  };

  const claimAdBrush = () => {
    if (!pendingAdBrush || adSecondsLeft > 0) return;
    const id = pendingAdBrush.id;
    setUnlockedAdIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setActiveBrushId(id);
    setToolMode('brush');
    setBrushSize(pendingAdBrush.size);
    setBrushOpacity(pendingAdBrush.opacity);
    setStabilizer(pendingAdBrush.stabilizer);
    setPendingAdBrush(null);
    setStatusMsg(`"${pendingAdBrush.name}" desbloqueado.`);
  };

  const handleImportBrush = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const lower = file.name.toLowerCase();

    try {
      if (lower.endsWith('.json') || file.type.includes('json')) {
        const raw = await file.text();
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const name =
          String(
            parsed.name || parsed.title || file.name.replace(/\.json$/i, '')
          ).trim() || 'Pincel ibisPaint';
        const brush: CustomBrush = {
          id: `imp-${Date.now()}`,
          name,
          category: 'Importado',
          size: Number(parsed.size) || 12,
          opacity: Math.min(1, Math.max(0.05, Number(parsed.opacity) || 0.85)),
          spacing: Math.min(1.5, Math.max(0.05, Number(parsed.spacing) || 0.14)),
          hardness: Math.min(1, Math.max(0, Number(parsed.hardness) || 0.7)),
          stabilizer: Math.min(
            0.85,
            Math.max(0, Number(parsed.stabilizer) || 0.4)
          ),
          tipImageUrl:
            typeof parsed.tipImageUrl === 'string' &&
            parsed.tipImageUrl.startsWith('data:image/')
              ? parsed.tipImageUrl
              : undefined,
          source: 'ibispaint-import',
        };
        setBrushes((prev) => [brush, ...prev]);
        setActiveBrushId(brush.id);
        setToolMode('brush');
        setBrushSize(brush.size);
        setBrushOpacity(brush.opacity);
        setStabilizer(brush.stabilizer);
        setStatusMsg(`Importado "${brush.name}".`);
        return;
      }

      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          const url = typeof reader.result === 'string' ? reader.result : '';
          if (!url) return;
          const name =
            file.name.replace(/\.(png|jpg|jpeg|webp)$/i, '') ||
            'Punta ibisPaint';
          const brush: CustomBrush = {
            id: `tip-${Date.now()}`,
            name,
            category: 'Importado',
            size: 26,
            opacity: 0.9,
            spacing: 0.18,
            hardness: 0.7,
            stabilizer: 0.35,
            tipImageUrl: url,
            source: 'image-tip',
          };
          setBrushes((prev) => [brush, ...prev]);
          setActiveBrushId(brush.id);
          setToolMode('brush');
          setBrushSize(brush.size);
          setBrushOpacity(brush.opacity);
          setStabilizer(brush.stabilizer);
          setStatusMsg(`Punta "${brush.name}" importada.`);
        };
        reader.readAsDataURL(file);
        return;
      }

      setStatusMsg('Usa un .json o imagen (.png / .jpg / .webp).');
    } catch {
      setStatusMsg('No se pudo leer el archivo.');
    }
  };

  const handleSaveCurrentAsBrush = () => {
    const id = `custom-${Date.now()}`;
    const created: CustomBrush = {
      id,
      name: `Pincel #${brushes.length + 1}`,
      category: 'Importado',
      size: brushSize,
      opacity: brushOpacity,
      spacing: 0.15,
      hardness: 0.75,
      stabilizer,
      source: 'ibispaint-import',
    };
    setBrushes((prev) => [created, ...prev]);
    setActiveBrushId(id);
    setStatusMsg(`Guardado "${created.name}".`);
  };

  const handleDeleteBrush = (id: string) => {
    if (brushes.length <= 1) return;
    setBrushes((prev) => {
      const next = prev.filter((b) => b.id !== id);
      if (activeBrushId === id && next[0]) setActiveBrushId(next[0].id);
      return next;
    });
  };

  const toCanvasCoords = useCallback(
    (clientX: number, clientY: number): DrawPoint | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        x: ((clientX - rect.left) / rect.width) * CANVAS_W,
        y: ((clientY - rect.top) / rect.height) * CANVAS_H,
      };
    },
    []
  );

  const stamp = useCallback(
    (ctx: CanvasRenderingContext2D, pt: DrawPoint) => {
      ctx.save();
      if (toolMode === 'eraser') {
        ctx.globalAlpha = Math.max(0.25, brushOpacity);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1, brushSize / 2), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.globalAlpha = brushOpacity;
      const tipImg = tipCacheRef.current.get(activeBrush.id);
      const radius = Math.max(1, brushSize / 2);

      if (tipImg) {
        ctx.drawImage(tipImg, pt.x - radius, pt.y - radius, brushSize, brushSize);
      } else if (activeBrush.hardness < 0.85) {
        const grad = ctx.createRadialGradient(
          pt.x,
          pt.y,
          radius * activeBrush.hardness * 0.35,
          pt.x,
          pt.y,
          radius
        );
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
    [activeBrush, brushOpacity, brushSize, color, toolMode]
  );

  const strokeBetween = useCallback(
    (ctx: CanvasRenderingContext2D, a: DrawPoint, b: DrawPoint) => {
      const step = Math.max(
        1.5,
        brushSize * (toolMode === 'eraser' ? 0.16 : activeBrush.spacing || 0.15)
      );
      const len = distPts(a, b);
      if (len === 0) {
        stamp(ctx, b);
        return;
      }
      let d = carryDistRef.current;
      while (d <= len) {
        const t = d / len;
        stamp(ctx, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        d += step;
      }
      carryDistRef.current = d - len;
    },
    [activeBrush.spacing, brushSize, stamp, toolMode]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // 2 dedos: zoom y mover táctil directo
    if (pointersRef.current.size >= 2) {
      isDrawingRef.current = false;
      isPanningRef.current = false;
      const pts = Array.from(pointersRef.current.values());
      const startDist = Math.max(12, distPts(pts[0], pts[1]));
      pinchRef.current = {
        startDist,
        startScale: viewRef.current.scale,
        startMid: {
          x: (pts[0].x + pts[1].x) / 2,
          y: (pts[0].y + pts[1].y) / 2,
        },
        startView: { ...viewRef.current },
      };
      return;
    }

    if (toolMode === 'pan' || e.button === 1) {
      isPanningRef.current = true;
      lastPtRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const pt = toCanvasCoords(e.clientX, e.clientY);
    if (!pt) return;
    isDrawingRef.current = true;
    lastPtRef.current = pt;
    smoothPtRef.current = pt;
    carryDistRef.current = 0;
    stamp(ctx, pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const curDist = Math.max(12, distPts(pts[0], pts[1]));
      const curMid = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };
      const nextScale = Math.min(
        5,
        Math.max(
          0.35,
          pinchRef.current.startScale * (curDist / pinchRef.current.startDist)
        )
      );
      viewRef.current = {
        scale: nextScale,
        x: pinchRef.current.startView.x + (curMid.x - pinchRef.current.startMid.x),
        y: pinchRef.current.startView.y + (curMid.y - pinchRef.current.startMid.y),
      };
      applyTransform(false);
      return;
    }

    if (isPanningRef.current && lastPtRef.current) {
      const dx = e.clientX - lastPtRef.current.x;
      const dy = e.clientY - lastPtRef.current.y;
      lastPtRef.current = { x: e.clientX, y: e.clientY };
      viewRef.current = {
        ...viewRef.current,
        x: viewRef.current.x + dx,
        y: viewRef.current.y + dy,
      };
      applyTransform(false);
      return;
    }

    if (!isDrawingRef.current || !lastPtRef.current) return;
    const ctx = canvasRef.current?.getContext('2d', {
      willReadFrequently: true,
    });
    if (!ctx) return;

    const raw = toCanvasCoords(e.clientX, e.clientY);
    if (!raw) return;

    const prevSmooth = smoothPtRef.current || raw;
    const alpha = Math.max(0.15, 1 - stabilizer * 0.8);
    const nextSmooth = {
      x: prevSmooth.x + (raw.x - prevSmooth.x) * alpha,
      y: prevSmooth.y + (raw.y - prevSmooth.y) * alpha,
    };
    smoothPtRef.current = nextSmooth;
    strokeBetween(ctx, lastPtRef.current, nextSmooth);
    lastPtRef.current = nextSmooth;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2 && pinchRef.current) {
      pinchRef.current = null;
      applyTransform(true);
    }

    if (isPanningRef.current) {
      isPanningRef.current = false;
      lastPtRef.current = null;
      applyTransform(true);
      return;
    }

    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      lastPtRef.current = null;
      smoothPtRef.current = null;
      carryDistRef.current = 0;
      pushHistory();
    }
  };

  const resetView = () => {
    viewRef.current = { scale: 1, x: 0, y: 0 };
    applyTransform(true);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !onSaveArtwork) return;
    const dataUrl = canvas.toDataURL('image/png');
    const artId = launchTarget?.openArtId || `art-${Date.now()}`;
    onSaveArtwork(dataUrl, artId);
    setStatusMsg('Guardado en el proyecto.');
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (onNavigate) {
      onNavigate(
        previousSection && previousSection !== 'comunidad'
          ? previousSection
          : 'inicio'
      );
    }
  };

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-2 pb-4">
      {/* Barra superior compacta estilo ibisPaint + NANTO */}
      <header className="flex items-center justify-between gap-1.5 rounded-2xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low px-2.5 py-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Volver atrás"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Atrás</span>
          </button>

          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            aria-label="Deshacer"
            className="p-2 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface disabled:opacity-30 shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            aria-label="Rehacer"
            className="p-2 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface disabled:opacity-30 shrink-0"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              setToolMode((m) => (m === 'pan' ? 'brush' : 'pan'))
            }
            aria-label="Mover lienzo"
            title="Mover con 1 dedo (o pellizca con 2 dedos)"
            className={`p-2 rounded-full border transition-colors ${
              toolMode === 'pan'
                ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
                : 'border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
          </button>

          {onSaveArtwork && (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Guardar</span>
            </button>
          )}
        </div>
      </header>

      {/* Lienzo central grande y fijo en su marco (2 dedos = zoom y mover) */}
      <div className="relative w-full h-[52vh] min-h-[300px] rounded-3xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container dark:bg-dark-surface-container overflow-hidden flex items-center justify-center touch-none select-none">
        <div
          ref={transformRef}
          style={{ transform: 'translate3d(0px, 0px, 0) scale(1)' }}
          className="will-change-transform shadow-md"
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-[270px] h-[270px] sm:w-[400px] sm:h-[400px] bg-white rounded-lg touch-none"
          />
        </div>

        {/* Etiqueta de zoom / centrar y limpiar */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="px-2.5 py-0.5 rounded-full bg-light-surface/90 dark:bg-dark-surface/90 border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-[10px] font-mono">
            {zoomPercent}% · 2 dedos
          </span>
          {zoomPercent !== 100 && (
            <button
              type="button"
              onClick={resetView}
              aria-label="Centrar lienzo"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface/90 dark:bg-dark-surface/90 border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-[10px] font-medium"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Centrar</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-surface/90 dark:bg-dark-surface/90 border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-[10px] font-medium hover:border-accent-gold"
        >
          <Trash2 className="w-3 h-3" />
          <span>Limpiar</span>
        </button>
      </div>

      {/* Sliders compactos de Tamaño y Opacidad (estilo ibisPaint) */}
      <div className="rounded-2xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low px-3 py-2 flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="w-10 font-mono text-[11px] text-right shrink-0">
            {brushSize}
          </span>
          <button
            type="button"
            onClick={() => setBrushSize((s) => Math.max(1, s - 1))}
            aria-label="Reducir tamaño"
            className="p-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={1}
            max={85}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            aria-label="Tamaño de pincel"
            className="flex-1 accent-[#C5A059]"
          />
          <button
            type="button"
            onClick={() => setBrushSize((s) => Math.min(85, s + 1))}
            aria-label="Aumentar tamaño"
            className="p-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="w-10 font-mono text-[11px] text-right shrink-0">
            {Math.round(brushOpacity * 100)}%
          </span>
          <button
            type="button"
            onClick={() =>
              setBrushOpacity((o) => Math.max(0.05, Number((o - 0.05).toFixed(2))))
            }
            aria-label="Reducir opacidad"
            className="p-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(brushOpacity * 100)}
            onChange={(e) => setBrushOpacity(Number(e.target.value) / 100)}
            aria-label="Opacidad de pincel"
            className="flex-1 accent-[#C5A059]"
          />
          <button
            type="button"
            onClick={() =>
              setBrushOpacity((o) => Math.min(1, Number((o + 0.05).toFixed(2))))
            }
            aria-label="Aumentar opacidad"
            className="p-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        {showExtraSliders && (
          <div className="flex items-center justify-between gap-3 pt-1 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-xs">
            <span>Estabilizador ({Math.round(stabilizer * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={85}
              value={Math.round(stabilizer * 100)}
              onChange={(e) => setStabilizer(Number(e.target.value) / 100)}
              className="w-36 accent-[#C5A059]"
            />
          </div>
        )}
      </div>

      {/* Barra inferior estilo ibisPaint: Pincel/Borrador, Color, Ajuste y Pinceles */}
      <div className="rounded-2xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setToolMode('brush')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium ${
              toolMode === 'brush'
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60'
            }`}
          >
            <Paintbrush className="w-3.5 h-3.5" />
            <span>Pincel</span>
          </button>

          <button
            type="button"
            onClick={() => setToolMode('eraser')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium ${
              toolMode === 'eraser'
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Borrador</span>
          </button>
        </div>

        {/* Selector de color compacto */}
        <div className="flex items-center gap-1 overflow-x-auto max-w-[140px] sm:max-w-none">
          {SWATCHES.slice(0, 6).map((sw) => (
            <button
              key={sw}
              type="button"
              onClick={() => {
                setColor(sw);
                if (toolMode === 'eraser') setToolMode('brush');
              }}
              aria-label={`Color ${sw}`}
              style={{ backgroundColor: sw }}
              className={`w-5 h-5 rounded-full border shrink-0 ${
                color.toLowerCase() === sw.toLowerCase() &&
                toolMode !== 'eraser'
                  ? 'ring-2 ring-accent-gold border-white scale-110'
                  : 'border-black/25'
              }`}
            />
          ))}
          <input
            type="color"
            aria-label="Color personalizado"
            value={color}
            onChange={(e) => {
              setColor(e.target.value);
              if (toolMode === 'eraser') setToolMode('brush');
            }}
            className="w-5 h-5 rounded-full cursor-pointer bg-transparent border-0 shrink-0"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowExtraSliders((v) => !v)}
            aria-label="Estabilizador"
            className={`p-2 rounded-full border ${
              showExtraSliders
                ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
                : 'bg-light-surface dark:bg-dark-surface border-light-outline-variant/60 dark:border-dark-outline-variant/60'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowBrushDrawer((v) => !v)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-medium ${
              showBrushDrawer
                ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
                : 'bg-light-surface dark:bg-dark-surface border-light-outline-variant/60 dark:border-dark-outline-variant/60'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Pinceles</span>
          </button>
        </div>
      </div>

      {/* Cajón plegable de pinceles e importación */}
      {showBrushDrawer && (
        <section className="rounded-3xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low p-3.5 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Pinceles · {activeBrush.name}
            </span>
            <div className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,image/png,image/jpeg,image/webp"
                onChange={(e) => void handleImportBrush(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-accent-gold text-light-on-primary-container text-[11px] font-semibold"
              >
                <Upload className="w-3 h-3" />
                <span>Importar</span>
              </button>
              <button
                type="button"
                onClick={handleSaveCurrentAsBrush}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface text-[11px] font-medium"
              >
                <Plus className="w-3 h-3" />
                <span>Guardar actual</span>
              </button>
            </div>
          </div>

          {statusMsg && (
            <p className="text-[11px] text-accent-gold font-medium">
              {statusMsg}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {brushes.map((b) => {
              const locked = isBrushLocked(b);
              const selected = b.id === activeBrush.id && toolMode === 'brush';
              return (
                <div
                  key={b.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectBrush(b)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectBrush(b);
                    }
                  }}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl border cursor-pointer transition-colors ${
                    selected
                      ? 'border-accent-gold bg-accent-gold/15'
                      : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface hover:border-accent-gold/60'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {b.tipImageUrl ? (
                      <img
                        src={b.tipImageUrl}
                        alt={b.name}
                        className="w-8 h-8 rounded-xl object-cover border border-black/15 shrink-0"
                      />
                    ) : (
                      <span className="w-8 h-8 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center shrink-0">
                        <PenTool className="w-3.5 h-3.5 text-accent-gold" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate flex items-center gap-1">
                        <span>{b.name}</span>
                        {locked && (
                          <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {locked
                          ? 'Ver anuncio para desbloquear'
                          : `${b.category} · ${b.size}px`}
                      </div>
                    </div>
                  </div>

                  {locked ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-semibold shrink-0">
                      <Film className="w-3 h-3" />
                      Anuncio
                    </span>
                  ) : b.source !== 'built-in' && brushes.length > 1 ? (
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        handleDeleteBrush(b.id);
                      }}
                      aria-label={`Eliminar ${b.name}`}
                      className="p-1 text-light-on-surface-variant hover:text-red-500 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    !locked &&
                    b.lockedByAd && (
                      <Unlock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Modal de anuncio para desbloquear pinceles */}
      {pendingAdBrush && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-3xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-4 text-center shadow-xl">
            <div className="mx-auto w-11 h-11 rounded-2xl bg-accent-gold/20 text-accent-gold inline-flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-lg font-medium">
                Desbloquear "{pendingAdBrush.name}"
              </h3>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {adSecondsLeft > 0
                  ? `Mostrando anuncio... listo en ${adSecondsLeft}s.`
                  : 'Listo. Reclama el pincel para usarlo en tu lienzo.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingAdBrush(null);
                  setAdSecondsLeft(0);
                }}
                className="px-4 py-2 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={adSecondsLeft > 0}
                onClick={claimAdBrush}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold disabled:opacity-45"
              >
                <Play className="w-3.5 h-3.5" />
                <span>
                  {adSecondsLeft > 0
                    ? `Espera ${adSecondsLeft}s`
                    : 'Desbloquear'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IllustrationStudio;
