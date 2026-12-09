import {
  CHARACTER_ASPECTS,
  Chapter,
  ChapterBlock,
  CharacterItem,
  DEFAULT_ACTIVE_SECTIONS,
  LOCKED_SECTIONS,
  NantoData,
  PlanTuple,
  Project,
  SectionId,
  StorycardLinkKind,
  ToolPreferences,
  WorldTuple,
  WritingStorycard,
} from '../types/nanto';

const VALID_SECTIONS = new Set<SectionId>(DEFAULT_ACTIVE_SECTIONS);
const VALID_LINK_KINDS = new Set<StorycardLinkKind>([
  'historia',
  'personaje',
  'lugar',
  'escena',
  'trama',
  'dialogo',
  'idea',
  'investigar',
]);

export function normalizeToolPrefs(raw?: Partial<ToolPreferences> | null): ToolPreferences {
  const seen = new Set<SectionId>();
  const active: SectionId[] = [];
  const saved: SectionId[] = [];

  if (Array.isArray(raw?.activeSections)) {
    for (const id of raw.activeSections) {
      if (VALID_SECTIONS.has(id) && !seen.has(id)) {
        seen.add(id);
        active.push(id);
      }
    }
  }
  if (Array.isArray(raw?.savedSections)) {
    for (const id of raw.savedSections) {
      if (VALID_SECTIONS.has(id) && !seen.has(id)) {
        if (LOCKED_SECTIONS.includes(id)) {
          seen.add(id);
          active.push(id);
        } else {
          seen.add(id);
          saved.push(id);
        }
      }
    }
  }
  for (const id of DEFAULT_ACTIVE_SECTIONS) {
    if (!seen.has(id)) {
      seen.add(id);
      active.push(id);
    }
  }
  return { activeSections: active, savedSections: saved };
}

export function countWords(text?: string): number {
  return ((text || '').match(/\S*[\p{L}\p{N}]\S*/gu) || []).length;
}

export function blocksToPlainText(blocks?: ChapterBlock[], fallback = ''): string {
  if (!blocks || !blocks.length) return fallback;
  return blocks
    .map((b) => {
      const parts: string[] = [];
      if (b.t) parts.push(b.t);
      if (b.caption) parts.push(b.caption);
      if (b.sfx) parts.push(b.sfx);
      if (Array.isArray(b.bubbles) && b.bubbles.length > 0) {
        b.bubbles.forEach((bub) => {
          if (bub.text?.trim()) {
            parts.push(
              bub.speaker ? `${bub.speaker}: ${bub.text.trim()}` : bub.text.trim()
            );
          }
        });
      }
      return parts.join('\n');
    })
    .join('\n');
}

export function projectWordCount(project: Project): number {
  return (project.c || []).reduce((acc, ch) => acc + countWords(ch.x), 0);
}

export function allWordCount(data: Pick<NantoData, 'p'>): number {
  return (data.p || []).reduce((acc, p) => acc + projectWordCount(p), 0);
}

