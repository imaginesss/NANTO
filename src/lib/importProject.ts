import { Chapter, ChapterBlock, Project, WritingMode } from '../types/nanto';
import { countWords } from './nantoUtils';

export interface ImportedProjectPreview {
  project: Project;
  sourceLabel: string;
  warning?: string;
}

export interface ImportedChapterContent {
  textToAppend: string;
  blocksToAppend: ChapterBlock[];
  sourceLabel: string;
  warning?: string;
}

interface PdfJsViewport {
  width: number;
  height: number;
}

interface PdfJsPage {
  getViewport: (params: { scale: number }) => PdfJsViewport;
  getTextContent: () => Promise<{ items: Array<{ str?: string }> }>;
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfJsViewport;
  }) => { promise: Promise<void> };
  cleanup: () => void;
}

interface PdfJsDocument {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfJsPage>;
  destroy: () => Promise<void>;
}

interface PdfJsGlobal {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (params: { data: ArrayBuffer | Uint8Array }) => {
    promise: Promise<PdfJsDocument>;
  };
}

const PDFJS_VERSION = '4.10.38';
const PDFJS_CDN_URL = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.min.mjs`;
const PDFJS_WORKER_URL = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`;

let pdfJsPromise: Promise<PdfJsGlobal> | null = null;

function loadPdfJsFromCdn(): Promise<PdfJsGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('PDF solo disponible en navegador.'));
  }

  const existing = (window as unknown as { pdfjsLib?: PdfJsGlobal }).pdfjsLib;
  if (existing?.getDocument) {
    existing.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
    return Promise.resolve(existing);
  }

  if (!pdfJsPromise) {
    pdfJsPromise = import(/* @vite-ignore */ PDFJS_CDN_URL)
      .then((mod) => {
        const lib = (mod?.default ?? mod) as PdfJsGlobal;
        if (!lib?.getDocument) {
          throw new Error('No se pudo inicializar pdf.js desde CDN.');
        }
        lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
        (window as unknown as { pdfjsLib?: PdfJsGlobal }).pdfjsLib = lib;
        return lib;
      })
      .catch((err) => {
        pdfJsPromise = null;
        throw err;
      });
  }

  return pdfJsPromise;
}

function isIllustratedMode(mode?: WritingMode | string): boolean {
  return mode === 'manhwa_imagen' || mode === 'manhwa_ilustrado';
}

function stripExtension(filename: string): string {
  return (
    filename
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim() || 'Obra importada'
  );
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () =>
      reject(new Error('No se pudo leer el archivo de texto.'));
    reader.readAsText(file, 'utf-8');
  });
}

function compressCanvasToDataUrl(
  sourceCanvas: HTMLCanvasElement,
  initialWidth: number,
  initialHeight: number,
  initialQuality = 0.68,
  maxChars = 95000
): string {
  let q = initialQuality;
  let out = sourceCanvas.toDataURL('image/jpeg', q);

  while (out.length > maxChars && q > 0.32) {
    q -= 0.08;
    out = sourceCanvas.toDataURL('image/jpeg', q);
  }

  let scale = 0.85;
  while (out.length > maxChars && scale >= 0.45) {
    const w2 = Math.max(1, Math.round(initialWidth * scale));
    const h2 = Math.max(1, Math.round(initialHeight * scale));
    const c2 = document.createElement('canvas');
    c2.width = w2;
    c2.height = h2;
    const ctx2 = c2.getContext('2d');
    if (!ctx2) break;
    ctx2.fillStyle = '#ffffff';
    ctx2.fillRect(0, 0, w2, h2);
    ctx2.drawImage(sourceCanvas, 0, 0, w2, h2);
    out = c2.toDataURL('image/jpeg', Math.max(0.35, q));
    c2.width = 0;
    c2.height = 0;
    scale -= 0.15;
  }

  return out;
}

