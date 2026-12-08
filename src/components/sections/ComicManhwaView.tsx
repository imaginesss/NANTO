import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Brush,
  Cloud,
  Copy,
  Eye,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  MessageSquarePlus,
  Plus,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  ChapterBlock,
  CharacterItem,
  PanelGap,
  SpeechBubble,
  SpeechBubbleStyle,
} from '../../types/nanto';
import { pickAndResizeImage } from '../../lib/nantoUtils';
import {
  IllustrationDoc,
  compressCanvasForCloud,
  flattenDocToCanvas,
  listArtworks,
} from '../../lib/illustrationDb';

const BUBBLE_STYLES: Array<{ id: SpeechBubbleStyle; label: string }> = [
  { id: 'speech', label: 'Diálogo' },
  { id: 'thought', label: 'Pensamiento' },
  { id: 'shout', label: 'Grito' },
  { id: 'narration', label: 'Cartela' },
  { id: 'sfx', label: 'SFX' },
];

const GAP_LABELS: Record<PanelGap, string> = {
  tight: 'Pegado',
  normal: 'Normal',
  dramatic: 'Pausa dramática',
};

function gapClass(gap?: PanelGap): string {
  if (gap === 'tight') return 'mb-0';
  if (gap === 'dramatic') return 'mb-14 sm:mb-20';
  return 'mb-5';
}

