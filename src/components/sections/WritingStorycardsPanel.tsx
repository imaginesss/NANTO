import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Pin,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  CharacterItem,
  NANTO_COLORS,
  PlaceMap,
  Project,
  STORYCARD_LINK_KINDS,
  StorycardLinkKind,
  WorldTuple,
  WritingStorycard,
} from '../../types/nanto';

interface WritingStorycardsPanelProps {
  cards: WritingStorycard[];
  projects: Project[];
  characters: CharacterItem[];
  worlds: WorldTuple[];
  placeMaps?: PlaceMap[];
  /** Si se pasa (ej. desde el Editor), preselecciona la obra activa */
  activeWork?: string;
  /** Capítulo activo opcional para vincular rápidamente como escena */
  activeChapterTitle?: string;
  /** Modo compacto para panel lateral mientras escribes */
  compact?: boolean;
  onChange: (nextCards: WritingStorycard[]) => void;
  onClose?: () => void;
}

const LINK_KIND_MAP = Object.fromEntries(
  STORYCARD_LINK_KINDS.map((k) => [k.id, k])
) as Record<
  StorycardLinkKind,
  (typeof STORYCARD_LINK_KINDS)[number]
>;

export const WritingStorycardsPanel: React.FC<WritingStorycardsPanelProps> = ({
  cards,
  projects,
  characters,
  worlds,
  placeMaps = [],
  activeWork,
  activeChapterTitle,
  compact = false,
  onChange,
  onClose,
}) => {
  const workOptions = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => {
      if (p.t?.trim()) set.add(p.t.trim());
    });
    cards.forEach((c) => {
      if (c.work?.trim()) set.add(c.work.trim());
    });
    return Array.from(set);
  }, [projects, cards]);

  const [selectedWork, setSelectedWork] = useState<string>(
    activeWork?.trim() || ''
  );
  const [kindFilter, setKindFilter] = useState<StorycardLinkKind | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyPinned, setOnlyPinned] = useState(false);

  // Estado de formulario (crear / editar)
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftWork, setDraftWork] = useState<string>(activeWork?.trim() || '');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftKind, setDraftKind] = useState<StorycardLinkKind>('escena');
  const [draftTarget, setDraftTarget] = useState('');
  const [draftCould, setDraftCould] = useState('');
  const [draftCannot, setDraftCannot] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftTagsText, setDraftTagsText] = useState('');
  const [draftColor, setDraftColor] = useState<string>(NANTO_COLORS[0]);
  const [draftPinned, setDraftPinned] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);

  // Obra efectiva para filtrar (en modo compacto sigue a activeWork si no se eligió otra)
  const effectiveFilterWork = compact
    ? selectedWork || activeWork?.trim() || ''
    : selectedWork;

  // Sugerencias dinámicas de linkTarget según historia elegida y tipo de vínculo
  const targetSuggestions = useMemo(() => {
    const w = (draftWork || '').trim().toLowerCase();
    const out = new Set<string>();
    if (!w) return [];

    if (draftKind === 'personaje' || draftKind === 'dialogo') {
      characters.forEach((ch) => {
        const name = (ch.v?.Nombre || '').trim();
        const chWork = (ch.v?.Obra || '').trim().toLowerCase();
        if (name && (!chWork || chWork === w)) out.add(name);
      });
    } else if (draftKind === 'lugar') {
      worlds.forEach((tup) => {
        if (tup[0]?.trim() && (!tup[3]?.trim() || tup[3].trim().toLowerCase() === w)) {
          out.add(tup[0].trim());
        }
      });
      placeMaps.forEach((pm) => {
        if (!pm.work?.trim() || pm.work.trim().toLowerCase() === w) {
          pm.pins.forEach((pin) => {
            if (pin.label?.trim()) out.add(pin.label.trim());
          });
        }
      });
      const proj = projects.find((p) => p.t?.trim().toLowerCase() === w);
      (proj?.w?.Lugares || []).forEach((item) => {
        if (item.n?.trim()) out.add(item.n.trim());
      });
    } else if (draftKind === 'escena') {
      if (activeChapterTitle?.trim()) out.add(activeChapterTitle.trim());
      const proj = projects.find((p) => p.t?.trim().toLowerCase() === w);
      proj?.c.forEach((ch, idx) => {
        out.add(ch.t?.trim() || `Capítulo ${idx + 1}`);
      });
    } else if (draftKind === 'historia' || draftKind === 'trama') {
      const proj = projects.find((p) => p.t?.trim().toLowerCase() === w);
      if (proj?.t?.trim()) out.add(proj.t.trim());
      proj?.c.forEach((ch) => {
        if (ch.act?.trim()) out.add(ch.act.trim());
      });
    }
    return Array.from(out).slice(0, 40);
  }, [draftWork, draftKind, characters, worlds, placeMaps, projects, activeChapterTitle]);

  const visibleCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...cards]
      .filter((c) => {
        if (effectiveFilterWork && c.work.trim() !== effectiveFilterWork) {
          return false;
        }
        if (kindFilter !== 'all' && c.linkKind !== kindFilter) return false;
        if (onlyPinned && !c.pinned) return false;
        if (!q) return true;
        return (
          c.title.toLowerCase().includes(q) ||
          c.work.toLowerCase().includes(q) ||
          (c.linkTarget || '').toLowerCase().includes(q) ||
          c.couldHappen.toLowerCase().includes(q) ||
          c.cannotHappen.toLowerCase().includes(q) ||
          (c.notes || '').toLowerCase().includes(q) ||
          (c.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) {
          return a.pinned ? -1 : 1;
        }
        return (b.updatedAt || '').localeCompare(a.updatedAt || '');
      });
  }, [cards, effectiveFilterWork, kindFilter, onlyPinned, searchQuery]);

  const openNewForm = () => {
    setEditingId(null);
    setDraftWork(effectiveFilterWork || activeWork?.trim() || '');
    setDraftTitle('');
    setDraftKind(activeChapterTitle ? 'escena' : 'idea');
    setDraftTarget(activeChapterTitle || '');
    setDraftCould('');
    setDraftCannot('');
    setDraftNotes('');
    setDraftTagsText('');
    setDraftColor(NANTO_COLORS[0]);
    setDraftPinned(false);
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (card: WritingStorycard) => {
    setEditingId(card.id);
    setDraftWork(card.work);
    setDraftTitle(card.title);
    setDraftKind(card.linkKind);
    setDraftTarget(card.linkTarget || '');
    setDraftCould(card.couldHappen);
    setDraftCannot(card.cannotHappen);
    setDraftNotes(card.notes || '');
    setDraftTagsText((card.tags || []).join(', '));
    setDraftColor(card.color || NANTO_COLORS[0]);
    setDraftPinned(Boolean(card.pinned));
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanWork = draftWork.trim();
    if (!cleanWork) {
      setFormError('Primero elige la historia a la que pertenece esta storycard.');
      return;
    }
    const cleanTitle = draftTitle.trim() || 'Nota rápida';
    const cleanCould = draftCould.trim();
    const cleanCannot = draftCannot.trim();
    const cleanNotes = draftNotes.trim();
    if (!cleanCould && !cleanCannot && !cleanNotes) {
      setFormError(
        'Completa al menos "Qué podría pasar", "Qué no puede pasar" o una nota.'
      );
      return;
    }
    const tags = draftTagsText
      .split(',')
      .map((t) => t.trim().slice(0, 32))
      .filter(Boolean)
      .slice(0, 12);

    const now = new Date().toISOString();
    if (editingId) {
      const next = cards.map((c) =>
        c.id === editingId
          ? {
              ...c,
              work: cleanWork.slice(0, 120),
              title: cleanTitle.slice(0, 140),
              linkKind: draftKind,
              linkTarget: draftTarget.trim().slice(0, 120) || undefined,
              couldHappen: cleanCould.slice(0, 3000),
              cannotHappen: cleanCannot.slice(0, 3000),
              notes: cleanNotes.slice(0, 2000) || undefined,
              tags: tags.length ? tags : undefined,
              pinned: draftPinned,
              color: draftColor,
              updatedAt: now,
            }
          : c
      );
      onChange(next);
    } else {
      const newCard: WritingStorycard = {
        id: `wcard_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        work: cleanWork.slice(0, 120),
        title: cleanTitle.slice(0, 140),
        linkKind: draftKind,
        linkTarget: draftTarget.trim().slice(0, 120) || undefined,
        couldHappen: cleanCould.slice(0, 3000),
        cannotHappen: cleanCannot.slice(0, 3000),
        notes: cleanNotes.slice(0, 2000) || undefined,
        tags: tags.length ? tags : undefined,
        pinned: draftPinned,
        color: draftColor,
        createdAt: now,
        updatedAt: now,
      };
      onChange([newCard, ...cards]);
    }
    setFormOpen(false);
    setEditingId(null);
    setFormError('');
  };

  const togglePin = (id: string) => {
    onChange(
      cards.map((c) =>
        c.id === id
          ? { ...c, pinned: !c.pinned, updatedAt: new Date().toISOString() }
          : c
      )
    );
  };

  const deleteCard = (id: string) => {
    onChange(cards.filter((c) => c.id !== id));
    setConfirmDelId(null);
    if (editingId === id) {
      setFormOpen(false);
      setEditingId(null);
    }
  };

  return (
    <div
      className={`flex flex-col gap-3.5 ${
        compact ? 'h-full' : 'w-full'
      }`}
    >
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2
            className={
              compact
                ? 'font-title text-sm font-semibold flex items-center gap-1.5'
                : 'font-headline text-2xl font-medium flex items-center gap-2'
            }
          >
            <Sparkles className="w-4 h-4 text-accent-gold shrink-0" />
            <span>Storycards mientras escribes</span>
          </h2>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {compact
              ? 'Qué podría pasar y qué no puede pasar.'
              : 'Notas contextuales vinculadas a tu historia con límites claros: qué podría pasar y qué no puede pasar.'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva tarjeta</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de storycards"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Paso 1: Elegir historia + búsqueda + fijadas */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filtrar por historia"
          value={effectiveFilterWork}
          onChange={(e) => setSelectedWork(e.target.value)}
          className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs font-medium min-w-[140px]"
        >
          <option value="">Todas las historias</option>
          {workOptions.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[140px]">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar tarjeta, vínculo o etiqueta…"
            className="w-full rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant pl-8 pr-2.5 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
          />
        </div>

        <button
          type="button"
          onClick={() => setOnlyPinned((p) => !p)}
          title="Mostrar solo fijadas"
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            onlyPinned
              ? 'border-accent-gold bg-accent-gold/15 text-light-primary dark:text-dark-primary'
              : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          <Pin className="w-3.5 h-3.5" />
          {!compact && <span>Fijadas</span>}
        </button>
      </div>

      {/* Filtro rápido por tipo de vínculo */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => setKindFilter('all')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
            kindFilter === 'all'
              ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
          }`}
        >
          Todo
        </button>
        {STORYCARD_LINK_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => setKindFilter(k.id)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
              kindFilter === k.id
                ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      {/* Formulario crear / editar (respeta elegir historia primero) */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="rounded-xl border border-accent-gold bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-title text-xs font-semibold uppercase tracking-wide text-light-primary dark:text-dark-primary">
              {editingId ? 'Editar storycard' : 'Nueva storycard'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              aria-label="Cerrar formulario"
              className="w-6 h-6 inline-flex items-center justify-center rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Paso 1 obligatorio: elegir historia */}
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
              1. Historia (obligatorio)
            </span>
            {workOptions.length > 0 ? (
              <select
                required
                value={draftWork}
                onChange={(e) => {
                  setDraftWork(e.target.value);
                  setFormError('');
                }}
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              >
                <option value="">— Elige una historia primero —</option>
                {workOptions.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                required
                maxLength={120}
                value={draftWork}
                onChange={(e) => {
                  setDraftWork(e.target.value);
                  setFormError('');
                }}
                placeholder="Escribe el nombre de la historia primero…"
                className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              />
            )}
          </label>

          {!draftWork.trim() ? (
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant italic">
              Selecciona una historia para habilitar los vínculos y apartados de
              la tarjeta.
            </p>
          ) : (
            <>
              <div
                className={`grid gap-2.5 ${
                  compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
                }`}
              >
                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Título de la nota
                  </span>
                  <input
                    type="text"
                    maxLength={140}
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="Ej. Pacto en la biblioteca"
                    className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    2. Vincular a
                  </span>
                  <select
                    value={draftKind}
                    onChange={(e) =>
                      setDraftKind(e.target.value as StorycardLinkKind)
                    }
                    className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                  >
                    {STORYCARD_LINK_KINDS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Elemento vinculado
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    list="nanto-wcard-targets"
                    value={draftTarget}
                    onChange={(e) => setDraftTarget(e.target.value)}
                    placeholder={LINK_KIND_MAP[draftKind].placeholder}
                    className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                  />
                  <datalist id="nanto-wcard-targets">
                    {targetSuggestions.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </label>
              </div>

              {/* Apartados claros: Qué podría pasar / Qué no puede pasar */}
              <div
                className={`grid gap-2.5 ${
                  compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
                }`}
              >
                <label className="flex flex-col gap-1 text-xs rounded-lg border border-emerald-500/35 bg-emerald-500/5 p-2.5">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    Qué podría pasar
                  </span>
                  <textarea
                    rows={3}
                    maxLength={3000}
                    value={draftCould}
                    onChange={(e) => setDraftCould(e.target.value)}
                    placeholder="Posibilidades, giros, reacciones, rutas abiertas…"
                    className="w-full rounded bg-light-surface dark:bg-black/70 border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-2.5 py-1.5 text-xs resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs rounded-lg border border-rose-500/35 bg-rose-500/5 p-2.5">
                  <span className="font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                    <Ban className="w-3.5 h-3.5 shrink-0" />
                    Qué no puede pasar
                  </span>
                  <textarea
                    rows={3}
                    maxLength={3000}
                    value={draftCannot}
                    onChange={(e) => setDraftCannot(e.target.value)}
                    placeholder="Límites de canon, clichés a evitar, incoherencias…"
                    className="w-full rounded bg-light-surface dark:bg-black/70 border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-2.5 py-1.5 text-xs resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  />
                </label>
              </div>

              <div
                className={`grid gap-2.5 ${
                  compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Notas rápidas / contexto (opcional)
                  </span>
                  <input
                    type="text"
                    maxLength={2000}
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="Referencia, tono, recordatorio…"
                    className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Etiquetas (separadas por coma)
                  </span>
                  <input
                    type="text"
                    value={draftTagsText}
                    onChange={(e) => setDraftTagsText(e.target.value)}
                    placeholder="Ej. tensión, secreto, acto II"
                    className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  {NANTO_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setDraftColor(hex)}
                      aria-label={`Color ${hex}`}
                      style={{ backgroundColor: hex }}
                      className={`w-4 h-4 rounded-full ${
                        draftColor === hex
                          ? 'ring-2 ring-offset-2 ring-light-on-surface dark:ring-white dark:ring-offset-dark-surface-container-low'
                          : ''
                      }`}
                    />
                  ))}
                  <label className="inline-flex items-center gap-1.5 text-xs ml-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftPinned}
                      onChange={(e) => setDraftPinned(e.target.checked)}
                      className="accent-accent-gold"
                    />
                    <span>Fijar arriba</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormOpen(false);
                      setEditingId(null);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium"
                  >
                    {editingId ? 'Guardar cambios' : 'Crear storycard'}
                  </button>
                </div>
              </div>
            </>
          )}

          {formError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">
              {formError}
            </p>
          )}
        </form>
      )}

      {/* Listado de storycards */}
      {visibleCards.length === 0 ? (
        <div className="rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-6 text-center flex flex-col items-center gap-2">
          <p className="text-sm font-medium">
            {cards.length === 0
              ? 'Aún no tienes storycards de escritura'
              : 'No hay tarjetas que coincidan con este filtro'}
          </p>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
            Anota qué podría pasar y qué no puede pasar mientras redactas,
            siempre vinculadas a una historia.
          </p>
          <button
            type="button"
            onClick={openNewForm}
            className="mt-1 px-3.5 py-1.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
          >
            + Crear primera storycard
          </button>
        </div>
      ) : (
        <div
          className={`grid gap-3 ${
            compact
              ? 'grid-cols-1 overflow-y-auto pr-0.5'
              : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          }`}
        >
          {visibleCards.map((card) => {
            const kindMeta = LINK_KIND_MAP[card.linkKind] || LINK_KIND_MAP.idea;
            const confirming = confirmDelId === card.id;
            return (
              <article
                key={card.id}
                style={{ borderLeftColor: card.color || '#D8C56A' }}
                className="rounded-xl border border-l-4 border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-3.5 flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span className="font-medium text-light-primary dark:text-dark-primary truncate max-w-[140px]">
                        {card.work}
                      </span>
                      <span>·</span>
                      <span className="px-1.5 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high font-medium">
                        {kindMeta.label}
                      </span>
                      {card.linkTarget && (
                        <span className="truncate max-w-[140px]">
                          → {card.linkTarget}
                        </span>
                      )}
                    </div>
                    <h3 className="font-headline text-lg font-medium leading-snug mt-0.5 break-words">
                      {card.title || 'Sin título'}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => togglePin(card.id)}
                    aria-label={card.pinned ? 'Desfijar tarjeta' : 'Fijar tarjeta'}
                    title={card.pinned ? 'Desfijar' : 'Fijar arriba'}
                    className={`w-7 h-7 inline-flex items-center justify-center rounded-lg shrink-0 transition-colors ${
                      card.pinned
                        ? 'text-accent-gold bg-accent-gold/15'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                </div>

                {card.couldHappen.trim() && (
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-2.5 py-2 text-xs">
                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 mb-0.5">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      Qué podría pasar
                    </div>
                    <p className="whitespace-pre-wrap text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                      {card.couldHappen}
                    </p>
                  </div>
                )}

                {card.cannotHappen.trim() && (
                  <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 px-2.5 py-2 text-xs">
                    <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1 mb-0.5">
                      <Ban className="w-3 h-3 shrink-0" />
                      Qué no puede pasar
                    </div>
                    <p className="whitespace-pre-wrap text-light-on-surface dark:text-dark-on-surface leading-relaxed">
                      {card.cannotHappen}
                    </p>
                  </div>
                )}

                {card.notes?.trim() && (
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-pre-wrap">
                    {card.notes}
                  </p>
                )}

                {card.tags && card.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {card.tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        <Tag className="w-2.5 h-2.5" />
                        {t}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1.5 mt-auto border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-[11px]">
                  <button
                    type="button"
                    onClick={() => openEditForm(card)}
                    className="font-medium text-light-primary dark:text-dark-primary hover:underline"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirming) {
                        setConfirmDelId(card.id);
                        return;
                      }
                      deleteCard(card.id);
                    }}
                    onBlur={() => {
                      if (confirming) setConfirmDelId(null);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded transition-colors ${
                      confirming
                        ? 'bg-red-600 text-white'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-rose-500'
                    }`}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{confirming ? '¿Eliminar?' : 'Eliminar'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
