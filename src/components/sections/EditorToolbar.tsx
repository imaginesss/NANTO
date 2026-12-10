import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUp,
  Bold,
  BookOpen,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Crosshair,
  Download,
  FileText,
  Heading1,
  Heading2,
  Image as ImageIcon,
  IndentIncrease,
  Italic,
  LayoutGrid,
  MessageSquarePlus,
  Minus,
  Pilcrow,
  Plus,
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
import { ChapterBlock, TextAlign } from '../../types/nanto';

export type ExtraToolbarPanel = 'none' | 'who' | 'symbols' | 'find';

export type DockMode = 'auto' | 'right' | 'left' | 'bottom';

export interface EditorToolbarProps {
  anchorRef?: React.RefObject<HTMLElement | null>;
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
  onExportTxt: () => void;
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
  | 'copy'
  | 'exportTxt'
  | 'notes'
  | 'review'
  | 'read';

interface ToolMeta {
  id: ToolId;
  label: string;
  icon: React.ReactNode;
}

const DEFAULT_ACTIVE_TOOLS: ToolId[] = [
  'dialogue',
  'narrator',
  'paragraph',
  'separator',
  'image',
  'pin',
  'bold',
  'italic',
  'symbols',
  'undo',
  'redo',
  'fontDown',
  'fontUp',
  'find',
  'notes',
  'read',
];

const STORAGE_ACTIVE_KEY = 'nanto_toolbar_active_v1';
const STORAGE_DOCK_KEY = 'nanto_toolbar_dock_v1';

const SYMBOL_ITEMS = [
  { label: '—', title: 'Raya de diálogo o inciso', before: '— ' },
  { label: '«»', title: 'Comillas angulares', before: '«', after: '»' },
  { label: '“”', title: 'Comillas tipográficas', before: '“', after: '”' },
  { label: '…', title: 'Puntos suspensivos', before: '…' },
  { label: '¿?', title: 'Signos de interrogación', before: '¿', after: '?' },
  { label: '¡!', title: 'Signos de exclamación', before: '¡', after: '!' },
  { label: '♪', title: 'Nota musical', before: '♪ ' },
  { label: '✦', title: 'Destello o símbolo narrativo', before: '✦ ' },
];

const DOCK_ORDER: DockMode[] = ['auto', 'right', 'left', 'bottom'];

function readSavedActiveTools(): ToolId[] {
  try {
    const raw = localStorage.getItem(STORAGE_ACTIVE_KEY);
    if (!raw) return DEFAULT_ACTIVE_TOOLS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_ACTIVE_TOOLS;
    const validIds = new Set<ToolId>([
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
      'copy',
      'exportTxt',
      'notes',
      'review',
      'read',
    ]);
    const filtered = parsed.filter((id): id is ToolId => validIds.has(id));
    return filtered.length > 0 ? filtered : DEFAULT_ACTIVE_TOOLS;
  } catch {
    return DEFAULT_ACTIVE_TOOLS;
  }
}

function readSavedDockMode(): DockMode {
  try {
    const raw = localStorage.getItem(STORAGE_DOCK_KEY);
    if (raw === 'auto' || raw === 'right' || raw === 'left' || raw === 'bottom') {
      return raw;
    }
    return 'auto';
  } catch {
    return 'auto';
  }
}

export const EditorToolbar: React.FC<EditorToolbarProps> = ({
  anchorRef,
  activeBlock,
  activeBlockIdx,
  blockCount,
  fontSize,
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
  onExportTxt,
  onOpenNotes,
  onOpenReview,
  onOpenRead,
}) => {
  const [activeToolIds, setActiveToolIds] = useState<ToolId[]>(
    readSavedActiveTools
  );
  const [dockMode, setDockMode] = useState<DockMode>(readSavedDockMode);
  const [manageOpen, setManageOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : false
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const dragStartPosRef = useRef(0);
  const dragStartScrollRef = useRef(0);
  const dragMovedRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_KEY, JSON.stringify(activeToolIds));
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [activeToolIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DOCK_KEY, dockMode);
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [dockMode]);

