/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CloudUpload,
  DownloadCloud,
  RotateCcw,
  Settings,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useNantoStore } from './hooks/useNantoStore';
import { useCloudAuth } from './hooks/useCloudAuth';
import { EditorTab, SECTION_LABELS, SectionId } from './types/nanto';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { NewProjectModal } from './components/NewProjectModal';
import { QuickGuideModal } from './components/QuickGuideModal';
import { AuthGate } from './components/AuthGate';
import { OfflineIndicator, useOnlineStatus } from './components/PWAControls';
import { HomeSection } from './components/sections/HomeSection';
import { LibrarySection } from './components/sections/LibrarySection';
import { EditorSection } from './components/sections/EditorSection';
import { CharactersSection } from './components/sections/CharactersSection';
import { WorldsSemanticMapSection } from './components/sections/WorldsSemanticMapSection';
import { PlanningTimelineSection } from './components/sections/PlanningTimelineSection';
import { AISectionView } from './components/sections/AISectionView';
import {
  CommunityIllustrationSection,
  CommunityTabId,
} from './components/sections/CommunityIllustrationSection';
import {
  IllustrationStudio,
  StudioLaunchTarget,
} from './components/sections/IllustrationStudio';
import { TikTokProfileSection } from './components/sections/TikTokProfileSection';
import { blocksToPlainText } from './lib/nantoUtils';
import {
  savePublicProfile,
  syncPublicProjectChapters,
} from './lib/communitySync';
import {
  CloudUIProps,
  SettingsSection,
} from './components/sections/SecondarySections';

export type PaletteId = 'nans' | 'nanto';
export type ThemeModePreference = 'system' | 'light' | 'dark';

const PALETTE_STORAGE_KEY = 'nanto_palette_theme';
const MODE_PREF_STORAGE_KEY = 'nanto_theme_mode_pref';
const GUIDE_BANNER_DISMISSED_KEY = 'nanto_guide_banner_dismissed';
const SESSION_CACHE_KEY = 'nanto_has_session_v1';

