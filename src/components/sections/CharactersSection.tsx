import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Plus, Search, Sparkles, X } from 'lucide-react';
import {
  CHARACTER_ASPECTS,
  CHARACTER_ORIGINS,
  CHARACTER_PRONOUNS,
  CHARACTER_ROLES,
  CharacterItem,
  NANTO_COLORS,
} from '../../types/nanto';
import { pickAndResizeImage } from '../../lib/nantoUtils';

interface CharactersSectionProps {
  characters: CharacterItem[];
  projects?: Array<{ t: string }>;
  focusName?: string | null;
  onClearFocus?: () => void;
  onChange: (next: CharacterItem[]) => void;
}

interface CharacterTemplate {
  id: string;
  label: string;
  summary: string;
  rol: string;
  color: string;
  aspects: string[];
  hints?: Record<string, string>;
}

const CHARACTER_TEMPLATES: CharacterTemplate[] = [
  {
    id: 'protagonista',
    label: 'Protagonista',
    summary: 'Arco completo, meta principal, herida y evolución.',
    rol: 'Protagonista',
    color: '#D8C56A',
    aspects: [
      'Edad',
      'Motivación',
      'Debilidad',
      'Habilidades',
      'Miedo',
      'Secreto',
      'Evolución',
      'Obra',
    ],
  },
  {
    id: 'antagonista',
    label: 'Antagonista',
    summary: 'Fuerza opositora con filosofía propia y punto ciego.',
    rol: 'Antagonista',
    color: '#D98C8C',
    aspects: [
      'Edad',
      'Motivación',
      'Filosofía',
      'Habilidades',
      'Debilidad',
      'Historia',
      'Secreto',
      'Relaciones',
      'Obra',
    ],
  },
  {
    id: 'mentor',
    label: 'Mentor',
    summary: 'Guía con pasado marcado, sabiduría y lección clave.',
    rol: 'Aliado',
    color: '#7FB8A4',
    aspects: [
      'Edad',
      'Historia',
      'Lección clave',
      'Habilidades',
      'Debilidad',
      'Secreto',
      'Obra',
    ],
  },
  {
    id: 'romance',
    label: 'Interés amoroso',
    summary: 'Vínculo emocional, química, vulnerabilidad y tensión.',
    rol: 'Interés amoroso',
    color: '#9C8FD6',
    aspects: [
      'Edad',
      'Apariencia',
      'Personalidad',
      'Motivación',
      'Miedo',
      'Dinámica',
      'Relaciones',
      'Obra',
    ],
  },
  {
    id: 'secundario',
    label: 'Secundario',
    summary: 'Ficha ágil enfocada en personalidad y función narrativa.',
    rol: 'Secundario',
    color: '#8AAFD9',
    aspects: ['Edad', 'Personalidad', 'Motivación', 'Función en la trama', 'Obra'],
  },
];

const SKIP_ASPECTS = new Set([
  'Nombre',
  'Nombre estilizado',
  'Alias',
  'Frase',
  'Descripción',
]);

