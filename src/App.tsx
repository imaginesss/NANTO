/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { BookOpen, CloudUpload, DownloadCloud, Moon, RotateCcw, Sun } from 'lucide-react';
import { useNantoStore } from './hooks/useNantoStore';
import { useCloudAuth } from './hooks/useCloudAuth';
import { EditorTab, SECTION_LABELS, SectionId } from './types/nanto';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { NewProjectModal } from './components/NewProjectModal';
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
  CloudUIProps,
  CommunitySection,
  ProfileSection,
  SettingsSection,
} from './components/sections/SecondarySections';

export default function App() {
  const {
    data,
    theme,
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

  const isOnline = useOnlineStatus();
  const cloudAuth = useCloudAuth({
    data,
    isOnline,
    onReplaceLocalData: replaceAllData,
  });

  const [activeSection, setActiveSection] = useState<SectionId>('inicio');
  const [editorTab, setEditorTab] = useState<EditorTab>('Escribir');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [editorFocused, setEditorFocused] = useState(false);
  const [focusedCharacterName, setFocusedCharacterName] = useState<string | null>(
    null
  );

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
    setActiveSection(section);
    setMoreMenuOpen(false);
    if (section !== 'editor') {
      setEditorFocused(false);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNewProjectOpen(false);
        setMoreMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

  if (!cloudAuth.authReady || !cloudAuth.user) {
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
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-light-background dark:bg-black text-light-on-surface dark:text-dark-on-surface">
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
        onToggleTheme={toggleTheme}
        onOpenNewProject={() => setNewProjectOpen(true)}
      />

      {/* Columna principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Cabecera móvil minimalista */}
        <header className="lg:hidden sticky top-0 z-20 h-14 px-4 flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-background/95 dark:bg-black/95 backdrop-blur">
          <button
            type="button"
            onClick={() => navigate('inicio')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <img
              src="/nanto-logo.webp"
              alt="Logo de NANTO"
              className="w-7 h-7 rounded object-contain"
            />
            <span className="font-headline text-lg font-semibold">NANTO</span>
          </button>

          <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant truncate px-2">
            {SECTION_LABELS[activeSection]}
          </span>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'
            }
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  Subir datos locales a la nube
                </button>
                {cloudAuth.pendingMigration.cloudWorks > 0 && (
                  <button
                    type="button"
                    onClick={cloudAuth.useCloudSnapshot}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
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
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium shrink-0 disabled:opacity-50"
              >
                <RotateCcw className="w-3 h-3" />
                Reactivar cuenta
              </button>
            </div>
          </div>
        )}

        {/* Contenido activo */}
        <main className="flex-1 px-4 sm:px-6 lg:px-10 pt-6 pb-28 lg:pb-12">
          {activeSection === 'inicio' && (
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
              onQuickAddNote={handleQuickAddNote}
              onOpenPlanning={() => navigate('planificacion')}
            />
          )}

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
              onEditorFocusChange={setEditorFocused}
            />
          )}

          {activeSection === 'ia' && (
            <AISectionView
              data={data}
              currentProject={currentProject}
              currentChapter={currentChapter}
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

          {activeSection === 'comunidad' && (
            <CommunitySection
              projectCount={data.p.length}
              isSignedIn={Boolean(cloudAuth.user)}
              onNavigate={navigate}
            />
          )}

          {activeSection === 'perfil' && (
            <ProfileSection
              data={data}
              totalWords={totalWords}
              streakDays={streakDays}
              cloud={cloudUI}
              onUpdateProfile={updateProfile}
              onOpenProject={(idx) => handleOpenProject(idx, 0)}
            />
          )}

          {activeSection === 'configuracion' && (
            <SettingsSection
              theme={theme}
              goal={data.goal || 500}
              data={data}
              cloud={cloudUI}
              onToggleTheme={toggleTheme}
              onSetGoal={setGoal}
              onResetAll={resetAllData}
            />
          )}
        </main>
      </div>

      {/* Navegación móvil inferior + hoja Más */}
      <MobileNav
        activeSection={activeSection}
        moreOpen={moreMenuOpen}
        hiddenForKeyboard={activeSection === 'editor' && editorFocused}
        onNavigate={navigate}
        onOpenMore={() => setMoreMenuOpen(true)}
        onCloseMore={() => setMoreMenuOpen(false)}
        onOpenNewProject={() => setNewProjectOpen(true)}
      />

      {/* Modal crear nuevo proyecto */}
      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreate={handleCreateProject}
      />
    </div>
  );
}
