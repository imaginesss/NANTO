import React from 'react';
import {
  BookOpen,
  CalendarRange,
  CheckCircle2,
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
import { SectionId, UserProfile } from '../types/nanto';

export interface SidebarProps {
  activeSection: SectionId;
  collapsed?: boolean;
  theme?: 'light' | 'dark';
  profile?: UserProfile;
  saveStatus?: string;
  isSignedIn?: boolean;
  isOnline?: boolean;
  isArchivedOldBook?: boolean;
  authBusy?: boolean;
  onSignIn?: () => void;
  onSyncNow?: () => void;
  onNavigate: (section: SectionId) => void;
  onToggleCollapse?: () => void;
  onToggleTheme?: () => void;
  onOpenNewProject: () => void;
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

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  collapsed = false,
  theme = 'dark',
  profile,
  saveStatus = 'Guardado en la nube',
  isSignedIn = true,
  isOnline = true,
  isArchivedOldBook = false,
  authBusy = false,
  onSignIn,
  onSyncNow,
  onNavigate,
  onToggleCollapse,
  onToggleTheme,
  onOpenNewProject,
}) => {
  const displayName = profile?.name?.trim() || 'Joel Martinez';
  const displaySubtitle = isArchivedOldBook
    ? 'Libro viejo · Archivado'
    : profile?.handle?.trim()
      ? profile.handle.trim().startsWith('@')
        ? profile.handle.trim()
        : `@${profile.handle.trim()}`
      : isSignedIn
        ? 'Cuenta en la nube'
        : 'Modo local';

  const statusText = !isOnline
    ? 'Sin conexión · Local'
    : saveStatus || 'Guardado en la nube';

  const isSyncingNow =
    authBusy || statusText.toLowerCase().includes('sincroniz');

  return (
    <aside
      aria-label="Navegación principal de NANTO"
      className={`hidden lg:flex flex-col justify-between shrink-0 h-screen sticky top-0 border-r border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface transition-all duration-200 select-none ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Superior: marca, botón Nueva obra y secciones */}
      <div className="flex flex-col min-h-0 flex-1">
        {/* Cabecera de marca */}
        <div
          className={`h-16 px-3.5 flex items-center border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 shrink-0 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => onNavigate('inicio')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <img
              src={`${import.meta.env.BASE_URL}nanto-logo.png`}
              alt="NANTO"
              className="w-9 h-9 rounded-xl object-contain bg-light-surface dark:bg-dark-surface border border-accent-gold/30 p-0.5 shrink-0"
            />
            {!collapsed && (
              <span className="font-headline text-lg font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface truncate">
                NANTO
              </span>
            )}
          </button>

          {!collapsed && onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Colapsar barra lateral"
              title="Colapsar barra lateral"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Botón expandido cuando está colapsado */}
        {collapsed && onToggleCollapse && (
          <div className="px-3 pt-2.5 flex justify-center shrink-0">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expandir barra lateral"
              title="Expandir barra lateral"
              className="w-9 h-8 rounded-lg inline-flex items-center justify-center border border-light-outline-variant/65 dark:border-dark-outline-variant/65 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Acción principal: Nueva obra */}
        <div className="p-3 shrink-0">
          <button
            type="button"
            onClick={onOpenNewProject}
            title="Nueva obra"
            aria-label="Nueva obra"
            className={`w-full py-2.5 rounded-xl bg-accent-gold text-light-on-primary-container font-semibold text-sm shadow-xs hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center ${
              collapsed ? 'justify-center px-0' : 'justify-center gap-2 px-4'
            }`}
          >
            <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
            {!collapsed && <span>Nueva obra</span>}
          </button>
        </div>

        {/* Lista de secciones */}
        <nav
          aria-label="Secciones"
          className="flex-1 overflow-y-auto px-2.5 pb-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`group w-full flex items-center py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  collapsed
                    ? 'justify-center px-2'
                    : 'justify-start gap-3 px-3.5'
                } ${
                  isActive
                    ? 'bg-accent-gold/15 text-accent-gold border border-accent-gold/30'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? 'text-accent-gold'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:text-accent-gold'
                  }`}
                />
                {!collapsed && (
                  <span className="truncate leading-none">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Inferior: sincronización, tema y perfil */}
      <div className="border-t border-light-outline-variant/65 dark:border-dark-outline-variant/65 p-3 flex flex-col gap-2 shrink-0 bg-light-surface-container/45 dark:bg-dark-surface-container/45">
        {!collapsed ? (
          <>
            {/* Estado de guardado / nube */}
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-light-surface/80 dark:bg-dark-surface/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/50">
              <div className="flex items-center gap-2 min-w-0">
                {!isOnline ? (
                  <CloudOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                ) : isSignedIn ? (
                  <Cloud className="w-3.5 h-3.5 text-accent-gold shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-accent-gold shrink-0" />
                )}
                <span className="text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {statusText}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {onSyncNow && isSignedIn && (
                  <button
                    type="button"
                    onClick={onSyncNow}
                    disabled={isSyncingNow || !isOnline}
                    aria-label="Sincronizar ahora"
                    title="Sincronizar ahora"
                    className="p-1.5 rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-accent-gold hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-45 transition-colors"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        isSyncingNow ? 'animate-spin text-accent-gold' : ''
                      }`}
                    />
                  </button>
                )}

                {onToggleTheme && (
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={
                      theme === 'dark'
                        ? 'Cambiar a tema claro'
                        : 'Cambiar a tema oscuro'
                    }
                    title={
                      theme === 'dark'
                        ? 'Cambiar a tema claro'
                        : 'Cambiar a tema oscuro'
                    }
                    className="p-1.5 rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-accent-gold hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors"
                  >
                    {theme === 'dark' ? (
                      <Sun className="w-3.5 h-3.5" />
                    ) : (
                      <Moon className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Tarjeta de usuario o botón de acceso */}
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => onNavigate('perfil')}
                className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors text-left min-w-0"
              >
                <span className="w-9 h-9 rounded-full overflow-hidden border border-accent-gold/45 bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center shrink-0">
                  {profile?.avatar ? (
                    <img
                      src={profile.avatar}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-4 h-4 text-accent-gold" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                    {displayName}
                  </div>
                  <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {displaySubtitle}
                  </div>
                </div>
              </button>
            ) : (
              onSignIn && (
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={authBusy || !isOnline}
                  className="w-full py-2 px-3 rounded-xl border border-accent-gold/50 bg-accent-gold/10 text-accent-gold text-xs font-semibold hover:bg-accent-gold/20 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>Iniciar sesión en la nube</span>
                </button>
              )
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-2">
            {onSyncNow && isSignedIn && (
              <button
                type="button"
                onClick={onSyncNow}
                disabled={isSyncingNow || !isOnline}
                aria-label="Sincronizar ahora"
                title={statusText}
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant hover:text-accent-gold disabled:opacity-45"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    isSyncingNow ? 'animate-spin text-accent-gold' : ''
                  }`}
                />
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('perfil')}
              title={displayName}
              aria-label={displayName}
              className="w-9 h-9 rounded-full overflow-hidden border border-accent-gold/45 bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center"
            >
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <BookOpen className="w-4 h-4 text-accent-gold" />
              )}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
