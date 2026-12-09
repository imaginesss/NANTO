import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Inbox,
  Lock,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  deleteSuggestionDoc,
  isSuggestionOwner,
  loadSuggestions,
  submitSuggestion,
  SUGGESTION_CATEGORIES,
  SUGGESTION_STATUSES,
  SuggestionCategory,
  SuggestionItem,
  SuggestionStatus,
  updateSuggestionReview,
} from '../../lib/suggestionsSync';

interface SuggestionsSectionProps {
  userUid?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  isOnline: boolean;
}

const STATUS_BADGE_CLASS: Record<SuggestionStatus, string> = {
  nueva: 'bg-accent-gold/20 text-light-primary dark:text-dark-primary border-accent-gold/40',
  en_revision: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35',
  planeada: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/35',
  completada: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  descartada: 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant',
};

function formatDate(d: Date | null): string {
  if (!d) return 'Recién enviada';
  return d.toLocaleString('es', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const SuggestionsSection: React.FC<SuggestionsSectionProps> = ({
  userUid,
  userEmail,
  userName,
  isOnline,
}) => {
  const isOwner = isSuggestionOwner(userEmail);

  // Formulario público / autenticado
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<SuggestionCategory>('mejora');
  const [pageContext, setPageContext] = useState('');
  const [message, setMessage] = useState('');
  const [includeContact, setIncludeContact] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [sentOk, setSentOk] = useState(false);

  // Bandeja privada del dueño
  const [items, setItems] = useState<SuggestionItem[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxError, setInboxError] = useState('');
  const [statusFilter, setStatusFilter] = useState<SuggestionStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);

  const fetchInbox = useCallback(async () => {
    if (!isOwner || !isOnline) return;
    setLoadingInbox(true);
    setInboxError('');
    try {
      const list = await loadSuggestions();
      setItems(list);
      const drafts: Record<string, string> = {};
      list.forEach((s) => {
        drafts[s.id] = s.adminNote || '';
      });
      setNoteDrafts(drafts);
    } catch {
      setInboxError(
        'No se pudo cargar la bandeja privada. Verifica que las reglas de Firestore estén desplegadas y tu correo verificado.'
      );
    } finally {
      setLoadingInbox(false);
    }
  }, [isOwner, isOnline]);

  useEffect(() => {
    if (isOwner) {
      void fetchInbox();
    }
  }, [isOwner, fetchInbox]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendError('');
    setSentOk(false);
    if (!isOnline) {
      setSendError('Necesitas conexión a internet para enviar tu sugerencia.');
      return;
    }
    const trimmed = message.trim();
    if (trimmed.length < 10) {
      setSendError('Escribe al menos 10 caracteres para explicar tu idea.');
      return;
    }
    setSending(true);
    try {
      await submitSuggestion({
        title,
        message: trimmed,
        category,
        pageContext,
        authorId: userUid || undefined,
        authorName: includeContact ? userName : undefined,
        authorEmail: includeContact ? userEmail : undefined,
      });
      setTitle('');
      setMessage('');
      setPageContext('');
      setSentOk(true);
      if (isOwner) {
        void fetchInbox();
      }
    } catch (err) {
      setSendError(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar la sugerencia. Intenta de nuevo.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleUpdateStatus = async (
    item: SuggestionItem,
    nextStatus: SuggestionStatus
  ) => {
    setSavingId(item.id);
    setInboxError('');
    const note = noteDrafts[item.id] ?? item.adminNote ?? '';
    try {
      await updateSuggestionReview(item.id, {
        status: nextStatus,
        adminNote: note,
      });
      setItems((prev) =>
        prev.map((s) =>
          s.id === item.id
            ? { ...s, status: nextStatus, adminNote: note, updatedAt: new Date() }
            : s
        )
      );
    } catch {
      setInboxError('No se pudo actualizar el estado de la sugerencia.');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveNote = async (item: SuggestionItem) => {
    await handleUpdateStatus(item, item.status);
  };

  const handleDelete = async (id: string) => {
    setSavingId(id);
    setInboxError('');
    try {
      await deleteSuggestionDoc(id);
      setItems((prev) => prev.filter((s) => s.id !== id));
      setConfirmDelId(null);
    } catch {
      setInboxError('No se pudo eliminar la sugerencia.');
    } finally {
      setSavingId(null);
    }
  };

  const statusCounts = useMemo(() => {
    const counts: Record<SuggestionStatus, number> = {
      nueva: 0,
      en_revision: 0,
      planeada: 0,
      completada: 0,
      descartada: 0,
    };
    items.forEach((s) => {
      if (counts[s.status] !== undefined) counts[s.status] += 1;
    });
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (s.title || '').toLowerCase().includes(q) ||
        s.message.toLowerCase().includes(q) ||
        (s.authorName || '').toLowerCase().includes(q) ||
        (s.authorEmail || '').toLowerCase().includes(q) ||
        (s.pageContext || '').toLowerCase().includes(q) ||
        (s.adminNote || '').toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, search]);

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-3xl sm:text-4xl font-medium">
          Buzón de sugerencias
        </h1>
        <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
          Comparte ideas, mejoras o errores encontrados. Tu mensaje llega de
          forma privada directamente al equipo creador de NANTO.
        </p>
      </div>

      {/* Formulario de envío */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 sm:p-6 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-title text-base font-semibold">
            Enviar una sugerencia
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <Lock className="w-3 h-3 text-accent-gold" />
            Solo lectura para el dueño
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1 text-xs sm:col-span-2">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Título breve (opcional)
            </span>
            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Exportar cronología a PDF"
              className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Categoría
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SuggestionCategory)}
              className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            >
              {SUGGESTION_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1 text-xs">
          <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Sección relacionada (opcional)
          </span>
          <input
            type="text"
            maxLength={60}
            value={pageContext}
            onChange={(e) => setPageContext(e.target.value)}
            placeholder="Ej. Editor, Línea de tiempo, Personajes, Comunidad…"
            className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
          />
        </label>

        <label className="flex flex-col gap-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Tu sugerencia (mín. 10 caracteres)
            </span>
            <span className="font-mono tabular-nums text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {message.length}/2000
            </span>
          </div>
          <textarea
            required
            minLength={10}
            maxLength={2000}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Cuéntanos qué te gustaría mejorar, qué función te ayudaría al escribir o qué error encontraste…"
            className="rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2 text-sm resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
          />
        </label>

        {(userName || userEmail) && (
          <label className="inline-flex items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer self-start">
            <input
              type="checkbox"
              checked={includeContact}
              onChange={(e) => setIncludeContact(e.target.checked)}
              className="accent-accent-gold"
            />
            <span>
              Incluir mi nombre y correo ({userEmail || userName}) para seguimiento
            </span>
          </label>
        )}

        {sendError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
            {sendError}
          </div>
        )}

        {sentOk && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              ¡Gracias! Tu sugerencia se guardó en el buzón privado del dueño.
            </span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={sending || !isOnline || message.trim().length < 10}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Enviando…' : 'Enviar sugerencia'}</span>
          </button>
        </div>
      </form>

      {/* Bandeja privada EXCLUSIVA para cuentas dueñas */}
      {isOwner && (
        <section className="rounded-2xl border border-accent-gold/50 bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-2xl font-medium flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-accent-gold shrink-0" />
                <span>Bandeja privada del dueño</span>
              </h2>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Acceso exclusivo verificado ({userEmail}). Solo tus cuentas
                pueden leer, cambiar estado o eliminar sugerencias.
              </p>
            </div>
            <button
              type="button"
              disabled={loadingInbox || !isOnline}
              onClick={() => void fetchInbox()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`}
              />
              <span>Actualizar</span>
            </button>
          </div>

          {/* Contadores y filtros */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                statusFilter === 'all'
                  ? 'border-accent-gold bg-accent-gold text-light-on-primary-container'
                  : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              Todas ({items.length})
            </button>
            {SUGGESTION_STATUSES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  statusFilter === st.id
                    ? 'border-accent-gold bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                    : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {st.label} ({statusCounts[st.id]})
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por texto, autor, correo o nota interna…"
              className="w-full rounded-lg bg-light-surface dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant pl-9 pr-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
            />
          </div>

          {inboxError && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {inboxError}
            </div>
          )}

          {loadingInbox && items.length === 0 ? (
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant py-6 text-center">
              Cargando sugerencias…
            </p>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-8 text-center flex flex-col items-center gap-2">
              <Inbox className="w-6 h-6 text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-60" />
              <p className="text-sm font-medium">
                {items.length === 0
                  ? 'No hay sugerencias recibidas todavía'
                  : 'Ninguna sugerencia coincide con este filtro'}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredItems.map((item) => {
                const catLabel =
                  SUGGESTION_CATEGORIES.find((c) => c.id === item.category)
                    ?.label || item.category;
                const confirming = confirmDelId === item.id;
                const isSaving = savingId === item.id;
                const noteVal = noteDrafts[item.id] ?? '';
                const noteDirty = noteVal !== (item.adminNote || '');

                return (
                  <article
                    key={item.id}
                    className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container p-4 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span
                            className={`px-2 py-0.5 rounded border font-medium ${
                              STATUS_BADGE_CLASS[item.status]
                            }`}
                          >
                            {SUGGESTION_STATUSES.find((s) => s.id === item.status)
                              ?.label || item.status}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high font-medium">
                            {catLabel}
                          </span>
                          {item.pageContext && (
                            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              · {item.pageContext}
                            </span>
                          )}
                          <span className="font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            · {formatDate(item.createdAt)}
                          </span>
                        </div>
                        {item.title && (
                          <h3 className="font-title text-sm font-semibold mt-1">
                            {item.title}
                          </h3>
                        )}
                      </div>

                      <select
                        aria-label="Cambiar estado de sugerencia"
                        disabled={isSaving}
                        value={item.status}
                        onChange={(e) =>
                          void handleUpdateStatus(
                            item,
                            e.target.value as SuggestionStatus
                          )
                        }
                        className="rounded-lg bg-light-surface-container-low dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1 text-xs font-medium"
                      >
                        {SUGGESTION_STATUSES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <p className="text-sm whitespace-pre-wrap leading-relaxed">
                      {item.message}
                    </p>

                    <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        Remitente:{' '}
                        <strong className="text-light-on-surface dark:text-dark-on-surface">
                          {item.authorName || 'Anónimo'}
                        </strong>
                      </span>
                      {item.authorEmail && <span>{item.authorEmail}</span>}
                    </div>

                    {/* Nota privada del admin + eliminar */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                      <input
                        type="text"
                        maxLength={1000}
                        value={noteVal}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        placeholder="Nota interna privada (ej. para v2.1)…"
                        className="flex-1 min-w-[180px] rounded-lg bg-light-surface-container-low dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
                      />
                      {noteDirty && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSaveNote(item)}
                          className="px-3 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-50"
                        >
                          Guardar nota
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => {
                          if (!confirming) {
                            setConfirmDelId(item.id);
                            return;
                          }
                          void handleDelete(item.id);
                        }}
                        onBlur={() => {
                          if (confirming) setConfirmDelId(null);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          confirming
                            ? 'bg-red-600 text-white'
                            : 'border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-rose-500'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{confirming ? '¿Borrar?' : 'Eliminar'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
