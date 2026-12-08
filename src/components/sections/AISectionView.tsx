import React, { useEffect, useMemo, useState } from 'react';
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

type ProviderId = 'gemini' | 'openai' | 'deepseek';

interface ProviderInfo {
  id: ProviderId;
  name: string;
  vendor: string;
  model: string;
  role: string;
  available: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  model?: string;
}

interface CouncilSeatResult {
  id: string;
  title: string;
  focus: string;
  provider: ProviderId;
  model: string;
  content: string;
  error: string | null;
}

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

const FALLBACK_PROVIDERS: ProviderInfo[] = [
  {
    id: 'gemini',
    name: 'Gemini',
    vendor: 'Google',
    model: 'gemini-4-hydrogen',
    role: 'Construcción de mundos, estilo, revisión extensa y coherencia',
    available: true,
  },
  {
    id: 'openai',
    name: 'GPT',
    vendor: 'OpenAI',
    model: 'gpt-4o-mini',
    role: 'Estructura, escaletas y resúmenes de capítulos',
    available: false,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    vendor: 'DeepSeek',
    model: 'deepseek-chat',
    role: 'Continuidad, lógica de trama y cronologías',
    available: false,
  },
];

const PROVIDER_DISPLAY: Record<ProviderId, string> = {
  gemini: 'Gemini',
  openai: 'GPT',
  deepseek: 'DeepSeek',
};