export function computeStreak(days?: string[]): number {
  const list = days || [];
  let n = 0;
  const cursor = new Date();
  if (!list.includes(cursor.toDateString())) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (list.includes(cursor.toDateString())) {
    n++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return n;
}

function normalizeTuple(item: unknown): [string, string, string, string] {
  if (Array.isArray(item)) {
    return [
      String(item[0] ?? ''),
      String(item[1] ?? ''),
      String(item[2] ?? ''),
      String(item[3] ?? ''),
    ];
  }
  return ['', '', '', ''];
}

function normalizeCharacter(item: unknown): CharacterItem {
  if (Array.isArray(item)) {
    const v: Record<string, string> = {};
    CHARACTER_ASPECTS.slice(0, 7).forEach((k, idx) => {
      v[k] = String(item[idx] ?? '');
    });
    return { on: [...CHARACTER_ASPECTS.slice(0, 7)], v };
  }
  const obj = (item && typeof item === 'object' ? item : {}) as Partial<CharacterItem>;
  return {
    on: Array.isArray(obj.on) ? obj.on.map(String) : [],
    v: obj.v && typeof obj.v === 'object' ? { ...obj.v } : {},
    rol: obj.rol,
    origen: obj.origen,
    color: obj.color,
    pron: obj.pron,
    img: obj.img,
  };
}

function isWritingMode(value: unknown): value is 'texto' | 'manhwa_texto' | 'manhwa_imagen' {
  return value === 'texto' || value === 'manhwa_texto' || value === 'manhwa_imagen';
}

function normalizeChapter(ch: Partial<Chapter>, index: number): Chapter {
  const x = typeof ch.x === 'string' ? ch.x : '';
  const b: ChapterBlock[] =
    Array.isArray(ch.b) && ch.b.length > 0
      ? ch.b.map((block) => ({
          t: typeof block.t === 'string' ? block.t : block.img ? undefined : '',
          w: block.w,
          img: block.img,
          al: block.al,
          ind: block.ind,
          bubbles: Array.isArray(block.bubbles)
            ? block.bubbles.map((bub, bIdx) => ({
                id: typeof bub.id === 'string' && bub.id ? bub.id : `b-${index}-${bIdx}`,
                text: String(bub.text ?? ''),
                speaker: bub.speaker ? String(bub.speaker) : undefined,
                x: typeof bub.x === 'number' ? Math.max(4, Math.min(96, bub.x)) : 50,
                y: typeof bub.y === 'number' ? Math.max(4, Math.min(96, bub.y)) : 20,
                style:
                  bub.style === 'thought' ||
                  bub.style === 'shout' ||
                  bub.style === 'narration' ||
                  bub.style === 'sfx'
                    ? bub.style
                    : 'speech',
                color: bub.color ? String(bub.color) : undefined,
              }))
            : undefined,
          caption: typeof block.caption === 'string' ? block.caption : undefined,
          sfx: typeof block.sfx === 'string' ? block.sfx : undefined,
          panelGap:
            block.panelGap === 'tight' || block.panelGap === 'dramatic'
              ? block.panelGap
              : block.panelGap === 'normal'
                ? 'normal'
                : undefined,
          panelWidth:
            block.panelWidth === 'inset' || block.panelWidth === 'full'
              ? block.panelWidth
              : undefined,
          artId: typeof block.artId === 'string' ? block.artId : undefined,
        }))
      : [{ t: x }];

  return {
    t: typeof ch.t === 'string' ? ch.t : `Capítulo ${index + 1}`,
    x: x || blocksToPlainText(b, ''),
    b,
    pins: Array.isArray(ch.pins) ? ch.pins : [],
    act: ch.act,
    s: ch.s || 'Borrador',
    mode: isWritingMode(ch.mode) ? ch.mode : undefined,
    n: ch.n,
    e: ch.e,
  };
}

export function createEmptyData(): NantoData {
  return {
    p: [],
    cur: 0,
    ch: 0,
    day: new Date().toDateString(),
    base: 0,
    days: [],
    goal: 500,
    size: 20,
    center: false,
    profile: {
      name: '',
      handle: '',
      bio: '',
    },
    x: {
      personajes: [],
      universos: [],
      planificacion: [],
    },
  };
}

export function normalizeNantoData(raw: unknown): NantoData {
  const base = createEmptyData();
  if (!raw || typeof raw !== 'object') return base;

  const obj = raw as Partial<NantoData>;
  const projects: Project[] = Array.isArray(obj.p)
    ? obj.p
        .filter((p): p is Project => Boolean(p && typeof p === 'object'))
        .map((p) => {
          const chapters =
            Array.isArray(p.c) && p.c.length > 0
              ? p.c.map((c, idx) => normalizeChapter(c, idx))
              : [normalizeChapter({ t: 'Capítulo 1', x: '' }, 0)];
          return {
            ...p,
            t: typeof p.t === 'string' ? p.t : 'Sin título',
            k: p.k || 'Novela',
            mode: isWritingMode(p.mode) ? p.mode : undefined,
            c: chapters,
            gl: Array.isArray(p.gl) ? p.gl : [],
            links: Array.isArray(p.links) ? p.links : [],
            w: p.w && typeof p.w === 'object' ? p.w : {},
          };
        })
    : [];

  const cur =
    projects.length > 0
      ? Math.max(0, Math.min(Number(obj.cur) || 0, projects.length - 1))
      : 0;
  const ch =
    projects.length > 0
      ? Math.max(0, Math.min(Number(obj.ch) || 0, projects[cur].c.length - 1))
      : 0;

  const rawX = (obj.x && typeof obj.x === 'object' ? obj.x : {}) as Partial<NantoData['x']>;
  const data: NantoData = {
    p: projects,
    cur,
    ch,
    day: typeof obj.day === 'string' ? obj.day : new Date().toDateString(),
    base: typeof obj.base === 'number' ? obj.base : undefined,
    days: Array.isArray(obj.days) ? obj.days.map(String) : [],
    goal: typeof obj.goal === 'number' && obj.goal > 0 ? obj.goal : 500,
    size: typeof obj.size === 'number' && obj.size >= 14 && obj.size <= 32 ? obj.size : 20,
    center: Boolean(obj.center),
    profile:
      obj.profile && typeof obj.profile === 'object'
        ? {
            name: String(obj.profile.name ?? ''),
            handle: String(obj.profile.handle ?? ''),
            bio: String(obj.profile.bio ?? ''),
            avatar: obj.profile.avatar,
            banner:
              typeof obj.profile.banner === 'string' && obj.profile.banner
                ? obj.profile.banner
                : undefined,
            bannerPreset: obj.profile.bannerPreset,
            avatarFrame: obj.profile.avatarFrame,
            profileOrnament: obj.profile.profileOrnament,
            accentColor: obj.profile.accentColor,
            profileTitle:
              typeof obj.profile.profileTitle === 'string' &&
              obj.profile.profileTitle
                ? obj.profile.profileTitle
                : undefined,
            socialLinks:
              obj.profile.socialLinks &&
              typeof obj.profile.socialLinks === 'object'
                ? obj.profile.socialLinks
                : undefined,
          }
        : base.profile,
    timelineMeta:
      obj.timelineMeta && typeof obj.timelineMeta === 'object'
        ? {
            items: Array.isArray(obj.timelineMeta.items)
              ? obj.timelineMeta.items
              : [],
            connections: Array.isArray(obj.timelineMeta.connections)
              ? obj.timelineMeta.connections
              : [],
            columns: Array.isArray(obj.timelineMeta.columns)
              ? obj.timelineMeta.columns
              : undefined,
            customFields: Array.isArray(obj.timelineMeta.customFields)
              ? obj.timelineMeta.customFields
              : undefined,
            history: Array.isArray(obj.timelineMeta.history)
              ? obj.timelineMeta.history
              : undefined,
            hideTip: Boolean(obj.timelineMeta.hideTip),
          }
        : undefined,
    semanticMapMeta:
      obj.semanticMapMeta && typeof obj.semanticMapMeta === 'object'
        ? {
            nodes: Array.isArray(obj.semanticMapMeta.nodes)
              ? obj.semanticMapMeta.nodes
              : [],
            edges: Array.isArray(obj.semanticMapMeta.edges)
              ? obj.semanticMapMeta.edges
              : [],
            hideTip: Boolean(obj.semanticMapMeta.hideTip),
          }
        : undefined,
    placeMaps: Array.isArray(obj.placeMaps)
      ? obj.placeMaps
          .filter((m) => Boolean(m && typeof m === 'object'))
          .map((m, idx) => ({
            id: typeof m.id === 'string' && m.id ? m.id : `map_${idx + 1}`,
            name: typeof m.name === 'string' && m.name.trim() ? m.name : `Mapa ${idx + 1}`,
            work: typeof m.work === 'string' ? m.work : undefined,
            baseStyle:
              m.baseStyle === 'parchment' ||
              m.baseStyle === 'stellar' ||
              m.baseStyle === 'grid'
                ? m.baseStyle
                : 'topographic',
            image: typeof m.image === 'string' && m.image ? m.image : undefined,
            pins: Array.isArray(m.pins) ? m.pins : [],
            routes: Array.isArray(m.routes) ? m.routes : [],
          }))
      : undefined,
    writingStorycards: Array.isArray(obj.writingStorycards)
      ? obj.writingStorycards
          .filter((c): c is WritingStorycard => Boolean(c && typeof c === 'object'))
          .map((c, idx) => ({
            id: typeof c.id === 'string' && c.id ? c.id : `wcard_${idx + 1}`,
            work: typeof c.work === 'string' ? c.work : '',
            title: typeof c.title === 'string' ? c.title : 'Sin título',
            linkKind: VALID_LINK_KINDS.has(c.linkKind) ? c.linkKind : 'idea',
            linkTarget:
              typeof c.linkTarget === 'string' && c.linkTarget
                ? c.linkTarget
                : undefined,
            couldHappen: typeof c.couldHappen === 'string' ? c.couldHappen : '',
            cannotHappen: typeof c.cannotHappen === 'string' ? c.cannotHappen : '',
            notes: typeof c.notes === 'string' && c.notes ? c.notes : undefined,
            tags: Array.isArray(c.tags)
              ? c.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
              : undefined,
            pinned: Boolean(c.pinned),
            color: typeof c.color === 'string' && c.color ? c.color : undefined,
            createdAt:
              typeof c.createdAt === 'string' && c.createdAt
                ? c.createdAt
                : new Date().toISOString(),
            updatedAt:
              typeof c.updatedAt === 'string' && c.updatedAt
                ? c.updatedAt
                : new Date().toISOString(),
          }))
      : [],
    toolPrefs: obj.toolPrefs ? normalizeToolPrefs(obj.toolPrefs) : undefined,
    x: {
      personajes: Array.isArray(rawX.personajes)
        ? rawX.personajes.map(normalizeCharacter)
        : [],
      universos: Array.isArray(rawX.universos)
        ? (rawX.universos.map(normalizeTuple) as WorldTuple[])
        : [],
      planificacion: Array.isArray(rawX.planificacion)
        ? (rawX.planificacion.map(normalizeTuple) as PlanTuple[])
        : [],
    },
  };

  const todayKey = new Date().toDateString();
  if (data.day !== todayKey || typeof data.base !== 'number') {
    data.day = todayKey;
    data.base = allWordCount(data);
  }

  return data;
}

export function validateBackupJson(text: string): NantoData | null {
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.p)) {
      return null;
    }
    const validProjects = parsed.p.every(
      (p: unknown) =>
        p && typeof p === 'object' && Array.isArray((p as Project).c) && (p as Project).c.length > 0
    );
    if (!validProjects) return null;
    return normalizeNantoData(parsed);
  } catch {
    return null;
  }
}

