import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Heart,
  Layers,
  MessageCircle,
  Pencil,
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
  updateComment,
} from '../../lib/communitySync';
import { StorySheetView } from './StorySheetView';
import { StoryReaderModal } from './StoryReaderModal';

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

  // Edición de comentarios en el feed inline
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentDraft, setEditingCommentDraft] = useState('');
  const [savingCommentEdit, setSavingCommentEdit] = useState(false);

  // Comentarios rápidos inline en tarjeta
  const [expandedCommentsPubId, setExpandedCommentsPubId] = useState<
    string | null
  >(null);
  const [inlineCommentDraft, setInlineCommentDraft] = useState('');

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
    const activePubId = readingPub?.id || expandedCommentsPubId;
    setEditingCommentId(null);
    setEditingCommentDraft('');
    if (!activePubId) {
      setComments([]);
      return;
    }
    setLoadingComments(true);
    void listComments(activePubId)
      .then((list) => setComments(list))
      .catch(() => setComments([]))
      .finally(() => setLoadingComments(false));
  }, [readingPub, expandedCommentsPubId]);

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
      if (expandedCommentsPubId === pubId) setExpandedCommentsPubId(null);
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

  const handleAddInlineComment = async (
    e: React.FormEvent,
    pubId: string
  ) => {
    e.preventDefault();
    if (!inlineCommentDraft.trim()) return;
    setSendingComment(true);
    try {
      const c = await addComment(pubId, currentUser, inlineCommentDraft);
      setComments((prev) => [...prev, c]);
      setInlineCommentDraft('');
    } catch {
      showToast('No se pudo enviar el comentario.');
    } finally {
      setSendingComment(false);
    }
  };

  const handleEditComment = async (
    pubId: string,
    commentId: string,
    newText: string
  ) => {
    const trimmed = newText.trim();
    if (!trimmed) return;
    try {
      await updateComment(pubId, commentId, trimmed);
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? { ...c, text: trimmed, updatedAtMs: Date.now() }
            : c
        )
      );
      showToast('Comentario editado.');
    } catch {
      showToast('No se pudo editar el comentario.');
      throw new Error('updateComment failed');
    }
  };

  const startInlineEdit = (comment: PublicationComment) => {
    setEditingCommentId(comment.id);
    setEditingCommentDraft(comment.text);
  };

  const cancelInlineEdit = () => {
    setEditingCommentId(null);
    setEditingCommentDraft('');
  };

  const saveInlineEdit = async (pubId: string, commentId: string) => {
    const trimmed = editingCommentDraft.trim();
    if (!trimmed || savingCommentEdit) return;
    setSavingCommentEdit(true);
    try {
      await handleEditComment(pubId, commentId, trimmed);
      setEditingCommentId(null);
      setEditingCommentDraft('');
    } catch {
      // el toast ya se muestra en handleEditComment
    } finally {
      setSavingCommentEdit(false);
    }
  };

  const handleDeleteComment = async (pubId: string, commentId: string) => {
    try {
      await deleteComment(pubId, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      if (editingCommentId === commentId) {
        setEditingCommentId(null);
        setEditingCommentDraft('');
      }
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
    <div className="w-full max-w-lg mx-auto flex flex-col gap-5">
      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-full bg-light-on-surface dark:bg-dark-on-surface text-light-background dark:text-dark-background text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Barra superior estilo Instagram: filtros + buscar + publicar */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 overflow-x-auto no-scrollbar text-xs">
            {(
              [
                ['all', 'Todo'],
                ['novela', 'Novela'],
                ['manhwa_texto', 'Manhwa texto'],
                ['manhwa_imagen', 'Visual'],
                ['cronologia', 'Cronologías'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFormatFilter(id)}
                className={`px-3 py-1 rounded-full font-medium whitespace-nowrap transition-colors ${
                  formatFilter === id
                    ? 'bg-accent-gold text-light-on-primary-container'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadFeed()}
              title="Actualizar feed"
              className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-accent-gold transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={openPublishModal}
              className="h-9 px-3.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold inline-flex items-center gap-1 hover:brightness-105 transition-all whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Publicar
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar obras, capítulos o autores…"
            className="w-full h-9 pl-9 pr-3.5 rounded-full border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low text-xs outline-none focus:border-accent-gold transition-colors"
          />
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-2.5">
          {error}
        </p>
      )}

      {/* Feed vertical estilo Instagram */}
      {loading ? (
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-12 text-center">
          Cargando publicaciones…
        </p>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-low/50 p-10 text-center flex flex-col items-center gap-3">
          <BookOpen className="w-8 h-8 opacity-40" />
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
            {publications.length === 0
              ? 'Aún no hay publicaciones aquí. Comparte tu primera obra, episodio o cronología.'
              : 'No se encontraron publicaciones con este filtro.'}
          </p>
          <button
            type="button"
            onClick={openPublishModal}
            className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold"
          >
            Publicar ahora
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {filteredGroups.map(({ key, primary, episodes }) => {
            const like = likesMap[primary.id] || { count: 0, liked: false };
            const isSaved = savedIds.has(primary.id);
            const isOwner = primary.authorId === currentUser.uid;
            const commentsOpen = expandedCommentsPubId === primary.id;
            const totalWords = episodes.reduce(
              (acc, ep) => acc + (ep.wordCount || 0),
              0
            );
            const excerpt =
              primary.synopsis ||
              (primary.contentText || '').replace(/\s+/g, ' ').slice(0, 180);

            return (
              <article
                key={key}
                className="rounded-3xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-hidden flex flex-col shadow-xs"
              >
                {/* 1. Cabecera del post (Avatar + Autor + Formato + Borrar) */}
                <div className="px-4 py-3 flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenAuthorProfile(primary.authorId)}
                    className="flex items-center gap-2.5 min-w-0 text-left group"
                  >
                    {primary.authorAvatar ? (
                      <img
                        src={primary.authorAvatar}
                        alt={primary.authorName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-accent-gold/40"
                      />
                    ) : (
                      <span className="w-9 h-9 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-bold flex items-center justify-center shrink-0">
                        {(primary.authorName || 'E')[0].toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold truncate group-hover:underline">
                          {primary.authorName}
                        </span>
                        <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                          · {formatDateShort(primary.createdAtMs)}
                        </span>
                      </div>
                      <span className="block text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {primary.authorHandle
                          ? `@${primary.authorHandle}`
                          : FORMAT_LABELS[primary.format]}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-accent-gold/15 text-accent-gold">
                      {FORMAT_LABELS[primary.format]}
                    </span>
                    {isOwner && (
                      <button
                        type="button"
                        title="Eliminar publicación"
                        onClick={() => void handleDeletePub(primary.id)}
                        className="p-1.5 rounded-full text-red-500 hover:bg-red-500/15 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 2. Portada o vista editorial central */}
                {primary.cover ? (
                  <button
                    type="button"
                    onClick={() => setSheetPub(primary)}
                    className="w-full aspect-[4/3] sm:aspect-[16/11] overflow-hidden bg-black/20 block"
                  >
                    <img
                      src={primary.cover}
                      alt={primary.title}
                      className="w-full h-full object-cover hover:scale-[1.015] transition-transform duration-300"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSheetPub(primary)}
                    className="w-full px-6 py-8 bg-gradient-to-br from-accent-gold/20 via-light-surface-container to-light-surface dark:from-accent-gold/20 dark:via-dark-surface-container dark:to-dark-surface border-y border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-left flex flex-col gap-1.5"
                  >
                    <span className="text-[11px] font-mono uppercase tracking-wider text-accent-gold">
                      {primary.format === 'cronologia'
                        ? `${primary.timelineEvents?.length || 0} eventos`
                        : `${totalWords.toLocaleString('es')} palabras`}
                    </span>
                    <span className="font-headline text-2xl font-semibold leading-tight">
                      {primary.title}
                    </span>
                    {primary.chapterTitle && (
                      <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {primary.chapterTitle}
                      </span>
                    )}
                  </button>
                )}

                {/* 3. Barra de acciones estilo Instagram */}
                <div className="px-4 pt-3 pb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleLike(primary.id)}
                      aria-label="Me gusta"
                      className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                        like.liked
                          ? 'text-rose-500'
                          : 'text-light-on-surface dark:text-dark-on-surface hover:text-rose-500'
                      }`}
                    >
                      <Heart
                        className={`w-5 h-5 ${like.liked ? 'fill-current' : ''}`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCommentsPubId((cur) =>
                          cur === primary.id ? null : primary.id
                        )
                      }
                      aria-label="Comentarios"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-light-on-surface dark:text-dark-on-surface hover:text-accent-gold transition-colors"
                    >
                      <MessageCircle className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSheetPub(primary)}
                      className="px-3 py-1 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-[11px] font-semibold hover:border-accent-gold transition-colors"
                    >
                      Leer obra
                    </button>
                  </div>

                  <button
                    type="button"
                    title={isSaved ? 'Quitar de guardados' : 'Guardar'}
                    onClick={() => void handleToggleSave(primary)}
                    className={`p-1 rounded-full transition-colors ${
                      isSaved
                        ? 'text-accent-gold'
                        : 'text-light-on-surface dark:text-dark-on-surface hover:text-accent-gold'
                    }`}
                  >
                    <Bookmark
                      className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`}
                    />
                  </button>
                </div>

                {/* 4. Contadores, título y descripción */}
                <div className="px-4 pb-4 flex flex-col gap-1.5">
                  <div className="flex items-center gap-3 text-xs font-semibold font-mono tabular-nums">
                    <span>
                      {like.count} {like.count === 1 ? 'me gusta' : 'me gusta'}
                    </span>
                    {episodes.length > 1 && primary.format !== 'cronologia' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-sans font-medium text-accent-gold">
                        <Layers className="w-3 h-3" />
                        {episodes.length} episodios
                      </span>
                    )}
                  </div>

                  <div className="text-xs leading-relaxed">
                    <button
                      type="button"
                      onClick={() => setSheetPub(primary)}
                      className="font-semibold mr-1.5 hover:underline"
                    >
                      {primary.title}
                    </button>
                    {primary.chapterTitle && (
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        ({primary.chapterTitle}) ·{' '}
                      </span>
                    )}
                    {excerpt && (
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {renderFormattedInline(excerpt)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSheetPub(primary)}
                    className="self-start text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-accent-gold mt-0.5"
                  >
                    Ver ficha completa y capítulos
                  </button>

                  {/* Comentarios rápidos desplegables */}
                  {commentsOpen && (
                    <div className="mt-2 pt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex flex-col gap-2.5">
                      {loadingComments ? (
                        <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Cargando comentarios…
                        </span>
                      ) : comments.length === 0 ? (
                        <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Aún no hay comentarios. Sé el primero en escribir.
                        </span>
                      ) : (
                        <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-1">
                          {comments.map((c) => {
                            const isCommentOwner =
                              c.authorId === currentUser.uid;
                            const isEditing = editingCommentId === c.id;

                            return (
                              <div
                                key={c.id}
                                className="flex flex-col gap-1.5 text-xs bg-light-surface dark:bg-dark-surface rounded-2xl px-3 py-2"
                              >
                                {isEditing ? (
                                  <div className="flex flex-col gap-1.5">
                                    <textarea
                                      rows={2}
                                      maxLength={1000}
                                      value={editingCommentDraft}
                                      onChange={(e) =>
                                        setEditingCommentDraft(e.target.value)
                                      }
                                      className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-accent-gold/70 px-2.5 py-1.5 text-xs outline-none resize-none"
                                    />
                                    <div className="flex items-center justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={cancelInlineEdit}
                                        disabled={savingCommentEdit}
                                        className="px-2.5 py-1 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-[11px]"
                                      >
                                        Cancelar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void saveInlineEdit(primary.id, c.id)
                                        }
                                        disabled={
                                          savingCommentEdit ||
                                          !editingCommentDraft.trim()
                                        }
                                        className="px-2.5 py-1 rounded-full bg-accent-gold text-light-on-primary-container text-[11px] font-semibold disabled:opacity-40"
                                      >
                                        {savingCommentEdit
                                          ? 'Guardando…'
                                          : 'Guardar'}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <span className="font-semibold mr-1.5">
                                        {c.authorName}
                                      </span>
                                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant break-words">
                                        {c.text}
                                      </span>
                                      {c.updatedAtMs ? (
                                        <span className="ml-1.5 text-[10px] italic text-light-on-surface-variant/70 dark:text-dark-on-surface-variant/70">
                                          (editado)
                                        </span>
                                      ) : null}
                                    </div>

                                    {isCommentOwner && (
                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => startInlineEdit(c)}
                                          className="p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-accent-gold"
                                          title="Editar comentario"
                                        >
                                          <Pencil className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleDeleteComment(
                                              primary.id,
                                              c.id
                                            )
                                          }
                                          className="p-1 text-red-500 hover:opacity-80"
                                          title="Borrar comentario"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <form
                        onSubmit={(e) =>
                          void handleAddInlineComment(e, primary.id)
                        }
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={inlineCommentDraft}
                          onChange={(e) => setInlineCommentDraft(e.target.value)}
                          placeholder="Escribe un comentario…"
                          maxLength={1000}
                          className="flex-1 h-9 px-3.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs outline-none focus:border-accent-gold"
                        />
                        <button
                          type="submit"
                          disabled={sendingComment || !inlineCommentDraft.trim()}
                          aria-label="Enviar comentario"
                          className="w-9 h-9 rounded-full bg-accent-gold text-light-on-primary-container inline-flex items-center justify-center disabled:opacity-40 shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    </div>
                  )}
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
            className="w-full max-w-lg rounded-3xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-surface-container p-5 sm:p-6 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-2xl font-medium">
                Publicar en la comunidad
              </h2>
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="p-1.5 rounded-full hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-xs">
              <button
                type="button"
                onClick={() => setPubKind('chapter')}
                className={`py-1.5 rounded-full font-medium ${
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
                className={`py-1.5 rounded-full font-medium ${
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
                      className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3.5 py-2 text-xs"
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
                        className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3.5 py-2 text-xs"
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
                      className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3.5 py-2 text-xs"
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
                    className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3.5 py-2 text-xs"
                  />
                </label>
                {timelineWorks.length > 0 && (
                  <label className="flex flex-col gap-1">
                    <span>Filtrar por obra (opcional)</span>
                    <select
                      value={timelineWork}
                      onChange={(e) => setTimelineWork(e.target.value)}
                      className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3.5 py-2 text-xs"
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
                className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface px-3.5 py-2 text-xs"
              />
            </label>

            {pubError && (
              <p className="text-xs text-red-600 dark:text-red-400">{pubError}</p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs"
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
                className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold disabled:opacity-40"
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
            chapters={getEpisodesForPub(sheetPub).map((ep, idx) => ({
              id: ep.id,
              number: idx + 1,
              title: ep.chapterTitle || ep.title || `Capítulo ${idx + 1}`,
              wordCount: ep.wordCount,
              publishedAt: ep.createdAtMs
                ? formatDateShort(ep.createdAtMs)
                : undefined,
            }))}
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
            onStartReading={(chapterId) => {
              const eps = getEpisodesForPub(sheetPub);
              const selected =
                eps.find((ep) => ep.id === chapterId) || sheetPub;
              setSheetPub(null);
              setReadingPub(selected);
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
          onEditComment={(commentId, newText) =>
            handleEditComment(readingPub.id, commentId, newText)
          }
          onDeleteComment={(commentId) =>
            void handleDeleteComment(readingPub.id, commentId)
          }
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
