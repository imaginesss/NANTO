import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Heart,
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
  const [formatFilter, setFormatFilter] = useState<'all' | PublicationFormat>('all');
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
        listPublications(50),
        listSavedPublications(currentUser.uid),
      ]);
      setPublications(pubs);
      setSavedIds(new Set(saved.map((s) => s.pubId)));

      const likeEntries = await Promise.all(
        pubs.slice(0, 30).map(async (p) => {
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
  const openPublishModal = () => {
    setPubError('');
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
      let created: PublicationDoc;
      if (pubKind === 'chapter') {
        const proj = projects[selProjIdx];
        if (!proj) throw new Error('Selecciona una obra válida.');
        created = await publishChapterToCommunity({
          author: currentUser,
          project: proj,
          chapterIndex: selChapIdx,
          format: selFormat,
          customSynopsis: synopsisDraft,
        });
      } else {
        if (timelineEvents.length === 0) {
          throw new Error('No tienes eventos en Planificación para compartir.');
        }
        created = await publishTimelineToCommunity({
          author: currentUser,
          title: timelineTitle,
          synopsis: synopsisDraft,
          events: timelineEvents,
          workFilter: timelineWork || undefined,
        });
      }
      setPublications((prev) => [created, ...prev]);
      setLikesMap((prev) => ({ ...prev, [created.id]: { count: 0, liked: false } }));
      setPublishOpen(false);
      showToast('Publicado en la comunidad.');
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

  const filtered = publications.filter((p) => {
    if (formatFilter !== 'all' && p.format !== formatFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        (p.chapterTitle || '').toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        (p.tags || '').toLowerCase().includes(q) ||
        (p.synopsis || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const timelineWorks = Array.from(
    new Set(timelineEvents.map((e) => (e[3] || '').trim()).filter(Boolean))
  );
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
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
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

      {/* Listado de publicaciones */}
      {loading ? (
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-10 text-center">
          Cargando publicaciones de la comunidad…
        </p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-10 text-center flex flex-col items-center gap-3">
          <BookOpen className="w-8 h-8 opacity-40" />
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            {publications.length === 0
              ? 'Todavía no hay publicaciones en la comunidad. Sé el primero en compartir un capítulo, episodio manhwa o cronología.'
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
          {filtered.map((pub) => {
            const like = likesMap[pub.id] || { count: 0, liked: false };
            const isSaved = savedIds.has(pub.id);
            const isOwner = pub.authorId === currentUser.uid;
            const excerpt =
              pub.synopsis ||
              (pub.contentText || '').replace(/\s+/g, ' ').slice(0, 150);

            return (
              <article
                key={pub.id}
                className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-hidden flex flex-col"
              >
                {pub.cover && (
                  <button
                    type="button"
                    onClick={() => setSheetPub(pub)}
                    className="h-40 w-full overflow-hidden bg-black/20"
                  >
                    <img
                      src={pub.cover}
                      alt={pub.title}
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform"
                    />
                  </button>
                )}

                <div className="p-4 flex flex-col gap-2.5 flex-1">
                  {/* Autor */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenAuthorProfile(pub.authorId)}
                      className="flex items-center gap-2 min-w-0 text-left group"
                    >
                      {pub.authorAvatar ? (
                        <img
                          src={pub.authorAvatar}
                          alt={pub.authorName}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <span className="w-7 h-7 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold flex items-center justify-center shrink-0">
                          {(pub.authorName || 'E')[0].toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold truncate group-hover:underline">
                          {pub.authorName}
                        </span>
                        <span className="block text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {pub.authorHandle ? `@${pub.authorHandle}` : 'Escritor'} ·{' '}
                          {formatDateShort(pub.createdAtMs)}
                        </span>
                      </span>
                    </button>

                    {isOwner && (
                      <button
                        type="button"
                        title="Eliminar publicación"
                        onClick={() => void handleDeletePub(pub.id)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/15 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Título y metadata limpia */}
                  <button
                    type="button"
                    onClick={() => setSheetPub(pub)}
                    className="text-left flex flex-col gap-1 flex-1"
                  >
                    <span className="text-[11px] text-light-primary dark:text-accent-gold font-medium">
                      {FORMAT_LABELS[pub.format]} ·{' '}
                      {pub.format === 'cronologia'
                        ? `${pub.timelineEvents?.length || 0} eventos`
                        : `${pub.wordCount.toLocaleString('es')} palabras`}
                    </span>
                    <h3 className="font-headline text-xl font-semibold leading-snug line-clamp-2">
                      {pub.title}
                    </h3>
                    {pub.chapterTitle && (
                      <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {pub.chapterTitle}
                      </span>
                    )}
                    {excerpt && (
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-3 mt-1 leading-relaxed">
                        {excerpt}
                      </p>
                    )}
                  </button>

                  {/* Acciones */}
                  <div className="pt-2.5 mt-auto border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleLike(pub.id)}
                        className={`inline-flex items-center gap-1 transition-colors ${
                          like.liked
                            ? 'text-rose-500 font-medium'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-rose-500'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${like.liked ? 'fill-current' : ''}`}
                        />
                        <span className="font-mono tabular-nums">{like.count}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSheetPub(pub)}
                        className="inline-flex items-center gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Ver ficha
                      </button>
                    </div>

                    <button
                      type="button"
                      title={isSaved ? 'Quitar de guardados' : 'Guardar'}
                      onClick={() => void handleToggleSave(pub)}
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
                  <label className="flex flex-col gap-1">
                    <span>Capítulo o episodio</span>
                    <select
                      value={Math.min(
                        selChapIdx,
                        (projects[selProjIdx]?.c.length || 1) - 1
                      )}
                      onChange={(e) => setSelChapIdx(Number(e.target.value))}
                      className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3 py-2 text-xs"
                    >
                      {(projects[selProjIdx]?.c || []).map((c, i) => (
                        <option key={i} value={i}>
                          {i + 1}. {c.t || 'Sin título'}
                        </option>
                      ))}
                    </select>
                  </label>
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
                      <option value="manhwa_texto">Manhwa solo texto (vertical)</option>
                      <option value="manhwa_imagen">Manhwa ilustrado (viñetas y globos)</option>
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
                      <option value="">Todos los eventos ({timelineEvents.length})</option>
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
                placeholder="Breve descripción para los lectores…"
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
          onClose={() => setReadingPub(null)}
        />
      )}
    </div>
  );
};
