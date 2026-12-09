import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  CopyPlus,
  Crosshair,
  Download,
  FileText,
  Heading1,
  Heading2,
  ImagePlus,
  IndentIncrease,
  Italic,
  LayoutGrid,
  List,
  MessageSquareQuote,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  Rows2,
  Search,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Strikethrough,
  Trash2,
  Type,
  Undo2,
  UserPlus,
  X,
} from 'lucide-react';
import { ChapterBlock, TextAlign } from '../../types/nanto';

export type ExtraToolbarPanel = 'none' | 'who' | 'find' | 'symbols';
export type ToolbarDockMode = 'auto' | 'bottom' | 'right' | 'left';

interface EditorToolbarProps {
  anchorRef?: React.RefObject<HTMLDivElement | null>;
  activeBlock: ChapterBlock | undefined;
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
  onSetAlign: (align: TextAlign) => void;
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

const SYMBOL_ITEMS: Array<{
  label: string;
  title: string;
  before: string;
  after?: string;
}> = [
  { label: '—', title: 'Raya de diálogo', before: '—' },
  { label: '«»', title: 'Comillas angulares', before: '«', after: '»' },
  { label: '“”', title: 'Comillas inglesas', before: '“', after: '”' },
  { label: '‘’', title: 'Comillas simples', before: '‘', after: '’' },
  { label: '…', title: 'Puntos suspensivos', before: '…' },
  { label: '¿?', title: 'Signos de interrogación', before: '¿', after: '?' },
  { label: '¡!', title: 'Signos de exclamación', before: '¡', after: '!' },
  { label: '•', title: 'Viñeta', before: '• ' },
  { label: '◇', title: 'Rombo separador', before: '◇' },
  { label: '✦', title: 'Estrella de escena', before: '✦' },
  { label: '***', title: 'Corte de escena', before: '* * *' },
  { label: '§', title: 'Signo de sección', before: '§ ' },
];

/**
 * Herramientas que se ven en la barra la primera vez.
 * Todas las demás quedan en "Guardadas / Más herramientas".
 */
const DEFAULT_ACTIVE: string[] = [
  'undo',
  'redo',
  'dialogue',
  'narrator',
  'paragraph',
  'pin',
  'bold',
  'italic',
  'h1',
  'separator',
  'symbols',
  'find',
  'notes',
  'read',
];

/** Clave donde se recuerda la elección en este dispositivo */
const STORAGE_KEY = 'nanto.toolbar.active.v1';
const DOCK_STORAGE_KEY = 'nanto.toolbar.dock.v1';

const loadActiveIds = (): string[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ACTIVE;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_ACTIVE;
    return parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    return DEFAULT_ACTIVE;
  }
};

const loadDockMode = (): ToolbarDockMode => {
  try {
    const raw = localStorage.getItem(DOCK_STORAGE_KEY);
    if (raw === 'auto' || raw === 'bottom' || raw === 'right' || raw === 'left') {
      return raw;
    }
    return 'auto';
  } catch {
    return 'auto';
  }
};

interface ToolDef {
  id: string;
  /** Las herramientas del mismo grupo van juntas, con una raya entre grupos */
  group: string;
  /** Nombre en lenguaje sencillo para el menú */
  label: string;
  title: string;
  icon: React.ReactNode;
  /** Texto que se ve junto al icono en la barra (opcional) */
  text?: string;
  textClass?: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  /** Para herramientas con diseño propio (tamaño de letra) */
  custom?: React.ReactNode;
}

