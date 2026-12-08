import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { PROJECT_TYPES } from '../types/nanto';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (title: string, kind: string) => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<string>('Novela');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTitle('');
      setKind('Novela');
      setError('');
      const timer = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(timer);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Escribe un título para tu proyecto.');
      inputRef.current?.focus();
      return;
    }
    onCreate(trimmed, kind);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between">
          <h2
            id="new-project-modal-title"
            className="font-headline text-2xl font-medium"
          >
            Crear nuevo proyecto
          </h2>
          <button
            type="button"
            aria-label="Cerrar modal"
            onClick={onClose}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-light-on-surface dark:text-dark-on-surface">
            Título de la obra
          </span>
          <input
            ref={inputRef}
            type="text"
            maxLength={120}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="Ej. El faro de los espejos"
            className="w-full rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
          />
          {error && (
            <span className="text-xs text-red-600 dark:text-red-400" role="alert">
              {error}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-light-on-surface dark:text-dark-on-surface">
            Categoría
          </span>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="w-full rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
          >
            {PROJECT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-light-surface-container-high dark:bg-dark-surface-container-high text-sm font-medium hover:opacity-90 transition-opacity"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-sm font-medium hover:opacity-90 transition-opacity"
          >
            Crear proyecto
          </button>
        </div>
      </form>
    </div>
  );
};
