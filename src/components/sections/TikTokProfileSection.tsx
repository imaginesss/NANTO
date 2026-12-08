import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Calendar,
  Compass,
  ExternalLink,
  Grid,
  ImagePlus,
  Link2,
  Lock,
  LogOut,
  MessageCircle,
  Palette,
  RotateCcw,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { LocalProfile, NantoData, ProfileAccent } from '../../types/nanto';
import { pickAndResizeImage, projectWordCount } from '../../lib/nantoUtils';
import {
  SOCIAL_PLATFORMS,
  formatSocialDisplay,
  resolveSafeSocialUrl,
  sanitizeSocialLinks,
} from '../../lib/socialLinks';
import {
  PublicProfileDoc,
  PublicationDoc,
  SavedPublicationDoc,
  getFollowStats,
  getPublicProfile,
  listFollowProfiles,
  listMyFollowingIds,
  listPublicProfiles,
  listPublicationsByAuthor,
  listSavedPublications,
  toggleFollowUser,
} from '../../lib/communitySync';
import { CloudUIProps } from './SecondarySections';
import {
  AVATAR_FRAMES,
  BANNER_PRESETS,
  DecoratedAvatar,
  PROFILE_ACCENTS,
  PROFILE_ORNAMENTS,
  ProfileBanner,
  ProfileDivider,
  resolveAccent,
  resolveAvatarFrame,
  resolveBannerPreset,
  resolveOrnament,
} from './ProfileDecorations';

interface TikTokProfileSectionProps {
  myUid: string;
  viewedUid: string | null;
  onSelectProfileUid: (uid: string | null) => void;
  data: NantoData;
  totalWords: number;
  streakDays: number;
  cloud: CloudUIProps;
  onUpdateProfile: (profile: LocalProfile) => void;
  onOpenLocalProject: (index: number) => void;
  onOpenCommunityPublication: (pubId: string) => void;
  onStartChat?: (uid: string) => void;
  onOpenSocialZone?: () => void;
}

