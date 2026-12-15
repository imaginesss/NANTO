import React, { useEffect, useRef, useState } from 'react';
import {
  CHAPTER_STATUSES,
  Chapter,
  ChapterBlock,
  EditorTab,
  NantoData,
  PIN_COLORS,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  Project,
  SectionId,
  StickyPin,
  TextAlign,
  WritingMode,
} from '../../types/nanto';
import {
  blocksToPlainText,
  countWords,
  pickAndResizeImage,
} from '../../lib/nantoUtils';
import {
  ConnectionsView,
  GlossaryView,
  ReadView,
  ReviewReadOnlyView,
  StoryView,
  WorldFoldersView,
} from './EditorSubViews';
import { EditorToolbar, ExtraToolbarPanel } from './EditorToolbar';
import { ComicManhwaView } from './ComicManhwaView';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronDown,
  Eye,
  FileText,
  FlaskConical,
  FolderKanban,
  Home,
  LayoutGrid,
  Link2,
  MapPin,
  Menu,
  PenLine,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CanonView,
  DetectiveBoardView,
  WritingLabView,
} from './AdvancedToolsView';
import { ProjectMenuView } from './ProjectMenuView';

interface EditorSectionProps {
  data: NantoData;
  tab: EditorTab;
  saveStatus: string;
  onChangeTab: (tab: EditorTab) => void;
  onUpdateData: (updater: (prev: NantoData) => NantoData) => void;
  onOpenNewProject: () => void;
  onNavigate: (section: SectionId) => void;
  onOpenCharacter?: (name: string) => void;
  onOpenStudio?: (openArtId?: string) => void;
  onEditorFocusChange: (focused: boolean) => void;
}

function useEditorKeyboardOpen(): boolean {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const update = () => {
      setIsOpen(window.innerHeight - viewport.height > 140);
    };

    update();
    viewport.addEventListener('resize', update);
    return () => viewport.removeEventListener('resize', update);
  }, []);

  return isOpen;
}