function makeBubbleId(): string {
  return `bub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getBubbleClasses(style: SpeechBubbleStyle): string {
  switch (style) {
    case 'thought':
      return 'bg-white text-[#121318] border-2 border-dashed border-[#292A2F] rounded-[28px] px-3.5 py-2 shadow-md italic';
    case 'shout':
      return 'bg-[#FFFDF2] text-[#121318] border-[3px] border-[#121318] rounded-sm px-3.5 py-2 shadow-[3px_3px_0_#121318] font-bold uppercase tracking-wide';
    case 'narration':
      return 'bg-[#FAF8FF]/95 text-[#1A1B20] border border-[#4B4738] rounded-xs px-3 py-1.5 shadow-md font-headline';
    case 'sfx':
      return 'bg-transparent text-[#F5E183] font-black italic uppercase tracking-widest text-lg sm:text-2xl drop-shadow-[0_2px_2px_rgba(0,0,0,0.95)] px-1 py-0.5';
    case 'speech':
    default:
      return 'bg-white text-[#121318] border-2 border-[#121318] rounded-2xl px-3.5 py-2 shadow-md';
  }
}

/* ---------- LECTOR VERTICAL CÓMIC / MANHWA (solo lectura) ---------- */
export const ComicReadStrip: React.FC<{
  blocks: ChapterBlock[];
  characters: CharacterItem[];
  variant: 'manhwa_texto' | 'manhwa_imagen';
  fontSize: number;
}> = ({ blocks, characters, variant, fontSize }) => {
  const charColorMap = new Map<string, string>();
  characters.forEach((c) => {
    const name = c.v?.Nombre?.trim();
    if (name) charColorMap.set(name.toLowerCase(), c.color || '#D8C56A');
  });

  const renderInline = (text: string) =>
    text.split(/(\*\*[^*]+\*\*|_[^_]+_)/).map((part, idx) => {
      if (/^\*\*.+\*\*$/.test(part)) return <strong key={idx}>{part.slice(2, -2)}</strong>;
      if (/^_.+_$/.test(part)) return <em key={idx}>{part.slice(1, -1)}</em>;
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });

  if (variant === 'manhwa_texto') {
    return (
      <div className="max-w-lg mx-auto w-full flex flex-col">
        {blocks.map((block, idx) => {
          const margin = gapClass(block.panelGap);
          const hasBubbles = Array.isArray(block.bubbles) && block.bubbles.length > 0;
          const accent = block.w
            ? charColorMap.get(block.w.trim().toLowerCase()) || '#D8C56A'
            : undefined;

          if (block.sfx && !block.t && !block.img) {
            return (
              <div
                key={idx}
                className={`${margin} py-5 text-center font-black italic uppercase tracking-[0.22em] text-2xl sm:text-3xl text-light-primary dark:text-accent-gold select-none`}
              >
                {block.sfx}
              </div>
            );
          }

          if (block.img) {
            // En modo solo texto mostramos únicamente cartela/globos/SFX sin las imágenes
            if (!block.caption && !hasBubbles && !block.sfx) return null;
            return (
              <div key={idx} className={`${margin} flex flex-col gap-2.5`}>
                {block.caption && (
                  <p className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 py-2.5 font-headline italic text-sm sm:text-base text-center">
                    {block.caption}
                  </p>
                )}
                {block.sfx && (
                  <p className="text-center font-black italic uppercase tracking-[0.2em] text-xl text-light-primary dark:text-accent-gold">
                    {block.sfx}
                  </p>
                )}
                {(block.bubbles || []).map((bub) => (
                  <div
                    key={bub.id}
                    className={`rounded-2xl border px-4 py-2.5 text-sm sm:text-base ${
                      bub.style === 'narration'
                        ? 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-headline text-center'
                        : bub.style === 'sfx'
                          ? 'border-transparent text-center font-black italic uppercase tracking-widest text-xl text-light-primary dark:text-accent-gold'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container'
                    }`}
                  >
                    {bub.speaker && (
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-light-primary dark:text-accent-gold mb-0.5">
                        {bub.speaker}
                      </span>
                    )}
                    <span className={bub.style === 'thought' ? 'italic' : bub.style === 'shout' ? 'font-bold uppercase' : ''}>
                      {bub.text}
                    </span>
                  </div>
                ))}
              </div>
            );
          }

          const text = (block.t || '').trim();
          if (!text) return <div key={idx} className="h-8" />;
          if (text === '◇') {
            return (
              <div
                key={idx}
                className="py-10 text-center text-accent-gold text-xl tracking-[0.6em] select-none"
              >
                ◇
              </div>
            );
          }

          if (block.w) {
            return (
              <div
                key={idx}
                className={`${margin} rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 py-3 shadow-xs`}
                style={{ borderLeftWidth: '4px', borderLeftColor: accent }}
              >
                <span
                  className="block text-xs font-semibold uppercase tracking-wider mb-1"
                  style={{ color: accent }}
                >
                  {block.w}
                </span>
                <p
                  style={{ fontSize: `${fontSize}px` }}
                  className="font-headline leading-relaxed whitespace-pre-wrap"
                >
                  {renderInline(text)}
                </p>
              </div>
            );
          }

          return (
            <p
              key={idx}
              style={{ fontSize: `${fontSize}px` }}
              className={`${margin} font-headline leading-relaxed whitespace-pre-wrap text-center px-3 py-1`}
            >
              {renderInline(text)}
            </p>
          );
        })}
      </div>
    );
  }

  // Modo manhwa_imagen (tira vertical webtoon con globos posicionados)
  return (
    <div className="max-w-xl mx-auto w-full flex flex-col">
      {blocks.map((block, idx) => {
        const margin = gapClass(block.panelGap);
        if (block.img) {
          return (
            <figure
              key={idx}
              className={`${margin} ${
                block.panelWidth === 'inset' ? 'px-4 sm:px-8' : ''
              }`}
            >
              <div className="relative w-full overflow-hidden rounded-sm border border-black/15 dark:border-white/10 bg-black">
                <img
                  src={block.img}
                  alt={block.caption || `Viñeta ${idx + 1}`}
                  className="w-full h-auto block select-none"
                />
                {(block.bubbles || []).map((bub) => (
                  <div
                    key={bub.id}
                    style={{
                      left: `${bub.x}%`,
                      top: `${bub.y}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`absolute max-w-[78%] text-center text-xs sm:text-sm leading-snug pointer-events-none ${getBubbleClasses(
                      bub.style
                    )}`}
                  >
                    {bub.speaker && bub.style !== 'sfx' && (
                      <span className="block text-[10px] font-bold uppercase tracking-wider opacity-70 mb-0.5">
                        {bub.speaker}
                      </span>
                    )}
                    <span className="whitespace-pre-wrap">{bub.text}</span>
                  </div>
                ))}
              </div>
              {block.caption && (
                <figcaption className="mt-1.5 px-3 py-1.5 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-headline text-sm text-center italic">
                  {block.caption}
                </figcaption>
              )}
            </figure>
          );
        }

        if (block.sfx && !block.t) {
          return (
            <div
              key={idx}
              className={`${margin} py-6 text-center font-black italic uppercase tracking-[0.22em] text-2xl sm:text-3xl text-light-primary dark:text-accent-gold`}
            >
              {block.sfx}
            </div>
          );
        }

        const text = (block.t || '').trim();
        if (!text) return null;
        return (
          <div
            key={idx}
            className={`${margin} px-4 py-3 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-center font-headline`}
            style={{ fontSize: `${Math.max(16, fontSize - 2)}px` }}
          >
            {block.w && (
              <span className="block font-label text-[11px] font-semibold uppercase tracking-wider text-light-primary dark:text-accent-gold mb-0.5">
                {block.w}
              </span>
            )}
            <span className="whitespace-pre-wrap">{renderInline(text)}</span>
          </div>
        );
      })}
    </div>
  );
};

