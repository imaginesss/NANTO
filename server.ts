import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI, Type } from '@google/genai';

type ProviderId = 'gemini' | 'openai' | 'deepseek';

interface ProviderInfo {
  id: ProviderId;
  name: string;
  vendor: string;
  model: string;
  role: string;
  available: boolean;
}

const GEMINI_DEFAULT_MODEL = 'gemini-4-hydrogen';
const OPENAI_DEFAULT_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const DEEPSEEK_DEFAULT_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

function hasKey(name: string): boolean {
  const val = process.env[name];
  if (!val) return false;
  const trimmed = val.trim();
  return (
    trimmed.length > 0 &&
    trimmed !== 'MY_GEMINI_API_KEY' &&
    !trimmed.startsWith('YOUR_')
  );
}

function getGeminiClient(): GoogleGenAI {
  if (!hasKey('GEMINI_API_KEY')) {
    throw new Error('GEMINI_API_KEY no está configurada en el servidor.');
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getProviders(): ProviderInfo[] {
  return [
    {
      id: 'gemini',
      name: 'Gemini',
      vendor: 'Google',
      model: GEMINI_DEFAULT_MODEL,
      role: 'Construcción de mundos, estilo, revisión extensa y coherencia',
      available: hasKey('GEMINI_API_KEY'),
    },
    {
      id: 'openai',
      name: 'GPT',
      vendor: 'OpenAI',
      model: OPENAI_DEFAULT_MODEL,
      role: 'Estructura, escaletas y resúmenes de capítulos',
      available: hasKey('OPENAI_API_KEY'),
    },
    {
      id: 'deepseek',
      name: 'DeepSeek',
      vendor: 'DeepSeek',
      model: DEEPSEEK_DEFAULT_MODEL,
      role: 'Continuidad, lógica de trama y cronologías',
      available: hasKey('DEEPSEEK_API_KEY'),
    },
  ];
}

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

async function callProviderText(params: {
  provider: ProviderId;
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
}): Promise<{ text: string; model: string; provider: ProviderId }> {
  const { provider, systemInstruction, userPrompt, temperature = 0.7 } = params;

  if (provider === 'gemini') {
    const ai = getGeminiClient();
    const res = await ai.models.generateContent({
      model: GEMINI_DEFAULT_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction,
        temperature,
      },
    });
    const text = (res.text || '').trim();
    if (!text) {
      throw new Error('Gemini devolvió una respuesta vacía.');
    }
    return { text, model: GEMINI_DEFAULT_MODEL, provider: 'gemini' };
  }

  if (provider === 'openai') {
    if (!hasKey('OPENAI_API_KEY')) {
      throw new Error(
        'OpenAI no está configurado en el servidor (falta OPENAI_API_KEY).'
      );
    }
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: OPENAI_DEFAULT_MODEL,
        temperature,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(45000),
    });
    if (!resp.ok) {
      throw new Error(`OpenAI respondió con estado ${resp.status}.`);
    }
    const json = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = (json.choices?.[0]?.message?.content || '').trim();
    if (!text) throw new Error('OpenAI devolvió una respuesta vacía.');
    return { text, model: OPENAI_DEFAULT_MODEL, provider: 'openai' };
  }

  if (provider === 'deepseek') {
    if (!hasKey('DEEPSEEK_API_KEY')) {
      throw new Error(
        'DeepSeek no está configurado en el servidor (falta DEEPSEEK_API_KEY).'
      );
    }
    const resp = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: DEEPSEEK_DEFAULT_MODEL,
        temperature,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(45000),
    });
    if (!resp.ok) {
      throw new Error(`DeepSeek respondió con estado ${resp.status}.`);
    }
    const json = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = (json.choices?.[0]?.message?.content || '').trim();
    if (!text) throw new Error('DeepSeek devolvió una respuesta vacía.');
    return { text, model: DEEPSEEK_DEFAULT_MODEL, provider: 'deepseek' };
  }

  throw new Error('Proveedor de IA no soportado.');
}