export default function App() {
  const {
    data,
    theme,
    setTheme,
    toggleTheme,
    saveStatus,
    totalWords,
    todayWords,
    streakDays,
    currentProject,
    currentChapter,
    updateData,
    createProject,
    deleteProject,
    openProject,
    cycleGoal,
    setGoal,
    updateProfile,
    replaceAllData,
    resetAllData,
  } = useNantoStore();

  const [palette, setPalette] = useState<PaletteId>(() => {
    try {
      const saved = localStorage.getItem(PALETTE_STORAGE_KEY);
      return saved === 'nanto' ? 'nanto' : 'nans';
    } catch {
      return 'nans';
    }
  });

  const [themeModePref, setThemeModePref] = useState<ThemeModePreference>(() => {
    try {
      const saved = localStorage.getItem(MODE_PREF_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved;
      }
      return theme;
    } catch {
      return theme;
    }
  });

  const [guideOpen, setGuideOpen] = useState(false);
  const [guideBannerDismissed, setGuideBannerDismissed] = useState<boolean>(
    () => {
      try {
        return localStorage.getItem(GUIDE_BANNER_DISMISSED_KEY) === '1';
      } catch {
        return false;
      }
    }
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-palette', palette);
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, palette);
    } catch {
      // ignora errores de almacenamiento local
    }
  }, [palette]);

  useEffect(() => {
    try {
      localStorage.setItem(MODE_PREF_STORAGE_KEY, themeModePref);
    } catch {
      // ignora errores de almacenamiento local
    }

    const applyDesiredTheme = () => {
      const targetTheme: 'light' | 'dark' =
        themeModePref === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : themeModePref;
      setTheme(targetTheme);
    };

    applyDesiredTheme();

    if (themeModePref === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyDesiredTheme();
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, [themeModePref, setTheme]);

  const isOnline = useOnlineStatus();
  const cloudAuth = useCloudAuth({
    data,
    isOnline,
    onReplaceLocalData: replaceAllData,
  });

  const [hadCachedSession, setHadCachedSession] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SESSION_CACHE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!cloudAuth.authReady) return;
    try {
      if (cloudAuth.user) {
        localStorage.setItem(SESSION_CACHE_KEY, '1');
        setHadCachedSession(true);
      } else {
        localStorage.removeItem(SESSION_CACHE_KEY);
        setHadCachedSession(false);
      }
    } catch {
      // ignora errores de almacenamiento local
    }
  }, [cloudAuth.authReady, cloudAuth.user]);

  const [activeSection, setActiveSection] = useState<SectionId>('inicio');
  const [sectionHistory, setSectionHistory] = useState<SectionId[]>([]);
  const [editorTab, setEditorTab] = useState<EditorTab>('Escribir');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [editorFocused, setEditorFocused] = useState(false);
  const [focusedCharacterName, setFocusedCharacterName] = useState<string | null>(
    null
  );
  const [studioLaunchTarget, setStudioLaunchTarget] =
    useState<StudioLaunchTarget | null>(null);
  const [viewedProfileUid, setViewedProfileUid] = useState<string | null>(null);
  const [openCommunityPubId, setOpenCommunityPubId] = useState<string | null>(
    null
  );
  const [openCommunityTab, setOpenCommunityTab] =
    useState<CommunityTabId | null>(null);
  const [openCommunityChatUid, setOpenCommunityChatUid] = useState<
    string | null
  >(null);

  useEffect(() => {
    const uid = cloudAuth.user?.uid;
    if (!uid || !isOnline || !data.profile) return;

    const timer = window.setTimeout(() => {
      void savePublicProfile({
        uid,
        name:
          data.profile?.name ||
          cloudAuth.user?.displayName ||
          'Escritor en NANTO',
        handle: data.profile?.handle || '',
        bio: data.profile?.bio || '',
        avatar:
          data.profile?.avatar ||
          cloudAuth.user?.photoURL ||
          undefined,
        banner: data.profile?.banner,
        bannerPreset: data.profile?.bannerPreset,
        avatarFrame: data.profile?.avatarFrame,
        profileOrnament: data.profile?.profileOrnament,
        accentColor: data.profile?.accentColor,
        profileTitle: data.profile?.profileTitle,
        socialLinks: data.profile?.socialLinks,
        accountStatus: cloudAuth.profileMeta.accountStatus,
        worksCount: data.p.length,
        totalWords,
      }).catch(() => {
        // evita romper la UI si falla temporalmente la red
      });
    }, 600);

    return () => window.clearTimeout(timer);
  }, [
    cloudAuth.user?.uid,
    cloudAuth.user?.displayName,
    cloudAuth.user?.photoURL,
    cloudAuth.profileMeta.accountStatus,
    isOnline,
    data.profile,
    data.p.length,
    totalWords,
  ]);

  useEffect(() => {
    const uid = cloudAuth.user?.uid;
    const proj = currentProject;
    if (!uid || !isOnline || !proj || proj.visibility !== 'public') return;

    const timer = window.setTimeout(() => {
      void syncPublicProjectChapters({
        author: {
          uid,
          name:
            data.profile?.name ||
            cloudAuth.user?.displayName ||
            'Escritor en NANTO',
          handle: data.profile?.handle || '',
          avatar:
            data.profile?.avatar ||
            cloudAuth.user?.photoURL ||
            undefined,
        },
        project: proj,
        chapterIndex: data.ch,
      }).catch(() => {
        // evita romper el editor si falla la conexión momentáneamente
      });
    }, 1100);

    return () => window.clearTimeout(timer);
  }, [
    cloudAuth.user?.uid,
    cloudAuth.user?.displayName,
    cloudAuth.user?.photoURL,
    isOnline,
    data.profile,
    currentProject,
    currentChapter,
    data.ch,
  ]);

  const effectiveSaveStatus = cloudAuth.formatSyncLabel(saveStatus);
  const isArchivedOldBook =
    Boolean(cloudAuth.user) &&
    cloudAuth.profileMeta.accountStatus === 'archived_old_book';

  const cloudUI: CloudUIProps = {
    isSignedIn: Boolean(cloudAuth.user),
    userEmail: cloudAuth.user?.email ?? null,
    authBusy: cloudAuth.authBusy,
    authError: cloudAuth.authError,
    isOnline,
    syncLabel: effectiveSaveStatus,
    isQuotaError: cloudAuth.syncState === 'quota',
    lastSyncedAt: cloudAuth.lastSyncedAt,
    profileMeta: cloudAuth.profileMeta,
    onSignIn: () => void cloudAuth.signInWithGoogle(),
    onSignOut: () => void cloudAuth.signOutUser(),
    onSyncNow: () => void cloudAuth.syncNow(),
    onToggleArchive: (next) => void cloudAuth.toggleArchiveStatus(next),
  };

  const navigate = useCallback((section: SectionId) => {
    setActiveSection((prev) => {
      if (prev !== section) {
        setSectionHistory((hist) => [...hist.slice(-19), prev]);
      }
      return section;
    });
    if (section !== 'editor') {
      setEditorFocused(false);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const goBackSection = useCallback(() => {
    setSectionHistory((hist) => {
      if (hist.length === 0) return hist;
      const nextHist = [...hist];
      let target = nextHist.pop();
      while (target === 'ia' && nextHist.length > 0) {
        target = nextHist.pop();
      }
      if (target && target !== 'ia') {
        setActiveSection(target);
        if (target !== 'editor') {
          setEditorFocused(false);
        }
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
      return nextHist;
    });
  }, []);

  const openStudioInHome = useCallback(
    (openArtId?: string) => {
      const proj = data.p[data.cur];
      const chap = proj?.c[data.ch];
      setStudioLaunchTarget({
        projectIdx: data.cur,
        chapterIdx: data.ch,
        label: proj && chap ? `${proj.t} · ${chap.t}` : undefined,
        openArtId,
      });
      navigate('inicio');
    },
    [data.p, data.cur, data.ch, navigate]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNewProjectOpen(false);
        setGuideOpen(false);
        setStudioLaunchTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleDismissGuideBanner = () => {
    setGuideBannerDismissed(true);
    try {
      localStorage.setItem(GUIDE_BANNER_DISMISSED_KEY, '1');
    } catch {
      // ignora errores de almacenamiento local
    }
  };

  const handleCreateProject = (title: string, kind: string) => {
    createProject(title, kind);
    setEditorTab('Escribir');
    navigate('editor');
  };

  const handleOpenProject = (index: number, chapterIndex = 0) => {
    openProject(index, chapterIndex);
    setEditorTab('Escribir');
    navigate('editor');
  };

  const handleQuickAddNote = () => {
    updateData((prev) => ({
      ...prev,
      x: {
        ...prev.x,
        planificacion: [...prev.x.planificacion, ['Idea', '', '', '']],
      },
    }));
    navigate('planificacion');
  };

  const handleInsertIllustrationToChapter = (
    projectIdx: number,
    chapterIdx: number,
    imageDataUrl: string,
    artId: string
  ) => {
    updateData((prev) => {
      const nextP = [...prev.p];
      const proj = nextP[projectIdx];
      if (!proj) return prev;
      const nextC = [...proj.c];
      const chap = nextC[chapterIdx];
      if (!chap) return prev;
      const existingBlocks = chap.b?.length ? chap.b : [{ t: chap.x || '' }];
      const existingArtIdx = existingBlocks.findIndex((b) => b.artId === artId);
      let nextBlocks;
      if (existingArtIdx >= 0) {
        nextBlocks = existingBlocks.map((b, i) =>
          i === existingArtIdx ? { ...b, img: imageDataUrl } : b
        );
      } else {
        const isSingleEmpty =
          existingBlocks.length === 1 &&
          !existingBlocks[0].img &&
          !existingBlocks[0].sfx &&
          !(existingBlocks[0].t || '').trim();
        const panelBlock = {
          img: imageDataUrl,
          bubbles: [],
          caption: '',
          panelGap: 'tight' as const,
          panelWidth: 'full' as const,
          artId,
        };
        nextBlocks = isSingleEmpty ? [panelBlock] : [...existingBlocks, panelBlock];
      }
      nextC[chapterIdx] = {
        ...chap,
        b: nextBlocks,
        x: blocksToPlainText(nextBlocks, chap.x),
      };
      nextP[projectIdx] = {
        ...proj,
        c: nextC,
        updatedAt: new Date().toISOString(),
      };
      return { ...prev, p: nextP, cur: projectIdx, ch: chapterIdx };
    });
  };

  const handleSetCharacterAvatarFromStudio = (
    charIdx: number,
    avatarDataUrl: string
  ) => {
    updateData((prev) => {
      const nextChars = [...prev.x.personajes];
      if (!nextChars[charIdx]) return prev;
      nextChars[charIdx] = { ...nextChars[charIdx], img: avatarDataUrl };
      return { ...prev, x: { ...prev.x, personajes: nextChars } };
    });
  };

  const handleSetProjectCoverFromStudio = (
    projectIdx: number,
    coverDataUrl: string
  ) => {
    updateData((prev) => {
      const nextP = [...prev.p];
      if (!nextP[projectIdx]) return prev;
      nextP[projectIdx] = {
        ...nextP[projectIdx],
        cover: coverDataUrl,
        updatedAt: new Date().toISOString(),
      };
      return { ...prev, p: nextP };
    });
  };

  if (!cloudAuth.authReady) {
    if (hadCachedSession) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface">
          <div className="flex flex-col items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="w-6 h-6 rounded-full border-2 border-accent-gold border-t-transparent animate-spin" />
            <span>Cargando tu espacio en NANTO…</span>
          </div>
        </div>
      );
    }
    return null;
  }

  if (!cloudAuth.user) {
    return (
      <AuthGate
        authReady={cloudAuth.authReady}
        authBusy={cloudAuth.authBusy}
        authError={cloudAuth.authError}
        isOnline={isOnline}
        theme={theme}
        localWorksCount={data.p.length}
        onToggleTheme={toggleTheme}
        onSignIn={() => void cloudAuth.signInWithGoogle()}
        onEmailSignIn={(email, password, isRegister) =>
          void cloudAuth.signInWithEmail(email, password, isRegister)
        }
        onResetPassword={(email) => void cloudAuth.resetPassword(email)}
      />
    );
  }

  return (
    <div className="min-h-screen w-full max-w-[100vw] overflow-x-hidden flex bg-light-background dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface transition-colors">
      {/* Barra lateral de escritorio */}
      <Sidebar
        activeSection={activeSection}
        collapsed={sidebarCollapsed}
        theme={theme}
        profile={data.profile}
        saveStatus={effectiveSaveStatus}
        isSignedIn={Boolean(cloudAuth.user)}
        isOnline={isOnline}
        isArchivedOldBook={isArchivedOldBook}
        authBusy={cloudAuth.authBusy}
        onSignIn={() => void cloudAuth.signInWithGoogle()}
        onSyncNow={() => void cloudAuth.syncNow()}
        onNavigate={navigate}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onToggleTheme={() =>
          setThemeModePref(theme === 'dark' ? 'light' : 'dark')
        }
        onOpenNewProject={() => setNewProjectOpen(true)}
      />

      {/* Columna principal */}
      <div className="flex-1 min-w-0 max-w-full overflow-x-hidden flex flex-col">
        {/* Cabecera móvil con Perfil y Ajustes arriba a la derecha */}
        <header className="lg:hidden sticky top-0 z-20 h-14 px-3.5 flex items-center justify-between gap-2 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-background/95 dark:bg-dark-background/95 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => navigate('inicio')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <img
              src={`${import.meta.env.BASE_URL}nanto-logo.png`}
              alt="Logo de NANTO"
              className="w-auto h-9 rounded object-contain"
            />
            <span className="font-headline text-base font-semibold">NANTO</span>
          </button>

          <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant truncate px-1 flex-1 text-center">
            {SECTION_LABELS[activeSection]}
          </span>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setViewedProfileUid(null);
                navigate('perfil');
              }}
              aria-label="Perfil"
              title="Perfil"
              aria-current={activeSection === 'perfil' ? 'page' : undefined}
              className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                activeSection === 'perfil'
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <User className="w-4 h-4" strokeWidth={1.9} />
            </button>

            <button
              type="button"
              onClick={() => navigate('configuracion')}
              aria-label="Ajustes"
              title="Ajustes"
              aria-current={
                activeSection === 'configuracion' ? 'page' : undefined
              }
              className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-colors ${
                activeSection === 'configuracion'
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <Settings className="w-4 h-4" strokeWidth={1.9} />
            </button>
          </div>
        </header>

        {/* Indicador de modo sin conexión */}
        <OfflineIndicator isOnline={isOnline} />

        {/* Banner de migración local <-> nube al iniciar sesión */}
        {cloudAuth.pendingMigration && (
          <div className="border-b border-accent-gold/40 bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 sm:px-6 lg:px-10 py-3">
            <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-light-on-surface dark:text-dark-on-surface">
                {cloudAuth.pendingMigration.cloudWorks === 0 ? (
                  <>
                    Tienes{' '}
                    <strong className="font-mono tabular-nums">
                      {cloudAuth.pendingMigration.localWorks}
                    </strong>{' '}
                    {cloudAuth.pendingMigration.localWorks === 1
                      ? 'obra local'
                      : 'obras locales'}{' '}
                    y tu cuenta en la nube está vacía. ¿Deseas subir tus datos
                    locales ahora?
                  </>
                ) : (
                  <>
                    Encontramos{' '}
                    <strong className="font-mono tabular-nums">
                      {cloudAuth.pendingMigration.localWorks}
                    </strong>{' '}
                    {cloudAuth.pendingMigration.localWorks === 1
                      ? 'obra local'
                      : 'obras locales'}{' '}
                    y{' '}
                    <strong className="font-mono tabular-nums">
                      {cloudAuth.pendingMigration.cloudWorks}
                    </strong>{' '}
                    en la nube. Elige qué versión conservar antes de activar la
                    sincronización automática:
                  </>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void cloudAuth.uploadLocalToCloud()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-accent-gold text-light-on-primary-container text-xs font-medium"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  Subir datos locales a la nube
                </button>
                {cloudAuth.pendingMigration.cloudWorks > 0 && (
                  <button
                    type="button"
                    onClick={cloudAuth.useCloudSnapshot}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                  >
                    <DownloadCloud className="w-3.5 h-3.5" />
                    Cargar copia de la nube
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Banner «Libro viejo» (archivo temporal por inactividad >30 días) */}
        {isArchivedOldBook && activeSection !== 'perfil' && (
          <div className="border-b border-accent-gold/40 bg-accent-gold/10 px-4 sm:px-6 lg:px-10 py-2.5">
            <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-light-on-surface dark:text-dark-on-surface">
                <BookOpen className="w-4 h-4 text-accent-gold shrink-0" />
                <span>
                  <strong>Libro viejo:</strong>{' '}
                  {cloudAuth.profileMeta.autoArchivedNow
                    ? 'Tu cuenta superó 30 días sin actividad y pasó a archivo temporal sin borrar tus obras.'
                    : 'Tu cuenta está en archivo temporal. Todas tus obras siguen intactas.'}
                </span>
              </div>
              <button
                type="button"
                disabled={cloudAuth.authBusy || !isOnline}
                onClick={() => void cloudAuth.toggleArchiveStatus('active')}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-accent-gold text-light-on-primary-container text-xs font-medium shrink-0 disabled:opacity-50"
              >
                <RotateCcw className="w-3 h-3" />
                Reactivar cuenta
              </button>
            </div>
          </div>
        )}

        {/* Contenido activo */}
        <main className="flex-1 min-w-0 max-w-full overflow-x-hidden px-4 sm:px-6 lg:px-10 pt-5 pb-28 lg:pb-12">
          {activeSection === 'inicio' &&
            (studioLaunchTarget ? (
              <IllustrationStudio
                launchTarget={studioLaunchTarget}
                previousSection={
                  sectionHistory[sectionHistory.length - 1] || 'inicio'
                }
                onBack={() => {
                  const prevSec = sectionHistory[sectionHistory.length - 1];
                  setStudioLaunchTarget(null);
                  if (prevSec && prevSec !== 'inicio') {
                    goBackSection();
                  }
                }}
                onNavigate={(sec) => {
                  setStudioLaunchTarget(null);
                  navigate(sec);
                }}
                onSaveArtwork={(dataUrl, artId) => {
                  handleInsertIllustrationToChapter(
                    studioLaunchTarget.projectIdx ?? data.cur,
                    studioLaunchTarget.chapterIdx ?? data.ch,
                    dataUrl,
                    artId
                  );
                }}
              />
            ) : (
              <>
                <div className="max-w-5xl w-full mx-auto mb-4">
                  {!guideBannerDismissed ? (
                    <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-accent-gold text-light-on-primary-container inline-flex items-center justify-center shrink-0 mt-0.5">
                          <Sparkles className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                            ¿Es tu primera vez en NANTO?
                          </p>
                          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                            Revisa la guía rápida paso a paso o explora cada sección
                            por tu cuenta cuando quieras.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setGuideOpen(true)}
                          className="px-3.5 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90"
                        >
                          Abrir guía
                        </button>
                        <button
                          type="button"
                          aria-label="Ocultar aviso de guía"
                          onClick={handleDismissGuideBanner}
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setGuideOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Guía rápida
                      </button>
                    </div>
                  )}
                </div>

                <HomeSection
                  todayWords={todayWords}
                  goal={data.goal || 500}
                  streakDays={streakDays}
                  currentProject={currentProject}
                  currentChapter={currentChapter}
                  currentChapterIndex={data.ch}
                  notes={data.x.planificacion}
                  onCycleGoal={cycleGoal}
                  onContinueChapter={() => handleOpenProject(data.cur, data.ch)}
                  onOpenNewProject={() => setNewProjectOpen(true)}
                  onOpenStudio={() => openStudioInHome()}
                  onQuickAddNote={handleQuickAddNote}
                  onOpenPlanning={() => navigate('planificacion')}
                />
              </>
            ))}

          {activeSection === 'biblioteca' && (
            <LibrarySection
              data={data}
              onOpenProject={(idx) => handleOpenProject(idx, 0)}
              onOpenNewProject={() => setNewProjectOpen(true)}
              onDeleteProject={deleteProject}
              onRestoreBackup={replaceAllData}
            />
          )}

          {activeSection === 'editor' && (
            <EditorSection
              data={data}
              tab={editorTab}
              saveStatus={effectiveSaveStatus}
              onChangeTab={setEditorTab}
              onUpdateData={updateData}
              onOpenNewProject={() => setNewProjectOpen(true)}
              onNavigate={navigate}
              onOpenCharacter={(name) => {
                setFocusedCharacterName(name);
                navigate('personajes');
              }}
              onOpenStudio={(openArtId) => openStudioInHome(openArtId)}
              onEditorFocusChange={setEditorFocused}
            />
          )}

          {activeSection === 'ia' && (
            <AISectionView
              data={data}
              currentProject={currentProject}
              currentChapter={currentChapter}
              previousSection={sectionHistory[sectionHistory.length - 1]}
              onBack={goBackSection}
              onNavigate={navigate}
            />
          )}

          {activeSection === 'personajes' && (
            <CharactersSection
              characters={data.x.personajes}
              projects={data.p}
              focusName={focusedCharacterName}
              onClearFocus={() => setFocusedCharacterName(null)}
              onChange={(next) =>
                updateData((prev) => ({
                  ...prev,
                  x: { ...prev.x, personajes: next },
                }))
              }
            />
          )}

          {activeSection === 'universos' && (
            <WorldsSemanticMapSection
              items={data.x.universos}
              meta={data.semanticMapMeta}
              placeMaps={data.placeMaps}
              projects={data.p}
              onChange={(nextItems, nextMeta) =>
                updateData((prev) => ({
                  ...prev,
                  semanticMapMeta: nextMeta,
                  x: { ...prev.x, universos: nextItems },
                }))
              }
              onChangeMaps={(nextMaps) =>
                updateData((prev) => ({
                  ...prev,
                  placeMaps: nextMaps,
                }))
              }
            />
          )}

          {activeSection === 'planificacion' && (
            <PlanningTimelineSection
              items={data.x.planificacion}
              meta={data.timelineMeta}
              projects={data.p}
              onChange={(nextItems, nextMeta) =>
                updateData((prev) => ({
                  ...prev,
                  timelineMeta: nextMeta,
                  x: { ...prev.x, planificacion: nextItems },
                }))
              }
            />
          )}

          {activeSection === 'comunidad' && cloudAuth.user && (
            <CommunityIllustrationSection
              currentUser={{
                uid: cloudAuth.user.uid,
                name:
                  data.profile?.name ||
                  cloudAuth.user.displayName ||
                  'Escritor en NANTO',
                handle: data.profile?.handle || '',
                avatar:
                  data.profile?.avatar ||
                  cloudAuth.user.photoURL ||
                  undefined,
                avatarFrame: data.profile?.avatarFrame,
                accentColor: data.profile?.accentColor,
              }}
              projects={data.p}
              characters={data.x.personajes}
              timelineEvents={data.x.planificacion}
              launchTarget={studioLaunchTarget}
              onClearLaunchTarget={() => setStudioLaunchTarget(null)}
              initialOpenPubId={openCommunityPubId}
              onClearInitialOpenPub={() => setOpenCommunityPubId(null)}
              initialSubTab={openCommunityTab}
              onClearInitialSubTab={() => setOpenCommunityTab(null)}
              initialChatUid={openCommunityChatUid}
              onClearInitialChatUid={() => setOpenCommunityChatUid(null)}
              onInsertToChapter={handleInsertIllustrationToChapter}
              onSetCharacterAvatar={handleSetCharacterAvatarFromStudio}
              onSetProjectCover={handleSetProjectCoverFromStudio}
              onOpenAuthorProfile={(uid) => {
                setViewedProfileUid(
                  uid === cloudAuth.user?.uid ? null : uid
                );
                navigate('perfil');
              }}
              onNavigate={navigate}
            />
          )}

          {activeSection === 'perfil' && cloudAuth.user && (
            <TikTokProfileSection
              myUid={cloudAuth.user.uid}
              viewedUid={viewedProfileUid}
              onSelectProfileUid={setViewedProfileUid}
              data={data}
              totalWords={totalWords}
              streakDays={streakDays}
              cloud={cloudUI}
              onUpdateProfile={updateProfile}
              onOpenLocalProject={(idx) => handleOpenProject(idx, 0)}
              onOpenCommunityPublication={(pubId) => {
                setOpenCommunityPubId(pubId);
                navigate('comunidad');
              }}
              onStartChat={(uid) => {
                setOpenCommunityChatUid(uid);
                setOpenCommunityTab('mensajes');
                navigate('comunidad');
              }}
              onOpenSocialZone={() => {
                setOpenCommunityTab('social');
                navigate('comunidad');
              }}
            />
          )}

          {activeSection === 'configuracion' && (
            <SettingsSection
              theme={theme}
              themeModePref={themeModePref}
              palette={palette}
              goal={data.goal || 500}
              data={data}
              cloud={cloudUI}
              onChangeThemeModePref={setThemeModePref}
              onChangePalette={setPalette}
              onToggleTheme={toggleTheme}
              onSetGoal={setGoal}
              onResetAll={resetAllData}
            />
          )}
        </main>
      </div>

      {/* Navegación móvil inferior */}
      <MobileNav
        activeSection={activeSection}
        hiddenForKeyboard={
          activeSection === 'editor' &&
          (editorFocused || editorTab === 'Escribir')
        }
        onNavigate={navigate}
        onOpenNewProject={() => setNewProjectOpen(true)}
      />

      {/* Modal crear nuevo proyecto */}
      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreate={handleCreateProject}
      />

      {/* Guía rápida de inicio */}
      <QuickGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onNavigateSection={navigate}
      />
    </div>
  );
}