/* ---------- EDITOR DUAL CÓMIC / MANHWA ---------- */
interface ComicManhwaViewProps {
  mode: 'manhwa_texto' | 'manhwa_imagen';
  blocks: ChapterBlock[];
  characters: CharacterItem[];
  chapterTitle: string;
  onChangeChapterTitle: (title: string) => void;
  onChangeBlocks: (next: ChapterBlock[]) => void;
  onOpenStudioForNewPanel: () => void;
  onOpenStudioForArt?: (artId: string) => void;
  onOpenRead: () => void;
}

export const ComicManhwaView: React.FC<ComicManhwaViewProps> = ({
  mode,
  blocks,
  characters,
  chapterTitle,
  onChangeChapterTitle,
  onChangeBlocks,
  onOpenStudioForNewPanel,
  onOpenStudioForArt,
  onOpenRead,
}) => {
  const [selectedBubble, setSelectedBubble] = useState<{
    blockIdx: number;
    bubbleId: string;
  } | null>(null);
  const [galleryPickerOpen, setGalleryPickerOpen] = useState(false);
  const [artworks, setArtworks] = useState<IllustrationDoc[]>([]);
  const [loadingArt, setLoadingArt] = useState(false);
  const [insertingArtId, setInsertingArtId] = useState<string | null>(null);

  const panelRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const dragRef = useRef<{
    active: boolean;
    blockIdx: number;
    bubbleId: string;
  }>({ active: false, blockIdx: -1, bubbleId: '' });

  const charNames = characters
    .map((c) => c.v?.Nombre?.trim())
    .filter((n): n is string => Boolean(n));

  useEffect(() => {
    if (!galleryPickerOpen) return;
    setLoadingArt(true);
    void listArtworks().then((items) => {
      setArtworks(items);
      setLoadingArt(false);
    });
  }, [galleryPickerOpen]);

  const updateBlock = (idx: number, patch: Partial<ChapterBlock>) => {
    const next = blocks.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onChangeBlocks(next);
  };

  const removeBlock = (idx: number) => {
    const next = blocks.filter((_, i) => i !== idx);
    onChangeBlocks(next.length > 0 ? next : [{ t: '' }]);
    if (selectedBubble?.blockIdx === idx) setSelectedBubble(null);
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    onChangeBlocks(next);
  };

  const duplicateBlock = (idx: number) => {
    const src = blocks[idx];
    if (!src) return;
    const copy: ChapterBlock = {
      ...src,
      bubbles: src.bubbles?.map((b) => ({ ...b, id: makeBubbleId() })),
    };
    const next = [...blocks];
    next.splice(idx + 1, 0, copy);
    onChangeBlocks(next);
  };

  const addBlock = (blk: ChapterBlock) => {
    const isSingleEmpty =
      blocks.length === 1 &&
      !blocks[0].img &&
      !blocks[0].sfx &&
      !(blocks[0].t || '').trim();
    onChangeBlocks(isSingleEmpty ? [blk] : [...blocks, blk]);
  };

  const handleUploadPanelImage = () => {
    pickAndResizeImage({ maxSize: 1100, quality: 0.78 }, (src) => {
      addBlock({
        img: src,
        bubbles: [],
        caption: '',
        panelGap: 'tight',
        panelWidth: 'full',
      });
    });
  };

  const handlePickFromStudioGallery = async (doc: IllustrationDoc) => {
    setInsertingArtId(doc.id);
    try {
      const flat = await flattenDocToCanvas(doc);
      const compressed = compressCanvasForCloud(flat, {
        maxDim: 1100,
        maxChars: 140000,
        fillBg: doc.backgroundColor === 'transparent' ? '#ffffff' : doc.backgroundColor,
      });
      addBlock({
        img: compressed,
        bubbles: [],
        caption: '',
        panelGap: 'tight',
        panelWidth: 'full',
        artId: doc.id,
      });
      setGalleryPickerOpen(false);
    } finally {
      setInsertingArtId(null);
    }
  };

  const handleAddBubble = (blockIdx: number, style: SpeechBubbleStyle = 'speech') => {
    const blk = blocks[blockIdx];
    if (!blk) return;
    const existing = blk.bubbles || [];
    const newBub: SpeechBubble = {
      id: makeBubbleId(),
      text:
        style === 'sfx'
          ? '¡BAM!'
          : style === 'narration'
            ? 'Mientras tanto…'
            : 'Escribe aquí el diálogo',
      style,
      x: 50,
      y: Math.min(82, 18 + existing.length * 18),
    };
    updateBlock(blockIdx, { bubbles: [...existing, newBub] });
    setSelectedBubble({ blockIdx, bubbleId: newBub.id });
  };

  const updateBubble = (
    blockIdx: number,
    bubbleId: string,
    patch: Partial<SpeechBubble>
  ) => {
    const blk = blocks[blockIdx];
    if (!blk?.bubbles) return;
    updateBlock(blockIdx, {
      bubbles: blk.bubbles.map((b) =>
        b.id === bubbleId ? { ...b, ...patch } : b
      ),
    });
  };

  const deleteBubble = (blockIdx: number, bubbleId: string) => {
    const blk = blocks[blockIdx];
    if (!blk?.bubbles) return;
    updateBlock(blockIdx, {
      bubbles: blk.bubbles.filter((b) => b.id !== bubbleId),
    });
    setSelectedBubble(null);
  };

  const handleBubblePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    blockIdx: number,
    bubbleId: string
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedBubble({ blockIdx, bubbleId });
    dragRef.current = { active: true, blockIdx, bubbleId };
  };

  const handleBubblePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st.active) return;
    const wrap = panelRefs.current[st.blockIdx];
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const x = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(6, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
    updateBubble(st.blockIdx, st.bubbleId, {
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
    });
  };

  const handleBubblePointerUp = () => {
    dragRef.current.active = false;
  };

  const activeBubbleObj =
    selectedBubble &&
    blocks[selectedBubble.blockIdx]?.bubbles?.find(
      (b) => b.id === selectedBubble.bubbleId
    );

  return (
    <div className="flex flex-col gap-5 max-w-3xl mx-auto w-full pb-16">
      {/* Cabecera del episodio */}
      <div className="flex flex-col gap-2">
        <input
          type="text"
          value={chapterTitle}
          onChange={(e) => onChangeChapterTitle(e.target.value)}
          placeholder="Título del episodio"
          className="w-full bg-transparent font-headline text-3xl sm:text-4xl font-medium outline-none border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 pb-2 focus:border-accent-gold"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span>
            {mode === 'manhwa_texto'
              ? 'Episodio vertical solo texto · ritmo rápido con diálogos, narración y SFX'
              : 'Tira vertical ilustrada · sube o dibuja viñetas y arrastra globos encima'}
          </span>
          <button
            type="button"
            onClick={onOpenRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold"
          >
            <Eye className="w-3.5 h-3.5" />
            Vista previa lector
          </button>
        </div>
      </div>

      {/* Barra rápida para añadir elementos */}
      <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-2.5 flex flex-wrap items-center gap-2">
        {mode === 'manhwa_imagen' && (
          <>
            <button
              type="button"
              onClick={onOpenStudioForNewPanel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium hover:brightness-95"
            >
              <Brush className="w-3.5 h-3.5" />
              Dibujar viñeta
            </button>
            <button
              type="button"
              onClick={() => setGalleryPickerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <Layers className="w-3.5 h-3.5" />
              Desde mi estudio
            </button>
            <button
              type="button"
              onClick={handleUploadPanelImage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <Upload className="w-3.5 h-3.5" />
              Subir imagen
            </button>
            <div className="w-px h-5 bg-light-outline-variant dark:bg-dark-outline-variant mx-0.5 hidden sm:block" />
          </>
        )}

        <button
          type="button"
          onClick={() =>
            addBlock({ t: '', panelGap: 'normal' })
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
            mode === 'manhwa_texto'
              ? 'bg-accent-gold text-light-on-primary-container hover:brightness-95'
              : 'border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
          }`}
        >
          <Type className="w-3.5 h-3.5" />
          + Narración
        </button>

        <button
          type="button"
          onClick={() =>
            addBlock({
              t: '',
              w: charNames[0] || 'Personaje',
              panelGap: 'normal',
            })
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          + Diálogo
        </button>

        <button
          type="button"
          onClick={() =>
            addBlock({ sfx: '¡CRASH!', panelGap: 'normal' })
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
        >
          <Zap className="w-3.5 h-3.5" />
          + SFX
        </button>

        <button
          type="button"
          onClick={() =>
            addBlock({ t: '◇', panelGap: 'dramatic' })
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
        >
          <Sparkles className="w-3.5 h-3.5" />
          + Pausa
        </button>
      </div>

      {/* Inspector de globo seleccionado */}
      {selectedBubble && activeBubbleObj && (
        <div className="sticky top-16 lg:top-4 z-20 rounded-xl border border-accent-gold bg-light-background/95 dark:bg-dark-surface-container/95 backdrop-blur p-3 shadow-lg flex flex-col gap-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-light-primary dark:text-accent-gold">
              Globo seleccionado · Viñeta {selectedBubble.blockIdx + 1} (arrástralo para mover)
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  deleteBubble(selectedBubble.blockIdx, activeBubbleObj.id)
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-red-600 dark:text-red-400 hover:bg-red-500/15"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Quitar
              </button>
              <button
                type="button"
                onClick={() => setSelectedBubble(null)}
                className="p-1 rounded-md hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] opacity-75">Estilo</span>
              <select
                value={activeBubbleObj.style}
                onChange={(e) =>
                  updateBubble(selectedBubble.blockIdx, activeBubbleObj.id, {
                    style: e.target.value as SpeechBubbleStyle,
                  })
                }
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-2.5 py-1.5 text-xs"
              >
                {BUBBLE_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-[11px] opacity-75">Personaje (opcional)</span>
              <input
                type="text"
                list="nanto-comic-chars"
                value={activeBubbleObj.speaker || ''}
                onChange={(e) =>
                  updateBubble(selectedBubble.blockIdx, activeBubbleObj.id, {
                    speaker: e.target.value || undefined,
                  })
                }
                placeholder="Ej. Kael, Narrador…"
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-2.5 py-1.5 text-xs"
              />
              <datalist id="nanto-comic-chars">
                {charNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </label>
          </div>

          <textarea
            rows={2}
            value={activeBubbleObj.text}
            onChange={(e) =>
              updateBubble(selectedBubble.blockIdx, activeBubbleObj.id, {
                text: e.target.value,
              })
            }
            placeholder="Texto del globo…"
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs outline-none focus:border-accent-gold"
          />
        </div>
      )}

      {/* Lista vertical de viñetas / bloques */}
      <div className="flex flex-col gap-3">
        {blocks.map((block, idx) => {
          const isPanel = Boolean(block.img);
          const isSfx = Boolean(block.sfx) && !block.t && !block.img;
          const isPause = (block.t || '').trim() === '◇' && !block.img;

          return (
            <div
              key={idx}
              className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-hidden"
            >
              {/* Barra de control del bloque */}
              <div className="px-3 py-1.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container/60 dark:bg-dark-surface-container/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  #{idx + 1} ·{' '}
                  {isPanel
                    ? `Viñeta ilustrada (${(block.bubbles || []).length} globos)`
                    : isSfx
                      ? 'Efecto SFX'
                      : isPause
                        ? 'Pausa dramática'
                        : block.w
                          ? `Diálogo · ${block.w}`
                          : 'Narración'}
                </span>

                <div className="flex flex-wrap items-center gap-1">
                  <select
                    value={block.panelGap || 'normal'}
                    onChange={(e) =>
                      updateBlock(idx, { panelGap: e.target.value as PanelGap })
                    }
                    title="Separación vertical al leer"
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface px-1.5 py-0.5 text-[11px]"
                  >
                    {(Object.keys(GAP_LABELS) as PanelGap[]).map((g) => (
                      <option key={g} value={g}>
                        Espacio: {GAP_LABELS[g]}
                      </option>
                    ))}
                  </select>

                  {isPanel && (
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock(idx, {
                          panelWidth:
                            block.panelWidth === 'inset' ? 'full' : 'inset',
                        })
                      }
                      className="px-2 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold"
                    >
                      {block.panelWidth === 'inset' ? 'Enmarcado' : 'Ancho total'}
                    </button>
                  )}

                  {isPanel && block.artId && onOpenStudioForArt && (
                    <button
                      type="button"
                      onClick={() => onOpenStudioForArt(block.artId!)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-accent-gold/60 text-light-primary dark:text-accent-gold"
                    >
                      <Brush className="w-3 h-3" />
                      Editar lienzo
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveBlock(idx, -1)}
                    title="Subir"
                    className="p-1 rounded disabled:opacity-25 hover:bg-black/10 dark:hover:bg-white/10"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === blocks.length - 1}
                    onClick={() => moveBlock(idx, 1)}
                    title="Bajar"
                    className="p-1 rounded disabled:opacity-25 hover:bg-black/10 dark:hover:bg-white/10"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateBlock(idx)}
                    title="Duplicar"
                    className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBlock(idx)}
                    title="Eliminar"
                    className="p-1 rounded text-red-600 dark:text-red-400 hover:bg-red-500/15"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Cuerpo del bloque */}
              {isPanel ? (
                <div className="p-3 flex flex-col gap-3">
                  {mode === 'manhwa_texto' && (
                    <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      En lectura <strong>Manhwa solo texto</strong> se ocultará la imagen y se mostrarán su cartela y globos como texto vertical.
                    </p>
                  )}
                  <div
                    ref={(el) => {
                      panelRefs.current[idx] = el;
                    }}
                    onClick={() => setSelectedBubble(null)}
                    className="relative max-w-lg mx-auto w-full rounded-lg overflow-hidden border border-black/15 dark:border-white/10 bg-black select-none touch-none"
                  >
                    <img
                      src={block.img}
                      alt={`Viñeta ${idx + 1}`}
                      className="w-full h-auto block pointer-events-none"
                    />
                    {(block.bubbles || []).map((bub) => {
                      const isSel =
                        selectedBubble?.blockIdx === idx &&
                        selectedBubble?.bubbleId === bub.id;
                      return (
                        <div
                          key={bub.id}
                          onPointerDown={(e) =>
                            handleBubblePointerDown(e, idx, bub.id)
                          }
                          onPointerMove={handleBubblePointerMove}
                          onPointerUp={handleBubblePointerUp}
                          onPointerCancel={handleBubblePointerUp}
                          style={{
                            left: `${bub.x}%`,
                            top: `${bub.y}%`,
                            transform: 'translate(-50%, -50%)',
                          }}
                          className={`absolute max-w-[78%] text-center text-xs sm:text-sm leading-snug cursor-grab active:cursor-grabbing ${getBubbleClasses(
                            bub.style
                          )} ${isSel ? 'ring-2 ring-accent-gold ring-offset-2 ring-offset-black/40' : ''}`}
                        >
                          {bub.speaker && bub.style !== 'sfx' && (
                            <span className="block text-[10px] font-bold uppercase tracking-wider opacity-70 mb-0.5">
                              {bub.speaker}
                            </span>
                          )}
                          <span className="whitespace-pre-wrap">{bub.text}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Añadir globos a esta viñeta */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => handleAddBubble(idx, 'speech')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5" />
                      + Diálogo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddBubble(idx, 'thought')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      + Pensamiento
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddBubble(idx, 'shout')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      + Grito
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddBubble(idx, 'narration')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold"
                    >
                      <Type className="w-3.5 h-3.5" />
                      + Cartela
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddBubble(idx, 'sfx')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      + SFX
                    </button>
                  </div>

                  <input
                    type="text"
                    value={block.caption || ''}
                    onChange={(e) => updateBlock(idx, { caption: e.target.value })}
                    placeholder="Pie o cartela narrativa debajo de la viñeta (opcional)…"
                    className="w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-1.5 text-xs font-headline italic outline-none focus:border-accent-gold"
                  />
                </div>
              ) : isSfx ? (
                <div className="p-4">
                  <input
                    type="text"
                    value={block.sfx || ''}
                    onChange={(e) => updateBlock(idx, { sfx: e.target.value })}
                    placeholder="¡WHOOSH!, ¡CRASH!, ¡BA-DUM!…"
                    className="w-full bg-transparent text-center font-black italic uppercase tracking-[0.22em] text-2xl text-light-primary dark:text-accent-gold outline-none"
                  />
                </div>
              ) : isPause ? (
                <div className="py-5 text-center text-accent-gold text-xl tracking-[0.5em]">
                  ◇
                </div>
              ) : (
                <div className="p-3 flex flex-col gap-2">
                  {block.w !== undefined && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        list="nanto-comic-chars-inline"
                        value={block.w}
                        onChange={(e) => updateBlock(idx, { w: e.target.value })}
                        placeholder="Nombre del personaje"
                        className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2.5 py-1 text-xs font-semibold text-light-primary dark:text-accent-gold outline-none focus:border-accent-gold"
                      />
                      <datalist id="nanto-comic-chars-inline">
                        {charNames.map((n) => (
                          <option key={n} value={n} />
                        ))}
                      </datalist>
                      <button
                        type="button"
                        onClick={() => updateBlock(idx, { w: undefined })}
                        className="text-[11px] opacity-65 hover:opacity-100 underline"
                      >
                        Convertir a narración
                      </button>
                    </div>
                  )}
                  <textarea
                    rows={2}
                    value={block.t || ''}
                    onChange={(e) => updateBlock(idx, { t: e.target.value })}
                    placeholder={
                      block.w
                        ? 'Línea de diálogo…'
                        : 'Escribe el texto de esta escena vertical…'
                    }
                    className="w-full bg-transparent font-headline text-lg leading-relaxed outline-none resize-y"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal selector desde galería IndexedDB */}
      {galleryPickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[80vh] rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-headline text-2xl font-medium">
                  Elegir del Estudio de ilustración
                </h3>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Se insertará como viñeta optimizada y enlazada a tu lienzo multicapa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGalleryPickerOpen(false)}
                className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loadingArt ? (
                <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-8 text-center">
                  Cargando ilustraciones…
                </p>
              ) : artworks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-8 text-center flex flex-col items-center gap-3">
                  <ImageIcon className="w-8 h-8 opacity-40" />
                  <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Aún no tienes lienzos guardados en el estudio.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setGalleryPickerOpen(false);
                      onOpenStudioForNewPanel();
                    }}
                    className="px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
                  >
                    Dibujar primera viñeta
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {artworks.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      disabled={insertingArtId === doc.id}
                      onClick={() => void handlePickFromStudioGallery(doc)}
                      className="text-left rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-accent-gold overflow-hidden flex flex-col transition-colors disabled:opacity-50"
                    >
                      <div className="h-32 w-full bg-light-surface-container-high dark:bg-dark-surface-container-highest flex items-center justify-center p-1.5">
                        {doc.thumbnail && (
                          <img
                            src={doc.thumbnail}
                            alt={doc.title}
                            className="max-h-full max-w-full object-contain rounded"
                          />
                        )}
                      </div>
                      <div className="p-2.5">
                        <span className="block text-xs font-medium truncate">
                          {doc.title}
                        </span>
                        <span className="block text-[10px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {insertingArtId === doc.id
                            ? 'Insertando…'
                            : `${doc.width}×${doc.height} · ${doc.layers.length} capas`}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
