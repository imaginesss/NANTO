import React, { useState } from 'react';
import { PlanTuple, WorldTuple } from '../../types/nanto';

interface TupleCardsProps {
  title: string;
  subtitle: string;
  fields: [string, string, string, string];
  items: Array<[string, string, string, string]>;
  sortByMoment?: boolean;
  onChange: (next: Array<[string, string, string, string]>) => void;
}

const TupleCardsSection: React.FC<TupleCardsProps> = ({
  title,
  subtitle,
  fields,
  items,
  sortByMoment = false,
  onChange,
}) => {
  const [confirmIdx, setConfirmIdx] = useState<number | null>(null);

  const indexed = items.map((item, origIndex) => ({ item, origIndex }));
  if (sortByMoment) {
    indexed.sort((a, b) =>
      (a.item[1] || '').localeCompare(b.item[1] || '', 'es', { numeric: true })
    );
  }

  const updateCell = (origIndex: number, col: number, value: string) => {
    const next = items.map((row, idx) => {
      if (idx !== origIndex) return row;
      const copy: [string, string, string, string] = [...row];
      copy[col] = value;
      return copy;
    });
    onChange(next);
  };

  return (
    <div className="max-w-3xl w-full mx-auto flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-3xl sm:text-4xl font-medium">
            {title}
          </h1>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange([...items, ['', '', '', '']])}
          className="px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-sm font-medium shrink-0"
        >
          Añadir
        </button>
      </div>

      {indexed.length === 0 ? (
        <div className="p-8 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-center text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Aún no hay entradas. Pulsa «Añadir» para crear la primera.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {indexed.map(({ item, origIndex }) => (
            <div
              key={origIndex}
              className="p-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3"
            >
              {fields.map((label, col) => (
                <label key={label} className="flex flex-col gap-1 text-sm">
                  <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {label}
                  </span>
                  <textarea
                    rows={col === 2 ? 2 : 1}
                    value={item[col] || ''}
                    onChange={(e) => updateCell(origIndex, col, e.target.value)}
                    className="w-full rounded-lg bg-transparent border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={() => {
                  if (confirmIdx !== origIndex) {
                    setConfirmIdx(origIndex);
                    return;
                  }
                  setConfirmIdx(null);
                  onChange(items.filter((_, i) => i !== origIndex));
                }}
                onBlur={() => {
                  if (confirmIdx === origIndex) setConfirmIdx(null);
                }}
                className="self-start text-xs underline text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                {confirmIdx === origIndex
                  ? 'Toca otra vez para eliminar'
                  : 'Eliminar'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const WorldsSection: React.FC<{
  items: WorldTuple[];
  onChange: (next: WorldTuple[]) => void;
}> = ({ items, onChange }) => (
  <TupleCardsSection
    title="Lugares y mundos"
    subtitle="Ciudades, facciones, reglas y escenarios de tus obras"
    fields={['Nombre', 'Tipo (ciudad, grupo, regla)', 'Descripción', 'Obra']}
    items={items}
    onChange={(next) => onChange(next as WorldTuple[])}
  />
);

export const PlanningSection: React.FC<{
  items: PlanTuple[];
  onChange: (next: PlanTuple[]) => void;
}> = ({ items, onChange }) => (
  <TupleCardsSection
    title="Storycards y línea de tiempo"
    subtitle="Ordenadas automáticamente por momento cronológico"
    fields={['Título', 'Momento (ej. Día 04)', 'Qué pasa', 'Obra']}
    items={items}
    sortByMoment
    onChange={(next) => onChange(next as PlanTuple[])}
  />
);
