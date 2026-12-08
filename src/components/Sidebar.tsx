import React from 'react';
import {
  CalendarRange,
  Cloud,
  CloudOff,
  Compass,
  Feather,
  Globe,
  Home,
  Library,
  LogIn,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { LocalProfile, SectionId } from '../types/nanto';
import { PWAInstallButton } from './PWAControls';

interface SidebarProps {
  activeSection: SectionId;
  collapsed: boolean;
  theme: 'dark' | 'light';
  profile?: LocalProfile;
  saveStatus: string;
  isSignedIn: boolean;
  isOnline: boolean;
  isArchivedOldBook: boolean;
  authBusy: boolean;
  onSignIn: () => void;
  onSyncNow: () => void;
  onNavigate: (section: SectionId) => void;
  onToggleCollapse: () => void;
  onToggleTheme: () => void;
  onOpenNewProject: () => void;
}

const NAV_ITEMS: Array<{
  id: SectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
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

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  collapsed,
  theme,
  profile,
  saveStatus,
  isSignedIn,
  isOnline,
  isArchivedOldBook,
  authBusy,
  onSignIn,
  onSyncNow,
  onNavigate,
  onToggleCollapse,
  onToggleTheme,
  onOpenNewProject,
}) => {
  const displayName = profile?.name?.trim() || 'Tu perfil';
  const displayHandle = profile?.handle?.trim()
    ? profile.handle.startsWith('@')
      ? profile.handle
      : `@${profile.handle}`
    : isSignedIn
      ? isArchivedOldBook
        ? 'Libro viejo'
        : 'Cuenta en la nube'
      : 'Modo local';
  const initial = (profile?.name?.trim() || 'N')[0].toUpperCase();

  return (
    <aside
      aria-label="Navegación principal"
      className={`hidden lg:flex flex-col shrink-0 h-screen sticky top-0 border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low transition-[width] duration-200 ${
        collapsed ? 'w-20' : 'w-60'
      }`}
    >
      {/* Cabecera con logo original de NANTO */}
      <div className="flex items-center justify-between gap-2 px-4 h-16 border-b border-light-outline-variant dark:border-dark-outline-variant">
        <button
          type="button"
          onClick={() => onNavigate('inicio')}
          className="flex items-center gap-2.5 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold rounded"
        >
          <img
            src="/nanto-logo.webp"
            alt="Logo de NANTO"
            className="w-8 h-8 rounded object-contain shrink-0"
          />
          {!collapsed && (
            <span className="font-headline text-xl font-semibold tracking-tight text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              NANTO
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
          className="w-8 h-8 inline-flex items-center justify-center rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors shrink-0"
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Acción principal: Nueva obra */}
      <div className="px-3 pt-4 pb-2">
        <button
          type="button"
          onClick={onOpenNewProject}
          title="Crear nueva obra"
          className={`w-full inline-flex items-center justify-center gap-2 rounded-lg bg-accent-gold text-light-on-primary-container font-medium text-sm hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold ${
            collapsed ? 'h-10 px-0' : 'py-2.5 px-4'
          }`}
        >
          <Plus className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="whitespace-nowrap">Nueva obra</span>}
        </button>
      </div>

      {/* Las 10 secciones de NANTO */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 flex flex-col gap-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              title={collapsed ? label : undefined}
              onClick={() => onNavigate(id)}
              className={`w-full flex items-center gap-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold ${
                collapsed ? 'justify-center px-0 h-10' : 'px-3 py-2.5'
              } ${
                isActive
                  ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Pie: instalar PWA, sincronización real, tema y cuenta */}
      <div className="p-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
        {!collapsed && <PWAInstallButton compact />}

        <div
          className={`flex items-center gap-1 ${
            collapsed ? 'justify-center' : 'justify-between px-1.5'
          }`}
        >
          {!collapsed && (
            <div className="flex items-center gap-1.5 min-w-0">
              {!isOnline ? (
                <CloudOff className="w-3.5 h-3.5 text-accent-gold shrink-0" />
              ) : isSignedIn ? (
                <Cloud className="w-3.5 h-3.5 text-accent-gold shrink-0" />
              ) : null}
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {saveStatus}
              </span>
            </div>
          )}
          <div className="flex items-center gap-0.5 shrink-0">
            {isSignedIn && isOnline && !collapsed && (
              <button
                type="button"
                onClick={onSyncNow}
                aria-label="Sincronizar ahora"
                title="Sincronizar ahora con la nube"
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'
              }
              title={theme === 'dark' ? 'Tema claro' : 'Tema oscuro'}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {!isSignedIn && !collapsed && (
          <button
            type="button"
            disabled={authBusy || !isOnline}
            onClick={onSignIn}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant py-1.5 px-2.5 text-xs font-medium text-light-on-surface dark:text-dark-on-surface hover:border-accent-gold transition-colors disabled:opacity-50"
          >
            <LogIn className="w-3.5 h-3.5 shrink-0" />
            <span>Conectar con Google</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigate('perfil')}
          title={collapsed ? displayName : undefined}
          className={`w-full flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors text-left ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          {profile?.avatar ? (
            <img
              src={profile.avatar}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-light-outline-variant dark:border-dark-outline-variant"
            />
          ) : (
            <span className="w-8 h-8 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold inline-flex items-center justify-center shrink-0">
              {initial}
            </span>
          )}
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                {displayName}
              </div>
              <div className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {displayHandle}
              </div>
            </div>
          )}
        </button>
      </div>
    </aside>
  );
};
