import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eraser,
  Film,
  Layers,
  Lock,
  Maximize2,
  Paintbrush,
  PenTool,
  Play,
  Plus,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  ZoomIn,
  ZoomOut,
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
  opacity: number; // 0.05 a 1
  spacing: number; // 0.05 a 1.5 (fracción del tamaño)
  hardness: number; // 0 a 1
  stabilizer: number; // 0 a 0.85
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
const CANVAS_W = 1080;
const CANVAS_H = 1080;

const DEFAULT_BRUSHES: CustomBrush[] = [
  {
    id: 'pen-fade',
    name: 'Pluma Desvanecida (ibis)',
    category: 'Tinta',
    size: 6,
    opacity: 0.95,
    spacing: 0.12,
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
    spacing: 0.1,
    hardness: 0.98,
    stabilizer: 0.35,
    source: 'built-in',
  },
  {
    id: 'airbrush-soft',
    name: 'Aerógrafo Suave',
    category: 'Básico',
    size: 36,
    opacity: 0.28,
    spacing: 0.14,
    hardness: 0.05,
    stabilizer: 0.25,
    source: 'built-in',
  },
  {
    id: 'marker-felt',
    name: 'Rotulador de Trazo',
    category: 'Básico',
    size: 18,
    opacity: 0.65,
    spacing: 0.16,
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
    spacing: 0.32,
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
    spacing: 0.22,
    hardness: 0.18,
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

function distance(a: DrawPoint, b: DrawPoint): number {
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
  const tipCacheRef = useRef>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Historial de deshacer / rehacer
  const historyRef = useRef<ImageData[]>([]);
  const redoRef = useRef<ImageData[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Pinceles y desbloqueo por anuncio
  const [brushes, setBrushes] = useState<CustomBrush[]>(() => {
    try {
      const saved = localStorage.getItem(BRUSHES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CustomBrush[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignora errores de storage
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
  const [importFeedback, setImportFeedback] = useState<string>('');

  // Modal de anuncio para desbloquear pincel
  const [pendingAdBrush, setPendingAdBrush] = useState<CustomBrush | null>(null);
  const [adSecondsLeft, setAdSecondsLeft] = useState<number>(0);

  // Zoom y paneo (estilo ibisPaint)
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<DrawPoint>({ x: 0, y: 0 });
  const zoomRef = useRef<number>(1);
  const panRef = useRef<DrawPoint>({ x: 0, y: 0 });
  zoomRef.current = zoom;
  panRef.current = pan;

  // Estado de puntero y gestos táctiles de 2 dedos
  const isDrawingRef = useRef<boolean>(false);
  const isPanningRef = useRef<boolean>(false);
  const lastPointRef = useRef<DrawPoint | null>(null);
  const filteredPointRef = useRef<DrawPoint | null>(null);
  const carryDistRef = useRef<number>(0);
  const activePointersRef = useRef>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    zoom: number;
    center: DrawPoint;
    pan: DrawPoint;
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

  // Persistir pinceles
  useEffect(() => {
    try {
      localStorage.setItem(BRUSHES_STORAGE_KEY, JSON.stringify(brushes));
    } catch {
      // ignora errores de cuota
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

  // Precargar imágenes de puntas de pincel importadas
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

  // Inicializar lienzo blanco
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const initialSnap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    historyRef.current = [initialSnap];
    redoRef.current = [];
    setCanUndo(false);
    setCanRedo(false);
  }, []);

  // Temporizador del anuncio recompensado
  useEffect(() => {
    if (!pendingAdBrush || adSecondsLeft <= 0) return;
    const timer = window.setTimeout(() => {
      setAdSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pendingAdBrush, adSecondsLeft]);

  const syncHistoryButtons = () => {
    setCanUndo(historyRef.current.length > 1);
    setCanRedo(redoRef.current.length > 0);
  };

  const pushSnapshot = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    historyRef.current = [...historyRef.current.slice(-24), snap];
    redoRef.current = [];
    syncHistoryButtons();
  };

  const handleUndo = () => {
    if (historyRef.current.length <= 1) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const current = historyRef.current.pop();
    if (current) {
      redoRef.current = [...redoRef.current, current];
    }
    const prev = historyRef.current[historyRef.current.length - 1];
    if (prev) {
      ctx.putImageData(prev, 0, 0);
    }
    syncHistoryButtons();
  };

  const handleRedo = () => {
    if (redoRef.current.length === 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const next = redoRef.current.pop();
    if (next) {
      historyRef.current = [...historyRef.current, next];
      ctx.putImageData(next, 0, 0);
    }
    syncHistoryButtons();
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    pushSnapshot();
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

  const claimRewardedBrush = () => {
    if (!pendingAdBrush || adSecondsLeft > 0) return;
    const unlockedId = pendingAdBrush.id;
    setUnlockedAdIds((prev) =>
      prev.includes(unlockedId) ? prev : [...prev, unlockedId]
    );
    setActiveBrushId(unlockedId);
    setToolMode('brush');
    setBrushSize(pendingAdBrush.size);
    setBrushOpacity(pendingAdBrush.opacity);
    setStabilizer(pendingAdBrush.stabilizer);
    setPendingAdBrush(null);
    setImportFeedback(`Pincel "${pendingAdBrush.name}" desbloqueado.`);
  };

  // Importar pinceles estilo ibisPaint (.json de preset o imagen de punta .png/.jpg/.webp)
  const handleImportBrushFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lower = file.name.toLowerCase();
    try {
      if (lower.endsWith('.json') || file.type.includes('json')) {
        const raw = await file.text();
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const importedName =
          String(parsed.name || parsed.title || file.name.replace(/\.json$/i, ''))
            .trim() || 'Pincel ibisPaint';
        const newBrush: CustomBrush = {
          id: `imp-${Date.now()}`,
          name: importedName,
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
        setBrushes((prev) => [newBrush, ...prev]);
        setActiveBrushId(newBrush.id);
        setToolMode('brush');
        setBrushSize(newBrush.size);
        setBrushOpacity(newBrush.opacity);
        setStabilizer(newBrush.stabilizer);
        setImportFeedback(`Importado "${newBrush.name}" desde JSON.`);
        return;
      }

      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl) return;
          const cleanName =
            file.name.replace(/\.(png|jpg|jpeg|webp)$/i, '') || 'Punta ibisPaint';
          const newBrush: CustomBrush = {
            id: `tip-${Date.now()}`,
            name: cleanName,
            category: 'Importado',
            size: 26,
            opacity: 0.9,
            spacing: 0.18,
            hardness: 0.7,
            stabilizer: 0.35,
            tipImageUrl: dataUrl,
            source: 'image-tip',
          };
          setBrushes((prev) => [newBrush, ...prev]);
          setActiveBrushId(newBrush.id);
          setToolMode('brush');
          setBrushSize(newBrush.size);
          setBrushOpacity(newBrush.opacity);
          setStabilizer(newBrush.stabilizer);
          setImportFeedback(`Punta de pincel "${newBrush.name}" importada.`);
        };
        reader.readAsDataURL(file);
        return;
      }

      setImportFeedback(
        'Usa un archivo .json de pincel o una imagen (.png / .jpg / .webp) como punta.'
      );
    } catch {
      setImportFeedback('No se pudo leer el archivo de pincel.');
    }
  };

  const handleCreateCustomBrush = () => {
    const id = `custom-${Date.now()}`;
    const created: CustomBrush = {
      id,
      name: `Pincel #${brushes.length + 1}`,
      category: 'Importado',
      size: brushSize,
      opacity: brushOpacity,
      spacing: 0.14,
      hardness: 0.75,
      stabilizer,
      source: 'ibispaint-import',
    };
    setBrushes((prev) => [created, ...prev]);
    setActiveBrushId(id);
    setImportFeedback(`Creado "${created.name}".`);
  };

  const handleDeleteBrush = (id: string) => {
    if (brushes.length <= 1) return;
    setBrushes((prev) => {
      const next = prev.filter((b) => b.id !== id);
      if (activeBrushId === id && next[0]) {
        setActiveBrushId(next[0].id);
      }
      return next;
    });
  };

  // Convertir coordenadas de pantalla a coordenadas del lienzo teniendo en cuenta zoom y pan
  const clientToCanvas = useCallback(
    (clientX: number, clientY: number): DrawPoint | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      return {
        x: nx * CANVAS_W,
        y: ny * CANVAS_H,
      };
    },
    []
  );

  // Estampar un punto del trazo según pincel o borrador
  const stampAt = useCallback(
    (ctx: CanvasRenderingContext2D, pt: DrawPoint) => {
      if (toolMode === 'eraser') {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.max(0.2, brushOpacity);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, brushSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      const brush = activeBrush;
      const tipImg = tipCacheRef.current.get(brush.id);

      ctx.save();
      ctx.globalAlpha = brushOpacity;

      if (tipImg) {
        const half = brushSize / 2;
        // Tinta de color con la forma de la imagen importada
        const off = document.createElement('canvas');
        off.width = Math.max(8, Math.round(brushSize));
        off.height = Math.max(8, Math.round(brushSize));
        const octx = off.getContext('2d');
        if (octx) {
          octx.drawImage(tipImg, 0, 0, off.width, off.height);
          octx.globalCompositeOperation = 'source-in';
          octx.fillStyle = color;
          octx.fillRect(0, 0, off.width, off.height);
          ctx.drawImage(off, pt.x - half, pt.y - half, brushSize, brushSize);
        }
      } else if (brush.hardness < 0.85) {
        const radius = Math.max(1, brushSize / 2);
        const grad = ctx.createRadialGradient(
          pt.x,
          pt.y,
          radius * brush.hardness * 0.4,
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
        ctx.arc(pt.x, pt.y, Math.max(0.5, brushSize / 2), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    },
    [activeBrush, brushOpacity, brushSize, color, toolMode]
  );

  const drawSegment = useCallback(
    (ctx: CanvasRenderingContext2D, from: DrawPoint, to: DrawPoint) => {
      const stepPx = Math.max(
        1,
        brushSize * (toolMode === 'eraser' ? 0.15 : activeBrush.spacing || 0.14)
      );
      const segLen = distance(from, to);
      if (segLen === 0) {
        stampAt(ctx, to);
        return;
      }
      let dist = carryDistRef.current;
      while (dist <= segLen) {
        const t = dist / segLen;
        stampAt(ctx, {
          x: from.x + (to.x - from.x) * t,
          y: from.y + (to.y - from.y) * t,
        });
        dist += stepPx;
      }
      carryDistRef.current = dist - segLen;
    },
    [activeBrush.spacing, brushSize, stampAt, toolMode]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
    });

    // Gestos con 2 dedos: zoom + paneo estilo ibisPaint
    if (activePointersRef.current.size >= 2) {
      isDrawingRef.current = false;
      isPanningRef.current = false;
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      pinchStartRef.current = {
        dist,
        zoom: zoomRef.current,
        center: {
          x: (pts[0].x + pts[1].x) / 2,
          y: (pts[0].y + pts[1].y) / 2,
        },
        pan: { ...panRef.current },
      };
      return;
    }

    if (toolMode === 'pan' || e.button === 1) {
      isPanningRef.current = true;
      lastPointRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const pt = clientToCanvas(e.clientX, e.clientY);
    if (!pt) return;

    isDrawingRef.current = true;
    lastPointRef.current = pt;
    filteredPointRef.current = pt;
    carryDistRef.current = 0;
    stampAt(ctx, pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
    });

    // Pinch zoom con 2 dedos
    if (activePointersRef.current.size >= 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const curDist = Math.max(
        10,
        Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      );
      const curCenter = {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      };
      const nextZoom = Math.min(
        6,
        Math.max(0.3, pinchStartRef.current.zoom * (curDist / pinchStartRef.current.dist))
      );
      setZoom(nextZoom);
      setPan({
        x: pinchStartRef.current.pan.x + (curCenter.x - pinchStartRef.current.center.x),
        y: pinchStartRef.current.pan.y + (curCenter.y - pinchStartRef.current.center.y),
      });
      return;
    }

    if (isPanningRef.current && lastPointRef.current) {
      const dx = e.clientX - lastPointRef.current.x;
      const dy = e.clientY - lastPointRef.current.y;
      lastPointRef.current = { x: e.clientX, y: e.clientY };
      setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
      return;
    }

    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;

    const rawPt = clientToCanvas(e.clientX, e.clientY);
    if (!rawPt) return;

    const prevFiltered = filteredPointRef.current || rawPt;
    const alpha = Math.max(0.12, 1 - stabilizer * 0.85);
    const smoothPt: DrawPoint = {
      x: prevFiltered.x + (rawPt.x - prevFiltered.x) * alpha,
      y: prevFiltered.y + (rawPt.y - prevFiltered.y) * alpha,
    };
    filteredPointRef.current = smoothPt;

    drawSegment(ctx, lastPointRef.current, smoothPt);
    lastPointRef.current = smoothPt;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    if (isPanningRef.current) {
      isPanningRef.current = false;
      lastPointRef.current = null;
      return;
    }

    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      lastPointRef.current = null;
      filteredPointRef.current = null;
      carryDistRef.current = 0;
      pushSnapshot();
    }
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.min(6, Math.max(0.3, Number((z * factor).toFixed(2)))));
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !onSaveArtwork) return;
    const dataUrl = canvas.toDataURL('image/png');
    const artId = launchTarget?.openArtId || `art-${Date.now()}`;
    onSaveArtwork(dataUrl, artId);
    setImportFeedback('Ilustración guardada en el proyecto.');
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
          : 'biblioteca'
      );
    }
  };

  return (
    <div className="max-w-6xl w-full mx-auto flex flex-col gap-3 pb-24">
      {/* Cabecera superior con botón Atrás a la izquierda */}
      <header className="flex flex-wrap items-center justify-between gap-2.5 rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Volver atrás"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs sm:text-sm font-medium hover:border-accent-gold transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Atrás</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-headline text-lg sm:text-2xl font-medium truncate">
              Estudio de Ilustración
            </h1>
            <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {launchTarget?.label ? `${launchTarget.label} · ` : ''}
              Pincel: {activeBrush.name} · {Math.round(zoom * 100)}%
            </p>
          </div>
        </div>

        {/* Acciones de historial y guardado */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            aria-label="Deshacer"
            title="Deshacer"
            className="p-2 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface disabled:opacity-40 hover:border-accent-gold transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            aria-label="Rehacer"
            title="Rehacer"
            className="p-2 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface disabled:opacity-40 hover:border-accent-gold transition-colors"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowBrushDrawer((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors ${
              showBrushDrawer
                ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
                : 'border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface hover:border-accent-gold'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Pinceles</span>
          </button>
          {onSaveArtwork && (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Guardar</span>
            </button>
          )}
        </div>
      </header>

      {/* Barra rápida de herramientas, zoom y paleta */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/85 dark:bg-dark-surface-container-low/85 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setToolMode('brush')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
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
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
              toolMode === 'eraser'
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Borrador</span>
          </button>
          <button
            type="button"
            onClick={() => setToolMode('pan')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
              toolMode === 'pan'
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Mover</span>
          </button>
        </div>

        {/* Controles de zoom */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.max(0.3, Number((z - 0.2).toFixed(2))))
            }
            aria-label="Alejar"
            className="p-1.5 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="px-2.5 py-1 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface text-[11px] font-mono"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.min(6, Number((z + 0.2).toFixed(2))))
            }
            aria-label="Acercar"
            className="p-1.5 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Colores rápidos */}
        <div className="flex items-center gap-1.5">
          {SWATCHES.map((sw) => (
            <button
              key={sw}
              type="button"
              onClick={() => {
                setColor(sw);
                if (toolMode === 'eraser') setToolMode('brush');
              }}
              aria-label={`Color ${sw}`}
              style={{ backgroundColor: sw }}
              className={`w-5 h-5 rounded-full border transition-transform ${
                color.toLowerCase() === sw.toLowerCase() && toolMode !== 'eraser'
                  ? 'scale-125 ring-2 ring-accent-gold border-white'
                  : 'border-black/25'
              }`}
            />
          ))}
          <input
            type="color"
            aria-label="Elegir color personalizado"
            value={color}
            onChange={(e) => {
              setColor(e.target.value);
              if (toolMode === 'eraser') setToolMode('brush');
            }}
            className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
          />
        </div>
      </div>

      {/* Sliders rápidos de tamaño, opacidad y estabilizador */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low/70 dark:bg-dark-surface-container-low/70 px-4 py-2.5 text-xs">
        <label className="flex items-center justify-between gap-2">
          <span>Tamaño ({brushSize}px)</span>
          <input
            type="range"
            min={1}
            max={90}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-32 accent-[#D8C56A]"
          />
        </label>

        <label className="flex items-center justify-between gap-2">
          <span>Opacidad ({Math.round(brushOpacity * 100)}%)</span>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(brushOpacity * 100)}
            onChange={(e) => setBrushOpacity(Number(e.target.value) / 100)}
            className="w-32 accent-[#D8C56A]"
          />
        </label>

        <label className="flex items-center justify-between gap-2">
          <span>Estabilizador ({Math.round(stabilizer * 100)}%)</span>
          <input
            type="range"
            min={0}
            max={85}
            value={Math.round(stabilizer * 100)}
            onChange={(e) => setStabilizer(Number(e.target.value) / 100)}
            className="w-32 accent-[#D8C56A]"
          />
        </label>
      </div>

      {/* Gestor de pinceles estilo ibisPaint + importar + desbloquear por anuncio */}
      {showBrushDrawer && (
        <section className="rounded-3xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-accent-gold" />
              <h2 className="font-headline text-base font-medium">
                Biblioteca de Pinceles (ibisPaint)
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,image/png,image/jpeg,image/webp"
                onChange={(e) => void handleImportBrushFile(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importar pincel (.json / punta)</span>
              </button>

              <button
                type="button"
                onClick={handleCreateCustomBrush}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Guardar actual</span>
              </button>
            </div>
          </div>

          {importFeedback && (
            <p className="text-[11px] font-mono text-accent-gold">
              {importFeedback}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {brushes.map((b) => {
              const locked = isBrushLocked(b);
              const selected = b.id === activeBrush.id && toolMode === 'brush';
              return (
                <div
                  key={b.id}
                  onClick={() => handleSelectBrush(b)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectBrush(b);
                    }
                  }}
                  className={`flex items-center justify-between gap-2.5 p-3 rounded-2xl border cursor-pointer transition-colors ${
                    selected
                      ? 'border-accent-gold bg-accent-gold/15'
                      : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface hover:border-accent-gold/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {b.tipImageUrl ? (
                      <img
                        src={b.tipImageUrl}
                        alt={b.name}
                        className="w-9 h-9 rounded-xl object-cover border border-black/15 shrink-0"
                      />
                    ) : (
                      <span className="w-9 h-9 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center shrink-0">
                        <PenTool className="w-4 h-4 text-accent-gold" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate flex items-center gap-1">
                        <span>{b.name}</span>
                        {locked && (
                          <Lock className="w-3 h-3 text-amber-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {locked
                          ? 'Ver anuncio para desbloquear'
                          : `${b.category} · ${b.size}px · ${Math.round(
                              b.opacity * 100
                            )}%`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {locked ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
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
                        className="p-1.5 rounded-lg text-light-on-surface-variant hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      !locked &&
                      b.lockedByAd && <Unlock className="w-3.5 h-3.5 text-emerald-500" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Área del lienzo con zoom y paneo táctil */}
      <div
        onWheel={handleWheelZoom}
        className="relative w-full h-[62vh] min-h-[380px] rounded-3xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-[#232328] overflow-hidden flex items-center justify-center touch-none select-none"
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          className="transition-transform duration-75 ease-out shadow-2xl"
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="w-[320px] h-[320px] sm:w-[460px] sm:h-[460px] bg-white rounded-md touch-none cursor-crosshair"
          />
        </div>

        {/* Botón rápido limpiar lienzo en esquina inferior derecha */}
        <button
          type="button"
          onClick={handleClearCanvas}
          className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-black/65 text-white text-[11px] font-medium hover:bg-black/80 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Limpiar</span>
        </button>
      </div>

      {/* Modal de anuncio recompensado para desbloquear pincel */}
      {pendingAdBrush && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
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
                  ? `Reproduciendo anuncio... disponible en ${adSecondsLeft}s.`
                  : 'Anuncio completado. Reclama tu pincel para usarlo en el lienzo.'}
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-1">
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
                onClick={claimRewardedBrush}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold disabled:opacity-45"
              >
                <Play className="w-3.5 h-3.5" />
                <span>
                  {adSecondsLeft > 0
                    ? `Espera ${adSecondsLeft}s`
                    : 'Desbloquear pincel'}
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
