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

const Divider = () => (
  <span
    aria-hidden="true"
    className="w-px h-5 bg-light-outline-variant/80 dark:bg-dark-outline-variant/80 mx-0.5 shrink-0 self-center"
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
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });

  const [expanded, setExpanded] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [copiedFlash, setCopiedFlash] = useState(false);
  const [desktopBounds, setDesktopBounds] = useState<{
    left: number;
    width: number;
  } | null>(null);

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
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, [expanded]);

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

  const scrollByAmount = (delta: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  // Permite desplazar la barra horizontalmente con la rueda del ratón en computadora
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (expanded) return;
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
      updateScrollArrows();
    }
  };

  // Permite arrastrar horizontalmente con el ratón en escritorio sin robar clics
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (expanded || e.button !== 0) return;
    const el = scrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active || expanded) return;
    const dx = e.clientX - st.startX;
    if (Math.abs(dx) > 6) {
      st.moved = true;
    }
    if (st.moved && scrollRef.current) {
      scrollRef.current.scrollLeft = st.startScrollLeft - dx;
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

  const keepFocus = (e: React.PointerEvent) => {
    e.preventDefault();
  };

  const handleCopy = () => {
    onCopyChapter();
    setCopiedFlash(true);
    window.setTimeout(() => setCopiedFlash(false), 1600);
  };

  const togglePanel = (p: ExtraToolbarPanel) =>
    onChangeExtraPanel(extraPanel === p ? 'none' : p);

  const isDesktopFixed = desktopBounds !== null;

  return (
    <div
      style={
        isDesktopFixed
          ? {
              left: `${desktopBounds.left}px`,
              width: `${desktopBounds.width}px`,
            }
          : undefined
      }
      className={
        isDesktopFixed
          ? 'fixed bottom-4 z-30 flex flex-col items-center gap-2 pointer-events-none transition-[left,width] duration-200'
          : 'sticky bottom-20 lg:fixed lg:bottom-4 z-30 flex flex-col items-center gap-2 pt-4 w-full pointer-events-none'
      }
    >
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
      <p className="pointer-events-auto text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant px-3 py-0.5 rounded-full bg-light-background/90 dark:bg-black/85 border border-light-outline-variant/50 dark:border-dark-outline-variant/50 backdrop-blur-sm text-center shadow-sm">
        {wordCount.toLocaleString('es')} pal. · {charCount.toLocaleString('es')}{' '}
        car. · {wordCount > 0 ? `~${readingMinutes} min lectura · ` : ''}
        {saveStatus}
      </p>

      {/* Dock principal de herramientas (fijo relativo al área de texto en escritorio) */}
      <div className="pointer-events-auto relative w-full max-w-full rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md shadow-2xl flex items-center p-1 gap-0.5">
        {/* Botón flecha izquierda (funciona con clic en PC) */}
        {!expanded && canScrollLeft && (
          <button
            type="button"
            aria-label="Desplazar barra a la izquierda"
            title="Desplazar izquierda"
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(-260)}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg shrink-0 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        {/* Contenedor desplazable (touch + wheel + drag-to-scroll) o expandido en filas */}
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
            expanded
              ? 'flex-1 flex flex-wrap items-center justify-center gap-1 py-0.5 px-1'
              : 'flex-1 min-w-0 flex items-center gap-0.5 overflow-x-auto no-scrollbar px-1 scroll-smooth cursor-grab active:cursor-grabbing'
          }
        >
          {/* 1. Historial */}
          <button
            type="button"
            disabled={!canUndo}
            title="Deshacer (Ctrl+Z)"
            aria-label="Deshacer"
            onPointerDown={keepFocus}
            onClick={onUndo}
            className={btnClass()}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            title="Rehacer (Ctrl+Shift+Z)"
            aria-label="Rehacer"
            onPointerDown={keepFocus}
            onClick={onRedo}
            className={btnClass()}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <Divider />

          {/* 2. Bloques narrativos */}
          <button
            type="button"
            title="Insertar diálogo de personaje"
            onPointerDown={keepFocus}
            onClick={() => togglePanel('who')}
            className={btnClass(extraPanel === 'who')}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Diálogo</span>
          </button>
          <button
            type="button"
            title="Insertar línea con raya de narrador (—)"
            onPointerDown={keepFocus}
            onClick={onInsertNarrator}
            className={btnClass()}
          >
            <Minus className="w-3.5 h-3.5" />
            <span>Raya</span>
          </button>
          <button
            type="button"
            title="Añadir nuevo párrafo"
            onPointerDown={keepFocus}
            onClick={onInsertParagraph}
            className={btnClass()}
          >
            <Pilcrow className="w-3.5 h-3.5" />
            <span>Párrafo</span>
          </button>
          <button
            type="button"
            title="Agregar nota adhesiva (post-it)"
            onPointerDown={keepFocus}
            onClick={onAddPin}
            className={btnClass()}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>Post-it</span>
          </button>
          <button
            type="button"
            title="Insertar imagen en el capítulo"
            onPointerDown={keepFocus}
            onClick={onInsertImage}
            className={btnClass()}
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Imagen</span>
          </button>

          <Divider />

          {/* 3. Formato de texto */}
          <button
            type="button"
            title="Negrita (Ctrl+B)"
            aria-label="Negrita"
            onPointerDown={keepFocus}
            onClick={() => onWrapSelection('**', '**')}
            className={btnClass()}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Cursiva (Ctrl+I)"
            aria-label="Cursiva"
            onPointerDown={keepFocus}
            onClick={() => onWrapSelection('_', '_')}
            className={btnClass()}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Tachado (~~texto~~)"
            aria-label="Tachado"
            onPointerDown={keepFocus}
            onClick={() => onWrapSelection('~~', '~~')}
            className={btnClass()}
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Título de sección (#)"
            aria-label="Título H1"
            onPointerDown={keepFocus}
            onClick={() => onToggleHeading(1)}
            className={btnClass(isH1 && !isH2)}
          >
            <Heading1 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Subtítulo (##)"
            aria-label="Subtítulo H2"
            onPointerDown={keepFocus}
            onClick={() => onToggleHeading(2)}
            className={btnClass(isH2)}
          >
            <Heading2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Cita o epígrafe (>)"
            aria-label="Cita"
            onPointerDown={keepFocus}
            onClick={onToggleBlockquote}
            className={btnClass(isQuote)}
          >
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Lista con viñetas"
            aria-label="Lista"
            onPointerDown={keepFocus}
            onClick={() => onWrapSelection('\n• ')}
            className={btnClass()}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Separador de escena (◇)"
            onPointerDown={keepFocus}
            onClick={onInsertSeparator}
            className={btnClass()}
          >
            <span className="font-headline text-sm leading-none">◇</span>
          </button>
          <button
            type="button"
            title="Símbolos literarios («» “” — … ¿? ¡!)"
            onPointerDown={keepFocus}
            onClick={() => togglePanel('symbols')}
            className={btnClass(extraPanel === 'symbols')}
          >
            <MessageSquareQuote className="w-3.5 h-3.5" />
            <span>«»</span>
          </button>

          <Divider />

          {/* 4. Alineación y sangría */}
          <button
            type="button"
            title="Alinear a la izquierda"
            aria-label="Alinear izquierda"
            onPointerDown={keepFocus}
            onClick={() => onSetAlign('left')}
            className={btnClass(currentAlign === 'left')}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Centrar párrafo"
            aria-label="Centrar"
            onPointerDown={keepFocus}
            onClick={() => onSetAlign('center')}
            className={btnClass(currentAlign === 'center')}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Alinear a la derecha"
            aria-label="Alinear derecha"
            onPointerDown={keepFocus}
            onClick={() => onSetAlign('right')}
            className={btnClass(currentAlign === 'right')}
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Justificar párrafo"
            aria-label="Justificar"
            onPointerDown={keepFocus}
            onClick={() => onSetAlign('justify')}
            className={btnClass(currentAlign === 'justify')}
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Sangría de primera línea"
            aria-label="Sangría"
            onPointerDown={keepFocus}
            onClick={onToggleIndent}
            className={btnClass(isIndented)}
          >
            <IndentIncrease className="w-3.5 h-3.5" />
          </button>

          <Divider />

          {/* 5. Tamaño tipográfico preciso */}
          <div className="inline-flex items-center rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant/60 h-8 px-0.5 shrink-0">
            <button
              type="button"
              title="Reducir tamaño de letra"
              aria-label="Reducir letra"
              disabled={fontSize <= 14}
              onPointerDown={keepFocus}
              onClick={() => onChangeFontSize(-2)}
              className="w-6 h-6 inline-flex items-center justify-center rounded text-xs font-mono hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-35"
            >
              −
            </button>
            <span
              title="Tamaño actual"
              className="px-1 text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-0.5"
            >
              <Type className="w-3 h-3" />
              {fontSize}
            </span>
            <button
              type="button"
              title="Aumentar tamaño de letra"
              aria-label="Aumentar letra"
              disabled={fontSize >= 32}
              onPointerDown={keepFocus}
              onClick={() => onChangeFontSize(2)}
              className="w-6 h-6 inline-flex items-center justify-center rounded text-xs font-mono hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-35"
            >
              +
            </button>
          </div>

          <button
            type="button"
            title="Modo máquina de escribir (centrar línea activa)"
            onPointerDown={keepFocus}
            onClick={onToggleCenterMode}
            className={btnClass(centerMode)}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Enfoque</span>
          </button>

          <Divider />

          {/* 6. Orden y gestión del bloque activo */}
          <button
            type="button"
            disabled={activeBlockIdx <= 0}
            title="Subir bloque"
            aria-label="Subir bloque"
            onPointerDown={keepFocus}
            onClick={() => onMoveBlock(-1)}
            className={btnClass()}
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={activeBlockIdx >= blockCount - 1}
            title="Bajar bloque"
            aria-label="Bajar bloque"
            onPointerDown={keepFocus}
            onClick={() => onMoveBlock(1)}
            className={btnClass()}
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Duplicar bloque actual"
            aria-label="Duplicar bloque"
            onPointerDown={keepFocus}
            onClick={onDuplicateBlock}
            className={btnClass()}
          >
            <CopyPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Quitar etiqueta de diálogo o eliminar bloque"
            aria-label="Quitar bloque"
            onPointerDown={keepFocus}
            onClick={onRemoveBlock}
            className={btnClass()}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <Divider />

          {/* 7. Herramientas de capítulo */}
          <button
            type="button"
            title="Buscar y reemplazar (Ctrl+F)"
            onPointerDown={keepFocus}
            onClick={() => togglePanel('find')}
            className={btnClass(extraPanel === 'find')}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Buscar</span>
          </button>
          <button
            type="button"
            title="Notas del capítulo"
            onPointerDown={keepFocus}
            onClick={onOpenNotes}
            className={btnClass()}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Notas</span>
          </button>
          <button
            type="button"
            title="Corrector narrativo (solo lectura)"
            onPointerDown={keepFocus}
            onClick={onOpenReview}
            className={btnClass()}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Revisar</span>
          </button>
          <button
            type="button"
            title="Modo lectura enriquecida"
            onPointerDown={keepFocus}
            onClick={onOpenRead}
            className={btnClass()}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Leer</span>
          </button>
          <button
            type="button"
            title="Copiar texto completo del capítulo"
            onPointerDown={keepFocus}
            onClick={handleCopy}
            className={btnClass(copiedFlash)}
          >
            {copiedFlash ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {copiedFlash ? 'Copiado' : 'Copiar'}
            </span>
          </button>
          <button
            type="button"
            title="Descargar capítulo como .txt"
            onPointerDown={keepFocus}
            onClick={onExportTxt}
            className={btnClass()}
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">.txt</span>
          </button>
        </div>

        {/* Botón flecha derecha (funciona con clic en PC) */}
        {!expanded && canScrollRight && (
          <button
            type="button"
            aria-label="Desplazar barra a la derecha"
            title="Desplazar derecha"
            onPointerDown={keepFocus}
            onClick={() => scrollByAmount(260)}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg shrink-0 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}

        {/* Botón Expandir / Compactar todas las herramientas */}
        <button
          type="button"
          title={
            expanded
              ? 'Compactar en una sola fila desplazable'
              : 'Mostrar todas las herramientas en varias filas'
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
      </div>
    </div>
  );
};