export const CharactersSection: React.FC<CharactersSectionProps> = ({
  characters,
  focusName,
  onClearFocus,
  onChange,
}) => {
  const [editingIndex, setEditingIndex] = useState<number | 'new' | null>(null);
  const [draft, setDraft] = useState<CharacterItem | null>(null);
  const [activeTemplateLabel, setActiveTemplateLabel] = useState<string | null>(
    null
  );
  const [showTemplates, setShowTemplates] = useState(false);
  const [customAspect, setCustomAspect] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');

  // Abrir ficha automáticamente cuando se llega desde Conexiones («Abrir ficha»)
  useEffect(() => {
    if (!focusName) return;
    const normalized = focusName.trim().toLowerCase();
    const idx = characters.findIndex((c) => {
      const n1 = (c.v.Nombre || '').trim().toLowerCase();
      const n2 = (c.v['Nombre estilizado'] || '').trim().toLowerCase();
      return n1 === normalized || n2 === normalized;
    });
    if (idx >= 0) {
      setDraft(JSON.parse(JSON.stringify(characters[idx])));
      setEditingIndex(idx);
      setActiveTemplateLabel(null);
      setShowTemplates(false);
      setError('');
      setConfirmDelete(false);
    }
    onClearFocus?.();
  }, [focusName, characters, onClearFocus]);

  const openNewBlank = () => {
    setDraft({ on: [], v: {}, color: NANTO_COLORS[0] });
    setEditingIndex('new');
    setActiveTemplateLabel(null);
    setShowTemplates(false);
    setCustomAspect('');
    setError('');
    setConfirmDelete(false);
  };

  const openFromTemplate = (tpl: CharacterTemplate) => {
    setDraft({
      on: [...tpl.aspects],
      v: {},
      rol: tpl.rol,
      origen: 'Original',
      color: tpl.color,
    });
    setEditingIndex('new');
    setActiveTemplateLabel(tpl.label);
    setShowTemplates(false);
    setCustomAspect('');
    setError('');
    setConfirmDelete(false);
  };

  const applyTemplateToDraft = (tpl: CharacterTemplate) => {
    if (!draft) return;
    const mergedAspects = Array.from(new Set([...draft.on, ...tpl.aspects]));
    setDraft({
      ...draft,
      rol: draft.rol || tpl.rol,
      color: draft.color || tpl.color,
      on: mergedAspects,
    });
    setActiveTemplateLabel(tpl.label);
  };

  const openEdit = (index: number) => {
    const source = characters[index];
    setDraft(JSON.parse(JSON.stringify(source)));
    setEditingIndex(index);
    setActiveTemplateLabel(null);
    setShowTemplates(false);
    setCustomAspect('');
    setError('');
    setConfirmDelete(false);
  };

  const duplicateCharacter = (index: number, openCopy = false) => {
    const source = characters[index];
    if (!source) return;
    const copy: CharacterItem = JSON.parse(JSON.stringify(source));
    const baseName = (copy.v.Nombre || 'Personaje').trim();
    copy.v.Nombre = `${baseName} (copia)`;
    if (copy.v['Nombre estilizado']) {
      copy.v['Nombre estilizado'] = `${copy.v['Nombre estilizado'].trim()} (copia)`;
    }
    const next = [...characters];
    next.splice(index + 1, 0, copy);
    onChange(next);
    if (openCopy) {
      setDraft(JSON.parse(JSON.stringify(copy)));
      setEditingIndex(index + 1);
      setActiveTemplateLabel(null);
      setConfirmDelete(false);
    }
  };

  const closeForm = () => {
    setEditingIndex(null);
    setDraft(null);
    setActiveTemplateLabel(null);
    setError('');
    setConfirmDelete(false);
  };

  const saveDraft = () => {
    if (!draft) return;
    if (!(draft.v.Nombre || '').trim()) {
      setError('Escribe un nombre para guardar.');
      return;
    }
    if (editingIndex === 'new') {
      onChange([...characters, draft]);
    } else if (typeof editingIndex === 'number') {
      const next = [...characters];
      next[editingIndex] = draft;
      onChange(next);
    }
    closeForm();
  };

  const toggleAspect = (key: string) => {
    if (!draft) return;
    const exists = draft.on.includes(key);
    setDraft({
      ...draft,
      on: exists ? draft.on.filter((k) => k !== key) : [...draft.on, key],
    });
  };

  const availableRoles = useMemo(() => {
    const set = new Set<string>();
    characters.forEach((c) => {
      if (c.rol?.trim()) set.add(c.rol.trim());
    });
    return Array.from(set);
  }, [characters]);

  const filteredCharacters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return characters
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        if (roleFilter !== 'ALL' && (item.rol || '') !== roleFilter) {
          return false;
        }
        if (!q) return true;
        const hay = [
          item.v.Nombre,
          item.v['Nombre estilizado'],
          item.v.Alias,
          item.rol,
          item.v.Obra,
          item.v['Descripción'],
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
  }, [characters, search, roleFilter]);

  const renderAvatar = (item: CharacterItem, sizeClass: string) => (
    <div
      style={{
        backgroundColor: item.color || '#D8C56A',
        backgroundImage: item.img ? `url(${item.img})` : undefined,
      }}
      className={`${sizeClass} shrink-0 rounded-full flex items-center justify-center text-2xl font-headline font-semibold text-black bg-cover bg-center border border-black/10`}
    >
      {!item.img && (item.v.Nombre || '?')[0].toUpperCase()}
    </div>
  );

  if (draft && editingIndex !== null) {
    const allAspects = Array.from(
      new Set([...CHARACTER_ASPECTS, ...draft.on])
    ).filter((k) => !SKIP_ASPECTS.has(k));
    const activeExtra = draft.on.filter((k) => !SKIP_ASPECTS.has(k));

    return (
      <div className="max-w-2xl w-full mx-auto flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={closeForm}
            className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-sm"
          >
            ← Volver
          </button>
          <div className="flex items-center gap-2">
            {typeof editingIndex === 'number' && (
              <button
                type="button"
                onClick={() => duplicateCharacter(editingIndex, true)}
                title="Duplicar esta ficha"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicar
              </button>
            )}
            <button
              type="button"
              onClick={saveDraft}
              className="px-5 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
            >
              Guardar
            </button>
          </div>
        </div>

        {/* Aplicar plantilla rápida sin borrar lo ya escrito */}
        <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-3.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-accent-gold" />
              {activeTemplateLabel
                ? `Plantilla activa: ${activeTemplateLabel}`
                : 'Añadir aspectos desde plantilla'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CHARACTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplateToDraft(tpl)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs hover:border-accent-gold transition-colors"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: tpl.color }}
                />
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        {/* Avatar */}
        <div className="flex flex-col items-center gap-2 py-2">
          {renderAvatar(draft, 'w-28 h-28')}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                pickAndResizeImage(
                  { maxSize: 240, square: true, quality: 0.8 },
                  (src) => setDraft({ ...draft, img: src })
                )
              }
              className="px-4 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
            >
              {draft.img ? 'Cambiar foto' : 'Agregar foto'}
            </button>
            {draft.img && (
              <button
                type="button"
                onClick={() => setDraft({ ...draft, img: undefined })}
                className="text-xs underline opacity-70"
              >
                Quitar
              </button>
            )}
          </div>
        </div>

        {/* Campos principales */}
        {(
          [
            ['Nombre (obligatorio)', 'Nombre', ''],
            ['Nombre estilizado', 'Nombre estilizado', 'Así aparece en su ficha'],
            ['Alias o apodo', 'Alias', ''],
            ['Frase que lo define', 'Frase', ''],
          ] as Array<[string, string, string]>
        ).map(([label, key, help]) => (
          <div key={key} className="flex flex-col gap-1">
            <input
              type="text"
              aria-label={label}
              placeholder={label}
              value={draft.v[key] || ''}
              onChange={(e) => {
                setDraft({
                  ...draft,
                  v: { ...draft.v, [key]: e.target.value },
                });
                if (key === 'Nombre' && error) setError('');
              }}
              className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-4 py-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
            {help && (
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant px-1">
                {help}
              </span>
            )}
          </div>
        ))}

        {/* Rol */}
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Rol</h3>
          <div className="flex flex-wrap gap-2">
            {CHARACTER_ROLES.map((rol) => {
              const selected = draft.rol === rol;
              return (
                <button
                  key={rol}
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, rol: selected ? '' : rol })
                  }
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'border border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  {rol}
                </button>
              );
            })}
          </div>
        </div>

        {/* Origen */}
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Origen</h3>
          <div className="flex flex-wrap gap-2">
            {CHARACTER_ORIGINS.map((origen) => {
              const selected = draft.origen === origen;
              return (
                <button
                  key={origen}
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, origen: selected ? '' : origen })
                  }
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'border border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  {origen}
                </button>
              );
            })}
          </div>
        </div>

        {/* Color */}
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Color</h3>
          <div className="flex gap-3">
            {NANTO_COLORS.map((color, n) => (
              <button
                key={color}
                type="button"
                aria-label={`Color ${n + 1}`}
                onClick={() => setDraft({ ...draft, color })}
                style={{ backgroundColor: color }}
                className={`w-9 h-9 rounded-full transition-transform ${
                  (draft.color || NANTO_COLORS[0]) === color
                    ? 'ring-2 ring-offset-2 ring-light-on-surface dark:ring-white dark:ring-offset-black scale-105'
                    : ''
                }`}
              />
            ))}
          </div>
        </div>

        {/* Pronombres */}
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Pronombres</h3>
          <div className="flex flex-wrap gap-2">
            {CHARACTER_PRONOUNS.map((pron) => {
              const selected = draft.pron === pron;
              return (
                <button
                  key={pron}
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, pron: selected ? '' : pron })
                  }
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'border border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  {pron}
                </button>
              );
            })}
          </div>
          {draft.pron === 'Personalizado' && (
            <input
              type="text"
              placeholder="Tus pronombres"
              value={draft.v.Pronombres || ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  v: { ...draft.v, Pronombres: e.target.value },
                })
              }
              className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-4 py-2.5 text-sm"
            />
          )}
        </div>

        {/* Descripción */}
        <div className="flex flex-col gap-1">
          <textarea
            rows={4}
            placeholder="Descripción"
            aria-label="Descripción"
            value={draft.v['Descripción'] || ''}
            onChange={(e) =>
              setDraft({
                ...draft,
                v: { ...draft.v, ['Descripción']: e.target.value },
              })
            }
            className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-4 py-3 text-sm"
          />
          <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant px-1">
            Cómo es y qué quiere
          </span>
        </div>

        {/* Más aspectos */}
        <div className="flex flex-col gap-2.5 pt-2">
          <h3 className="text-sm font-medium">Más aspectos (elige los tuyos)</h3>
          <div className="flex flex-wrap gap-2">
            {allAspects.map((aspect) => {
              const active = draft.on.includes(aspect);
              return (
                <button
                  key={aspect}
                  type="button"
                  onClick={() => toggleAspect(aspect)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? 'bg-accent-gold text-light-on-primary-container'
                      : 'border border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  {aspect}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={customAspect}
              onChange={(e) => setCustomAspect(e.target.value)}
              placeholder="Inventa un aspecto"
              className="flex-1 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                const k = customAspect.trim();
                if (!k) return;
                if (!draft.on.includes(k)) {
                  setDraft({ ...draft, on: [...draft.on, k] });
                }
                setCustomAspect('');
              }}
              className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium"
            >
              Añadir
            </button>
          </div>
        </div>

        {activeExtra.map((aspect) => (
          <label key={aspect} className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{aspect}</span>
            <textarea
              rows={2}
              value={draft.v[aspect] || ''}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  v: { ...draft.v, [aspect]: e.target.value },
                })
              }
              className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-sm"
            />
          </label>
        ))}

        {error && (
          <p
            role="alert"
            className="text-center text-sm text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col items-center gap-3 pt-2 pb-6">
          <button
            type="button"
            onClick={saveDraft}
            className="w-full py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-sm font-medium"
          >
            Guardar personaje
          </button>
          {typeof editingIndex === 'number' ? (
            <button
              type="button"
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                onChange(characters.filter((_, i) => i !== editingIndex));
                closeForm();
              }}
              onBlur={() => setConfirmDelete(false)}
              className="text-xs underline text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              {confirmDelete
                ? 'Toca otra vez para eliminar'
                : 'Eliminar personaje'}
            </button>
          ) : (
            <button
              type="button"
              onClick={closeForm}
              className="text-xs underline text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Cancelar
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-3xl sm:text-4xl font-medium">
            Personajes
          </h1>
          <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {characters.length}{' '}
            {characters.length === 1 ? 'ficha' : 'fichas'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:border-accent-gold transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent-gold" />
            Plantillas
          </button>
          <button
            type="button"
            onClick={openNewBlank}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Añadir
          </button>
        </div>
      </div>

      {/* Selector de plantillas rápidas */}
      {(showTemplates || characters.length === 0) && (
        <section className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-sm font-semibold">
                Empezar con una plantilla
              </h2>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Preconfigura rol, color y aspectos narrativos editables.
              </p>
            </div>
            {characters.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTemplates(false)}
                aria-label="Ocultar plantillas"
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {CHARACTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => openFromTemplate(tpl)}
                className="p-3.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-black/40 text-left hover:border-accent-gold transition-colors flex flex-col gap-1"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: tpl.color }}
                  />
                  <span className="font-headline text-lg font-medium">
                    {tpl.label}
                  </span>
                </div>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {tpl.summary}
                </p>
                <span className="text-[11px] font-mono tabular-nums text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 pt-1">
                  {tpl.aspects.length} aspectos incluidos
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={openNewBlank}
              className="p-3.5 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-left hover:border-accent-gold transition-colors flex flex-col justify-center gap-1"
            >
              <span className="font-headline text-lg font-medium">
                Ficha en blanco
              </span>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Elige cada aspecto manualmente desde cero.
              </p>
            </button>
          </div>
        </section>
      )}

      {/* Búsqueda y filtro por rol */}
      {characters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, alias, obra o descripción…"
              className="w-full rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant pl-9 pr-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
          </div>
          {availableRoles.length > 0 && (
            <select
              aria-label="Filtrar por rol"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-xs font-medium"
            >
              <option value="ALL">Todos los roles</option>
              {availableRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Listado */}
      {characters.length > 0 && filteredCharacters.length === 0 ? (
        <div className="p-6 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-center text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Ningún personaje coincide con tu búsqueda.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredCharacters.map(({ item, idx }) => (
            <div
              key={idx}
              className="flex items-center gap-3 p-3.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-accent-gold transition-colors"
            >
              <button
                type="button"
                onClick={() => openEdit(idx)}
                className="flex items-center gap-4 min-w-0 flex-1 text-left"
              >
                {renderAvatar(item, 'w-14 h-14')}
                <div className="min-w-0 flex-1">
                  <div className="font-headline text-xl font-medium truncate">
                    {item.v['Nombre estilizado'] || item.v.Nombre || 'Sin nombre'}
                  </div>
                  <div className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {[item.rol || 'Sin rol', item.origen, item.v.Obra]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                  {item.v.Frase && (
                    <div className="text-xs italic text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 truncate mt-0.5">
                      “{item.v.Frase}”
                    </div>
                  )}
                </div>
              </button>
              <button
                type="button"
                onClick={() => duplicateCharacter(idx, false)}
                title="Duplicar personaje"
                aria-label={`Duplicar ${item.v.Nombre || 'personaje'}`}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high shrink-0"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
