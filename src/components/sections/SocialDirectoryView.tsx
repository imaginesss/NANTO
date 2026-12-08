import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  MessageCircle,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  PublicProfileDoc,
  listMyFollowingIds,
  listPublicProfiles,
  toggleFollowUser,
} from '../../lib/communitySync';
import {
  SOCIAL_PLATFORMS,
  resolveSafeSocialUrl,
} from '../../lib/socialLinks';
import {
  DecoratedAvatar,
  PROFILE_ACCENTS,
  ProfileBanner,
  resolveAccent,
} from './ProfileDecorations';

interface SocialDirectoryViewProps {
  myUid: string;
  onOpenProfile: (uid: string) => void;
  onStartChat: (profile: PublicProfileDoc) => void;
}

type DirectoryFilter = 'all' | 'following' | 'with_socials';

export const SocialDirectoryView: React.FC<SocialDirectoryViewProps> = ({
  myUid,
  onOpenProfile,
  onStartChat,
}) => {
  const [profiles, setProfiles] = useState<PublicProfileDoc[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [queryText, setQueryText] = useState('');
  const [filter, setFilter] = useState<DirectoryFilter>('all');
  const [loading, setLoading] = useState(true);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const [all, myFollowing] = await Promise.all([
        listPublicProfiles(80),
        listMyFollowingIds(myUid),
      ]);
      setProfiles(all);
      setFollowingIds(myFollowing);
    } catch {
      // mantener estado seguro en modo sin conexión
    } finally {
      setLoading(false);
    }
  }, [myUid]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const handleToggleFollow = async (targetUid: string) => {
    if (targetUid === myUid || busyUid) return;
    const wasFollowing = followingIds.has(targetUid);
    setBusyUid(targetUid);
    setFollowingIds((prev) => {
      const next = new Set(prev);
      if (wasFollowing) next.delete(targetUid);
      else next.add(targetUid);
      return next;
    });
    try {
      await toggleFollowUser(myUid, targetUid, wasFollowing);
    } catch {
      setFollowingIds((prev) => {
        const next = new Set(prev);
        if (wasFollowing) next.add(targetUid);
        else next.delete(targetUid);
        return next;
      });
    } finally {
      setBusyUid(null);
    }
  };

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return profiles.filter((p) => {
      if (filter === 'following' && !followingIds.has(p.uid)) return false;
      if (filter === 'with_socials') {
        const hasLinks =
          p.socialLinks && Object.values(p.socialLinks).some(Boolean);
        if (!hasLinks) return false;
      }
      if (!q) return true;
      const haystack = `${p.name} ${p.handle} ${p.profileTitle || ''} ${p.bio}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [profiles, followingIds, filter, queryText]);

  return (
    <div className="flex flex-col gap-5">
      {/* Barra de búsqueda y filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <label className="relative flex-1 max-w-md">
          <span className="sr-only">Buscar escritores</span>
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Buscar por nombre, @usuario, lema o bio..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-sm focus:outline-none focus:border-accent-gold"
          />
        </label>

        <div
          role="tablist"
          aria-label="Filtrar escritores"
          className="inline-flex self-start sm:self-auto gap-0.5 p-0.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs"
        >
          {(
            [
              ['all', `Todos (${profiles.length})`],
              ['following', `Siguiendo (${followingIds.size})`],
              ['with_socials', 'Con redes'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
                filter === id
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Cargando escritores de la comunidad...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-10 text-center flex flex-col items-center gap-2">
          <Users className="w-6 h-6 text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-60" />
          <p className="text-sm font-medium">
            No se encontraron perfiles con ese filtro.
          </p>
          {filter !== 'all' || queryText.trim() ? (
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setQueryText('');
              }}
              className="text-xs underline text-light-primary dark:text-dark-primary mt-1"
            >
              Ver todos los escritores
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((prof) => {
            const isMe = prof.uid === myUid;
            const isFollowing = followingIds.has(prof.uid);
            const isArchived = prof.accountStatus === 'archived_old_book';
            const accent = resolveAccent(prof.accentColor);
            const linkedSocials = SOCIAL_PLATFORMS.filter(
              (sp) => prof.socialLinks?.[sp.id]
            );

            return (
              <article
                key={prof.uid}
                className="rounded-2xl overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col justify-between transition-colors hover:border-accent-gold/70"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(prof.uid)}
                    className="block w-full text-left group focus-visible:outline-2 focus-visible:outline-accent-gold"
                  >
                    <ProfileBanner
                      banner={prof.banner}
                      preset={prof.bannerPreset}
                      accent={prof.accentColor}
                      archived={isArchived}
                      className="h-24"
                    />
                    <div className="px-4 -mt-9 relative z-10 flex items-end justify-between gap-2">
                      <DecoratedAvatar
                        src={prof.avatar}
                        name={prof.name}
                        frame={prof.avatarFrame}
                        accent={prof.accentColor}
                        archived={isArchived}
                        size="md"
                      />
                      {isMe && (
                        <span className="text-[11px] font-mono text-light-primary dark:text-dark-primary pb-1">
                          Tu perfil
                        </span>
                      )}
                      {isArchived && !isMe && (
                        <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant pb-1">
                          Libro viejo
                        </span>
                      )}
                    </div>

                    <div className="px-4 pt-2 flex flex-col gap-1">
                      <h3 className="font-headline text-xl font-medium leading-tight truncate group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                        {prof.name}
                      </h3>
                      <p className="text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {prof.handle ? `@${prof.handle}` : 'Escritor'}
                        {prof.profileTitle ? (
                          <>
                            <span aria-hidden="true" className="mx-1 opacity-45">
                              ·
                            </span>
                            <span
                              className={`font-body italic ${PROFILE_ACCENTS[accent].textClass}`}
                            >
                              {prof.profileTitle}
                            </span>
                          </>
                        ) : null}
                      </p>
                      {prof.bio ? (
                        <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2 leading-relaxed mt-1">
                          {prof.bio}
                        </p>
                      ) : (
                        <p className="text-xs text-light-on-surface-variant/60 dark:text-dark-on-surface-variant/60 italic mt-1">
                          Sin biografía aún.
                        </p>
                      )}
                    </div>
                  </button>

                  {/* Redes enlazadas (texto limpio, sin pastillas) */}
                  {linkedSocials.length > 0 && (
                    <div className="px-4 pt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {linkedSocials.slice(0, 4).map((sp) => {
                        const raw = prof.socialLinks?.[sp.id] || '';
                        const safeUrl = resolveSafeSocialUrl(sp.id, raw);
                        if (!safeUrl) {
                          return (
                            <span key={sp.id} className="font-mono opacity-80">
                              {sp.shortTag}: {raw}
                            </span>
                          );
                        }
                        return (
                          <a
                            key={sp.id}
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 hover:text-light-primary dark:hover:text-dark-primary underline-offset-2 hover:underline"
                          >
                            <span>{sp.label.split(' ')[0]}</span>
                            <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Pie con métricas y acciones */}
                <div className="px-4 py-3 mt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {prof.worksCount} obras ·{' '}
                    {prof.totalWords.toLocaleString('es')} pal.
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isMe ? (
                      <button
                        type="button"
                        onClick={() => onOpenProfile(prof.uid)}
                        className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                      >
                        Abrir
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onStartChat(prof)}
                          title={`Enviar mensaje a ${prof.name}`}
                          className="inline-flex items-center justify-center p-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === prof.uid}
                          onClick={() => void handleToggleFollow(prof.uid)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 ${
                            isFollowing
                              ? 'border border-light-outline-variant dark:border-dark-outline-variant hover:border-red-400'
                              : 'bg-accent-gold text-light-on-primary-container hover:brightness-95'
                          }`}
                        >
                          {isFollowing ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Siguiendo</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>Seguir</span>
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
