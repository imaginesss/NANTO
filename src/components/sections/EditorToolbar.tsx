import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BarChart3,
  BookA,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Crosshair,
  Download,
  FileCode2,
  FileText,
  Heading2,
  History,
  Image as ImageIcon,
  ImageDown,
  IndentIncrease,
  Keyboard,
  LayoutGrid,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Replace,
  Rows2,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Strikethrough,
  Trash2,
  Undo2,
  UserPlus,
  X,
} from 'lucide-react';
import { Chapter, ChapterBlock, Project, TextAlign } from '../../types/nanto';
import { exportChapterToPng } from '../../lib/exportPng';

export type ExtraToolbarPanel = 'none' | 'who' | 'symbols' | 'find' | 'archive';
export type DockMode = 'auto' | 'right' | 'left' | 'bottom';

export interface EditorToolbarProps {
  anchorRef?: React.RefObject<HTMLElement | null>;
  isWriting?: boolean;
  activeBlock?: ChapterBlock;
  activeBlockIdx: number;
  blockCount: number;
  fontSize: number;
  centerMode: boolean;
  canUndo: boolean;
  canRedo: boolean;
  extraPanel: ExtraToolbarPanel;
  wordCount: number;
  charCount: number;
  saveStatus: string;
  characterNames: string[];
  newCharName: string;
  findQuery: string;
  replaceQuery: string;
  findMessage: string;
  currentProject?: Project | null;
  currentChapter?: Chapter | null;
  onChangeExtraPanel: (panel: ExtraToolbarPanel) => void;
  onChangeNewCharName: (v: string) => void;
  onCreateAndUseChar: () => void;
  onInsertDialogue: (name: string) => void;
  onInsertNarrator: () => void;
  onInsertParagraph: () => void;
  onInsertSeparator: () => void;
  onInsertImage: () => void;
  onAddPin: () => void;
  onDuplicateBlock: () => void;
  onMoveBlock: (dir: -1 | 1) => void;
  onRemoveBlock: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onWrapSelection: (before: string, after?: string) => void;
  onToggleHeading: (level: 1 | 2) => void;
  onToggleBlockquote: () => void;
  onSetAlign: (al: TextAlign) => void;
  onToggleIndent: () => void;
  onChangeFontSize: (delta: number) => void;
  onToggleCenterMode: () => void;
  onChangeFindQuery: (v: string) => void;
  onChangeReplaceQuery: (v: string) => void;
  onFindNext: () => void;
  onReplaceAll: () => void;
  onCopyChapter: () => void;
  onCopyAo3Html?: () => void;
  onInsertMarkdown?: () => void;
  onExportTxt: () => void;
  onExportPng?: () => Promise<void> | void;
  onOpenVersionHistory?: () => void;
  onOpenNotes: () => void;
  onOpenReview: () => void;
  onOpenRead: () => void;
}

type ToolId =
  | 'dialogue'
  | 'narrator'
  | 'paragraph'
  | 'separator'
  | 'image'
  | 'pin'
  | 'bold'
  | 'italic'
  | 'strike'
  | 'h1'
  | 'h2'
  | 'quote'
  | 'alignLeft'
  | 'alignCenter'
  | 'alignRight'
  | 'alignJustify'
  | 'indent'
  | 'symbols'
  | 'dupBlock'
  | 'moveUp'
  | 'moveDown'
  | 'delBlock'
  | 'undo'
  | 'redo'
  | 'fontDown'
  | 'fontUp'
  | 'centerMode'
  | 'find'
  | 'archive'
  | 'copy'
  | 'exportTxt'
  | 'exportPng'
  | 'notes'
  | 'review'
  | 'read';

interface ToolMeta {
  id: ToolId;
  label: string;
  icon: React.ReactNode;
}

const WRITING_TOOLS: ToolId[] = [
  'undo',
  'redo',
  'dialogue',
  'bold',
  'italic',
  'h1',
  'symbols',
];

const IDLE_TOOLS: ToolId[] = [
  'dialogue',
  'fontUp',
  'paragraph',
  'exportPng',
  'review',
  'archive',
];

const STORAGE_WRITING_KEY = 'nanto_toolbar_writing_v4';
const STORAGE_IDLE_KEY = 'nanto_toolbar_idle_v4';
const STORAGE_DOCK_KEY = 'nanto_toolbar_dock_v4';

