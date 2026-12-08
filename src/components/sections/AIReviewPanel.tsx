import React, { useState } from 'react';
import { Check, Copy, Loader2, ShieldCheck, Sparkles } from 'lucide-react';

interface ReviewSuggestion {
  category: string;
  severity: string;
  excerpt: string;
  issue: string;
  suggestion: string;
}

interface ReviewResponse {
  model: string;
  summary: string;
  strengths: string[];
  suggestions: ReviewSuggestion[];
}

const FOCUS_OPTIONS = [
  { id: 'integral', label: 'Revisión integral' },
  { id: 'ritmo', label: 'Ritmo y tensión' },
  { id: 'dialogos', label: 'Diálogos y voz' },
  { id: 'repeticiones', label: 'Repeticiones y muletillas' },
  { id: 'coherencia', label: 'Coherencia y claridad' },
] as const;

export const AIReviewPanel: React.FC<{
  chapterTitle: string;
  text: string;
}> = ({ chapterTitle, text }) => {
  const [focus, setFocus] = useState<string>('integral');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReviewResponse | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const canAnalyze = text.trim().length >= 20;

  const handleAnalyze = async () => {
    if (!canAnalyze || loading) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterTitle,
          text,
          focus,
        }),
      });
      const data = (await resp.json()) as ReviewResponse & { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudo completar el análisis.');
      }
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error de conexión al analizar con IA.'
      );
    } finally {
      setLoading(false);
    }
  };

  const copySuggestion = (idx: number, s: ReviewSuggestion) => {
    const content = `[${s.category}] "${s.excerpt}"\nObservación: ${s.issue}\nSugerencia: ${s.suggestion}`;
    void navigator.clipboard?.writeText(content);
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx(null), 1500);
  };

  return (
    <section className="rounded-xl border border-accent-gold/40 bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-title text-base font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent-gold shrink-0" />
            Corrector narrativo con IA (Solo lectura)
          </h3>
          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-accent-gold shrink-0" />
            Sugiere mejoras sin tocar ni sobrescribir tu texto original.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Enfoque de revisión"
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            className="rounded-lg bg-light-background dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs"
          >
            {FOCUS_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!canAnalyze || loading}
            onClick={() => void handleAnalyze()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90 disabled:opacity-45 whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analizando…
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Analizar con IA
              </>
            )}
          </button>
        </div>
      </div>

      {!canAnalyze && (
        <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Escribe al menos unas cuantas palabras en el capítulo para activar el
          diagnóstico asistido.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-light-on-surface dark:text-dark-on-surface"
        >
          {error}
        </div>
      )}

      {result && (
        <div className="flex flex-col gap-4 pt-1 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
          {result.summary && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">Resumen editorial</span>
                <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {result.model}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-light-on-surface dark:text-dark-on-surface">
                {result.summary}
              </p>
            </div>
          )}

          {result.strengths.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold">Fortalezas</span>
              <ul className="flex flex-col gap-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant list-disc pl-5">
                {result.strengths.map((st, i) => (
                  <li key={i}>{st}</li>
                ))}
              </ul>
            </div>
          )}

          {result.suggestions.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-semibold">
                Sugerencias opcionales ({result.suggestions.length})
              </span>
              {result.suggestions.map((s, idx) => (
                <article
                  key={idx}
                  className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-black/40 p-3.5 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-light-primary dark:text-dark-primary">
                        {s.category}
                      </span>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        · Prioridad {s.severity}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copySuggestion(idx, s)}
                      title="Copiar sugerencia"
                      className="inline-flex items-center gap-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <Check className="w-3 h-3 text-accent-gold" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copiar
                        </>
                      )}
                    </button>
                  </div>
                  {s.excerpt && (
                    <blockquote className="text-xs font-headline italic border-l-2 border-accent-gold pl-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      «{s.excerpt}»
                    </blockquote>
                  )}
                  <p className="text-xs text-light-on-surface dark:text-dark-on-surface">
                    {s.issue}
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <strong className="text-light-on-surface dark:text-dark-on-surface font-medium">
                      Propuesta:
                    </strong>{' '}
                    {s.suggestion}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
