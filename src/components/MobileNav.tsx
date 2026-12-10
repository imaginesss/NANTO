import React from 'react';
import {
  CalendarRange,
  Compass,
  Feather,
  Globe,
  Home,
  Library,
  Menu,
  Plus,
  Settings,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { SectionId } from '../types/nanto';

interface MobileNavProps {
  activeSection: SectionId;
  moreOpen: boolean;
  hiddenForKeyboard: boolean;
  onNavigate: (section: SectionId) => void;
  onOpenMore: () => void;
  onCloseMore: () => void;
  onOpenNewProject: () => void;
}

const MORE_ITEMS: Array<{
  id: SectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'ia', label: 'Centro de IA', icon: Sparkles },
  { id: 'personajes', label: 'Personajes', icon: Users },
  { id: 'universos', label: 'Universos', icon: Globe },
  { id: 'planificacion', label: 'Planificación', icon: CalendarRange },
  { id: 'comunidad', label: 'Comunidad', icon: Compass },
  { id: 'perfil', label: 'Perfil', icon: User },
  { id: 'configuracion', label: 'Ajustes', icon: Settings },
];

export const MobileNav: React.FC<MobileNavProps> = ({
  activeSection,
  moreOpen,
  hiddenForKeyboard,
  onNavigate,
  onOpenMore,
  onCloseMore,
  onOpenNewProject,
}) => {
  const isMoreActive = MORE_ITEMS.some((item) => item.id === activeSection);

  return (
    <>
      {/* Hoja inferior "Más" limpia con salida visible */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] flex items-end lg:hidden"
          onClick={onCloseMore}
          role="dialog"
          aria-modal="true"
          aria-label="Más secciones"
        >
          <div
            className="w-full rounded-t-3xl bg-light-surface-container-low dark:bg-dark-surface-container-low border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 p-6 flex flex-col gap-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="font-title text-base font-semibold block">
                  Más secciones
                </span>
                <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Explora herramientas y ajustes
                </span>
              </div>
              <button
                type="button"
                aria-label="Cerrar menú"
                onClick={onCloseMore}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs font-medium hover:border-accent-gold transition-colors"
              >
                <X className="w-4 h-4" />
                <span>Salir</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 pb-2">
              {MORE_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = activeSection === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onNavigate(id);
                      onCloseMore();
                    }}
                    className={`p-3.5 rounded-2xl flex flex-col items-center gap-2 border text-xs font-medium transition-all ${
                      active
                        ? 'bg-accent-gold/18 border-accent-gold text-light-on-surface dark:text-dark-on-surface shadow-2xs'
                        : 'bg-light-surface dark:bg-dark-surface border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-accent-gold/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate max-w-full">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Barra inferior flotante limpia y ligera */}
      {!hiddenForKeyboard && (
        <nav
          aria-label="Navegación móvil"
          className="lg:hidden fixed bottom-3 inset-x-3 z-30 h-15 rounded-full bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border border-light-outline-variant/60 dark:border-dark-outline-variant/60 grid grid-cols-5 items-center px-2 shadow-sm"
        >
          <button
            type="button"
            aria-current={activeSection === 'inicio' ? 'page' : undefined}
            onClick={() => onNavigate('inicio')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium h-11 mx-0.5 rounded-full transition-colors ${
              activeSection === 'inicio'
                ? 'bg-accent-gold/18 text-light-on-surface dark:text-dark-on-surface font-semibold'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Inicio</span>
          </button>

          <button
            type="button"
            aria-current={activeSection === 'biblioteca' ? 'page' : undefined}
            onClick={() => onNavigate('biblioteca')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium h-11 mx-0.5 rounded-full transition-colors ${
              activeSection === 'biblioteca'
                ? 'bg-accent-gold/18 text-light-on-surface dark:text-dark-on-surface font-semibold'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Library className="w-4 h-4" />
            <span>Biblioteca</span>
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              aria-label="Nueva obra"
              onClick={onOpenNewProject}
              className="w-12 h-12 -mt-4 rounded-full bg-accent-gold text-light-on-primary-container inline-flex items-center justify-center shadow-sm hover:opacity-95 transition-opacity"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>

          <button
            type="button"
            aria-current={activeSection === 'editor' ? 'page' : undefined}
            onClick={() => onNavigate('editor')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium h-11 mx-0.5 rounded-full transition-colors ${
              activeSection === 'editor'
                ? 'bg-accent-gold/18 text-light-on-surface dark:text-dark-on-surface font-semibold'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Feather className="w-4 h-4" />
            <span>Editor</span>
          </button>

          <button
            type="button"
            onClick={onOpenMore}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium h-11 mx-0.5 rounded-full transition-colors ${
              isMoreActive || moreOpen
                ? 'bg-accent-gold/18 text-light-on-surface dark:text-dark-on-surface font-semibold'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            <Menu className="w-4 h-4" />
            <span>Más</span>
          </button>
        </nav>
      )}
    </>
  );
};
