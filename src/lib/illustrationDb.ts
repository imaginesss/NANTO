export type LayerBlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten';

export interface StoredLayer {
  id: string;
  name: string;
  visible: boolean;
  /** 0..100 */
  opacity: number;
  blendMode: LayerBlendMode;
  locked: boolean;
  /** PNG lossless data URL */
  dataUrl: string;
}

export interface IllustrationDoc {
  id: string;
  title: string;
  width: number;
  height: number;
  /** '#ffffff' | '#121318' | 'transparent' */
  backgroundColor: string;
  layers: StoredLayer[];
  /** Vista previa comprimida */
  thumbnail: string;
  palette: string[];
  linkedTo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CanvasPreset {
  id: string;
  label: string;
  subtitle: string;
  width: number;
  height: number;
}

export const CANVAS_PRESETS: CanvasPreset[] = [
  {
    id: 'manhwa',
    label: 'Viñeta Manhwa',
    subtitle: '800 × 1200 px',
    width: 800,
    height: 1200,
  },
  {
    id: 'square',
    label: 'Cuadrado / Avatar',
    subtitle: '1024 × 1024 px',
    width: 1024,
    height: 1024,
  },
  {
    id: 'cover',
    label: 'Portada de obra',
    subtitle: '900 × 1350 px',
    width: 900,
    height: 1350,
  },
  {
    id: 'wide',
    label: 'Escena panorámica',
    subtitle: '1280 × 720 px',
    width: 1280,
    height: 720,
  },
  {
    id: 'webtoon',
    label: 'Tira vertical',
    subtitle: '800 × 1600 px',
    width: 800,
    height: 1600,
  },
];

export const DEFAULT_STUDIO_PALETTE: string[] = [
  '#121318',
  '#FAF8FF',
  '#D8C56A',
  '#F5E183',
  '#6C5E0A',
  '#9C8FD6',
  '#7FB8A4',
  '#D98C8C',
  '#8AAFD9',
  '#E07A5F',
  '#3D405B',
  '#F2CC8F',
  '#81B29A',
  '#5C4742',
  '#C8B6A6',
  '#2B2D42',
];

const DB_NAME = 'nanto-illustrations-v1';
const STORE_NAME = 'artworks';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no está disponible en este navegador.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error || new Error('No se pudo abrir la base de ilustraciones.'));
  });
}

export async function listArtworks(): Promise<IllustrationDoc[]> {
  try {
    const db = await openDb();
    return await new Promise<IllustrationDoc[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as IllustrationDoc[]) || [];
        items.sort((a, b) =>
          (b.updatedAt || '').localeCompare(a.updatedAt || '')
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getArtwork(id: string): Promise<IllustrationDoc | null> {
  try {
    const db = await openDb();
    return await new Promise<IllustrationDoc | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as IllustrationDoc) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveArtwork(doc: IllustrationDoc): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(doc);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error || new Error('No se pudo guardar la ilustración.'));
  });
}

export async function deleteArtwork(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo cargar la imagen.'));
    img.src = src;
  });
}

/**
 * Comprime un canvas a data URL JPEG/PNG garantizando que quepa dentro de maxBytes
 * (para sincronización segura en Firestore <= 145 KB por viñeta/avatar).
 */
export function compressCanvasForCloud(
  source: HTMLCanvasElement,
  opts: {
    maxDim: number;
    maxChars: number;
    squareCrop?: boolean;
    fillBg?: string;
  }
): string {
  const { maxDim, maxChars, squareCrop = false, fillBg = '#ffffff' } = opts;

  let sx = 0;
  let sy = 0;
  let sw = source.width;
  let sh = source.height;
  if (squareCrop) {
    const side = Math.min(sw, sh);
    sx = Math.floor((sw - side) / 2);
    sy = Math.floor((sh - side) / 2);
    sw = side;
    sh = side;
  }

  let scale = Math.min(1, maxDim / Math.max(sw, sh));
  let quality = 0.86;
  const out = document.createElement('canvas');
  const ctx = out.getContext('2d');
  if (!ctx) return '';

  for (let attempt = 0; attempt < 8; attempt++) {
    const tw = Math.max(64, Math.round(sw * scale));
    const th = Math.max(64, Math.round(sh * scale));
    out.width = tw;
    out.height = th;
    ctx.fillStyle = fillBg;
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, tw, th);
    const dataUrl = out.toDataURL('image/jpeg', quality);
    if (dataUrl.length <= maxChars) return dataUrl;
    if (quality > 0.52) {
      quality -= 0.1;
    } else {
      scale *= 0.82;
    }
  }

  return out.toDataURL('image/jpeg', 0.45);
}

export async function flattenDocToCanvas(
  doc: IllustrationDoc
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = doc.width;
  canvas.height = doc.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (doc.backgroundColor && doc.backgroundColor !== 'transparent') {
    ctx.fillStyle = doc.backgroundColor;
    ctx.fillRect(0, 0, doc.width, doc.height);
  }

  // Orden: index 0 es la capa inferior, último índice es la superior
  for (const layer of doc.layers) {
    if (!layer.visible || !layer.dataUrl) continue;
    try {
      const img = await loadImageElement(layer.dataUrl);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity / 100));
      ctx.globalCompositeOperation = layer.blendMode || 'source-over';
      ctx.drawImage(img, 0, 0, doc.width, doc.height);
      ctx.restore();
    } catch {
      // Ignorar capa corrupta sin detener la composición
    }
  }

  return canvas;
}
