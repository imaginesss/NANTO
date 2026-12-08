import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookImage,
  Brush,
  Check,
  Circle,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Hand,
  ImagePlus,
  Layers,
  Link2,
  Lock,
  Maximize2,
  Merge,
  Minus,
  PaintBucket,
  Pipette,
  Plus,
  Redo2,
  Save,
  Square,
  Trash2,
  Undo2,
  Unlock,
  UserCircle2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CharacterItem, Project } from '../../types/nanto';
import {
  CANVAS_PRESETS,
  DEFAULT_STUDIO_PALETTE,
  IllustrationDoc,
  LayerBlendMode,
  StoredLayer,
  compressCanvasForCloud,
  deleteArtwork,
  listArtworks,
  loadImageElement,
  saveArtwork,
} from '../../lib/illustrationDb';

type ToolId =
  | 'brush'
  | 'eraser'
  | 'fill'
  | 'eyedropper'
  | 'line'
  | 'rect'
  | 'ellipse'
  | 'pan';

type BrushPresetId = 'ink' | 'pencil' | 'airbrush' | 'marker' | 'watercolor';

interface LayerMeta {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  blendMode: LayerBlendMode;
  locked: boolean;
  thumb?: string;
}

interface HistoryEntry {
  layerId: string;
  before: ImageData;
  after: ImageData;
}

export interface StudioLaunchTarget {
  projectIdx: number;
  chapterIdx: number;
  label?: string;
  openArtId?: string;
}

interface IllustrationStudioProps {
  projects: Project[];
  characters: CharacterItem[];
  launchTarget?: StudioLaunchTarget | null;
  onClearLaunchTarget?: () => void;
  onInsertToChapter: (
    projectIdx: number,
    chapterIdx: number,
    imageDataUrl: string,
    artId: string
  ) => void;
  onSetCharacterAvatar: (charIdx: number, avatarDataUrl: string) => void;
  onSetProjectCover: (projectIdx: number, coverDataUrl: string) => void;
  onReturnToEditor?: () => void;
}

const BRUSH_PRESETS: Array<{
  id: BrushPresetId;
  label: string;
  flow: number;
  blur: number;
  pressure: boolean;
  cap: CanvasLineCap;
}> = [
  { id: 'ink', label: 'Pluma tinta', flow: 1, blur: 0, pressure: true, cap: 'round' },
  { id: 'pencil', label: 'Lápiz suave', flow: 0.42, blur: 0.6, pressure: true, cap: 'round' },
  { id: 'airbrush', label: 'Aerógrafo', flow: 0.28, blur: 10, pressure: false, cap: 'round' },
  { id: 'marker', label: 'Marcador', flow: 0.68, blur: 0, pressure: false, cap: 'square' },
  { id: 'watercolor', label: 'Acuarela', flow: 0.22, blur: 4, pressure: true, cap: 'round' },
];

const BLEND_MODES: Array<{ value: LayerBlendMode; label: string }> = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiplicar' },
  { value: 'screen', label: 'Trama' },
  { value: 'overlay', label: 'Superponer' },
  { value: 'darken', label: 'Oscurecer' },
  { value: 'lighten', label: 'Aclarar' },
];

function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

function hexToRgba(hex: string, alpha = 255): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, alpha];
}

function rgbaToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0'))
      .join('')
  );
}