const SPECIALTY_PROMPTS: Record<string, string> = {
  libre:
    'Eres un editor literario experto en ficción, guion y narrativa en español. Responde con claridad, criterio editorial y respeto absoluto por la voz del autor.',
  mundo:
    'Eres especialista en construcción de mundos (worldbuilding): sistemas de reglas, geografía, historia, cultura y consecuencias lógicas. Propón ideas coherentes y concretas en español.',
  dialogo:
    'Eres especialista en diálogos, subtexto y voz de personajes. Ayuda a que cada personaje suene distinto y natural en español, sin reescribir el manuscrito salvo ejemplos breves.',
  estructura:
    'Eres especialista en estructura narrativa, escaletas, arcos de personaje, ritmo y giros. Da recomendaciones claras y accionables en español.',
  coherencia:
    'Eres editor de continuidad. Detecta posibles contradicciones, huecos de trama, motivaciones poco claras o problemas cronológicos en español.',
  ideas:
    'Eres compañero creativo de lluvia de ideas. Ofrece 3 a 5 alternativas variadas, originales y sin clichés en español.',
};

const VALID_PROVIDERS = new Set<ProviderId>([
  'gemini',
  'openai',
  'deepseek',
]);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '512kb' }));

  // Estado real de proveedores configurados en el servidor
  app.get('/api/ai/providers', (_req: Request, res: Response) => {
    res.json({ providers: getProviders() });
  });

  // Consulta creativa con proveedor seleccionable y contexto opcional
  app.post('/api/ai/generate', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawProvider = String(body.provider || 'gemini') as ProviderId;
      const provider: ProviderId = VALID_PROVIDERS.has(rawProvider)
        ? rawProvider
        : 'gemini';
      const prompt = clampString(body.prompt, 4000).trim();
      if (!prompt) {
        res.status(400).json({ error: 'Escribe una consulta para continuar.' });
        return;
      }

      const specialty = clampString(body.specialty || 'libre', 32);
      const systemInstruction =
        SPECIALTY_PROMPTS[specialty] || SPECIALTY_PROMPTS.libre;

      const contextParts: string[] = [];
      const ctx = (body.context || {}) as Record<string, unknown>;
      if (ctx && typeof ctx === 'object') {
        const projectTitle = clampString(ctx.projectTitle, 140).trim();
        const genre = clampString(ctx.genre, 100).trim();
        const synopsis = clampString(ctx.synopsis, 1500).trim();
        const chapterTitle = clampString(ctx.chapterTitle, 160).trim();
        const chapterText = clampString(ctx.chapterText, 18000).trim();
        const charactersSummary = clampString(ctx.charactersSummary, 2500).trim();
        const worldsSummary = clampString(ctx.worldsSummary, 2500).trim();

        if (projectTitle) contextParts.push(`Obra: ${projectTitle}`);
        if (genre) contextParts.push(`Categoría/Género: ${genre}`);
        if (synopsis) contextParts.push(`Sinopsis: ${synopsis}`);
        if (charactersSummary)
          contextParts.push(`Personajes:\n${charactersSummary}`);
        if (worldsSummary) contextParts.push(`Universo:\n${worldsSummary}`);
        if (chapterTitle || chapterText) {
          contextParts.push(
            `Capítulo activo (${chapterTitle || 'Sin título'}):\n"""\n${chapterText}\n"""`
          );
        }
      }

      const historyLines: string[] = [];
      if (Array.isArray(body.history)) {
        const recent = body.history.slice(-8);
        for (const msg of recent) {
          if (msg && typeof msg === 'object') {
            const role =
              (msg as { role?: string }).role === 'assistant'
                ? 'Editor IA'
                : 'Autor';
            const content = clampString(
              (msg as { content?: string }).content,
              2000
            ).trim();
            if (content) historyLines.push(`${role}: ${content}`);
          }
        }
      }

      const composedPrompt = [
        contextParts.length
          ? `--- CONTEXTO DEL PROYECTO ---\n${contextParts.join('\n\n')}`
          : '',
        historyLines.length
          ? `--- CONVERSACIÓN RECIENTE ---\n${historyLines.join('\n')}`
          : '',
        `--- CONSULTA DEL AUTOR ---\n${prompt}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const result = await callProviderText({
        provider,
        systemInstruction,
        userPrompt: composedPrompt,
      });

      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error al consultar la IA.';
      res.status(502).json({ error: message });
    }
  });

  // Consejo de IAs: 4 perspectivas editoriales ejecutadas en paralelo
  app.post('/api/ai/council', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const chapterTitle = clampString(body.chapterTitle, 160).trim();
      const chapterText = clampString(body.chapterText, 18000).trim();
      const projectTitle = clampString(body.projectTitle, 140).trim();
      const genre = clampString(body.genre, 100).trim();
      const question = clampString(body.question, 1000).trim();

      if (!chapterText && !question) {
        res.status(400).json({
          error:
            'Proporciona un capítulo con texto o una pregunta para convocar al Consejo.',
        });
        return;
      }

      const available = getProviders().filter((p) => p.available);
      if (available.length === 0) {
        res.status(503).json({
          error: 'No hay ningún proveedor de IA configurado en el servidor.',
        });
        return;
      }

      const pickProvider = (preferred: ProviderId): ProviderId => {
        if (available.some((p) => p.id === preferred)) return preferred;
        return available[0].id;
      };

      const seats: Array<{
        id: string;
        title: string;
        focus: string;
        provider: ProviderId;
        system: string;
      }> = [
        {
          id: 'estructura',
          title: 'Estructura y ritmo',
          focus: 'Tensión, escaleta, inicio y cierre de escena',
          provider: pickProvider('openai'),
          system:
            'Actúas como editor de estructura y ritmo en un consejo literario. Analiza únicamente arco de escena, ritmo, tensión y ganchos. Responde en español en máximo 180 palabras con viñetas claras. Nunca reescribas el texto completo.',
        },
        {
          id: 'estilo',
          title: 'Estilo y diálogos',
          focus: 'Voz narrativa, cadencia, naturalidad y subtexto',
          provider: pickProvider('gemini'),
          system:
            'Actúas como editor de estilo y diálogos en un consejo literario. Evalúa voz, fluidez, imágenes sensoriales, mostrar vs contar y naturalidad de diálogos. Responde en español en máximo 180 palabras con viñetas claras. Nunca reescribas el texto completo.',
        },
        {
          id: 'coherencia',
          title: 'Coherencia y mundo',
          focus: 'Continuidad, lógica interna y motivaciones',
          provider: pickProvider('deepseek'),
          system:
            'Actúas como editor de continuidad y worldbuilding en un consejo literario. Revisa lógica interna, motivaciones, posibles contradicciones y claridad espacial/temporal. Responde en español en máximo 180 palabras con viñetas claras.',
        },
        {
          id: 'sintesis',
          title: 'Síntesis editorial',
          focus: 'Veredicto global y 3 próximos pasos concretos',
          provider: pickProvider('gemini'),
          system:
            'Actúas como director editorial en un consejo literario. Resume la mayor fortaleza del texto y propón exactamente 3 pasos concretos priorizados para la siguiente revisión del autor. Responde en español en máximo 170 palabras.',
        },
      ];

      const basePrompt = [
        projectTitle ? `Obra: ${projectTitle}${genre ? ` (${genre})` : ''}` : '',
        chapterTitle ? `Capítulo: ${chapterTitle}` : '',
        question ? `Duda específica del autor: ${question}` : '',
        chapterText
          ? `Texto (solo lectura, no sobrescribir):\n"""\n${chapterText}\n"""`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const settled = await Promise.allSettled(
        seats.map(async (seat) => {
          const out = await callProviderText({
            provider: seat.provider,
            systemInstruction: seat.system,
            userPrompt: basePrompt,
            temperature: 0.6,
          });
          return {
            id: seat.id,
            title: seat.title,
            focus: seat.focus,
            provider: out.provider,
            model: out.model,
            content: out.text,
            error: null as string | null,
          };
        })
      );

      const results = settled.map((item, idx) => {
        const seat = seats[idx];
        if (item.status === 'fulfilled') return item.value;
        return {
          id: seat.id,
          title: seat.title,
          focus: seat.focus,
          provider: seat.provider,
          model: '',
          content: '',
          error:
            item.reason instanceof Error
              ? item.reason.message
              : 'No respondió esta perspectiva.',
        };
      });

      res.json({ seats: results });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo ejecutar el Consejo de IAs.';
      res.status(502).json({ error: message });
    }
  });

  // Corrector narrativo inteligente (ESTRICTAMENTE SOLO LECTURA)
  app.post('/api/ai/review', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const chapterTitle = clampString(body.chapterTitle, 160).trim();
      const text = clampString(body.text, 22000).trim();
      const focus = clampString(body.focus || 'integral', 40);

      if (text.length < 20) {
        res.status(400).json({
          error: 'Escribe al menos unas cuantas palabras para analizar.',
        });
        return;
      }

      const focusLabel: Record<string, string> = {
        integral:
          'revisión integral (repeticiones, muletillas, ritmo, diálogos, claridad y coherencia)',
        ritmo: 'ritmo narrativo, longitud de oraciones, fluidez y tensión',
        dialogos: 'naturalidad de diálogos, acotaciones, puntuación y subtexto',
        coherencia: 'continuidad, lógica de acciones y claridad descriptiva',
        repeticiones:
          'repeticiones cercanas, cacofonías, adverbios en -mente y muletillas',
      };

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_DEFAULT_MODEL,
        contents: `Capítulo: ${chapterTitle || 'Sin título'}\nEnfoque solicitado: ${
          focusLabel[focus] || focusLabel.integral
        }\n\nTexto original del autor (SOLO LECTURA):\n"""\n${text}\n"""`,
        config: {
          temperature: 0.35,
          systemInstruction:
            'Eres un corrector narrativo profesional de SOLO LECTURA en español. Nunca reescribas el capítulo entero ni alteres la voz del autor. Devuelve únicamente un diagnóstico constructivo con fortalezas reales y entre 3 y 8 sugerencias concretas referenciando fragmentos breves exactos del texto original.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description:
                  'Resumen editorial breve (2-3 frases) del estado del capítulo.',
              },
              strengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 a 4 fortalezas concretas del texto.',
              },
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: {
                      type: Type.STRING,
                      description:
                        'Categoría breve: Repetición, Ritmo, Muletilla, Diálogo, Claridad, Coherencia u Ortografía.',
                    },
                    severity: {
                      type: Type.STRING,
                      description: 'baja, media o alta',
                    },
                    excerpt: {
                      type: Type.STRING,
                      description:
                        'Fragmento corto exacto del texto original (máx. 120 caracteres).',
                    },
                    issue: {
                      type: Type.STRING,
                      description: 'Qué se detectó y por qué conviene revisarlo.',
                    },
                    suggestion: {
                      type: Type.STRING,
                      description:
                        'Propuesta opcional de mejora respetando el estilo del autor.',
                    },
                  },
                  required: [
                    'category',
                    'severity',
                    'excerpt',
                    'issue',
                    'suggestion',
                  ],
                },
              },
            },
            required: ['summary', 'strengths', 'suggestions'],
          },
        },
      });

      const raw = (response.text || '').trim();
      const parsed = JSON.parse(raw) as {
        summary?: string;
        strengths?: string[];
        suggestions?: Array<{
          category: string;
          severity: string;
          excerpt: string;
          issue: string;
          suggestion: string;
        }>;
      };

      res.json({
        model: GEMINI_DEFAULT_MODEL,
        summary: parsed.summary || '',
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
        suggestions: Array.isArray(parsed.suggestions)
          ? parsed.suggestions
          : [],
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No se pudo completar la revisión con IA.';
      res.status(502).json({ error: message });
    }
  });

  // Vite middleware en desarrollo / estáticos dist en producción
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NANTO servidor escuchando en http://0.0.0.0:${PORT}`);
  });
}

void startServer();
