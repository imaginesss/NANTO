import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarRange,
  Check,
  Cloud,
  Compass,
  Feather,
  Globe,
  Home,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { SectionId } from '../../types/nanto';

export type SyncState = 'synced' | 'syncing' | 'local-only' | 'error';

export interface SidebarUserProfile {
  name?: string;
  subtitle?: string;
  avatarUrl?: string;
  logoUrl?: string;
  syncState?: SyncState;
  lastSyncedAt?: number | string | null;
}

export interface SidebarProps {
  activeSection?: SectionId;
  onSelectSection?: (section: SectionId) => void;
  onCreateWork?: () => void;
  onSyncCloud?: () => Promise<void> | void;
  isSyncing?: boolean;
  syncState?: SyncState;
  syncStatusLabel?: string;
  userName?: string;
  userSubtitle?: string;
  avatarUrl?: string;
  logoUrl?: string;
  collapsed?: boolean;
  onToggleCollapse?: (nextCollapsed: boolean) => void;
  className?: string;
}

interface NavItem {
  id: SectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'inicio', label: 'Inicio', icon: Home },
  { id: 'biblioteca', label: 'Biblioteca', icon: Library },
  { id: 'editor', label: 'Editor', icon: Feather },
  { id: 'ia', label: 'Centro de IA', icon: Sparkles },
  { id: 'personajes', label: 'Personajes', icon: Users },
  { id: 'universos', label: 'Universos', icon: Globe },
  { id: 'planificacion', label: 'Planificación', icon: CalendarRange },
  { id: 'comunidad', label: 'Comunidad', icon: Compass },
  { id: 'perfil', label: 'Perfil', icon: User },
  { id: 'configuracion', label: 'Configuración', icon: Settings },
];

const SECTION_STORAGE_KEYS = [
  'nanto_active_section',
  'nanto_section',
  'nanto:activeSection',
];

const PROFILE_STORAGE_KEYS = [
  'nanto_profile',
  'nanto_user_profile',
  'nanto_user',
  'nanto_account',
];

const SYNC_STORAGE_KEYS = [
  'nanto_sync_state',
  'nanto_cloud_sync',
  'nanto_last_sync',
];

function safeParseJson(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function readPersistedSection(fallback: SectionId): SectionId {
  try {
    for (const key of SECTION_STORAGE_KEYS) {
      const val = localStorage.getItem(key);
      if (val && NAV_ITEMS.some((item) => item.id === val)) {
        return val as SectionId;
      }
    }
  } catch {
    // ignora errores de acceso a localStorage
  }
  return fallback;
}

function readPersistedProfile() {
  let name: string | undefined;
  let subtitle: string | undefined;
  let avatarUrl: string | undefined;
  let logoUrl: string | undefined;
  let syncState: SyncState | undefined;
  let lastSyncedAt: string | number | null | undefined;

  try {
    for (const key of PROFILE_STORAGE_KEYS) {
      const data = safeParseJson(localStorage.getItem(key));
      if (!data) continue;
      const nestedUser =
        data.user && typeof data.user === 'object'
          ? (data.user as Record<string, unknown>)
          : data;

      if (!name && typeof nestedUser.name === 'string' && nestedUser.name.trim()) {
        name = nestedUser.name.trim();
      } else if (
        !name &&
        typeof nestedUser.displayName === 'string' &&
        nestedUser.displayName.trim()
      ) {
        name = nestedUser.displayName.trim();
      }

      if (
        !subtitle &&
        typeof nestedUser.subtitle === 'string' &&
        nestedUser.subtitle.trim()
      ) {
        subtitle = nestedUser.subtitle.trim();
      } else if (
        !subtitle &&
        typeof nestedUser.handle === 'string' &&
        nestedUser.handle.trim()
      ) {
        subtitle = nestedUser.handle.startsWith('@')
          ? nestedUser.handle.trim()
          : `@${nestedUser.handle.trim()}`;
      } else if (
        !subtitle &&
        typeof nestedUser.email === 'string' &&
        nestedUser.email.trim()
      ) {
        subtitle = nestedUser.email.trim();
      }

      if (!avatarUrl) {
        const candidate =
          nestedUser.avatarUrl || nestedUser.photoURL || nestedUser.avatar;
        if (typeof candidate === 'string' && candidate.trim()) {
          avatarUrl = candidate.trim();
        }
      }

      if (!logoUrl && typeof data.logoUrl === 'string' && data.logoUrl.trim()) {
        logoUrl = data.logoUrl.trim();
      }
    }

    for (const key of SYNC_STORAGE_KEYS) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      if (
        raw === 'synced' ||
        raw === 'syncing' ||
        raw === 'local-only' ||
        raw === 'error'
      ) {
        syncState = raw;
      } else {
        const parsed = safeParseJson(raw);
        if (parsed) {
          if (
            parsed.state === 'synced' ||
            parsed.state === 'syncing' ||
            parsed.state === 'local-only' ||
            parsed.state === 'error'
          ) {
            syncState = parsed.state;
          }
          if (
            typeof parsed.lastSyncedAt === 'string' ||
            typeof parsed.lastSyncedAt === 'number'
          ) {
            lastSyncedAt = parsed.lastSyncedAt;
          }
        }
      }
    }
  } catch {
    // ignora errores de almacenamiento
  }

  return { name, subtitle, avatarUrl, logoUrl, syncState, lastSyncedAt };
}

