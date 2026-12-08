import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Calendar,
  Heart,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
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
import { ComicReadStrip } from './ComicManhwaView';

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

  // Lector modal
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
      setReadingPub(target);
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
                    onClick={() => setReadingPub(pub)}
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
                    onClick={() => setReadingPub(pub)}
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
                        onClick={() => setReadingPub(pub)}
                        className="inline-flex items-center gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Leer / comentar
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

      {/* LECTOR INTEGRADO + COMENTARIOS */}
      {readingPub && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5">
          <div className="w-full max-w-3xl max-h-[92vh] rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface flex flex-col overflow-hidden shadow-2xl">
            <header className="px-5 py-3.5 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] text-light-primary dark:text-accent-gold font-medium">
                  {FORMAT_LABELS[readingPub.format]}
                </span>
                <h2 className="font-headline text-xl font-semibold truncate">
                  {readingPub.title}
                  {readingPub.chapterTitle ? ` · ${readingPub.chapterTitle}` : ''}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleToggleLike(readingPub.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs ${
                    likesMap[readingPub.id]?.liked ? 'text-rose-500' : ''
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      likesMap[readingPub.id]?.liked ? 'fill-current' : ''
                    }`}
                  />
                  <span className="font-mono tabular-nums">
                    {likesMap[readingPub.id]?.count || 0}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleSave(readingPub)}
                  className={`p-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant ${
                    savedIds.has(readingPub.id) ? 'text-accent-gold' : ''
                  }`}
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${
                      savedIds.has(readingPub.id) ? 'fill-current' : ''
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setReadingPub(null)}
                  className="p-2 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 flex flex-col gap-6">
              <button
                type="button"
                onClick={() => {
                  const uid = readingPub.authorId;
                  setReadingPub(null);
                  onOpenAuthorProfile(uid);
                }}
                className="self-start flex items-center gap-2 text-xs hover:underline"
              >
                {readingPub.authorAvatar ? (
                  <img
                    src={readingPub.authorAvatar}
                    alt={readingPub.authorName}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-accent-gold text-light-on-primary-container text-[11px] font-semibold flex items-center justify-center">
                    {(readingPub.authorName || 'E')[0].toUpperCase()}
                  </span>
                )}
                <span className="font-medium">{readingPub.authorName}</span>
                {readingPub.authorHandle && (
                  <span className="opacity-70">@{readingPub.authorHandle}</span>
                )}
              </button>

              {readingPub.format === 'cronologia' ? (
                <div className="flex flex-col gap-3 border-l-2 border-accent-gold pl-4">
                  {(readingPub.timelineEvents || []).map((ev, i) => (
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
                        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1 whitespace-pre-wrap">
                          {ev.details}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : readingPub.format === 'manhwa_texto' ||
                readingPub.format === 'manhwa_imagen' ? (
                <ComicReadStrip
                  blocks={
                    readingPub.blocks?.length
                      ? readingPub.blocks
                      : [{ t: readingPub.contentText || '' }]
                  }
                  characters={[]}
                  variant={readingPub.format}
                  fontSize={19}
                />
              ) : (
                <div className="font-headline text-lg leading-relaxed whitespace-pre-wrap max-w-2xl mx-auto w-full">
                  {readingPub.contentText || 'Sin contenido.'}
                </div>
              )}

              {/* Comentarios reales */}
              <section className="pt-5 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
                <h3 className="text-sm font-semibold">
                  Comentarios ({comments.length})
                </h3>

                <form
                  onSubmit={(e) => void handleAddComment(e)}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={1000}
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    placeholder="Escribe un comentario respetuoso…"
                    className="flex-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-3 py-2 text-xs outline-none focus:border-accent-gold"
                  />
                  <button
                    type="submit"
                    disabled={sendingComment || !commentDraft.trim()}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Enviar
                  </button>
                </form>

                {loadingComments ? (
                  <p className="text-xs opacity-65">Cargando comentarios…</p>
                ) : comments.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Aún no hay comentarios. Inicia la conversación.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {comments.map((c) => {
                      const canDel =
                        c.authorId === currentUser.uid ||
                        readingPub.authorId === currentUser.uid;
                      return (
                        <div
                          key={c.id}
                          className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-3 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                setReadingPub(null);
                                onOpenAuthorProfile(c.authorId);
                              }}
                              className="text-xs font-semibold hover:underline"
                            >
                              {c.authorName}
                            </button>
                            <span className="text-[10px] opacity-60 ml-2">
                              {formatDateShort(c.createdAtMs)}
                            </span>
                            <p className="text-xs mt-1 whitespace-pre-wrap leading-relaxed">
                              {c.text}
                            </p>
                          </div>
                          {canDel && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteComment(c.id)}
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
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
