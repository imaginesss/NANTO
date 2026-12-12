import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Heart,
  Layers,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PlanTuple, Project } from '../../types/nanto';
import {
  AuthorIdentity,
  PublicationComment,
  PublicationDoc,
  PublicationFormat,
  addComment,
  deleteComment,
  deletePublication,
  getPublicationLikes,
  listComments,
  listPublications,
  listSavedPublications,
  publishChapterToCommunity,
  publishTimelineToCommunity,
  toggleLikePublication,
  toggleSavePublication,
} from '../../lib/communitySync';
import { StorySheetView } from './StorySheetView';
import { StoryReaderModal } from './StoryReaderModal';

const FORMAT_LABELS: Record<PublicationFormat, string> = {
  novela: 'Novela / Texto',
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
        <strong key={idx} className="font-semibold">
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

interface GroupedWork {
  key: string;
  primary: PublicationDoc;
  episodes: PublicationDoc[];
}

interface CommunityFeedViewProps {
  currentUser: AuthorIdentity;
  projects: Project[];
  timelineEvents: PlanTuple[];
  onOpenAuthorProfile: (uid: string) => void;
  initialOpenPubId?: string | null;
  onClearInitialOpenPub?: () => void;
}

export const CommunityFeedView: React.FC<CommunityFeedViewProps> = ({
  currentUser,
  projects,
  timelineEvents,
  onOpenAuthorProfile,
  initialOpenPubId,
  onClearInitialOpenPub,
}) => {
  const [publications, setPublications] = useState<PublicationDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | PublicationFormat>(
    'all'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [likesMap, setLikesMap] = useState<
    Record<string, { count: number; liked: boolean }>
  >({});
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  // Ficha intermedia de la obra y lector directo
  const [sheetPub, setSheetPub] = useState<PublicationDoc | null>(null);
  const [readingPub, setReadingPub] = useState<PublicationDoc | null>(null);
  const [comments, setComments] = useState<PublicationComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [sendingComment, setSendingComment] = useState(false);

  // Modal publicar
  const [publishOpen, setPublishOpen] = useState(false);
  const [pubKind, setPubKind] = useState<'chapter' | 'timeline'>('chapter');
  const [publishAllChapters, setPublishAllChapters] = useState(false);
  const [selProjIdx, setSelProjIdx] = useState(0);
  const [selChapIdx, setSelChapIdx] = useState(0);
  const [selFormat, setSelFormat] = useState<
    'novela' | 'manhwa_texto' | 'manhwa_imagen'
  >('novela');
  const [synopsisDraft, setSynopsisDraft] = useState('');
  const [timelineTitle, setTimelineTitle] = useState('');
  const [timelineWork, setTimelineWork] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [pubError, setPubError] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((p) => (p === msg ? '' : p)), 2800);
  };

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pubs, saved] = await Promise.all([
        listPublications(60),
        listSavedPublications(currentUser.uid),
      ]);
      setPublications(pubs);
      setSavedIds(new Set(saved.map((s) => s.pubId)));

      const likeEntries = await Promise.all(
        pubs.slice(0, 40).map(async (p) => {
          try {
            const st = await getPublicationLikes(p.id, currentUser.uid);
            return [p.id, st] as const;
          } catch {
            return [p.id, { count: 0, liked: false }] as const;
          }
        })
      );
      setLikesMap(Object.fromEntries(likeEntries));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el feed de comunidad.'
      );
    } finally {
      setLoading(false);
    }
  }, [currentUser.uid]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    if (!initialOpenPubId || publications.length === 0) return;
    const target = publications.find((p) => p.id === initialOpenPubId);
    if (target) {
      setSheetPub(target);
      onClearInitialOpenPub?.();
    }
  }, [initialOpenPubId, publications, onClearInitialOpenPub]);

  useEffect(() => {
    if (!readingPub) {
      setComments([]);
      return;
    }
    setLoadingComments(true);
    void listComments(readingPub.id)
      .then((list) => setComments(list))
      .catch(() => setComments([]))
      .finally(() => setLoadingComments(false));
  }, [readingPub]);

  // Agrupa episodios/capítulos de la misma obra por autor + título
  const groupedWorks = useMemo<GroupedWork[]>(() => {
    const map = new Map<string, PublicationDoc[]>();

    for (const pub of publications) {
      const normTitle = (pub.title || 'Sin título').trim().toLowerCase();
      const key =
        pub.format === 'cronologia'
          ? `cronologia:${pub.id}`
          : `${pub.authorId}::${normTitle}`;
      const existing = map.get(key) || [];
      existing.push(pub);
      map.set(key, existing);
    }

    const result: GroupedWork[] = [];
    map.forEach((items, key) => {
      const sortedAsc = [...items].sort((a, b) => a.createdAtMs - b.createdAtMs);
      const latest = [...items].sort((a, b) => b.createdAtMs - a.createdAtMs)[0];
      result.push({
        key,
        primary: latest,
        episodes: sortedAsc,
      });
    });

    result.sort((a, b) => b.primary.createdAtMs - a.primary.createdAtMs);
    return result;
  }, [publications]);

  const getEpisodesForPub = useCallback(
    (pub: PublicationDoc | null): PublicationDoc[] => {
      if (!pub) return [];
      const found = groupedWorks.find((g) =>
        g.episodes.some((ep) => ep.id === pub.id)
      );
      return found ? found.episodes : [pub];
    },
    [groupedWorks]
  );

  const openPublishModal = () => {
    setPubError('');
    setPublishAllChapters(false);
    if (projects.length > 0) {
      const p = projects[0];
      const ch = p.c[0];
      setSelProjIdx(0);
      setSelChapIdx(0);
      setSynopsisDraft(p.s || '');
      const m = ch?.mode || p.mode;
      setSelFormat(
        m === 'manhwa_texto'
          ? 'manhwa_texto'
          : m === 'manhwa_imagen' || p.k === 'Manga / Cómic'
            ? 'manhwa_imagen'
            : 'novela'
      );
      setPubKind('chapter');
    } else {
      setPubKind('timeline');
    }
    setTimelineTitle('Mi cronología');
    setTimelineWork('');
    setPublishOpen(true);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPubError('');
    setPublishing(true);
    try {
      if (pubKind === 'chapter') {
        const proj = projects[selProjIdx];
        if (!proj) throw new Error('Selecciona una obra válida.');

        if (publishAllChapters && proj.c.length > 0) {
          const createdList: PublicationDoc[] = [];
          for (let idx = 0; idx < proj.c.length; idx++) {
            const chMode = proj.c[idx]?.mode || proj.mode;
            const chFormat: 'novela' | 'manhwa_texto' | 'manhwa_imagen' =
              chMode === 'manhwa_texto'
                ? 'manhwa_texto'
                : chMode === 'manhwa_imagen' || proj.k === 'Manga / Cómic'
                  ? 'manhwa_imagen'
                  : selFormat;
            const doc = await publishChapterToCommunity({
              author: currentUser,
              project: proj,
              chapterIndex: idx,
              format: chFormat,
              customSynopsis: synopsisDraft,
            });
            createdList.push(doc);
          }
          setPublications((prev) => [...createdList.reverse(), ...prev]);
          setLikesMap((prev) => {
            const next = { ...prev };
            createdList.forEach((doc) => {
              next[doc.id] = { count: 0, liked: false };
            });
            return next;
          });
          setPublishOpen(false);
          showToast(
            `${createdList.length} ${
              createdList.length === 1
                ? 'episodio publicado'
                : 'episodios publicados'
            } en la obra.`
          );
          return;
        }

        const created = await publishChapterToCommunity({
          author: currentUser,
          project: proj,
          chapterIndex: selChapIdx,
          format: selFormat,
          customSynopsis: synopsisDraft,
        });
        setPublications((prev) => [created, ...prev]);
        setLikesMap((prev) => ({
          ...prev,
          [created.id]: { count: 0, liked: false },
        }));
        setPublishOpen(false);
        showToast('Publicado en la comunidad.');
      } else {
        if (timelineEvents.length === 0) {
          throw new Error('No tienes eventos en Planificación para compartir.');
        }
        const created = await publishTimelineToCommunity({
          author: currentUser,
          title: timelineTitle,
          synopsis: synopsisDraft,
          events: timelineEvents,
          workFilter: timelineWork || undefined,
        });
        setPublications((prev) => [created, ...prev]);
        setLikesMap((prev) => ({
          ...prev,
          [created.id]: { count: 0, liked: false },
        }));
        setPublishOpen(false);
        showToast('Cronología publicada en la comunidad.');
      }
    } catch (err) {
      setPubError(
        err instanceof Error ? err.message : 'No se pudo publicar.'
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleToggleLike = async (pubId: string) => {
    const cur = likesMap[pubId] || { count: 0, liked: false };
    const optimistic = {
      liked: !cur.liked,
      count: Math.max(0, cur.count + (cur.liked ? -1 : 1)),
    };
    setLikesMap((prev) => ({ ...prev, [pubId]: optimistic }));
    try {
      await toggleLikePublication(pubId, currentUser.uid, cur.liked);
    } catch {
      setLikesMap((prev) => ({ ...prev, [pubId]: cur }));
    }
  };

  const handleToggleSave = async (pub: PublicationDoc) => {
    const wasSaved = savedIds.has(pub.id);
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (wasSaved) next.delete(pub.id);
      else next.add(pub.id);
      return next;
    });
    try {
      await toggleSavePublication(currentUser.uid, pub, wasSaved);
      showToast(wasSaved ? 'Quitado de guardados.' : 'Guardado en tu perfil.');
    } catch {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.add(pub.id);
        else next.delete(pub.id);
        return next;
      });
    }
  };

  const handleDeletePub = async (pubId: string) => {
    try {
      await deletePublication(pubId);
      setPublications((prev) => prev.filter((p) => p.id !== pubId));
      if (sheetPub?.id === pubId) setSheetPub(null);
      if (readingPub?.id === pubId) setReadingPub(null);
      showToast('Publicación eliminada.');
    } catch {
      showToast('No se pudo eliminar la publicación.');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!readingPub || !commentDraft.trim()) return;
    setSendingComment(true);
    try {
      const c = await addComment(readingPub.id, currentUser, commentDraft);
      setComments((prev) => [...prev, c]);
      setCommentDraft('');
    } catch {
      showToast('No se pudo enviar el comentario.');
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!readingPub) return;
    try {
      await deleteComment(readingPub.id, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch {
      showToast('No se pudo eliminar el comentario.');
    }
  };

  const filteredGroups = groupedWorks.filter(({ primary, episodes }) => {
    if (formatFilter !== 'all' && primary.format !== formatFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesAnyEp = episodes.some(
        (ep) =>
          ep.title.toLowerCase().includes(q) ||
          (ep.chapterTitle || '').toLowerCase().includes(q) ||
          ep.authorName.toLowerCase().includes(q) ||
          (ep.tags || '').toLowerCase().includes(q) ||
          (ep.synopsis || '').toLowerCase().includes(q)
      );
      return matchesAnyEp;
    }
    return true;
  });

  const timelineWorks = Array.from(
    new Set(timelineEvents.map((e) => (e[3] || '').trim()).filter(Boolean))
  );

  const selectedProject =
    projects[Math.min(selProjIdx, Math.max(0, projects.length - 1))];
  return (
    <div className="flex flex-col gap-5">
      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-light-on-surface dark:bg-dark-on-surface text-light-background dark:text-dark-background text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Barra de filtros y botón publicar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs">
          {(
            [
              ['all', 'Todo'],
              ['novela', 'Novela'],
              ['manhwa_texto', 'Manhwa texto'],
              ['manhwa_imagen', 'Manhwa visual'],
              ['cronologia', 'Cronologías'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFormatFilter(id)}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${
                formatFilter === id
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar obras o autores…"
              className="w-44 sm:w-56 pl-8 pr-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-xs outline-none focus:border-accent-gold"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadFeed()}
            title="Actualizar feed"
            className="p-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            />
          </button>
          <button
            type="button"
            onClick={openPublishModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium hover:brightness-95 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Publicar
          </button>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2">
          {error}
        </p>
      )}

      {/* Listado de obras agrupadas */}
      {loading ? (
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-10 text-center">
          Cargando publicaciones de la comunidad…
        </p>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-10 text-center flex flex-col items-center gap-3">
          <BookOpen className="w-8 h-8 opacity-40" />
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            {publications.length === 0
              ? 'Todavía no hay publicaciones en la comunidad. Sé el primero en compartir una obra, episodio manhwa o cronología.'
              : 'No hay publicaciones que coincidan con este filtro.'}
          </p>
          <button
            type="button"
            onClick={openPublishModal}
            className="px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
          >
            Publicar obra o cronología
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGroups.map(({ key, primary, episodes }) => {
            const like = likesMap[primary.id] || { count: 0, liked: false };
            const isSaved = savedIds.has(primary.id);
            const isOwner = primary.authorId === currentUser.uid;
            const totalWords = episodes.reduce(
              (acc, ep) => acc + (ep.wordCount || 0),
              0
            );
            const excerpt =
              primary.synopsis ||
              (primary.contentText || '').replace(/\s+/g, ' ').slice(0, 160);

            return (
              <article
                key={key}
                className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-hidden flex flex-col"
              >
                {primary.cover && (
                  <button
                    type="button"
                    onClick={() => setSheetPub(primary)}
                    className="h-40 w-full overflow-hidden bg-black/20"
                  >
                    <img
                      src={primary.cover}
                      alt={primary.title}
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform"
                    />
                  </button>
                )}

                <div className="p-4 flex flex-col gap-2.5 flex-1">
                  {/* Autor */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenAuthorProfile(primary.authorId)}
                      className="flex items-center gap-2 min-w-0 text-left group"
                    >
                      {primary.authorAvatar ? (
                        <img
                          src={primary.authorAvatar}
                          alt={primary.authorName}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <span className="w-7 h-7 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold flex items-center justify-center shrink-0">
                          {(primary.authorName || 'E')[0].toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold truncate group-hover:underline">
                          {primary.authorName}
                        </span>
                        <span className="block text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {primary.authorHandle
                            ? `@${primary.authorHandle}`
                            : 'Escritor'}{' '}
                          · {formatDateShort(primary.createdAtMs)}
                        </span>
                      </span>
                    </button>

                    {isOwner && (
                      <button
                        type="button"
                        title="Eliminar publicación"
                        onClick={() => void handleDeletePub(primary.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/15 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Título y metadata limpia */}
                  <button
                    type="button"
                    onClick={() => setSheetPub(primary)}
                    className="text-left flex flex-col gap-1 flex-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-light-primary dark:text-accent-gold font-medium">
                      <span>
                        {FORMAT_LABELS[primary.format]} ·{' '}
                        {primary.format === 'cronologia'
                          ? `${primary.timelineEvents?.length || 0} eventos`
                          : `${totalWords.toLocaleString('es')} palabras`}
                      </span>
                      {episodes.length > 1 && primary.format !== 'cronologia' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-gold/15 text-accent-gold">
                          <Layers className="w-3 h-3" />
                          {episodes.length} ep.
                        </span>
                      )}
                    </div>

                    <h3 className="font-headline text-xl font-semibold leading-snug line-clamp-2">
                      {primary.title}
                    </h3>

                    {primary.chapterTitle && (
                      <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {episodes.length > 1
                          ? `Último: ${primary.chapterTitle}`
                          : primary.chapterTitle}
                      </span>
                    )}

                    {excerpt && (
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-3 mt-1 leading-relaxed">
                        {renderFormattedInline(excerpt)}
                      </p>
                    )}
                  </button>

                  {/* Acciones */}
                  <div className="pt-2.5 mt-auto border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleLike(primary.id)}
                        className={`inline-flex items-center gap-1 transition-colors ${
                          like.liked
                            ? 'text-rose-500 font-medium'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-rose-500'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            like.liked ? 'fill-current' : ''
                          }`}
                        />
                        <span className="font-mono tabular-nums">
                          {like.count}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSheetPub(primary)}
                        className="inline-flex items-center gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Ver ficha
                      </button>
                    </div>

                    <button
                      type="button"
                      title={isSaved ? 'Quitar de guardados' : 'Guardar'}
                      onClick={() => void handleToggleSave(primary)}
                      className={`p-1 rounded-md transition-colors ${
                        isSaved
                          ? 'text-accent-gold'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-accent-gold'
                      }`}
                    >
                      <Bookmark
                        className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`}
                      />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* MODAL PUBLICAR */}
      {publishOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handlePublish(e)}
            className="w-full max-w-lg rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container p-5 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-2xl font-medium">
                Publicar en la comunidad
              </h2>
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-xs">
              <button
                type="button"
                onClick={() => setPubKind('chapter')}
                className={`py-1.5 rounded-lg font-medium ${
                  pubKind === 'chapter'
                    ? 'bg-accent-gold text-light-on-primary-container'
                    : ''
                }`}
              >
                Obra / Capítulo
              </button>
              <button
                type="button"
                onClick={() => setPubKind('timeline')}
                className={`py-1.5 rounded-lg font-medium ${
                  pubKind === 'timeline'
                    ? 'bg-accent-gold text-light-on-primary-container'
                    : ''
                }`}
              >
                Cronología
              </button>
            </div>

            {pubKind === 'chapter' ? (
              projects.length === 0 ? (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Crea primero una obra en tu Biblioteca para publicarla aquí.
                </p>
              ) : (
                <div className="flex flex-col gap-3 text-xs">
                  <label className="flex flex-col gap-1">
                    <span>Obra</span>
                    <select
                      value={Math.min(selProjIdx, projects.length - 1)}
                      onChange={(e) => {
                        const i = Number(e.target.value);
                        setSelProjIdx(i);
                        setSelChapIdx(0);
                        setSynopsisDraft(projects[i]?.s || '');
                      }}
                      className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                    >
                      {projects.map((p, i) => (
                        <option key={i} value={i}>
                          {p.t || 'Sin título'}
                        </option>
                      ))}
                    </select>
                  </label>

                  {(selectedProject?.c.length || 0) > 1 && (
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={publishAllChapters}
                        onChange={(e) => setPublishAllChapters(e.target.checked)}
                        className="rounded accent-amber-500"
                      />
                      <span>
                        Publicar todos los capítulos de la obra (
                        {selectedProject.c.length})
                      </span>
                    </label>
                  )}

                  {!publishAllChapters && (
                    <label className="flex flex-col gap-1">
                      <span>Capítulo o episodio</span>
                      <select
                        value={Math.min(
                          selChapIdx,
                          (selectedProject?.c.length || 1) - 1
                        )}
                        onChange={(e) => setSelChapIdx(Number(e.target.value))}
                        className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                      >
                        {(selectedProject?.c || []).map((c, i) => (
                          <option key={i} value={i}>
                            {i + 1}. {c.t || 'Sin título'}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <label className="flex flex-col gap-1">
                    <span>Formato de publicación</span>
                    <select
                      value={selFormat}
                      onChange={(e) =>
                        setSelFormat(
                          e.target.value as
                            | 'novela'
                            | 'manhwa_texto'
                            | 'manhwa_imagen'
                        )
                      }
                      className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                    >
                      <option value="novela">Novela / Relato clásico</option>
                      <option value="manhwa_texto">
                        Manhwa solo texto (vertical)
                      </option>
                      <option value="manhwa_imagen">
                        Manhwa ilustrado (viñetas y globos)
                      </option>
                    </select>
                  </label>
                </div>
              )
            ) : (
              <div className="flex flex-col gap-3 text-xs">
                <label className="flex flex-col gap-1">
                  <span>Título de la cronología</span>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={timelineTitle}
                    onChange={(e) => setTimelineTitle(e.target.value)}
                    className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                  />
                </label>
                {timelineWorks.length > 0 && (
                  <label className="flex flex-col gap-1">
                    <span>Filtrar por obra (opcional)</span>
                    <select
                      value={timelineWork}
                      onChange={(e) => setTimelineWork(e.target.value)}
                      className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                    >
                      <option value="">
                        Todos los eventos ({timelineEvents.length})
                      </option>
                      {timelineWorks.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}

            <label className="flex flex-col gap-1 text-xs">
              <span>Sinopsis o nota del autor</span>
              <textarea
                rows={3}
                maxLength={1200}
                value={synopsisDraft}
                onChange={(e) => setSynopsisDraft(e.target.value)}
                placeholder="Breve descripción para los lectores (admite **negritas**)…"
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
              />
            </label>

            {pubError && (
              <p className="text-xs text-red-600 dark:text-red-400">{pubError}</p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={
                  publishing ||
                  (pubKind === 'chapter' && projects.length === 0) ||
                  (pubKind === 'timeline' && timelineEvents.length === 0)
                }
                className="px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-40"
              >
                {publishing ? 'Publicando…' : 'Publicar ahora'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FICHA PREVIA DE LA OBRA */}
      {sheetPub && !readingPub && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-light-background dark:bg-dark-background">
          <StorySheetView
            publication={sheetPub}
            likesCount={likesMap[sheetPub.id]?.count || 0}
            liked={Boolean(likesMap[sheetPub.id]?.liked)}
            onBack={() => setSheetPub(null)}
            onToggleLike={() => void handleToggleLike(sheetPub.id)}
            onOpenAuthorProfile={(uid) => {
              const current = sheetPub;
              setSheetPub(null);
              if (uid) onOpenAuthorProfile(uid);
              else setSheetPub(current);
            }}
            onStartReading={() => {
              const target = sheetPub;
              setSheetPub(null);
              setReadingPub(target);
            }}
          />
        </div>
      )}

      {/* LECTOR DIRECTO */}
      {readingPub && (
        <StoryReaderModal
          publication={readingPub}
          chapters={getEpisodesForPub(readingPub)}
          currentUser={currentUser}
          likesCount={likesMap[readingPub.id]?.count || 0}
          liked={Boolean(likesMap[readingPub.id]?.liked)}
          saved={savedIds.has(readingPub.id)}
          comments={comments}
          loadingComments={loadingComments}
          commentDraft={commentDraft}
          sendingComment={sendingComment}
          onCommentDraftChange={setCommentDraft}
          onAddComment={(e) => void handleAddComment(e)}
          onDeleteComment={(commentId) => void handleDeleteComment(commentId)}
          onToggleLike={() => void handleToggleLike(readingPub.id)}
          onToggleSave={() => void handleToggleSave(readingPub)}
          onOpenAuthorProfile={onOpenAuthorProfile}
          onSelectChapter={(ep) => setReadingPub(ep)}
          onClose={() => setReadingPub(null)}
        />
      )}
    </div>
  );
};