const SYMBOL_ITEMS = [
  { label: '—', title: 'Raya de diálogo o inciso', before: '— ' },
  { label: '«»', title: 'Comillas angulares', before: '«', after: '»' },
  { label: '“”', title: 'Comillas tipográficas', before: '“', after: '”' },
  { label: '…', title: 'Puntos suspensivos', before: '…' },
  { label: '¿?', title: 'Signos de interrogación', before: '¿', after: '?' },
  { label: '¡!', title: 'Signos de exclamación', before: '¡', after: '!' },
  { label: '♪', title: 'Nota musical', before: '♪ ' },
  { label: '✦', title: 'Destello narrativo', before: '✦ ' },
];

const ALL_TOOL_IDS: ToolId[] = [
  'dialogue',
  'narrator',
  'paragraph',
  'separator',
  'image',
  'pin',
  'bold',
  'italic',
  'strike',
  'h1',
  'h2',
  'quote',
  'alignLeft',
  'alignCenter',
  'alignRight',
  'alignJustify',
  'indent',
  'symbols',
  'dupBlock',
  'moveUp',
  'moveDown',
  'delBlock',
  'undo',
  'redo',
  'fontDown',
  'fontUp',
  'centerMode',
  'find',
  'archive',
  'copy',
  'exportTxt',
  'exportPng',
  'notes',
  'review',
  'read',
];

const DOCK_ORDER: DockMode[] = ['bottom', 'right', 'left', 'auto'];

function readToolList(key: string, fallback: ToolId[]): ToolId[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    const valid = new Set<ToolId>(ALL_TOOL_IDS);
    const filtered = parsed.filter((id): id is ToolId => valid.has(id));
    return filtered.length > 0 ? filtered : fallback;
  } catch {
    return fallback;
  }
}

function readDockMode(): DockMode {
  try {
    const raw = localStorage.getItem(STORAGE_DOCK_KEY);
    if (raw === 'auto' || raw === 'right' || raw === 'left' || raw === 'bottom') {
      return raw;
    }
    return 'bottom';
  } catch {
    return 'bottom';
  }
}