function compressImageFileToDataUrl(
  file: File,
  maxDim = 760,
  quality = 0.65,
  maxChars = 95000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('La imagen está vacía.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Imagen inválida o dañada.'));
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.max(1, Math.round((height * maxDim) / width));
            width = maxDim;
          } else {
            width = Math.max(1, Math.round((width * maxDim) / height));
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const out = compressCanvasToDataUrl(
          canvas,
          canvas.width,
          canvas.height,
          quality,
          maxChars
        );

        canvas.width = 0;
        canvas.height = 0;
        resolve(out);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

function isReadableText(text: string): boolean {
  const cleaned = text.trim();
  if (cleaned.length < 15) return false;

  const printableMatches = cleaned.match(
    /[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ¿?¡!.,;:"'()\-—\s]/g
  );
  const printableCount = printableMatches ? printableMatches.length : 0;
  return printableCount / cleaned.length >= 0.78;
}

function sanitizeExtractedText(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F-\u009F\uFFFD]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .normalize('NFC')
    .trim();
}

async function extractTextFromPdf(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const pdfjs = await loadPdfJsFromCdn();
  const pdf = await pdfjs.getDocument({ data: buffer }).promise;
  const pageTexts: string[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    try {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      const rawPageText = content.items
        .map((item) => ('str' in item ? String(item.str) : ''))
        .join(' ');

      const cleaned = sanitizeExtractedText(rawPageText);
      if (isReadableText(cleaned)) {
        pageTexts.push(cleaned);
      }

      page.cleanup();
    } catch {
      continue;
    }
  }

  await pdf.destroy();
  return pageTexts.join('\n\n').trim();
}

async function renderPdfToImageDataUrls(
  file: File,
  maxDim = 760,
  quality = 0.68
): Promise<string[]> {
  const buffer = await file.arrayBuffer();
  const pdfjs = await loadPdfJsFromCdn();
  const pdf = await pdfjs.getDocument({ data: buffer }).promise;
  const images: string[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });

    try {
      const page = await pdf.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const largestSide = Math.max(baseViewport.width, baseViewport.height) || 1;
      const fitScale = Math.min(1.5, Math.max(0.6, maxDim / largestSide));
      const viewport = page.getViewport({ scale: fitScale });

      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));

      if (!ctx) {
        page.cleanup();
        continue;
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      const dataUrl = compressCanvasToDataUrl(
        canvas,
        canvas.width,
        canvas.height,
        quality
      );

      if (dataUrl && dataUrl.startsWith('data:image/jpeg')) {
        images.push(dataUrl);
      }

      page.cleanup();
    } catch {
      continue;
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  await pdf.destroy();
  return images;
}

function splitTextIntoChapters(rawText: string, fallbackTitle: string): Chapter[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [
      {
        t: 'Capítulo 1',
        x: '',
        s: 'Borrador',
        mode: 'texto',
      },
    ];
  }

  const headingRegex =
    /(?:^|\n)(?:#{1,3}\s+.+|(?:cap[ií]tulo|cap\.?|episodio|ep\.?|parte|acto)\s+\d+[^\n]*)/gim;

  const matches = [...normalized.matchAll(headingRegex)];
  if (matches.length >= 2) {
    const chapters: Chapter[] = [];
    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].index ?? 0;
      const end =
        i + 1 < matches.length
          ? (matches[i + 1].index ?? normalized.length)
          : normalized.length;
      const chunk = normalized.slice(start, end).trim();
      const lines = chunk.split('\n');
      const rawHeading = (lines[0] || '').replace(/^#{1,3}\s+/, '').trim();
      const body = lines.slice(1).join('\n').trim();
      chapters.push({
        t: rawHeading || `Capítulo ${i + 1}`,
        x: body,
        s: 'Borrador',
        mode: 'texto',
      });
    }
    return chapters;
  }

  return [
    {
      t: fallbackTitle || 'Capítulo 1',
      x: normalized,
      s: 'Borrador',
      mode: 'texto',
    },
  ];
}