export interface RepetitionReport {
  totalWords: number;
  totalChars: number;
  sentenceCount: number;
  avgSentenceWords: number;
  frequent: Array<{ word: string; count: number }>;
  consecutive: Array<{ word: string; snippet: string }>;
  nearRepeats: Array<{ word: string; distance: number }>;
  longSentences: Array<{ wordCount: number; preview: string }>;
}

const STOPWORDS = new Set([
  'para', 'como', 'pero', 'más', 'este', 'esta', 'estos', 'estas', 'todo', 'toda',
  'todos', 'todas', 'cuando', 'donde', 'desde', 'hasta', 'entre', 'sobre', 'hacia',
  'porque', 'también', 'aunque', 'mientras', 'entonces', 'luego', 'después', 'antes',
  'ahora', 'siempre', 'nunca', 'nada', 'algo', 'alguien', 'nadie', 'otro', 'otra',
  'otros', 'otras', 'mismo', 'misma', 'solo', 'sólo', 'muy', 'bien', 'aquí', 'allí',
  'ella', 'ellos', 'ellas', 'nosotros', 'ustedes', 'había', 'estaba', 'tenía', 'dijo',
  'como', 'cual', 'quien', 'tiene', 'hacer', 'puede', 'sido', 'eran', 'fueron',
]);

