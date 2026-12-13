import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Compass,
  MessageCircle,
  Trophy,
} from 'lucide-react';
import { CharacterItem, PlanTuple, Project, SectionId } from '../../types/nanto';
import { AuthorIdentity } from '../../lib/communitySync';
import { StudioLaunchTarget } from './IllustrationStudio';
import { CommunityFeedView } from './CommunityFeedView';
import { DailyChallengeView } from './DailyChallengeView';
import { SocialDirectoryView } from './SocialDirectoryView';
import { DirectMessagesView } from './DirectMessagesView';

export type CommunityTabId = 'feed' | 'social' | 'mensajes';

interface CommunityIllustrationSectionProps {
  currentUser: AuthorIdentity & { avatarFrame?: string; accentColor?: string };
  projects: Project[];
  characters: CharacterItem[];
  timelineEvents: PlanTuple[];
  launchTarget?: StudioLaunchTarget | null;
  onClearLaunchTarget?: () => void;
  initialOpenPubId?: string | null;
  onClearInitialOpenPub?: () => void;
  initialSubTab?: CommunityTabId | null;
  onClearInitialSubTab?: () => void;
  initialChatUid?: string | null;
  onClearInitialChatUid?: () => void;
  onInsertToChapter: (
    projectIdx: number,
    chapterIdx: number,
    imageDataUrl: string,
    artId: string
  ) => void;
  onSetCharacterAvatar: (charIdx: number, avatarDataUrl: string) => void;
  onSetProjectCover: (projectIdx: number, coverDataUrl: string) => void;
  onOpenAuthorProfile: (uid: string) => void;
  onNavigate: (section: SectionId) => void;
}

export const CommunityIllustrationSection: React.FC<
  CommunityIllustrationSectionProps
> = ({
  currentUser,
  projects,
  timelineEvents,
  initialOpenPubId,
  onClearInitialOpenPub,
  initialSubTab,
  onClearInitialSubTab,
  initialChatUid,
  onClearInitialChatUid,
  onOpenAuthorProfile,
}) => {
  const [subTab, setSubTab] = useState<CommunityTabId>(
    initialChatUid ? 'mensajes' : initialSubTab || 'feed'
  );
  const [localChatTargetUid, setLocalChatTargetUid] = useState<string | null>(
    initialChatUid || null
  );
  const [challengeOpen, setChallengeOpen] = useState(true);

  useEffect(() => {
    if (initialOpenPubId) setSubTab('feed');
  }, [initialOpenPubId]);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
      onClearInitialSubTab?.();
    }
  }, [initialSubTab, onClearInitialSubTab]);

  useEffect(() => {
    if (initialChatUid) {
      setLocalChatTargetUid(initialChatUid);
      setSubTab('mensajes');
      onClearInitialChatUid?.();
    }
  }, [initialChatUid, onClearInitialChatUid]);

  return (
    <div className="max-w-2xl w-full mx-auto flex flex-col gap-5 py-1">
      {/* Cabecera estilo Instagram: título a la izquierda, Social y Mensajes a la derecha */}
      <header className="sticky top-0 z-10 -mx-2 px-2 py-2.5 flex items-center justify-between gap-3 bg-light-background/90 dark:bg-dark-background/90 backdrop-blur-md border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50">
        <div className="flex items-center gap-2.5 min-w-0">
          {subTab !== 'feed' && (
            <button
              type="button"
              onClick={() => setSubTab('feed')}
              aria-label="Volver al feed"
              className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="font-headline text-xl sm:text-2xl font-semibold tracking-tight truncate">
              {subTab === 'feed'
                ? 'Comunidad'
                : subTab === 'social'
                  ? 'Zona social'
                  : 'Mensajes'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSubTab(subTab === 'social' ? 'feed' : 'social')}
            aria-label="Zona social"
            title="Zona social"
            aria-pressed={subTab === 'social'}
            className={`w-10 h-10 rounded-full inline-flex items-center justify-center transition-colors ${
              subTab === 'social'
                ? 'bg-accent-gold text-light-on-primary-container shadow-xs'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold'
            }`}
          >
            <Compass className="w-5 h-5" strokeWidth={1.9} />
          </button>

          <button
            type="button"
            onClick={() =>
              setSubTab(subTab === 'mensajes' ? 'feed' : 'mensajes')
            }
            aria-label="Mensajes"
            title="Mensajes"
            aria-pressed={subTab === 'mensajes'}
            className={`w-10 h-10 rounded-full inline-flex items-center justify-center transition-colors ${
              subTab === 'mensajes'
                ? 'bg-accent-gold text-light-on-primary-container shadow-xs'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold'
            }`}
          >
            <MessageCircle className="w-5 h-5" strokeWidth={1.9} />
          </button>
        </div>
      </header>

      {/* Feed principal estilo Instagram con el Reto diario integrado al inicio */}
      {subTab === 'feed' && (
        <div className="flex flex-col gap-5">
          <section className="rounded-3xl border border-accent-gold/35 bg-light-surface-container-low dark:bg-dark-surface-container-low overflow-hidden shadow-xs">
            <button
              type="button"
              onClick={() => setChallengeOpen((prev) => !prev)}
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-light-surface-container-high/40 dark:hover:bg-dark-surface-container-high/40 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-accent-gold/15 text-accent-gold inline-flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold truncate">
                    Reto diario
                  </h2>
                  <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    Participa o vota por la historia de hoy
                  </p>
                </div>
              </div>
              {challengeOpen ? (
                <ChevronUp className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
              )}
            </button>

            {challengeOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
                <DailyChallengeView
                  currentUser={currentUser}
                  onOpenAuthorProfile={onOpenAuthorProfile}
                />
              </div>
            )}
          </section>

          <CommunityFeedView
            currentUser={currentUser}
            projects={projects}
            timelineEvents={timelineEvents}
            onOpenAuthorProfile={onOpenAuthorProfile}
            initialOpenPubId={initialOpenPubId}
            onClearInitialOpenPub={onClearInitialOpenPub}
          />
        </div>
      )}

      {/* Zona social */}
      {subTab === 'social' && (
        <SocialDirectoryView
          myUid={currentUser.uid}
          onOpenProfile={onOpenAuthorProfile}
          onStartChat={(prof) => {
            setLocalChatTargetUid(prof.uid);
            setSubTab('mensajes');
          }}
        />
      )}

      {/* Mensajes directos */}
      {subTab === 'mensajes' && (
        <DirectMessagesView
          currentUser={currentUser}
          initialTargetUid={localChatTargetUid}
          onClearInitialTarget={() => setLocalChatTargetUid(null)}
          onOpenProfile={onOpenAuthorProfile}
        />
      )}
    </div>
  );
};
