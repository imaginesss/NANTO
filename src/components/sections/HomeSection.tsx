import React from 'react';
import { Paintbrush } from 'lucide-react';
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
  onOpenStudio?: () => void;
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
  onOpenStudio,
  onQuickAddNote,
  onOpenPlanning,
}) => {
  const reversedNotes = [...notes].reverse();
  const pct = goal > 0 ? Math.min(100, Math.round((todayWords / goal) * 100)) : 0;

  return (
    <div className="max-w-3xl w-full mx-auto flex flex-col gap-8 py-1">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className="font-headline text-4xl sm:text-5xl font-normal tracking-tight text-balance">
            Hola, a escribir
          </h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Tu espacio de avance diario y notas rápidas.
          </p>
        </div>

        {onOpenStudio && (
          <button
            type="button"
            onClick={onOpenStudio}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs sm:text-sm font-semibold hover:opacity-90 transition-opacity shrink-0"
          >
            <Paintbrush className="w-4 h-4" />
            <span>Ilustrador</span>
          </button>
        )}
      </header>

      {/* Meta diaria y racha */}
      <section className="p-6 rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-headline text-2xl font-medium tabular-nums">
              {todayWords.toLocaleString('es')}
            </span>
            <span className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              / {goal.toLocaleString('es')} palabras hoy ({pct}%)
            </span>
          </div>

          <span className="text-xs font-medium px-3 py-1 rounded-full bg-accent-gold/15 text-light-on-surface dark:text-dark-on-surface tabular-nums">
            Racha: {streakDays} {streakDays === 1 ? 'día' : 'días'}
          </span>
        </div>

        <progress
          className="nanto-progress w-full"
          max={goal}
          value={Math.min(todayWords, goal)}
        />

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onCycleGoal}
            className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
          >
            Cambiar meta diaria →
          </button>
        </div>
      </section>

      {/* Capítulo reciente */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Capítulo reciente
        </h2>

        {currentProject && currentChapter ? (
          <div className="p-6 sm:p-7 rounded-2xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/70 dark:border-dark-outline-variant/70 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex flex-col gap-1.5 min-w-0">
              <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {currentProject.t || 'Sin título'} · {currentProject.k || 'Novela'}
              </span>
              <h3 className="font-headline text-2xl sm:text-3xl font-medium truncate">
                {currentChapter.t || `Capítulo ${currentChapterIndex + 1}`}
              </h3>
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {countWords(currentChapter.x).toLocaleString('es')} palabras ·{' '}
                {currentChapter.s || 'Borrador'}
              </span>
            </div>

            <button
              type="button"
              onClick={onContinueChapter}
              className="px-6 py-3 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium hover:opacity-90 transition-opacity self-start sm:self-center shrink-0"
            >
              Continuar
            </button>
          </div>
        ) : (
          <div className="p-7 rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-start gap-4">
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              Aún no tienes ninguna obra abierta. Crea una nueva para comenzar tu
              próximo capítulo.
            </p>
            <button
              type="button"
              onClick={onOpenNewProject}
              className="px-6 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Empezar mi primera obra
            </button>
          </div>
        )}
      </section>

      {/* Carrusel de notas rápidas */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Notas rápidas
          </h2>
          {reversedNotes.length > 0 && (
            <button
              type="button"
              onClick={onOpenPlanning}
              className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
            >
              Ver todas
            </button>
          )}
        </div>

        <div className="flex gap-3.5 overflow-x-auto pb-2 no-scrollbar">
          <button
            type="button"
            onClick={onQuickAddNote}
            className="shrink-0 w-32 h-36 rounded-2xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/50 dark:bg-dark-surface-container-low/50 flex flex-col items-center justify-center gap-1 text-sm font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-gold hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
          >
            <span className="text-lg leading-none">+</span>
            <span>Nota</span>
          </button>

          {reversedNotes.map((note, idx) => (
            <button
              key={idx}
              type="button"
              onClick={onOpenPlanning}
              className="shrink-0 w-48 h-36 p-4 rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container-low text-left flex flex-col justify-between overflow-hidden hover:border-accent-gold transition-colors"
            >
              <span className="text-sm font-medium leading-snug line-clamp-4">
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