/**
 * Análisis determinista de solo lectura: jamás modifica el texto del usuario.
 */
export function analyzeNarrativeReadOnly(text: string): RepetitionReport {
  const clean = text || '';
  const totalWords = countWords(clean);
  const totalChars = clean.length;

  const tokens = clean.toLowerCase().match(/\p{L}{4,}/gu) || [];
  const freqMap: Record<string, number> = {};
  for (const w of tokens) {
    freqMap[w] = (freqMap[w] || 0) + 1;
  }
  const frequent = Object.entries(freqMap)
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word, count]) => ({ word, count }));

  // Palabras inmediatamente consecutivas (ej. "el el", "había había")
  const consecutive: Array<{ word: string; snippet: string }> = [];
  const consecRegex = /\b(\p{L}{2,})\s+\1\b/giu;
  let match: RegExpExecArray | null;
  while ((match = consecRegex.exec(clean)) !== null && consecutive.length < 10) {
    const start = Math.max(0, match.index - 20);
    const end = Math.min(clean.length, match.index + match[0].length + 20);
    consecutive.push({
      word: match[1].toLowerCase(),
      snippet: clean.slice(start, end).replace(/\s+/g, ' ').trim(),
    });
  }

  // Repeticiones cercanas (palabras de contenido repetidas en una ventana de 12 palabras)
  const nearSeen = new Set<string>();
  const nearRepeats: Array<{ word: string; distance: number }> = [];
  const rawWords = clean.toLowerCase().match(/\p{L}+/gu) || [];
  const lastIndex: Record<string, number> = {};
  rawWords.forEach((w, idx) => {
    if (w.length < 5 || STOPWORDS.has(w)) return;
    if (lastIndex[w] !== undefined) {
      const dist = idx - lastIndex[w];
      if (dist >= 2 && dist <= 12 && !nearSeen.has(w) && nearRepeats.length < 10) {
        nearSeen.add(w);
        nearRepeats.push({ word: w, distance: dist });
      }
    }
    lastIndex[w] = idx;
  });

  // Oraciones largas (> 38 palabras)
  const sentences = clean
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => countWords(s) > 0);
  const sentenceCount = sentences.length;
  const avgSentenceWords =
    sentenceCount > 0 ? Math.round(totalWords / sentenceCount) : 0;
  const longSentences = sentences
    .map((s) => ({
      wordCount: countWords(s),
      preview: s.length > 110 ? `${s.slice(0, 110).trim()}…` : s,
    }))
    .filter((s) => s.wordCount > 38)
    .slice(0, 6);

  return {
    totalWords,
    totalChars,
    sentenceCount,
    avgSentenceWords,
    frequent,
    consecutive,
    nearRepeats,
    longSentences,
  };
}

export function pickAndResizeImage(
  options: { maxSize: number; square?: boolean; quality?: number },
  onDone: (dataUrl: string) => void
): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        if (options.square) {
          const side = Math.min(img.width, img.height);
          canvas.width = options.maxSize;
          canvas.height = options.maxSize;
          ctx.drawImage(
            img,
            (img.width - side) / 2,
            (img.height - side) / 2,
            side,
            side,
            0,
            0,
            options.maxSize,
            options.maxSize
          );
        } else {
          const scale = Math.min(1, options.maxSize / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }

        onDone(canvas.toDataURL('image/jpeg', options.quality ?? 0.78));
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };
  input.click();
}
