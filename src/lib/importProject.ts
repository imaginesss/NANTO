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

        let q = quality;
        let out = canvas.toDataURL('image/jpeg', q);
        while (out.length > maxChars && q > 0.3) {
          q -= 0.08;
          out = canvas.toDataURL('image/jpeg', q);
        }

        // Si aún supera maxChars, reduce un poco más la dimensión del lienzo
        let scale = 0.85;
        while (out.length > maxChars && scale >= 0.45) {
          const w2 = Math.max(1, Math.round(width * scale));
          const h2 = Math.max(1, Math.round(height * scale));
          const c2 = document.createElement('canvas');
          c2.width = w2;
          c2.height = h2;
          const ctx2 = c2.getContext('2d');
          if (!ctx2) break;
          ctx2.fillStyle = '#ffffff';
          ctx2.fillRect(0, 0, w2, h2);
          ctx2.drawImage(img, 0, 0, w2, h2);
          out = c2.toDataURL('image/jpeg', Math.max(0.35, q));
          scale -= 0.15;
        }

        resolve(out);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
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

function extractReadablePdfText(bytes: Uint8Array): string {
  const latin = new TextDecoder('latin1').decode(bytes);
  const chunks: string[] = [];

  const parenRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")/g;
  let match: RegExpExecArray | null;
  while ((match = parenRegex.exec(latin)) !== null) {
    const unescaped = match[1]
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\n')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\');
    const cleaned = unescaped.replace(/\s+/g, ' ').trim();
    if (cleaned) chunks.push(cleaned);
  }

  return chunks.join('\n\n').trim();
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

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const buffer = await file.arrayBuffer();
    const extracted = extractReadablePdfText(new Uint8Array(buffer));
    const words = countWords(extracted);

    if (words < 5) {
      return {
        project: {
          t: options?.titleOverride?.trim() || defaultTitle,
          k: options?.categoryOverride || 'Novela',
          mode: options?.modeOverride || 'texto',
          st: 'En progreso',
          visibility: 'private',
          s: 'Proyecto creado desde PDF (revisa o pega el texto si el PDF está escaneado o comprimido).',
          c: [
            {
              t: 'Capítulo 1',
              x: '',
              s: 'Borrador',
              mode: options?.modeOverride || 'texto',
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
  files: File[]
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
    const buffer = await file.arrayBuffer();
    const extracted = extractReadablePdfText(new Uint8Array(buffer));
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
