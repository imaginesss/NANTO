import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  PenLine,
  Send,
  ThumbsUp,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  AuthorIdentity,
  ChallengeEntry,
  ChallengeVote,
  castChallengeVote,
  deleteChallengeEntry,
  getDailyPrompt,
  getTodayDateKey,
  listChallengeEntries,
  listChallengeVotes,
  removeChallengeVote,
  submitChallengeEntry,
} from '../../lib/communitySync';
import { countWords } from '../../lib/nantoUtils';

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return getTodayDateKey(dt);
}

interface DailyChallengeViewProps {
  currentUser: AuthorIdentity;
  onOpenAuthorProfile: (uid: string) => void;
}

export const DailyChallengeView: React.FC<DailyChallengeViewProps> = ({
  currentUser,
  onOpenAuthorProfile,
}) => {
  const todayKey = getTodayDateKey();
  const [dateKey, setDateKey] = useState(todayKey);
  const [entries, setEntries] = useState<ChallengeEntry[]>([]);
  const [votes, setVotes] = useState<ChallengeVote[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'ranking' | 'recent'>('ranking');
  const [composerOpen, setComposerOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const dailyPrompt = useMemo(() => getDailyPrompt(dateKey), [dateKey]);
  const isToday = dateKey === todayKey;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((p) => (p === msg ? '' : p)), 2800);
  };

  const loadChallenge = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ents, vts] = await Promise.all([
        listChallengeEntries(dateKey),
        listChallengeVotes(dateKey),
      ]);
      setEntries(ents);
      setVotes(vts);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo cargar el reto diario.'
      );
    } finally {
      setLoading(false);
    }
  }, [dateKey]);

  useEffect(() => {
    void loadChallenge();
  }, [loadChallenge]);

  const voteCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of votes) {
      map[v.entryId] = (map[v.entryId] || 0) + 1;
    }
    return map;
  }, [votes]);

  const myVoteEntryId = useMemo(
    () => votes.find((v) => v.voterId === currentUser.uid)?.entryId || null,
    [votes, currentUser.uid]
  );

  const sortedEntries = useMemo(() => {
    const copy = [...entries];
    if (sortBy === 'ranking') {
      copy.sort((a, b) => {
        const diff = (voteCounts[b.id] || 0) - (voteCounts[a.id] || 0);
        return diff !== 0 ? diff : a.createdAtMs - b.createdAtMs;
      });
    } else {
      copy.sort((a, b) => b.createdAtMs - a.createdAtMs);
    }
    return copy;
  }, [entries, sortBy, voteCounts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await submitChallengeEntry({
        dateKey,
        author: currentUser,
        title,
        text,
      });
      setEntries((prev) => [created, ...prev]);
      setTitle('');
      setText('');
      setComposerOpen(false);
      showToast('Tu microhistoria ya participa en el reto.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo enviar tu texto.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (entry: ChallengeEntry) => {
    if (entry.authorId === currentUser.uid) {
      showToast('No puedes votar por tu propia microhistoria.');
      return;
    }
    const prevVotes = votes;
    const isRemoving = myVoteEntryId === entry.id;
    const nextVotes = votes.filter((v) => v.voterId !== currentUser.uid);
    if (!isRemoving) {
      nextVotes.push({ voterId: currentUser.uid, entryId: entry.id, dateKey });
    }
    setVotes(nextVotes);
    try {
      if (isRemoving) {
        await removeChallengeVote(dateKey, currentUser.uid);
        showToast('Voto retirado.');
      } else {
        await castChallengeVote(dateKey, currentUser.uid, entry.id);
        showToast('Voto registrado (1 voto por escritor al día).');
      }
    } catch {
      setVotes(prevVotes);
      showToast('No se pudo guardar el voto.');
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    try {
      await deleteChallengeEntry(dateKey, entryId);
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
      showToast('Participación eliminada.');
    } catch {
      showToast('No se pudo eliminar.');
    }
  };

  const draftWords = countWords(text);

  return (
    <div className="flex flex-col gap-4 pt-2">
      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-full bg-light-on-surface dark:bg-dark-on-surface text-light-background dark:text-dark-background text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Consigna del día */}
      <div className="rounded-2xl border border-accent-gold/35 bg-accent-gold/5 p-4 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-accent-gold font-semibold">
            <Trophy className="w-3.5 h-3.5" />
            {dateKey} {isToday ? '· Hoy' : ''}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDateKey((k) => shiftDateKey(k, -1))}
              title="Día anterior"
              className="w-7 h-7 rounded-full inline-flex items-center justify-center border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface hover:border-accent-gold transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => setDateKey(todayKey)}
                className="h-7 px-2.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-[11px] font-medium"
              >
                Hoy
              </button>
            )}
            <button
              type="button"
              disabled={isToday}
              onClick={() => setDateKey((k) => shiftDateKey(k, 1))}
              title="Día siguiente"
              className="w-7 h-7 rounded-full inline-flex items-center justify-center border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface disabled:opacity-30 hover:border-accent-gold transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div>
          <h3 className="font-headline text-xl font-semibold leading-snug">
            {dailyPrompt.title}
          </h3>
          <p className="text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed mt-1">
            {dailyPrompt.prompt}
          </p>
        </div>

        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {dailyPrompt.limitWords} · {entries.length}{' '}
            {entries.length === 1 ? 'texto' : 'textos'} · {votes.length}{' '}
            {votes.length === 1 ? 'voto' : 'votos'}
          </span>

          <button
            type="button"
            onClick={() => setComposerOpen((o) => !o)}
            className="h-8 px-3.5 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold inline-flex items-center gap-1.5 hover:brightness-105 transition-all"
          >
            <PenLine className="w-3.5 h-3.5" />
            {composerOpen ? 'Cerrar editor' : 'Escribir microhistoria'}
          </button>
        </div>
      </div>

      {/* Formulario desplegable para participar */}
      {composerOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface p-4 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">Nueva microhistoria</span>
            <span className="text-[11px] font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {draftWords} palabras
            </span>
          </div>

          <input
            type="text"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título de tu microhistoria"
            className="h-10 rounded-2xl border border-light-outline-variant/80 dark:border-dark-outline-variant/80 bg-light-surface-container-low dark:bg-dark-surface-container-low px-3.5 text-xs outline-none focus:border-accent-gold"
          />

          <textarea
            rows={4}
            required
            maxLength={8000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Escribe tu historia basada en la consigna…"
            className="rounded-2xl border border-light-outline-variant/80 dark:border-dark-outline-variant/80 bg-light-surface-container-low dark:bg-dark-surface-container-low p-3.5 font-headline text-sm leading-relaxed outline-none focus:border-accent-gold"
          />

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="h-8 px-3.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || !title.trim() || text.trim().length < 10}
              className="h-8 px-4 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Enviando…' : 'Publicar entrada'}
            </button>
          </div>
        </form>
      )}

      {/* Clasificación / participaciones */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Participaciones del día
          </span>
          <div className="inline-flex gap-0.5 p-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-[11px]">
            <button
              type="button"
              onClick={() => setSortBy('ranking')}
              className={`px-2.5 py-0.5 rounded-full font-medium transition-colors ${
                sortBy === 'ranking'
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : ''
              }`}
            >
              Top
            </button>
            <button
              type="button"
              onClick={() => setSortBy('recent')}
              className={`px-2.5 py-0.5 rounded-full font-medium transition-colors ${
                sortBy === 'recent'
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : ''
              }`}
            >
              Recientes
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant py-5 text-center">
            Cargando textos del reto…
          </p>
        ) : sortedEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-light-outline-variant/70 dark:border-dark-outline-variant/70 p-5 text-center text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Aún no hay textos en este reto. Sé el primero en participar.
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 max-h-96 overflow-y-auto pr-0.5">
            {sortedEntries.map((entry, idx) => {
              const count = voteCounts[entry.id] || 0;
              const isMyVote = myVoteEntryId === entry.id;
              const isMine = entry.authorId === currentUser.uid;
              const isLeader = sortBy === 'ranking' && idx === 0 && count > 0;

              return (
                <article
                  key={entry.id}
                  className={`rounded-2xl border p-4 flex flex-col gap-2 transition-colors ${
                    isLeader
                      ? 'border-accent-gold/70 bg-accent-gold/10'
                      : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface dark:bg-dark-surface'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {sortBy === 'ranking' && (
                        <span className="font-mono tabular-nums text-xs font-bold text-accent-gold inline-flex items-center gap-0.5 shrink-0">
                          {isLeader && <Award className="w-3.5 h-3.5" />}#{idx + 1}
                        </span>
                      )}
                      <h4 className="font-headline text-base font-semibold truncate">
                        {entry.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isMine}
                        onClick={() => void handleVote(entry)}
                        title={
                          isMine
                            ? 'No puedes votar por tu propio texto'
                            : isMyVote
                              ? 'Retirar mi voto'
                              : 'Votar por esta historia'
                        }
                        className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-45 ${
                          isMyVote
                            ? 'border-accent-gold bg-accent-gold text-light-on-primary-container'
                            : 'border-light-outline-variant/70 dark:border-dark-outline-variant/70 hover:border-accent-gold'
                        }`}
                      >
                        {isMyVote ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <ThumbsUp className="w-3 h-3" />
                        )}
                        <span className="font-mono tabular-nums">{count}</span>
                      </button>

                      {isMine && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteEntry(entry.id)}
                          title="Eliminar mi participación"
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-red-500 hover:bg-red-500/15"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="font-headline text-sm leading-relaxed whitespace-pre-wrap text-light-on-surface/95 dark:text-dark-on-surface/95">
                    {entry.text}
                  </p>

                  <div className="flex items-center gap-1.5 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant pt-0.5">
                    <button
                      type="button"
                      onClick={() => onOpenAuthorProfile(entry.authorId)}
                      className="font-medium hover:underline text-light-on-surface dark:text-dark-on-surface"
                    >
                      {entry.authorName}
                    </button>
                    {entry.authorHandle && <span>@{entry.authorHandle}</span>}
                    <span>·</span>
                    <span className="font-mono tabular-nums">
                      {entry.wordCount} pal.
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
