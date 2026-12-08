import React from 'react';
import { Chapter, PlanTuple, Project } from '../../types/nanto';
import { countWords } from '../../lib/nantoUtils';

interface HomeSectionProps {
  todayWords: number;
  goal: number;
  streakDays: number;
  currentProject: Project | null;
  currentChapter: Chapter | null;
  currentChapterIndex: number;
  notes: PlanTuple[];
  onCycleGoal: () => void;
  onContinueChapter: () => void;
  onOpenNewProject: () => void;
  onQuickAddNote: () => void;
  onOpenPlanning: () => void;
}

export const HomeSection: React.FC<HomeSectionProps> = ({
  todayWords,
  goal,
  streakDays,
  currentProject,
  currentChapter,
  currentChapterIndex,
  notes,
  onCycleGoal,
  onContinueChapter,
  onOpenNewProject,
  onQuickAddNote,
  onOpenPlanning,
}) => {
  const reversedNotes = [...notes].reverse();

  return (
    <div className="max-w-3xl w-full mx-auto flex flex-col gap-6">
      <h1 className="font-headline text-4xl sm:text-5xl font-normal tracking-tight text-balance">
        Hola, a escribir
      </h1>

      {/* Meta diaria y racha */}
      <section className="p-5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-mono tabular-nums">
            {todayWords.toLocaleString('es')} de {goal.toLocaleString('es')}{' '}
            palabras hoy
          </span>
          <span className="font-medium text-light-primary dark:text-accent-gold font-mono tabular-nums">
            Racha: {streakDays} {streakDays === 1 ? 'día' : 'días'}
          </span>
        </div>
        <progress
          className="nanto-progress w-full"
          max={goal}
          value={Math.min(todayWords, goal)}
        />
        <button
          type="button"
          onClick={onCycleGoal}
          className="self-start text-xs underline text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
        >
          Cambiar meta (250 / 500 / 1000 / 2000)
        </button>
      </section>

      {/* Capítulo reciente */}
      <section className="flex flex-col gap-2.5">
        <h2 className="text-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Capítulo reciente
        </h2>
        {currentProject && currentChapter ? (
          <div className="p-6 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {currentProject.t || 'Sin título'} · {currentProject.k || 'Novela'}
              </span>
              <h3 className="font-headline text-2xl sm:text-3xl font-medium truncate">
                {currentChapter.t || `Capítulo ${currentChapterIndex + 1}`}
              </h3>
              <span className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {countWords(currentChapter.x).toLocaleString('es')} palabras ·{' '}
                {currentChapter.s || 'Borrador'}
              </span>
            </div>
            <button
              type="button"
              onClick={onContinueChapter}
              className="px-5 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium hover:opacity-90 transition-opacity self-start sm:self-end shrink-0"
            >
              Continuar
            </button>
          </div>
        ) : (
          <div className="p-6 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-start gap-3">
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Todavía no tienes obras creadas. Empieza un manuscrito nuevo o
              restaura un respaldo en tu Biblioteca.
            </p>
            <button
              type="button"
              onClick={onOpenNewProject}
              className="px-5 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Empezar mi primera obra
            </button>
          </div>
        )}
      </section>

      {/* Carrusel de notas rápidas */}
      <section className="flex flex-col gap-2.5">
        <h2 className="text-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Notas
        </h2>
        <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
          <button
            type="button"
            onClick={onQuickAddNote}
            className="shrink-0 w-32 h-36 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
          >
            + Nota
          </button>
          {reversedNotes.map((note, idx) => (
            <button
              key={idx}
              type="button"
              onClick={onOpenPlanning}
              className="shrink-0 w-44 h-36 p-3.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-left flex flex-col justify-between overflow-hidden hover:border-accent-gold transition-colors"
            >
              <span className="text-sm font-medium line-clamp-4">
                {note[2] || note[0] || 'Nota vacía'}
              </span>
              {(note[1] || note[3]) && (
                <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {[note[1], note[3]].filter(Boolean).join(' · ')}
                </span>
              )}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
