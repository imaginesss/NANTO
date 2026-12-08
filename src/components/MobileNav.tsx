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
      {/* Hoja inferior "Más" */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 flex items-end lg:hidden"
          onClick={onCloseMore}
          role="dialog"
          aria-modal="true"
          aria-label="Más secciones"
        >
          <div
            className="w-full rounded-t-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border-t border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-title text-base font-semibold">
                Más secciones
              </span>
              <button
                type="button"
                aria-label="Cerrar menú"
                onClick={onCloseMore}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5 pb-2">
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
                    className={`p-3 rounded-xl flex flex-col items-center gap-1.5 border text-xs font-medium transition-colors ${
                      active
                        ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest border-accent-gold text-light-primary dark:text-dark-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="truncate max-w-full">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Barra inferior flotante equilibrada (5 columnas reales) */}
      {!hiddenForKeyboard && (
        <nav
          aria-label="Navegación móvil"
          className="lg:hidden fixed bottom-3 inset-x-3 z-30 h-14 rounded-full bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-5 items-center px-2 shadow-lg"
        >
          <button
            type="button"
            aria-current={activeSection === 'inicio' ? 'page' : undefined}
            onClick={() => onNavigate('inicio')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium h-full ${
              activeSection === 'inicio'
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Inicio</span>
          </button>

          <button
            type="button"
            aria-current={activeSection === 'biblioteca' ? 'page' : undefined}
            onClick={() => onNavigate('biblioteca')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium h-full ${
              activeSection === 'biblioteca'
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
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
              className="w-12 h-12 -mt-5 rounded-full bg-accent-gold text-light-on-primary-container inline-flex items-center justify-center shadow-md hover:opacity-95 transition-opacity"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>

          <button
            type="button"
            aria-current={activeSection === 'editor' ? 'page' : undefined}
            onClick={() => onNavigate('editor')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium h-full ${
              activeSection === 'editor'
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <Feather className="w-4 h-4" />
            <span>Editor</span>
          </button>

          <button
            type="button"
            onClick={onOpenMore}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium h-full ${
              isMoreActive || moreOpen
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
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