export const EditorSection: React.FC<EditorSectionProps> = ({
  data,
  tab,
  saveStatus,
  onChangeTab,
  onUpdateData,
  onOpenNewProject,
  onNavigate,
  onOpenCharacter,
  onOpenStudio,
  onEditorFocusChange,
}) => {
  const project = data.p[data.cur];
  const chapter = project?.c[data.ch];

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'Capítulos' | 'Personajes'>(
    'Capítulos'
  );
  const [notesFilter, setNotesFilter] = useState<
    'todas' | 'capitulo' | 'escenas' | 'obra'
  >('todas');
  const [activeBlockIdx, setActiveBlockIdx] = useState(0);
  const [focusedPinIdx, setFocusedPinIdx] = useState<number | null>(null);
  const [extraPanel, setExtraPanel] = useState<ExtraToolbarPanel>('none');
  const [newCharName, setNewCharName] = useState('');
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [findMessage, setFindMessage] = useState('');
  const [findCursor, setFindCursor] = useState(0);
  const [confirmPinDel, setConfirmPinDel] = useState<number | null>(null);
  const [undoStack, setUndoStack] = useState<ChapterBlock[][]>([]);
  const [redoStack, setRedoStack] = useState<ChapterBlock[][]>([]);
  const [isTypingFocused, setIsTypingFocused] = useState(false);

  const keyboardOpen = useEditorKeyboardOpen();
  const hideBackButton = keyboardOpen || isTypingFocused || tab === 'Escribir';

  const [draftIdx, setDraftIdx] = useState<number | null>(null);
  const [draftText, setDraftText] = useState<string>('');
  const flushTimerRef = useRef<number | null>(null);

  const textareaRefs = useRef<Array<HTMLTextAreaElement | null>>([]);
  const blockWrapperRefs = useRef<Array<HTMLDivElement | null>>([]);
  const pinsContainerRef = useRef<HTMLDivElement>(null);
  const editorAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUndoStack([]);
    setRedoStack([]);
    setDraftIdx(null);
    setDraftText('');
    setIsTypingFocused(false);
    setFocusedPinIdx(null);
  }, [data.cur, data.ch]);

  useEffect(() => {
    if (tab !== 'Escribir') {
      setIsTypingFocused(false);
    }
  }, [tab]);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
    };
  }, []);

  const blocks: ChapterBlock[] = chapter?.b?.length
    ? chapter.b
    : [{ t: chapter?.x || '' }];
  const pins: StickyPin[] = chapter?.pins || [];
  const fontSize = data.size || 20;

  useEffect(() => {
    if (tab !== 'Escribir') return;
    textareaRefs.current.forEach((el) => {
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    });
  }, [tab, fontSize, data.cur, data.ch]);

  if (!project || !chapter) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center flex flex-col items-center gap-4">
        <p className="font-headline text-2xl">Crea una obra para empezar.</p>
        <button
          type="button"
          onClick={onOpenNewProject}
          className="px-5 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
        >
          Nueva obra
        </button>
      </div>
    );
  }

  const updateProject = (patch: Partial<Project>) => {
    onUpdateData((prev) => {
      const nextProjects = [...prev.p];
      nextProjects[prev.cur] = {
        ...nextProjects[prev.cur],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return { ...prev, p: nextProjects };
    });
  };

  const updateChapter = (patch: Partial<Chapter>) => {
    onUpdateData((prev) => {
      const nextProjects = [...prev.p];
      const curProj = nextProjects[prev.cur];
      const nextChapters = [...curProj.c];
      nextChapters[prev.ch] = {
        ...nextChapters[prev.ch],
        ...patch,
      };
      nextProjects[prev.cur] = {
        ...curProj,
        c: nextChapters,
        updatedAt: new Date().toISOString(),
      };
      return { ...prev, p: nextProjects };
    });
  };

  const setBlocks = (
    nextBlocks: ChapterBlock[],
    focusIdx?: number,
    recordHistory = true
  ) => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    setDraftIdx(null);

    const safe = nextBlocks.length > 0 ? nextBlocks : [{ t: '' }];
    if (recordHistory) {
      const snapshot = blocks.map((b) => ({ ...b }));
      setUndoStack((prev) => [...prev.slice(-39), snapshot]);
      setRedoStack([]);
    }
    updateChapter({
      b: safe,
      x: blocksToPlainText(safe),
    });
    if (typeof focusIdx === 'number') {
      const clamped = Math.max(0, Math.min(focusIdx, safe.length - 1));
      setActiveBlockIdx(clamped);
      setTimeout(() => {
        const ta = textareaRefs.current[clamped];
        if (ta) {
          ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
        }
      }, 15);
    }
  };

  const flushDraft = (targetIdx?: number, nextOverride?: string) => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const idxToFlush = typeof targetIdx === 'number' ? targetIdx : draftIdx;
    if (idxToFlush === null || !blocks[idxToFlush]) {
      setDraftIdx(null);
      return;
    }
    const valToFlush =
      typeof nextOverride === 'string' ? nextOverride : draftText;
    if ((blocks[idxToFlush].t || '') === valToFlush) {
      setDraftIdx(null);
      return;
    }
    const next = blocks.map((b, i) =>
      i === idxToFlush ? { ...b, t: valToFlush } : b
    );
    setBlocks(next, undefined, true);
  };

  const getCurrentBlocksWithDraft = (): ChapterBlock[] => {
    if (draftIdx === null || !blocks[draftIdx]) return blocks;
    return blocks.map((b, i) => (i === draftIdx ? { ...b, t: draftText } : b));
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    const currentSnapshot = getCurrentBlocksWithDraft().map((b) => ({ ...b }));
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-39), currentSnapshot]);
    setBlocks(prevSnapshot, activeBlockIdx, false);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const nextSnapshot = redoStack[redoStack.length - 1];
    const currentSnapshot = getCurrentBlocksWithDraft().map((b) => ({ ...b }));
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-39), currentSnapshot]);
    setBlocks(nextSnapshot, activeBlockIdx, false);
  };

  const insertBlock = (block: ChapterBlock) => {
    const currentBlocks = getCurrentBlocksWithDraft();
    setExtraPanel('none');
    const safeIdx = Math.min(activeBlockIdx, currentBlocks.length - 1);
    const cur = currentBlocks[safeIdx];
    const next = [...currentBlocks];
    if (cur && !cur.w && !cur.img && !(cur.t || '').trim()) {
      next[safeIdx] = block;
      setBlocks(next, block.img ? undefined : safeIdx);
    } else {
      const insertAt = safeIdx + 1;
      next.splice(insertAt, 0, block);
      setBlocks(next, block.img ? undefined : insertAt);
    }
  };

  const wrapSelection = (before: string, after = '') => {
    const currentBlocks = getCurrentBlocksWithDraft();
    const safeIdx = Math.min(activeBlockIdx, currentBlocks.length - 1);
    const ta = textareaRefs.current[safeIdx];
    const block = currentBlocks[safeIdx];
    if (!ta || !block || block.img) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const val = block.t || '';
    const selected = val.slice(start, end);
    const nextVal =
      val.slice(0, start) + before + selected + after + val.slice(end);
    const nextBlocks = [...currentBlocks];
    nextBlocks[safeIdx] = { ...block, t: nextVal };
    setBlocks(nextBlocks);
    setTimeout(() => {
      ta.focus();
      const cursor =
        after && !selected
          ? start + before.length
          : start + before.length + selected.length + after.length;
      ta.setSelectionRange(cursor, cursor);
    }, 10);
  };

  const styleActiveBlock = (fn: (b: ChapterBlock) => ChapterBlock) => {
    const currentBlocks = getCurrentBlocksWithDraft();
    const safeIdx = Math.min(activeBlockIdx, currentBlocks.length - 1);
    const block = currentBlocks[safeIdx];
    if (!block || block.img) return;
    const next = [...currentBlocks];
    next[safeIdx] = fn(block);
    setBlocks(next, safeIdx);
  };

  const addPin = () => {
    const rect = pinsContainerRef.current?.getBoundingClientRect();
    const y = rect
      ? Math.max(
          0,
          Math.min(
            Math.max(0, rect.height - 60),
            window.innerHeight / 3 - rect.top
          )
        )
      : 20;
    const nextPins = [...pins, { x: 16, y, c: PIN_COLORS[0], t: '' }];
    setFocusedPinIdx(nextPins.length - 1);
    updateChapter({ pins: nextPins });
  };

  const updatePin = (idx: number, patch: Partial<StickyPin>) => {
    const next = pins.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    updateChapter({ pins: next });
  };

  const convertPinToBlock = (pinText: string) => {
    const clean = pinText.trim();
    if (!clean) return;
    insertBlock({ t: clean });
  };

  const startDragPin = (
    e: React.PointerEvent<HTMLDivElement>,
    idx: number,
    boxEl: HTMLDivElement | null
  ) => {
    const container = pinsContainerRef.current;
    if (!container || !boxEl) return;
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const r = container.getBoundingClientRect();
    const b = boxEl.getBoundingClientRect();
    const dx = e.clientX - b.left;
    const dy = e.clientY - b.top;

    let latestX = pins[idx].x;
    let latestY = pins[idx].y;

    const onMove = (ev: PointerEvent) => {
      latestX = Math.max(
        0,
        Math.min(
          100 - (b.width / r.width) * 100,
          ((ev.clientX - r.left - dx) / r.width) * 100
        )
      );
      latestY = Math.max(0, ev.clientY - r.top - dy);
      boxEl.style.left = `${latestX}%`;
      boxEl.style.top = `${latestY}px`;
    };

    const onUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
      updatePin(idx, { x: latestX, y: latestY });
    };

    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
  };

  const handleImportChapters = (markdown: string): number => {
    const parts = markdown.split(/^(?=# )/m).filter((s) => s.trim());
    if (!parts.length) return 0;
    const imported: Chapter[] = parts.map((chunk) => {
      const m = chunk.match(/^# (.*)\n?/);
      const title = m ? m[1].trim() : '';
      const body = chunk.slice(m ? m[0].length : 0).trim();
      return {
        t: title,
        x: body,
        b: [{ t: body }],
        pins: [],
        s: 'Borrador',
      };
    });
    updateProject({ c: [...project.c, ...imported] });
    return imported.length;
  };

  const characterNames = data.x.personajes
    .map((c) => c.v?.Nombre)
    .filter((v): v is string => Boolean(v && v.trim()));

  const totalProjectWords = project.c.reduce(
    (sum, ch) => sum + countWords(ch.x),
    0
  );

  const findHits = () => {
    const currentBlocks = getCurrentBlocksWithDraft();
    return findQuery
      ? currentBlocks
          .map((b, i) => ({ b, i }))
          .filter(({ b }) =>
            (b.t || '').toLowerCase().includes(findQuery.toLowerCase())
          )
      : [];
  };

  const handleFindNext = () => {
    const hits = findHits();
    setFindMessage(
      `${hits.length} ${hits.length === 1 ? 'párrafo' : 'párrafos'} con coincidencias`
    );
    if (!hits.length) return;
    const { b, i } = hits[findCursor % hits.length];
    setFindCursor((c) => c + 1);
    const ta = textareaRefs.current[i];
    if (ta) {
      const pos = (b.t || '').toLowerCase().indexOf(findQuery.toLowerCase());
      ta.focus();
      ta.setSelectionRange(pos, pos + findQuery.length);
    }
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    const currentBlocks = getCurrentBlocksWithDraft();
    const next = currentBlocks.map((b) =>
      b.t ? { ...b, t: b.t.split(findQuery).join(replaceQuery) } : b
    );
    setBlocks(next);
    setFindMessage('Reemplazado (distingue mayúsculas).');
  };

  useEffect(() => {
    if (tab !== 'Escribir') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        wrapSelection('**', '**');
      } else if (key === 'i') {
        e.preventDefault();
        wrapSelection('_', '_');
      } else if (key === 'f') {
        e.preventDefault();
        setExtraPanel((p) => (p === 'find' ? 'none' : 'find'));
      } else if (key === 'z' && !e.shiftKey && undoStack.length > 0) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((key === 'z' && e.shiftKey) || key === 'y') &&
        redoStack.length > 0
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    tab,
    undoStack.length,
    redoStack.length,
    activeBlockIdx,
    blocks,
    draftIdx,
    draftText,
  ]);

  const moveBlockAt = (blockIdx: number, dir: -1 | 1) => {
    const currentBlocks = getCurrentBlocksWithDraft();
    const targetIdx = blockIdx + dir;
    if (targetIdx < 0 || targetIdx >= currentBlocks.length) return;
    const next = [...currentBlocks];
    const [moved] = next.splice(blockIdx, 1);
    next.splice(targetIdx, 0, moved);
    setBlocks(next, moved.img ? undefined : targetIdx);
    if (moved.img) setActiveBlockIdx(targetIdx);
  };

  const handleMoveBlock = (dir: -1 | 1) => {
    const currentBlocks = getCurrentBlocksWithDraft();
    const safeIdx = Math.min(activeBlockIdx, currentBlocks.length - 1);
    moveBlockAt(safeIdx, dir);
  };

  const cycleBlockSpeaker = (blockIdx: number, currentSpeaker?: string) => {
    const currentBlocks = getCurrentBlocksWithDraft();
    const target = currentBlocks[blockIdx];
    if (!target) return;
    const pool =
      characterNames.length > 0
        ? characterNames
        : ['Narrador', 'Personaje 1', 'Personaje 2'];
    const curIdx = currentSpeaker ? pool.indexOf(currentSpeaker) : -1;
    const nextSpeaker = pool[(curIdx + 1) % pool.length];
    const next = currentBlocks.map((b, idx) =>
      idx === blockIdx ? { ...b, w: nextSpeaker } : b
    );
    setBlocks(next, blockIdx);
  };

  const handleDuplicateBlock = () => {
    const currentBlocks = getCurrentBlocksWithDraft();
    const safeIdx = Math.min(activeBlockIdx, currentBlocks.length - 1);
    const source = currentBlocks[safeIdx];
    if (!source) return;
    const next = [...currentBlocks];
    next.splice(safeIdx + 1, 0, { ...source });
    setBlocks(next, source.img ? undefined : safeIdx + 1);
  };

  const handleToggleHeading = (level: 1 | 2) => {
    const prefix = level === 1 ? '# ' : '## ';
    styleActiveBlock((b) => {
      const text = b.t || '';
      if (text.startsWith(prefix)) {
        return { ...b, t: text.slice(prefix.length) };
      }
      const stripped = text.replace(/^#{1,2}\s+/, '');
      return { ...b, t: `${prefix}${stripped}` };
    });
  };

  const handleToggleBlockquote = () => {
    styleActiveBlock((b) => {
      const text = b.t || '';
      return {
        ...b,
        t: text.startsWith('> ') ? text.slice(2) : `> ${text}`,
      };
    });
  };

  const handleCopyChapter = () => {
    flushDraft();
    const full = `${chapter.t || 'Capítulo'}\n\n${chapter.x || ''}`;
    void navigator.clipboard?.writeText(full);
  };

  const getSlugName = () =>
    (chapter.t || project.t || 'capitulo')
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñ]+/gi, '-')
      .replace(/^-|-$/g, '') || 'capitulo';

  const handleExportChapterTxt = () => {
    flushDraft();
    const full = `${project.t || 'Obra'} — ${chapter.t || 'Capítulo'}\n\n${
      chapter.x || ''
    }`;
    const blob = new Blob([full], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${getSlugName()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = () => {
    flushDraft();
    const currentBlocks = getCurrentBlocksWithDraft();
    const safeIdx = Math.min(activeBlockIdx, currentBlocks.length - 1);
    const activeBlock = currentBlocks[safeIdx];

    const triggerDownload = (dataUrl: string) => {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${getSlugName()}.png`;
      a.click();
    };

    if (activeBlock?.img) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 800;
        canvas.height = img.naturalHeight || 800;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        triggerDownload(canvas.toDataURL('image/png'));
      };
      img.src = activeBlock.img;
      return;
    }

    const formattedSegments = currentBlocks
      .map((b) => {
        if (b.img) return '[Imagen insertada]';
        const raw = (b.t || '').trim();
        if (!raw) return '';
        return b.w ? `${b.w}: ${raw}` : raw;
      })
      .filter(Boolean)
      .join('\n\n');

    const bodyText =
      formattedSegments || (chapter.x || '').trim() || 'Capítulo vacío.';

    const width = 1080;
    const padding = 72;
    const lineHeight = 38;
    const headerHeight = 148;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.font = '24px Georgia, serif';
    const wrappedLines: string[] = [];

    for (const para of bodyText.split('\n')) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) {
        wrappedLines.push('');
        continue;
      }
      let line = '';
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (ctx.measureText(candidate).width > width - padding * 2) {
          wrappedLines.push(line);
          line = word;
        } else {
          line = candidate;
        }
      }
      if (line) wrappedLines.push(line);
    }

    canvas.width = width;
    canvas.height = Math.max(
      480,
      headerHeight + wrappedLines.length * lineHeight + padding * 1.5
    );

    ctx.fillStyle = '#14120E';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#E6B84C';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(chapter.t || project.t || 'Capítulo', padding, padding + 10);

    ctx.fillStyle = '#A8A29E';
    ctx.font = '18px sans-serif';
    ctx.fillText(
      `${project.t || 'Obra'} · Capítulo ${data.ch + 1}`,
      padding,
      padding + 44
    );

    ctx.fillStyle = '#F5F5F4';
    ctx.font = '24px Georgia, serif';
    let y = headerHeight + 16;
    for (const line of wrappedLines) {
      ctx.fillText(line, padding, y);
      y += lineHeight;
    }

    triggerDownload(canvas.toDataURL('image/png'));
  };

  const handleCreateChapterFromDrawer = () => {
    flushDraft();
    const nextIdx = project.c.length;
    onUpdateData((prev) => {
      const nextP = [...prev.p];
      const cur = nextP[prev.cur];
      nextP[prev.cur] = {
        ...cur,
        c: [
          ...cur.c,
          {
            t: `Capítulo ${nextIdx + 1}`,
            x: '',
            b: [{ t: '' }],
            pins: [],
            s: 'Borrador',
          },
        ],
      };
      return { ...prev, p: nextP, ch: nextIdx };
    });
    setDrawerOpen(false);
    onChangeTab('Escribir');
  };

  return (
    <div
      ref={editorAreaRef}
      className="max-w-4xl w-full mx-auto flex flex-col gap-5"
    >
      {/* Cajón lateral desplegable */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Cerrar menú de obra"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
          />

          <aside className="relative z-10 w-[82vw] max-w-sm h-full overflow-y-auto bg-light-surface-container-low dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
              <h2 className="font-headline text-2xl font-semibold truncate">
                {project.t || 'Sin título'}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Cerrar"
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  flushDraft();
                  setDrawerOpen(false);
                  onNavigate('inicio');
                }}
                className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold"
              >
                <Home className="w-4 h-4" />
                <span>Inicio</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  flushDraft();
                  onChangeTab('Capítulos');
                  setDrawerOpen(false);
                }}
                className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold"
              >
                <BookOpen className="w-4 h-4" />
                <span>Capítulos</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  flushDraft();
                  setDrawerOpen(false);
                  onChangeTab('Obra');
                }}
                className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold"
              >
                <FolderKanban className="w-4 h-4" />
                <span>Proyecto</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                flushDraft();
                setDrawerOpen(false);
                onChangeTab('Leer');
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-95 transition-opacity"
            >
              <Eye className="w-4 h-4" />
              <span>Modo lectura</span>
            </button>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-xs">
              {(['Capítulos', 'Personajes'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setDrawerTab(item)}
                  className={`py-1.5 rounded-lg font-medium transition-colors ${
                    drawerTab === item
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            {drawerTab === 'Capítulos' && (
              <div className="flex flex-col gap-2">
                {project.c.map((ch, idx) => {
                  const wordsK = (countWords(ch.x) / 1000).toFixed(1);
                  const active = idx === data.ch;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        flushDraft();
                        onUpdateData((prev) => ({ ...prev, ch: idx }));
                        onChangeTab('Escribir');
                        setDrawerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left text-xs transition-colors ${
                        active
                          ? 'border-accent-gold bg-accent-gold/15 font-semibold'
                          : 'border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface dark:bg-dark-surface hover:border-accent-gold'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="font-mono">{idx + 1}</span>
                        <span className="truncate">
                          {ch.t || 'Sin título'}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] opacity-75 shrink-0">
                        {wordsK}k
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={handleCreateChapterFromDrawer}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:border-accent-gold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuevo capítulo</span>
                </button>
              </div>
            )}

            {drawerTab === 'Personajes' && (
              <div className="flex flex-col gap-2">
                {characterNames.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">
                    Aún no hay personajes registrados.
                  </p>
                ) : (
                  characterNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onOpenCharacter
                          ? onOpenCharacter(name)
                          : onNavigate('personajes');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold"
                    >
                      {name}
                    </button>
                  ))
                )}
              </div>
            )}

            <div className="pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-2.5">
              <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Este universo
              </span>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    flushDraft();
                    setDrawerOpen(false);
                    onChangeTab('Conexiones');
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface font-medium hover:border-accent-gold transition-colors"
                >
                  <Link2 className="w-4 h-4" />
                  <span className="text-center leading-tight">
                    Conexiones y grupos
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    flushDraft();
                    setDrawerOpen(false);
                    onChangeTab('Glosario');
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface font-medium hover:border-accent-gold transition-colors"
                >
                  <BookOpen className="w-4 h-4" />
                  <span className="text-center leading-tight">Glosario</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    flushDraft();
                    setDrawerOpen(false);
                    onNavigate('universos');
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface font-medium hover:border-accent-gold transition-colors"
                >
                  <MapPin className="w-4 h-4" />
                  <span className="text-center leading-tight">Lugares</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    flushDraft();
                    setDrawerOpen(false);
                    onChangeTab('Notas');
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface font-medium hover:border-accent-gold transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  <span className="text-center leading-tight">Notas</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    flushDraft();
                    setDrawerOpen(false);
                    onNavigate('planificacion');
                  }}
                  className="col-span-2 flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface font-medium hover:border-accent-gold transition-colors"
                >
                  <Calendar className="w-4 h-4 text-accent-gold shrink-0" />
                  <span>Eventos</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    flushDraft();
                    setDrawerOpen(false);
                    onChangeTab('Canon');
                  }}
                  className="col-span-2 flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface font-medium hover:border-accent-gold transition-colors"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Especies</span>
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-2">
              <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Herramientas avanzadas
              </span>

              <div className="grid grid-cols-1 gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    flushDraft();
                    setDrawerOpen(false);
                    onNavigate('ia');
                  }}
                  className="w-full inline-flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-accent-gold/70 bg-accent-gold/15 font-semibold hover:bg-accent-gold/25 transition-colors text-left"
                >
                  <Sparkles className="w-4 h-4 text-accent-gold shrink-0" />
                  <span>Centro de IA</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    flushDraft();
                    setDrawerOpen(false);
                    onChangeTab('Canon');
                  }}
                  className="w-full inline-flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface font-medium hover:border-accent-gold text-left"
                >
                  <Sparkles className="w-4 h-4 text-accent-gold shrink-0" />
                  <span>Sistema Canon</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    flushDraft();
                    setDrawerOpen(false);
                    onChangeTab('Detective');
                  }}
                  className="w-full inline-flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface font-medium hover:border-accent-gold text-left"
                >
                  <Search className="w-4 h-4 text-accent-gold shrink-0" />
                  <span>Modo detective</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    flushDraft();
                    setDrawerOpen(false);
                    onChangeTab('Laboratorio');
                  }}
                  className="w-full inline-flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface font-medium hover:border-accent-gold text-left"
                >
                  <FlaskConical className="w-4 h-4 text-accent-gold shrink-0" />
                  <span>Laboratorio</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Cabecera superior */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              flushDraft();
              setDrawerOpen(true);
            }}
            aria-label="Abrir menú lateral"
            className="w-9 h-9 rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low inline-flex items-center justify-center hover:border-accent-gold transition-colors shrink-0"
          >
            <Menu className="w-4 h-4" strokeWidth={2} />
          </button>

          {!hideBackButton && (
            <button
              type="button"
              onClick={() => {
                flushDraft();
                setIsTypingFocused(false);
                onEditorFocusChange(false);
                onNavigate('biblioteca');
              }}
              aria-label="Retroceder"
              title="Retroceder"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low text-xs sm:text-sm font-medium hover:border-accent-gold transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
              <span>Atrás</span>
            </button>
          )}

          {data.p.length > 0 && (
            <div className="relative inline-flex items-center max-w-[12rem] sm:max-w-[16rem]">
              <select
                aria-label="Seleccionar obra"
                value={data.cur}
                onChange={(e) => {
                  flushDraft();
                  const nextIdx = Math.max(
                    0,
                    Math.min(Number(e.target.value), data.p.length - 1)
                  );
                  onUpdateData((prev) => ({
                    ...prev,
                    cur: nextIdx,
                    ch: 0,
                  }));
                }}
                className="appearance-none w-full pl-3 pr-8 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low text-xs sm:text-sm font-medium text-light-on-surface dark:text-dark-on-surface outline-none focus:border-accent-gold truncate cursor-pointer"
              >
                {data.p.map((proj, idx) => (
                  <option key={proj.id || idx} value={idx}>
                    {proj.t?.trim() ? proj.t : `Obra ${idx + 1}`}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                strokeWidth={1.75}
              />
            </div>
          )}

          {tab === 'Menú' && (
            <button
              type="button"
              onClick={() => onChangeTab('Escribir')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium hover:border-accent-gold"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cerrar menú</span>
            </button>
          )}
        </div>

        {tab !== 'Escribir' && tab !== 'Menú' && (
          <button
            type="button"
            onClick={() => onChangeTab('Escribir')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <PenLine className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Volver a escribir</span>
          </button>
        )}

        {tab === 'Escribir' && (() => {
          const activeMode: WritingMode =
            chapter.mode ||
            project.mode ||
            (project.k === 'Manga / Cómic' ? 'manhwa_imagen' : 'texto');
          return (
            <div
              role="tablist"
              aria-label="Modo de edición del capítulo"
              className="inline-flex gap-0.5 p-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-[11px]"
            >
              {(
                [
                  ['texto', 'Texto'],
                  ['manhwa_texto', 'Manhwa texto'],
                  ['manhwa_imagen', 'Manhwa visual'],
                ] as const
              ).map(([mId, label]) => (
                <button
                  key={mId}
                  type="button"
                  role="tab"
                  aria-selected={activeMode === mId}
                  onClick={() => {
                    flushDraft();
                    updateChapter({ mode: mId });
                  }}
                  className={`px-3 py-1 rounded-full font-medium whitespace-nowrap transition-colors ${
                    activeMode === mId
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-light-on-surface'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          );
        })()}
      </div>

      {/* MENÚ DE LA OBRA */}
      {tab === 'Menú' && (
        <ProjectMenuView
          data={data}
          project={project}
          activeChapterIdx={data.ch}
          onChangeTab={onChangeTab}
          onSelectChapter={(chapterIdx) =>
            onUpdateData((prev) => ({
              ...prev,
              ch: Math.max(0, Math.min(chapterIdx, project.c.length - 1)),
            }))
          }
          onSelectProject={(projectIdx) =>
            onUpdateData((prev) => ({
              ...prev,
              cur: Math.max(0, Math.min(projectIdx, prev.p.length - 1)),
              ch: 0,
            }))
          }
          onNavigate={onNavigate}
          onOpenStudio={onOpenStudio}
        />
      )}

      {/* ESCRIBIR — MODO CÓMIC / MANHWA DUAL */}
      {tab === 'Escribir' &&
        (chapter.mode ||
          project.mode ||
          (project.k === 'Manga / Cómic' ? 'manhwa_imagen' : 'texto')) !==
          'texto' && (
          <ComicManhwaView
            mode={
              (chapter.mode ||
                project.mode ||
                (project.k === 'Manga / Cómic'
                  ? 'manhwa_imagen'
                  : 'texto')) as 'manhwa_texto' | 'manhwa_imagen'
            }
            blocks={blocks}
            characters={data.x.personajes}
            chapterTitle={chapter.t}
            onChangeChapterTitle={(t) => updateChapter({ t })}
            onChangeBlocks={(next) => setBlocks(next)}
            onOpenStudioForNewPanel={() =>
              onOpenStudio ? onOpenStudio() : onNavigate('comunidad')
            }
            onOpenStudioForArt={
              onOpenStudio ? (artId) => onOpenStudio(artId) : undefined
            }
            onOpenRead={() => onChangeTab('Leer')}
          />
        )}

      {/* ESCRIBIR (EDITOR POR BLOQUES + POST-ITS) */}
      {tab === 'Escribir' &&
        (chapter.mode ||
          project.mode ||
          (project.k === 'Manga / Cómic' ? 'manhwa_imagen' : 'texto')) ===
          'texto' && (
          <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full pb-64 sm:pb-56">
            <div className="text-center rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/75 dark:bg-dark-surface-container-low/75 px-5 py-4 shadow-xs">
              <h2 className="font-headline text-3xl sm:text-4xl font-medium">
                {chapter.t || 'Sin título'}
              </h2>
              <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                Capítulo {data.ch + 1} · {chapter.s || 'Borrador'}
              </p>
            </div>

            <div
              className="relative min-h-[44vh] rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/65 dark:bg-dark-surface-container-low/65 p-5 sm:p-8 shadow-xs"
              ref={pinsContainerRef}
            >
              <div className="flex flex-col gap-4">
                {blocks.map((block, i) => {
                  if (block.img) {
                    return (
                      <div
                        key={i}
                        ref={(el) => {
                          blockWrapperRefs.current[i] = el;
                        }}
                        className="flex flex-col items-center gap-2 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface/70 dark:bg-dark-surface/70 p-3"
                      >
                        <img
                          src={block.img}
                          alt="Imagen del capítulo"
                          className="max-w-full rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = blocks.filter((_, idx) => idx !== i);
                            setBlocks(next.length ? next : [{ t: '' }]);
                          }}
                          className="px-3 py-1 rounded-full text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-light-on-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60"
                        >
                          Quitar imagen
                        </button>
                      </div>
                    );
                  }

                  const isEditingThis = draftIdx === i;
                  const displayValue = isEditingThis
                    ? draftText
                    : block.t || '';

                  return (
                    <div
                      key={i}
                      ref={(el) => {
                        blockWrapperRefs.current[i] = el;
                      }}
                      className={
                        block.w
                          ? 'pl-3.5 py-1.5 rounded-2xl bg-light-surface/70 dark:bg-dark-surface/70 border-l-2 border-accent-gold'
                          : ''
                      }
                    >
                      {(activeBlockIdx === i || Boolean(block.w)) && (
                        <div className="flex items-center justify-between gap-2 mb-1 text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {block.w && (
                              <span className="font-semibold text-light-on-surface dark:text-accent-gold truncate">
                                {block.w}
                              </span>
                            )}
                            {characterNames.length > 0 && (
                              <button
                                type="button"
                                onClick={() => cycleBlockSpeaker(i, block.w)}
                                className="px-2 py-0.5 rounded-full border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold transition-colors"
                              >
                                Cambiar voz
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={i === 0}
                              onClick={() => moveBlockAt(i, -1)}
                              aria-label="Subir bloque"
                              className="px-2 py-0.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low disabled:opacity-35 hover:border-accent-gold"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={i === blocks.length - 1}
                              onClick={() => moveBlockAt(i, 1)}
                              aria-label="Bajar bloque"
                              className="px-2 py-0.5 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low disabled:opacity-35 hover:border-accent-gold"
                            >
                              ↓
                            </button>
                          </div>
                        </div>
                      )}

                      <textarea
                        ref={(el) => {
                          textareaRefs.current[i] = el;
                        }}
                        rows={1}
                        value={displayValue}
                        placeholder={
                          block.w ? 'Escribe lo que dice…' : 'Escribe aquí…'
                        }
                        style={{
                          fontSize: `${fontSize}px`,
                          lineHeight: 1.65,
                          textAlign: block.al || 'left',
                          textIndent: block.ind ? '2em' : '0',
                        }}
                        onFocus={(e) => {
                          const el = e.currentTarget;
                          setActiveBlockIdx(i);
                          setDraftIdx(i);
                          setDraftText(block.t || '');
                          setIsTypingFocused(true);
                          onEditorFocusChange(true);

                          window.setTimeout(() => {
                            el.scrollIntoView({
                              block: 'nearest',
                              behavior: 'auto',
                            });
                          }, 120);
                        }}
                        onBlur={() => {
                          flushDraft(
                            i,
                            draftIdx === i ? draftText : block.t || ''
                          );
                          setIsTypingFocused(false);
                          onEditorFocusChange(false);
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          const el = e.currentTarget;
                          setDraftIdx(i);
                          setDraftText(val);

                          el.style.height = 'auto';
                          el.style.height = `${el.scrollHeight}px`;

                          el.scrollIntoView({
                            block: 'nearest',
                            behavior: 'auto',
                          });

                          if (flushTimerRef.current !== null) {
                            window.clearTimeout(flushTimerRef.current);
                          }
                          flushTimerRef.current = window.setTimeout(() => {
                            flushDraft(i, val);
                          }, 450);
                        }}
                        className="w-full bg-transparent border-0 p-0 resize-none overflow-hidden font-headline focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="absolute inset-0 pointer-events-none">
                {pins.map((pin, idx) => {
                  const isFront = focusedPinIdx === idx;
                  const clampedX = Math.max(0, Math.min(pin.x ?? 10, 58));

                  return (
                    <div
                      key={idx}
                      onPointerDown={() => setFocusedPinIdx(idx)}
                      style={{
                        left: `${clampedX}%`,
                        top: `${Math.max(0, pin.y ?? 20)}px`,
                        backgroundColor: pin.c,
                        zIndex: isFront ? 20 : 10,
                      }}
                      className={`absolute pointer-events-auto rounded-2xl shadow-md text-[#1F1C14] border border-black/15 transition-shadow ${
                        pin.min ? 'w-11' : 'w-48 sm:w-52'
                      }`}
                    >
                      <div
                        style={{ touchAction: 'none' }}
                        onPointerDown={(e) => {
                          setFocusedPinIdx(idx);
                          startDragPin(
                            e,
                            idx,
                            e.currentTarget.parentElement as HTMLDivElement
                          );
                        }}
                        className="cursor-grab active:cursor-grabbing flex items-center justify-between px-2.5 py-1 text-xs select-none opacity-75 border-b border-black/10"
                        title="Arrastrar nota"
                      >
                        <span>⠿ Nota</span>
                        {pin.min && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updatePin(idx, { min: false });
                            }}
                            className="px-1 font-semibold"
                            title="Expandir"
                          >
                            ▢
                          </button>
                        )}
                      </div>

                      {!pin.min && (
                        <>
                          <textarea
                            rows={3}
                            value={pin.t}
                            placeholder="Anota una idea, escena o diálogo…"
                            onFocus={() => setFocusedPinIdx(idx)}
                            onChange={(e) =>
                              updatePin(idx, { t: e.target.value })
                            }
                            className="w-full bg-transparent border-0 px-2.5 py-1.5 text-xs leading-relaxed text-[#1F1C14] placeholder-black/45 resize-none focus:outline-none"
                          />

                          <div className="flex items-center gap-1.5 px-2.5 pb-2 justify-between">
                            {PIN_COLORS.map((color) => {
                              const selected = pin.c === color;
                              return (
                                <button
                                  key={color}
                                  type="button"
                                  aria-label="Cambiar color de nota"
                                  onClick={() => updatePin(idx, { c: color })}
                                  style={{ backgroundColor: color }}
                                  className={`w-4 h-4 rounded-full border transition-transform ${
                                    selected
                                      ? 'border-black scale-110 ring-1 ring-black/40'
                                      : 'border-black/25'
                                  }`}
                                />
                              );
                            })}
                          </div>
                        </>
                      )}

                      <div className="flex items-center justify-between gap-1 px-2 pb-1.5 pt-0.5 text-[11px]">
                        <div className="flex items-center gap-1">
                          {!pin.min && (
                            <button
                              type="button"
                              onClick={() => updatePin(idx, { min: true })}
                              className="px-1.5 py-0.5 rounded hover:bg-black/10"
                              title="Minimizar"
                            >
                              —
                            </button>
                          )}
                          {!pin.min && pin.t.trim().length > 0 && (
                            <button
                              type="button"
                              onClick={() => convertPinToBlock(pin.t)}
                              className="px-2 py-0.5 rounded-full bg-black/10 hover:bg-black/20 font-medium"
                              title="Insertar como bloque en el capítulo"
                            >
                              + Texto
                            </button>
                          )}
                        </div>

                        {!pin.min && (
                          <button
                            type="button"
                            onClick={() => {
                              if (pin.t && confirmPinDel !== idx) {
                                setConfirmPinDel(idx);
                                return;
                              }
                              setConfirmPinDel(null);
                              updateChapter({
                                pins: pins.filter((_, i) => i !== idx),
                              });
                            }}
                            onBlur={() => {
                              if (confirmPinDel === idx) setConfirmPinDel(null);
                            }}
                            className={`px-2 py-0.5 rounded-full font-medium ${
                              confirmPinDel === idx
                                ? 'bg-red-600 text-white'
                                : 'hover:bg-black/10'
                            }`}
                          >
                            {confirmPinDel === idx ? '¿Borrar?' : '✕'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <EditorToolbar
              anchorRef={editorAreaRef}
              activeBlock={
                getCurrentBlocksWithDraft()[
                  Math.min(
                    activeBlockIdx,
                    getCurrentBlocksWithDraft().length - 1
                  )
                ]
              }
              activeBlockIdx={Math.min(
                activeBlockIdx,
                getCurrentBlocksWithDraft().length - 1
              )}
              blockCount={getCurrentBlocksWithDraft().length}
              fontSize={fontSize}
              centerMode={Boolean(data.center)}
              canUndo={undoStack.length > 0}
              canRedo={redoStack.length > 0}
              extraPanel={extraPanel}
              wordCount={countWords(chapter.x)}
              charCount={chapter.x.length}
              saveStatus={saveStatus}
              characterNames={characterNames}
              newCharName={newCharName}
              findQuery={findQuery}
              replaceQuery={replaceQuery}
              findMessage={findMessage}
              onChangeExtraPanel={setExtraPanel}
              onChangeNewCharName={setNewCharName}
              onCreateAndUseChar={() => {
                const v = newCharName.trim();
                if (!v) return;
                onUpdateData((prev) => ({
                  ...prev,
                  x: {
                    ...prev.x,
                    personajes: [
                      ...prev.x.personajes,
                      { on: ['Nombre'], v: { Nombre: v } },
                    ],
                  },
                }));
                setNewCharName('');
                insertBlock({ w: v, t: '' });
              }}
              onInsertDialogue={(name) => insertBlock({ w: name, t: '' })}
              onInsertNarrator={() => insertBlock({ t: '—' })}
              onInsertParagraph={() => insertBlock({ t: '' })}
              onInsertSeparator={() => insertBlock({ t: '◇', al: 'center' })}
              onInsertImage={() =>
                pickAndResizeImage({ maxSize: 700, quality: 0.75 }, (src) =>
                  insertBlock({ img: src })
                )
              }
              onAddPin={addPin}
              onDuplicateBlock={handleDuplicateBlock}
              onMoveBlock={handleMoveBlock}
              onRemoveBlock={() => {
                const currentBlocks = getCurrentBlocksWithDraft();
                const safeIdx = Math.min(
                  activeBlockIdx,
                  currentBlocks.length - 1
                );
                const b = currentBlocks[safeIdx];
                if (!b) return;
                if (b.w) {
                  const next = [...currentBlocks];
                  const copy = { ...b };
                  delete copy.w;
                  next[safeIdx] = copy;
                  setBlocks(next, safeIdx);
                } else if (currentBlocks.length > 1) {
                  const next = currentBlocks.filter((_, i) => i !== safeIdx);
                  setBlocks(next, Math.max(0, safeIdx - 1));
                } else {
                  setBlocks([{ t: '' }], 0);
                }
              }}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onWrapSelection={wrapSelection}
              onToggleHeading={handleToggleHeading}
              onToggleBlockquote={handleToggleBlockquote}
              onSetAlign={(al: TextAlign) =>
                styleActiveBlock((b) => ({ ...b, al }))
              }
              onToggleIndent={() =>
                styleActiveBlock((b) => ({ ...b, ind: !b.ind }))
              }
              onChangeFontSize={(delta) =>
                onUpdateData((prev) => ({
                  ...prev,
                  size: Math.max(14, Math.min(32, (prev.size || 20) + delta)),
                }))
              }
              onToggleCenterMode={() =>
                onUpdateData((prev) => ({ ...prev, center: !prev.center }))
              }
              onChangeFindQuery={(v) => {
                setFindQuery(v);
                setFindCursor(0);
              }}
              onChangeReplaceQuery={setReplaceQuery}
              onFindNext={handleFindNext}
              onReplaceAll={handleReplaceAll}
              onCopyChapter={handleCopyChapter}
              onExportTxt={handleExportChapterTxt}
              onExportPng={handleExportPng}
              onOpenNotes={() => onChangeTab('Notas')}
              onOpenReview={() => onChangeTab('Revisar')}
              onOpenRead={() => onChangeTab('Leer')}
            />
          </div>
        )}

      {/* CAPÍTULOS */}
      {tab === 'Capítulos' && (
        <div className="flex flex-col gap-3 max-w-2xl mx-auto w-full rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-3xl font-medium">Capítulos</h2>
            <button
              type="button"
              onClick={handleCreateChapterFromDrawer}
              className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium hover:opacity-90 transition-opacity"
            >
              + Capítulo
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {project.c.map((ch, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  onUpdateData((prev) => ({ ...prev, ch: idx }));
                  onChangeTab('Escribir');
                }}
                className={`text-left p-3.5 rounded-2xl border text-sm transition-colors ${
                  idx === data.ch
                    ? 'border-accent-gold bg-light-surface dark:bg-dark-surface'
                    : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface/70 dark:bg-dark-surface/70 hover:border-accent-gold/60'
                }`}
              >
                <span className="font-medium">
                  {ch.act ? `${ch.act} / ` : ''}
                  {idx + 1}. {ch.t || 'Sin título'}
                </span>
                <span className="block text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {ch.s || 'Borrador'} · {countWords(ch.x).toLocaleString('es')}{' '}
                  palabras
                </span>
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span>Título del capítulo actual</span>
              <input
                type="text"
                value={chapter.t}
                onChange={(e) => updateChapter({ t: e.target.value })}
                className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span>Acto del capítulo actual</span>
              <input
                type="text"
                value={chapter.act || ''}
                onChange={(e) => updateChapter({ act: e.target.value })}
                className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span>Estado</span>
              <select
                value={chapter.s || 'Borrador'}
                onChange={(e) => updateChapter({ s: e.target.value })}
                className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
              >
                {CHAPTER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {/* FICHA DE OBRA */}
      {tab === 'Obra' && (
        <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 p-5 sm:p-6 shadow-xs">
          <div className="flex items-start justify-between gap-4 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 pb-4">
            <div className="min-w-0 flex-1">
              <h2 className="font-headline text-3xl font-medium truncate">
                {project.t?.trim() ? project.t : 'Ficha de obra'}
              </h2>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[project.k || 'Novela', project.g, project.st || 'En progreso']
                  .filter(Boolean)
                  .map((pill) => (
                    <span
                      key={pill}
                      className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      {pill}
                    </span>
                  ))}
              </div>
              <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant mt-2.5">
                {project.c.length}{' '}
                {project.c.length === 1 ? 'capítulo' : 'capítulos'} ·{' '}
                {totalProjectWords.toLocaleString('es')} palabras
              </p>
            </div>
            {project.cover ? (
              <img
                src={project.cover}
                alt="Portada de la obra"
                className="w-20 aspect-[3/4] object-cover rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 shrink-0 shadow-xs"
              />
            ) : (
              <div className="w-20 aspect-[3/4] rounded-2xl bg-gradient-to-br from-accent-gold to-light-primary-container text-light-on-primary-container font-headline text-2xl font-semibold flex items-center justify-center shrink-0">
                {(project.t || 'N')[0].toUpperCase()}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-2xl bg-light-surface/65 dark:bg-dark-surface/65 p-4 border border-light-outline-variant/50 dark:border-dark-outline-variant/50">
            <span className="text-xs font-semibold uppercase tracking-wide text-accent-gold">
              Identidad y sinopsis
            </span>
            <label className="flex flex-col gap-1 text-sm">
              <span>Título</span>
              <input
                type="text"
                value={project.t}
                onChange={(e) => updateProject({ t: e.target.value })}
                className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span>Sinopsis</span>
              <textarea
                rows={4}
                value={project.s || ''}
                placeholder="Resume de qué trata la historia…"
                onChange={(e) => updateProject({ s: e.target.value })}
                className="rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2.5 text-sm"
              />
            </label>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  pickAndResizeImage({ maxSize: 400, quality: 0.78 }, (src) =>
                    updateProject({ cover: src })
                  )
                }
                className="px-4 py-2 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 hover:border-accent-gold text-sm font-medium transition-colors"
              >
                {project.cover ? 'Cambiar portada' : 'Agregar portada'}
              </button>
              {project.cover && (
                <button
                  type="button"
                  onClick={() => updateProject({ cover: undefined })}
                  className="px-3 py-1.5 rounded-full text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                >
                  Quitar portada
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl bg-light-surface/65 dark:bg-dark-surface/65 p-4 border border-light-outline-variant/50 dark:border-dark-outline-variant/50">
            <span className="text-xs font-semibold uppercase tracking-wide text-accent-gold">
              Clasificación y formato
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-sm">
                <span>Categoría</span>
                <select
                  value={project.k || 'Novela'}
                  onChange={(e) => updateProject({ k: e.target.value })}
                  className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
                >
                  {PROJECT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>Género</span>
                <input
                  type="text"
                  value={project.g || ''}
                  onChange={(e) => updateProject({ g: e.target.value })}
                  className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>Universo</span>
                <select
                  value={project.u || 'Canon'}
                  onChange={(e) => updateProject({ u: e.target.value })}
                  className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
                >
                  <option value="Canon">Canon</option>
                  <option value="Universo alternativo">
                    Universo alternativo
                  </option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>Formato</span>
                <select
                  value={project.f || 'Historia larga'}
                  onChange={(e) => updateProject({ f: e.target.value })}
                  className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
                >
                  <option value="Historia larga">Historia larga</option>
                  <option value="Relato único">Relato único</option>
                </select>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl bg-light-surface/65 dark:bg-dark-surface/65 p-4 border border-light-outline-variant/50 dark:border-dark-outline-variant/50">
            <span className="text-xs font-semibold uppercase tracking-wide text-accent-gold">
              Edición y visibilidad
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-sm">
                <span>Modo de edición / lectura por defecto</span>
                <select
                  value={
                    project.mode ||
                    (project.k === 'Manga / Cómic' ? 'manhwa_imagen' : 'texto')
                  }
                  onChange={(e) =>
                    updateProject({ mode: e.target.value as WritingMode })
                  }
                  className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
                >
                  <option value="texto">Novela / Texto clásico</option>
                  <option value="manhwa_texto">
                    Cómic / Manhwa solo texto (vertical)
                  </option>
                  <option value="manhwa_imagen">
                    Cómic / Manhwa con viñetas y globos
                  </option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>Estado</span>
                <select
                  value={project.st || 'En progreso'}
                  onChange={(e) => updateProject({ st: e.target.value })}
                  className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
                >
                  {PROJECT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>Visibilidad en la nube</span>
                <select
                  value={project.visibility || 'private'}
                  onChange={(e) =>
                    updateProject({
                      visibility:
                        e.target.value === 'public' ? 'public' : 'private',
                    })
                  }
                  className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
                >
                  <option value="private">Privada (solo tú)</option>
                  <option value="public">Pública (lista para comunidad)</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span>Etiquetas (separadas por comas)</span>
                <input
                  type="text"
                  value={project.tags || ''}
                  onChange={(e) => updateProject({ tags: e.target.value })}
                  className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-sm"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* NOTAS */}
      {tab === 'Notas' && (
        <div className="flex flex-col gap-4 max-w-2xl mx-auto w-full rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 p-5 sm:p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-3xl font-medium">Notas</h2>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                Capítulo {data.ch + 1}: {chapter.t || 'Sin título'}
              </p>
            </div>
            <div className="inline-flex gap-1 p-1 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-xs">
              {(
                [
                  ['todas', 'Todas'],
                  ['capitulo', 'Capítulo'],
                  ['escenas', 'Escenas'],
                  ['obra', 'Obra'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setNotesFilter(id)}
                  className={`px-2.5 py-1 rounded-full font-medium transition-colors ${
                    notesFilter === id
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {(notesFilter === 'todas' || notesFilter === 'capitulo') && (
            <label className="flex flex-col gap-1.5 text-sm rounded-2xl bg-light-surface/65 dark:bg-dark-surface/65 p-4 border border-light-outline-variant/50 dark:border-dark-outline-variant/50">
              <div className="flex items-center justify-between">
                <span className="font-medium">Notas de este capítulo</span>
                <span className="text-[11px] font-mono opacity-70">
                  {(chapter.n || '').length} car.
                </span>
              </div>
              <textarea
                rows={6}
                value={chapter.n || ''}
                placeholder="Anotaciones de ritmo, detalles o continuidad de este capítulo…"
                onChange={(e) => updateChapter({ n: e.target.value })}
                className="rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 p-3.5 text-sm focus:outline-none focus:border-accent-gold"
              />
            </label>
          )}

          {(notesFilter === 'todas' || notesFilter === 'escenas') && (
            <label className="flex flex-col gap-1.5 text-sm rounded-2xl bg-light-surface/65 dark:bg-dark-surface/65 p-4 border border-light-outline-variant/50 dark:border-dark-outline-variant/50">
              <div className="flex items-center justify-between">
                <span className="font-medium">Escenas pendientes</span>
                <span className="text-[11px] font-mono opacity-70">
                  {(chapter.e || '').length} car.
                </span>
              </div>
              <textarea
                rows={4}
                value={chapter.e || ''}
                placeholder="Diálogos o escenas que faltan escribir o pulir…"
                onChange={(e) => updateChapter({ e: e.target.value })}
                className="rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 p-3.5 text-sm focus:outline-none focus:border-accent-gold"
              />
            </label>
          )}

          {(notesFilter === 'todas' || notesFilter === 'obra') && (
            <label className="flex flex-col gap-1.5 text-sm rounded-2xl bg-light-surface/65 dark:bg-dark-surface/65 p-4 border border-light-outline-variant/50 dark:border-dark-outline-variant/50">
              <div className="flex items-center justify-between">
                <span className="font-medium">Ideas generales de la obra</span>
                <span className="text-[11px] font-mono opacity-70">
                  {(project.n || '').length} car.
                </span>
              </div>
              <textarea
                rows={6}
                value={project.n || ''}
                placeholder="Giros futuros, arcos de personaje o ideas para toda la obra…"
                onChange={(e) => updateProject({ n: e.target.value })}
                className="rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 p-3.5 text-sm focus:outline-none focus:border-accent-gold"
              />
            </label>
          )}
        </div>
      )}

      {tab === 'Historia' && (
        <StoryView
          project={project}
          onSelectTab={onChangeTab}
          onUpdateProject={updateProject}
          onImportChapters={handleImportChapters}
        />
      )}

      {tab === 'Mundo' && (
        <WorldFoldersView
          project={project}
          onUpdateProject={updateProject}
          onSelectTab={onChangeTab}
          onNavigate={onNavigate}
        />
      )}

      {tab === 'Leer' && (
        <ReadView
          chapter={chapter}
          fontSize={fontSize}
          initialMode={
            chapter.mode ||
            project.mode ||
            (project.k === 'Manga / Cómic' ? 'manhwa_imagen' : 'texto')
          }
          characters={data.x.personajes}
          onBack={() => onChangeTab('Escribir')}
        />
      )}

      {tab === 'Conexiones' && (
        <ConnectionsView
          data={data}
          project={project}
          onUpdateProject={updateProject}
          onNavigate={onNavigate}
          onOpenCharacter={onOpenCharacter}
        />
      )}

      {tab === 'Glosario' && (
        <GlossaryView project={project} onUpdateProject={updateProject} />
      )}

      {tab === 'Revisar' && (
        <ReviewReadOnlyView chapterTitle={chapter.t} text={chapter.x} />
      )}

      {tab === 'Canon' && (
        <CanonView
          project={project}
          onUpdateProject={updateProject}
          onChangeTab={onChangeTab}
        />
      )}

      {tab === 'Laboratorio' && (
        <WritingLabView
          project={project}
          currentChapterIdx={data.ch}
          characters={data.x.personajes}
          onUpdateProject={updateProject}
          onRestoreChapterText={(chapterIdx, restoredText) => {
            onUpdateData((prev) => {
              const nextP = [...prev.p];
              const cur = nextP[prev.cur];
              if (!cur?.c[chapterIdx]) return prev;
              const nextC = [...cur.c];
              const paras = restoredText.split('\n').map((t) => ({ t }));
              nextC[chapterIdx] = {
                ...nextC[chapterIdx],
                x: restoredText,
                b: paras.length > 0 ? paras : [{ t: '' }],
              };
              nextP[prev.cur] = {
                ...cur,
                c: nextC,
                updatedAt: new Date().toISOString(),
              };
              return { ...prev, p: nextP };
            });
          }}
          onChangeTab={onChangeTab}
        />
      )}

      {tab === 'Detective' && (
        <DetectiveBoardView
          project={project}
          characters={data.x.personajes}
          onUpdateProject={updateProject}
          onChangeTab={onChangeTab}
        />
      )}
    </div>
  );
};
