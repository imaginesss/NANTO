import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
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
  QrCode,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  X,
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
  opacity: number;
  spacing: number;
  hardness: number;
  stabilizer: number;
  tipImageUrl?: string;
  requiresAd3Days?: boolean;
  source?: 'built-in' | 'ibispaint-qr' | 'ibispaint-import' | 'image-tip';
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

interface BarcodeDetectorLike {
  detect: (
    source: HTMLCanvasElement | ImageBitmap
  ) => Promise<Array<{ rawValue?: string }>>;
}

const BRUSHES_STORAGE_KEY = 'nanto_ibis_brushes_v2';
const RENTALS_STORAGE_KEY = 'nanto_brush_rentals_3d_v1';
const RECENT_COLORS_KEY = 'nanto_ibis_recent_colors_v1';
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_ZOOM_SCALE = 32;
const MIN_ZOOM_SCALE = 0.25;
const CANVAS_W = 1024;
const CANVAS_H = 1024;
const MAX_HISTORY = 12;

const DEFAULT_BRUSHES: CustomBrush[] = [
  {
    id: 'pen-fade',
    name: 'Pluma Desvanecida',
    category: 'Tinta',
    size: 10,
    opacity: 1,
    spacing: 0.14,
    hardness: 0.9,
    stabilizer: 0.1,
    source: 'built-in',
  },
  {
    id: 'dip-pen-hard',
    name: 'Estilográfica Firme',
    category: 'Tinta',
    size: 8,
    opacity: 1,
    spacing: 0.12,
    hardness: 0.98,
    stabilizer: 0.1,
    source: 'built-in',
  },
  {
    id: 'airbrush-soft',
    name: 'Aerógrafo Suave',
    category: 'Básico',
    size: 36,
    opacity: 0.45,
    spacing: 0.18,
    hardness: 0.06,
    stabilizer: 0.1,
    source: 'built-in',
  },
  {
    id: 'marker-felt',
    name: 'Rotulador de Trazo',
    category: 'Básico',
    size: 22,
    opacity: 0.85,
    spacing: 0.18,
    hardness: 0.75,
    stabilizer: 0.1,
    source: 'built-in',
  },
  {
    id: 'halftone-pro',
    name: 'Trama Manga / Grit',
    category: 'Textura',
    size: 24,
    opacity: 0.9,
    spacing: 0.34,
    hardness: 0.85,
    stabilizer: 0.1,
    requiresAd3Days: true,
    source: 'built-in',
  },
  {
    id: 'watercolor-bloom',
    name: 'Acuarela Expandida',
    category: 'Textura',
    size: 40,
    opacity: 0.5,
    spacing: 0.24,
    hardness: 0.2,
    stabilizer: 0.1,
    requiresAd3Days: true,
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

function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.min(1, Math.max(0, s));
  const val = Math.min(1, Math.max(0, v));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hue < 60) {
    r1 = c;
    g1 = x;
  } else if (hue < 120) {
    r1 = x;
    g1 = c;
  } else if (hue < 180) {
    g1 = c;
    b1 = x;
  } else if (hue < 240) {
    g1 = x;
    b1 = c;
  } else if (hue < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }
  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

function formatRemaining(expiresAt: number, now: number): string {
  const diff = Math.max(0, expiresAt - now);
  const totalHours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `${days}d ${hours}h restantes`;
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${mins}m restantes`;
}

function parseQrBrushPayload(
  rawPayload: string,
  fallbackName?: string
): CustomBrush {
  const trimmed = String(rawPayload || '').trim().slice(0, 300);
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const name =
      String(
        parsed.name ||
          parsed.title ||
          parsed.brushName ||
          fallbackName ||
          'Pincel QR ibisPaint'
      )
        .trim()
        .slice(0, 40) || 'Pincel QR ibisPaint';
    return {
      id: `qr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      category: 'Importado',
      size: Math.min(85, Math.max(2, Number(parsed.size) || 14)),
      opacity: Math.min(1, Math.max(0.2, Number(parsed.opacity) || 1)),
      spacing: Math.min(1.5, Math.max(0.05, Number(parsed.spacing) || 0.14)),
      hardness: Math.min(1, Math.max(0, Number(parsed.hardness) || 0.8)),
      stabilizer: Math.min(0.6, Math.max(0, Number(parsed.stabilizer) || 0.1)),
      requiresAd3Days: true,
      source: 'ibispaint-qr',
    };
  } catch {
    const cleanLabel =
      trimmed.replace(/^https?:\/\/[^\s/]+\//i, '').slice(0, 28) ||
      fallbackName ||
      'Pincel QR ibisPaint';
    return {
      id: `qr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanLabel,
      category: 'Importado',
      size: 14,
      opacity: 1,
      spacing: 0.14,
      hardness: 0.8,
      stabilizer: 0.1,
      requiresAd3Days: true,
      source: 'ibispaint-qr',
    };
  }
}

function buildQrMatrix(payload: string): boolean[][] {
  const size = 21;
  const grid: (boolean | null)[][] = Array.from({ length: size }, () =>
    Array<boolean | null>(size).fill(null)
  );

  const placeFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[rr][cc] = inBox ? isBorder || isCenter : false;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0;
    if (grid[6][i] === null) grid[6][i] = bit;
    if (grid[i][6] === null) grid[i][6] = bit;
  }

  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const bits: boolean[] = [];
  for (let i = 0; i < payload.length; i++) {
    const code = payload.charCodeAt(i);
    for (let b = 7; b >= 0; b--) {
      bits.push(((code >> b) & 1) === 1);
    }
  }
  for (let i = 0; i < 240; i++) {
    bits.push((((hash >>> (i % 31)) ^ (i * 13)) & 1) === 1);
  }

  let idx = 0;
  for (let r = size - 1; r >= 0; r--) {
    for (let c = size - 1; c >= 0; c--) {
      if (grid[r][c] === null) {
        const bit = bits[idx % bits.length];
        const mask = (r + c) % 2 === 0;
        grid[r][c] = mask ? !bit : bit;
        idx++;
      }
    }
  }

  return grid.map((row) => row.map((cell) => Boolean(cell)));
}

export const IllustrationStudio: React.FC<IllustrationStudioProps> = ({
  launchTarget,
  previousSection,
  onBack,
  onNavigate,
  onSaveArtwork,
}) => {
  const canvasStageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const transformRef = useRef<HTMLDivElement | null>(null);
  const wheelRingRef = useRef<HTMLDivElement | null>(null);
  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const qrExportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qrImageInputRef = useRef<HTMLInputElement | null>(null);

  const historyRef = useRef<ImageData[]>([]);
  const redoRef = useRef<ImageData[]>([]);
  const strokeStartSnapRef = useRef<ImageData | null>(null);
  const hasMovedStrokeRef = useRef<boolean>(false);
  const svDraggingRef = useRef<boolean>(false);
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
      // ignora errores de almacenamiento
    }
    return DEFAULT_BRUSHES;
  });

  const [rentals, setRentals] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(RENTALS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [recentColors, setRecentColors] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_COLORS_KEY);
      if (saved) {
        const arr = JSON.parse(saved) as string[];
        if (Array.isArray(arr) && arr.length > 0) return arr;
      }
    } catch {
      // ignora errores
    }
    return ['#141416', '#E53935', '#1E88E5', '#43A047', '#FDD835'];
  });

  const [activeBrushId, setActiveBrushId] = useState<string>(
    DEFAULT_BRUSHES[0].id
  );
  const [toolMode, setToolMode] = useState<'brush' | 'eraser' | 'pan'>('brush');
  const [color, setColor] = useState<string>('#141416');
  const [hue, setHue] = useState<number>(0);
  const [sat, setSat] = useState<number>(0.85);
  const [val, setVal] = useState<number>(0.15);
  const [showColorWheel, setShowColorWheel] = useState<boolean>(false);

  const [brushSize, setBrushSize] = useState<number>(10);
  const [brushOpacity, setBrushOpacity] = useState<number>(1);
  const [stabilizer, setStabilizer] = useState<number>(0.1);
  const [showBrushDrawer, setShowBrushDrawer] = useState<boolean>(false);
  const [showExtraSliders, setShowExtraSliders] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [canvasScalePx, setCanvasScalePx] = useState<number>(0.25);

  const [sizePreviewVisible, setSizePreviewVisible] = useState<boolean>(false);
  const [sizePreviewPos, setSizePreviewPos] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const sizePreviewTimerRef = useRef<number | null>(null);

  const [qrExportModalOpen, setQrExportModalOpen] = useState<boolean>(false);
  const [qrExportDataUrl, setQrExportDataUrl] = useState<string>('');
  const [qrExportCode, setQrExportCode] = useState<string>('');

  const [qrImportModalOpen, setQrImportModalOpen] = useState<boolean>(false);
  const [qrRawInput, setQrRawInput] = useState<string>('');
  const [isReadingQr, setIsReadingQr] = useState<boolean>(false);

  const [pendingAdBrush, setPendingAdBrush] = useState<CustomBrush | null>(null);
  const [adSecondsLeft, setAdSecondsLeft] = useState<number>(0);

  const viewRef = useRef<{ scale: number; x: number; y: number }>({
    scale: 1,
    x: 0,
    y: 0,
  });

  const isDrawingRef = useRef<boolean>(false);
  const isPanningRef = useRef<boolean>(false);
  const lastScreenPtRef = useRef<DrawPoint | null>(null);
  const lastCanvasPtRef = useRef<DrawPoint | null>(null);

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

  const drawConfigRef = useRef({
    toolMode,
    color,
    brushSize,
    brushOpacity,
    stabilizer,
  });
  drawConfigRef.current = {
    toolMode,
    color,
    brushSize,
    brushOpacity,
    stabilizer,
  };

  const syncCanvasScreenRatio = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0) {
      setCanvasScalePx(rect.width / CANVAS_W);
    }
  }, []);

  const flashSizeIndicator = useCallback(
    (clientX?: number, clientY?: number) => {
      syncCanvasScreenRatio();
      const stage = canvasStageRef.current;
      if (
        stage &&
        typeof clientX === 'number' &&
        typeof clientY === 'number'
      ) {
        const rect = stage.getBoundingClientRect();
        setSizePreviewPos({
          x: clientX - rect.left,
          y: clientY - rect.top,
        });
      } else {
        setSizePreviewPos(null);
      }
      setSizePreviewVisible(true);
      if (sizePreviewTimerRef.current) {
        window.clearTimeout(sizePreviewTimerRef.current);
      }
      sizePreviewTimerRef.current = window.setTimeout(() => {
        setSizePreviewVisible(false);
      }, 800);
    },
    [syncCanvasScreenRatio]
  );

  useEffect(() => {
    return () => {
      if (sizePreviewTimerRef.current) {
        window.clearTimeout(sizePreviewTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(interval);
  }, []);

  const isBrushExpiredOrLocked = useCallback(
    (brush: CustomBrush) => {
      if (!brush.requiresAd3Days) return false;
      const exp = rentals[brush.id] || 0;
      return exp <= nowMs;
    },
    [rentals, nowMs]
  );

  const commitColor = useCallback((nextHex: string) => {
    const clean = nextHex.toUpperCase();
    setColor(clean);
    setToolMode((m) => (m === 'eraser' ? 'brush' : m));
    setRecentColors((prev) =>
      [clean, ...prev.filter((c) => c !== clean)].slice(0, 8)
    );
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(recentColors));
    } catch {
      // ignora errores
    }
  }, [recentColors]);

  const syncCanvasSmoothing = useCallback((scale: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!ctx || !canvas) return;
    const crisp = scale >= 4;
    ctx.imageSmoothingEnabled = !crisp;
    canvas.style.imageRendering = crisp ? 'pixelated' : 'auto';
  }, []);

  const applyTransformNow = useCallback(
    (updateZoomText = false) => {
      const el = transformRef.current;
      const { scale, x, y } = viewRef.current;
      if (el) {
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(
          1
        )}px, 0) scale(${scale.toFixed(4)})`;
      }
      syncCanvasSmoothing(scale);
      if (updateZoomText) {
        setZoomPercent(Math.round(scale * 100));
        syncCanvasScreenRatio();
      }
    },
    [syncCanvasScreenRatio, syncCanvasSmoothing]
  );

  const stepZoom = useCallback(
    (factor: number) => {
      const nextScale = Math.min(
        MAX_ZOOM_SCALE,
        Math.max(MIN_ZOOM_SCALE, viewRef.current.scale * factor)
      );
      viewRef.current = {
        ...viewRef.current,
        scale: nextScale,
      };
      applyTransformNow(true);
    },
    [applyTransformNow]
  );

  useEffect(() => {
    try {
      localStorage.setItem(BRUSHES_STORAGE_KEY, JSON.stringify(brushes));
    } catch {
      // ignora errores
    }
  }, [brushes]);

  useEffect(() => {
    try {
      localStorage.setItem(RENTALS_STORAGE_KEY, JSON.stringify(rentals));
    } catch {
      // ignora errores
    }
  }, [rentals]);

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
    syncCanvasScreenRatio();
  }, [syncCanvasScreenRatio]);

  useEffect(() => {
    if (!pendingAdBrush || adSecondsLeft <= 0) return;
    const timer = window.setTimeout(() => {
      setAdSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pendingAdBrush, adSecondsLeft]);

  useEffect(() => {
    if (!qrExportModalOpen || !qrExportCode || !qrExportCanvasRef.current) return;
    const qrCanvas = qrExportCanvasRef.current;
    const ctx = qrCanvas.getContext('2d');
    if (!ctx) return;
    const matrix = buildQrMatrix(qrExportCode);
    const cell = Math.floor(qrCanvas.width / matrix.length);
    const offset = Math.floor((qrCanvas.width - cell * matrix.length) / 2);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, qrCanvas.width, qrCanvas.height);
    ctx.fillStyle = '#141416';
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) {
          ctx.fillRect(offset + c * cell, offset + r * cell, cell, cell);
        }
      }
    }
  }, [qrExportModalOpen, qrExportCode]);

  const syncHistory = () => {
    setCanUndo(historyRef.current.length > 1);
    setCanRedo(redoRef.current.length > 0);
  };

  const pushHistory = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    historyRef.current = [...historyRef.current.slice(-(MAX_HISTORY - 1)), snap];
    redoRef.current = [];
    syncHistory();
  }, []);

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

  const handleOpenQrExport = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const code = `NANTO-${Date.now().toString(36).toUpperCase()}`;
    setQrExportDataUrl(dataUrl);
    setQrExportCode(code);
    setQrExportModalOpen(true);
  };

  const handleDownloadQrPng = () => {
    if (!qrExportDataUrl) return;
    const link = document.createElement('a');
    link.href = qrExportDataUrl;
    link.download = `${qrExportCode || 'nanto-ilustracion'}.png`;
    link.click();
  };

  const handleSelectBrush = (brush: CustomBrush) => {
    setNowMs(Date.now());
    if (isBrushExpiredOrLocked(brush)) {
      setPendingAdBrush(brush);
      setAdSecondsLeft(4);
      return;
    }
    setActiveBrushId(brush.id);
    setToolMode('brush');
    setBrushSize(brush.size);
    setBrushOpacity(brush.opacity);
    setStabilizer(brush.stabilizer);
    flashSizeIndicator();
  };

  const claimAdBrush3Days = () => {
    if (!pendingAdBrush || adSecondsLeft > 0) return;
    const id = pendingAdBrush.id;
    const expiresAt = Date.now() + THREE_DAYS_MS;
    setRentals((prev) => ({ ...prev, [id]: expiresAt }));
    setNowMs(Date.now());
    setActiveBrushId(id);
    setToolMode('brush');
    setBrushSize(pendingAdBrush.size);
    setBrushOpacity(pendingAdBrush.opacity);
    setStabilizer(pendingAdBrush.stabilizer);
    setPendingAdBrush(null);
    setStatusMsg(`"${pendingAdBrush.name}" activo por 3 días.`);
    flashSizeIndicator();
  };

  const handleCreateBrushFromQrText = () => {
    try {
      const text = qrRawInput.trim();
      if (!text) return;
      const created = parseQrBrushPayload(text);
      setBrushes((prev) => [created, ...prev]);
      setQrRawInput('');
      setQrImportModalOpen(false);
      setPendingAdBrush(created);
      setAdSecondsLeft(4);
    } catch {
      setStatusMsg('No se pudo leer el código QR ingresado.');
      setQrImportModalOpen(false);
    }
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsReadingQr(true);
    const baseName =
      file.name.replace(/\.(png|jpg|jpeg|webp)$/i, '') || 'Pincel QR ibisPaint';

    try {
      const DetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;

      if (DetectorCtor && typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(file);
        const detector = new DetectorCtor({ formats: ['qr_code'] });
        const results = await detector.detect(bitmap);
        if (typeof bitmap.close === 'function') bitmap.close();

        if (results && results[0]?.rawValue) {
          const created = parseQrBrushPayload(results[0].rawValue, baseName);
          setBrushes((prev) => [created, ...prev]);
          setQrImportModalOpen(false);
          setPendingAdBrush(created);
          setAdSecondsLeft(4);
          setIsReadingQr(false);
          return;
        }
      }
    } catch {
      // cae al registro seguro desde el archivo
    }

    try {
      const created = parseQrBrushPayload(baseName, baseName);
      setBrushes((prev) => [created, ...prev]);
      setQrImportModalOpen(false);
      setPendingAdBrush(created);
      setAdSecondsLeft(4);
    } catch {
      setStatusMsg('Intenta de nuevo o pega el código del QR.');
      setQrImportModalOpen(false);
    } finally {
      setIsReadingQr(false);
    }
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
          id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name,
          category: 'Importado',
          size: Number(parsed.size) || 12,
          opacity: Math.min(1, Math.max(0.2, Number(parsed.opacity) || 1)),
          spacing: Math.min(1.5, Math.max(0.05, Number(parsed.spacing) || 0.14)),
          hardness: Math.min(1, Math.max(0, Number(parsed.hardness) || 0.7)),
          stabilizer: Math.min(
            0.6,
            Math.max(0, Number(parsed.stabilizer) || 0.1)
          ),
          requiresAd3Days: true,
          source: 'ibispaint-import',
        };
        setBrushes((prev) => [brush, ...prev]);
        setPendingAdBrush(brush);
        setAdSecondsLeft(4);
        return;
      }

      const name =
        file.name.replace(/\.(png|jpg|jpeg|webp)$/i, '') || 'Pincel ibisPaint';
      const brush: CustomBrush = {
        id: `tip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        category: 'Importado',
        size: 24,
        opacity: 1,
        spacing: 0.18,
        hardness: 0.7,
        stabilizer: 0.1,
        requiresAd3Days: true,
        source: 'image-tip',
      };
      setBrushes((prev) => [brush, ...prev]);
      setPendingAdBrush(brush);
      setAdSecondsLeft(4);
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

  const configureStrokeStyle = useCallback((ctx: CanvasRenderingContext2D) => {
    const cfg = drawConfigRef.current;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (cfg.toolMode === 'eraser') {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(8, cfg.brushSize * 1.5);
    } else {
      ctx.globalAlpha = Math.max(0.15, cfg.brushOpacity);
      ctx.strokeStyle = cfg.color;
      ctx.lineWidth = Math.max(2, cfg.brushSize * 1.5);
    }
  }, []);

  const beginStrokeAt = useCallback(
    (clientX: number, clientY: number, deferDot = false) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', {
        willReadFrequently: true,
      });
      if (!canvas || !ctx) return;

      if (drawConfigRef.current.toolMode === 'pan') {
        isPanningRef.current = true;
        lastScreenPtRef.current = { x: clientX, y: clientY };
        return;
      }

      const pt = toCanvasCoords(clientX, clientY);
      if (!pt) return;
      isDrawingRef.current = true;
      lastCanvasPtRef.current = pt;
      hasMovedStrokeRef.current = false;
      strokeStartSnapRef.current = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      flashSizeIndicator(clientX, clientY);

      if (!deferDot) {
        configureStrokeStyle(ctx);
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
        ctx.stroke();
      }
    },
    [configureStrokeStyle, flashSizeIndicator, toCanvasCoords]
  );

  const moveStrokeTo = useCallback(
    (clientX: number, clientY: number) => {
      if (isPanningRef.current && lastScreenPtRef.current) {
        const dx = clientX - lastScreenPtRef.current.x;
        const dy = clientY - lastScreenPtRef.current.y;
        lastScreenPtRef.current = { x: clientX, y: clientY };
        viewRef.current = {
          ...viewRef.current,
          x: viewRef.current.x + dx,
          y: viewRef.current.y + dy,
        };
        applyTransformNow(false);
        return;
      }

      if (!isDrawingRef.current || !lastCanvasPtRef.current) return;
      const ctx = canvasRef.current?.getContext('2d', {
        willReadFrequently: true,
      });
      if (!ctx) return;

      const pt = toCanvasCoords(clientX, clientY);
      if (!pt) return;
      hasMovedStrokeRef.current = true;
      flashSizeIndicator(clientX, clientY);

      configureStrokeStyle(ctx);
      ctx.beginPath();
      ctx.moveTo(lastCanvasPtRef.current.x, lastCanvasPtRef.current.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();

      lastCanvasPtRef.current = pt;
    },
    [applyTransformNow, configureStrokeStyle, flashSizeIndicator, toCanvasCoords]
  );

  const cancelActiveStrokeForGesture = useCallback(() => {
    if (!isDrawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d', {
      willReadFrequently: true,
    });
    if (ctx && strokeStartSnapRef.current) {
      ctx.putImageData(strokeStartSnapRef.current, 0, 0);
    }
    isDrawingRef.current = false;
    lastCanvasPtRef.current = null;
    strokeStartSnapRef.current = null;
    hasMovedStrokeRef.current = false;
  }, []);

  const finishStroke = useCallback(() => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      lastScreenPtRef.current = null;
      applyTransformNow(true);
      return;
    }
    if (isDrawingRef.current) {
      const ctx = canvasRef.current?.getContext('2d', {
        willReadFrequently: true,
      });
      if (ctx && !hasMovedStrokeRef.current && lastCanvasPtRef.current) {
        const pt = lastCanvasPtRef.current;
        configureStrokeStyle(ctx);
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
        ctx.stroke();
      }
      isDrawingRef.current = false;
      lastCanvasPtRef.current = null;
      strokeStartSnapRef.current = null;
      hasMovedStrokeRef.current = false;
      pushHistory();
    }
  }, [applyTransformNow, configureStrokeStyle, pushHistory]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        cancelActiveStrokeForGesture();
        isPanningRef.current = false;
        setSizePreviewVisible(false);
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const startDist = Math.max(
          12,
          Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY)
        );
        pinchRef.current = {
          startDist,
          startScale: viewRef.current.scale,
          startMid: {
            x: (t0.clientX + t1.clientX) / 2,
            y: (t0.clientY + t1.clientY) / 2,
          },
          startView: { ...viewRef.current },
        };
        return;
      }

      if (e.touches.length === 1) {
        e.preventDefault();
        pinchRef.current = null;
        beginStrokeAt(e.touches[0].clientX, e.touches[0].clientY, true);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        cancelActiveStrokeForGesture();
        if (!pinchRef.current) {
          const t0 = e.touches[0];
          const t1 = e.touches[1];
          pinchRef.current = {
            startDist: Math.max(
              12,
              Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY)
            ),
            startScale: viewRef.current.scale,
            startMid: {
              x: (t0.clientX + t1.clientX) / 2,
              y: (t0.clientY + t1.clientY) / 2,
            },
            startView: { ...viewRef.current },
          };
        }
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const curDist = Math.max(
          12,
          Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY)
        );
        const curMid = {
          x: (t0.clientX + t1.clientX) / 2,
          y: (t0.clientY + t1.clientY) / 2,
        };
        const nextScale = Math.min(
          MAX_ZOOM_SCALE,
          Math.max(
            MIN_ZOOM_SCALE,
            pinchRef.current.startScale * (curDist / pinchRef.current.startDist)
          )
        );
        const scaleRatio = nextScale / pinchRef.current.startScale;
        viewRef.current = {
          scale: nextScale,
          x:
            curMid.x -
            (pinchRef.current.startMid.x - pinchRef.current.startView.x) *
              scaleRatio,
          y:
            curMid.y -
            (pinchRef.current.startMid.y - pinchRef.current.startView.y) *
              scaleRatio,
        };
        applyTransformNow(false);
        return;
      }

      if (e.touches.length === 1 && !pinchRef.current) {
        e.preventDefault();
        moveStrokeTo(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2 && pinchRef.current) {
        pinchRef.current = null;
        applyTransformNow(true);
      }
      if (e.touches.length === 0) {
        finishStroke();
      }
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });

    return () => {
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [
    applyTransformNow,
    beginStrokeAt,
    cancelActiveStrokeForGesture,
    finishStroke,
    moveStrokeTo,
  ]);

  const updateSvFromClient = useCallback(
    (clientX: number, clientY: number, currentHue: number) => {
      const box = svBoxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const ny = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      const nextSat = nx;
      const nextVal = 1 - ny;
      setSat(nextSat);
      setVal(nextVal);
      commitColor(hsvToHex(currentHue, nextSat, nextVal));
    },
    [commitColor]
  );

  useEffect(() => {
    const onWindowMouseMove = (e: MouseEvent) => {
      if (svDraggingRef.current) {
        updateSvFromClient(e.clientX, e.clientY, hue);
      }
    };
    const onWindowMouseUp = () => {
      svDraggingRef.current = false;
    };
    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
    };
  }, [hue, updateSvFromClient]);

  const handleColorWheelPointer = (clientX: number, clientY: number) => {
    const ring = wheelRingRef.current;
    if (!ring) return;
    const rect = ring.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const outerR = rect.width / 2;
    const innerR = outerR * 0.66;

    if (dist >= innerR * 0.75) {
      const deg = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      const nextHue = Math.round(deg);
      setHue(nextHue);
      commitColor(hsvToHex(nextHue, sat, val));
    }
  };

  const resetView = () => {
    viewRef.current = { scale: 1, x: 0, y: 0 };
    applyTransformNow(true);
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

  const strokeCanvasWidth =
    toolMode === 'eraser'
      ? Math.max(8, brushSize * 1.5)
      : Math.max(2, brushSize * 1.5);

  const activeDiameterPx = Math.max(
    4,
    Math.min(280, strokeCanvasWidth * canvasScalePx)
  );

  const hueIndicatorRad = ((hue - 90) * Math.PI) / 180;
  const hueMidRadiusPx = 65;
  const hueThumbX = 76 + Math.cos(hueIndicatorRad) * hueMidRadiusPx;
  const hueThumbY = 76 + Math.sin(hueIndicatorRad) * hueMidRadiusPx;

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-2.5 pb-4">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low px-3 py-2">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Volver atrás"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold shrink-0"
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

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setToolMode((m) => (m === 'pan' ? 'brush' : 'pan'))
            }
            aria-label="Modo mano para mover lienzo"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-xs font-medium transition-colors shrink-0 ${
              toolMode === 'pan'
                ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
                : 'border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Mano</span>
          </button>

          <button
            type="button"
            onClick={handleOpenQrExport}
            aria-label="Exportar con código QR"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold shrink-0"
          >
            <QrCode className="w-3.5 h-3.5 text-accent-gold" />
            <span>QR</span>
          </button>

          {onSaveArtwork && (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90 shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Guardar</span>
            </button>
          )}
        </div>
      </header>

      <div
        ref={canvasStageRef}
        className="relative w-full h-[50vh] min-h-[290px] rounded-3xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container dark:bg-dark-surface-container overflow-hidden flex items-center justify-center select-none"
      >
        <div
          ref={transformRef}
          style={{ transform: 'translate3d(0px, 0px, 0) scale(1)' }}
          className="will-change-transform shadow-md"
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onMouseDown={(e) => beginStrokeAt(e.clientX, e.clientY, false)}
            onMouseMove={(e) => moveStrokeTo(e.clientX, e.clientY)}
            onMouseUp={finishStroke}
            onMouseLeave={finishStroke}
            style={{ touchAction: 'none' }}
            className="w-[260px] h-[260px] sm:w-[390px] sm:h-[390px] bg-white rounded-lg block"
          />
        </div>

        {sizePreviewVisible && toolMode !== 'pan' && (
          <div
            style={
              sizePreviewPos
                ? {
                    left: `${sizePreviewPos.x}px`,
                    top: `${sizePreviewPos.y}px`,
                    transform: 'translate(-50%, -50%)',
                  }
                : {
                    left: '50%',
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                  }
            }
            className="pointer-events-none absolute z-10 flex flex-col items-center"
          >
            <div
              style={{
                width: `${activeDiameterPx}px`,
                height: `${activeDiameterPx}px`,
                borderColor: toolMode === 'eraser' ? '#141416' : color,
              }}
              className="rounded-full border-2 bg-white/15 shadow-[0_0_0_1px_rgba(255,255,255,0.85)]"
            />
            <span className="mt-1 px-2 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-mono">
              {toolMode === 'eraser'
                ? `${Math.round(brushSize * 1.5)}px`
                : `${brushSize}px`}
            </span>
          </div>
        )}

        <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-0.5 rounded-full bg-light-surface/90 dark:bg-dark-surface/90 border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-[10px] font-mono">
            {zoomPercent}% · máx 3200%
          </span>

          <button
            type="button"
            onClick={() => stepZoom(1 / 1.4)}
            aria-label="Alejar zoom"
            className="p-1 rounded-full bg-light-surface/90 dark:bg-dark-surface/90 border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
          >
            <ZoomOut className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => stepZoom(1.4)}
            aria-label="Acercar zoom"
            className="p-1 rounded-full bg-light-surface/90 dark:bg-dark-surface/90 border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
          >
            <ZoomIn className="w-3 h-3" />
          </button>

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

      <div className="rounded-2xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low px-3 py-2 flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="w-12 font-mono text-[11px] text-right shrink-0">
            {toolMode === 'eraser'
              ? `${Math.round(brushSize * 1.5)}px`
              : `${brushSize}px`}
          </span>
          <button
            type="button"
            onClick={() => {
              setBrushSize((s) => Math.max(1, s - 1));
              flashSizeIndicator();
            }}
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
            onChange={(e) => {
              setBrushSize(Number(e.target.value));
              flashSizeIndicator();
            }}
            aria-label="Tamaño de pincel o borrador"
            className="flex-1 accent-[#C5A059]"
          />
          <button
            type="button"
            onClick={() => {
              setBrushSize((s) => Math.min(85, s + 1));
              flashSizeIndicator();
            }}
            aria-label="Aumentar tamaño"
            className="p-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="w-12 font-mono text-[11px] text-right shrink-0">
            {Math.round(brushOpacity * 100)}%
          </span>
          <button
            type="button"
            onClick={() =>
              setBrushOpacity((o) =>
                Math.max(0.15, Number((o - 0.05).toFixed(2)))
              )
            }
            aria-label="Reducir opacidad"
            className="p-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={15}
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
              max={60}
              value={Math.round(stabilizer * 100)}
              onChange={(e) => setStabilizer(Number(e.target.value) / 100)}
              className="w-36 accent-[#C5A059]"
            />
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setToolMode('brush');
              flashSizeIndicator();
            }}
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
            onClick={() => {
              setToolMode('eraser');
              flashSizeIndicator();
            }}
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

        <button
          type="button"
          onClick={() => setShowColorWheel((v) => !v)}
          aria-label="Círculo cromático ibisPaint"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs font-mono"
        >
          <span
            style={{ backgroundColor: color }}
            className="w-4 h-4 rounded-full border border-black/25 shrink-0"
          />
          <span>{color}</span>
        </button>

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

      {showColorWheel && (
        <section className="rounded-3xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Círculo cromático</span>
            <button
              type="button"
              onClick={() => setShowColorWheel(false)}
              className="p-1 rounded-full hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center justify-items-center">
            <div
              ref={wheelRingRef}
              onClick={(e) => handleColorWheelPointer(e.clientX, e.clientY)}
              onTouchStart={(e) => {
                if (e.touches[0]) {
                  e.preventDefault();
                  handleColorWheelPointer(
                    e.touches[0].clientX,
                    e.touches[0].clientY
                  );
                }
              }}
              onTouchMove={(e) => {
                if (e.touches[0]) {
                  e.preventDefault();
                  handleColorWheelPointer(
                    e.touches[0].clientX,
                    e.touches[0].clientY
                  );
                }
              }}
              style={{
                width: '152px',
                height: '152px',
                background:
                  'conic-gradient(from 0deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
                touchAction: 'none',
              }}
              className="relative rounded-full flex items-center justify-center cursor-pointer shadow-inner"
            >
              <span
                style={{
                  left: `${hueThumbX}px`,
                  top: `${hueThumbY}px`,
                  backgroundColor: hsvToHex(hue, 1, 1),
                }}
                className="w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full border-2 border-white shadow pointer-events-none z-10"
              />

              <div
                ref={svBoxRef}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  svDraggingRef.current = true;
                  updateSvFromClient(e.clientX, e.clientY, hue);
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  if (e.touches[0]) {
                    e.preventDefault();
                    updateSvFromClient(
                      e.touches[0].clientX,
                      e.touches[0].clientY,
                      hue
                    );
                  }
                }}
                onTouchMove={(e) => {
                  e.stopPropagation();
                  if (e.touches[0]) {
                    e.preventDefault();
                    updateSvFromClient(
                      e.touches[0].clientX,
                      e.touches[0].clientY,
                      hue
                    );
                  }
                }}
                style={{
                  width: '82px',
                  height: '82px',
                  backgroundColor: hsvToHex(hue, 1, 1),
                  backgroundImage:
                    'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)',
                  touchAction: 'none',
                }}
                className="relative rounded-xl border-2 border-white/85 cursor-crosshair overflow-hidden shadow"
              >
                <span
                  style={{
                    left: `${sat * 100}%`,
                    top: `${(1 - val) * 100}%`,
                    backgroundColor: color,
                  }}
                  className="w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full border-2 border-white shadow absolute pointer-events-none"
                />
              </div>
            </div>

            <div className="w-full flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span>Tono: {hue}°</span>
                <span className="font-mono">{color}</span>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => commitColor(e.target.value)}
                  className="w-8 h-7 rounded cursor-pointer bg-transparent border-0"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {recentColors.map((rc) => (
                  <button
                    key={rc}
                    type="button"
                    onClick={() => commitColor(rc)}
                    style={{ backgroundColor: rc }}
                    aria-label={`Color reciente ${rc}`}
                    className="w-5 h-5 rounded-full border border-black/25"
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
            {SWATCHES.map((sw) => (
              <button
                key={sw}
                type="button"
                onClick={() => commitColor(sw)}
                style={{ backgroundColor: sw }}
                aria-label={`Color ${sw}`}
                className={`w-6 h-6 rounded-full border shrink-0 ${
                  color.toLowerCase() === sw.toLowerCase()
                    ? 'ring-2 ring-accent-gold border-white'
                    : 'border-black/20'
                }`}
              />
            ))}
          </div>
        </section>
      )}

      {showBrushDrawer && (
        <section className="rounded-3xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low p-3.5 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Pinceles · {activeBrush.name}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setQrImportModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-accent-gold text-light-on-primary-container text-[11px] font-semibold"
              >
                <QrCode className="w-3 h-3" />
                <span>Importar QR</span>
              </button>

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
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface text-[11px] font-medium"
              >
                <Upload className="w-3 h-3" />
                <span>Archivo</span>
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
              const expiredOrLocked = isBrushExpiredOrLocked(b);
              const expiresAt = rentals[b.id] || 0;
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
                    <span className="w-8 h-8 rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center shrink-0">
                      <PenTool className="w-3.5 h-3.5 text-accent-gold" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate flex items-center gap-1">
                        <span>{b.name}</span>
                        {expiredOrLocked && (
                          <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {expiredOrLocked
                          ? 'Anuncio · dura 3 días'
                          : b.requiresAd3Days && expiresAt > nowMs
                            ? formatRemaining(expiresAt, nowMs)
                            : `${b.category} · ${b.size}px`}
                      </div>
                    </div>
                  </div>

                  {expiredOrLocked ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-semibold shrink-0">
                      <Film className="w-3 h-3" />
                      3 días
                    </span>
                  ) : b.requiresAd3Days && expiresAt > nowMs ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-medium shrink-0">
                      <Clock className="w-3 h-3" />
                      Activo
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
                    !expiredOrLocked &&
                    b.requiresAd3Days && (
                      <Unlock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {qrExportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-3xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col items-center gap-3.5 text-center shadow-xl">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-accent-gold" />
                Exportar con código QR
              </span>
              <button
                type="button"
                onClick={() => setQrExportModalOpen(false)}
                className="p-1 rounded-full hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <canvas
              ref={qrExportCanvasRef}
              width={168}
              height={168}
              className="w-40 h-40 rounded-2xl bg-white p-2 border border-black/15"
            />

            <p className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {qrExportCode}
            </p>

            {qrExportDataUrl && (
              <img
                src={qrExportDataUrl}
                alt="Vista previa de ilustración"
                className="w-24 h-24 rounded-xl object-contain bg-white border border-black/15"
              />
            )}

            <div className="flex items-center gap-2 w-full justify-center">
              <button
                type="button"
                onClick={handleDownloadQrPng}
                className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90"
              >
                Descargar PNG
              </button>
              <button
                type="button"
                onClick={() => setQrExportModalOpen(false)}
                className="px-4 py-2 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {qrImportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-3xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-accent-gold" />
                Importar pincel QR (ibisPaint)
              </span>
              <button
                type="button"
                onClick={() => setQrImportModalOpen(false)}
                className="p-1 rounded-full hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sube la captura del QR de ibisPaint o pega su enlace/código. Tras ver el anuncio dura <strong>3 días</strong>.
            </p>

            <input
              ref={qrImageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleQrImageUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={isReadingQr}
              onClick={() => qrImageInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {isReadingQr
                  ? 'Leyendo imagen QR...'
                  : 'Seleccionar imagen de QR'}
              </span>
            </button>

            <input
              type="text"
              value={qrRawInput}
              onChange={(e) => setQrRawInput(e.target.value)}
              placeholder="O pega enlace / JSON del QR de ibisPaint"
              className="w-full px-3 py-2 rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQrImportModalOpen(false)}
                className="px-3.5 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!qrRawInput.trim() || isReadingQr}
                onClick={handleCreateBrushFromQrText}
                className="px-4 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold disabled:opacity-40"
              >
                Importar pincel
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingAdBrush && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-3xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-4 text-center shadow-xl">
            <div className="mx-auto w-11 h-11 rounded-2xl bg-accent-gold/20 text-accent-gold inline-flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-lg font-medium">
                "{pendingAdBrush.name}" · 3 días
              </h3>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {adSecondsLeft > 0
                  ? `Mostrando anuncio... disponible en ${adSecondsLeft}s.`
                  : 'Listo. Activa el pincel por 3 días; al vencer pedirá otro anuncio.'}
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
                onClick={claimAdBrush3Days}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold disabled:opacity-45"
              >
                <Play className="w-3.5 h-3.5" />
                <span>
                  {adSecondsLeft > 0
                    ? `Espera ${adSecondsLeft}s`
                    : 'Activar 3 días'}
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