/** Relleno por inundación iterativo rápido con tolerancia */
function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillHex: string,
  alphaRatio: number,
  tolerance = 28
): boolean {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return false;

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const baseIdx = (sy * w + sx) * 4;
  const tr = data[baseIdx];
  const tg = data[baseIdx + 1];
  const tb = data[baseIdx + 2];
  const ta = data[baseIdx + 3];

  const [fr, fg, fb] = hexToRgba(fillHex);
  const fa = Math.round(Math.max(0, Math.min(1, alphaRatio)) * 255);

  if (
    Math.abs(tr - fr) <= 2 &&
    Math.abs(tg - fg) <= 2 &&
    Math.abs(tb - fb) <= 2 &&
    Math.abs(ta - fa) <= 2
  ) {
    return false;
  }

  const visited = new Uint8Array(w * h);
  const stack: number[] = [sx, sy];

  const matches = (pIdx: number) =>
    Math.abs(data[pIdx] - tr) <= tolerance &&
    Math.abs(data[pIdx + 1] - tg) <= tolerance &&
    Math.abs(data[pIdx + 2] - tb) <= tolerance &&
    Math.abs(data[pIdx + 3] - ta) <= tolerance;

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    if (y < 0 || y >= h) continue;

    let lx = x;
    while (lx >= 0 && !visited[y * w + lx] && matches((y * w + lx) * 4)) {
      lx--;
    }
    lx++;

    let spanUp = false;
    let spanDown = false;
    for (let cx = lx; cx < w; cx++) {
      const cell = y * w + cx;
      const pIdx = cell * 4;
      if (visited[cell] || !matches(pIdx)) break;
      visited[cell] = 1;
      if (fa === 255) {
        data[pIdx] = fr;
        data[pIdx + 1] = fg;
        data[pIdx + 2] = fb;
        data[pIdx + 3] = 255;
      } else {
        const a = fa / 255;
        const da = data[pIdx + 3] / 255;
        const outA = a + da * (1 - a);
        data[pIdx] = outA > 0 ? Math.round((fr * a + data[pIdx] * da * (1 - a)) / outA) : 0;
        data[pIdx + 1] = outA > 0 ? Math.round((fg * a + data[pIdx + 1] * da * (1 - a)) / outA) : 0;
        data[pIdx + 2] = outA > 0 ? Math.round((fb * a + data[pIdx + 2] * da * (1 - a)) / outA) : 0;
        data[pIdx + 3] = Math.round(outA * 255);
      }

      if (y > 0) {
        const upMatch = !visited[(y - 1) * w + cx] && matches(((y - 1) * w + cx) * 4);
        if (!spanUp && upMatch) {
          stack.push(cx, y - 1);
          spanUp = true;
        } else if (spanUp && !upMatch) {
          spanUp = false;
        }
      }
      if (y < h - 1) {
        const downMatch = !visited[(y + 1) * w + cx] && matches(((y + 1) * w + cx) * 4);
        if (!spanDown && downMatch) {
          stack.push(cx, y + 1);
          spanDown = true;
        } else if (spanDown && !downMatch) {
          spanDown = false;
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  return true;
}

export const IllustrationStudio: React.FC<IllustrationStudioProps> = ({
  projects,
  characters,
  launchTarget,
  onClearLaunchTarget,
  onInsertToChapter,
  onSetCharacterAvatar,
  onSetProjectCover,
  onReturnToEditor,
}) => {
  const [gallery, setGallery] = useState<IllustrationDoc[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(true);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [docTitle, setDocTitle] = useState('Ilustración sin título');
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 1200 });
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [palette, setPalette] = useState<string[]>(DEFAULT_STUDIO_PALETTE);
  const [customW, setCustomW] = useState(800);
  const [customH, setCustomH] = useState(1200);

  // Capas (index 0 = fondo/abajo, último = arriba)
  const [layers, setLayers] = useState<LayerMeta[]>([]);
  const [activeLayerId, setActiveLayerId] = useState<string>('');
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [showLayersPanel, setShowLayersPanel] = useState(true);

  // Herramientas
  const [tool, setTool] = useState<ToolId>('brush');
  const [brushPreset, setBrushPreset] = useState<BrushPresetId>('ink');
  const [brushColor, setBrushColor] = useState('#121318');
  const [brushSize, setBrushSize] = useState(8);
  const [brushOpacity, setBrushOpacity] = useState(100);
  const [shapeFill, setShapeFill] = useState(false);
  const [symmetryX, setSymmetryX] = useState(false);

  // Viewport zoom & pan
  const [zoom, setZoom] = useState(0.55);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [spacePressed, setSpacePressed] = useState(false);

  // Historial & guardado
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);
  const [saveMessage, setSaveMessage] = useState<string>('');
  const [dirtyTick, setDirtyTick] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modal de vinculación
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkTab, setLinkTab] = useState<'chapter' | 'character' | 'cover'>('chapter');
  const [selProjIdx, setSelProjIdx] = useState(launchTarget?.projectIdx ?? 0);
  const [selChapIdx, setSelChapIdx] = useState(launchTarget?.chapterIdx ?? 0);
  const [selCharIdx, setSelCharIdx] = useState(0);
  const [toast, setToast] = useState('');

  // Refs de canvas
  const stageWrapRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const layerCanvasesRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const importInputRef = useRef<HTMLInputElement>(null);

  const undoStackRef = useRef<HistoryEntry[]>([]);
  const redoStackRef = useRef<HistoryEntry[]>([]);
  const createdAtRef = useRef<string>(new Date().toISOString());
  const linkedToRef = useRef<string | undefined>(undefined);

  // Estado de trazo activo
  const drawingRef = useRef<{
    active: boolean;
    mode: 'draw' | 'shape' | 'pan';
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    midX: number;
    midY: number;
    panStartX: number;
    panStartY: number;
    panOriginX: number;
    panOriginY: number;
    beforeData?: ImageData;
    layerId?: string;
  }>({
    active: false,
    mode: 'draw',
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    midX: 0,
    midY: 0,
    panStartX: 0,
    panStartY: 0,
    panOriginX: 0,
    panOriginY: 0,
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2800);
  }, []);

  const refreshGallery = useCallback(async () => {
    setLoadingGallery(true);
    const items = await listArtworks();
    setGallery(items);
    setLoadingGallery(false);
    return items;
  }, []);

  useEffect(() => {
    void refreshGallery();
  }, [refreshGallery]);

  useEffect(() => {
    if (launchTarget) {
      setSelProjIdx(launchTarget.projectIdx);
      setSelChapIdx(launchTarget.chapterIdx);
    }
  }, [launchTarget]);

  const computeFitZoom = useCallback((w: number, h: number) => {
    const wrap = stageWrapRef.current;
    if (!wrap) return Math.min(0.65, 560 / Math.max(w, h));
    const rect = wrap.getBoundingClientRect();
    const padX = 48;
    const padY = 48;
    const zw = (Math.max(240, rect.width) - padX) / w;
    const zh = (Math.max(240, rect.height) - padY) / h;
    return Math.max(0.2, Math.min(1.5, Number(Math.min(zw, zh).toFixed(2))));
  }, []);

  const renderComposite = useCallback(
    (layersSnapshot?: LayerMeta[], customBg?: string) => {
      const display = displayCanvasRef.current;
      if (!display) return;
      const ctx = display.getContext('2d');
      if (!ctx) return;

      const list = layersSnapshot ?? layers;
      const bg = customBg ?? bgColor;

      ctx.clearRect(0, 0, display.width, display.height);
      if (bg && bg !== 'transparent') {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, display.width, display.height);
      }

      for (const meta of list) {
        if (!meta.visible) continue;
        const off = layerCanvasesRef.current.get(meta.id);
        if (!off) continue;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, meta.opacity / 100));
        ctx.globalCompositeOperation = meta.blendMode || 'source-over';
        ctx.drawImage(off, 0, 0);
        ctx.restore();
      }
    },
    [layers, bgColor]
  );

  const renderOverlayGuides = useCallback(
    (previewFn?: (ctx: CanvasRenderingContext2D) => void) => {
      const overlay = previewCanvasRef.current;
      if (!overlay) return;
      const ctx = overlay.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, overlay.width, overlay.height);

      if (symmetryX) {
        ctx.save();
        ctx.strokeStyle = '#D8C56A';
        ctx.lineWidth = Math.max(1.5, 2 / Math.max(0.25, zoom));
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(overlay.width / 2, 0);
        ctx.lineTo(overlay.width / 2, overlay.height);
        ctx.stroke();
        ctx.restore();
      }

      if (previewFn) {
        previewFn(ctx);
      }
    },
    [symmetryX, zoom]
  );

  useEffect(() => {
    if (!activeDocId) return;
    renderComposite();
  }, [activeDocId, layers, bgColor, canvasSize, renderComposite]);

  useEffect(() => {
    if (!activeDocId) return;
    renderOverlayGuides();
  }, [activeDocId, symmetryX, zoom, canvasSize, renderOverlayGuides]);

  const updateLayerThumb = useCallback((layerId: string) => {
    const off = layerCanvasesRef.current.get(layerId);
    if (!off) return;
    const tCanvas = document.createElement('canvas');
    const maxS = 56;
    const scale = Math.min(1, maxS / Math.max(off.width, off.height));
    tCanvas.width = Math.max(16, Math.round(off.width * scale));
    tCanvas.height = Math.max(16, Math.round(off.height * scale));
    const tCtx = tCanvas.getContext('2d');
    if (!tCtx) return;
    tCtx.drawImage(off, 0, 0, tCanvas.width, tCanvas.height);
    const thumb = tCanvas.toDataURL('image/png');
    setLayers((prev) =>
      prev.map((l) => (l.id === layerId ? { ...l, thumb } : l))
    );
  }, []);

  const createBlankCanvas = useCallback(
    (width: number, height: number, title = 'Nueva ilustración', linked?: string) => {
      const w = Math.max(200, Math.min(2400, Math.round(width)));
      const h = Math.max(200, Math.min(2400, Math.round(height)));
      const map = new Map<string, HTMLCanvasElement>();
      const baseId = makeId('layer');
      const inkId = makeId('layer');

      const c1 = document.createElement('canvas');
      c1.width = w;
      c1.height = h;
      map.set(baseId, c1);

      const c2 = document.createElement('canvas');
      c2.width = w;
      c2.height = h;
      map.set(inkId, c2);

      layerCanvasesRef.current = map;
      undoStackRef.current = [];
      redoStackRef.current = [];
      setUndoCount(0);
      setRedoCount(0);

      const initialLayers: LayerMeta[] = [
        {
          id: baseId,
          name: 'Boceto / Color',
          visible: true,
          opacity: 100,
          blendMode: 'source-over',
          locked: false,
        },
        {
          id: inkId,
          name: 'Tinta / Línea',
          visible: true,
          opacity: 100,
          blendMode: 'source-over',
          locked: false,
        },
      ];

      const newId = makeId('art');
      createdAtRef.current = new Date().toISOString();
      linkedToRef.current = linked;
      setCanvasSize({ width: w, height: h });
      setBgColor('#ffffff');
      setDocTitle(title);
      setPalette(DEFAULT_STUDIO_PALETTE);
      setLayers(initialLayers);
      setActiveLayerId(inkId);
      setActiveDocId(newId);
      setPan({ x: 0, y: 0 });
      setSaveMessage('Sin guardar aún');
      setTimeout(() => {
        setZoom(computeFitZoom(w, h));
        renderComposite(initialLayers, '#ffffff');
      }, 30);
    },
    [computeFitZoom, renderComposite]
  );

  const openExistingDoc = useCallback(
    async (doc: IllustrationDoc) => {
      const map = new Map<string, HTMLCanvasElement>();
      const metas: LayerMeta[] = [];

      for (const stored of doc.layers) {
        const off = document.createElement('canvas');
        off.width = doc.width;
        off.height = doc.height;
        const oCtx = off.getContext('2d');
        if (oCtx && stored.dataUrl) {
          try {
            const img = await loadImageElement(stored.dataUrl);
            oCtx.drawImage(img, 0, 0, doc.width, doc.height);
          } catch {
            // ignorar capa dañada
          }
        }
        map.set(stored.id, off);

        // Miniatura
        const tCanvas = document.createElement('canvas');
        const scale = Math.min(1, 56 / Math.max(doc.width, doc.height));
        tCanvas.width = Math.max(16, Math.round(doc.width * scale));
        tCanvas.height = Math.max(16, Math.round(doc.height * scale));
        tCanvas.getContext('2d')?.drawImage(off, 0, 0, tCanvas.width, tCanvas.height);

        metas.push({
          id: stored.id,
          name: stored.name,
          visible: stored.visible,
          opacity: stored.opacity,
          blendMode: stored.blendMode || 'source-over',
          locked: Boolean(stored.locked),
          thumb: tCanvas.toDataURL('image/png'),
        });
      }

      if (metas.length === 0) {
        const fallbackId = makeId('layer');
        const off = document.createElement('canvas');
        off.width = doc.width;
        off.height = doc.height;
        map.set(fallbackId, off);
        metas.push({
          id: fallbackId,
          name: 'Capa 1',
          visible: true,
          opacity: 100,
          blendMode: 'source-over',
          locked: false,
        });
      }

      layerCanvasesRef.current = map;
      undoStackRef.current = [];
      redoStackRef.current = [];
      setUndoCount(0);
      setRedoCount(0);

      createdAtRef.current = doc.createdAt || new Date().toISOString();
      linkedToRef.current = doc.linkedTo;
      setCanvasSize({ width: doc.width, height: doc.height });
      setBgColor(doc.backgroundColor || '#ffffff');
      setDocTitle(doc.title || 'Ilustración');
      setPalette(
        Array.isArray(doc.palette) && doc.palette.length > 0
          ? doc.palette
          : DEFAULT_STUDIO_PALETTE
      );
      setLayers(metas);
      setActiveLayerId(metas[metas.length - 1].id);
      setActiveDocId(doc.id);
      setPan({ x: 0, y: 0 });
      setSaveMessage('Guardado en este dispositivo');

      setTimeout(() => {
        setZoom(computeFitZoom(doc.width, doc.height));
        renderComposite(metas, doc.backgroundColor || '#ffffff');
      }, 35);
    },
    [computeFitZoom, renderComposite]
  );

  // Si se abre desde el Editor ("Dibujar viñeta" o editar viñeta existente)
  const handledLaunchRef = useRef<StudioLaunchTarget | null>(null);
  useEffect(() => {
    if (!launchTarget || handledLaunchRef.current === launchTarget) return;
    handledLaunchRef.current = launchTarget;
    void (async () => {
      if (launchTarget.openArtId) {
        const items = await listArtworks();
        const found = items.find((a) => a.id === launchTarget.openArtId);
        if (found) {
          await openExistingDoc(found);
          return;
        }
      }
      const p = projects[launchTarget.projectIdx];
      const c = p?.c[launchTarget.chapterIdx];
      const title = c
        ? `Viñeta · ${c.t || 'Capítulo'}`
        : 'Nueva viñeta Manhwa';
      createBlankCanvas(800, 1200, title, launchTarget.label);
    })();
  }, [launchTarget, projects, openExistingDoc, createBlankCanvas]);

  const persistCurrentDoc = useCallback(
    async (silent = false): Promise<IllustrationDoc | null> => {
      if (!activeDocId) return null;
      const storedLayers: StoredLayer[] = layers.map((meta) => {
        const off = layerCanvasesRef.current.get(meta.id);
        return {
          id: meta.id,
          name: meta.name,
          visible: meta.visible,
          opacity: meta.opacity,
          blendMode: meta.blendMode,
          locked: meta.locked,
          dataUrl: off ? off.toDataURL('image/png') : '',
        };
      });

      const flat = document.createElement('canvas');
      flat.width = canvasSize.width;
      flat.height = canvasSize.height;
      const fCtx = flat.getContext('2d');
      if (fCtx) {
        fCtx.fillStyle = bgColor === 'transparent' ? '#ffffff' : bgColor;
        fCtx.fillRect(0, 0, flat.width, flat.height);
        for (const meta of layers) {
          if (!meta.visible) continue;
          const off = layerCanvasesRef.current.get(meta.id);
          if (!off) continue;
          fCtx.save();
          fCtx.globalAlpha = meta.opacity / 100;
          fCtx.globalCompositeOperation = meta.blendMode || 'source-over';
          fCtx.drawImage(off, 0, 0);
          fCtx.restore();
        }
      }

      const thumb = compressCanvasForCloud(flat, {
        maxDim: 360,
        maxChars: 50000,
        fillBg: bgColor === 'transparent' ? '#ffffff' : bgColor,
      });

      const now = new Date().toISOString();
      const doc: IllustrationDoc = {
        id: activeDocId,
        title: docTitle.trim() || 'Ilustración sin título',
        width: canvasSize.width,
        height: canvasSize.height,
        backgroundColor: bgColor,
        layers: storedLayers,
        thumbnail: thumb,
        palette,
        linkedTo: linkedToRef.current,
        createdAt: createdAtRef.current,
        updatedAt: now,
      };

      try {
        await saveArtwork(doc);
        setSaveMessage('Guardado (IndexedDB)');
        setGallery((prev) => {
          const rest = prev.filter((item) => item.id !== doc.id);
          return [doc, ...rest];
        });
        if (!silent) showToast('Ilustración guardada en IndexedDB.');
        return doc;
      } catch {
        setSaveMessage('Error al guardar');
        return null;
      }
    },
    [activeDocId, layers, canvasSize, bgColor, docTitle, palette, showToast]
  );

  // Autoguardado con debounce (2 s)
  useEffect(() => {
    if (!activeDocId || dirtyTick === 0) return;
    setSaveMessage('Cambios pendientes…');
    const timer = window.setTimeout(() => {
      void persistCurrentDoc(true);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [activeDocId, dirtyTick, docTitle, bgColor, palette, persistCurrentDoc]);

  const pushHistory = (entry: HistoryEntry) => {
    undoStackRef.current = [...undoStackRef.current.slice(-24), entry];
    redoStackRef.current = [];
    setUndoCount(undoStackRef.current.length);
    setRedoCount(0);
    setDirtyTick((t) => t + 1);
  };

  const handleUndo = useCallback(() => {
    const entry = undoStackRef.current.pop();
    if (!entry) return;
    const off = layerCanvasesRef.current.get(entry.layerId);
    if (off) {
      off.getContext('2d')?.putImageData(entry.before, 0, 0);
      renderComposite();
      updateLayerThumb(entry.layerId);
    }
    redoStackRef.current.push(entry);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    setDirtyTick((t) => t + 1);
  }, [renderComposite, updateLayerThumb]);

  const handleRedo = useCallback(() => {
    const entry = redoStackRef.current.pop();
    if (!entry) return;
    const off = layerCanvasesRef.current.get(entry.layerId);
    if (off) {
      off.getContext('2d')?.putImageData(entry.after, 0, 0);
      renderComposite();
      updateLayerThumb(entry.layerId);
    }
    undoStackRef.current.push(entry);
    setUndoCount(undoStackRef.current.length);
    setRedoCount(redoStackRef.current.length);
    setDirtyTick((t) => t + 1);
  }, [renderComposite, updateLayerThumb]);

  // Atajos de teclado
  useEffect(() => {
    if (!activeDocId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void persistCurrentDoc(false);
      } else if (e.key.toLowerCase() === 'b') {
        setTool('brush');
      } else if (e.key.toLowerCase() === 'e') {
        setTool('eraser');
      } else if (e.key.toLowerCase() === 'g') {
        setTool('fill');
      } else if (e.key.toLowerCase() === 'i') {
        setTool('eyedropper');
      } else if (e.key.toLowerCase() === 'h') {
        setTool('pan');
      } else if (e.key === '[') {
        setBrushSize((s) => Math.max(1, s - 2));
      } else if (e.key === ']') {
        setBrushSize((s) => Math.min(120, s + 2));
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeDocId, handleUndo, handleRedo, persistCurrentDoc]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = previewCanvasRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvasSize.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvasSize.height;
    return { x, y };
  };

  const configureStrokeCtx = (
    ctx: CanvasRenderingContext2D,
    isEraser: boolean,
    pressure: number
  ) => {
    const preset =
      BRUSH_PRESETS.find((p) => p.id === brushPreset) || BRUSH_PRESETS[0];
    const pFactor =
      preset.pressure && pressure > 0 && pressure !== 0.5
        ? Math.max(0.3, Math.min(1.45, pressure * 1.35))
        : 1;
    ctx.lineCap = isEraser ? 'round' : preset.cap;
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1, brushSize * pFactor);
    if (isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = brushOpacity / 100;
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.shadowBlur = 0;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.max(
        0.04,
        (brushOpacity / 100) * preset.flow
      );
      ctx.strokeStyle = brushColor;
      ctx.fillStyle = brushColor;
      ctx.shadowColor = brushColor;
      ctx.shadowBlur = preset.blur > 0 ? preset.blur * (brushSize / 12) : 0;
    }
  };

  const drawShapeOnCtx = (
    ctx: CanvasRenderingContext2D,
    kind: 'line' | 'rect' | 'ellipse',
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ) => {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = brushOpacity / 100;
    ctx.strokeStyle = brushColor;
    ctx.fillStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (kind === 'line') {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    } else if (kind === 'rect') {
      const rx = Math.min(x0, x1);
      const ry = Math.min(y0, y1);
      const rw = Math.abs(x1 - x0);
      const rh = Math.abs(y1 - y0);
      if (shapeFill) ctx.fillRect(rx, ry, rw, rh);
      else ctx.strokeRect(rx, ry, rw, rh);
    } else if (kind === 'ellipse') {
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const rx = Math.abs(x1 - x0) / 2;
      const ry = Math.abs(y1 - y0) / 2;
      ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
      if (shapeFill) ctx.fill();
      else ctx.stroke();
    }
    ctx.restore();
  };

  const activeLayerMeta = layers.find((l) => l.id === activeLayerId);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'pan' || spacePressed || e.button === 1) {
      drawingRef.current = {
        active: true,
        mode: 'pan',
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        midX: 0,
        midY: 0,
        panStartX: e.clientX,
        panStartY: e.clientY,
        panOriginX: pan.x,
        panOriginY: pan.y,
      };
      return;
    }

    const pt = getCanvasPoint(e);

    if (tool === 'eyedropper') {
      const display = displayCanvasRef.current;
      const dCtx = display?.getContext('2d');
      if (dCtx) {
        const px = Math.max(0, Math.min(canvasSize.width - 1, Math.floor(pt.x)));
        const py = Math.max(0, Math.min(canvasSize.height - 1, Math.floor(pt.y)));
        const p = dCtx.getImageData(px, py, 1, 1).data;
        if (p[3] > 0) {
          const picked = rgbaToHex(p[0], p[1], p[2]);
          setBrushColor(picked);
          setTool('brush');
          showToast(`Color copiado: ${picked.toUpperCase()}`);
        }
      }
      return;
    }

    if (!activeLayerMeta) return;
    if (activeLayerMeta.locked) {
      showToast('La capa activa está bloqueada.');
      return;
    }
    if (!activeLayerMeta.visible) {
      showToast('La capa activa está oculta.');
      return;
    }

    const off = layerCanvasesRef.current.get(activeLayerMeta.id);
    const oCtx = off?.getContext('2d');
    if (!off || !oCtx) return;

    const beforeData = oCtx.getImageData(0, 0, off.width, off.height);

    if (tool === 'fill') {
      const changed = floodFillCanvas(
        oCtx,
        pt.x,
        pt.y,
        brushColor,
        brushOpacity / 100
      );
      if (changed) {
        const afterData = oCtx.getImageData(0, 0, off.width, off.height);
        pushHistory({ layerId: activeLayerMeta.id, before: beforeData, after: afterData });
        renderComposite();
        updateLayerThumb(activeLayerMeta.id);
      }
      return;
    }

    if (tool === 'line' || tool === 'rect' || tool === 'ellipse') {
      drawingRef.current = {
        active: true,
        mode: 'shape',
        startX: pt.x,
        startY: pt.y,
        lastX: pt.x,
        lastY: pt.y,
        midX: pt.x,
        midY: pt.y,
        panStartX: 0,
        panStartY: 0,
        panOriginX: 0,
        panOriginY: 0,
        beforeData,
        layerId: activeLayerMeta.id,
      };
      return;
    }

    // Pincel / Borrador: punto inicial
    oCtx.save();
    configureStrokeCtx(oCtx, tool === 'eraser', e.pressure);
    const drawDot = (x: number, y: number) => {
      oCtx.beginPath();
      oCtx.moveTo(x, y);
      oCtx.lineTo(x + 0.01, y + 0.01);
      oCtx.stroke();
    };
    drawDot(pt.x, pt.y);
    if (symmetryX) drawDot(canvasSize.width - pt.x, pt.y);
    oCtx.restore();
    renderComposite();

    drawingRef.current = {
      active: true,
      mode: 'draw',
      startX: pt.x,
      startY: pt.y,
      lastX: pt.x,
      lastY: pt.y,
      midX: pt.x,
      midY: pt.y,
      panStartX: 0,
      panStartY: 0,
      panOriginX: 0,
      panOriginY: 0,
      beforeData,
      layerId: activeLayerMeta.id,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = drawingRef.current;
    if (!st.active) return;

    if (st.mode === 'pan') {
      setPan({
        x: st.panOriginX + (e.clientX - st.panStartX),
        y: st.panOriginY + (e.clientY - st.panStartY),
      });
      return;
    }

    const pt = getCanvasPoint(e);

    if (st.mode === 'shape' && (tool === 'line' || tool === 'rect' || tool === 'ellipse')) {
      st.lastX = pt.x;
      st.lastY = pt.y;
      renderOverlayGuides((oCtx) => {
        drawShapeOnCtx(oCtx, tool, st.startX, st.startY, pt.x, pt.y);
        if (symmetryX) {
          drawShapeOnCtx(
            oCtx,
            tool,
            canvasSize.width - st.startX,
            st.startY,
            canvasSize.width - pt.x,
            pt.y
          );
        }
      });
      return;
    }

    if (st.mode === 'draw' && st.layerId) {
      const off = layerCanvasesRef.current.get(st.layerId);
      const oCtx = off?.getContext('2d');
      if (!oCtx) return;

      const newMidX = (st.lastX + pt.x) / 2;
      const newMidY = (st.lastY + pt.y) / 2;

      oCtx.save();
      configureStrokeCtx(oCtx, tool === 'eraser', e.pressure);
      oCtx.beginPath();
      oCtx.moveTo(st.midX, st.midY);
      oCtx.quadraticCurveTo(st.lastX, st.lastY, newMidX, newMidY);
      oCtx.stroke();

      if (symmetryX) {
        const w = canvasSize.width;
        oCtx.beginPath();
        oCtx.moveTo(w - st.midX, st.midY);
        oCtx.quadraticCurveTo(w - st.lastX, st.lastY, w - newMidX, newMidY);
        oCtx.stroke();
      }
      oCtx.restore();

      st.midX = newMidX;
      st.midY = newMidY;
      st.lastX = pt.x;
      st.lastY = pt.y;
      renderComposite();
    }
  };

  const finishPointer = () => {
    const st = drawingRef.current;
    if (!st.active) return;
    st.active = false;

    if (st.mode === 'pan') return;

    if (st.layerId && st.beforeData) {
      const off = layerCanvasesRef.current.get(st.layerId);
      const oCtx = off?.getContext('2d');
      if (off && oCtx) {
        if (st.mode === 'shape' && (tool === 'line' || tool === 'rect' || tool === 'ellipse')) {
          drawShapeOnCtx(oCtx, tool, st.startX, st.startY, st.lastX, st.lastY);
          if (symmetryX) {
            drawShapeOnCtx(
              oCtx,
              tool,
              canvasSize.width - st.startX,
              st.startY,
              canvasSize.width - st.lastX,
              st.lastY
            );
          }
          renderOverlayGuides();
          renderComposite();
        }
        const afterData = oCtx.getImageData(0, 0, off.width, off.height);
        pushHistory({ layerId: st.layerId, before: st.beforeData, after: afterData });
        updateLayerThumb(st.layerId);
      }
    }
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setZoom((z) => Math.max(0.2, Math.min(4, Number((z * factor).toFixed(2)))));
  };

  // Operaciones de capas
  const handleAddLayer = () => {
    const id = makeId('layer');
    const off = document.createElement('canvas');
    off.width = canvasSize.width;
    off.height = canvasSize.height;
    layerCanvasesRef.current.set(id, off);
    const next: LayerMeta = {
      id,
      name: `Capa ${layers.length + 1}`,
      visible: true,
      opacity: 100,
      blendMode: 'source-over',
      locked: false,
    };
    const idx = layers.findIndex((l) => l.id === activeLayerId);
    const updated = [...layers];
    updated.splice(idx >= 0 ? idx + 1 : updated.length, 0, next);
    setLayers(updated);
    setActiveLayerId(id);
    setDirtyTick((t) => t + 1);
  };

  const handleDuplicateLayer = (id: string) => {
    const srcMeta = layers.find((l) => l.id === id);
    const srcCanvas = layerCanvasesRef.current.get(id);
    if (!srcMeta || !srcCanvas) return;
    const newId = makeId('layer');
    const copy = document.createElement('canvas');
    copy.width = canvasSize.width;
    copy.height = canvasSize.height;
    copy.getContext('2d')?.drawImage(srcCanvas, 0, 0);
    layerCanvasesRef.current.set(newId, copy);
    const idx = layers.findIndex((l) => l.id === id);
    const updated = [...layers];
    updated.splice(idx + 1, 0, {
      ...srcMeta,
      id: newId,
      name: `${srcMeta.name} (copia)`,
      locked: false,
    });
    setLayers(updated);
    setActiveLayerId(newId);
    setDirtyTick((t) => t + 1);
  };

  const handleDeleteLayer = (id: string) => {
    if (layers.length <= 1) {
      showToast('Debe quedar al menos una capa.');
      return;
    }
    const idx = layers.findIndex((l) => l.id === id);
    const updated = layers.filter((l) => l.id !== id);
    layerCanvasesRef.current.delete(id);
    setLayers(updated);
    if (activeLayerId === id) {
      setActiveLayerId(updated[Math.max(0, idx - 1)].id);
    }
    setDirtyTick((t) => t + 1);
  };

  const handleClearLayer = (id: string) => {
    const meta = layers.find((l) => l.id === id);
    if (meta?.locked) {
      showToast('Desbloquea la capa antes de limpiarla.');
      return;
    }
    const off = layerCanvasesRef.current.get(id);
    const oCtx = off?.getContext('2d');
    if (!off || !oCtx) return;
    const before = oCtx.getImageData(0, 0, off.width, off.height);
    oCtx.clearRect(0, 0, off.width, off.height);
    const after = oCtx.getImageData(0, 0, off.width, off.height);
    pushHistory({ layerId: id, before, after });
    renderComposite();
    updateLayerThumb(id);
  };

  const handleMoveLayer = (id: string, dir: 1 | -1) => {
    const idx = layers.findIndex((l) => l.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= layers.length) return;
    const updated = [...layers];
    const [item] = updated.splice(idx, 1);
    updated.splice(target, 0, item);
    setLayers(updated);
    setDirtyTick((t) => t + 1);
  };

  const handleMergeDown = (id: string) => {
    const idx = layers.findIndex((l) => l.id === id);
    if (idx <= 0) {
      showToast('No hay una capa debajo para fusionar.');
      return;
    }
    const upper = layers[idx];
    const lower = layers[idx - 1];
    if (lower.locked) {
      showToast('La capa inferior está bloqueada.');
      return;
    }
    const upperCanvas = layerCanvasesRef.current.get(upper.id);
    const lowerCanvas = layerCanvasesRef.current.get(lower.id);
    const lCtx = lowerCanvas?.getContext('2d');
    if (!upperCanvas || !lowerCanvas || !lCtx) return;

    const before = lCtx.getImageData(0, 0, lowerCanvas.width, lowerCanvas.height);
    if (upper.visible) {
      lCtx.save();
      lCtx.globalAlpha = upper.opacity / 100;
      lCtx.globalCompositeOperation = upper.blendMode || 'source-over';
      lCtx.drawImage(upperCanvas, 0, 0);
      lCtx.restore();
    }
    const after = lCtx.getImageData(0, 0, lowerCanvas.width, lowerCanvas.height);
    pushHistory({ layerId: lower.id, before, after });

    layerCanvasesRef.current.delete(upper.id);
    const updated = layers.filter((l) => l.id !== upper.id);
    setLayers(updated);
    setActiveLayerId(lower.id);
    renderComposite(updated);
    updateLayerThumb(lower.id);
  };

  const handleImportImageToLayer = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const img = await loadImageElement(String(reader.result));
        const id = makeId('layer');
        const off = document.createElement('canvas');
        off.width = canvasSize.width;
        off.height = canvasSize.height;
        const oCtx = off.getContext('2d');
        if (oCtx) {
          const scale = Math.min(
            canvasSize.width / img.width,
            canvasSize.height / img.height
          );
          const dw = img.width * scale;
          const dh = img.height * scale;
          oCtx.drawImage(
            img,
            (canvasSize.width - dw) / 2,
            (canvasSize.height - dh) / 2,
            dw,
            dh
          );
        }
        layerCanvasesRef.current.set(id, off);
        const next: LayerMeta = {
          id,
          name: file.name.replace(/\.[^.]+$/, '').slice(0, 24) || 'Imagen',
          visible: true,
          opacity: 100,
          blendMode: 'source-over',
          locked: false,
        };
        const updated = [...layers, next];
        setLayers(updated);
        setActiveLayerId(id);
        renderComposite(updated);
        updateLayerThumb(id);
        setDirtyTick((t) => t + 1);
      } catch {
        showToast('No se pudo importar la imagen.');
      }
    };
    reader.readAsDataURL(file);
  };

  const buildFlattenedCanvas = (): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    out.width = canvasSize.width;
    out.height = canvasSize.height;
    const ctx = out.getContext('2d');
    if (!ctx) return out;
    if (bgColor && bgColor !== 'transparent') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, out.width, out.height);
    }
    for (const meta of layers) {
      if (!meta.visible) continue;
      const off = layerCanvasesRef.current.get(meta.id);
      if (!off) continue;
      ctx.save();
      ctx.globalAlpha = meta.opacity / 100;
      ctx.globalCompositeOperation = meta.blendMode || 'source-over';
      ctx.drawImage(off, 0, 0);
      ctx.restore();
    }
    return out;
  };

  const handleExportPng = () => {
    const flat = buildFlattenedCanvas();
    const url = flat.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    const slug = (docTitle || 'ilustracion')
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñ]+/gi, '-')
      .replace(/^-|-$/g, '');
    a.download = `${slug || 'ilustracion'}.png`;
    a.click();
    showToast('PNG exportado en resolución completa.');
  };

  const handleQuickInsertLaunchTarget = async () => {
    if (!launchTarget || !activeDocId) return;
    await persistCurrentDoc(true);
    const flat = buildFlattenedCanvas();
    const compressed = compressCanvasForCloud(flat, {
      maxDim: 1100,
      maxChars: 140000,
      fillBg: bgColor === 'transparent' ? '#ffffff' : bgColor,
    });
    const proj = projects[launchTarget.projectIdx];
    const chap = proj?.c[launchTarget.chapterIdx];
    linkedToRef.current = proj && chap ? `${proj.t} · ${chap.t}` : undefined;
    await persistCurrentDoc(true);
    onInsertToChapter(
      launchTarget.projectIdx,
      launchTarget.chapterIdx,
      compressed,
      activeDocId
    );
    showToast('Viñeta insertada en el capítulo.');
    onClearLaunchTarget?.();
    onReturnToEditor?.();
  };

  const handleConfirmLink = async () => {
    if (!activeDocId) return;
    const flat = buildFlattenedCanvas();
    if (linkTab === 'chapter') {
      const proj = projects[selProjIdx];
      const chap = proj?.c[selChapIdx];
      if (!proj || !chap) return;
      const compressed = compressCanvasForCloud(flat, {
        maxDim: 1100,
        maxChars: 140000,
        fillBg: bgColor === 'transparent' ? '#ffffff' : bgColor,
      });
      linkedToRef.current = `${proj.t} · ${chap.t}`;
      await persistCurrentDoc(true);
      onInsertToChapter(selProjIdx, selChapIdx, compressed, activeDocId);
      setLinkModalOpen(false);
      showToast(`Insertada en «${proj.t} · ${chap.t}».`);
    } else if (linkTab === 'character') {
      const ch = characters[selCharIdx];
      if (!ch) return;
      const compressed = compressCanvasForCloud(flat, {
        maxDim: 420,
        maxChars: 120000,
        squareCrop: true,
        fillBg: bgColor === 'transparent' ? '#ffffff' : bgColor,
      });
      const cName = ch.v?.Nombre || `Personaje ${selCharIdx + 1}`;
      linkedToRef.current = `Avatar · ${cName}`;
      await persistCurrentDoc(true);
      onSetCharacterAvatar(selCharIdx, compressed);
      setLinkModalOpen(false);
      showToast(`Avatar asignado a ${cName}.`);
    } else if (linkTab === 'cover') {
      const proj = projects[selProjIdx];
      if (!proj) return;
      const compressed = compressCanvasForCloud(flat, {
        maxDim: 600,
        maxChars: 165000,
        fillBg: bgColor === 'transparent' ? '#ffffff' : bgColor,
      });
      linkedToRef.current = `Portada · ${proj.t}`;
      await persistCurrentDoc(true);
      onSetProjectCover(selProjIdx, compressed);
      setLinkModalOpen(false);
      showToast(`Portada actualizada en «${proj.t}».`);
    }
  };

  const handleDuplicateDocInGallery = async (doc: IllustrationDoc) => {
    const now = new Date().toISOString();
    const copy: IllustrationDoc = {
      ...doc,
      id: makeId('art'),
      title: `${doc.title} (copia)`,
      createdAt: now,
      updatedAt: now,
    };
    await saveArtwork(copy);
    await refreshGallery();
    showToast('Lienzo duplicado.');
  };

  const handleDeleteDocInGallery = async (id: string) => {
    await deleteArtwork(id);
    setConfirmDeleteId(null);
    await refreshGallery();
    showToast('Lienzo eliminado.');
  };

  const handleBackToGallery = async () => {
    if (activeDocId) {
      await persistCurrentDoc(true);
    }
    setActiveDocId(null);
    onClearLaunchTarget?.();
    await refreshGallery();
  };

  /* ==================== VISTA GALERÍA ==================== */
  if (!activeDocId) {
    return (
      <div className="flex flex-col gap-6">
        {toast && (
          <div className="fixed bottom-24 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-light-on-surface dark:bg-dark-on-surface text-light-background dark:text-dark-background text-xs font-medium shadow-lg">
            {toast}
          </div>
        )}

        {/* Crear nuevo lienzo */}
        <section className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-2xl font-medium">
                Crear nuevo lienzo
              </h2>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                Capas ilimitadas, pinceles, bote de relleno, simetría, guardado
                local en IndexedDB y exportación PNG.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {CANVAS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  createBlankCanvas(preset.width, preset.height, preset.label)
                }
                className="group text-left rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:border-accent-gold p-3.5 flex flex-col gap-2 transition-colors"
              >
                <div className="h-16 flex items-center justify-center">
                  <div
                    className="border-2 border-light-outline dark:border-dark-outline group-hover:border-accent-gold rounded bg-light-background dark:bg-dark-background transition-colors"
                    style={{
                      width: `${Math.round(
                        (preset.width / Math.max(preset.width, preset.height)) * 46
                      )}px`,
                      height: `${Math.round(
                        (preset.height / Math.max(preset.width, preset.height)) * 46
                      )}px`,
                    }}
                  />
                </div>
                <div>
                  <span className="block text-sm font-medium leading-tight">
                    {preset.label}
                  </span>
                  <span className="block text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                    {preset.subtitle}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Tamaño personalizado */}
          <div className="pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ancho (px)
              </span>
              <input
                type="number"
                min={200}
                max={2400}
                value={customW}
                onChange={(e) => setCustomW(Number(e.target.value) || 800)}
                className="w-24 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2.5 py-1.5 text-xs font-mono tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Alto (px)
              </span>
              <input
                type="number"
                min={200}
                max={2400}
                value={customH}
                onChange={(e) => setCustomH(Number(e.target.value) || 1200)}
                className="w-24 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2.5 py-1.5 text-xs font-mono tabular-nums"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                createBlankCanvas(customW, customH, 'Lienzo personalizado')
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium hover:brightness-95"
            >
              <Plus className="w-3.5 h-3.5" />
              Abrir lienzo personalizado
            </button>
          </div>
        </section>

        {/* Galería guardada en IndexedDB */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-2xl font-medium">
              Tus ilustraciones guardadas
            </h2>
            <span className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {gallery.length} {gallery.length === 1 ? 'lienzo' : 'lienzos'} · IndexedDB
            </span>
          </div>

          {loadingGallery ? (
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-8">
              Cargando galería local…
            </p>
          ) : gallery.length === 0 ? (
            <div className="rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-8 text-center">
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Aún no tienes ilustraciones. Elige un formato arriba para abrir
                el estudio multicapa.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {gallery.map((doc) => (
                <article
                  key={doc.id}
                  className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => void openExistingDoc(doc)}
                    className="h-44 w-full bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center overflow-hidden p-2 hover:opacity-95 transition-opacity"
                  >
                    {doc.thumbnail ? (
                      <img
                        src={doc.thumbnail}
                        alt={doc.title}
                        className="max-h-full max-w-full object-contain rounded shadow-sm"
                      />
                    ) : (
                      <Brush className="w-8 h-8 opacity-30" />
                    )}
                  </button>
                  <div className="p-3.5 flex flex-col gap-1.5 flex-1">
                    <h3 className="text-sm font-semibold truncate">
                      {doc.title}
                    </h3>
                    <p className="text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {doc.width}×{doc.height} px · {doc.layers.length}{' '}
                      {doc.layers.length === 1 ? 'capa' : 'capas'}
                    </p>
                    {doc.linkedTo && (
                      <p className="text-[11px] text-light-primary dark:text-accent-gold truncate">
                        Vinculada: {doc.linkedTo}
                      </p>
                    )}
                    <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                      <button
                        type="button"
                        onClick={() => void openExistingDoc(doc)}
                        className="px-3 py-1 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
                      >
                        Editar
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="Duplicar lienzo"
                          onClick={() => void handleDuplicateDocInGallery(doc)}
                          className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === doc.id ? (
                          <button
                            type="button"
                            onClick={() => void handleDeleteDocInGallery(doc.id)}
                            className="px-2 py-1 rounded-lg bg-red-600 text-white text-[11px] font-medium"
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button
                            type="button"
                            title="Eliminar lienzo"
                            onClick={() => setConfirmDeleteId(doc.id)}
                            className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-600 dark:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  /* ==================== VISTA ESTUDIO MULTICAPA ==================== */
  const toolButtons: Array<{ id: ToolId; label: string; icon: React.ReactNode }> = [
    { id: 'brush', label: 'Pincel (B)', icon: <Brush className="w-4 h-4" /> },
    { id: 'eraser', label: 'Borrador (E)', icon: <Eraser className="w-4 h-4" /> },
    { id: 'fill', label: 'Relleno (G)', icon: <PaintBucket className="w-4 h-4" /> },
    { id: 'eyedropper', label: 'Cuentagotas (I)', icon: <Pipette className="w-4 h-4" /> },
    { id: 'line', label: 'Línea', icon: <Minus className="w-4 h-4 -rotate-45" /> },
    { id: 'rect', label: 'Rectángulo / Viñeta', icon: <Square className="w-4 h-4" /> },
    { id: 'ellipse', label: 'Elipse / Globo', icon: <Circle className="w-4 h-4" /> },
    { id: 'pan', label: 'Mover lienzo (H / Espacio)', icon: <Hand className="w-4 h-4" /> },
  ];

  const checkerboardBg =
    bgColor === 'transparent'
      ? {
          backgroundImage:
            'linear-gradient(45deg, #d4d4d8 25%, transparent 25%), linear-gradient(-45deg, #d4d4d8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d8 75%), linear-gradient(-45deg, transparent 75%, #d4d4d8 75%)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
          backgroundColor: '#f4f4f5',
        }
      : undefined;

  return (
    <div className="flex flex-col gap-3">
      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-light-on-surface dark:bg-dark-on-surface text-light-background dark:text-dark-background text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Barra superior del estudio */}
      <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => void handleBackToGallery()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Galería
          </button>
          <input
            type="text"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            aria-label="Título de la ilustración"
            className="min-w-0 w-40 sm:w-56 bg-transparent border-b border-transparent focus:border-accent-gold outline-none text-sm font-semibold px-1 py-0.5 truncate"
          />
          <span className="hidden md:inline text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
            {canvasSize.width}×{canvasSize.height} · {saveMessage}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoCount === 0}
            title="Deshacer (Ctrl+Z)"
            className="p-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-35 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoCount === 0}
            title="Rehacer (Ctrl+Shift+Z)"
            className="p-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-35 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            title="Importar imagen como nueva capa"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Importar</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="image/*"
            onChange={handleImportImageToLayer}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => void persistCurrentDoc(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Guardar</span>
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <Download className="w-3.5 h-3.5" />
            PNG
          </button>

          {launchTarget ? (
            <button
              type="button"
              onClick={() => void handleQuickInsertLaunchTarget()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium hover:brightness-95"
            >
              <Check className="w-3.5 h-3.5" />
              Enviar al capítulo
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setLinkModalOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium hover:brightness-95"
            >
              <Link2 className="w-3.5 h-3.5" />
              Vincular
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowLayersPanel((v) => !v)}
            title="Mostrar/ocultar panel de capas"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs ${
              showLayersPanel
                ? 'border-accent-gold bg-accent-gold/15'
                : 'border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">{layers.length}</span>
          </button>
        </div>
      </div>

      {/* Barra secundaria de propiedades del pincel */}
      <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        {tool === 'brush' && (
          <label className="flex items-center gap-1.5">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Tipo:
            </span>
            <select
              value={brushPreset}
              onChange={(e) => setBrushPreset(e.target.value as BrushPresetId)}
              className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-2 py-1 text-xs"
            >
              {BRUSH_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="flex items-center gap-2">
          <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Grosor
          </span>
          <input
            type="range"
            min={1}
            max={120}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-24 accent-accent-gold"
          />
          <span className="w-8 font-mono tabular-nums text-right">
            {brushSize}px
          </span>
        </label>

        <label className="flex items-center gap-2">
          <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Opacidad
          </span>
          <input
            type="range"
            min={5}
            max={100}
            value={brushOpacity}
            onChange={(e) => setBrushOpacity(Number(e.target.value))}
            className="w-24 accent-accent-gold"
          />
          <span className="w-9 font-mono tabular-nums text-right">
            {brushOpacity}%
          </span>
        </label>

        {(tool === 'rect' || tool === 'ellipse') && (
          <button
            type="button"
            onClick={() => setShapeFill((f) => !f)}
            className={`px-2.5 py-1 rounded-md border text-xs ${
              shapeFill
                ? 'border-accent-gold bg-accent-gold/20 font-medium'
                : 'border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            {shapeFill ? 'Relleno sólido' : 'Solo contorno'}
          </button>
        )}

        <button
          type="button"
          onClick={() => setSymmetryX((s) => !s)}
          title="Simetría vertical espejo"
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs ${
            symmetryX
              ? 'border-accent-gold bg-accent-gold/20 font-medium'
              : 'border-light-outline-variant dark:border-dark-outline-variant'
          }`}
        >
          <FlipHorizontal2 className="w-3.5 h-3.5" />
          Simetría
        </button>

        {/* Controles de zoom */}
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.2, Number((z - 0.1).toFixed(2))))}
            title="Alejar"
            className="p-1.5 rounded-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="w-11 text-center font-mono tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.1).toFixed(2))))}
            title="Acercar"
            className="p-1.5 rounded-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(computeFitZoom(canvasSize.width, canvasSize.height));
              setPan({ x: 0, y: 0 });
            }}
            title="Ajustar lienzo"
            className="p-1.5 rounded-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Área principal: barra lateral de herramientas + lienzo + panel de capas */}
      <div className="grid grid-cols-1 lg:grid-cols-[54px_minmax(0,1fr)_auto] gap-3 items-stretch">
        {/* Dock de herramientas */}
        <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-1.5 flex lg:flex-col items-center gap-1 overflow-x-auto">
          {toolButtons.map((tb) => (
            <button
              key={tb.id}
              type="button"
              title={tb.label}
              aria-label={tb.label}
              onClick={() => setTool(tb.id)}
              className={`w-10 h-10 shrink-0 rounded-lg inline-flex items-center justify-center transition-colors ${
                tool === tb.id
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              {tb.icon}
            </button>
          ))}

          <div className="w-px h-6 lg:w-6 lg:h-px bg-light-outline-variant dark:bg-dark-outline-variant mx-1 lg:my-1 shrink-0" />

          <label
            title="Selector de color"
            className="relative w-9 h-9 shrink-0 rounded-lg border-2 border-light-outline-variant dark:border-dark-outline-variant cursor-pointer overflow-hidden"
            style={{ backgroundColor: brushColor }}
          >
            <input
              type="color"
              value={brushColor}
              onChange={(e) => setBrushColor(e.target.value)}
              className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
            />
          </label>
        </div>

        {/* Viewport del lienzo */}
        <div className="flex flex-col gap-2 min-w-0">
          <div
            ref={stageWrapRef}
            onWheel={handleWheelZoom}
            className="relative h-[58vh] min-h-[380px] max-h-[720px] rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-high dark:bg-dark-surface-container-highest overflow-hidden flex items-center justify-center select-none touch-none"
          >
            <div
              className="relative shadow-2xl border border-black/15 dark:border-white/10"
              style={{
                width: `${canvasSize.width * zoom}px`,
                height: `${canvasSize.height * zoom}px`,
                transform: `translate(${pan.x}px, ${pan.y}px)`,
                ...checkerboardBg,
              }}
            >
              <canvas
                ref={displayCanvasRef}
                width={canvasSize.width}
                height={canvasSize.height}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />
              <canvas
                ref={previewCanvasRef}
                width={canvasSize.width}
                height={canvasSize.height}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishPointer}
                onPointerCancel={finishPointer}
                className={`absolute inset-0 w-full h-full touch-none ${
                  tool === 'pan' || spacePressed
                    ? 'cursor-grab active:cursor-grabbing'
                    : tool === 'eyedropper'
                      ? 'cursor-copy'
                      : 'cursor-crosshair'
                }`}
              />
            </div>
          </div>

          {/* Paleta personalizable inferior */}
          <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-3 py-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant mr-1">
              {brushColor.toUpperCase()}
            </span>
            {palette.map((swatch, idx) => (
              <button
                key={`${swatch}-${idx}`}
                type="button"
                title={`Color ${swatch} (clic derecho para quitar)`}
                onClick={() => setBrushColor(swatch)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (palette.length > 2) {
                    setPalette((prev) => prev.filter((_, i) => i !== idx));
                  }
                }}
                className={`w-6 h-6 rounded-md border transition-transform ${
                  brushColor.toLowerCase() === swatch.toLowerCase()
                    ? 'scale-110 border-accent-gold ring-2 ring-accent-gold/50'
                    : 'border-black/20 dark:border-white/20 hover:scale-105'
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
            <button
              type="button"
              title="Guardar color actual en la paleta"
              onClick={() => {
                if (!palette.some((c) => c.toLowerCase() === brushColor.toLowerCase())) {
                  setPalette((prev) => [...prev.slice(-27), brushColor]);
                }
              }}
              className="w-6 h-6 rounded-md border border-dashed border-light-outline dark:border-dark-outline inline-flex items-center justify-center hover:border-accent-gold"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Panel de capas (estilo ibisPaint) */}
        {showLayersPanel && (
          <aside className="w-full lg:w-64 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-3 flex flex-col gap-3 max-h-[640px]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Capas
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleAddLayer}
                  title="Nueva capa"
                  className="p-1.5 rounded-lg bg-accent-gold text-light-on-primary-container hover:brightness-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                {activeLayerMeta && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDuplicateLayer(activeLayerMeta.id)}
                      title="Duplicar capa activa"
                      className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMergeDown(activeLayerMeta.id)}
                      title="Fusionar con capa inferior"
                      className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                    >
                      <Merge className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleClearLayer(activeLayerMeta.id)}
                      title="Limpiar contenido de la capa"
                      className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Controles de capa activa */}
            {activeLayerMeta && (
              <div className="p-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container flex flex-col gap-2 text-xs">
                <label className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Fusión
                  </span>
                  <select
                    value={activeLayerMeta.blendMode}
                    onChange={(e) => {
                      const val = e.target.value as LayerBlendMode;
                      setLayers((prev) =>
                        prev.map((l) =>
                          l.id === activeLayerMeta.id ? { ...l, blendMode: val } : l
                        )
                      );
                      setDirtyTick((t) => t + 1);
                    }}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-1.5 py-0.5 text-xs"
                  >
                    {BLEND_MODES.map((bm) => (
                      <option key={bm.value} value={bm.value}>
                        {bm.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Opac.
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={activeLayerMeta.opacity}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setLayers((prev) =>
                        prev.map((l) =>
                          l.id === activeLayerMeta.id ? { ...l, opacity: val } : l
                        )
                      );
                      setDirtyTick((t) => t + 1);
                    }}
                    className="flex-1 accent-accent-gold"
                  />
                  <span className="w-8 text-right font-mono tabular-nums">
                    {activeLayerMeta.opacity}%
                  </span>
                </label>
              </div>
            )}

            {/* Lista de capas (de arriba hacia abajo visualmente) */}
            <div className="flex-1 overflow-y-auto flex flex-col gap-1.5 pr-0.5">
              {[...layers].reverse().map((layer) => {
                const isSelected = layer.id === activeLayerId;
                const realIdx = layers.findIndex((l) => l.id === layer.id);
                return (
                  <div
                    key={layer.id}
                    onClick={() => setActiveLayerId(layer.id)}
                    className={`rounded-lg border p-2 flex items-center gap-2 cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-accent-gold bg-accent-gold/10'
                        : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:border-light-outline dark:hover:border-dark-outline'
                    }`}
                  >
                    <div className="w-9 h-9 rounded border border-black/15 dark:border-white/15 bg-white shrink-0 overflow-hidden flex items-center justify-center">
                      {layer.thumb && (
                        <img
                          src={layer.thumb}
                          alt={layer.name}
                          className="max-w-full max-h-full object-contain"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      {renamingLayerId === layer.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={layer.name}
                          onChange={(e) =>
                            setLayers((prev) =>
                              prev.map((l) =>
                                l.id === layer.id
                                  ? { ...l, name: e.target.value }
                                  : l
                              )
                            )
                          }
                          onBlur={() => {
                            setRenamingLayerId(null);
                            setDirtyTick((t) => t + 1);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              setRenamingLayerId(null);
                              setDirtyTick((t) => t + 1);
                            }
                          }}
                          className="w-full text-xs bg-light-background dark:bg-dark-background px-1 py-0.5 rounded border border-accent-gold outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onDoubleClick={() => setRenamingLayerId(layer.id)}
                          className="block w-full text-left text-xs font-medium truncate"
                          title="Doble clic para renombrar"
                        >
                          {layer.name}
                        </button>
                      )}
                      <span className="text-[10px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {layer.opacity}%
                      </span>
                    </div>

                    <div
                      className="flex flex-col gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          title="Subir capa"
                          disabled={realIdx === layers.length - 1}
                          onClick={() => handleMoveLayer(layer.id, 1)}
                          className="p-0.5 rounded disabled:opacity-25 hover:bg-black/10 dark:hover:bg-white/10"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title="Bajar capa"
                          disabled={realIdx === 0}
                          onClick={() => handleMoveLayer(layer.id, -1)}
                          className="p-0.5 rounded disabled:opacity-25 hover:bg-black/10 dark:hover:bg-white/10"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          title={layer.visible ? 'Ocultar' : 'Mostrar'}
                          onClick={() => {
                            setLayers((prev) =>
                              prev.map((l) =>
                                l.id === layer.id
                                  ? { ...l, visible: !l.visible }
                                  : l
                              )
                            );
                            setDirtyTick((t) => t + 1);
                          }}
                          className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
                        >
                          {layer.visible ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3 opacity-45" />
                          )}
                        </button>
                        <button
                          type="button"
                          title={layer.locked ? 'Desbloquear' : 'Bloquear'}
                          onClick={() => {
                            setLayers((prev) =>
                              prev.map((l) =>
                                l.id === layer.id
                                  ? { ...l, locked: !l.locked }
                                  : l
                              )
                            );
                          }}
                          className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10"
                        >
                          {layer.locked ? (
                            <Lock className="w-3 h-3 text-accent-gold" />
                          ) : (
                            <Unlock className="w-3 h-3 opacity-50" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Eliminar capa"
                          disabled={layers.length <= 1}
                          onClick={() => handleDeleteLayer(layer.id)}
                          className="p-0.5 rounded text-red-500 disabled:opacity-20 hover:bg-red-500/15"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Fondo del lienzo */}
            <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2 text-xs">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Fondo
              </span>
              <div className="flex items-center gap-1">
                {(
                  [
                    ['#ffffff', 'Blanco'],
                    ['#121318', 'Oscuro'],
                    ['transparent', 'PNG'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setBgColor(val)}
                    className={`px-2 py-0.5 rounded text-[11px] border ${
                      bgColor === val
                        ? 'border-accent-gold bg-accent-gold/20 font-medium'
                        : 'border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Modal de vinculación directa */}
      {linkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-xl font-medium">
                Vincular ilustración
              </h3>
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="p-1 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-xs">
              <button
                type="button"
                onClick={() => setLinkTab('chapter')}
                className={`py-1.5 rounded-lg font-medium inline-flex items-center justify-center gap-1 ${
                  linkTab === 'chapter'
                    ? 'bg-accent-gold text-light-on-primary-container'
                    : ''
                }`}
              >
                <BookImage className="w-3.5 h-3.5" />
                Viñeta
              </button>
              <button
                type="button"
                onClick={() => setLinkTab('character')}
                className={`py-1.5 rounded-lg font-medium inline-flex items-center justify-center gap-1 ${
                  linkTab === 'character'
                    ? 'bg-accent-gold text-light-on-primary-container'
                    : ''
                }`}
              >
                <UserCircle2 className="w-3.5 h-3.5" />
                Personaje
              </button>
              <button
                type="button"
                onClick={() => setLinkTab('cover')}
                className={`py-1.5 rounded-lg font-medium inline-flex items-center justify-center gap-1 ${
                  linkTab === 'cover'
                    ? 'bg-accent-gold text-light-on-primary-container'
                    : ''
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Portada
              </button>
            </div>

            {linkTab === 'chapter' && (
              projects.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Crea primero una obra en la Biblioteca para insertar viñetas.
                </p>
              ) : (
                <div className="flex flex-col gap-3 text-xs">
                  <label className="flex flex-col gap-1">
                    <span>Obra</span>
                    <select
                      value={Math.min(selProjIdx, projects.length - 1)}
                      onChange={(e) => {
                        setSelProjIdx(Number(e.target.value));
                        setSelChapIdx(0);
                      }}
                      className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                    >
                      {projects.map((p, i) => (
                        <option key={i} value={i}>
                          {p.t || 'Sin título'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Capítulo</span>
                    <select
                      value={Math.min(
                        selChapIdx,
                        (projects[selProjIdx]?.c.length || 1) - 1
                      )}
                      onChange={(e) => setSelChapIdx(Number(e.target.value))}
                      className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                    >
                      {(projects[selProjIdx]?.c || []).map((c, i) => (
                        <option key={i} value={i}>
                          {i + 1}. {c.t || 'Sin título'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Se insertará una versión optimizada para la nube mientras el
                    archivo original multicapa permanece en tu IndexedDB.
                  </p>
                </div>
              )
            )}

            {linkTab === 'character' && (
              characters.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Crea primero una ficha en Personajes para asignar un avatar.
                </p>
              ) : (
                <label className="flex flex-col gap-1 text-xs">
                  <span>Personaje (recorte cuadrado centrado)</span>
                  <select
                    value={Math.min(selCharIdx, characters.length - 1)}
                    onChange={(e) => setSelCharIdx(Number(e.target.value))}
                    className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                  >
                    {characters.map((ch, i) => (
                      <option key={i} value={i}>
                        {ch.v?.Nombre || `Personaje ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              )
            )}

            {linkTab === 'cover' && (
              projects.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Crea primero una obra en la Biblioteca.
                </p>
              ) : (
                <label className="flex flex-col gap-1 text-xs">
                  <span>Obra</span>
                  <select
                    value={Math.min(selProjIdx, projects.length - 1)}
                    onChange={(e) => setSelProjIdx(Number(e.target.value))}
                    className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                  >
                    {projects.map((p, i) => (
                      <option key={i} value={i}>
                        {p.t || 'Sin título'}
                      </option>
                    ))}
                  </select>
                </label>
              )
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  (linkTab === 'chapter' && projects.length === 0) ||
                  (linkTab === 'cover' && projects.length === 0) ||
                  (linkTab === 'character' && characters.length === 0)
                }
                onClick={() => void handleConfirmLink()}
                className="px-4 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-40"
              >
                Confirmar vínculo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
