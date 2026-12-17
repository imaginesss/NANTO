import React, { useState } from 'react';
import {
  BookOpen,
  CalendarRange,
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

interface SidebarProps {
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  onCreateWork: () => void;
  onSyncCloud?: () => void;
  isSyncing?: boolean;
  syncStatusLabel?: string;
  userName?: string;
  userSubtitle?: string;
  avatarUrl?: string;
  logoUrl?: string;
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
  onSelectSection,
  onCreateWork,
  onSyncCloud,
  isSyncing = false,
  syncStatusLabel = 'Guardado en la nube',
  userName = 'Joel Martinez',
  userSubtitle = 'Cuenta en la nube',
  avatarUrl,
  logoUrl,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      aria-label="Navegación principal de NANTO"
      className={`${
        collapsed ? 'w-20' : 'w-64'
      } shrink-0 h-screen sticky top-0 flex flex-col justify-between border-r border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface transition-all duration-200 select-none`}
    >
      {/* Parte superior: cabecera + botón principal + navegación */}
      <div className="flex flex-col min-h-0 flex-1">
        {/* Cabecera de marca */}
        <div
          className={`h-16 px-4 flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          } border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 shrink-0`}
        >
          <button
            type="button"
            onClick={() => onSelectSection('inicio')}
            className="flex items-center gap-2.5 min-w-0 text-left group"
          >
            <span className="w-9 h-9 rounded-xl bg-accent-gold/15 border border-accent-gold/35 text-accent-gold inline-flex items-center justify-center shrink-0 overflow-hidden">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="NANTO"
                  className="w-full h-full object-cover"
                />
              ) : (
                <BookOpen className="w-4 h-4" />
              )}
            </span>

            {!collapsed && (
              <span className="font-headline text-lg font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface truncate">
                NANTO
              </span>
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Colapsar menú lateral"
              title="Colapsar menú"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="px-3 pt-2.5 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expandir menú lateral"
              title="Expandir menú"
              className="w-9 h-8 rounded-lg inline-flex items-center justify-center border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Acción principal: Nueva obra */}
        <div className="p-3.5 shrink-0">
          <button
            type="button"
            onClick={onCreateWork}
            title="Nueva obra"
            aria-label="Nueva obra"
            className={`w-full ${
              collapsed ? 'px-0 justify-center' : 'px-4 justify-center gap-2'
            } py-2.5 rounded-xl bg-accent-gold text-light-on-primary-container font-semibold text-sm shadow-sm hover:brightness-105 active:scale-[0.99] transition-all inline-flex items-center`}
          >
            <Plus className="w-4 h-4 stroke-[2.4] shrink-0" />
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
                onClick={() => onSelectSection(item.id)}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`group w-full flex items-center ${
                  collapsed ? 'justify-center px-2' : 'justify-start gap-3 px-3.5'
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
                {!collapsed && (
                  <span className="truncate leading-none">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Pie inferior: nube + perfil */}
      <div className="border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-3 flex flex-col gap-2.5 shrink-0 bg-light-surface-container/50 dark:bg-dark-surface-container/50">
        {!collapsed ? (
          <>
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-light-surface/70 dark:bg-dark-surface/70 border border-light-outline-variant/45 dark:border-dark-outline-variant/45">
              <div className="flex items-center gap-2 min-w-0">
                <Cloud className="w-3.5 h-3.5 text-accent-gold shrink-0" />
                <span className="text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {syncStatusLabel}
                </span>
              </div>
              {onSyncCloud && (
                <button
                  type="button"
                  onClick={onSyncCloud}
                  disabled={isSyncing}
                  aria-label="Sincronizar ahora"
                  title="Sincronizar ahora"
                  className="p-1 rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-accent-gold hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-50 transition-colors shrink-0"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-accent-gold' : ''}`}
                  />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelectSection('perfil')}
              className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors text-left min-w-0"
            >
              <span className="w-9 h-9 rounded-full overflow-hidden border border-accent-gold/40 bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center shrink-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={userName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-4 h-4 text-accent-gold" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                  {userName}
                </div>
                <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {userSubtitle}
                </div>
              </div>
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2">
            {onSyncCloud && (
              <button
                type="button"
                onClick={onSyncCloud}
                disabled={isSyncing}
                aria-label="Sincronizar ahora"
                title={syncStatusLabel}
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center border border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-light-on-surface-variant hover:text-accent-gold"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-accent-gold' : ''}`}
                />
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectSection('perfil')}
              title={userName}
              aria-label={userName}
              className="w-9 h-9 rounded-full overflow-hidden border border-accent-gold/40 bg-light-surface-container-high dark:bg-dark-surface-container-high inline-flex items-center justify-center"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={userName}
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
