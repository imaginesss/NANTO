import React, { useEffect, useMemo, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import {
  getGeminiApiKey,
  saveGeminiApiKey,
  removeGeminiApiKey,
} from '../../lib/aiConfig';
import {
  Check,
  Copy,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Chapter,
  NantoData,
  Project,
  SectionId,
} from '../../types/nanto';
import { ReviewReadOnlyView } from './EditorSubViews';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
}

interface CouncilSeatResult {
  id: string;
  title: string;
  focus: string;
  model: string;
  content: string;
  error: string | null;
}

const GEMINI_MODEL = 'gemini-3.8-flash';

const SPECIALTIES = [
  { id: 'libre', label: 'Consulta libre' },
  { id: 'mundo', label: 'Construcción de mundo' },
  { id: 'dialogo', label: 'Diálogos y voz' },
  { id: 'estructura', label: 'Estructura y escaleta' },
  { id: 'coherencia', label: 'Coherencia y continuidad' },
  { id: 'ideas', label: 'Lluvia de ideas' },
] as const;

const QUICK_PROMPTS = [
  'Propón 3 formas de aumentar la tensión al final de este capítulo.',
  '¿Los diálogos suenan naturales y con voz propia para cada personaje?',
  'Detecta posibles huecos de continuidad o dudas que podría tener un lector.',
  'Sugiéreme 4 ideas de giro narrativo sin clichés para continuar la escena.',
] as const;

const COUNCIL_SEATS_CONFIG = [
  {
    id: 'estructura',
    title: 'Estructura y ritmo',
    focus: 'Ritmo narrativo, escenas, ganchos y progresión de la trama',
    instruction:
      'Eres un editor de ficción enfocado en estructura, ritmo y tensión narrativa. Sé concreto, claro y constructivo en español.',
  },
  {
    id: 'estilo',
    title: 'Estilo y prosa',
    focus: 'Claridad, imágenes, tono y naturalidad de los diálogos',
    instruction:
      'Eres un editor de estilo literario. Analiza la prosa, el tono y los diálogos, y da sugerencias prácticas en español.',
  },
  {
    id: 'coherencia',
    title: 'Coherencia y continuidad',
    focus: 'Lógica interna, motivaciones de personajes y posibles cabos sueltos',
    instruction:
      'Eres un revisor de continuidad y coherencia narrativa. Detecta inconsistencias, dudas del lector o detalles por cuidar en español.',
  },
  {
    id: 'sintesis',
    title: 'Síntesis editorial',
    focus: 'Prioridades inmediatas para el siguiente borrador',
    instruction:
      'Eres un director editorial. Resume los 3 puntos más accionables para mejorar este capítulo o idea en español.',
  },
] as const;

function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();

  if (!apiKey) {
    throw new Error(
      'Configura tu API Key de Gemini en los ajustes de NANTO.'
    );
  }

  return new GoogleGenAI({ apiKey });
}

async function generateWithGemini(
  prompt: string,
  systemInstruction?: string
): Promise<string> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config: systemInstruction ? { systemInstruction } : undefined,
  });

  const out = response.text?.trim();

  if (!out) {
    throw new Error('Gemini no devolvió una respuesta de texto.');
  }

  return out;
}