export const EditorToolbar: React.FC<EditorToolbarProps> = ({
  isWriting = false,
  activeBlock,
  activeBlockIdx,
  blockCount,
  centerMode,
  canUndo,
  canRedo,
  extraPanel,
  wordCount,
  charCount,
  saveStatus,
  characterNames,
  newCharName,
  findQuery,
  replaceQuery,
  findMessage,
  currentProject = null,
  currentChapter = null,
  onChangeExtraPanel,
  onChangeNewCharName,
  onCreateAndUseChar,
  onInsertDialogue,
  onInsertNarrator,
  onInsertParagraph,
  onInsertSeparator,
  onInsertImage,
  onAddPin,
  onDuplicateBlock,
  onMoveBlock,
  onRemoveBlock,
  onUndo,
  onRedo,
  onWrapSelection,
  onToggleHeading,
  onToggleBlockquote,
  onSetAlign,
  onToggleIndent,
  onChangeFontSize,
  onToggleCenterMode,
  onChangeFindQuery,
  onChangeReplaceQuery,
  onFindNext,
  onReplaceAll,
  onCopyChapter,
  onCopyAo3Html,
  onInsertMarkdown,
  onExportTxt,
  onExportPng,
  onOpenVersionHistory,
  onOpenNotes,
  onOpenReview,
  onOpenRead,
}) => {
  const [writingToolIds, setWritingToolIds] = useState<ToolId[]>(() =>
    readToolList(STORAGE_WRITING_KEY, WRITING_TOOLS)
  );
  const [idleToolIds, setIdleToolIds] = useState<ToolId[]>(() =>
    readToolList(STORAGE_IDLE_KEY, IDLE_TOOLS)
  );
  const [dockMode, setDockMode] = useState<DockMode>(readDockMode);
  const [manageOpen, setManageOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const dragStartPosRef = useRef(0);
  const dragStartScrollRef = useRef(0);
  const dragMovedRef = useRef(false);

  const currentIds = isWriting ? writingToolIds : idleToolIds;
  const setCurrentIds = isWriting ? setWritingToolIds : setIdleToolIds;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WRITING_KEY, JSON.stringify(writingToolIds));
    } catch {
      // ignore
    }
  }, [writingToolIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_IDLE_KEY, JSON.stringify(idleToolIds));
    } catch {
      // ignore
    }
  }, [idleToolIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DOCK_KEY, dockMode);
    } catch {
      // ignore
    }
  }, [dockMode]);

  useEffect(() => {
    const onResize = () => setIsDesktopViewport(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const effectiveDock: Exclude<DockMode, 'auto'> = useMemo(() => {
    if (dockMode !== 'auto') return dockMode;
    return isDesktopViewport ? 'right' : 'bottom';
  }, [dockMode, isDesktopViewport]);

  const isSideDock = effectiveDock === 'left' || effectiveDock === 'right';

  const handleExportPngAction = useCallback(async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      if (onExportPng) {
        await onExportPng();
      } else {
        await exportChapterToPng(currentProject, currentChapter);
      }
    } catch {
      // Manejo silencioso si no hay contenido o falla la carga de imagen
    } finally {
      setExportingPng(false);
    }
  }, [currentChapter, currentProject, exportingPng, onExportPng]);

  const allTools: Record<ToolId, ToolMeta> = useMemo(
    () => ({
      dialogue: {
        id: 'dialogue',
        label: 'Diálogo de personaje',
        icon: <UserPlus className="w-4 h-4" strokeWidth={2} />,
      },
      narrator: {
        id: 'narrator',
        label: 'Línea de narrador',
        icon: <UserPlus className="w-4 h-4" strokeWidth={1.8} />,
      },
      paragraph: {
        id: 'paragraph',
        label: 'Nuevo párrafo',
        icon: <Pilcrow className="w-4 h-4" strokeWidth={2} />,
      },
      separator: {
        id: 'separator',
        label: 'Separador de escena',
        icon: <Sparkles className="w-4 h-4" strokeWidth={1.8} />,
      },
      image: {
        id: 'image',
        label: 'Insertar imagen',
        icon: <ImageIcon className="w-4 h-4" strokeWidth={1.8} />,
      },
      pin: {
        id: 'pin',
        label: 'Nota adhesiva',
        icon: <StickyNote className="w-4 h-4" strokeWidth={1.8} />,
      },
      bold: {
        id: 'bold',
        label: 'Negrita',
        icon: <span className="text-sm font-serif font-semibold leading-none">B</span>,
      },
      italic: {
        id: 'italic',
        label: 'Cursiva',
        icon: <span className="text-sm font-serif italic leading-none">/</span>,
      },
      strike: {
        id: 'strike',
        label: 'Tachado',
        icon: <Strikethrough className="w-4 h-4" strokeWidth={1.8} />,
      },
      h1: {
        id: 'h1',
        label: 'Título o encabezado',
        icon: <span className="text-sm font-serif font-semibold leading-none">H</span>,
      },
      h2: {
        id: 'h2',
        label: 'Subtítulo',
        icon: <Heading2 className="w-4 h-4" strokeWidth={1.8} />,
      },
      quote: {
        id: 'quote',
        label: 'Cita',
        icon: <Quote className="w-4 h-4" strokeWidth={1.8} />,
      },
      alignLeft: {
        id: 'alignLeft',
        label: 'Alinear izquierda',
        icon: <AlignLeft className="w-4 h-4" strokeWidth={1.8} />,
      },
      alignCenter: {
        id: 'alignCenter',
        label: 'Centrar bloque',
        icon: <AlignCenter className="w-4 h-4" strokeWidth={1.8} />,
      },
      alignRight: {
        id: 'alignRight',
        label: 'Alinear derecha',
        icon: <AlignRight className="w-4 h-4" strokeWidth={1.8} />,
      },
      alignJustify: {
        id: 'alignJustify',
        label: 'Justificar bloque',
        icon: <AlignJustify className="w-4 h-4" strokeWidth={1.8} />,
      },
      indent: {
        id: 'indent',
        label: 'Sangría de párrafo',
        icon: <IndentIncrease className="w-4 h-4" strokeWidth={1.8} />,
      },
      symbols: {
        id: 'symbols',
        label: 'Símbolos',
        icon: <Keyboard className="w-4 h-4" strokeWidth={1.9} />,
      },
      dupBlock: {
        id: 'dupBlock',
        label: 'Duplicar bloque',
        icon: <Copy className="w-4 h-4" strokeWidth={1.8} />,
      },
      moveUp: {
        id: 'moveUp',
        label: 'Subir bloque',
        icon: <ArrowUp className="w-4 h-4" strokeWidth={1.8} />,
      },
      moveDown: {
        id: 'moveDown',
        label: 'Bajar bloque',
        icon: <ArrowDown className="w-4 h-4" strokeWidth={1.8} />,
      },
      delBlock: {
        id: 'delBlock',
        label: 'Quitar bloque o voz',
        icon: <Trash2 className="w-4 h-4" strokeWidth={1.8} />,
      },
      undo: {
        id: 'undo',
        label: 'Deshacer',
        icon: <Undo2 className="w-4 h-4" strokeWidth={2} />,
      },
      redo: {
        id: 'redo',
        label: 'Rehacer',
        icon: <Redo2 className="w-4 h-4" strokeWidth={2} />,
      },
      fontDown: {
        id: 'fontDown',
        label: 'Reducir letra',
        icon: <Minus className="w-4 h-4" strokeWidth={1.8} />,
      },
      fontUp: {
        id: 'fontUp',
        label: 'Tamaño y formato',
        icon: (
          <span className="text-xs font-serif font-semibold tracking-tight leading-none">
            Aa
          </span>
        ),
      },
      centerMode: {
        id: 'centerMode',
        label: 'Enfoque centrado',
        icon: <Crosshair className="w-4 h-4" strokeWidth={1.8} />,
      },
      find: {
        id: 'find',
        label: 'Buscar y reemplazar',
        icon: <Replace className="w-4 h-4" strokeWidth={1.8} />,
      },
      archive: {
        id: 'archive',
        label: 'Estadísticas y archivo',
        icon: <BarChart3 className="w-4 h-4" strokeWidth={2} />,
      },
      copy: {
        id: 'copy',
        label: 'Copiar capítulo',
        icon: <Copy className="w-4 h-4" strokeWidth={1.8} />,
      },
      exportTxt: {
        id: 'exportTxt',
        label: 'Exportar .TXT',
        icon: <Download className="w-4 h-4" strokeWidth={1.8} />,
      },
      exportPng: {
        id: 'exportPng',
        label: exportingPng ? 'Exportando PNG…' : 'Exportar .PNG',
        icon: <ImageDown className="w-4 h-4" strokeWidth={1.9} />,
      },
      notes: {
        id: 'notes',
        label: 'Notas del capítulo',
        icon: <FileText className="w-4 h-4" strokeWidth={1.8} />,
      },
      review: {
        id: 'review',
        label: 'Diccionario y estilo',
        icon: <BookA className="w-4 h-4" strokeWidth={2} />,
      },
      read: {
        id: 'read',
        label: 'Modo lectura',
        icon: <BookOpen className="w-4 h-4" strokeWidth={1.8} />,
      },
    }),
    [exportingPng]
  );

  const activeTools = useMemo(
    () => currentIds.map((id) => allTools[id]).filter(Boolean),
    [currentIds, allTools]
  );

  const savedTools = useMemo(() => {
    const activeSet = new Set(currentIds);
    return ALL_TOOL_IDS.filter((id) => !activeSet.has(id)).map(
      (id) => allTools[id]
    );
  }, [currentIds, allTools]);

  const updateScrollArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el || expanded) {
      setCanScrollPrev(false);
      setCanScrollNext(false);
      return;
    }
    if (isSideDock) {
      setCanScrollPrev(el.scrollTop > 4);
      setCanScrollNext(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
    } else {
      setCanScrollPrev(el.scrollLeft > 4);
      setCanScrollNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    }
  }, [expanded, isSideDock]);

  useEffect(() => {
    updateScrollArrows();
    const timer = window.setTimeout(updateScrollArrows, 60);
    window.addEventListener('resize', updateScrollArrows);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', updateScrollArrows);
    };
  }, [activeTools.length, dockMode, expanded, isWriting, updateScrollArrows]);

  const keepFocus = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
  };

  const scrollByAmount = (delta: number) => {
    const el = scrollRef.current;
    if (!el) return;
    if (isSideDock) {
      el.scrollBy({ top: delta, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el || expanded) return;
    if (!isSideDock && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
      updateScrollArrows();
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || expanded) return;
    const el = scrollRef.current;
    if (!el) return;
    isDraggingRef.current = true;
    dragMovedRef.current = false;
    dragStartPosRef.current = isSideDock ? e.clientY : e.clientX;
    dragStartScrollRef.current = isSideDock ? el.scrollTop : el.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || expanded) return;
    const el = scrollRef.current;
    if (!el) return;
    const current = isSideDock ? e.clientY : e.clientX;
    const delta = current - dragStartPosRef.current;
    if (Math.abs(delta) > 4) dragMovedRef.current = true;
    if (isSideDock) {
      el.scrollTop = dragStartScrollRef.current - delta;
    } else {
      el.scrollLeft = dragStartScrollRef.current - delta;
    }
    updateScrollArrows();
  };

  const handleMouseUpOrLeave = () => {
    isDraggingRef.current = false;
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragMovedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      dragMovedRef.current = false;
    }
  };

  const moveTool = (id: ToolId, dir: -1 | 1) => {
    setCurrentIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx === -1) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const saveAway = (id: ToolId) => {
    setCurrentIds((prev) => prev.filter((item) => item !== id));
  };

  const useNow = (id: ToolId) => {
    setCurrentIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const resetTools = () => {
    setCurrentIds(isWriting ? WRITING_TOOLS : IDLE_TOOLS);
  };

  const cycleDockMode = () => {
    setDockMode((cur) => {
      const idx = DOCK_ORDER.indexOf(cur);
      const next = DOCK_ORDER[(idx + 1) % DOCK_ORDER.length];
      if (next === 'left' || next === 'right') setExpanded(false);
      return next;
    });
  };

  const runTool = (id: ToolId) => {
    switch (id) {
      case 'dialogue':
        setManageOpen(false);
        onChangeExtraPanel(extraPanel === 'who' ? 'none' : 'who');
        return;
      case 'narrator':
        onInsertNarrator();
        return;
      case 'paragraph':
        onInsertParagraph();
        return;
      case 'separator':
        onInsertSeparator();
        return;
      case 'image':
        onInsertImage();
        return;
      case 'pin':
        onAddPin();
        return;
      case 'bold':
        onWrapSelection('**', '**');
        return;
      case 'italic':
        onWrapSelection('_', '_');
        return;
      case 'strike':
        onWrapSelection('~~', '~~');
        return;
      case 'h1':
        onToggleHeading(1);
        return;
      case 'h2':
        onToggleHeading(2);
        return;
      case 'quote':
        onToggleBlockquote();
        return;
      case 'alignLeft':
        onSetAlign('left');
        return;
      case 'alignCenter':
        onSetAlign('center');
        return;
      case 'alignRight':
        onSetAlign('right');
        return;
      case 'alignJustify':
        onSetAlign('justify');
        return;
      case 'indent':
        onToggleIndent();
        return;
      case 'symbols':
        setManageOpen(false);
        onChangeExtraPanel(extraPanel === 'symbols' ? 'none' : 'symbols');
        return;
      case 'dupBlock':
        onDuplicateBlock();
        return;
      case 'moveUp':
        onMoveBlock(-1);
        return;
      case 'moveDown':
        onMoveBlock(1);
        return;
      case 'delBlock':
        onRemoveBlock();
        return;
      case 'undo':
        onUndo();
        return;
      case 'redo':
        onRedo();
        return;
      case 'fontDown':
        onChangeFontSize(-2);
        return;
      case 'fontUp':
        onChangeFontSize(2);
        return;
      case 'centerMode':
        onToggleCenterMode();
        return;
      case 'find':
        setManageOpen(false);
        onChangeExtraPanel(extraPanel === 'find' ? 'none' : 'find');
        return;
      case 'archive':
        setManageOpen(false);
        onChangeExtraPanel(extraPanel === 'archive' ? 'none' : 'archive');
        return;
      case 'copy':
        onCopyChapter();
        return;
      case 'exportTxt':
        onExportTxt();
        return;
      case 'exportPng':
        void handleExportPngAction();
        return;
      case 'notes':
        onOpenNotes();
        return;
      case 'review':
        onOpenReview();
        return;
      case 'read':
        onOpenRead();
        return;
    }
  };

  const isToolActive = (id: ToolId): boolean => {
    if (id === 'dialogue' && extraPanel === 'who') return true;
    if (id === 'symbols' && extraPanel === 'symbols') return true;
    if (id === 'find' && extraPanel === 'find') return true;
    if (id === 'archive' && extraPanel === 'archive') return true;
    if (id === 'centerMode' && centerMode) return true;
    if (id === 'indent' && Boolean(activeBlock?.ind)) return true;
    const curAlign = activeBlock?.al || 'left';
    if (id === 'alignLeft' && curAlign === 'left') return true;
    if (id === 'alignCenter' && curAlign === 'center') return true;
    if (id === 'alignRight' && curAlign === 'right') return true;
    if (id === 'alignJustify' && curAlign === 'justify') return true;
    return false;
  };

  const isToolDisabled = (id: ToolId): boolean => {
    if (id === 'undo') return !canUndo;
    if (id === 'redo') return !canRedo;
    if (id === 'moveUp') return activeBlockIdx <= 0;
    if (id === 'moveDown') return activeBlockIdx >= blockCount - 1;
    if (id === 'exportPng') return exportingPng;
    return false;
  };

  const containerPositionClass =
    effectiveDock === 'right'
      ? 'fixed right-2.5 sm:right-4 top-1/2 -translate-y-1/2 z-30 flex flex-col items-end gap-2 pointer-events-none'
      : effectiveDock === 'left'
        ? 'fixed left-2.5 sm:left-4 top-1/2 -translate-y-1/2 z-30 flex flex-col items-start gap-2 pointer-events-none'
        : isWriting
          ? 'fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[min(96vw,32rem)] flex flex-col items-center pointer-events-none'
          : 'fixed bottom-3.5 left-1/2 -translate-x-1/2 z-30 w-[min(96vw,30rem)] flex flex-col items-center pointer-events-none';

  const panelBtn =
    'px-3.5 py-1.5 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/65 dark:border-dark-outline-variant/65 hover:border-accent-gold transition-colors disabled:opacity-35';
  const panelBtnPrimary =
    'px-3.5 py-1.5 rounded-full text-xs font-medium bg-accent-gold text-light-on-primary-container hover:opacity-90 transition-opacity';

  return (
    <div key={isWriting ? 'bar-writing' : 'bar-idle'} className={containerPositionClass}>
      {hoveredLabel && (
        <div className="pointer-events-none mb-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface dark:text-dark-on-surface shadow-sm">
          {hoveredLabel}
        </div>
      )}

      {extraPanel === 'archive' && (
        <div className="pointer-events-auto w-full max-w-sm flex flex-col gap-1.5 p-3.5 rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/98 dark:bg-dark-surface-container-low/98 backdrop-blur-md shadow-lg mb-2">
          <div className="flex items-center justify-between pb-2 mb-1 border-b border-light-outline-variant/45 dark:border-dark-outline-variant/45">
            <span className="text-xs font-semibold">Archivo</span>
            <button
              type="button"
              onClick={() => onChangeExtraPanel('none')}
              className="p-1.5 rounded-full hover:bg-light-surface dark:hover:bg-dark-surface"
              aria-label="Cerrar Archivo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {onOpenVersionHistory && (
            <button
              type="button"
              onClick={() => {
                onChangeExtraPanel('none');
                onOpenVersionHistory();
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left"
            >
              <span className="inline-flex items-center gap-2">
                <History className="w-4 h-4 text-amber-600 dark:text-accent-gold" />
                <span>Historial de versiones</span>
              </span>
              <ChevronRight className="w-4 h-4 opacity-60" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onCopyChapter();
              onChangeExtraPanel('none');
            }}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left"
          >
            <Copy className="w-4 h-4" />
            <span>Copiar al portapapeles</span>
          </button>

          {onCopyAo3Html && (
            <button
              type="button"
              onClick={() => {
                onCopyAo3Html();
                onChangeExtraPanel('none');
              }}
              className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left"
            >
              <FileCode2 className="w-4 h-4" />
              <span>Copiar para AO3 (HTML)</span>
            </button>
          )}

          {onInsertMarkdown && (
            <button
              type="button"
              onClick={() => {
                onInsertMarkdown();
                onChangeExtraPanel('none');
              }}
              className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left"
            >
              <FileText className="w-4 h-4" />
              <span>Insertar Markdown</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onExportTxt();
              onChangeExtraPanel('none');
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left"
          >
            <span className="inline-flex items-center gap-2">
              <Download className="w-4 h-4" />
              <span>Exportar capítulo (.TXT)</span>
            </span>
            <ChevronRight className="w-4 h-4 opacity-60" />
          </button>

          <button
            type="button"
            disabled={exportingPng}
            onClick={() => {
              void handleExportPngAction();
              onChangeExtraPanel('none');
            }}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs hover:bg-light-surface dark:hover:bg-dark-surface text-left disabled:opacity-40"
          >
            <span className="inline-flex items-center gap-2">
              <ImageDown className="w-4 h-4 text-amber-600 dark:text-accent-gold" />
              <span>{exportingPng ? 'Exportando .PNG…' : 'Exportar capítulo (.PNG)'}</span>
            </span>
            <ChevronRight className="w-4 h-4 opacity-60" />
          </button>

          <div className="pt-2 mt-1 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 px-2 text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant flex justify-between">
            <span>
              {wordCount} pal. · {charCount} car.
            </span>
            <span>{saveStatus}</span>
          </div>
        </div>
      )}

      {manageOpen && (
        <div className="pointer-events-auto w-full max-w-xl max-h-[50vh] overflow-y-auto flex flex-col gap-2 p-3.5 rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/98 dark:bg-dark-surface-container-low/98 backdrop-blur-md shadow-lg mb-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Barra {isWriting ? 'al escribir' : 'fuera del teclado'}
            </span>
            <button
              type="button"
              onClick={() => setManageOpen(false)}
              className={panelBtn}
            >
              Salir
            </button>
          </div>

          <ul className="flex flex-col gap-1">
            {activeTools.map((t, i) => (
              <li
                key={t.id}
                className="flex items-center gap-2 rounded-xl border border-light-outline-variant/55 dark:border-dark-outline-variant/55 bg-light-surface dark:bg-dark-surface px-2.5 py-2"
              >
                <span className="w-5 inline-flex items-center justify-center">
                  {t.icon}
                </span>
                <span className="flex-1 truncate text-xs">{t.label}</span>
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() => moveTool(t.id, -1)}
                  className={`${panelBtn} !px-2`}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={i === activeTools.length - 1}
                  onClick={() => moveTool(t.id, 1)}
                  className={`${panelBtn} !px-2`}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => saveAway(t.id)}
                  className={panelBtn}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {savedTools.map((t) => (
              <li
                key={t.id}
                className="flex items-center gap-2 rounded-xl border border-light-outline-variant/55 dark:border-dark-outline-variant/55 bg-light-surface dark:bg-dark-surface px-2.5 py-2"
              >
                <span className="w-5 inline-flex items-center justify-center">
                  {t.icon}
                </span>
                <span className="flex-1 truncate text-xs">{t.label}</span>
                <button
                  type="button"
                  onClick={() => useNow(t.id)}
                  className={panelBtnPrimary}
                >
                  Añadir
                </button>
              </li>
            ))}
          </ul>

          <div className="flex justify-end pt-1">
            <button type="button" onClick={resetTools} className={panelBtn}>
              Restablecer
            </button>
          </div>
        </div>
      )}

      {extraPanel === 'who' && (
        <div className="pointer-events-auto w-full max-w-xl max-h-[40vh] overflow-y-auto flex flex-col gap-2.5 p-3.5 rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/98 dark:bg-dark-surface-container-low/98 backdrop-blur-md shadow-md mb-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Personaje / Diálogo</span>
            <button
              type="button"
              onClick={() => onChangeExtraPanel('none')}
              className="p-1 rounded-full hover:bg-light-surface dark:hover:bg-dark-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {characterNames.map((name) => (
              <button
                key={name}
                type="button"
                onPointerDown={keepFocus}
                onClick={() => onInsertDialogue(name)}
                className="px-3.5 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                {name}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCharName}
              onChange={(e) => onChangeNewCharName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onCreateAndUseChar();
                }
              }}
              placeholder="Nuevo personaje…"
              className="flex-1 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/65 dark:border-dark-outline-variant/65 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={onCreateAndUseChar}
              className={panelBtnPrimary}
            >
              Usar
            </button>
          </div>
        </div>
      )}

      {extraPanel === 'symbols' && (
        <div className="pointer-events-auto w-full max-w-xl flex flex-col gap-2.5 p-3.5 rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/98 dark:bg-dark-surface-container-low/98 backdrop-blur-md shadow-md mb-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Símbolos de escritura</span>
            <button
              type="button"
              onClick={() => onChangeExtraPanel('none')}
              className="p-1 rounded-full hover:bg-light-surface dark:hover:bg-dark-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SYMBOL_ITEMS.map((sym) => (
              <button
                key={sym.label}
                type="button"
                title={sym.title}
                onPointerDown={keepFocus}
                onClick={() => onWrapSelection(sym.before, sym.after)}
                className="h-9 min-w-10 px-2.5 rounded-xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold"
              >
                {sym.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {extraPanel === 'find' && (
        <div className="pointer-events-auto w-full max-w-xl flex flex-col gap-2.5 p-3.5 rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/98 dark:bg-dark-surface-container-low/98 backdrop-blur-md shadow-md mb-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Buscar y reemplazar</span>
            <button
              type="button"
              onClick={() => onChangeExtraPanel('none')}
              className="p-1 rounded-full hover:bg-light-surface dark:hover:bg-dark-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={findQuery}
              onChange={(e) => onChangeFindQuery(e.target.value)}
              placeholder="Buscar…"
              className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/65 dark:border-dark-outline-variant/65 px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={replaceQuery}
              onChange={(e) => onChangeReplaceQuery(e.target.value)}
              placeholder="Reemplazar por…"
              className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/65 dark:border-dark-outline-variant/65 px-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={onFindNext}
                className={panelBtnPrimary}
              >
                Siguiente
              </button>
              <button
                type="button"
                onClick={onReplaceAll}
                className={panelBtn}
              >
                Todo
              </button>
            </div>
            {findMessage && (
              <span className="text-xs opacity-75">{findMessage}</span>
            )}
          </div>
        </div>
      )}

      <div
        className={`pointer-events-auto relative border backdrop-blur-md flex transition-all ${
          isWriting
            ? 'p-2.5 gap-2 border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/96 dark:bg-dark-surface-container-low/96 shadow-lg'
            : 'p-2.5 gap-2 border-light-outline-variant/75 dark:border-dark-outline-variant/75 bg-light-surface-container-low/96 dark:bg-dark-surface-container-low/96 shadow-lg'
        } ${
          isSideDock
            ? 'flex-col max-h-[78vh] w-14 rounded-3xl items-center'
            : 'items-center w-full max-w-full rounded-full'
        }`}
      >
        {!expanded && canScrollPrev && (
          <button
            type="button"
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(-180)}
            className="w-9 h-9 inline-flex items-center justify-center rounded-full shrink-0 hover:bg-light-surface dark:hover:bg-dark-surface"
          >
            {isSideDock ? (
              <ArrowUp className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}

        <div
          ref={scrollRef}
          onScroll={updateScrollArrows}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={() => {
            handleMouseUpOrLeave();
            setHoveredLabel(null);
          }}
          onClickCapture={handleClickCapture}
          className={
            isSideDock
              ? 'flex-1 min-h-0 flex flex-col items-center gap-2 overflow-y-auto no-scrollbar py-1 cursor-grab active:cursor-grabbing'
              : expanded
                ? 'flex-1 flex flex-wrap items-center justify-center gap-2 py-1 px-1'
                : 'flex-1 min-w-0 flex items-center justify-evenly gap-2 overflow-x-auto no-scrollbar px-1'
          }
        >
          {activeTools.map((t) => {
            const active = isToolActive(t.id);
            const disabled = isToolDisabled(t.id);
            return (
              <button
                key={t.id}
                type="button"
                title={t.label}
                aria-label={t.label}
                aria-pressed={active}
                disabled={disabled}
                onPointerDown={keepFocus}
                onPointerEnter={() => setHoveredLabel(t.label)}
                onPointerLeave={() => setHoveredLabel(null)}
                onClick={() => runTool(t.id)}
                className={`min-w-12 h-11 px-2.5 inline-flex items-center justify-center rounded-2xl shrink-0 transition-all ${
                  active
                    ? 'bg-accent-gold text-light-on-primary-container shadow-xs scale-[1.02]'
                    : 'bg-light-surface/65 dark:bg-dark-surface/65 text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface dark:hover:bg-dark-surface hover:border-accent-gold/50'
                } disabled:opacity-30 disabled:pointer-events-none`}
              >
                {t.icon}
              </button>
            );
          })}
        </div>

        {!expanded && canScrollNext && (
          <button
            type="button"
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(180)}
            className="w-9 h-9 inline-flex items-center justify-center rounded-full shrink-0 hover:bg-light-surface dark:hover:bg-dark-surface"
          >
            {isSideDock ? (
              <ArrowDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </button>
        )}

        {!isWriting && (
          <>
            <span
              aria-hidden="true"
              className={
                isSideDock
                  ? 'w-6 h-px bg-light-outline-variant/55 dark:bg-dark-outline-variant/55 my-0.5 shrink-0'
                  : 'w-px h-6 bg-light-outline-variant/55 dark:bg-dark-outline-variant/55 mx-0.5 shrink-0'
              }
            />

            <button
              type="button"
              title="Cambiar posición de la barra"
              onPointerDown={keepFocus}
              onPointerEnter={() => setHoveredLabel('Posición de la barra')}
              onPointerLeave={() => setHoveredLabel(null)}
              onClick={cycleDockMode}
              className="w-10 h-10 inline-flex items-center justify-center rounded-full shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface dark:hover:bg-dark-surface"
            >
              <Columns2 className="w-4 h-4" />
            </button>

            {!isSideDock && (
              <button
                type="button"
                title={expanded ? 'Compactar' : 'Expandir'}
                onPointerDown={keepFocus}
                onPointerEnter={() =>
                  setHoveredLabel(expanded ? 'Compactar barra' : 'Expandir barra')
                }
                onPointerLeave={() => setHoveredLabel(null)}
                onClick={() => setExpanded((v) => !v)}
                className="w-10 h-10 inline-flex items-center justify-center rounded-full shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface dark:hover:bg-dark-surface"
              >
                {expanded ? (
                  <Rows2 className="w-4 h-4" />
                ) : (
                  <LayoutGrid className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              type="button"
              title="Configurar herramientas de este estado"
              onPointerDown={keepFocus}
              onPointerEnter={() => setHoveredLabel('Personalizar barra')}
              onPointerLeave={() => setHoveredLabel(null)}
              onClick={() => setManageOpen((v) => !v)}
              className={`w-10 h-10 inline-flex items-center justify-center rounded-full shrink-0 transition-colors ${
                manageOpen
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface dark:hover:bg-dark-surface'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