  useEffect(() => {
    const onResize = () => {
      setIsDesktopViewport(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const effectiveDock: Exclude<DockMode, 'auto'> = useMemo(() => {
    if (dockMode !== 'auto') return dockMode;
    return isDesktopViewport ? 'right' : 'bottom';
  }, [dockMode, isDesktopViewport]);

  const isSideDock = effectiveDock === 'left' || effectiveDock === 'right';

  const allTools: Record<ToolId, ToolMeta> = useMemo(
    () => ({
      dialogue: {
        id: 'dialogue',
        label: 'Diálogo de personaje',
        icon: <MessageSquarePlus className="w-4 h-4" strokeWidth={1.75} />,
      },
      narrator: {
        id: 'narrator',
        label: 'Línea de narrador',
        icon: <UserPlus className="w-4 h-4" strokeWidth={1.75} />,
      },
      paragraph: {
        id: 'paragraph',
        label: 'Nuevo párrafo',
        icon: <Pilcrow className="w-4 h-4" strokeWidth={1.75} />,
      },
      separator: {
        id: 'separator',
        label: 'Separador de escena',
        icon: <Sparkles className="w-4 h-4" strokeWidth={1.75} />,
      },
      image: {
        id: 'image',
        label: 'Insertar imagen',
        icon: <ImageIcon className="w-4 h-4" strokeWidth={1.75} />,
      },
      pin: {
        id: 'pin',
        label: 'Nota adhesiva',
        icon: <StickyNote className="w-4 h-4" strokeWidth={1.75} />,
      },
      bold: {
        id: 'bold',
        label: 'Negrita',
        icon: <Bold className="w-4 h-4" strokeWidth={1.75} />,
      },
      italic: {
        id: 'italic',
        label: 'Cursiva',
        icon: <Italic className="w-4 h-4" strokeWidth={1.75} />,
      },
      strike: {
        id: 'strike',
        label: 'Tachado',
        icon: <Strikethrough className="w-4 h-4" strokeWidth={1.75} />,
      },
      h1: {
        id: 'h1',
        label: 'Título principal',
        icon: <Heading1 className="w-4 h-4" strokeWidth={1.75} />,
      },
      h2: {
        id: 'h2',
        label: 'Subtítulo',
        icon: <Heading2 className="w-4 h-4" strokeWidth={1.75} />,
      },
      quote: {
        id: 'quote',
        label: 'Cita',
        icon: <Quote className="w-4 h-4" strokeWidth={1.75} />,
      },
      alignLeft: {
        id: 'alignLeft',
        label: 'Alinear izquierda',
        icon: <AlignLeft className="w-4 h-4" strokeWidth={1.75} />,
      },
      alignCenter: {
        id: 'alignCenter',
        label: 'Centrar bloque',
        icon: <AlignCenter className="w-4 h-4" strokeWidth={1.75} />,
      },
      alignRight: {
        id: 'alignRight',
        label: 'Alinear derecha',
        icon: <AlignRight className="w-4 h-4" strokeWidth={1.75} />,
      },
      alignJustify: {
        id: 'alignJustify',
        label: 'Justificar bloque',
        icon: <AlignJustify className="w-4 h-4" strokeWidth={1.75} />,
      },
      indent: {
        id: 'indent',
        label: 'Sangría de párrafo',
        icon: <IndentIncrease className="w-4 h-4" strokeWidth={1.75} />,
      },
      symbols: {
        id: 'symbols',
        label: 'Símbolos literarios',
        icon: <Sparkles className="w-4 h-4" strokeWidth={1.75} />,
      },
      dupBlock: {
        id: 'dupBlock',
        label: 'Duplicar bloque',
        icon: <Copy className="w-4 h-4" strokeWidth={1.75} />,
      },
      moveUp: {
        id: 'moveUp',
        label: 'Subir bloque',
        icon: <ArrowUp className="w-4 h-4" strokeWidth={1.75} />,
      },
      moveDown: {
        id: 'moveDown',
        label: 'Bajar bloque',
        icon: <ArrowDown className="w-4 h-4" strokeWidth={1.75} />,
      },
      delBlock: {
        id: 'delBlock',
        label: 'Quitar bloque o voz',
        icon: <Trash2 className="w-4 h-4" strokeWidth={1.75} />,
      },
      undo: {
        id: 'undo',
        label: 'Deshacer',
        icon: <Undo2 className="w-4 h-4" strokeWidth={1.75} />,
      },
      redo: {
        id: 'redo',
        label: 'Rehacer',
        icon: <Redo2 className="w-4 h-4" strokeWidth={1.75} />,
      },
      fontDown: {
        id: 'fontDown',
        label: 'Reducir letra',
        icon: <Minus className="w-4 h-4" strokeWidth={1.75} />,
      },
      fontUp: {
        id: 'fontUp',
        label: 'Aumentar letra',
        icon: <Plus className="w-4 h-4" strokeWidth={1.75} />,
      },
      centerMode: {
        id: 'centerMode',
        label: 'Enfoque centrado',
        icon: <Crosshair className="w-4 h-4" strokeWidth={1.75} />,
      },
      find: {
        id: 'find',
        label: 'Buscar y reemplazar',
        icon: <Replace className="w-4 h-4" strokeWidth={1.75} />,
      },
      copy: {
        id: 'copy',
        label: 'Copiar capítulo',
        icon: <Copy className="w-4 h-4" strokeWidth={1.75} />,
      },
      exportTxt: {
        id: 'exportTxt',
        label: 'Exportar .TXT',
        icon: <Download className="w-4 h-4" strokeWidth={1.75} />,
      },
      notes: {
        id: 'notes',
        label: 'Notas del capítulo',
        icon: <FileText className="w-4 h-4" strokeWidth={1.75} />,
      },
      review: {
        id: 'review',
        label: 'Revisar estilo',
        icon: <CheckCheck className="w-4 h-4" strokeWidth={1.75} />,
      },
      read: {
        id: 'read',
        label: 'Modo lectura',
        icon: <BookOpen className="w-4 h-4" strokeWidth={1.75} />,
      },
    }),
    []
  );

  const activeTools = useMemo(
    () => activeToolIds.map((id) => allTools[id]).filter(Boolean),
    [activeToolIds, allTools]
  );

  const savedTools = useMemo(() => {
    const activeSet = new Set(activeToolIds);
    return (Object.keys(allTools) as ToolId[])
      .filter((id) => !activeSet.has(id))
      .map((id) => allTools[id]);
  }, [activeToolIds, allTools]);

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
  }, [activeTools.length, dockMode, expanded, updateScrollArrows]);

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
    if (Math.abs(delta) > 4) {
      dragMovedRef.current = true;
    }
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
    setActiveToolIds((prev) => {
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
    setActiveToolIds((prev) => prev.filter((item) => item !== id));
  };

  const useNow = (id: ToolId) => {
    setActiveToolIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const resetTools = () => {
    setActiveToolIds(DEFAULT_ACTIVE_TOOLS);
  };

  const toggleManage = () => {
    setManageOpen((v) => {
      const next = !v;
      if (next) onChangeExtraPanel('none');
      return next;
    });
  };

  const cycleDockMode = () => {
    setDockMode((cur) => {
      const idx = DOCK_ORDER.indexOf(cur);
      const next = DOCK_ORDER[(idx + 1) % DOCK_ORDER.length];
      if (next === 'left' || next === 'right') {
        setExpanded(false);
      }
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
      case 'copy':
        onCopyChapter();
        return;
      case 'exportTxt':
        onExportTxt();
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
    return false;
  };

  const readingMinutes = Math.max(1, Math.round(wordCount / 220));

  const dockButtonTitle =
    dockMode === 'auto'
      ? `Posición: automática (${
          effectiveDock === 'right' ? 'derecha en PC' : 'abajo en móvil'
        }). Pulsa para mover a la derecha`
      : dockMode === 'right'
        ? 'Posición: derecha. Pulsa para mover a la izquierda'
        : dockMode === 'left'
          ? 'Posición: izquierda. Pulsa para mover abajo'
          : 'Posición: abajo. Pulsa para modo automático';

  const containerPositionClass =
    effectiveDock === 'right'
      ? 'fixed right-2.5 sm:right-4 top-1/2 -translate-y-1/2 z-30 flex flex-col items-end gap-2 pointer-events-none'
      : effectiveDock === 'left'
        ? 'fixed left-2.5 sm:left-4 top-1/2 -translate-y-1/2 z-30 flex flex-col items-start gap-2 pointer-events-none'
        : 'fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[min(96vw,46rem)] flex flex-col items-center gap-2 pointer-events-none';

  const panelBtn =
    'px-2.5 py-1 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 hover:border-accent-gold transition-colors disabled:opacity-35';
  const panelBtnPrimary =
    'px-2.5 py-1 rounded-full text-xs font-medium bg-accent-gold text-light-on-primary-container hover:opacity-90 transition-opacity';

  const barItems = activeTools.map((t) => {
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
        onClick={() => runTool(t.id)}
        className={`w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 transition-colors ${
          active
            ? 'bg-accent-gold text-light-on-primary-container'
            : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface dark:hover:bg-dark-surface'
        } disabled:opacity-35 disabled:pointer-events-none`}
      >
        {t.icon}
      </button>
    );
  });

  const anchorEl = anchorRef?.current;
  void anchorEl;
  return (
    <div className={containerPositionClass}>
      {/* Panel de gestión: Mis herramientas */}
      {manageOpen && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[55vh] overflow-y-auto flex flex-col gap-3 p-4 rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low shadow-md">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {effectiveDock === 'left' ? (
                <ArrowLeftToLine className="w-4 h-4 text-accent-gold" />
              ) : effectiveDock === 'right' ? (
                <ArrowRightToLine className="w-4 h-4 text-accent-gold" />
              ) : (
                <SlidersHorizontal className="w-4 h-4 text-accent-gold" />
              )}
              <h3 className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                Mis herramientas en la barra
              </h3>
            </div>
            <button
              type="button"
              aria-label="Cerrar panel de herramientas"
              onClick={() => setManageOpen(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 hover:border-accent-gold"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>

          {/* Activas */}
          <section className="flex flex-col gap-1.5">
            <h4 className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
              En la barra ({activeTools.length})
            </h4>
            {activeTools.length === 0 && (
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No tienes herramientas activas. Añade alguna desde abajo.
              </p>
            )}
            <ul className="flex flex-col gap-1.5">
              {activeTools.map((t, i) => (
                <li
                  key={t.id}
                  className="flex items-center gap-2 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface px-2.5 py-1.5"
                >
                  <span className="w-6 inline-flex items-center justify-center shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {t.icon}
                  </span>
                  <span className="flex-1 min-w-0 truncate text-xs text-light-on-surface dark:text-dark-on-surface">
                    {t.label}
                  </span>
                  <button
                    type="button"
                    aria-label={`Mover ${t.label} hacia arriba`}
                    title="Subir en la barra"
                    disabled={i === 0}
                    onClick={() => moveTool(t.id, -1)}
                    className={`${panelBtn} !px-2`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Mover ${t.label} hacia abajo`}
                    title="Bajar en la barra"
                    disabled={i === activeTools.length - 1}
                    onClick={() => moveTool(t.id, 1)}
                    className={`${panelBtn} !px-2`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Guardar ${t.label}`}
                    onClick={() => saveAway(t.id)}
                    className={panelBtn}
                  >
                    Guardar
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Guardadas */}
          <section className="flex flex-col gap-1.5">
            <h4 className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
              Guardadas / Más herramientas ({savedTools.length})
            </h4>
            {savedTools.length === 0 && (
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Todas tus herramientas ya están en la barra.
              </p>
            )}
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {savedTools.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-2 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface px-2.5 py-1.5"
                >
                  <span className="w-6 inline-flex items-center justify-center shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {t.icon}
                  </span>
                  <span className="flex-1 min-w-0 truncate text-xs text-light-on-surface dark:text-dark-on-surface">
                    {t.label}
                  </span>
                  <button
                    type="button"
                    aria-label={`Usar ${t.label} ahora`}
                    onClick={() => useNow(t.id)}
                    className={panelBtnPrimary}
                  >
                    Usar ahora
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setManageOpen(false)}
              className={panelBtn}
            >
              Salir
            </button>
            <button type="button" onClick={resetTools} className={panelBtn}>
              Volver a lo básico
            </button>
          </div>
        </div>
      )}

      {/* Panel: Selector de personaje */}
      {extraPanel === 'who' && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[45vh] overflow-y-auto flex flex-col gap-2.5 p-4 rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
              Insertar diálogo de personaje
            </span>
            <button
              type="button"
              aria-label="Cerrar panel de personajes"
              onClick={() => onChangeExtraPanel('none')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 hover:border-accent-gold"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {characterNames.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onInsertDialogue(name)}
                className="px-3.5 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90"
              >
                {name}
              </button>
            ))}
            {characterNames.length === 0 && (
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Aún no tienes personajes creados. Crea uno rápido abajo:
              </span>
            )}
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
              placeholder="Nombre de personaje nuevo…"
              className="flex-1 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
            <button
              type="button"
              onClick={onCreateAndUseChar}
              className="px-3.5 py-1.5 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium hover:border-accent-gold"
            >
              Crear y usar
            </button>
          </div>
        </div>
      )}

      {/* Panel: Símbolos literarios en español */}
      {extraPanel === 'symbols' && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[45vh] overflow-y-auto flex flex-col gap-2.5 p-4 rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Símbolos y puntuación literaria
            </span>
            <button
              type="button"
              aria-label="Cerrar símbolos"
              onClick={() => onChangeExtraPanel('none')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 hover:border-accent-gold"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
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
                className="h-8 min-w-10 px-2.5 rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-sm font-headline hover:border-accent-gold transition-colors"
              >
                {sym.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Panel: Buscar y reemplazar */}
      {extraPanel === 'find' && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[45vh] overflow-y-auto flex flex-col gap-2.5 p-4 rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Buscar y reemplazar en el capítulo
            </span>
            <button
              type="button"
              aria-label="Cerrar búsqueda"
              onClick={() => onChangeExtraPanel('none')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 hover:border-accent-gold"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={findQuery}
              onChange={(e) => onChangeFindQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onFindNext();
                }
              }}
              placeholder="Buscar texto…"
              className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
            <input
              type="text"
              value={replaceQuery}
              onChange={(e) => onChangeReplaceQuery(e.target.value)}
              placeholder="Reemplazar por…"
              className="rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onFindNext}
                className="px-3.5 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                Siguiente
              </button>
              <button
                type="button"
                onClick={onReplaceAll}
                className="px-3.5 py-1.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium hover:border-accent-gold"
              >
                Reemplazar todo
              </button>
            </div>
            {findMessage && (
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {findMessage}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Métricas discretas flotantes */}
      {!isSideDock && (
        <p className="pointer-events-auto text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant px-3.5 py-1 rounded-full bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 border border-light-outline-variant/65 dark:border-dark-outline-variant/65 backdrop-blur-sm text-center shadow-xs">
          {wordCount.toLocaleString('es')} pal. · {charCount.toLocaleString('es')}{' '}
          car. · {wordCount > 0 ? `~${readingMinutes} min lectura · ` : ''}
          {saveStatus}
        </p>
      )}

      {/* Dock principal de herramientas */}
      <div
        className={`pointer-events-auto relative border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md shadow-sm flex p-1 gap-0.5 ${
          isSideDock
            ? 'flex-col max-h-[76vh] w-10 rounded-3xl items-center'
            : 'items-center w-full max-w-full rounded-full'
        }`}
      >
        {/* Botón flecha anterior */}
        {!expanded && canScrollPrev && (
          <button
            type="button"
            aria-label={
              isSideDock
                ? 'Desplazar barra hacia arriba'
                : 'Desplazar barra a la izquierda'
            }
            title={isSideDock ? 'Desplazar arriba' : 'Desplazar izquierda'}
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(-220)}
            className="w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 bg-light-surface dark:bg-dark-surface border border-light-outline-variant/65 dark:border-dark-outline-variant/65 text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold transition-colors"
          >
            {isSideDock ? (
              <ArrowUp className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}

        {/* Contenedor desplazable o expandido */}
        <div
          ref={scrollRef}
          onScroll={updateScrollArrows}
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUpOrLeave}
          onMouseLeave={handleMouseUpOrLeave}
          onClickCapture={handleClickCapture}
          className={
            isSideDock
              ? 'flex-1 min-h-0 flex flex-col items-center gap-0.5 overflow-y-auto no-scrollbar py-1 scroll-smooth cursor-grab active:cursor-grabbing'
              : expanded
                ? 'flex-1 flex flex-wrap items-center justify-center gap-1 py-0.5 px-1'
                : 'flex-1 min-w-0 flex items-center gap-0.5 overflow-x-auto no-scrollbar px-1 scroll-smooth cursor-grab active:cursor-grabbing'
          }
        >
          {activeTools.length === 0 && (
            <span className="px-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
              Toca el botón de ajustes para elegir tus herramientas
            </span>
          )}
          {barItems}
        </div>

        {/* Botón flecha siguiente */}
        {!expanded && canScrollNext && (
          <button
            type="button"
            aria-label={
              isSideDock
                ? 'Desplazar barra hacia abajo'
                : 'Desplazar barra a la derecha'
            }
            title={isSideDock ? 'Desplazar abajo' : 'Desplazar derecha'}
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(220)}
            className="w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 bg-light-surface dark:bg-dark-surface border border-light-outline-variant/65 dark:border-dark-outline-variant/65 text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold transition-colors"
          >
            {isSideDock ? (
              <ArrowDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </button>
        )}

        {/* Botón Posición de barra */}
        <button
          type="button"
          title={dockButtonTitle}
          aria-label="Cambiar posición de la barra"
          onPointerDown={keepFocus}
          onClick={cycleDockMode}
          className={`w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 transition-colors border ${
            isSideDock
              ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
              : 'border-light-outline-variant/65 dark:border-dark-outline-variant/65 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
        </button>

        {/* Botón Expandir / Compactar */}
        {!isSideDock && (
          <button
            type="button"
            title={
              expanded
                ? 'Compactar en una sola fila desplazable'
                : 'Mostrar todas las herramientas de la barra en varias filas'
            }
            aria-label={expanded ? 'Compactar barra' : 'Expandir barra'}
            onPointerDown={keepFocus}
            onClick={() => setExpanded((v) => !v)}
            className={`w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 transition-colors border ${
              expanded
                ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
                : 'border-light-outline-variant/65 dark:border-dark-outline-variant/65 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {expanded ? (
              <Rows2 className="w-3.5 h-3.5" />
            ) : (
              <LayoutGrid className="w-3.5 h-3.5" />
            )}
          </button>
        )}

        {/* Botón Mis herramientas */}
        <button
          type="button"
          title="Elegir qué herramientas ver en la barra"
          aria-label="Mis herramientas"
          aria-expanded={manageOpen}
          onPointerDown={keepFocus}
          onClick={toggleManage}
          className={`w-8 h-8 inline-flex items-center justify-center rounded-full shrink-0 transition-colors border ${
            manageOpen
              ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
              : 'border-light-outline-variant/65 dark:border-dark-outline-variant/65 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