export const AISectionView: React.FC<{
  data: NantoData;
  currentProject: Project | null;
  currentChapter: Chapter | null;
  onNavigate: (section: SectionId) => void;
}> = ({ data, currentProject, currentChapter, onNavigate }) => {
  const [subTab, setSubTab] = useState<
    'corrector' | 'catalogo' | 'consejo'
  >('corrector');

  // Estado del capítulo seleccionado
  const [chapterIdx, setChapterIdx] = useState<number>(data.ch || 0);

  // Estado de la API Key
  const [hasApiKey, setHasApiKey] = useState(
    () => Boolean(getGeminiApiKey())
  );

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [keyMessage, setKeyMessage] = useState('');

  const handleSaveApiKey = () => {
    try {
      const key = apiKeyInput.trim();

      if (!key) {
        setKeyMessage('Introduce una API Key válida.');
        return;
      }

      saveGeminiApiKey(key);
      setHasApiKey(true);
      setApiKeyInput('');
      setKeyMessage('API Key guardada correctamente.');
    } catch (error) {
      setKeyMessage(
        error instanceof Error
          ? error.message
          : 'No se pudo guardar la clave.'
      );
    }
  };

  const handleRemoveApiKey = () => {
    try {
      removeGeminiApiKey();
      setHasApiKey(false);
      setApiKeyInput('');
      setKeyMessage('API Key eliminada.');
    } catch {
      setKeyMessage('No se pudo eliminar la clave.');
    }
  };

  // Sincronizar capítulo seleccionado
  useEffect(() => {
    setChapterIdx(data.ch || 0);
  }, [data.cur, data.ch]);

  const targetChapter: Chapter | null = useMemo(() => {
    if (!currentProject) return currentChapter;

    return (
      currentProject.c[chapterIdx] ||
      currentProject.c[0] ||
      null
    );
  }, [currentProject, chapterIdx, currentChapter]);

  // Estado de Consulta Gemini
  const [specialty, setSpecialty] = useState<string>('libre');
  const [includeContext, setIncludeContext] = useState(true);
  const [promptInput, setPromptInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  // Estado del Consejo editorial
  const [councilQuestion, setCouncilQuestion] = useState('');
  const [councilLoading, setCouncilLoading] = useState(false);
  const [councilError, setCouncilError] = useState<string | null>(null);
  const [councilSeats, setCouncilSeats] = useState<CouncilSeatResult[]>([]);
  const [copiedCouncil, setCopiedCouncil] = useState(false);

  // Construir contexto de la obra
  const buildContextText = () => {
    if (!includeContext || !currentProject) return '';

    const chars = data.x.personajes
      .slice(0, 12)
      .map((c) => {
        const name = c.v.Nombre || 'Sin nombre';
        const role = c.rol ? ` (${c.rol})` : '';
        const desc = c.v['Descripción']
          ? `: ${c.v['Descripción'].slice(0, 120)}`
          : '';

        return `- ${name}${role}${desc}`;
      })
      .join('\n');

    const worlds = data.x.universos
      .slice(0, 12)
      .map(
        ([name, kind, desc]) =>
          `- ${name || 'Lugar'}${kind ? ` (${kind})` : ''}${
            desc ? `: ${desc.slice(0, 120)}` : ''
          }`
      )
      .join('\n');

    const chapterSnippet = (targetChapter?.x || '').slice(0, 3500);

    return [
      `Obra: ${currentProject.t || 'Sin título'}`,
      `Tipo/Género: ${
        [currentProject.k, currentProject.g]
          .filter(Boolean)
          .join(' · ') || 'No especificado'
      }`,
      currentProject.s ? `Sinopsis: ${currentProject.s}` : '',
      targetChapter?.t ? `Capítulo: ${targetChapter.t}` : '',
      chars ? `Personajes:\n${chars}` : '',
      worlds ? `Universos/Lugares:\n${worlds}` : '',
      chapterSnippet
        ? `Extracto del capítulo:\n${chapterSnippet}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  };

  // Enviar consulta a Gemini
  const handleSendPrompt = async (customText?: string) => {
    const queryText = (customText ?? promptInput).trim();

    if (!queryText || sending) return;

    if (!getGeminiApiKey()) {
      setChatError(
        'Configura tu API Key de Gemini antes de realizar una consulta.'
      );
      return;
    }

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: queryText,
    };

    const historySlice = messages.slice(-6);

    setMessages((prev) => [...prev, userMsg]);

    if (!customText) {
      setPromptInput('');
    }

    setSending(true);
    setChatError(null);

    try {
      const specialtyLabel =
        SPECIALTIES.find((s) => s.id === specialty)?.label ||
        'Consulta libre';

      const contextBlock = buildContextText();

      const historyBlock = historySlice
        .map(
          (m) =>
            `${m.role === 'user' ? 'Autor' : 'Gemini'}: ${m.content}`
        )
        .join('\n\n');

      const fullPrompt = [
        contextBlock
          ? `CONTEXTO DE LA OBRA:\n${contextBlock}`
          : '',
        historyBlock
          ? `CONVERSACIÓN PREVIA:\n${historyBlock}`
          : '',
        `CONSULTA (${specialtyLabel}):\n${queryText}`,
      ]
        .filter(Boolean)
        .join('\n\n---\n\n');

      const reply = await generateWithGemini(
        fullPrompt,
        `Eres el asistente editorial de NANTO especializado en "${specialtyLabel}". Responde en español de forma clara, útil y directa.`
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: reply,
          model: GEMINI_MODEL,
        },
      ]);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Error al consultar Gemini.'
      );
    } finally {
      setSending(false);
    }
  };

  // Ejecutar Consejo editorial
  const handleRunCouncil = async () => {
    if (councilLoading) return;

    if (!getGeminiApiKey()) {
      setCouncilError(
        'Configura tu API Key de Gemini antes de convocar al Consejo.'
      );
      return;
    }

    const text = targetChapter?.x?.trim() || '';
    const q = councilQuestion.trim();

    if (!text && !q) {
      setCouncilError(
        'Abre un capítulo con texto o escribe una duda específica para el Consejo.'
      );
      return;
    }

    setCouncilLoading(true);
    setCouncilError(null);

    const baseMaterial = [
      currentProject?.t
        ? `Obra: ${currentProject.t}`
        : '',
      targetChapter?.t
        ? `Capítulo: ${targetChapter.t}`
        : '',
      q ? `Pregunta del autor: ${q}` : '',
      text
        ? `Texto del capítulo:\n${text.slice(0, 4000)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const results = await Promise.all(
        COUNCIL_SEATS_CONFIG.map(
          async (seat): Promise<CouncilSeatResult> => {
            try {
              const content = await generateWithGemini(
                `Analiza desde el enfoque "${seat.title}" (${seat.focus}):\n\n${baseMaterial}`,
                seat.instruction
              );

              return {
                id: seat.id,
                title: seat.title,
                focus: seat.focus,
                model: GEMINI_MODEL,
                content,
                error: null,
              };
            } catch (err) {
              return {
                id: seat.id,
                title: seat.title,
                focus: seat.focus,
                model: GEMINI_MODEL,
                content: '',
                error:
                  err instanceof Error
                    ? err.message
                    : 'No se pudo generar esta perspectiva.',
              };
            }
          }
        )
      );

      setCouncilSeats(results);
    } catch (err) {
      setCouncilError(
        err instanceof Error
          ? err.message
          : 'Error al convocar al Consejo de Gemini.'
      );
    } finally {
      setCouncilLoading(false);
    }
  };

  // Copiar todas las perspectivas del Consejo
  const copyAllCouncil = () => {
    const out = councilSeats
      .map(
        (s) =>
          `## ${s.title} (Gemini · ${s.model})\n${
            s.error ? `Error: ${s.error}` : s.content
          }`
      )
      .join('\n\n');

    void navigator.clipboard?.writeText(out);

    setCopiedCouncil(true);
    window.setTimeout(() => setCopiedCouncil(false), 1600);
  };

  return (
    <div className="max-w-5xl w-full mx-auto flex flex-col gap-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-headline text-3xl sm:text-4xl font-medium">
            Centro de IA
          </h1>

          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Potenciado exclusivamente por Gemini ({GEMINI_MODEL}) y corrector
            de solo lectura que nunca altera tu manuscrito.
          </p>
        </div>

        {currentProject && currentProject.c.length > 0 && (
          <label className="flex items-center gap-2 text-xs">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Capítulo:
            </span>

            <select
              value={Math.min(
                chapterIdx,
                currentProject.c.length - 1
              )}
              onChange={(e) =>
                setChapterIdx(Number(e.target.value))
              }
              className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs font-medium max-w-[220px]"
            >
              {currentProject.c.map((c, i) => (
                <option key={i} value={i}>
                  {i + 1}. {c.t || 'Sin título'}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Pestañas */}
      <div
        role="tablist"
        aria-label="Herramientas de IA"
        className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant self-start"
      >
        {(
          [
            ['corrector', 'Corrector inteligente'],
            ['catalogo', 'Consulta Gemini'],
            ['consejo', 'Consejo editorial'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={subTab === id}
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              subTab === id
                ? 'bg-accent-gold text-light-on-primary-container'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. CORRECTOR INTELIGENTE */}
      {subTab === 'corrector' && (
        <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 sm:p-6">
          {currentProject && targetChapter ? (
            <ReviewReadOnlyView
              chapterTitle={`${currentProject.t || 'Sin título'} · ${
                targetChapter.t || 'Sin título'
              }`}
              text={targetChapter.x}
            />
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Abre o crea una obra en el editor para analizar repeticiones,
                ritmo y estilo sin alterar tu texto original.
              </p>

              <button
                type="button"
                onClick={() => onNavigate('biblioteca')}
                className="px-4 py-2 rounded-full bg-accent-gold text-light-on-primary-container text-xs font-medium"
              >
                Ir a Biblioteca
              </button>
            </div>
          )}
        </div>
      )}

      {/* 2. CONSULTA CREATIVA CON GEMINI */}
      {subTab === 'catalogo' && (
        <div className="flex flex-col gap-4">
          {/* Estado de Gemini */}
          <div className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-accent-gold text-light-on-primary-container inline-flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>

              <div>
                <p className="text-sm font-semibold">
                  Gemini activo
                </p>

                <p className="text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Google · {GEMINI_MODEL}
                </p>
              </div>
            </div>

            <span
              className={`text-xs font-medium px-3 py-1 rounded-full ${
                hasApiKey
                  ? 'bg-accent-gold/15 text-light-on-surface dark:text-dark-on-surface'
                  : 'bg-red-500/15 text-red-600 dark:text-red-400'
              }`}
            >
              {hasApiKey
                ? 'Clave lista'
                : 'Configura tu API Key de Gemini'}
            </span>
          </div>

          {/* Configuración de API Key */}
          <section className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-semibold">
                Mi API Key de Gemini
              </h3>

              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                Conecta tu propia cuenta de Google AI Studio.
              </p>
            </div>

            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={
                hasApiKey
                  ? 'Clave guardada · introduce otra para cambiarla'
                  : 'Pega aquí tu API Key'
              }
              autoComplete="off"
              className="w-full rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3 py-3 text-sm"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSaveApiKey}
                disabled={!apiKeyInput.trim()}
                className="rounded-xl bg-accent-gold px-4 py-2 text-xs font-medium text-light-on-primary-container disabled:opacity-40"
              >
                Guardar clave
              </button>

              {hasApiKey && (
                <button
                  type="button"
                  onClick={handleRemoveApiKey}
                  className="rounded-xl border border-red-500/40 px-4 py-2 text-xs text-red-500"
                >
                  Eliminar clave
                </button>
              )}
            </div>

            {keyMessage && (
              <p
                role="status"
                className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                {keyMessage}
              </p>
            )}
          </section>

          {/* Consulta creativa */}
          <section className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Especialidad editorial"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs font-medium"
                >
                  {SPECIALTIES.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      Enfoque: {sp.label}
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-1.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeContext}
                    disabled={!currentProject}
                    onChange={(e) =>
                      setIncludeContext(e.target.checked)
                    }
                    className="accent-accent-gold"
                  />

                  <span>
                    {currentProject
                      ? `Incluir contexto de «${
                          currentProject.t || 'Obra'
                        }»`
                      : 'Sin obra activa para contexto'}
                  </span>
                </label>
              </div>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setChatError(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Limpiar chat
                </button>
              )}
            </div>

            {/* Mensajes y consultas rápidas */}
            {messages.length === 0 ? (
              <div className="flex flex-col gap-2 py-1">
                <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Prueba una consulta rápida con Gemini:
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSendPrompt(qp)}
                      className="p-3 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-left text-xs hover:border-accent-gold transition-colors"
                    >
                      {qp}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 max-h-[46vh] overflow-y-auto pr-1">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-accent-gold/15 border border-accent-gold/40 self-end max-w-[85%]'
                        : 'bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant self-start w-full'
                    }`}
                  >
                    {m.role === 'assistant' && (
                      <div className="flex items-center justify-between gap-2 mb-1.5 text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <span>
                          Gemini · {m.model || GEMINI_MODEL}
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(
                              m.content
                            );

                            setCopiedMsgId(m.id);

                            window.setTimeout(
                              () => setCopiedMsgId(null),
                              1500
                            );
                          }}
                          className="inline-flex items-center gap-1 hover:text-light-on-surface dark:hover:text-dark-on-surface"
                        >
                          {copiedMsgId === m.id ? (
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
                    )}

                    <div>{m.content}</div>
                  </div>
                ))}

                {sending && (
                  <div className="inline-flex items-center gap-2 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant px-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-gold" />
                    Consultando a Gemini…
                  </div>
                )}
              </div>
            )}

            {chatError && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs"
              >
                {chatError}
              </div>
            )}

            {/* Campo de consulta */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendPrompt();
              }}
              className="flex gap-2 items-end"
            >
              <textarea
                rows={2}
                maxLength={4000}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendPrompt();
                  }
                }}
                placeholder="Pregúntale a Gemini sobre tu escena, personajes o mundo…"
                className="flex-1 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold resize-none"
              />

              <button
                type="submit"
                disabled={sending || !promptInput.trim()}
                className="h-11 px-4 rounded-xl bg-accent-gold text-light-on-primary-container text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-45 shrink-0"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}

                <span className="hidden sm:inline">
                  Enviar
                </span>
              </button>
            </form>
          </section>
        </div>
      )}

      {/* 3. CONSEJO EDITORIAL */}
      {subTab === 'consejo' && (
        <div className="flex flex-col gap-4">
          <section className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-headline text-2xl font-medium flex items-center gap-2">
                  <Users className="w-5 h-5 text-accent-gold shrink-0" />
                  Consejo editorial con Gemini
                </h2>

                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  Analiza tu capítulo desde 4 perspectivas con Gemini:
                  Estructura, Estilo, Coherencia y Síntesis editorial.
                </p>
              </div>

              {councilSeats.length > 0 && (
                <button
                  type="button"
                  onClick={copyAllCouncil}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant text-xs font-medium hover:border-accent-gold"
                >
                  {copiedCouncil ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-accent-gold" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar todo
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Pregunta para el Consejo */}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                maxLength={1000}
                value={councilQuestion}
                onChange={(e) =>
                  setCouncilQuestion(e.target.value)
                }
                placeholder={
                  targetChapter?.x?.trim()
                    ? 'Duda opcional (ej. ¿El giro final se siente creíble?)'
                    : 'Escribe una premisa o duda para el Consejo (o abre un capítulo con texto)…'
                }
                className="flex-1 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
              />

              <button
                type="button"
                disabled={councilLoading}
                onClick={() => void handleRunCouncil()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-accent-gold text-light-on-primary-container text-xs font-medium hover:opacity-90 disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                {councilLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Convocando…
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Convocar Consejo
                  </>
                )}
              </button>
            </div>

            {/* Información del capítulo */}
            {currentProject && targetChapter && (
              <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Analizará: {currentProject.t || 'Sin título'} ·{' '}
                {targetChapter.t || 'Sin título'} (
                {(targetChapter.x || '')
                  .trim()
                  .split(/\s+/)
                  .filter(Boolean).length}{' '}
                palabras)
              </span>
            )}

            {councilError && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs"
              >
                {councilError}
              </div>
            )}
          </section>

          {/* Resultados del Consejo */}
          {councilSeats.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {councilSeats.map((seat) => (
                <article
                  key={seat.id}
                  className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 pb-2">
                    <div>
                      <h3 className="font-headline text-xl font-medium">
                        {seat.title}
                      </h3>

                      <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {seat.focus}
                      </p>
                    </div>

                    <span className="text-[11px] font-mono text-light-primary dark:text-dark-primary shrink-0">
                      Gemini
                    </span>
                  </div>

                  {seat.error ? (
                    <p className="text-xs text-red-500">
                      {seat.error}
                    </p>
                  ) : (
                    <div className="text-sm leading-relaxed whitespace-pre-wrap text-light-on-surface dark:text-dark-on-surface">
                      {seat.content}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
