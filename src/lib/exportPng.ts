import { Chapter, Project } from '../types/nanto';

const MAX_CANVAS_HEIGHT = 4096;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        reject(new Error('Imagen sin dimensiones válidas'));
      }
    };
    img.onerror = () => reject(new Error('Error al cargar imagen'));
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    }

    if (currentLine) lines.push(currentLine);
  }

  return lines;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob && blob.size > 0) {
          resolve(blob);
          return;
        }

        const dataUrl = canvas.toDataURL('image/png');
        const parts = dataUrl.split(',');
        if (parts.length < 2 || !parts[1]) {
          reject(new Error('No se pudo generar el PNG'));
          return;
        }

        const byteString = atob(parts[1]);
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
          ia[i] = byteString.charCodeAt(i);
        }

        const fallbackBlob = new Blob([ab], { type: 'image/png' });
        if (fallbackBlob.size === 0) {
          reject(new Error('El archivo PNG resultó vacío'));
          return;
        }

        resolve(fallbackBlob);
      }, 'image/png');
    } catch (err) {
      reject(err);
    }
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const safeName = filename.endsWith('.png') ? filename : `${filename}.png`;
  const url = URL.createObjectURL(blob);

  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch {
    // Continúa al respaldo de apertura
  }

  // Respaldo si el navegador o WebView bloquea la descarga directa con blob/download
  setTimeout(() => {
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      // Ignorado si está bloqueado
    }
  }, 250);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30000);
}

function buildSlug(project: Project | null, chapter: Chapter | null): string {
  const safeProject = (project?.t || 'obra').trim();
  const safeChapter = (chapter?.t || 'capitulo').trim();
  return (
    `${safeProject}-${safeChapter}`
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'nanto-export'
  );
}

export async function exportChapterToPng(
  project: Project | null,
  chapter: Chapter | null
): Promise<string> {
  const baseFilename = buildSlug(project, chapter);
  const imageSources = (chapter?.b || [])
    .map((block) => block.img)
    .filter((img): img is string => Boolean(img && img.trim()));

  // 1. Exportar imágenes / viñetas del capítulo si existen
  if (imageSources.length > 0) {
    const loadedImgs: HTMLImageElement[] = [];
    for (const src of imageSources) {
      try {
        loadedImgs.push(await loadImage(src));
      } catch {
        // Omite imágenes que no carguen o estén bloqueadas por CORS
      }
    }

    if (loadedImgs.length > 0) {
      const targetWidth = 1080;
      const gap = 16;
      const padding = 24;

      const scaledHeights = loadedImgs.map((img) => {
        const natW = img.naturalWidth || targetWidth;
        const natH = img.naturalHeight || 600;
        return Math.max(1, Math.round((natH / natW) * targetWidth));
      });

      const totalHeight = Math.min(
        MAX_CANVAS_HEIGHT,
        padding * 2 +
          scaledHeights.reduce((acc, h) => acc + h, 0) +
          gap * Math.max(0, loadedImgs.length - 1)
      );

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth + padding * 2;
      canvas.height = totalHeight;

      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No se pudo inicializar el canvas');

      ctx.fillStyle = '#0f0f11';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      let y = padding;
      for (let i = 0; i < loadedImgs.length; i++) {
        if (y + scaledHeights[i] > totalHeight - padding) break;
        ctx.drawImage(loadedImgs[i], padding, y, targetWidth, scaledHeights[i]);
        y += scaledHeights[i] + gap;
      }

      const blob = await canvasToPngBlob(canvas);
      canvas.width = 0;
      canvas.height = 0;
      triggerBlobDownload(blob, `${baseFilename}.png`);
      return `${baseFilename}.png`;
    }
  }

  // 2. Exportar texto del capítulo como imagen PNG
  const safeProjectTitle = (project?.t || 'NANTO').trim() || 'NANTO';
  const safeChapterTitle = (chapter?.t || 'Capítulo').trim() || 'Capítulo';
  const blocksText = (chapter?.b || [])
    .map((b) => (b.x || b.text || '').trim())
    .filter(Boolean)
    .join('\n\n');

  const bodyText =
    (chapter?.x || '').trim() ||
    blocksText ||
    `${safeProjectTitle} — ${safeChapterTitle}`;

  const width = 1080;
  const paddingX = 72;
  const paddingY = 72;
  const contentWidth = width - paddingX * 2;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) throw new Error('No se pudo crear el contexto de medición');

  mCtx.font = '600 34px Georgia, serif';
  const titleLines = wrapLines(
    mCtx,
    `${safeProjectTitle} — ${safeChapterTitle}`,
    contentWidth
  );

  mCtx.font = '400 24px system-ui, -apple-system, sans-serif';
  const bodyLines = wrapLines(mCtx, bodyText, contentWidth);

  const titleLineHeight = 44;
  const bodyLineHeight = 36;
  const headerBlockHeight = titleLines.length * titleLineHeight + 28;
  const bodyBlockHeight = bodyLines.length * bodyLineHeight;
  const totalHeight = Math.min(
    MAX_CANVAS_HEIGHT,
    Math.max(640, paddingY * 2 + headerBlockHeight + bodyBlockHeight + 48)
  );

  measureCanvas.width = 0;
  measureCanvas.height = 0;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el canvas');

  ctx.fillStyle = '#141311';
  ctx.fillRect(0, 0, width, totalHeight);

  ctx.fillStyle = '#f5efe6';
  ctx.font = '600 34px Georgia, serif';
  let cursorY = paddingY + 28;
  for (const line of titleLines) {
    ctx.fillText(line, paddingX, cursorY);
    cursorY += titleLineHeight;
  }

  ctx.strokeStyle = 'rgba(245, 239, 230, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(paddingX, cursorY - 6);
  ctx.lineTo(width - paddingX, cursorY - 6);
  ctx.stroke();

  cursorY += 24;
  ctx.fillStyle = '#e7dfd3';
  ctx.font = '400 24px system-ui, -apple-system, sans-serif';
  for (const line of bodyLines) {
    if (cursorY > totalHeight - 56) break;
    if (line) {
      ctx.fillText(line, paddingX, cursorY);
    }
    cursorY += bodyLineHeight;
  }

  ctx.fillStyle = 'rgba(231, 223, 211, 0.55)';
  ctx.font = '500 16px monospace';
  ctx.fillText('NANTO', paddingX, totalHeight - 28);

  const blob = await canvasToPngBlob(canvas);
  canvas.width = 0;
  canvas.height = 0;
  triggerBlobDownload(blob, `${baseFilename}.png`);
  return `${baseFilename}.png`;
}