export const AISectionView: React.FC<{
  data: NantoData;
  currentProject: Project | null;
  currentChapter: Chapter | null;
  onNavigate: (section: SectionId) => void;
}> = ({ data, currentProject, currentChapter, onNavigate }) => {
  const [subTab, setSubTab] = useState<'corrector' | 'catalogo' | 'consejo'>(
    'corrector'
  );

  // Proveedores reales desde el servidor
  const [providers, setProviders] =
    useState<ProviderInfo[]>(FALLBACK_PROVIDERS);
  const [selectedProvider, setSelectedProvider] =
    useState<ProviderId>('gemini');

  // Selector de capítulo para Corrector y Consejo
  const [chapterIdx, setChapterIdx] = useState<number>(data.ch || 0);

  useEffect(() => {
    setChapterIdx(data.ch || 0);
  }, [data.cur, data.ch]);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/providers')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { providers?: ProviderInfo[] } | null) => {
        if (!active || !json?.providers?.length) return;
        setProviders(json.providers);
        const firstAvailable = json.providers.find((p) => p.available);
        if (firstAvailable) {
          setSelectedProvider((prev) =>
            json.providers?.some((p) => p.id === prev && p.available)
              ? prev
              : firstAvailable.id
          );
        }
      })
      .catch(() => {
        // Mantiene estado por defecto si no hay conexión
      });
    return () => {
      active = false;
    };
  }, []);

  const targetChapter: Chapter | null = useMemo(() => {
    if (!currentProject) return currentChapter;
    return currentProject.c[chapterIdx] || currentProject.c[0] || null;
  }, [currentProject, chapterIdx, currentChapter]);

  // Estado: Consulta creativa (Modelos y especialidades)
  const [specialty, setSpecialty] = useState<string>('libre');
  const [includeContext, setIncludeContext] = useState<boolean>(true);
  const [promptInput, setPromptInput] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  // Estado: Consejo de IAs
  const [councilQuestion, setCouncilQuestion] = useState<string>('');
  const [councilLoading, setCouncilLoading] = useState<boolean>(false);
  const [councilError, setCouncilError] = useState<string | null>(null);
  const [councilSeats, setCouncilSeats] = useState<CouncilSeatResult[]>([]);
  const [copiedCouncil, setCopiedCouncil] = useState<boolean>(false);

  const activeProviderInfo =
    providers.find((p) => p.id === selectedProvider) || providers[0];

  const buildContextPayload = () => {
    if (!includeContext || !currentProject) return undefined;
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

    return {
      projectTitle: currentProject.t || 'Sin título',
      genre: [currentProject.k, currentProject.g].filter(Boolean).join(' · '),
      synopsis: currentProject.s || '',
      chapterTitle: targetChapter?.t || '',
      chapterText: targetChapter?.x || '',
      charactersSummary: chars,
      worldsSummary: worlds,
    };
  };

  const handleSendPrompt = async (customText?: string) => {
    const queryText = (customText ?? promptInput).trim();
    if (!queryText || sending) return;
    if (!activeProviderInfo?.available) {
      setChatError(
        `${activeProviderInfo?.name || 'Este proveedor'} no tiene clave configurada en el servidor. Selecciona Gemini.`
      );
      return;
    }

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: queryText,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!customText) setPromptInput('');
    setSending(true);
    setChatError(null);

    try {
      const resp = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedProvider,
          specialty,
          prompt: queryText,
          context: buildContextPayload(),
          history: messages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const json = (await resp.json()) as {
        text?: string;
        model?: string;
        provider?: ProviderId;
        error?: string;
      };
      if (!resp.ok || !json.text) {
        throw new Error(json.error || 'No se recibió respuesta de la IA.');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: json.text as string,
          provider: json.provider
            ? PROVIDER_DISPLAY[json.provider]
            : activeProviderInfo.name,
          model: json.model || activeProviderInfo.model,
        },
      ]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Error al consultar la IA.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleRunCouncil = async () => {
    if (councilLoading) return;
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
    try {
      const resp = await fetch('/api/ai/council', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: currentProject?.t || '',
          genre: [currentProject?.k, currentProject?.g]
            .filter(Boolean)
            .join(' · '),
          chapterTitle: targetChapter?.t || '',
          chapterText: text,
          question: q,
        }),
      });
      const json = (await resp.json()) as {
        seats?: CouncilSeatResult[];
        error?: string;
      };
      if (!resp.ok || !Array.isArray(json.seats)) {
        throw new Error(
          json.error || 'No se pudo completar el Consejo de IAs.'
        );
      }
      setCouncilSeats(json.seats);
    } catch (err) {
      setCouncilError(
        err instanceof Error
          ? err.message
          : 'Error al convocar al Consejo de IAs.'
      );
    } finally {
      setCouncilLoading(false);
    }
  };

  const copyAllCouncil = () => {
    const out = councilSeats
      .map(
        (s) =>
          `## ${s.title} (${PROVIDER_DISPLAY[s.provider]} · ${s.model || 'N/A'})\n${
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-headline text-3xl sm:text-4xl font-medium">
            Centro de IA
          </h1>
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Asistencia editorial en servidor con Gemini activo por defecto y
            corrector de solo lectura que nunca altera tu manuscrito.
          </p>
        </div>

        {currentProject && currentProject.c.length > 0 && (
          <label className="flex items-center gap-2 text-xs">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Capítulo:
            </span>
            <select
              value={Math.min(chapterIdx, currentProject.c.length - 1)}
              onChange={(e) => setChapterIdx(Number(e.target.value))}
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
            ['catalogo', 'Modelos y especialidades'],
            ['consejo', 'Consejo de IAs'],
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
                ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. CORRECTOR INTELIGENTE (SOLO LECTURA) */}
      {subTab === 'corrector' && (
        <div className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 sm:p-6">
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

      {/* 2. MODELOS Y ESPECIALIDADES (CONSULTA CREATIVA REAL) */}
      {subTab === 'catalogo' && (
        <div className="flex flex-col gap-5">
          {/* Tarjetas con disponibilidad real del servidor */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {providers.map((p) => {
              const isSelected = selectedProvider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!p.available}
                  onClick={() => setSelectedProvider(p.id)}
                  className={`rounded-xl border p-4 text-left flex flex-col gap-1.5 transition-colors ${
                    isSelected
                      ? 'border-accent-gold bg-accent-gold/10'
                      : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-accent-gold/60'
                  } ${!p.available ? 'opacity-55 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-base font-semibold">
                      {p.name}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        p.available
                          ? 'text-light-primary dark:text-dark-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {p.available ? 'Activo' : 'Sin clave en servidor'}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {p.vendor} · {p.model}
                  </span>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed pt-0.5">
                    {p.role}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Área de conversación editorial */}
          <section className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 sm:p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Especialidad editorial"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="rounded-lg bg-light-background dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-1.5 text-xs font-medium"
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
                    onChange={(e) => setIncludeContext(e.target.checked)}
                    className="accent-accent-gold"
                  />
                  <span>
                    {currentProject
                      ? `Incluir contexto de «${currentProject.t || 'Obra'}»`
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

            {/* Sugerencias rápidas cuando no hay mensajes */}
            {messages.length === 0 ? (
              <div className="flex flex-col gap-2 py-2">
                <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Prueba una consulta rápida con {activeProviderInfo.name}:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSendPrompt(qp)}
                      className="p-3 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-black/40 text-left text-xs hover:border-accent-gold transition-colors"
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
                        : 'bg-light-background dark:bg-black/50 border border-light-outline-variant dark:border-dark-outline-variant self-start max-w-full w-full'
                    }`}
                  >
                    {m.role === 'assistant' && (
                      <div className="flex items-center justify-between gap-2 mb-1.5 text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <span>
                          {m.provider} · {m.model}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(m.content);
                            setCopiedMsgId(m.id);
                            window.setTimeout(() => setCopiedMsgId(null), 1500);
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
                    Consultando a {activeProviderInfo.name}…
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
                placeholder={`Pregúntale a ${activeProviderInfo.name} sobre tu escena, personajes o mundo…`}
                className="flex-1 rounded-xl bg-light-background dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold resize-none"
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
                <span className="hidden sm:inline">Enviar</span>
              </button>
            </form>
          </section>
        </div>
      )}

      {/* 3. CONSEJO DE IAS (4 PERSPECTIVAS EN PARALELO) */}
      {subTab === 'consejo' && (
        <div className="flex flex-col gap-4">
          <section className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-headline text-2xl font-medium flex items-center gap-2">
                  <Users className="w-5 h-5 text-accent-gold shrink-0" />
                  Consejo de IAs en paralelo
                </h2>
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  Evalúa tu capítulo simultáneamente desde 4 mesas editoriales:
                  Estructura (GPT), Estilo (Gemini), Coherencia (DeepSeek) y
                  Síntesis editorial (Gemini).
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

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                maxLength={1000}
                value={councilQuestion}
                onChange={(e) => setCouncilQuestion(e.target.value)}
                placeholder={
                  targetChapter?.x?.trim()
                    ? 'Duda opcional (ej. ¿El giro final se siente creíble?)'
                    : 'Escribe una premisa o duda para el Consejo (o abre un capítulo con texto)…'
                }
                className="flex-1 rounded-xl bg-light-background dark:bg-black border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-gold"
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

            {currentProject && targetChapter && (
              <span className="text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Analizará: {currentProject.t || 'Sin título'} ·{' '}
                {targetChapter.t || 'Sin título'} (
                {(targetChapter.x || '').trim().split(/\s+/).filter(Boolean)
                  .length}{' '}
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

          {councilSeats.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {councilSeats.map((seat) => (
                <article
                  key={seat.id}
                  className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-5 flex flex-col gap-2.5"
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
                      {PROVIDER_DISPLAY[seat.provider]}
                    </span>
                  </div>
                  {seat.error ? (
                    <p className="text-xs text-red-500">{seat.error}</p>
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