export const TikTokProfileSection: React.FC<TikTokProfileSectionProps> = ({
  myUid,
  viewedUid,
  onSelectProfileUid,
  data,
  totalWords,
  streakDays,
  cloud,
  onUpdateProfile,
  onOpenLocalProject,
  onOpenCommunityPublication,
  onStartChat,
  onOpenSocialZone,
}) => {
  const targetUid = viewedUid || myUid;
  const isOwn = targetUid === myUid;

  const myProfile: LocalProfile = data.profile || {
    name: '',
    handle: '',
    bio: '',
  };

  const [editing, setEditing] = useState(false);
  const [editSubTab, setEditSubTab] = useState<'info' | 'decor' | 'social'>('info');
  const [draft, setDraft] = useState<LocalProfile>(myProfile);
  const [activeTab, setActiveTab] = useState<
    'public' | 'timelines' | 'saved' | 'library'
  >('public');

  const [followModalKind, setFollowModalKind] = useState<
    'followers' | 'following' | null
  >(null);
  const [followModalList, setFollowModalList] = useState<PublicProfileDoc[]>([]);
  const [followModalLoading, setFollowModalLoading] = useState(false);
  const [myFollowingSet, setMyFollowingSet] = useState<Set<string>>(new Set());
  const [modalFollowBusyUid, setModalFollowBusyUid] = useState<string | null>(
    null
  );

  const [remoteProfile, setRemoteProfile] = useState<PublicProfileDoc | null>(
    null
  );
  const [followStats, setFollowStats] = useState({
    followersCount: 0,
    followingCount: 0,
    isFollowing: false,
  });
  const [followBusy, setFollowBusy] = useState(false);

  const [authoredPubs, setAuthoredPubs] = useState<PublicationDoc[]>([]);
  const [savedPubs, setSavedPubs] = useState<SavedPublicationDoc[]>([]);
  const [discoverProfiles, setDiscoverProfiles] = useState<PublicProfileDoc[]>(
    []
  );
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [stats, pubs, others] = await Promise.all([
        getFollowStats(targetUid, myUid),
        listPublicationsByAuthor(targetUid, 40),
        listPublicProfiles(24),
      ]);
      setFollowStats(stats);
      setAuthoredPubs(pubs);
      setDiscoverProfiles(others.filter((p) => p.uid !== targetUid).slice(0, 12));

      if (isOwn) {
        setRemoteProfile(null);
        const saved = await listSavedPublications(myUid);
        setSavedPubs(saved);
      } else {
        const prof = await getPublicProfile(targetUid);
        setRemoteProfile(prof);
        setSavedPubs([]);
      }
    } catch {
      // mantener estado seguro en modo sin conexión
    } finally {
      setLoading(false);
    }
  }, [targetUid, myUid, isOwn]);

  useEffect(() => {
    setEditing(false);
    if (!isOwn && (activeTab === 'saved' || activeTab === 'library')) {
      setActiveTab('public');
    }
    void loadAll();
  }, [targetUid, isOwn, loadAll]);

  const handleToggleFollow = async () => {
    if (isOwn || followBusy) return;
    setFollowBusy(true);
    const prev = followStats;
    setFollowStats({
      ...prev,
      isFollowing: !prev.isFollowing,
      followersCount: Math.max(
        0,
        prev.followersCount + (prev.isFollowing ? -1 : 1)
      ),
    });
    try {
      await toggleFollowUser(myUid, targetUid, prev.isFollowing);
    } catch {
      setFollowStats(prev);
    } finally {
      setFollowBusy(false);
    }
  };

  const openFollowModal = async (kind: 'followers' | 'following') => {
    setFollowModalKind(kind);
    setFollowModalLoading(true);
    try {
      const [list, mySet] = await Promise.all([
        listFollowProfiles(targetUid, kind),
        listMyFollowingIds(myUid),
      ]);
      setFollowModalList(list);
      setMyFollowingSet(mySet);
    } catch {
      setFollowModalList([]);
    } finally {
      setFollowModalLoading(false);
    }
  };

  const handleModalToggleFollow = async (uid: string) => {
    if (uid === myUid || modalFollowBusyUid) return;
    const wasFollowing = myFollowingSet.has(uid);
    setModalFollowBusyUid(uid);
    setMyFollowingSet((prev) => {
      const next = new Set(prev);
      if (wasFollowing) next.delete(uid);
      else next.add(uid);
      return next;
    });
    if (isOwn) {
      setFollowStats((prev) => ({
        ...prev,
        followingCount: Math.max(0, prev.followingCount + (wasFollowing ? -1 : 1)),
      }));
    }
    try {
      await toggleFollowUser(myUid, uid, wasFollowing);
    } catch {
      setMyFollowingSet((prev) => {
        const next = new Set(prev);
        if (wasFollowing) next.add(uid);
        else next.delete(uid);
        return next;
      });
      if (isOwn) {
        setFollowStats((prev) => ({
          ...prev,
          followingCount: Math.max(
            0,
            prev.followingCount + (wasFollowing ? 1 : -1)
          ),
        }));
      }
    } finally {
      setModalFollowBusyUid(null);
    }
  };

  const startEdit = (initialTab: 'info' | 'decor' | 'social' = 'info') => {
    setDraft(myProfile);
    setEditSubTab(initialTab);
    setEditing(true);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      name: draft.name.trim(),
      handle: draft.handle.trim().replace(/^@+/, ''),
      bio: draft.bio.trim(),
      avatar: draft.avatar,
      banner: draft.banner,
      bannerPreset: resolveBannerPreset(draft.bannerPreset),
      avatarFrame: resolveAvatarFrame(draft.avatarFrame),
      profileOrnament: resolveOrnament(draft.profileOrnament),
      accentColor: resolveAccent(draft.accentColor),
      profileTitle: draft.profileTitle?.trim() || undefined,
      socialLinks: sanitizeSocialLinks(draft.socialLinks),
    });
    setEditing(false);
  };

  const displayName = isOwn
    ? myProfile.name || 'Escritor en NANTO'
    : remoteProfile?.name || 'Escritor en NANTO';
  const displayHandle = isOwn
    ? myProfile.handle
      ? `@${myProfile.handle}`
      : 'Sin @usuario'
    : remoteProfile?.handle
      ? `@${remoteProfile.handle}`
      : 'Escritor';
  const displayBio = isOwn ? myProfile.bio : remoteProfile?.bio || '';
  const displayAvatar = isOwn ? myProfile.avatar : remoteProfile?.avatar;
  const displayBanner = isOwn ? myProfile.banner : remoteProfile?.banner;
  const displayBannerPreset = resolveBannerPreset(
    isOwn ? myProfile.bannerPreset : remoteProfile?.bannerPreset
  );
  const displayAvatarFrame = resolveAvatarFrame(
    isOwn ? myProfile.avatarFrame : remoteProfile?.avatarFrame
  );
  const displayOrnament = resolveOrnament(
    isOwn ? myProfile.profileOrnament : remoteProfile?.profileOrnament
  );
  const displayAccent = resolveAccent(
    isOwn ? myProfile.accentColor : remoteProfile?.accentColor
  );
  const displayTitle = isOwn
    ? myProfile.profileTitle || ''
    : remoteProfile?.profileTitle || '';
  const displaySocialLinks = isOwn
    ? myProfile.socialLinks
    : remoteProfile?.socialLinks;
  const linkedSocialEntries = SOCIAL_PLATFORMS.filter(
    (sp) => displaySocialLinks?.[sp.id]
  );
  const isArchived = isOwn
    ? cloud.profileMeta.accountStatus === 'archived_old_book'
    : remoteProfile?.accountStatus === 'archived_old_book';

  const storyPubs = authoredPubs.filter((p) => p.format !== 'cronologia');
  const timelinePubs = authoredPubs.filter((p) => p.format === 'cronologia');

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-6">
      {!isOwn && (
        <button
          type="button"
          onClick={() => onSelectProfileUid(null)}
          className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver a mi perfil
        </button>
      )}

      {/* Aviso especial «Libro viejo» */}
      {isArchived && (
        <div className="rounded-2xl border border-accent-gold/50 bg-accent-gold/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <BookOpen className="w-5 h-5 text-accent-gold shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h2 className="font-headline text-lg font-medium">
                Libro viejo — archivo temporal
              </h2>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {isOwn
                  ? 'Tu cuenta está en pausa temporal sin borrar ninguna obra. Reactívala con un toque cuando quieras.'
                  : 'Este escritor lleva más de 30 días sin actividad. Sus obras públicas siguen disponibles para lectura.'}
              </p>
            </div>
          </div>
          {isOwn && (
            <button
              type="button"
              disabled={cloud.authBusy || !cloud.isOnline}
              onClick={() => cloud.onToggleArchive('active')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium shrink-0 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reactivar cuenta
            </button>
          )}
        </div>
      )}

      {/* Cabecera estilo TikTok centrada con banner y decoraciones */}
      <section className="rounded-2xl overflow-hidden bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
        {!editing ? (
          <div className="flex flex-col items-center text-center">
            {/* Banner superior */}
            <div className="relative w-full">
              <ProfileBanner
                banner={displayBanner}
                preset={displayBannerPreset}
                accent={displayAccent}
                archived={isArchived}
                className="h-36 sm:h-48"
              />
              {isOwn && (
                <button
                  type="button"
                  onClick={() => startEdit('decor')}
                  className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/55 hover:bg-black/75 text-white backdrop-blur-sm text-xs font-medium transition-colors"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Personalizar</span>
                </button>
              )}
            </div>

            {/* Avatar superpuesto con marco decorativo */}
            <div className="-mt-14 sm:-mt-16 z-10">
              <DecoratedAvatar
                src={displayAvatar}
                name={displayName}
                frame={displayAvatarFrame}
                accent={displayAccent}
                archived={isArchived}
                size="lg"
              />
            </div>

            <div className="px-6 sm:px-8 pt-3 pb-7 flex flex-col items-center gap-3.5 w-full">
              <div className="flex flex-col items-center gap-1">
                <h1 className="font-headline text-3xl sm:text-4xl font-medium leading-tight">
                  {displayName}
                </h1>
                <span className="text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {displayHandle}
                  {displayTitle ? (
                    <>
                      <span aria-hidden="true" className="mx-1.5 opacity-45">
                        ·
                      </span>
                      <span
                        className={`font-body italic ${PROFILE_ACCENTS[displayAccent].textClass}`}
                      >
                        {displayTitle}
                      </span>
                    </>
                  ) : null}
                </span>
              </div>

              <ProfileDivider
                ornament={displayOrnament}
                accent={displayAccent}
              />

              {/* Contadores reales clicables estilo TikTok */}
              <div className="flex items-center justify-center gap-6 sm:gap-10 py-0.5">
                <button
                  type="button"
                  onClick={() => void openFollowModal('following')}
                  className="group flex flex-col items-center px-2 py-1 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                >
                  <span className="text-lg font-mono font-semibold tabular-nums group-hover:text-light-primary dark:group-hover:text-dark-primary">
                    {followStats.followingCount}
                  </span>
                  <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant underline-offset-2 group-hover:underline">
                    Siguiendo
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void openFollowModal('followers')}
                  className="group flex flex-col items-center px-2 py-1 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                >
                  <span className="text-lg font-mono font-semibold tabular-nums group-hover:text-light-primary dark:group-hover:text-dark-primary">
                    {followStats.followersCount}
                  </span>
                  <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant underline-offset-2 group-hover:underline">
                    Seguidores
                  </span>
                </button>
                <div className="flex flex-col items-center px-2 py-1">
                  <span className="text-lg font-mono font-semibold tabular-nums">
                    {authoredPubs.length}
                  </span>
                  <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Publicaciones
                  </span>
                </div>
              </div>

              {displayBio && (
                <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md whitespace-pre-wrap leading-relaxed">
                  {displayBio}
                </p>
              )}

              {/* Redes sociales vinculadas (texto editorial limpio, sin pastillas) */}
              {linkedSocialEntries.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 text-xs max-w-lg">
                  {linkedSocialEntries.map((sp) => {
                    const raw = displaySocialLinks?.[sp.id] || '';
                    const safeUrl = resolveSafeSocialUrl(sp.id, raw);
                    const display = formatSocialDisplay(sp.id, raw);
                    if (!safeUrl) {
                      return (
                        <span
                          key={sp.id}
                          className="inline-flex items-center gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        >
                          <span className="font-mono text-[10px] opacity-65">
                            {sp.shortTag}
                          </span>
                          <span>{display}</span>
                        </span>
                      );
                    }
                    return (
                      <a
                        key={sp.id}
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary underline-offset-4 hover:underline transition-colors"
                      >
                        <span className="font-mono text-[10px] opacity-65">
                          {sp.shortTag}
                        </span>
                        <span className="font-medium">{display}</span>
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </a>
                    );
                  })}
                </div>
              )}

              <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {isOwn ? (
                  <>
                    {totalWords.toLocaleString('es')} palabras · Racha de{' '}
                    {streakDays} {streakDays === 1 ? 'día' : 'días'} ·{' '}
                    {data.x.personajes.length} personajes
                  </>
                ) : (
                  <>
                    {(remoteProfile?.worksCount || 0).toLocaleString('es')} obras ·{' '}
                    {(remoteProfile?.totalWords || 0).toLocaleString('es')} palabras
                  </>
                )}
              </p>

              {/* Acciones */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {isOwn ? (
                  <>
                    <button
                      type="button"
                      onClick={() => startEdit('info')}
                      className="px-4 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                    >
                      Editar perfil
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit('decor')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                    >
                      <Palette className="w-3.5 h-3.5" />
                      Banner y adornos
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit('social')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Redes
                    </button>
                    {onOpenSocialZone && (
                      <button
                        type="button"
                        onClick={onOpenSocialZone}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        Zona social
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={cloud.authBusy}
                      onClick={cloud.onSignOut}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Salir
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={followBusy}
                      onClick={() => void handleToggleFollow()}
                      className={`inline-flex items-center gap-1.5 px-6 py-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 ${
                        followStats.isFollowing
                          ? 'border border-light-outline-variant dark:border-dark-outline-variant hover:border-red-400'
                          : 'bg-accent-gold text-light-on-primary-container hover:brightness-95'
                      }`}
                    >
                      {followStats.isFollowing ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          Siguiendo
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          Seguir
                        </>
                      )}
                    </button>
                    {onStartChat && (
                      <button
                        type="button"
                        onClick={() => onStartChat(targetUid)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Mensaje
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={saveEdit} className="flex flex-col">
            {/* Vista previa en vivo del banner y decoraciones */}
            <div className="flex flex-col items-center text-center border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 pb-4">
              <div className="relative w-full">
                <ProfileBanner
                  banner={draft.banner}
                  preset={draft.bannerPreset}
                  accent={draft.accentColor}
                  className="h-32 sm:h-40"
                />
                <span className="absolute top-2.5 left-3 text-[11px] font-medium text-white/90 bg-black/45 px-2.5 py-0.5 rounded-md backdrop-blur-sm">
                  Vista previa
                </span>
              </div>
              <div className="-mt-10 z-10">
                <DecoratedAvatar
                  src={draft.avatar}
                  name={draft.name || 'Escritor'}
                  frame={draft.avatarFrame}
                  accent={draft.accentColor}
                  size="md"
                />
              </div>
              <p className="font-headline text-2xl font-medium mt-1.5 leading-tight">
                {draft.name.trim() || 'Escritor en NANTO'}
              </p>
              <p className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {draft.handle.trim()
                  ? `@${draft.handle.trim().replace(/^@+/, '')}`
                  : 'Sin @usuario'}
                {draft.profileTitle?.trim() ? (
                  <>
                    <span aria-hidden="true" className="mx-1.5 opacity-45">
                      ·
                    </span>
                    <span
                      className={`font-body italic ${PROFILE_ACCENTS[resolveAccent(draft.accentColor)].textClass}`}
                    >
                      {draft.profileTitle.trim()}
                    </span>
                  </>
                ) : null}
              </p>
              <div className="mt-1.5">
                <ProfileDivider
                  ornament={draft.profileOrnament}
                  accent={draft.accentColor}
                />
              </div>
            </div>

            {/* Selector de sub-pestaña del editor */}
            <div className="p-5 sm:p-6 flex flex-col gap-5">
              <div
                role="tablist"
                aria-label="Secciones de edición de perfil"
                className="inline-flex self-center gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={editSubTab === 'info'}
                  onClick={() => setEditSubTab('info')}
                  className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors ${
                    editSubTab === 'info'
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  Datos del perfil
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={editSubTab === 'decor'}
                  onClick={() => setEditSubTab('decor')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-medium transition-colors ${
                    editSubTab === 'decor'
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" />
                  Banner y adornos
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={editSubTab === 'social'}
                  onClick={() => setEditSubTab('social')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-medium transition-colors ${
                    editSubTab === 'social'
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Redes sociales
                </button>
              </div>

              {editSubTab === 'info' ? (
                <div className="w-full max-w-lg mx-auto text-left flex flex-col gap-4">
                  <div className="flex items-center gap-4">
                    <DecoratedAvatar
                      src={draft.avatar}
                      name={draft.name || 'N'}
                      frame={draft.avatarFrame}
                      accent={draft.accentColor}
                      size="sm"
                    />
                    <div className="flex gap-2 items-center">
                      <button
                        type="button"
                        onClick={() =>
                          pickAndResizeImage(
                            { maxSize: 240, square: true, quality: 0.8 },
                            (src) => setDraft({ ...draft, avatar: src })
                          )
                        }
                        className="px-3.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                      >
                        {draft.avatar ? 'Cambiar foto' : 'Subir foto'}
                      </button>
                      {draft.avatar && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({ ...draft, avatar: undefined })
                          }
                          className="text-xs underline opacity-70 hover:opacity-100"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="flex flex-col gap-1">
                      <span>Nombre público</span>
                      <input
                        type="text"
                        maxLength={60}
                        value={draft.name}
                        onChange={(e) =>
                          setDraft({ ...draft, name: e.target.value })
                        }
                        className="rounded-lg bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span>Usuario (@)</span>
                      <input
                        type="text"
                        maxLength={32}
                        value={draft.handle}
                        onChange={(e) =>
                          setDraft({ ...draft, handle: e.target.value })
                        }
                        className="rounded-lg bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1 text-xs">
                    <span>Título o lema literario (opcional)</span>
                    <input
                      type="text"
                      maxLength={48}
                      placeholder="Ej. Escritora de fantasía oscura"
                      value={draft.profileTitle || ''}
                      onChange={(e) =>
                        setDraft({ ...draft, profileTitle: e.target.value })
                      }
                      className="rounded-lg bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs">
                    <span>Biografía</span>
                    <textarea
                      rows={3}
                      maxLength={220}
                      value={draft.bio}
                      onChange={(e) =>
                        setDraft({ ...draft, bio: e.target.value })
                      }
                      className="rounded-lg bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm"
                    />
                  </label>
                </div>
              ) : null}

              {editSubTab === 'decor' && (
                <div className="w-full max-w-2xl mx-auto text-left flex flex-col gap-5">
                  {/* Banner personalizado o predefinidos */}
                  <div className="flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-light-on-surface dark:text-dark-on-surface">
                        Banner de portada
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            pickAndResizeImage(
                              { maxSize: 1080, square: false, quality: 0.72 },
                              (src) => setDraft({ ...draft, banner: src })
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>
                            {draft.banner
                              ? 'Cambiar imagen'
                              : 'Subir imagen propia'}
                          </span>
                        </button>
                        {draft.banner && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({ ...draft, banner: undefined })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-red-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Quitar</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {BANNER_PRESETS.map((preset) => {
                        const selected =
                          !draft.banner &&
                          resolveBannerPreset(draft.bannerPreset) === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                banner: undefined,
                                bannerPreset: preset.id,
                              })
                            }
                            className={`group rounded-xl overflow-hidden border text-left transition-all ${
                              selected
                                ? 'border-accent-gold ring-2 ring-accent-gold/50'
                                : 'border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold/60'
                            }`}
                          >
                            <ProfileBanner
                              preset={preset.id}
                              accent={draft.accentColor}
                              className="h-12"
                            />
                            <span className="block px-2 py-1.5 text-[11px] font-medium truncate bg-light-surface dark:bg-dark-surface">
                              {preset.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Marcos de avatar */}
                  <div className="flex flex-col gap-2.5">
                    <span className="text-xs font-medium text-light-on-surface dark:text-dark-on-surface">
                      Marco del avatar
                    </span>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {AVATAR_FRAMES.map((frame) => {
                        const selected =
                          resolveAvatarFrame(draft.avatarFrame) === frame.id;
                        return (
                          <button
                            key={frame.id}
                            type="button"
                            onClick={() =>
                              setDraft({ ...draft, avatarFrame: frame.id })
                            }
                            className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border transition-all ${
                              selected
                                ? 'border-accent-gold bg-accent-gold/10 ring-1 ring-accent-gold/50'
                                : 'border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                            }`}
                          >
                            <DecoratedAvatar
                              src={draft.avatar}
                              name={draft.name || 'N'}
                              frame={frame.id}
                              accent={draft.accentColor}
                              size="sm"
                            />
                            <span className="text-[11px] font-medium truncate max-w-full">
                              {frame.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Adorno separador + color de acento */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-medium text-light-on-surface dark:text-dark-on-surface">
                        Adorno literario
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {PROFILE_ORNAMENTS.map((orn) => {
                          const selected =
                            resolveOrnament(draft.profileOrnament) === orn.id;
                          return (
                            <button
                              key={orn.id}
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  profileOrnament: orn.id,
                                })
                              }
                              className={`flex flex-col items-center justify-center gap-0.5 py-2 px-2 rounded-lg border text-xs transition-all ${
                                selected
                                  ? 'border-accent-gold bg-accent-gold/12 font-medium'
                                  : 'border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                              }`}
                            >
                              <span
                                className={`text-sm leading-none ${PROFILE_ACCENTS[resolveAccent(draft.accentColor)].textClass}`}
                              >
                                {orn.preview}
                              </span>
                              <span className="text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {orn.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-medium text-light-on-surface dark:text-dark-on-surface">
                        Tono de los adornos
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {(
                          Object.keys(PROFILE_ACCENTS) as ProfileAccent[]
                        ).map((key) => {
                          const item = PROFILE_ACCENTS[key];
                          const selected =
                            resolveAccent(draft.accentColor) === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() =>
                                setDraft({ ...draft, accentColor: key })
                              }
                              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs transition-all ${
                                selected
                                  ? 'border-light-on-surface dark:border-dark-on-surface bg-light-surface-container dark:bg-dark-surface-container font-medium'
                                  : 'border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                              }`}
                            >
                              <span
                                className={`w-3.5 h-3.5 rounded-full shrink-0 ${item.swatchClass}`}
                              />
                              <span>{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {editSubTab === 'social' && (
                <div className="w-full max-w-xl mx-auto text-left flex flex-col gap-3.5">
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                    Vincula tus perfiles públicos escribiendo tu{' '}
                    <span className="font-mono">@usuario</span> o pegando el
                    enlace completo (<span className="font-mono">https://</span>
                    ). Aparecerán como enlaces clicables en tu perfil y en la
                    Zona social.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {SOCIAL_PLATFORMS.map((sp) => (
                      <label key={sp.id} className="flex flex-col gap-1">
                        <span className="font-medium flex items-center gap-1.5">
                          <span className="font-mono text-[10px] opacity-65">
                            {sp.shortTag}
                          </span>
                          <span>{sp.label}</span>
                        </span>
                        <input
                          type="text"
                          maxLength={180}
                          placeholder={sp.placeholder}
                          value={draft.socialLinks?.[sp.id] || ''}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              socialLinks: {
                                ...(draft.socialLinks || {}),
                                [sp.id]: e.target.value,
                              },
                            })
                          }
                          className="rounded-lg bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus:border-accent-gold"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex justify-end gap-2 max-w-2xl mx-auto w-full">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:brightness-95"
                >
                  Guardar cambios
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* Pestañas estilo TikTok */}
      <div className="flex flex-col gap-4">
        <div
          role="tablist"
          className="flex items-center justify-center border-b border-light-outline-variant dark:border-dark-outline-variant gap-1 sm:gap-4 overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'public'}
            onClick={() => setActiveTab('public')}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'public'
                ? 'border-accent-gold text-light-on-surface dark:text-dark-on-surface'
                : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Obras públicas ({storyPubs.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'timelines'}
            onClick={() => setActiveTab('timelines')}
            className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'timelines'
                ? 'border-accent-gold text-light-on-surface dark:text-dark-on-surface'
                : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Cronologías ({timelinePubs.length})
          </button>

          {isOwn && (
            <>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'saved'}
                onClick={() => setActiveTab('saved')}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === 'saved'
                    ? 'border-accent-gold text-light-on-surface dark:text-dark-on-surface'
                    : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                Guardados ({savedPubs.length})
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'library'}
                onClick={() => setActiveTab('library')}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === 'library'
                    ? 'border-accent-gold text-light-on-surface dark:text-dark-on-surface'
                    : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                Mi biblioteca ({data.p.length})
              </button>
            </>
          )}
        </div>

        {/* Cuadrícula de obras públicas */}
        {activeTab === 'public' && (
          loading ? (
            <p className="text-xs text-center opacity-65 py-8">Cargando obras…</p>
          ) : storyPubs.length === 0 ? (
            <p className="text-xs text-center text-light-on-surface-variant dark:text-dark-on-surface-variant py-10">
              {isOwn
                ? 'Aún no has publicado capítulos en la comunidad. Usa el botón «Publicar» en Comunidad.'
                : 'Este escritor aún no tiene obras publicadas.'}
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {storyPubs.map((pub) => (
                <button
                  key={pub.id}
                  type="button"
                  onClick={() => onOpenCommunityPublication(pub.id)}
                  className="group relative aspect-[3/4] rounded-xl overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-left flex flex-col justify-end p-3.5 hover:border-accent-gold transition-colors"
                >
                  {pub.cover && (
                    <img
                      src={pub.cover}
                      alt={pub.title}
                      className="absolute inset-0 w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform"
                    />
                  )}
                  <div
                    className={`absolute inset-0 ${
                      pub.cover
                        ? 'bg-gradient-to-t from-black/85 via-black/30 to-transparent'
                        : 'bg-gradient-to-t from-accent-gold/15 to-transparent'
                    }`}
                  />
                  <div
                    className={`relative z-10 flex flex-col gap-0.5 ${
                      pub.cover ? 'text-white' : ''
                    }`}
                  >
                    <span className="text-[10px] font-mono uppercase tracking-wider opacity-80">
                      {pub.format === 'manhwa_imagen'
                        ? 'Manhwa visual'
                        : pub.format === 'manhwa_texto'
                          ? 'Manhwa texto'
                          : 'Novela'}
                    </span>
                    <span className="font-headline text-base font-semibold leading-tight line-clamp-2">
                      {pub.title}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums opacity-75">
                      {pub.wordCount.toLocaleString('es')} palabras
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )
        )}

        {/* Cronologías compartidas */}
        {activeTab === 'timelines' && (
          timelinePubs.length === 0 ? (
            <p className="text-xs text-center text-light-on-surface-variant dark:text-dark-on-surface-variant py-10">
              No hay cronologías compartidas todavía.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {timelinePubs.map((pub) => (
                <button
                  key={pub.id}
                  type="button"
                  onClick={() => onOpenCommunityPublication(pub.id)}
                  className="text-left rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 hover:border-accent-gold transition-colors flex flex-col gap-1"
                >
                  <span className="text-[11px] font-mono text-light-primary dark:text-accent-gold">
                    {pub.timelineEvents?.length || 0} eventos
                  </span>
                  <h3 className="font-headline text-lg font-semibold">
                    {pub.title}
                  </h3>
                  {pub.synopsis && (
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                      {pub.synopsis}
                    </p>
                  )}
                </button>
              ))}
            </div>
          )
        )}

        {/* Guardados (solo propio) */}
        {activeTab === 'saved' && isOwn && (
          savedPubs.length === 0 ? (
            <p className="text-xs text-center text-light-on-surface-variant dark:text-dark-on-surface-variant py-10">
              Todavía no has guardado publicaciones. Toca el marcador en el feed
              de Comunidad.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {savedPubs.map((s) => (
                <button
                  key={s.pubId}
                  type="button"
                  onClick={() => onOpenCommunityPublication(s.pubId)}
                  className="text-left rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-3.5 hover:border-accent-gold transition-colors flex flex-col gap-1"
                >
                  <span className="text-[10px] font-mono text-light-primary dark:text-accent-gold uppercase">
                    {s.format.replace('_', ' ')}
                  </span>
                  <span className="font-headline text-base font-semibold line-clamp-2">
                    {s.title}
                  </span>
                  {s.authorName && (
                    <span className="text-[11px] opacity-70 truncate">
                      por {s.authorName}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )
        )}

        {/* Biblioteca privada (solo propio) */}
        {activeTab === 'library' && isOwn && (
          data.p.length === 0 ? (
            <p className="text-xs text-center text-light-on-surface-variant dark:text-dark-on-surface-variant py-10">
              No tienes obras en tu biblioteca todavía.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.p.map((proj, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onOpenLocalProject(idx)}
                  className="text-left rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 hover:border-accent-gold transition-colors flex items-center gap-3"
                >
                  {proj.cover ? (
                    <img
                      src={proj.cover}
                      alt={proj.t}
                      className="w-12 h-16 rounded object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-16 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high flex items-center justify-center font-headline text-lg shrink-0">
                      {(proj.t || 'O')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="block font-headline text-lg font-medium truncate">
                      {proj.t || 'Sin título'}
                    </span>
                    <span className="block text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {proj.k || 'Novela'} ·{' '}
                      {proj.visibility === 'public' ? 'Pública' : 'Privada'} ·{' '}
                      {projectWordCount(proj).toLocaleString('es')} pal.
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )
        )}
      </div>

      {/* Descubrir otros escritores */}
      {discoverProfiles.length > 0 && (
        <section className="pt-4 border-t border-light-outline-variant/70 dark:border-dark-outline-variant/70 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <Users className="w-3.5 h-3.5" />
              <span>Otros escritores en NANTO</span>
            </div>
            {onOpenSocialZone && (
              <button
                type="button"
                onClick={onOpenSocialZone}
                className="text-xs font-medium text-light-primary dark:text-dark-primary hover:underline underline-offset-4"
              >
                Ver todos en Zona social →
              </button>
            )}
          </div>
          <div className="flex items-center gap-3 overflow-x-auto pb-2">
            {discoverProfiles.map((prof) => (
              <button
                key={prof.uid}
                type="button"
                onClick={() => onSelectProfileUid(prof.uid)}
                className="shrink-0 w-40 rounded-xl overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-accent-gold flex flex-col items-center text-center transition-colors"
              >
                <ProfileBanner
                  banner={prof.banner}
                  preset={prof.bannerPreset}
                  accent={prof.accentColor}
                  archived={prof.accountStatus === 'archived_old_book'}
                  className="h-11"
                />
                <div className="-mt-6 z-10">
                  <DecoratedAvatar
                    src={prof.avatar}
                    name={prof.name || 'E'}
                    frame={prof.avatarFrame}
                    accent={prof.accentColor}
                    archived={prof.accountStatus === 'archived_old_book'}
                    size="sm"
                  />
                </div>
                <div className="px-3 pt-1 pb-3 w-full flex flex-col items-center gap-0.5">
                  <span className="text-xs font-semibold truncate w-full">
                    {prof.name}
                  </span>
                  <span className="text-[10px] opacity-65 truncate w-full">
                    {prof.handle ? `@${prof.handle}` : 'Escritor'}
                    {prof.accountStatus === 'archived_old_book'
                      ? ' · Libro viejo'
                      : ''}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Modal de Seguidores / Siguiendo */}
      {followModalKind && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            followModalKind === 'followers'
              ? `Seguidores de ${displayName}`
              : `Cuentas que sigue ${displayName}`
          }
          onClick={() => setFollowModalKind(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[80vh] rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col overflow-hidden shadow-xl"
          >
            <header className="px-4 py-3 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Cambiar entre seguidores y siguiendo"
                className="inline-flex gap-1 p-0.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container text-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={followModalKind === 'followers'}
                  onClick={() => void openFollowModal('followers')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    followModalKind === 'followers'
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Seguidores ({followStats.followersCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={followModalKind === 'following'}
                  onClick={() => void openFollowModal('following')}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    followModalKind === 'following'
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Siguiendo ({followStats.followingCount})
                </button>
              </div>
              <button
                type="button"
                onClick={() => setFollowModalKind(null)}
                aria-label="Cerrar ventana"
                className="p-1.5 rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
              {followModalLoading ? (
                <p className="py-12 text-center text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Cargando lista...
                </p>
              ) : followModalList.length === 0 ? (
                <div className="py-12 px-6 text-center flex flex-col items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <p>
                    {followModalKind === 'followers'
                      ? isOwn
                        ? 'Todavía no tienes seguidores.'
                        : `${displayName} todavía no tiene seguidores.`
                      : isOwn
                        ? 'Aún no sigues a ningún escritor.'
                        : `${displayName} aún no sigue a nadie.`}
                  </p>
                  {onOpenSocialZone && (
                    <button
                      type="button"
                      onClick={() => {
                        setFollowModalKind(null);
                        onOpenSocialZone();
                      }}
                      className="text-light-primary dark:text-dark-primary font-medium underline underline-offset-4"
                    >
                      Explorar Zona social
                    </button>
                  )}
                </div>
              ) : (
                followModalList.map((person) => {
                  const isMe = person.uid === myUid;
                  const iFollow = myFollowingSet.has(person.uid);
                  return (
                    <div
                      key={person.uid}
                      className="px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setFollowModalKind(null);
                          onSelectProfileUid(isMe ? null : person.uid);
                        }}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                      >
                        <DecoratedAvatar
                          src={person.avatar}
                          name={person.name}
                          frame={person.avatarFrame}
                          accent={person.accentColor}
                          archived={person.accountStatus === 'archived_old_book'}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <span className="block text-sm font-medium truncate group-hover:text-light-primary dark:group-hover:text-dark-primary">
                            {person.name}
                          </span>
                          <span className="block text-[11px] font-mono opacity-65 truncate">
                            {person.handle ? `@${person.handle}` : 'Escritor'}
                            {isMe ? ' · Tú' : ''}
                          </span>
                        </div>
                      </button>

                      {!isMe && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onStartChat && (
                            <button
                              type="button"
                              onClick={() => {
                                setFollowModalKind(null);
                                onStartChat(person.uid);
                              }}
                              title={`Mensaje a ${person.name}`}
                              className="p-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={modalFollowBusyUid === person.uid}
                            onClick={() =>
                              void handleModalToggleFollow(person.uid)
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 ${
                              iFollow
                                ? 'border border-light-outline-variant dark:border-dark-outline-variant hover:border-red-400'
                                : 'bg-accent-gold text-light-on-primary-container hover:brightness-95'
                            }`}
                          >
                            {iFollow ? 'Siguiendo' : 'Seguir'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
