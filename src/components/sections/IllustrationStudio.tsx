import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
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
    source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap
  ) => Promise<Array<{ rawValue?: string }>>;
}

const BRUSHES_STORAGE_KEY = 'nanto_ibis_brushes_v2';
const RENTALS_STORAGE_KEY = 'nanto_brush_rentals_3d_v1';
const RECENT_COLORS_KEY = 'nanto_ibis_recent_colors_v1';
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const CANVAS_W = 1024;
const CANVAS_H = 1024;
const MAX_HISTORY = 12;

const DEFAULT_BRUSHES: CustomBrush[] = [
  {
    id: 'pen-fade',
    name: 'Pluma Desvanecida',
    category: 'Tinta',
    size: 8,
    opacity: 0.95,
    spacing: 0.14,
    hardness: 0.9,
    stabilizer: 0.35,
    source: 'built-in',
  },
  {
    id: 'dip-pen-hard',
    name: 'Estilográfica Firme',
    category: 'Tinta',
    size: 7,
    opacity: 1,
    spacing: 0.12,
    hardness: 0.98,
    stabilizer: 0.25,
    source: 'built-in',
  },
  {
    id: 'airbrush-soft',
    name: 'Aerógrafo Suave',
    category: 'Básico',
    size: 38,
    opacity: 0.3,
    spacing: 0.18,
    hardness: 0.06,
    stabilizer: 0.2,
    source: 'built-in',
  },
  {
    id: 'marker-felt',
    name: 'Rotulador de Trazo',
    category: 'Básico',
    size: 20,
    opacity: 0.7,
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
    requiresAd3Days: true,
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
    stabilizer: 0.35,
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

function distPts(a: DrawPoint, b: DrawPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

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

function parseQrBrushPayload(rawPayload: string, fallbackName?: string): CustomBrush {
  const trimmed = rawPayload.trim();
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const name =
      String(
        parsed.name || parsed.title || parsed.brushName || fallbackName || 'Pincel QR ibisPaint'
      ).trim() || 'Pincel QR ibisPaint';
    return {
      id: `qr-${Date.now()}`,
      name,
      category: 'Importado',
      size: Math.min(85, Math.max(1, Number(parsed.size) || 14)),
      opacity: Math.min(1, Math.max(0.05, Number(parsed.opacity) || 0.9)),
      spacing: Math.min(1.5, Math.max(0.05, Number(parsed.spacing) || 0.14)),
      hardness: Math.min(1, Math.max(0, Number(parsed.hardness) || 0.8)),
      stabilizer: Math.min(0.85, Math.max(0, Number(parsed.stabilizer) || 0.4)),
      requiresAd3Days: true,
      source: 'ibispaint-qr',
    };
  } catch {
    const cleanLabel =
      trimmed.replace(/^https?:\/\/[^\s/]+\//i, '').slice(0, 28) ||
      fallbackName ||
      'Pincel QR ibisPaint';
    return {
      id: `qr-${Date.now()}`,
      name: cleanLabel,
      category: 'Importado',
      size: 14,
      opacity: 0.9,
      spacing: 0.14,
      hardness: 0.8,
      stabilizer: 0.4,
      requiresAd3Days: true,
      source: 'ibispaint-qr',
    };
  }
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
  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const tipCacheRef = useRef>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qrImageInputRef = useRef<HTMLInputElement | null>(null);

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

  // Mapa brushId -> timestamp de expiración (3 días tras ver anuncio)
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

  const [brushSize, setBrushSize] = useState<number>(8);
  const [brushOpacity, setBrushOpacity] = useState<number>(0.95);
  const [stabilizer, setStabilizer] = useState<number>(0.35);
  const [showBrushDrawer, setShowBrushDrawer] = useState<boolean>(false);
  const [showExtraSliders, setShowExtraSliders] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [zoomPercent, setZoomPercent] = useState<number>(100);

  // Modal de importar pincel con QR (estilo ibisPaint)
  const [qrImportModalOpen, setQrImportModalOpen] = useState<boolean>(false);
  const [qrRawInput, setQrRawInput] = useState<string>('');
  const [cameraActive, setCameraActive] = useState<boolean>(false);

  // Modal de anuncio para desbloquear pincel por 3 días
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
  const smoothCanvasPtRef = useRef<DrawPoint | null>(null);
  const carryDistRef = useRef<number>(0);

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
    activeBrush,
  });
  drawConfigRef.current = {
    toolMode,
    color,
    brushSize,
    brushOpacity,
    stabilizer,
    activeBrush,
  };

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

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!qrImportModalOpen) {
      stopCamera();
    }
  }, [qrImportModalOpen, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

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

  const applyTransformNow = useCallback((updateZoomText = false) => {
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
      localStorage.setItem(RENTALS_STORAGE_KEY, JSON.stringify(rentals));
    } catch {
      // ignora errores
    }
  }, [rentals]);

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

  // Escaneo continuo de QR con cámara si el dispositivo soporta BarcodeDetector
  useEffect(() => {
    if (!cameraActive) return;
    let cancelled = false;
    let rafId = 0;

    const startScan = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike;
          }
        ).BarcodeDetector;

        if (!DetectorCtor) return;
        const detector = new DetectorCtor({ formats: ['qr_code'] });

        const tick = async () => {
          if (cancelled) return;
          if (videoRef.current && videoRef.current.readyState >= 2) {
            try {
              const found = await detector.detect(videoRef.current);
              const valFound = found[0]?.rawValue;
              if (valFound) {
                const created = parseQrBrushPayload(valFound);
                setBrushes((prev) => [created, ...prev]);
                setActiveBrushId(created.id);
                setToolMode('brush');
                setBrushSize(created.size);
                setBrushOpacity(created.opacity);
                setStabilizer(created.stabilizer);
                setQrImportModalOpen(false);
                stopCamera();
                setPendingAdBrush(created);
                setAdSecondsLeft(4);
                return;
              }
            } catch {
              // continúa escaneando
            }
          }
          rafId = window.requestAnimationFrame(() => void tick());
        };
        rafId = window.requestAnimationFrame(() => void tick());
      } catch {
        setCameraActive(false);
        setStatusMsg('No se pudo abrir la cámara; sube la foto del QR o pega el código.');
      }
    };

    void startScan();
    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [cameraActive, stopCamera]);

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
  };

  const handleCreateBrushFromQrText = () => {
    if (!qrRawInput.trim()) return;
    const created = parseQrBrushPayload(qrRawInput);
    setBrushes((prev) => [created, ...prev]);
    setQrRawInput('');
    setQrImportModalOpen(false);
    stopCamera();
    setPendingAdBrush(created);
    setAdSecondsLeft(4);
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const baseName = file.name.replace(/\.(png|jpg|jpeg|webp)$/i, '') || 'Pincel QR ibisPaint';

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
        if (results[0]?.rawValue) {
          const created = parseQrBrushPayload(results[0].rawValue, baseName);
          setBrushes((prev) => [created, ...prev]);
          setQrImportModalOpen(false);
          stopCamera();
          setPendingAdBrush(created);
          setAdSecondsLeft(4);
          return;
        }
      }
    } catch {
      // fallback a importación directa desde imagen
    }

    const created = parseQrBrushPayload(baseName, baseName);
    setBrushes((prev) => [created, ...prev]);
    setQrImportModalOpen(false);
    stopCamera();
    setPendingAdBrush(created);
    setAdSecondsLeft(4);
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
          requiresAd3Days: true,
          source: 'ibispaint-import',
        };
        setBrushes((prev) => [brush, ...prev]);
        setPendingAdBrush(brush);
        setAdSecondsLeft(4);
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
            requiresAd3Days: true,
            source: 'image-tip',
          };
          setBrushes((prev) => [brush, ...prev]);
          setPendingAdBrush(brush);
          setAdSecondsLeft(4);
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

  const stamp = useCallback((ctx: CanvasRenderingContext2D, pt: DrawPoint) => {
    const cfg = drawConfigRef.current;
    ctx.save();
    if (cfg.toolMode === 'eraser') {
      ctx.globalAlpha = Math.max(0.35, cfg.brushOpacity);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(2, cfg.brushSize / 2), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.globalAlpha = Math.max(0.05, cfg.brushOpacity);
    const tipImg = tipCacheRef.current.get(cfg.activeBrush.id);
    const radius = Math.max(2, cfg.brushSize / 2);

    if (tipImg) {
      ctx.drawImage(
        tipImg,
        pt.x - radius,
        pt.y - radius,
        cfg.brushSize,
        cfg.brushSize
      );
    } else if (cfg.activeBrush.hardness < 0.85) {
      const grad = ctx.createRadialGradient(
        pt.x,
        pt.y,
        radius * cfg.activeBrush.hardness * 0.35,
        pt.x,
        pt.y,
        radius
      );
      grad.addColorStop(0, cfg.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = cfg.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }, []);

  const strokeBetween = useCallback(
    (ctx: CanvasRenderingContext2D, a: DrawPoint, b: DrawPoint) => {
      const cfg = drawConfigRef.current;
      const step = Math.max(
        2,
        cfg.brushSize *
          (cfg.toolMode === 'eraser' ? 0.16 : cfg.activeBrush.spacing || 0.15)
      );
      const len = distPts(a, b);
      if (len <= step) {
        stamp(ctx, b);
        return;
      }
      let d = carryDistRef.current;
      while (d <= len) {
        const t = d / len;
        stamp(ctx, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        d += step;
      }
      stamp(ctx, b);
      carryDistRef.current = Math.max(0, d - len);
    },
    [stamp]
  );

  const beginStrokeAt = useCallback(
    (clientX: number, clientY: number) => {
      const ctx = canvasRef.current?.getContext('2d', {
        willReadFrequently: true,
      });
      if (!ctx) return;

      if (drawConfigRef.current.toolMode === 'pan') {
        isPanningRef.current = true;
        lastScreenPtRef.current = { x: clientX, y: clientY };
        return;
      }

      const pt = toCanvasCoords(clientX, clientY);
      if (!pt) return;
      isDrawingRef.current = true;
      lastCanvasPtRef.current = pt;
      smoothCanvasPtRef.current = pt;
      carryDistRef.current = 0;
      stamp(ctx, pt);
    },
    [stamp, toCanvasCoords]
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

      const raw = toCanvasCoords(clientX, clientY);
      if (!raw) return;

      const prevSmooth = smoothCanvasPtRef.current || raw;
      const stab = drawConfigRef.current.stabilizer;
      const alpha = Math.max(0.25, 1 - stab * 0.7);
      const nextSmooth = {
        x: prevSmooth.x + (raw.x - prevSmooth.x) * alpha,
        y: prevSmooth.y + (raw.y - prevSmooth.y) * alpha,
      };
      smoothCanvasPtRef.current = nextSmooth;
      strokeBetween(ctx, lastCanvasPtRef.current, nextSmooth);
      lastCanvasPtRef.current = nextSmooth;
    },
    [applyTransformNow, strokeBetween, toCanvasCoords]
  );

  const finishStroke = useCallback(() => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
      lastScreenPtRef.current = null;
      applyTransformNow(true);
      return;
    }
    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      lastCanvasPtRef.current = null;
      smoothCanvasPtRef.current = null;
      carryDistRef.current = 0;
      pushHistory();
    }
  }, [applyTransformNow, pushHistory]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        isDrawingRef.current = false;
        isPanningRef.current = false;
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
        beginStrokeAt(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2 && pinchRef.current) {
        e.preventDefault();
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
          5,
          Math.max(
            0.4,
            pinchRef.current.startScale * (curDist / pinchRef.current.startDist)
          )
        );
        viewRef.current = {
          scale: nextScale,
          x:
            pinchRef.current.startView.x +
            (curMid.x - pinchRef.current.startMid.x),
          y:
            pinchRef.current.startView.y +
            (curMid.y - pinchRef.current.startMid.y),
        };
        applyTransformNow(false);
        return;
      }

      if (e.touches.length === 1) {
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
  }, [applyTransformNow, beginStrokeAt, finishStroke, moveStrokeTo]);

  const handleSvPointer = (clientX: number, clientY: number) => {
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
    commitColor(hsvToHex(hue, nextSat, nextVal));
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

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-2 pb-4">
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

          <button
            type="button"
            onClick={() => setQrImportModalOpen(true)}
            aria-label="Importar pincel con QR de ibisPaint"
            title="Importar pincel desde QR de ibisPaint"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold"
          >
            <QrCode className="w-3.5 h-3.5 text-accent-gold" />
            <span>QR ibis</span>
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

      <div className="relative w-full h-[50vh] min-h-[290px] rounded-3xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container dark:bg-dark-surface-container overflow-hidden flex items-center justify-center select-none">
        <div
          ref={transformRef}
          style={{ transform: 'translate3d(0px, 0px, 0) scale(1)' }}
          className="will-change-transform shadow-md"
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            onMouseDown={(e) => beginStrokeAt(e.clientX, e.clientY)}
            onMouseMove={(e) => moveStrokeTo(e.clientX, e.clientY)}
            onMouseUp={finishStroke}
            onMouseLeave={finishStroke}
            style={{ touchAction: 'none' }}
            className="w-[260px] h-[260px] sm:w-[390px] sm:h-[390px] bg-white rounded-lg block"
          />
        </div>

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

      {/* Sliders compactos de Tamaño y Opacidad */}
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
              setBrushOpacity((o) =>
                Math.max(0.05, Number((o - 0.05).toFixed(2)))
              )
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

      {/* Barra inferior: Pincel/Borrador, Color estilo ibisPaint, Ajuste y Pinceles */}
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

        <button
          type="button"
          onClick={() => setShowColorWheel((v) => !v)}
          aria-label="Selector de color ibisPaint"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs font-mono"
        >
          <span
            style={{ backgroundColor: color }}
            className="w-4 h-4 rounded-full border border-black/25 shrink-0"
          />
          <span className="hidden sm:inline">{color}</span>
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

      {/* Selector de color estilo ibisPaint */}
      {showColorWheel && (
        <section className="rounded-3xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low p-3.5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Selector de color</span>
            <button
              type="button"
              onClick={() => setShowColorWheel(false)}
              className="p-1 rounded-full hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div
              ref={svBoxRef}
              onClick={(e) => handleSvPointer(e.clientX, e.clientY)}
              onTouchStart={(e) => {
                if (e.touches[0]) {
                  e.preventDefault();
                  handleSvPointer(e.touches[0].clientX, e.touches[0].clientY);
                }
              }}
              onTouchMove={(e) => {
                if (e.touches[0]) {
                  e.preventDefault();
                  handleSvPointer(e.touches[0].clientX, e.touches[0].clientY);
                }
              }}
              style={{
                backgroundColor: hsvToHex(hue, 1, 1),
                backgroundImage:
                  'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)',
                touchAction: 'none',
              }}
              className="relative h-32 rounded-2xl border border-black/20 cursor-crosshair overflow-hidden"
            >
              <span
                style={{
                  left: `${sat * 100}%`,
                  top: `${(1 - val) * 100}%`,
                  backgroundColor: color,
                }}
                className="w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow absolute pointer-events-none"
              />
            </div>

            <div className="flex flex-col gap-2.5">
              <label className="flex flex-col gap-1 text-xs">
                <span>Tono ({hue}°)</span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={hue}
                  onChange={(e) => {
                    const nextHue = Number(e.target.value);
                    setHue(nextHue);
                    commitColor(hsvToHex(nextHue, sat, val));
                  }}
                  style={{
                    background:
                      'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
                  }}
                  className="w-full h-3 rounded-full appearance-none cursor-pointer"
                />
              </label>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono">{color}</span>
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

      {/* Cajón de pinceles e importación QR / archivo */}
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

      {/* Modal de importar pincel desde QR de ibisPaint */}
      {qrImportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-3xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-accent-gold" />
                Importar pincel QR (ibisPaint)
              </span>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setQrImportModalOpen(false);
                }}
                className="p-1 rounded-full hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Escanea el QR de ibisPaint con tu cámara, sube una captura del QR o pega su enlace/datos. Luego verás un anuncio para usarlo por <strong>3 días</strong>.
            </p>

            {cameraActive && (
              <div className="rounded-2xl overflow-hidden border border-accent-gold/50 bg-black">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-44 object-cover"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCameraActive((c) => !c)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{cameraActive ? 'Detener cámara' : 'Escanear QR'}</span>
              </button>

              <input
                ref={qrImageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleQrImageUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => qrImageInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs font-medium"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Foto QR</span>
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-medium">
                O pega enlace / JSON del QR de ibisPaint:
              </label>
              <input
                type="text"
                value={qrRawInput}
                onChange={(e) => setQrRawInput(e.target.value)}
                placeholder='Ej: {"name":"Pluma G ibis","size":12,"opacity":0.9}'
                className="w-full px-3 py-2 rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setQrImportModalOpen(false);
                }}
                className="px-3.5 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!qrRawInput.trim()}
                onClick={handleCreateBrushFromQrText}
                className="px-4 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold disabled:opacity-40"
              >
                Importar pincel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de anuncio para desbloquear pincel por 3 días */}
      {pendingAdBrush && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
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
                  : 'Listo. Activa el pincel gratis por 3 días; al vencer pedirá otro anuncio.'}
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
