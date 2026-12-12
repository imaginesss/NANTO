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
  Heart,
  Play,
  Tag,
  User,
} from 'lucide-react';
import { PublicationDoc, PublicationFormat } from '../../lib/communitySync';

const FORMAT_LABELS: Record<PublicationFormat, string> = {
  novela: 'Novela / Texto',
  manhwa_texto: 'Manhwa texto',
  manhwa_imagen: 'Manhwa visual',
  cronologia: 'Cronología',
};

export interface StorySheetChapterItem {
  id: string;
  number: number;
  title: string;
  wordCount?: number;
  publishedAt?: string;
}

export interface StorySheetViewProps {
  publication: PublicationDoc;
  chapters?: StorySheetChapterItem[];
  likesCount?: number;
  liked?: boolean;
  onBack: () => void;
  onToggleLike?: () => void;
  onOpenAuthorProfile?: (uid: string) => void;
  onStartReading: (chapterId?: string) => void;
}

const SYNOPSIS_PREVIEW_LIMIT = 240;

export const StorySheetView: React.FC<StorySheetViewProps> = ({
  publication,
  chapters = [],
  likesCount = 0,
  liked = false,
  onBack,
  onToggleLike,
  onOpenAuthorProfile,
  onStartReading,
}) => {
  const [expandSynopsis, setExpandSynopsis] = useState(false);

  const safeTitle = String(publication?.title || 'Obra sin título');
  const safeAuthorName = String(publication?.authorName || 'Escritor en NANTO');
  const safeFormat: PublicationFormat =
    publication?.format && publication.format in FORMAT_LABELS
      ? publication.format
      : 'novela';

  const safeChaptersInput = Array.isArray(chapters) ? chapters : [];
  const effectiveChapters: StorySheetChapterItem[] =
    safeChaptersInput.length > 0
      ? safeChaptersInput
      : [
          {
            id: String(publication?.id || 'cap-1'),
            number: 1,
            title: String(
              publication?.chapterTitle || safeTitle || 'Capítulo 1'
            ),
            wordCount: Number(publication?.wordCount) || 0,
          },
        ];

  const chaptersWords = effectiveChapters.reduce(
    (sum, ch) => sum + (Number(ch?.wordCount) || 0),
    0
  );
  const totalWords = chaptersWords > 0 ? chaptersWords : Number(publication?.wordCount) || 0;
  const estimatedMinutes = Math.max(1, Math.round(totalWords / 200));

  const rawSynopsis = String(
    publication?.synopsis ||
      String(publication?.contentText || '').replace(/\s+/g, ' ').trim()
  );
  const isLongSynopsis = rawSynopsis.length > SYNOPSIS_PREVIEW_LIMIT;
  const displaySynopsis =
    expandSynopsis || !isLongSynopsis
      ? rawSynopsis
      : `${rawSynopsis.slice(0, SYNOPSIS_PREVIEW_LIMIT).trim()}…`;

  const rawTags =
    typeof publication?.tags === 'string'
      ? publication.tags
      : Array.isArray(publication?.tags)
        ? publication.tags.join(',')
        : '';

  const parsedTags = rawTags
    .split(',')
    .map((t) => String(t).trim())
    .filter(Boolean);

  let updatedDateLabel: string | undefined;
  const createdMs = Number(publication?.createdAtMs);
  if (Number.isFinite(createdMs) && createdMs > 0) {
    try {
      updatedDateLabel = new Date(createdMs).toLocaleDateString('es', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      updatedDateLabel = undefined;
    }
  }

  const timelineCount = Array.isArray(publication?.timelineEvents)
    ? publication.timelineEvents.length
    : 0;

  return (
    <div className="min-h-screen w-full bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface pb-24">
      <header className="sticky top-0 z-20 h-14 px-4 flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-background/95 dark:bg-dark-background/95 backdrop-blur-sm">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al feed</span>
        </button>

        <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant truncate max-w-[45%]">
          Ficha de la obra
        </span>

        {onToggleLike ? (
          <button
            type="button"
            onClick={onToggleLike}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs ${
              liked ? 'text-rose-500 font-medium' : ''
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
            <span className="font-mono tabular-nums">{Number(likesCount) || 0}</span>
          </button>
        ) : (
          <span className="w-9 h-9" aria-hidden="true" />
        )}
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-5 flex flex-col gap-6">
        <section className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div className="w-36 sm:w-40 aspect-[2/3] rounded-2xl overflow-hidden shrink-0 border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low shadow-sm flex items-center justify-center">
            {publication?.cover ? (
              <img
                src={publication.cover}
                alt={`Portada de ${safeTitle}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-4 text-center gap-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <BookOpen className="w-8 h-8 opacity-70" />
                <span className="text-xs font-serif line-clamp-3">
                  {safeTitle}
                </span>
              </div>
            )}
          </div>

          <div className="flex-1 flex flex-col items-center sm:items-start text-center sm:text-left gap-2.5 w-full min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-accent-gold/15 text-accent-gold border border-accent-gold/40">
                {FORMAT_LABELS[safeFormat]}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-headline font-bold leading-snug break-words">
              {safeTitle}
            </h1>

            <button
              type="button"
              onClick={() => {
                if (publication?.authorId) onOpenAuthorProfile?.(publication.authorId);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline"
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{safeAuthorName}</span>
            </button>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Hash className="w-3.5 h-3.5" />
                {safeFormat === 'cronologia'
                  ? `${timelineCount} eventos`
                  : `${effectiveChapters.length} ${
                      effectiveChapters.length === 1 ? 'capítulo' : 'capítulos'
                    }`}
              </span>
              {totalWords > 0 && (
                <span className="inline-flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  {totalWords.toLocaleString('es')} pal.
                </span>
              )}
              {totalWords > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />~{estimatedMinutes} min
                </span>
              )}
            </div>

            <div className="pt-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onStartReading(effectiveChapters[0]?.id)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Leer ahora</span>
              </button>
            </div>
          </div>
        </section>

        <section className="p-4 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Sinopsis
          </h2>
          <p className="text-sm leading-relaxed whitespace-pre-line">
            {displaySynopsis || 'Esta publicación aún no tiene sinopsis.'}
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

        {(parsedTags.length > 0 || updatedDateLabel) && (
          <section className="flex flex-col gap-2.5">
            {parsedTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant mr-1" />
                {parsedTags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-full text-[11px] bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {updatedDateLabel && (
              <div className="flex flex-wrap gap-4 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  Publicado: {updatedDateLabel}
                </span>
              </div>
            )}
          </section>
        )}

        <section className="flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold">
            {safeFormat === 'cronologia'
              ? 'Contenido de la cronología'
              : `Capítulos / Episodios (${effectiveChapters.length})`}
          </h2>

          <ul className="flex flex-col gap-2">
            {effectiveChapters.map((chapter) => (
              <li key={chapter.id}>
                <button
                  type="button"
                  onClick={() => onStartReading(chapter.id)}
                  className="w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-accent-gold text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-xl bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant inline-flex items-center justify-center text-xs font-mono font-semibold shrink-0">
                      {chapter.number}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {chapter.title}
                      </p>
                      {chapter.wordCount ? (
                        <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {chapter.wordCount.toLocaleString('es')} palabras
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <BookOpen className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
};