const Divider = ({ vertical = false }: { vertical?: boolean }) => (
  <span
    aria-hidden="true"
    className={
      vertical
        ? 'h-px w-5 bg-light-outline-variant/80 dark:bg-dark-outline-variant/80 my-0.5 shrink-0 self-center'
        : 'w-px h-5 bg-light-outline-variant/80 dark:bg-dark-outline-variant/80 mx-0.5 shrink-0 self-center'
    }
  />
);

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
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startScrollLeft: number;
    startScrollTop: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startScrollLeft: 0,
    startScrollTop: 0,
    moved: false,
  });

  const [expanded, setExpanded] = useState(false);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const [copiedFlash, setCopiedFlash] = useState(false);
  const [dockMode, setDockMode] = useState<ToolbarDockMode>(loadDockMode);
  const [isLandscape, setIsLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );
  const [desktopBounds, setDesktopBounds] = useState<{
    left: number;
    width: number;
  } | null>(null);

  // Herramientas activas (en orden) y panel para elegirlas
  const [activeIds, setActiveIds] = useState<string[]>(loadActiveIds);
  const [manageOpen, setManageOpen] = useState(false);

  const effectiveSide: 'bottom' | 'left' | 'right' =
    dockMode === 'auto' ? (isLandscape ? 'right' : 'bottom') : dockMode;
  const isSideDock = effectiveSide === 'left' || effectiveSide === 'right';

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(activeIds));
    } catch {
      /* si el navegador no deja guardar, la barra sigue funcionando */
    }
  }, [activeIds]);

  useEffect(() => {
    try {
      localStorage.setItem(DOCK_STORAGE_KEY, dockMode);
    } catch {
      /* ignora error de almacenamiento */
    }
  }, [dockMode]);

  useEffect(() => {
    const handleOrientation = () => {
      if (typeof window === 'undefined') return;
      setIsLandscape(window.innerWidth > window.innerHeight);
    };
    handleOrientation();
    window.addEventListener('resize', handleOrientation);
    window.addEventListener('orientationchange', handleOrientation);
    return () => {
      window.removeEventListener('resize', handleOrientation);
      window.removeEventListener('orientationchange', handleOrientation);
    };
  }, []);

  const cycleDockMode = () => {
    setDockMode((prev) => {
      if (prev === 'auto') return 'right';
      if (prev === 'right') return 'left';
      if (prev === 'left') return 'bottom';
      return 'auto';
    });
  };

  const dockButtonTitle =
    dockMode === 'auto'
      ? `Posición automática (${isLandscape ? 'lateral en horizontal' : 'inferior en vertical'}) · Toca para fijar a la derecha`
      : dockMode === 'right'
        ? 'Barra fijada a la derecha · Toca para mover a la izquierda'
        : dockMode === 'left'
          ? 'Barra fijada a la izquierda · Toca para mover abajo'
          : 'Barra fijada abajo · Toca para modo automático';

  const updateDesktopBounds = useCallback(() => {
    if (typeof window === 'undefined' || window.innerWidth < 1024) {
      setDesktopBounds(null);
      return;
    }
    const anchor = anchorRef?.current;
    if (!anchor) {
      setDesktopBounds(null);
      return;
    }
    const rect = anchor.getBoundingClientRect();
    setDesktopBounds({
      left: Math.round(rect.left),
      width: Math.round(rect.width),
    });
  }, [anchorRef]);

  useEffect(() => {
    updateDesktopBounds();
    const anchor = anchorRef?.current;
    const ro = new ResizeObserver(updateDesktopBounds);
    if (anchor) ro.observe(anchor);
    if (anchor?.parentElement) ro.observe(anchor.parentElement);

    const onResize = () => updateDesktopBounds();
    const onTransitionEnd = () => updateDesktopBounds();

    window.addEventListener('resize', onResize);
    window.addEventListener('transitionend', onTransitionEnd);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('transitionend', onTransitionEnd);
    };
  }, [anchorRef, updateDesktopBounds]);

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
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateScrollArrows);
    ro.observe(el);
    window.addEventListener('resize', updateScrollArrows);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateScrollArrows);
    };
  }, [updateScrollArrows]);

  // Al cambiar las herramientas activas o el modo lateral/inferior, recalcula las flechas
  useEffect(() => {
    updateScrollArrows();
  }, [activeIds, isSideDock, updateScrollArrows]);

  const scrollByAmount = (delta: number) => {
    const el = scrollRef.current;
    if (!el) return;
    if (isSideDock) {
      el.scrollBy({ top: delta, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  // Permite desplazar la barra con la rueda del ratón en computadora
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (expanded) return;
    const el = scrollRef.current;
    if (!el) return;
    if (isSideDock) {
      if (el.scrollHeight <= el.clientHeight) return;
      el.scrollTop += e.deltaY;
      updateScrollArrows();
      return;
    }
    if (el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
      updateScrollArrows();
    }
  };

  // Permite arrastrar con el ratón sin robar clics
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (expanded || e.button !== 0) return;
    const el = scrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: el.scrollLeft,
      startScrollTop: el.scrollTop,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active || expanded) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      st.moved = true;
    }
    if (st.moved && scrollRef.current) {
      if (isSideDock) {
        scrollRef.current.scrollTop = st.startScrollTop - dy;
      } else {
        scrollRef.current.scrollLeft = st.startScrollLeft - dx;
      }
      updateScrollArrows();
    }
  };

  const handleMouseUpOrLeave = () => {
    if (dragStateRef.current.active) {
      dragStateRef.current.active = false;
      window.setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 0);
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragStateRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const blockText = activeBlock?.t || '';
  const isH1 = blockText.startsWith('# ');
  const isH2 = blockText.startsWith('## ');
  const isQuote = blockText.startsWith('> ');
  const currentAlign: TextAlign = activeBlock?.al || 'left';
  const isIndented = Boolean(activeBlock?.ind);
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 220));

  const btnBase =
    'h-8 px-2 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors select-none disabled:opacity-35 disabled:pointer-events-none focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold';
  const btnIdle =
    'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high';
  const btnActive =
    'bg-accent-gold text-light-on-primary-container shadow-sm';
  const btnClass = (active = false) =>
    `${btnBase} ${active ? btnActive : btnIdle}`;

  // Botones pequeños del panel "Mis herramientas"
  const panelBtn =
    'h-8 px-2.5 inline-flex items-center justify-center gap-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold transition-colors disabled:opacity-35 disabled:pointer-events-none focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold';
  const panelBtnPrimary =
    'h-8 px-2.5 inline-flex items-center justify-center gap-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 bg-accent-gold text-light-on-primary-container hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold';

  const keepFocus = (e: React.PointerEvent) => {
    e.preventDefault();
  };

  const handleCopy = () => {
    onCopyChapter();
    setCopiedFlash(true);
    window.setTimeout(() => setCopiedFlash(false), 1600);
  };

  const togglePanel = (p: ExtraToolbarPanel) => {
    setManageOpen(false);
    onChangeExtraPanel(extraPanel === p ? 'none' : p);
  };

  const toggleManage = () => {
    if (!manageOpen) onChangeExtraPanel('none');
    setManageOpen((v) => !v);
  };

  /* ---------- Catálogo de todas las herramientas ---------- */
  const ic = 'w-3.5 h-3.5';

  const fontSizeWidget = (
    <div
      className={`inline-flex items-center rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-0.5 shrink-0 ${
        isSideDock ? 'flex-col w-8 py-0.5' : 'h-8 px-0.5'
      }`}
    >
      <button
        type="button"
        title={isSideDock ? 'Aumentar tamaño de letra' : 'Reducir tamaño de letra'}
        aria-label={isSideDock ? 'Aumentar letra' : 'Reducir letra'}
        disabled={isSideDock ? fontSize >= 32 : fontSize <= 14}
        onPointerDown={keepFocus}
        onClick={() => onChangeFontSize(isSideDock ? 2 : -2)}
        className="w-6 h-6 inline-flex items-center justify-center rounded text-xs font-mono hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-35"
      >
        {isSideDock ? '+' : '−'}
      </button>
      <span
        title="Tamaño actual"
        className="px-1 py-0.5 text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center gap-0.5"
      >
        {!isSideDock && <Type className="w-3 h-3" />}
        {fontSize}
      </span>
      <button
        type="button"
        title={isSideDock ? 'Reducir tamaño de letra' : 'Aumentar tamaño de letra'}
        aria-label={isSideDock ? 'Reducir letra' : 'Aumentar letra'}
        disabled={isSideDock ? fontSize <= 14 : fontSize >= 32}
        onPointerDown={keepFocus}
        onClick={() => onChangeFontSize(isSideDock ? -2 : 2)}
        className="w-6 h-6 inline-flex items-center justify-center rounded text-xs font-mono hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-35"
      >
        {isSideDock ? '−' : '+'}
      </button>
    </div>
  );

  const ALL_TOOLS: ToolDef[] = [
    // Historial
    { id: 'undo', group: 'historial', label: 'Deshacer', title: 'Deshacer (Ctrl+Z)', icon: <Undo2 className={ic} />, onClick: onUndo, disabled: !canUndo },
    { id: 'redo', group: 'historial', label: 'Rehacer', title: 'Rehacer (Ctrl+Shift+Z)', icon: <Redo2 className={ic} />, onClick: onRedo, disabled: !canRedo },

    // Bloques narrativos
    { id: 'dialogue', group: 'narrativa', label: 'Diálogo de personaje', title: 'Insertar diálogo de personaje', icon: <UserPlus className={ic} />, text: isSideDock ? undefined : 'Diálogo', onClick: () => togglePanel('who'), active: extraPanel === 'who' },
    { id: 'narrator', group: 'narrativa', label: 'Raya de narrador', title: 'Insertar línea con raya de narrador (—)', icon: <Minus className={ic} />, text: isSideDock ? undefined : 'Raya', onClick: onInsertNarrator },
    { id: 'paragraph', group: 'narrativa', label: 'Párrafo nuevo', title: 'Añadir nuevo párrafo', icon: <Pilcrow className={ic} />, text: isSideDock ? undefined : 'Párrafo', onClick: onInsertParagraph },
    { id: 'pin', group: 'narrativa', label: 'Nota adhesiva (post-it)', title: 'Agregar nota adhesiva (post-it)', icon: <StickyNote className={ic} />, text: isSideDock ? undefined : 'Post-it', onClick: onAddPin },
    { id: 'image', group: 'narrativa', label: 'Imagen', title: 'Insertar imagen en el capítulo', icon: <ImagePlus className={ic} />, text: isSideDock ? undefined : 'Imagen', textClass: 'hidden sm:inline', onClick: onInsertImage },

    // Formato de texto
    { id: 'bold', group: 'formato', label: 'Negrita', title: 'Negrita (Ctrl+B)', icon: <Bold className={ic} />, onClick: () => onWrapSelection('**', '**') },
    { id: 'italic', group: 'formato', label: 'Cursiva', title: 'Cursiva (Ctrl+I)', icon: <Italic className={ic} />, onClick: () => onWrapSelection('_', '_') },
    { id: 'strike', group: 'formato', label: 'Tachado', title: 'Tachado (~~texto~~)', icon: <Strikethrough className={ic} />, onClick: () => onWrapSelection('~~', '~~') },
    { id: 'h1', group: 'formato', label: 'Título de sección', title: 'Título de sección (#)', icon: <Heading1 className={ic} />, onClick: () => onToggleHeading(1), active: isH1 && !isH2 },
    { id: 'h2', group: 'formato', label: 'Subtítulo', title: 'Subtítulo (##)', icon: <Heading2 className={ic} />, onClick: () => onToggleHeading(2), active: isH2 },
    { id: 'quote', group: 'formato', label: 'Cita o epígrafe', title: 'Cita o epígrafe (>)', icon: <Quote className={ic} />, onClick: onToggleBlockquote, active: isQuote },
    { id: 'list', group: 'formato', label: 'Lista con viñetas', title: 'Lista con viñetas', icon: <List className={ic} />, onClick: () => onWrapSelection('\n• ') },
    { id: 'separator', group: 'formato', label: 'Separador de escena', title: 'Separador de escena (◇)', icon: <span className="font-headline text-sm leading-none">◇</span>, onClick: onInsertSeparator },
    { id: 'symbols', group: 'formato', label: 'Símbolos literarios', title: 'Símbolos literarios («» “” — … ¿? ¡!)', icon: <MessageSquareQuote className={ic} />, text: isSideDock ? undefined : '«»', onClick: () => togglePanel('symbols'), active: extraPanel === 'symbols' },

    // Alineación y sangría
    { id: 'alignLeft', group: 'alinear', label: 'Alinear a la izquierda', title: 'Alinear a la izquierda', icon: <AlignLeft className={ic} />, onClick: () => onSetAlign('left'), active: currentAlign === 'left' },
    { id: 'alignCenter', group: 'alinear', label: 'Centrar párrafo', title: 'Centrar párrafo', icon: <AlignCenter className={ic} />, onClick: () => onSetAlign('center'), active: currentAlign === 'center' },
    { id: 'alignRight', group: 'alinear', label: 'Alinear a la derecha', title: 'Alinear a la derecha', icon: <AlignRight className={ic} />, onClick: () => onSetAlign('right'), active: currentAlign === 'right' },
    { id: 'alignJustify', group: 'alinear', label: 'Justificar párrafo', title: 'Justificar párrafo', icon: <AlignJustify className={ic} />, onClick: () => onSetAlign('justify'), active: currentAlign === 'justify' },
    { id: 'indent', group: 'alinear', label: 'Sangría de primera línea', title: 'Sangría de primera línea', icon: <IndentIncrease className={ic} />, onClick: onToggleIndent, active: isIndented },

    // Tamaño de letra y enfoque
    { id: 'fontsize', group: 'vista', label: 'Tamaño de letra', title: 'Tamaño de letra', icon: <Type className={ic} />, custom: fontSizeWidget },
    { id: 'focus', group: 'vista', label: 'Modo enfoque', title: 'Modo máquina de escribir (centrar línea activa)', icon: <Crosshair className={ic} />, text: isSideDock ? undefined : 'Enfoque', textClass: 'hidden sm:inline', onClick: onToggleCenterMode, active: centerMode },

    // Orden y gestión del bloque activo
    { id: 'moveUp', group: 'bloque', label: 'Subir bloque', title: 'Subir bloque', icon: <ArrowUp className={ic} />, onClick: () => onMoveBlock(-1), disabled: activeBlockIdx <= 0 },
    { id: 'moveDown', group: 'bloque', label: 'Bajar bloque', title: 'Bajar bloque', icon: <ArrowDown className={ic} />, onClick: () => onMoveBlock(1), disabled: activeBlockIdx >= blockCount - 1 },
    { id: 'duplicate', group: 'bloque', label: 'Duplicar bloque', title: 'Duplicar bloque actual', icon: <CopyPlus className={ic} />, onClick: onDuplicateBlock },
    { id: 'remove', group: 'bloque', label: 'Quitar bloque', title: 'Quitar etiqueta de diálogo o eliminar bloque', icon: <Trash2 className={ic} />, onClick: onRemoveBlock },

    // Herramientas de capítulo
    { id: 'find', group: 'capitulo', label: 'Buscar y reemplazar', title: 'Buscar y reemplazar (Ctrl+F)', icon: <Search className={ic} />, text: isSideDock ? undefined : 'Buscar', onClick: () => togglePanel('find'), active: extraPanel === 'find' },
    { id: 'notes', group: 'capitulo', label: 'Notas del capítulo', title: 'Notas del capítulo', icon: <FileText className={ic} />, text: isSideDock ? undefined : 'Notas', onClick: onOpenNotes },
    { id: 'review', group: 'capitulo', label: 'Revisar (corrector)', title: 'Corrector narrativo (solo lectura)', icon: <Sparkles className={ic} />, text: isSideDock ? undefined : 'Revisar', onClick: onOpenReview },
    { id: 'read', group: 'capitulo', label: 'Modo lectura', title: 'Modo lectura enriquecida', icon: <BookOpen className={ic} />, text: isSideDock ? undefined : 'Leer', onClick: onOpenRead },
    { id: 'copy', group: 'capitulo', label: 'Copiar capítulo', title: 'Copiar texto completo del capítulo', icon: copiedFlash ? <Check className={ic} /> : <Copy className={ic} />, text: isSideDock ? undefined : copiedFlash ? 'Copiado' : 'Copiar', textClass: 'hidden sm:inline', onClick: handleCopy, active: copiedFlash },
    { id: 'exportTxt', group: 'capitulo', label: 'Descargar como .txt', title: 'Descargar capítulo como .txt', icon: <Download className={ic} />, text: isSideDock ? undefined : '.txt', textClass: 'hidden sm:inline', onClick: onExportTxt },
  ];

  const toolById = new Map(ALL_TOOLS.map((t) => [t.id, t]));

  // Activas: en el orden que eligió la persona (se ignoran ids desconocidos)
  const activeTools = activeIds
    .map((id) => toolById.get(id))
    .filter((t): t is ToolDef => Boolean(t));
  const activeSet = new Set(activeTools.map((t) => t.id));
  // Guardadas: todo lo demás, con los datos intactos
  const savedTools = ALL_TOOLS.filter((t) => !activeSet.has(t.id));

  const useNow = (id: string) =>
    setActiveIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  const saveAway = (id: string) =>
    setActiveIds((prev) => prev.filter((x) => x !== id));
  const moveTool = (id: string, dir: -1 | 1) =>
    setActiveIds((prev) => {
      const ids = prev.filter((x) => toolById.has(x));
      const i = ids.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= ids.length) return ids;
      const next = [...ids];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const resetTools = () => setActiveIds(DEFAULT_ACTIVE);

  // Botones de la barra, con una raya entre grupos
  const barItems: React.ReactNode[] = [];
  activeTools.forEach((t, i) => {
    if (i > 0 && activeTools[i - 1].group !== t.group) {
      barItems.push(<Divider key={`div-${t.id}`} vertical={isSideDock} />);
    }
    if (t.custom) {
      barItems.push(<React.Fragment key={t.id}>{t.custom}</React.Fragment>);
      return;
    }
    barItems.push(
      <button
        key={t.id}
        type="button"
        title={t.title}
        aria-label={t.label}
        disabled={t.disabled}
        onPointerDown={keepFocus}
        onClick={t.onClick}
        className={`${btnClass(t.active)} ${isSideDock ? 'w-8 !px-0' : ''}`}
      >
        {t.icon}
        {t.text && <span className={t.textClass}>{t.text}</span>}
      </button>,
    );
  });

  const isDesktopFixed = !isSideDock && desktopBounds !== null;

  const containerStyle: React.CSSProperties | undefined = isSideDock
    ? effectiveSide === 'right'
      ? { right: '10px', top: '50%', transform: 'translateY(-50%)' }
      : { left: '10px', top: '50%', transform: 'translateY(-50%)' }
    : isDesktopFixed
      ? {
          left: `${desktopBounds.left}px`,
          width: `${desktopBounds.width}px`,
        }
      : undefined;

  const containerClass = isSideDock
    ? `fixed z-30 flex items-center gap-1.5 pointer-events-none max-h-[82vh] ${
        effectiveSide === 'right' ? 'flex-row-reverse' : 'flex-row'
      }`
    : isDesktopFixed
      ? 'fixed bottom-4 z-30 flex flex-col items-center gap-2 pointer-events-none transition-[left,width] duration-200'
      : 'sticky bottom-20 lg:fixed lg:bottom-4 z-30 flex flex-col items-center gap-2 pt-4 w-full pointer-events-none';

  return (
    <div style={containerStyle} className={containerClass}>
      {/* Panel: Mis herramientas (activas y guardadas) */}
      {manageOpen && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[55vh] overflow-y-auto flex flex-col gap-3 p-3.5 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
              Mis herramientas
            </span>
            <button
              type="button"
              aria-label="Cerrar mis herramientas"
              onClick={() => setManageOpen(false)}
              className="w-6 h-6 inline-flex items-center justify-center rounded-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Elige qué botones quieres ver en la barra. Los que quites quedan
            guardados abajo y puedes traerlos de vuelta cuando quieras. No se
            pierde nada.
          </p>

          {/* En la barra */}
          <section className="flex flex-col gap-1.5">
            <h4 className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
              En tu barra ({activeTools.length})
            </h4>
            {activeTools.length === 0 && (
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tu barra está vacía. Toca “Usar ahora” en una herramienta de
                abajo.
              </p>
            )}
            <ul className="flex flex-col gap-1">
              {activeTools.map((t, i) => (
                <li
                  key={t.id}
                  className="flex items-center gap-2 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-black/40 px-2 py-1"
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
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {savedTools.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-2 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-black/40 px-2 py-1"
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

          <div className="flex justify-end">
            <button type="button" onClick={resetTools} className={panelBtn}>
              Volver a lo básico
            </button>
          </div>
        </div>
      )}

      {/* Panel: Selector de personaje */}
      {extraPanel === 'who' && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[45vh] overflow-y-auto flex flex-col gap-2.5 p-3.5 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
              Insertar diálogo de personaje
            </span>
            <button
              type="button"
              aria-label="Cerrar panel de personajes"
              onClick={() => onChangeExtraPanel('none')}
              className="w-6 h-6 inline-flex items-center justify-center rounded-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {characterNames.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onInsertDialogue(name)}
                className="px-3 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90"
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
              className="flex-1 rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
            <button
              type="button"
              onClick={onCreateAndUseChar}
              className="px-3.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:border-accent-gold"
            >
              Crear y usar
            </button>
          </div>
        </div>
      )}

      {/* Panel: Símbolos literarios en español */}
      {extraPanel === 'symbols' && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[45vh] overflow-y-auto flex flex-col gap-2 p-3 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Símbolos y puntuación literaria
            </span>
            <button
              type="button"
              aria-label="Cerrar símbolos"
              onClick={() => onChangeExtraPanel('none')}
              className="w-6 h-6 inline-flex items-center justify-center rounded-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <X className="w-3.5 h-3.5" />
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
                className="h-8 min-w-10 px-2.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-black/60 text-sm font-headline hover:border-accent-gold transition-colors"
              >
                {sym.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Panel: Buscar y reemplazar */}
      {extraPanel === 'find' && (
        <div className="pointer-events-auto w-full max-w-2xl max-h-[45vh] overflow-y-auto flex flex-col gap-2.5 p-3.5 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              Buscar y reemplazar en el capítulo
            </span>
            <button
              type="button"
              aria-label="Cerrar búsqueda"
              onClick={() => onChangeExtraPanel('none')}
              className="w-6 h-6 inline-flex items-center justify-center rounded-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <X className="w-3.5 h-3.5" />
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
              className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
            <input
              type="text"
              value={replaceQuery}
              onChange={(e) => onChangeReplaceQuery(e.target.value)}
              placeholder="Reemplazar por…"
              className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onFindNext}
                className="px-3.5 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                Siguiente
              </button>
              <button
                type="button"
                onClick={onReplaceAll}
                className="px-3.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:border-accent-gold"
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
        <p className="pointer-events-auto text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant px-3 py-0.5 rounded-full bg-light-background/90 dark:bg-black/85 border border-light-outline-variant/50 dark:border-dark-outline-variant/50 backdrop-blur-sm text-center shadow-sm">
          {wordCount.toLocaleString('es')} pal. · {charCount.toLocaleString('es')}{' '}
          car. · {wordCount > 0 ? `~${readingMinutes} min lectura · ` : ''}
          {saveStatus}
        </p>
      )}

      {/* Dock principal de herramientas */}
      <div
        className={`pointer-events-auto relative rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md shadow-2xl flex p-1 gap-0.5 ${
          isSideDock
            ? 'flex-col max-h-[76vh] w-10 items-center'
            : 'items-center w-full max-w-full'
        }`}
      >
        {/* Botón flecha anterior (izquierda o arriba) */}
        {!expanded && canScrollPrev && (
          <button
            type="button"
            aria-label={isSideDock ? 'Desplazar barra hacia arriba' : 'Desplazar barra a la izquierda'}
            title={isSideDock ? 'Desplazar arriba' : 'Desplazar izquierda'}
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(-220)}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg shrink-0 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold transition-colors"
          >
            {isSideDock ? (
              <ArrowUp className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}

        {/* Contenedor desplazable (touch + wheel + drag-to-scroll) o expandido */}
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

        {/* Botón flecha siguiente (derecha o abajo) */}
        {!expanded && canScrollNext && (
          <button
            type="button"
            aria-label={isSideDock ? 'Desplazar barra hacia abajo' : 'Desplazar barra a la derecha'}
            title={isSideDock ? 'Desplazar abajo' : 'Desplazar derecha'}
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(220)}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg shrink-0 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold transition-colors"
          >
            {isSideDock ? (
              <ArrowDown className="w-4 h-4" />
            ) : (
              <ChevronRight className="w-4 h-4" />
            )}
          </button>
        )}

        {/* Botón Posición de barra: automático / derecha / izquierda / abajo */}
        <button
          type="button"
          title={dockButtonTitle}
          aria-label="Cambiar posición de la barra"
          onPointerDown={keepFocus}
          onClick={cycleDockMode}
          className={`w-8 h-8 inline-flex items-center justify-center rounded-lg shrink-0 transition-colors border ${
            isSideDock
              ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
              : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
        </button>

        {/* Botón Expandir / Compactar las herramientas activas */}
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
            className={`w-8 h-8 inline-flex items-center justify-center rounded-lg shrink-0 transition-colors border ${
              expanded
                ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
                : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {expanded ? (
              <Rows2 className="w-3.5 h-3.5" />
            ) : (
              <LayoutGrid className="w-3.5 h-3.5" />
            )}
          </button>
        )}

        {/* Botón Mis herramientas: elegir activas y guardadas (siempre visible) */}
        <button
          type="button"
          title="Elegir qué herramientas ver en la barra"
          aria-label="Mis herramientas"
          aria-expanded={manageOpen}
          onPointerDown={keepFocus}
          onClick={toggleManage}
          className={`w-8 h-8 inline-flex items-center justify-center rounded-lg shrink-0 transition-colors border ${
            manageOpen
              ? 'bg-accent-gold text-light-on-primary-container border-accent-gold'
              : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