export async function importFilesToProject(
  files: File[],
  options?: {
    titleOverride?: string;
    categoryOverride?: string;
    modeOverride?: WritingMode;
  }
): Promise<ImportedProjectPreview> {
  if (!files.length) {
    throw new Error('Selecciona al menos un archivo.');
  }

  const nowIso = new Date().toISOString();
  const imageFiles = files.filter(
    (f) =>
      f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(f.name)
  );

  if (imageFiles.length > 0 && files.length === imageFiles.length) {
    const sortedImgs = [...imageFiles].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true })
    );
    const dataUrls = await Promise.all(
      sortedImgs.map((imgFile) => compressImageFileToDataUrl(imgFile))
    );
    const blocks: ChapterBlock[] = dataUrls.map((img) => ({
      img,
      panelGap: 'normal',
      panelWidth: 'full',
    }));

    const title =
      options?.titleOverride?.trim() ||
      (sortedImgs.length === 1
        ? stripExtension(sortedImgs[0].name)
        : `Cómic importado (${sortedImgs.length} paneles)`);

    const project: Project = {
      t: title,
      k: options?.categoryOverride || 'Manga / Cómic',
      mode: options?.modeOverride || 'manhwa_imagen',
      st: 'En progreso',
      visibility: 'private',
      cover: dataUrls[0],
      s: `Importado desde ${sortedImgs.length} ${
        sortedImgs.length === 1 ? 'imagen' : 'imágenes'
      }.`,
      c: [
        {
          t: 'Episodio 1',
          x: '',
          b: blocks,
          s: 'Borrador',
          mode: 'manhwa_imagen',
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    return {
      project,
      sourceLabel: `${sortedImgs.length} ${
        sortedImgs.length === 1 ? 'imagen' : 'imágenes'
      }`,
    };
  }

  const file = files[0];
  const lowerName = file.name.toLowerCase();
  const defaultTitle = stripExtension(file.name);
  const targetMode: WritingMode = options?.modeOverride || 'texto';

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    if (isIllustratedMode(targetMode)) {
      const pageImages = await renderPdfToImageDataUrls(file);
      const blocks: ChapterBlock[] = pageImages.map((img) => ({
        img,
        panelGap: 'normal',
        panelWidth: 'full',
      }));

      return {
        project: {
          t: options?.titleOverride?.trim() || defaultTitle,
          k: options?.categoryOverride || 'Manga / Cómic',
          mode: targetMode,
          st: 'En progreso',
          visibility: 'private',
          cover: pageImages[0],
          s: `Importado desde PDF (${blocks.length} páginas ilustradas).`,
          c: [
            {
              t: 'Episodio 1',
              x: '',
              b: blocks,
              s: 'Borrador',
              mode: targetMode,
            },
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        sourceLabel: `PDF (${blocks.length} pág.)`,
        warning:
          blocks.length === 0
            ? 'No se pudieron renderizar páginas de este PDF como imagen.'
            : undefined,
      };
    }

    const extracted = await extractTextFromPdf(file);
    const words = countWords(extracted);

    if (words < 5) {
      return {
        project: {
          t: options?.titleOverride?.trim() || defaultTitle,
          k: options?.categoryOverride || 'Novela',
          mode: targetMode,
          st: 'En progreso',
          visibility: 'private',
          s: 'Proyecto creado desde PDF (revisa o pega el texto si el PDF está escaneado o comprimido).',
          c: [
            {
              t: 'Capítulo 1',
              x: '',
              s: 'Borrador',
              mode: targetMode,
            },
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        sourceLabel: `PDF (${file.name})`,
        warning:
          'No se pudo extraer texto legible de este PDF (puede ser escaneado o tener compresión/cifrado). Se creó un borrador vacío para que completes el texto.',
      };
    }

    const chapters = splitTextIntoChapters(extracted, defaultTitle);
    const project: Project = {
      t: options?.titleOverride?.trim() || defaultTitle,
      k: options?.categoryOverride || 'Novela',
      mode: targetMode,
      st: 'En progreso',
      visibility: 'private',
      s: `Importado desde ${file.name}.`,
      c: chapters,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    return {
      project,
      sourceLabel: `PDF (${chapters.length} cap.)`,
    };
  }

  const text = await readFileAsText(file);
  const chapters = splitTextIntoChapters(text, defaultTitle);
  const project: Project = {
    t: options?.titleOverride?.trim() || defaultTitle,
    k: options?.categoryOverride || 'Novela',
    mode: options?.modeOverride || 'texto',
    st: 'En progreso',
    visibility: 'private',
    s: `Importado desde ${file.name}.`,
    c: chapters,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    project,
    sourceLabel: `${file.name} (${chapters.length} ${
      chapters.length === 1 ? 'capítulo' : 'capítulos'
    })`,
  };
}

export async function importFilesIntoChapterContent(
  files: File[],
  options?: { modeOverride?: WritingMode }
): Promise<ImportedChapterContent> {
  if (!files.length) {
    throw new Error('Selecciona al menos un archivo.');
  }

  const imageFiles = files.filter(
    (f) =>
      f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(f.name)
  );

  if (imageFiles.length > 0 && files.length === imageFiles.length) {
    const sortedImgs = [...imageFiles].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true })
    );
    const dataUrls = await Promise.all(
      sortedImgs.map((imgFile) => compressImageFileToDataUrl(imgFile))
    );
    const blocksToAppend: ChapterBlock[] = dataUrls.map((img) => ({
      img,
      panelGap: 'normal',
      panelWidth: 'full',
    }));

    return {
      textToAppend: '',
      blocksToAppend,
      sourceLabel: `${sortedImgs.length} ${
        sortedImgs.length === 1 ? 'viñeta' : 'viñetas'
      }`,
    };
  }

  const file = files[0];
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    if (isIllustratedMode(options?.modeOverride)) {
      const pageImages = await renderPdfToImageDataUrls(file);
      const blocksToAppend: ChapterBlock[] = pageImages.map((img) => ({
        img,
        panelGap: 'normal',
        panelWidth: 'full',
      }));

      return {
        textToAppend: '',
        blocksToAppend,
        sourceLabel: `${file.name} (${blocksToAppend.length} pág.)`,
        warning:
          blocksToAppend.length === 0
            ? 'No se pudieron renderizar páginas de este PDF como imagen.'
            : undefined,
      };
    }

    const extracted = await extractTextFromPdf(file);
    if (countWords(extracted) < 5) {
      return {
        textToAppend: '',
        blocksToAppend: [],
        sourceLabel: file.name,
        warning:
          'No se pudo extraer texto legible de este PDF (puede estar escaneado o comprimido).',
      };
    }
    return {
      textToAppend: extracted,
      blocksToAppend: [{ t: extracted }],
      sourceLabel: file.name,
    };
  }

  const text = (await readFileAsText(file)).replace(/\r\n/g, '\n').trim();
  return {
    textToAppend: text,
    blocksToAppend: text ? [{ t: text }] : [],
    sourceLabel: file.name,
  };
}
