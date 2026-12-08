import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Brush,
  Compass,
  MessageCircle,
  Trophy,
  Users,
} from 'lucide-react';
import { CharacterItem, PlanTuple, Project, SectionId } from '../../types/nanto';
import { AuthorIdentity } from '../../lib/communitySync';
import {
  IllustrationStudio,
  StudioLaunchTarget,
} from './IllustrationStudio';
import { CommunityFeedView } from './CommunityFeedView';
import { DailyChallengeView } from './DailyChallengeView';
import { CommunityRoomsView } from './CommunityRoomsView';
import { SocialDirectoryView } from './SocialDirectoryView';
import { DirectMessagesView } from './DirectMessagesView';

export type CommunityTabId =
  | 'feed'
  | 'social'
  | 'mensajes'
  | 'reto'
  | 'salas'
  | 'studio';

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
  characters,
  timelineEvents,
  launchTarget,
  onClearLaunchTarget,
  initialOpenPubId,
  onClearInitialOpenPub,
  initialSubTab,
  onClearInitialSubTab,
  initialChatUid,
  onClearInitialChatUid,
  onInsertToChapter,
  onSetCharacterAvatar,
  onSetProjectCover,
  onOpenAuthorProfile,
  onNavigate,
}) => {
  const [subTab, setSubTab] = useState<CommunityTabId>(
    launchTarget
      ? 'studio'
      : initialChatUid
        ? 'mensajes'
        : initialSubTab || 'feed'
  );
  const [localChatTargetUid, setLocalChatTargetUid] = useState<string | null>(
    initialChatUid || null
  );

  useEffect(() => {
    if (launchTarget) setSubTab('studio');
  }, [launchTarget]);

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

  const tabs: Array<{
    id: CommunityTabId;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'feed', label: 'Feed', icon: <BookOpen className="w-3.5 h-3.5" /> },
    {
      id: 'social',
      label: 'Zona social',
      icon: <Compass className="w-3.5 h-3.5" />,
    },
    {
      id: 'mensajes',
      label: 'Mensajes',
      icon: <MessageCircle className="w-3.5 h-3.5" />,
    },
    {
      id: 'reto',
      label: 'Reto diario',
      icon: <Trophy className="w-3.5 h-3.5" />,
    },
    {
      id: 'salas',
      label: 'Salas (100)',
      icon: <Users className="w-3.5 h-3.5" />,
    },
    {
      id: 'studio',
      label: 'Ilustración',
      icon: <Brush className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="max-w-6xl w-full mx-auto flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-3xl sm:text-4xl font-medium">
            Comunidad e Ilustración
          </h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Explora escritores, conversa por mensaje directo, publica obras,
            participa en el reto diario, únete a salas o dibuja en el estudio.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Vistas de Comunidad e Ilustración"
          className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={subTab === t.id}
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                subTab === t.id
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'feed' && (
        <CommunityFeedView
          currentUser={currentUser}
          projects={projects}
          timelineEvents={timelineEvents}
          onOpenAuthorProfile={onOpenAuthorProfile}
          initialOpenPubId={initialOpenPubId}
          onClearInitialOpenPub={onClearInitialOpenPub}
        />
      )}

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

      {subTab === 'mensajes' && (
        <DirectMessagesView
          currentUser={currentUser}
          initialTargetUid={localChatTargetUid}
          onClearInitialTarget={() => setLocalChatTargetUid(null)}
          onOpenProfile={onOpenAuthorProfile}
        />
      )}

      {subTab === 'reto' && (
        <DailyChallengeView
          currentUser={currentUser}
          onOpenAuthorProfile={onOpenAuthorProfile}
        />
      )}

      {subTab === 'salas' && (
        <CommunityRoomsView
          currentUser={currentUser}
          projects={projects}
          onOpenAuthorProfile={onOpenAuthorProfile}
        />
      )}

      {subTab === 'studio' && (
        <IllustrationStudio
          projects={projects}
          characters={characters}
          launchTarget={launchTarget}
          onClearLaunchTarget={onClearLaunchTarget}
          onInsertToChapter={onInsertToChapter}
          onSetCharacterAvatar={onSetCharacterAvatar}
          onSetProjectCover={onSetProjectCover}
          onReturnToEditor={() => onNavigate('editor')}
        />
      )}
    </div>
  );
};
