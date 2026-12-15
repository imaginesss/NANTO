import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Chapter, NantoData, Project, SectionId } from '../../types/nanto';
import { countWords } from '../../lib/nantoUtils';

interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

export interface AISectionViewProps {
  data?: NantoData;
  project?: Project | null;
  currentProject?: Project | null;
  currentChapter?: Chapter | null;
  previousSection?: SectionId;
  onBack?: () => void;
  onNavigate?: (section: SectionId) => void;
}

const API_KEY_STORAGE_KEY = 'nanto_gemini_api_key_v1';
const MODEL_CANDIDATES = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
];

function extractChunkText(chunk: unknown): string {
  if (!chunk || typeof chunk !== 'object') return '';
  const r = chunk as {
    text?: string | (() => string);
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  if (typeof r.text === 'string') return r.text;
  if (typeof r.text === 'function') {
    const fnText = r.text();
    if (typeof fnText === 'string') return fnText;
  }

  return (r.candidates || [])
    .flatMap((c) => c.content?.parts || [])
    .map((p) => p.text || '')
    .join('');
}

function isDemandError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    msg.includes('429') ||
    msg.includes('503') ||
    msg.toLowerCase().includes('high demand') ||
    msg.toLowerCase().includes('overloaded') ||
    msg.toLowerCase().includes('quota') ||
    msg.toLowerCase().includes('resource_exhausted')
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function buildNantoContext(
  data?: NantoData,
  activeProject?: Project | null,
  activeChapter?: Chapter | null
): string {
  const sections: string[] = [
    'Eres el asistente creativo de NANTO. Responde en español, de forma directa y clara.',
    'Tienes acceso al catálogo completo de obras y elementos del autor que se listan abajo. Úsalos siempre que te pregunte por sus historias, capítulos, personajes, lugares o eventos.',
  ];

  if (data?.p && data.p.length > 0) {
    const worksSummary = data.p
      .map((proj, idx) => {
        const isCurrent =
          activeProject &&
          (proj === activeProject ||
            (proj.id && proj.id === activeProject.id) ||
            idx === data.cur);
        const totalWords = (proj.c || []).reduce(
          (sum, ch) => sum + countWords(ch.x || ''),
          0
        );
        const chaptersList = (proj.c || [])
          .slice(0, 12)
          .map(
            (ch, cIdx) =>
              `Cap. ${cIdx + 1}: "${ch.t || 'Sin título'}" (${ch.s || 'Borrador'})`
          )
          .join('; ');
        const synopsis = proj.s?.trim()
          ? ` | Sinopsis: ${proj.s.trim().slice(0, 260)}`
          : '';
        return `${idx + 1}. "${proj.t || 'Sin título'}"${
          isCurrent ? ' [OBRA ACTIVA]' : ''
        } — ${proj.k || 'Novela'}${proj.g ? ` / ${proj.g}` : ''} | Estado: ${
          proj.st || 'En progreso'
        } | ${proj.c?.length || 0} capítulos, ${totalWords} palabras${synopsis}${
          chaptersList ? ` | Capítulos: ${chaptersList}` : ''
        }`;
      })
      .join('\n');

    sections.push(`=== TODAS LAS OBRAS (${data.p.length}) ===\n${worksSummary}`);
  } else if (activeProject) {
    sections.push(
      `=== OBRA ACTIVA ===\n"${activeProject.t || 'Sin título'}" (${
        activeProject.k || 'Novela'
      })${activeProject.s ? ` | Sinopsis: ${activeProject.s}` : ''}`
    );
  }

  if (activeChapter?.t || activeChapter?.x) {
    const excerpt = (activeChapter.x || '').trim().slice(0, 600);
    sections.push(
      `=== CAPÍTULO ACTUAL ===\nTítulo: "${activeChapter.t || 'Sin título'}" (${
        activeChapter.s || 'Borrador'
      })${excerpt ? `\nExtracto: ${excerpt}` : ''}`
    );
  }

  const chars = data?.x?.personajes || [];
  if (chars.length > 0) {
    const names = chars
      .map((c) => {
        const name = c.v?.Nombre?.trim();
        const role = c.v?.Rol?.trim();
        if (!name) return '';
        return role ? `${name} (${role})` : name;
      })
      .filter(Boolean)
      .slice(0, 40);
    if (names.length > 0) {
      sections.push(`=== PERSONAJES ===\n${names.join(', ')}`);
    }
  }

  const places = data?.x?.universos || [];
  if (places.length > 0) {
    const placeNames = places
      .map((u) => u.v?.Nombre?.trim())
      .filter(Boolean)
      .slice(0, 30);
    if (placeNames.length > 0) {
      sections.push(`=== LUGARES / UNIVERSOS ===\n${placeNames.join(', ')}`);
    }
  }

  const events = data?.x?.planificacion || [];
  if (events.length > 0) {
    const eventNames = events
      .map((ev) => ev.v?.Título?.trim() || ev.v?.Nombre?.trim())
      .filter(Boolean)
      .slice(0, 25);
    if (eventNames.length > 0) {
      sections.push(`=== EVENTOS / PLANIFICACIÓN ===\n${eventNames.join(', ')}`);
    }
  }

  return sections.join('\n\n');
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|_[^_\n]+_|`[^`]+`)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (
      ((part.startsWith('*') && part.endsWith('*')) ||
        (part.startsWith('_') && part.endsWith('_'))) &&
      part.length > 2
    ) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-black/10 dark:bg-white/10 font-mono text-[0.9em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderFormattedText(raw: string): React.ReactNode {
  const lines = raw.split('\n');
  return (
    <div className="flex flex-col gap-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={i} className="h-1.5" />;
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={i} className="font-semibold text-sm mt-1">
              {renderInlineMarkdown(trimmed.slice(4))}
            </h4>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h3 key={i} className="font-headline font-semibold text-base mt-1">
              {renderInlineMarkdown(trimmed.slice(3))}
            </h3>
          );
        }
        if (trimmed.startsWith('# ')) {
          return (
            <h2 key={i} className="font-headline font-semibold text-lg mt-1">
              {renderInlineMarkdown(trimmed.slice(2))}
            </h2>
          );
        }
        const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-accent-gold shrink-0" />
              <div className="flex-1 min-w-0">
                {renderInlineMarkdown(bulletMatch[1])}
              </div>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-xs font-semibold text-accent-gold mt-0.5 shrink-0">
                {numMatch[1]}.
              </span>
              <div className="flex-1 min-w-0">
                {renderInlineMarkdown(numMatch[2])}
              </div>
            </div>
          );
        }
        return (
          <p key={i} className="leading-relaxed">
            {renderInlineMarkdown(line)}
          </p>
        );
      })}
    </div>
  );
}

export const AISectionView: React.FC<AISectionViewProps> = ({
  data,
  project: propProject,
  currentProject: propCurrentProject,
  currentChapter,
  previousSection,
  onBack,
  onNavigate,
}) => {
  const activeProject =
    propCurrentProject ??
    propProject ??
    (data && data.p ? data.p[data.cur] ?? null : null);

  const [apiKey, setApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem(API_KEY_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [keyInput, setKeyInput] = useState<string>(apiKey);
  const [showKeyBox, setShowKeyBox] = useState<boolean>(!apiKey);
  const [prompt, setPrompt] = useState<string>('');
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [statusNote, setStatusNote] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);

  const systemContext = useMemo(
    () => buildNantoContext(data, activeProject, currentChapter),
    [data, activeProject, currentChapter]
  );

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSaveKey = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = keyInput.trim();
    setApiKey(cleaned);
    try {
      if (cleaned) {
        localStorage.setItem(API_KEY_STORAGE_KEY, cleaned);
        setShowKeyBox(false);
        setStatusNote('API key guardada.');
      } else {
        localStorage.removeItem(API_KEY_STORAGE_KEY);
        setShowKeyBox(true);
        setStatusNote('API key eliminada.');
      }
    } catch {
      setShowKeyBox(!cleaned);
    }
  };

  const handleBackClick = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (onNavigate) {
      const fallback: SectionId =
        previousSection && previousSection !== 'ia'
          ? previousSection
          : activeProject
            ? 'editor'
            : 'biblioteca';
      onNavigate(fallback);
    }
  };

  const streamGeminiResponse = async (
    key: string,
    userPrompt: string,
    assistantId: string
  ): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: key });
    let lastError: unknown = null;

    for (const modelName of MODEL_CANDIDATES) {
      const maxAttempts = 2;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          setStatusNote(
            attempt > 1
              ? `Reintentando con ${modelName}…`
              : `Respondiendo con ${modelName}…`
          );

          const stream = await ai.models.generateContentStream({
            model: modelName,
            contents: userPrompt,
            config: {
              systemInstruction: systemContext,
            },
          });

          let accumulated = '';
          for await (const chunk of stream) {
            const piece = extractChunkText(chunk);
            if (!piece) continue;
            accumulated += piece;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: accumulated } : m
              )
            );
          }

          if (!accumulated.trim()) {
            throw new Error(
              'La IA respondió vacía. Intenta reformular tu pregunta.'
            );
          }

          return modelName;
        } catch (err) {
          lastError = err;
          if (isDemandError(err) && attempt < maxAttempts) {
            await sleep(1400);
            continue;
          }
          break;
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('No se pudo obtener respuesta de la IA.');
  };

  const handleSend = useCallback(
    async (customPrompt?: string) => {
      const textToSend = (customPrompt ?? prompt).trim();
      if (!textToSend || loading) return;

      if (!apiKey.trim()) {
        setShowKeyBox(true);
        setStatusNote('Ingresa y guarda tu API key antes de enviar.');
        return;
      }

      const now = Date.now();
      const userMsg: AiMessage = {
        id: `${now}-u`,
        role: 'user',
        text: textToSend,
      };
      const assistantId = `${now}-a`;
      const placeholderMsg: AiMessage = {
        id: assistantId,
        role: 'assistant',
        text: '',
      };

      setMessages((prev) => [...prev, userMsg, placeholderMsg]);
      if (!customPrompt) setPrompt('');
      setLoading(true);
      setStatusNote('Conectando con Gemini…');

      try {
        const modelUsed = await streamGeminiResponse(
          apiKey.trim(),
          textToSend,
          assistantId
        );
        setStatusNote(`Listo · ${modelUsed}`);
      } catch (err) {
        const rawMsg =
          err instanceof Error ? err.message : 'Error desconocido al consultar.';
        const friendly = isDemandError(err)
          ? 'El modelo reporta alta demanda o límite de peticiones en este momento. Espera unos segundos y vuelve a intentar.'
          : rawMsg;

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: friendly, isError: true } : m
          )
        );
        setStatusNote('Error en la consulta');
      } finally {
        setLoading(false);
      }
    },
    [apiKey, loading, prompt, systemContext]
  );

  const handleCopy = (msg: AiMessage) => {
    void navigator.clipboard?.writeText(msg.text);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const worksCount = data?.p?.length || (activeProject ? 1 : 0);

  const quickPrompts = [
    '¿Qué obras tengo guardadas y cuál es su estado?',
    activeProject?.t
      ? `Dame 3 ideas de escena para "${activeProject.t}"`
      : 'Dame 3 ideas de escena para un capítulo',
    'Ayúdame a pulir un diálogo con tensión',
  ];

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-4 pb-24">
      <header className="flex items-center justify-between gap-3 rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleBackClick}
            aria-label="Volver atrás"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs sm:text-sm font-medium hover:border-accent-gold transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Atrás</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-accent-gold shrink-0" />
              <h1 className="font-headline text-xl sm:text-2xl font-medium truncate">
                Centro de IA
              </h1>
            </div>
            <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {worksCount > 0
                ? `${worksCount} ${worksCount === 1 ? 'obra' : 'obras'} conectadas`
                : 'Sin obras aún'}
              {activeProject?.t ? ` · Activa: ${activeProject.t}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setKeyInput(apiKey);
              setShowKeyBox((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs font-medium hover:border-accent-gold transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5 text-accent-gold" />
            <span>{apiKey ? 'Key lista' : 'Poner key'}</span>
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setStatusNote('');
              }}
              aria-label="Limpiar chat"
              title="Limpiar chat"
              className="p-2 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface hover:border-accent-gold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {showKeyBox && (
        <form
          onSubmit={handleSaveKey}
          className="rounded-2xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-2.5"
        >
          <label className="text-xs font-semibold">
            API Key de Google Gemini
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="AIzaSy..."
              className="flex-1 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-3.5 py-2 text-xs font-mono focus:outline-none focus:border-accent-gold"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Guardar key
            </button>
          </div>
        </form>
      )}

      <section className="rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 p-4 sm:p-6 min-h-[300px] max-h-[55vh] overflow-y-auto flex flex-col gap-3.5">
        {messages.length === 0 && !loading ? (
          <div className="my-auto py-8 flex flex-col items-center text-center gap-3">
            <p className="font-headline text-xl">
              ¿En qué te ayudo con tus historias?
            </p>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              Ya tiene acceso a tus obras, capítulos, personajes, lugares y
              eventos.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => void handleSend(qp)}
                  className="px-3 py-1.5 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface dark:bg-dark-surface text-xs hover:border-accent-gold transition-colors"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col gap-1.5 rounded-2xl p-3.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'self-end max-w-[85%] bg-accent-gold/20 border border-accent-gold/45 text-light-on-surface dark:text-dark-on-surface'
                  : msg.isError
                    ? 'self-start max-w-[92%] bg-red-500/10 border border-red-500/40 text-red-700 dark:text-red-300'
                    : 'self-start max-w-[92%] bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              {msg.role === 'assistant' && !msg.text && loading ? (
                <div className="inline-flex items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <RotateCcw className="w-3.5 h-3.5 animate-spin text-accent-gold" />
                  <span>{statusNote || 'Escribiendo…'}</span>
                </div>
              ) : msg.role === 'assistant' && !msg.isError ? (
                <div className="break-words">{renderFormattedText(msg.text)}</div>
              ) : (
                <div className="whitespace-pre-wrap break-words">{msg.text}</div>
              )}

              {msg.role === 'assistant' && !msg.isError && msg.text && !loading && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopy(msg)}
                    className="inline-flex items-center gap-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-accent-gold"
                  >
                    {copiedId === msg.id ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ))
        )}

        <div ref={threadEndRef} />
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low dark:bg-dark-surface-container-low p-2.5 flex items-end gap-2 shadow-xs"
      >
        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder="Escribe tu pregunta o idea para la IA…"
          className="flex-1 bg-transparent border-0 px-2.5 py-1.5 text-sm resize-none focus:outline-none max-h-36"
        />
        <button
          type="submit"
          disabled={loading || !prompt.trim()}
          aria-label="Enviar consulta"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-accent-gold text-light-on-primary-container text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Enviar</span>
        </button>
      </form>

      {statusNote && !loading && (
        <p className="px-2 text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {statusNote}
        </p>
      )}
    </div>
  );
};

export const AiSectionView = AISectionView;
export default AISectionView;
