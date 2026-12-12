import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Heart,
  MessageCircle,
  Send,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  AuthorIdentity,
  PublicationComment,
  PublicationDoc,
  PublicationFormat,
} from '../../lib/communitySync';
import { ComicReadStrip } from './ComicManhwaView';

const FORMAT_LABELS: Record<PublicationFormat, string> = {
  novela: 'Novela',
  manhwa_texto: 'Manhwa texto',
  manhwa_imagen: 'Manhwa visual',
  cronologia: 'Cronología',
};

function formatDateShort(ms: number): string {
  try {
    return new Date(ms).toLocaleDateString('es', {
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return '';
  }
}

function renderFormattedInline(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-bold">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (
      ((token.startsWith('*') && token.endsWith('*')) ||
        (token.startsWith('_') && token.endsWith('_'))) &&
      token.length > 2
    ) {
      return (
        <em key={idx} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

const FormattedRichText: React.FC<{
  text: string;
  className?: string;
  style?: React.CSSProperties;
}> = ({ text, className = '', style }) => {
  const lines = text.split('\n');
  return (
    <div style={style} className={className}>
      {lines.map((line, idx) =>
        line.trim() === '' ? (
          <div key={idx} className="h-3" />
        ) : (
          <p key={idx} className="mb-3 last:mb-0">
            {renderFormattedInline(line)}
          </p>
        )
      )}
    </div>
  );
};

export interface StoryReaderModalProps {
  publication: PublicationDoc;
  chapters?: PublicationDoc[];
  currentUser: AuthorIdentity;
  likesCount: number;
  liked: boolean;
  saved: boolean;
  comments: PublicationComment[];
  loadingComments: boolean;
  commentDraft: string;
  sendingComment: boolean;
  onCommentDraftChange: (value: string) => void;
  onAddComment: (e: React.FormEvent) => void;
  onDeleteComment: (commentId: string) => void;
  onToggleLike: () => void;
  onToggleSave: () => void;
  onOpenAuthorProfile: (uid: string) => void;
  onSelectChapter?: (chapter: PublicationDoc) => void;
  onClose: () => void;
}

export const StoryReaderModal: React.FC<StoryReaderModalProps> = ({
  publication,
  chapters = [],
  currentUser,
  likesCount,
  liked,
  saved,
  comments,
  loadingComments,
  commentDraft,
  sendingComment,
  onCommentDraftChange,
  onAddComment,
  onDeleteComment,
  onToggleLike,
  onToggleSave,
  onOpenAuthorProfile,
  onSelectChapter,
  onClose,
}) => {
  const [fontSize, setFontSize] = useState<number>(18);
  const [showReaderControls, setShowReaderControls] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [readProgress, setReadProgress] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    setReadProgress(0);
  }, [publication.id]);

  const orderedChapters = useMemo(() => {
    if (!chapters.length) return [publication];
    const exists = chapters.some((c) => c.id === publication.id);
    return exists ? chapters : [publication, ...chapters];
  }, [chapters, publication]);

  const currentChapterIdx = orderedChapters.findIndex(
    (c) => c.id === publication.id
  );
  const prevChapter =
    currentChapterIdx > 0 ? orderedChapters[currentChapterIdx - 1] : null;
  const nextChapter =
    currentChapterIdx >= 0 && currentChapterIdx < orderedChapters.length - 1
      ? orderedChapters[currentChapterIdx + 1]
      : null;

  const isComic =
    publication.format === 'manhwa_texto' ||
    publication.format === 'manhwa_imagen';
  const isTimeline = publication.format === 'cronologia';

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setReadProgress(100);
      return;
    }
    setReadProgress(Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100)));
  };

  return (
    <div className="fixed inset-0 z-50 bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface flex flex-col">
      {/* Cabecera directa tipo lector web */}
      <header className="sticky top-0 z-20 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-background/95 dark:bg-dark-background/95 backdrop-blur-sm">
        <div className="h-14 px-3 sm:px-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>

          <div className="min-w-0 text-center flex-1 px-1">
            <p className="text-xs font-semibold truncate">{publication.title}</p>
            {orderedChapters.length > 1 && onSelectChapter ? (
              <select
                aria-label="Seleccionar episodio"
                value={publication.id}
                onChange={(e) => {
                  const chosen = orderedChapters.find(
                    (c) => c.id === e.target.value
                  );
                  if (chosen) onSelectChapter(chosen);
                }}
                className="mt-0.5 max-w-full bg-transparent text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant font-medium outline-none truncate cursor-pointer"
              >
                {orderedChapters.map((ch, idx) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.chapterTitle
                      ? `Ep. ${idx + 1}: ${ch.chapterTitle}`
                      : `Episodio ${idx + 1}`}
                  </option>
                ))}
              </select>
            ) : (
              publication.chapterTitle && (
                <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {publication.chapterTitle}
                </p>
              )
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!isComic && !isTimeline && (
              <button
                type="button"
                onClick={() => setShowReaderControls((v) => !v)}
                aria-label="Ajustar tamaño de texto"
                title="Ajustar tamaño de texto"
                className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                  showReaderControls
                    ? 'bg-accent-gold text-light-on-primary-container'
                    : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSave}
              aria-label={saved ? 'Quitar de guardados' : 'Guardar'}
              className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                saved
                  ? 'text-accent-gold'
                  : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Barra de progreso de lectura */}
        <div className="h-0.5 w-full bg-light-outline-variant/25 dark:bg-dark-outline-variant/25">
          <div
            style={{ width: `${readProgress}%` }}
            className="h-full bg-accent-gold transition-[width] duration-150"
          />
        </div>
      </header>

      {/* Ajuste de tamaño solo cuando lo abres */}
      {showReaderControls && !isComic && !isTimeline && (
        <div className="px-4 py-2 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-center gap-4 text-xs">
          <span className="opacity-75">Tamaño</span>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.max(15, s - 2))}
            className="w-8 h-8 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-semibold"
          >
            A-
          </button>
          <span className="font-mono tabular-nums w-8 text-center">
            {fontSize}
          </span>
          <button
            type="button"
            onClick={() => setFontSize((s) => Math.min(26, s + 2))}
            className="w-8 h-8 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-semibold"
          >
            A+
          </button>
        </div>
      )}

      {/* Visor de lectura continuo */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-6"
      >
        <article className="max-w-2xl mx-auto flex flex-col gap-6">
          <div className="flex items-center justify-between gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant pb-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
            <button
              type="button"
              onClick={() => {
                const uid = publication.authorId;
                onClose();
                onOpenAuthorProfile(uid);
              }}
              className="inline-flex items-center gap-2 hover:underline font-medium text-light-on-surface dark:text-dark-on-surface"
            >
              {publication.authorAvatar ? (
                <img
                  src={publication.authorAvatar}
                  alt={publication.authorName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-accent-gold text-light-on-primary-container text-[11px] font-semibold inline-flex items-center justify-center">
                  {(publication.authorName || 'E')[0].toUpperCase()}
                </span>
              )}
              <span>{publication.authorName}</span>
            </button>

            <span className="text-[11px] font-medium text-light-primary dark:text-accent-gold">
              {FORMAT_LABELS[publication.format]}
            </span>
          </div>

          {isTimeline ? (
            <div className="flex flex-col gap-3 border-l-2 border-accent-gold pl-4">
              {(publication.timelineEvents || []).map((ev, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-3.5"
                >
                  <div className="flex items-center gap-2 text-xs text-light-primary dark:text-accent-gold font-mono">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{ev.moment || `Evento ${i + 1}`}</span>
                    {ev.work && <span className="opacity-70">· {ev.work}</span>}
                  </div>
                  <h4 className="font-headline text-lg font-semibold mt-1">
                    {ev.title}
                  </h4>
                  {ev.details && (
                    <FormattedRichText
                      text={ev.details}
                      className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1 break-words"
                    />
                  )}
                </div>
              ))}
            </div>
          ) : isComic ? (
            <div className="w-full">
              <ComicReadStrip
                blocks={
                  publication.blocks?.length
                    ? publication.blocks
                    : [{ t: publication.contentText || '' }]
                }
                characters={[]}
                variant={publication.format}
                fontSize={19}
              />
            </div>
          ) : (
            <FormattedRichText
              text={publication.contentText || 'Sin contenido disponible.'}
              style={{ fontSize: `${fontSize}px`, lineHeight: 1.85 }}
              className="font-headline break-words"
            />
          )}

          {/* Navegación entre episodios de la misma obra */}
          {orderedChapters.length > 1 && onSelectChapter && (
            <div className="grid grid-cols-2 gap-2.5 pt-4 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
              <button
                type="button"
                disabled={!prevChapter}
                onClick={() => prevChapter && onSelectChapter(prevChapter)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-xs font-medium disabled:opacity-35 hover:border-accent-gold transition-colors"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {prevChapter
                    ? prevChapter.chapterTitle || `Episodio ${currentChapterIdx}`
                    : 'Primer episodio'}
                </span>
              </button>

              <button
                type="button"
                disabled={!nextChapter}
                onClick={() => nextChapter && onSelectChapter(nextChapter)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-xs font-medium disabled:opacity-35 hover:border-accent-gold transition-colors"
              >
                <span className="truncate">
                  {nextChapter
                    ? nextChapter.chapterTitle ||
                      `Episodio ${currentChapterIdx + 2}`
                    : 'Último episodio'}
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          )}

          {/* Interacción y comentarios al final, sin estorbar la lectura */}
          <section className="pt-6 mt-2 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onToggleLike}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-medium transition-colors ${
                  liked
                    ? 'border-rose-500/50 bg-rose-500/10 text-rose-500'
                    : 'border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold'
                }`}
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                <span>Me gusta</span>
                <span className="font-mono tabular-nums">{likesCount}</span>
              </button>

              <button
                type="button"
                onClick={() => setCommentsOpen((o) => !o)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:border-accent-gold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Comentarios ({comments.length})</span>
                {commentsOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {commentsOpen && (
              <div className="pt-2 flex flex-col gap-3">
                <form
                  onSubmit={onAddComment}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={1000}
                    value={commentDraft}
                    onChange={(e) => onCommentDraftChange(e.target.value)}
                    placeholder="Escribe un comentario…"
                    className="flex-1 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-3.5 py-2 text-xs outline-none focus:border-accent-gold"
                  />
                  <button
                    type="submit"
                    disabled={sendingComment || !commentDraft.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Enviar</span>
                  </button>
                </form>

                {loadingComments ? (
                  <p className="text-xs opacity-65 py-2">
                    Cargando comentarios…
                  </p>
                ) : comments.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">
                    Aún no hay comentarios.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {comments.map((c) => {
                      const canDel =
                        c.authorId === currentUser.uid ||
                        publication.authorId === currentUser.uid;
                      return (
                        <div
                          key={c.id}
                          className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-3 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                const uid = c.authorId;
                                onClose();
                                onOpenAuthorProfile(uid);
                              }}
                              className="text-xs font-semibold hover:underline"
                            >
                              {c.authorName}
                            </button>
                            <span className="text-[10px] opacity-60 ml-2">
                              {formatDateShort(c.createdAtMs)}
                            </span>
                            <div className="text-xs mt-1 leading-relaxed break-words">
                              {renderFormattedInline(c.text)}
                            </div>
                          </div>
                          {canDel && (
                            <button
                              type="button"
                              onClick={() => onDeleteComment(c.id)}
                              className="p-1 text-red-500 hover:bg-red-500/15 rounded"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </article>
      </div>
    </div>
  );
};
