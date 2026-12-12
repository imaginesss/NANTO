import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Hash,
  Play,
  Share2,
  Tag,
  User,
} from 'lucide-react';

export interface StorySheetChapterItem {
  id: string;
  number: number;
  title: string;
  wordCount?: number;
  publishedAt?: string;
}

export interface PublishedStorySheetData {
  id: string;
  title: string;
  author: string;
  coverUrl?: string;
  synopsis: string;
  status?: 'En curso' | 'Completada' | 'Pausada' | string;
  category?: string;
  language?: string;
  tags?: string[];
  updatedAt?: string;
  chapters: StorySheetChapterItem[];
}

export interface StorySheetViewProps {
  story: PublishedStorySheetData;
  lastReadChapterId?: string;
  onBack: () => void;
  onStartReading: (chapterId: string) => void;
  onShare?: () => void;
}

const SYNOPSIS_PREVIEW_LIMIT = 240;
export const StorySheetView: React.FC<StorySheetViewProps> = ({
  story,
  lastReadChapterId,
  onBack,
  onStartReading,
  onShare,
}) => {
  const [expandSynopsis, setExpandSynopsis] = useState(false);

  const totalWords = story.chapters.reduce(
    (sum, chapter) => sum + (chapter.wordCount || 0),
    0
  );
  const estimatedMinutes = Math.max(1, Math.round(totalWords / 200));

  const primaryChapterId =
    lastReadChapterId &&
    story.chapters.some((chapter) => chapter.id === lastReadChapterId)
      ? lastReadChapterId
      : story.chapters[0]?.id;

  const isLongSynopsis = story.synopsis.length > SYNOPSIS_PREVIEW_LIMIT;
  const displaySynopsis =
    expandSynopsis || !isLongSynopsis
      ? story.synopsis
      : `${story.synopsis.slice(0, SYNOPSIS_PREVIEW_LIMIT).trim()}…`;

  return (
    <div className="min-h-screen w-full bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface pb-24">
      <header className="sticky top-0 z-20 h-14 px-4 flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-background/95 dark:bg-dark-background/95 backdrop-blur-sm">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver</span>
        </button>

        <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant truncate max-w-[45%]">
          Ficha de la obra
        </span>

        {onShare ? (
          <button
            type="button"
            onClick={onShare}
            aria-label="Compartir obra"
            title="Compartir obra"
            className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors"
          >
            <Share2 className="w-4 h-4" />
          </button>
        ) : (
          <span className="w-9 h-9" aria-hidden="true" />
        )}
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-5 flex flex-col gap-6">
        <section className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div className="w-36 sm:w-40 aspect-[2/3] rounded-2xl overflow-hidden shrink-0 border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low shadow-sm flex items-center justify-center">
            {story.coverUrl ? (
              <img
                src={story.coverUrl}
                alt={`Portada de ${story.title}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-4 text-center gap-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <BookOpen className="w-8 h-8 opacity-70" />
                <span className="text-xs font-serif line-clamp-3">
                  {story.title}
                </span>
              </div>
            )}
          </div>

          <div className="flex-1 flex flex-col items-center sm:items-start text-center sm:text-left gap-2.5 w-full min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
              {story.status && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-accent-gold/15 text-accent-gold border border-accent-gold/40">
                  {story.status}
                </span>
              )}
              {story.category && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                  {story.category}
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-headline font-bold leading-snug break-words">
              {story.title}
            </h1>

            <div className="inline-flex items-center gap-1.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <User className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{story.author || 'Autor de NANTO'}</span>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Hash className="w-3.5 h-3.5" />
                {story.chapters.length}{' '}
                {story.chapters.length === 1 ? 'capítulo' : 'capítulos'}
              </span>
              {totalWords > 0 && (
                <span className="inline-flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  {totalWords.toLocaleString()} pal.
                </span>
              )}
              {totalWords > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />~{estimatedMinutes} min
                </span>
              )}
            </div>

            {primaryChapterId && (
              <div className="pt-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => onStartReading(primaryChapterId)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {lastReadChapterId ? 'Continuar lectura' : 'Comenzar a leer'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </section>

        <section className="p-4 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Sinopsis
          </h2>
          <p className="text-sm leading-relaxed whitespace-pre-line">
            {displaySynopsis || 'Esta obra aún no tiene sinopsis.'}
          </p>
          {isLongSynopsis && (
            <button
              type="button"
              onClick={() => setExpandSynopsis((prev) => !prev)}
              className="self-start inline-flex items-center gap-1 text-xs font-medium text-accent-gold hover:underline pt-0.5"
            >
              <span>
                {expandSynopsis ? 'Ver menos' : 'Leer sinopsis completa'}
              </span>
              {expandSynopsis ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </section>
        {(story.tags?.length || story.updatedAt || story.language) && (
          <section className="flex flex-col gap-2.5">
            {story.tags && story.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant mr-1" />
                {story.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-full text-[11px] bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-4 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {story.language && <span>Idioma: {story.language}</span>}
              {story.updatedAt && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Actualizado: {story.updatedAt}
                </span>
              )}
            </div>
          </section>
        )}

        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              Capítulos ({story.chapters.length})
            </h2>
          </div>

          {story.chapters.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-center text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Aún no hay capítulos disponibles en esta obra.
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {story.chapters.map((chapter) => {
                const isLastRead = chapter.id === lastReadChapterId;
                return (
                  <li key={chapter.id}>
                    <button
                      type="button"
                      onClick={() => onStartReading(chapter.id)}
                      className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-colors ${
                        isLastRead
                          ? 'border-accent-gold bg-accent-gold/10'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-accent-gold'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-xl bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant inline-flex items-center justify-center text-xs font-mono font-semibold shrink-0">
                          {chapter.number}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {chapter.title || `Capítulo ${chapter.number}`}
                          </p>
                          {(chapter.wordCount || chapter.publishedAt) && (
                            <div className="flex items-center gap-2 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {chapter.wordCount ? (
                                <span>
                                  {chapter.wordCount.toLocaleString()} palabras
                                </span>
                              ) : null}
                              {chapter.publishedAt ? (
                                <span>· {chapter.publishedAt}</span>
                              ) : null}
                            </div>
                          )}
                        </div>
                      </div>

                      {isLastRead ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-accent-gold text-light-on-primary-container shrink-0">
                          Leyendo
                        </span>
                      ) : (
                        <BookOpen className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
};