function formatSyncTime(value: string | number | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  onCreateWork,
  onSyncCloud,
  isSyncing = false,
  syncState,
  syncStatusLabel,
  userName,
  userSubtitle,
  avatarUrl,
  logoUrl,
  collapsed: controlledCollapsed,
  onToggleCollapse,
  className = '',
}) => {
  const [internalSection, setInternalSection] = useState<SectionId>(() =>
    readPersistedSection(activeSection || 'inicio')
  );
  const [internalCollapsed, setInternalCollapsed] = useState<boolean>(false);
  const [internalSyncing, setInternalSyncing] = useState<boolean>(false);
  const [persisted, setPersisted] = useState(() => readPersistedProfile());

  const currentSection = activeSection ?? internalSection;
  const isCollapsed = controlledCollapsed ?? internalCollapsed;
  const effectiveSyncing = isSyncing || internalSyncing;

  const refreshFromStorage = useCallback(() => {
    const nextSection = readPersistedSection(activeSection || 'inicio');
    setInternalSection(nextSection);
    setPersisted(readPersistedProfile());
  }, [activeSection]);

  useEffect(() => {
    if (activeSection) {
      setInternalSection(activeSection);
      try {
        localStorage.setItem('nanto_active_section', activeSection);
      } catch {
        // ignora errores
      }
    }
  }, [activeSection]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('nanto')) {
        refreshFromStorage();
      }
    };

    const handleCustomSectionChange = (e: Event) => {
      const detail = (e as CustomEvent<{ section?: SectionId }>).detail;
      if (detail?.section && NAV_ITEMS.some((i) => i.id === detail.section)) {
        setInternalSection(detail.section);
      }
    };

    const handleStateUpdated = () => {
      refreshFromStorage();
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener(
      'nanto:section-change',
      handleCustomSectionChange as EventListener
    );
    window.addEventListener('nanto:state-updated', handleStateUpdated);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(
        'nanto:section-change',
        handleCustomSectionChange as EventListener
      );
      window.removeEventListener('nanto:state-updated', handleStateUpdated);
    };
  }, [refreshFromStorage]);

  const setCollapsedState = (next: boolean) => {
    setInternalCollapsed(next);
    onToggleCollapse?.(next);
  };

  const handleSelectSection = (section: SectionId) => {
    setInternalSection(section);
    try {
      localStorage.setItem('nanto_active_section', section);
    } catch {
      // ignora errores
    }
    window.dispatchEvent(
      new CustomEvent('nanto:section-change', { detail: { section } })
    );
    onSelectSection?.(section);
  };

  const handleCreateWorkClick = () => {
    window.dispatchEvent(new CustomEvent('nanto:create-work'));
    if (onCreateWork) {
      onCreateWork();
      return;
    }
    handleSelectSection('biblioteca');
  };

  const handleSyncClick = async () => {
    if (effectiveSyncing) return;
    setInternalSyncing(true);
    window.dispatchEvent(new CustomEvent('nanto:sync-request'));
    try {
      if (onSyncCloud) {
        await onSyncCloud();
      }
      const nowIso = new Date().toISOString();
      try {
        localStorage.setItem(
          'nanto_cloud_sync',
          JSON.stringify({ state: 'synced', lastSyncedAt: nowIso })
        );
      } catch {
        // ignora errores
      }
      refreshFromStorage();
    } catch {
      try {
        localStorage.setItem(
          'nanto_cloud_sync',
          JSON.stringify({ state: 'error' })
        );
      } catch {
        // ignora errores
      }
      refreshFromStorage();
    } finally {
      setInternalSyncing(false);
    }
  };

  const resolvedName = userName || persisted.name || 'Joel Martinez';
  const resolvedSubtitle =
    userSubtitle || persisted.subtitle || 'Cuenta en la nube';
  const resolvedAvatar = avatarUrl || persisted.avatarUrl;
  const resolvedLogo = logoUrl || persisted.logoUrl;
  const resolvedSyncState: SyncState = effectiveSyncing
    ? 'syncing'
    : syncState || persisted.syncState || 'synced';

  const formattedTime = formatSyncTime(persisted.lastSyncedAt);
  const resolvedSyncLabel =
    syncStatusLabel ||
    (resolvedSyncState === 'syncing'
      ? 'Sincronizando...'
      : resolvedSyncState === 'error'
        ? 'Error al sincronizar'
        : resolvedSyncState === 'local-only'
          ? 'Guardado local'
          : formattedTime
            ? `Nube · ${formattedTime}`
            : 'Guardado en la nube');

  const renderSyncIcon = () => {
    if (resolvedSyncState === 'syncing') {
      return <RefreshCw className="w-3.5 h-3.5 text-accent-gold animate-spin shrink-0" />;
    }
    if (resolvedSyncState === 'error') {
      return <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />;
    }
    if (resolvedSyncState === 'local-only') {
      return <Check className="w-3.5 h-3.5 text-accent-gold shrink-0" />;
    }
    return <Cloud className="w-3.5 h-3.5 text-accent-gold shrink-0" />;
  };

  return (
    <aside
      aria-label="Navegación principal de NANTO"
      className={`${
        isCollapsed ? 'w-20' : 'w-64'
      } shrink-0 h-screen sticky top-0 flex flex-col justify-between border-r border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface transition-all duration-200 select-none ${className}`}
    >
      {/* Parte superior: marca + nueva obra + secciones */}
      <div className="flex flex-col min-h-0 flex-1">
        <div
          className={`h-16 px-4 flex items-center ${
            isCollapsed ? 'justify-center' : 'justify-between'
          } border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 shrink-0`}
        >
          <button
            type="button"
            onClick={() => handleSelectSection('inicio')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <span className="w-9 h-9 rounded-xl bg-accent-gold/15 border border-accent-gold/35 text-accent-gold inline-flex items-center justify-center shrink-0 overflow-hidden">
              {resolvedLogo ? (
                <img
                  src={resolvedLogo}
                  alt="NANTO"
                  className="w-full h-full object-cover"
                />
              ) : (
                <BookOpen className="w-4 h-4" />
              )}
            </span>

            {!isCollapsed && (
              <span className="font-headline text-lg font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface truncate">
                NANTO
              </span>
            )}
          </button>

          {!isCollapsed && (
            <button
              type="button"
              onClick={() => setCollapsedState(true)}
              aria-label="Colapsar menú lateral"
              title="Colapsar menú"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {isCollapsed && (
          <div className="px-3 pt-2.5 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsedState(false)}
              aria-label="Expandir menú lateral"
              title="Expandir menú"
              className="w-9 h-8 rounded-lg inline-flex items-center justify-center border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="p-3.5 shrink-0">
          <button
            type="button"
            onClick={handleCreateWorkClick}
            title="Nueva obra"
            aria-label="Nueva obra"
            className={`w-full ${
              isCollapsed ? 'px-0 justify-center' : 'px-4 justify-center gap-2'
            } py-2.5 rounded-xl bg-accent-gold text-light-on-primary-container font-semibold text-sm shadow-sm hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center`}
          >
            <Plus className="w-4 h-4 stroke-[2.4] shrink-0" />
            {!isCollapsed && <span>Nueva obra</span>}
          </button>
        </div>

        <nav
          aria-label="Secciones"
          className="flex-1 overflow-y-auto px-2.5 pb-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                title={isCollapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`group w-full flex items-center ${
                  isCollapsed
                    ? 'justify-center px-2'
                    : 'justify-start gap-3 px-3.5'
                } py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-accent-gold/15 text-accent-gold border border-accent-gold/30 shadow-2xs'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-transform ${
                    isActive
                      ? 'text-accent-gold'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:text-accent-gold'
                  }`}
                />
                {!isCollapsed && (
                  <span className="truncate leading-none">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Pie inferior: sincronización en la nube + perfil */}
      <div className="border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-3 flex flex-col gap-2.5 shrink-0 bg-light-surface-container/50 dark:bg-dark-surface-container/50">
        {!isCollapsed ? (
          <>
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-light-surface/75 dark:bg-dark-surface/75 border border-light-outline-variant/45 dark:border-dark-outline-variant/45">
              <div className="flex items-center gap-2 min-w-0">
                {renderSyncIcon()}
                <span className="text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {resolvedSyncLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleSyncClick()}
                disabled={effectiveSyncing}
                aria-label="Sincronizar ahora"
                title="Sincronizar ahora"
                className="p-1 rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-accent-gold hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-50 transition-colors shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    effectiveSyncing ? 'animate-spin text-accent-gold' : ''
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSelectSection('perfil')}
              className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors text-left min-w-0"
            >
              <span className="w-9 h-9 rounded-full overflow-hidden border border-accent-gold/40 bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center shrink-0">
                {resolvedAvatar ? (
                  <img
                    src={resolvedAvatar}
                    alt={resolvedName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 text-accent-gold" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                  {resolvedName}
                </div>
                <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {resolvedSubtitle}
                </div>
              </div>
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSyncClick()}
              disabled={effectiveSyncing}
              aria-label="Sincronizar ahora"
              title={resolvedSyncLabel}
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center border border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-light-on-surface-variant hover:text-accent-gold"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  effectiveSyncing ? 'animate-spin text-accent-gold' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection('perfil')}
              title={resolvedName}
              aria-label={resolvedName}
              className="w-9 h-9 rounded-full overflow-hidden border border-accent-gold/40 bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center"
            >
              {resolvedAvatar ? (
                <img
                  src={resolvedAvatar}
                  alt={resolvedName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-4 h-4 text-accent-gold" />
              )}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
