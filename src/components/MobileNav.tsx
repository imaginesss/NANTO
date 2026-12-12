import React from 'react';
import {
  BookMarked,
  Feather,
  Home,
  Plus,
  Users,
} from 'lucide-react';
import { SectionId } from '../types/nanto';

export interface MobileNavProps {
  activeSection: SectionId;
  hiddenForKeyboard?: boolean;
  onNavigate: (section: SectionId) => void;
  onOpenNewProject: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  activeSection,
  hiddenForKeyboard = false,
  onNavigate,
  onOpenNewProject,
}) => {
  if (hiddenForKeyboard) return null;

  const navClass = (active: boolean) =>
    `min-w-[3.75rem] py-1.5 px-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
      active
        ? 'text-accent-gold font-semibold'
        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:bg-dark-surface-container-high'
    }`;

  return (
    <nav
      aria-label="Navegación inferior"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 px-2 border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md"
    >
      <ul className="h-full max-w-xl mx-auto flex items-center justify-around">
        <li>
          <button
            type="button"
            onClick={() => onNavigate('inicio')}
            aria-current={activeSection === 'inicio' ? 'page' : undefined}
            className={navClass(activeSection === 'inicio')}
          >
            <Home className="w-5 h-5" strokeWidth={1.9} />
            <span className="text-[10px] leading-tight">Inicio</span>
          </button>
        </li>

        <li>
          <button
            type="button"
            onClick={() => onNavigate('biblioteca')}
            aria-current={activeSection === 'biblioteca' ? 'page' : undefined}
            className={navClass(activeSection === 'biblioteca')}
          >
            <BookMarked className="w-5 h-5" strokeWidth={1.9} />
            <span className="text-[10px] leading-tight">Biblioteca</span>
          </button>
        </li>

        <li>
          <button
            type="button"
            onClick={onOpenNewProject}
            aria-label="Crear proyecto"
            title="Crear proyecto"
            className="w-11 h-11 rounded-2xl bg-accent-gold text-light-on-primary-container inline-flex items-center justify-center shadow-sm active:scale-95 transition-transform"
          >
            <Plus className="w-5 h-5" strokeWidth={2.4} />
          </button>
        </li>

        <li>
          <button
            type="button"
            onClick={() => onNavigate('editor')}
            aria-current={activeSection === 'editor' ? 'page' : undefined}
            className={navClass(activeSection === 'editor')}
          >
            <Feather className="w-5 h-5" strokeWidth={1.9} />
            <span className="text-[10px] leading-tight">Editor</span>
          </button>
        </li>

        <li>
          <button
            type="button"
            onClick={() => onNavigate('comunidad')}
            aria-current={activeSection === 'comunidad' ? 'page' : undefined}
            className={navClass(activeSection === 'comunidad')}
          >
            <Users className="w-5 h-5" strokeWidth={1.9} />
            <span className="text-[10px] leading-tight">Comunidad</span>
          </button>
        </li>
      </ul>
    </nav>
  );
};
