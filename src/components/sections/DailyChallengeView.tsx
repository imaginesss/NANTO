import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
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
    <div className="flex flex-col gap-5">
      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-light-on-surface dark:bg-dark-on-surface text-light-background dark:text-dark-background text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Tarjeta de consigna diaria */}
      <section className="rounded-2xl border border-accent-gold/50 bg-light-surface-container-low dark:bg-dark-surface-container-low p-6 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-light-primary dark:text-accent-gold font-medium">
            <Trophy className="w-4 h-4" />
            <span>
              Reto diario · {dateKey} {isToday ? '(Hoy)' : ''}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDateKey((k) => shiftDateKey(k, -1))}
              title="Día anterior"
              className="p-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {!isToday && (
              <button
                type="button"
                onClick={() => setDateKey(todayKey)}
                className="px-2.5 py-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs"
              >
                Hoy
              </button>
            )}
            <button
              type="button"
              disabled={isToday}
              onClick={() => setDateKey((k) => shiftDateKey(k, 1))}
              title="Día siguiente"
              className="p-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-30 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <h2 className="font-headline text-2xl sm:text-3xl font-medium">
          {dailyPrompt.title}
        </h2>
        <p className="text-sm sm:text-base font-headline text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl leading-relaxed">
          {dailyPrompt.prompt}
        </p>
        <p className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Sugerido: {dailyPrompt.limitWords} · {entries.length}{' '}
          {entries.length === 1 ? 'participación' : 'participaciones'} ·{' '}
          {votes.length} {votes.length === 1 ? 'voto' : 'votos'} (1 voto real por
          escritor)
        </p>
      </section>

      {/* Formulario de envío */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Enviar tu microhistoria</h3>
          <span className="text-xs font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 text-sm outline-none focus:border-accent-gold"
        />

        <textarea
          rows={5}
          required
          maxLength={8000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escribe aquí tu historia inspirada en la consigna del día…"
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background p-3 font-headline text-base leading-relaxed outline-none focus:border-accent-gold"
        />

        {error && (
          <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || !title.trim() || text.trim().length < 10}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
            {submitting ? 'Enviando…' : 'Participar en el reto'}
          </button>
        </div>
      </form>

      {/* Ranking y participaciones */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-headline text-2xl font-medium">
            Clasificación y textos
          </h3>
          <div className="inline-flex gap-1 p-0.5 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-xs">
            <button
              type="button"
              onClick={() => setSortBy('ranking')}
              className={`px-2.5 py-1 rounded-lg font-medium ${
                sortBy === 'ranking'
                  ? 'bg-accent-gold text-light-on-primary-container'
                  : ''
              }`}
            >
              Ranking
            </button>
            <button
              type="button"
              onClick={() => setSortBy('recent')}
              className={`px-2.5 py-1 rounded-lg font-medium ${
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
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-8 text-center">
            Cargando participaciones…
          </p>
        ) : sortedEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant p-8 text-center text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Nadie ha participado todavía en el reto de este día. ¡Envía la
            primera microhistoria!
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {sortedEntries.map((entry, idx) => {
              const count = voteCounts[entry.id] || 0;
              const isMyVote = myVoteEntryId === entry.id;
              const isMine = entry.authorId === currentUser.uid;
              return (
                <article
                  key={entry.id}
                  className={`rounded-2xl border p-5 flex flex-col gap-3 ${
                    sortBy === 'ranking' && idx === 0 && count > 0
                      ? 'border-accent-gold bg-accent-gold/5'
                      : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {sortBy === 'ranking' && (
                        <span className="font-mono tabular-nums text-xs font-semibold text-light-primary dark:text-accent-gold inline-flex items-center gap-1">
                          {idx === 0 && count > 0 && (
                            <Award className="w-4 h-4 text-accent-gold" />
                          )}
                          #{idx + 1}
                        </span>
                      )}
                      <h4 className="font-headline text-xl font-semibold truncate">
                        {entry.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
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
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors disabled:opacity-45 ${
                          isMyVote
                            ? 'border-accent-gold bg-accent-gold text-light-on-primary-container'
                            : 'border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-gold'
                        }`}
                      >
                        {isMyVote ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <ThumbsUp className="w-3.5 h-3.5" />
                        )}
                        <span className="font-mono tabular-nums">{count}</span>
                      </button>

                      {isMine && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteEntry(entry.id)}
                          title="Eliminar mi participación"
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/15"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="font-headline text-base leading-relaxed whitespace-pre-wrap">
                    {entry.text}
                  </p>

                  <div className="flex items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
                      {entry.wordCount} palabras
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
