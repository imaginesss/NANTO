import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { NantoData, Project, SectionId } from '../../types/nanto';

interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

export interface AISectionViewProps {
  data?: NantoData;
  project?: Project | null;
  previousSection?: SectionId;
  onBack?: () => void;
  onNavigate?: (section: SectionId) => void;
}

const API_KEY_STORAGE_KEY = 'nanto_gemini_api_key_v1';
const MODEL_CANDIDATES = ['gemini-3.8-flash', 'gemini-2.5-flash'];

function extractResponseText(response: unknown): string {
  if (!response || typeof response !== 'object') return '';
  const r = response as {
    text?: string | (() => string);
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  if (typeof r.text === 'string' && r.text.trim()) {
    return r.text.trim();
  }
  if (typeof r.text === 'function') {
    const fnText = r.text();
    if (typeof fnText === 'string' && fnText.trim()) return fnText.trim();
  }

  const partsText = (r.candidates || [])
    .flatMap((c) => c.content?.parts || [])
    .map((p) => p.text || '')
    .join('')
    .trim();

  return partsText;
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

export const AISectionView: React.FC<AISectionViewProps> = ({
  data,
  project: propProject,
  previousSection,
  onBack,
  onNavigate,
}) => {
  const activeProject =
    propProject ?? (data && data.p ? data.p[data.cur] ?? null : null);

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

  const callGeminiWithRetry = async (
    key: string,
    userPrompt: string
  ): Promise<{ text: string; modelUsed: string }> => {
    const ai = new GoogleGenAI({ apiKey: key });
    const contextHeader = activeProject?.t
      ? `Obra activa: "${activeProject.t}" (${activeProject.k || 'Novela'}${
          activeProject.g ? `, ${activeProject.g}` : ''
        }).\n`
      : '';

    const fullContents = `${contextHeader}Consulta del autor:\n${userPrompt}`;
    let lastError: unknown = null;

    for (const modelName of MODEL_CANDIDATES) {
      const maxAttempts = 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          if (attempt > 1) {
            setStatusNote(
              `Alta demanda en ${modelName}, reintentando (${attempt}/${maxAttempts})…`
            );
          } else {
            setStatusNote(`Consultando ${modelName}…`);
          }

          const response = await ai.models.generateContent({
            model: modelName,
            contents: fullContents,
          });

          const parsedText = extractResponseText(response);
          if (!parsedText) {
            throw new Error(
              'La IA respondió vacía. Intenta reformular tu pregunta.'
            );
          }

          return { text: parsedText, modelUsed: modelName };
        } catch (err) {
          lastError = err;
          if (isDemandError(err) && attempt < maxAttempts) {
            await sleep(attempt * 1800);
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

      const userMsg: AiMessage = {
        id: `${Date.now()}-u`,
        role: 'user',
        text: textToSend,
      };

      setMessages((prev) => [...prev, userMsg]);
      if (!customPrompt) setPrompt('');
      setLoading(true);
      setStatusNote('Conectando con Gemini…');

      try {
        const { text, modelUsed } = await callGeminiWithRetry(
          apiKey.trim(),
          textToSend
        );
        const aiMsg: AiMessage = {
          id: `${Date.now()}-a`,
          role: 'assistant',
          text,
        };
        setMessages((prev) => [...prev, aiMsg]);
        setStatusNote(`Respondido con ${modelUsed}`);
      } catch (err) {
        const rawMsg =
          err instanceof Error ? err.message : 'Error desconocido al consultar.';
        const friendly = isDemandError(err)
          ? 'El modelo reporta alta demanda o límite de peticiones en este momento. Espera unos segundos y vuelve a intentar.'
          : rawMsg;

        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-err`,
            role: 'assistant',
            text: friendly,
            isError: true,
          },
        ]);
        setStatusNote('Error en la consulta');
      } finally {
        setLoading(false);
      }
    },
    [apiKey, loading, prompt, activeProject]
  );

  const handleCopy = (msg: AiMessage) => {
    void navigator.clipboard?.writeText(msg.text);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const quickPrompts = [
    activeProject?.t
      ? `Dame 3 ideas de escena para "${activeProject.t}"`
      : 'Dame 3 ideas de escena para un capítulo',
    'Ayúdame a pulir un diálogo con tensión',
    'Revisa posibles incoherencias en mi trama',
  ];

  return (
    <div className="max-w-4xl w-full mx-auto flex flex-col gap-4 pb-24">
      {/* Cabecera superior con botón Atrás a la izquierda */}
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
            {activeProject?.t && (
              <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Obra: {activeProject.t}
              </p>
            )}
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

      {/* Panel de API Key */}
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

      {/* Conversación / Respuestas */}
      <section className="rounded-3xl border border-light-outline-variant/65 dark:border-dark-outline-variant/65 bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 p-4 sm:p-6 min-h-[300px] max-h-[55vh] overflow-y-auto flex flex-col gap-3.5">
        {messages.length === 0 && !loading ? (
          <div className="my-auto py-8 flex flex-col items-center text-center gap-3">
            <p className="font-headline text-xl">
              ¿En qué te ayudo con tu historia?
            </p>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              Pide ideas de escenas, diálogos, lluvia de nombres o revisión de
              ritmo.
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
              <div className="whitespace-pre-wrap break-words">{msg.text}</div>

              {msg.role === 'assistant' && !msg.isError && (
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

        {loading && (
          <div className="self-start inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <RotateCcw className="w-3.5 h-3.5 animate-spin text-accent-gold" />
            <span>{statusNote || 'Generando respuesta…'}</span>
          </div>
        )}

        <div ref={threadEndRef} />
      </section>

      {/* Caja de entrada */}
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
