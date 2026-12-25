import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function safeJsonParse<T>(raw: string | undefined, fallbackMsg: string): T {
  if (!raw || !raw.trim()) {
    throw new Error(fallbackMsg);
  }
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');
  return JSON.parse(cleaned) as T;
}

function formatHttpError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: msg };
  }
  if (msg.includes('free tier is not available') || msg.includes('project-unavailable')) {
    return {
      status: 403,
      message:
        'The Gemini API free tier is not available for this project. Enable billing at https://aistudio.google.com/billing or select a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('401') || msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'API key rejected or missing permission. Please check your key in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'API rate limit or quota reached. Please wait a moment and retry.',
    };
  }
  return { status: 500, message: msg || 'Upstream AI service error.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
      model: MODEL,
    });
  });

  function getUtcOffsetHours(ianaTz: string | undefined, longitude: number, dateStr?: string): number {
    if (ianaTz) {
      try {
        const refDate = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
          ? new Date(`${dateStr}T12:00:00Z`)
          : new Date();
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: ianaTz,
          timeZoneName: 'shortOffset',
        }).formatToParts(refDate);
        const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || '';
        const match = tzPart.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
        if (match) {
          const sign = match[1] === '-' ? -1 : 1;
          const hrs = Number(match[2]);
          const mins = match[3] ? Number(match[3]) : 0;
          return Math.round((sign * (hrs + mins / 60)) * 4) / 4;
        }
        if (tzPart === 'GMT' || tzPart === 'UTC') return 0;
      } catch {
        // Fall through to longitude approximation
      }
    }
    return Math.round((longitude / 15) * 2) / 2;
  }

  app.get('/api/geocode', async (req: Request, res: Response) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const dateStr = typeof req.query.date === 'string' ? req.query.date.trim() : undefined;
      if (q.length < 2 || q.length > 120) {
        res.status(400).json({ error: 'Enter at least 2 characters for the birthplace name.' });
        return;
      }

      // Primary: Open-Meteo Geocoding API (no API key, returns exact lat/lon + IANA timezone)
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      let results: Array<{
        label: string;
        name: string;
        region?: string;
        country?: string;
        latitude: number;
        longitude: number;
        timezone?: string;
        timezoneOffset: number;
      }> = [];

      try {
        const meteoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`;
        const meteoRes = await fetch(meteoUrl, { signal: controller.signal });
        if (meteoRes.ok) {
          const meteoJson = (await meteoRes.json()) as {
            results?: Array<{
              name: string;
              admin1?: string;
              country?: string;
              latitude: number;
              longitude: number;
              timezone?: string;
            }>;
          };
          if (Array.isArray(meteoJson.results)) {
            results = meteoJson.results.map((r) => {
              const labelParts = [r.name, r.admin1, r.country].filter(Boolean);
              return {
                label: labelParts.join(', '),
                name: r.name,
                region: r.admin1,
                country: r.country,
                latitude: Math.round(r.latitude * 10000) / 10000,
                longitude: Math.round(r.longitude * 10000) / 10000,
                timezone: r.timezone,
                timezoneOffset: getUtcOffsetHours(r.timezone, r.longitude, dateStr),
              };
            });
          }
        }
      } catch {
        // Fallback to Nominatim below
      } finally {
        clearTimeout(timeout);
      }

      if (results.length === 0) {
        const nomController = new AbortController();
        const nomTimeout = setTimeout(() => nomController.abort(), 7000);
        try {
          const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=5&addressdetails=1`;
          const nomRes = await fetch(nomUrl, {
            signal: nomController.signal,
            headers: { 'User-Agent': 'SiderealAstrologyLab/1.0' },
          });
          if (nomRes.ok) {
            const nomJson = (await nomRes.json()) as Array<{
              display_name: string;
              name?: string;
              lat: string;
              lon: string;
              address?: { state?: string; country?: string };
            }>;
            results = nomJson.map((r) => {
              const lat = Number(r.lat);
              const lon = Number(r.lon);
              return {
                label: r.display_name.split(',').slice(0, 3).map((s) => s.trim()).join(', '),
                name: r.name || r.display_name.split(',')[0].trim(),
                region: r.address?.state,
                country: r.address?.country,
                latitude: Math.round(lat * 10000) / 10000,
                longitude: Math.round(lon * 10000) / 10000,
                timezoneOffset: getUtcOffsetHours(undefined, lon, dateStr),
              };
            });
          }
        } finally {
          clearTimeout(nomTimeout);
        }
      }

      res.json({ results });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Geocoding lookup failed.';
      res.status(502).json({ error: `Unable to look up birthplace coordinates: ${msg}` });
    }
  });

  const SUPPORTED_SERVER_LANGS: Record<string, { name: string; script: string }> = {
    en: { name: 'English', script: 'Latin' },
    hi: { name: 'Hindi', script: 'Devanagari' },
    bn: { name: 'Bengali', script: 'Bengali' },
    ta: { name: 'Tamil', script: 'Tamil' },
    te: { name: 'Telugu', script: 'Telugu' },
    mr: { name: 'Marathi', script: 'Devanagari' },
    gu: { name: 'Gujarati', script: 'Gujarati' },
    kn: { name: 'Kannada', script: 'Kannada' },
    ml: { name: 'Malayalam', script: 'Malayalam' },
    pa: { name: 'Punjabi', script: 'Gurmukhi' },
    or: { name: 'Odia', script: 'Odia' },
    sa: { name: 'Sanskrit', script: 'Devanagari' },
  };

  function normalizeLang(input: unknown): string {
    return typeof input === 'string' && input in SUPPORTED_SERVER_LANGS ? input : 'en';
  }

  function buildJsonLangDirective(lang: string, fieldsText: string): string {
    if (lang === 'en') return 'Write all fields in clear, precise English.';
    const meta = SUPPORTED_SERVER_LANGS[lang];
    return `Write ALL narrative fields (${fieldsText}) strictly in natural, clear, respectful ${meta.name} using native ${meta.script} script. Keep exact JSON keys, agent "id" values, and enum values in English. Keep numbers, degrees, coordinates, and QUBO bitstrings legible.`;
  }

  app.post('/api/agents/run', async (req: Request, res: Response) => {
    try {
      const { chartSummary, quboSummary, focus, userQuestion, language } = req.body ?? {};
      if (!chartSummary || !quboSummary) {
        res.status(400).json({ error: 'Missing chartSummary or quboSummary in request body.' });
        return;
      }

      const ai = getAiClient();
      const lang = normalizeLang(language);
      const languageDirective = buildJsonLangDirective(
        lang,
        'scientificNotice, name, role, summary, keyFindings, uncertaintyNote, confidenceRange, claim, falsificationCriteria'
      );
      const focusLabel = typeof focus === 'string' && focus.trim() ? focus.trim() : 'General';
      const extraQ =
        typeof userQuestion === 'string' && userQuestion.trim()
          ? `User focus question: "${userQuestion.trim().slice(0, 400)}"`
          : 'No additional user question provided.';

      const contextPayload = JSON.stringify(
        {
          focus: focusLabel,
          language: lang,
          ephemeris: chartSummary,
          quantumOptimization: quboSummary,
        },
        null,
        2
      );

      const coreSchema = {
        type: 'object',
        properties: {
          scientificNotice: {
            type: 'string',
            description:
              'One concise sentence explaining that quantum physics has not scientifically proven planetary influence on human destiny and that QUBO/AI outputs are exploratory, falsifiable hypotheses.',
          },
          agents: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: {
                  type: 'string',
                  enum: [
                    'birth-chart',
                    'planetary-intelligence',
                    'quantum-analysis',
                    'vedic-astrology',
                    'western-astrology',
                    'ai-prediction',
                    'research-validation',
                  ],
                },
                name: { type: 'string' },
                role: { type: 'string' },
                summary: { type: 'string' },
                keyFindings: {
                  type: 'array',
                  items: { type: 'string' },
                },
                uncertaintyNote: { type: 'string' },
                confidenceRange: { type: 'string' },
              },
              required: ['id', 'name', 'role', 'summary', 'keyFindings', 'uncertaintyNote'],
            },
          },
          testableHypotheses: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                claim: { type: 'string' },
                domain: {
                  type: 'string',
                  enum: ['Career', 'Relationships', 'Focus', 'Wellbeing', 'Decision'],
                },
                timeframeDays: { type: 'integer' },
                priorBaseRate: { type: 'number' },
                modelProbability: { type: 'number' },
                falsificationCriteria: { type: 'string' },
              },
              required: [
                'claim',
                'domain',
                'timeframeDays',
                'priorBaseRate',
                'modelProbability',
                'falsificationCriteria',
              ],
            },
          },
        },
        required: ['scientificNotice', 'agents', 'testableHypotheses'],
      };

      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        system_instruction: `You are the multi-agent orchestration engine of Sidereal, a hybrid Quantum-Inspired AI + Vedic/Western Astrology Research Laboratory.
Your job is to produce structured, disciplined outputs for EXACTLY seven distinct intelligent agents, strictly grounded in the computed astronomical ephemeris and QUBO simulated annealing results provided.

Language directive:
${languageDirective}

Scientific integrity rules (mandatory):
- Never claim quantum physics scientifically proves planets influence human destiny.
- Clearly distinguish traditional symbolic astrological frameworks (Vedic/Jyotish and Western Tropical) from empirical science.
- Avoid deterministic fatalism, medical diagnoses, or guaranteed financial/relationship prophecies.
- Cite exact signs, degrees, houses, Nakshatras, Dashas, aspects, transit orbs, and QUBO energies/bitstrings from the provided JSON.
- In "ai-prediction", phrase outputs as testable, uncertainty-aware hypotheses with realistic probability bounds close to base rates.
- In "research-validation", critique confirmation bias, Barnum effects, sample-size limits, and explain how to score predictions using Brier Score against null baselines.
- Provide concise, crisp, authoritative prose. Each agent must have 3-4 specific keyFindings.`,
        input: `Analyze the following computed astronomical chart, current Gochara transits, Vimshottari Dasha, and QUBO simulated annealing output for focus area "${focusLabel}".
${extraQ}

Return EXACTLY 7 items in "agents" in this exact order and using these exact ids:
1. "birth-chart" — Birth Chart Agent (Lagna, Rashi, Nakshatra, house structure)
2. "planetary-intelligence" — Planetary Intelligence Agent (Live transits, retrogrades, conjunctions)
3. "quantum-analysis" — Quantum-Inspired Analysis Agent (QUBO ground state, coupling matrix, Boltzmann entropy)
4. "vedic-astrology" — Vedic Astrology Agent (Vimshottari Mahadasha/Antardasha, classical Yogas, Sidereal dignity)
5. "western-astrology" — Western Astrology Agent (Tropical Sun/Ascendant comparison, major aspects, orbs)
6. "ai-prediction" — AI Prediction Agent (Uncertainty-aware, testable interpretations for "${focusLabel}")
7. "research-validation" — Astrology Research Agent (Falsifiability, null-hypothesis comparison, Brier scoring guidance)

Also return 3 concrete, falsifiable items in "testableHypotheses" (with priorBaseRate between 0.25 and 0.65, modelProbability realistic and modest between 0.30 and 0.72, timeframeDays between 7 and 90, and unambiguous falsificationCriteria).

DATA:
${contextPayload}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: coreSchema,
        },
        generation_config: {
          thinking_level: 'low',
        },
      });

      const parsed = safeJsonParse<{
        scientificNotice: string;
        agents: unknown[];
        testableHypotheses: unknown[];
      }>(interaction.output_text, 'The AI agent engine returned an empty response.');

      res.json({
        focus: focusLabel,
        language: lang,
        generatedAt: new Date().toISOString(),
        model: MODEL,
        ...parsed,
      });
    } catch (err) {
      const { status, message } = formatHttpError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ask-problem', async (req: Request, res: Response) => {
    try {
      const { question, language, chartSummary, quboSummary } = req.body ?? {};
      if (!question || typeof question !== 'string' || question.trim().length < 4) {
        res.status(400).json({ error: 'Please describe your question in a few words.' });
        return;
      }
      if (!chartSummary || !quboSummary) {
        res.status(400).json({ error: 'Chart summary is missing.' });
        return;
      }

      const ai = getAiClient();
      const lang = normalizeLang(language);
      const langInstruction = buildJsonLangDirective(
        lang,
        'answer, timeframeWindow, chartFactors, practicalSteps, uncertaintyNote, falsificationCheck'
      );

      const schema = {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['Property & Home', 'Finance & Money', 'Career & Growth', 'Relationships', 'General'],
          },
          answer: { type: 'string' },
          timeframeWindow: { type: 'string' },
          confidenceScore: {
            type: 'integer',
            description: 'Calibrated, honest integer between 18 and 72 reflecting high uncertainty in astrological timing.',
          },
          baseRateScore: {
            type: 'integer',
            description: 'Typical background probability (20-60) without astrological conditioning.',
          },
          confidenceBand: {
            type: 'string',
            enum: ['Low', 'Limited', 'Moderate'],
          },
          chartFactors: {
            type: 'array',
            items: { type: 'string' },
          },
          practicalSteps: {
            type: 'array',
            items: { type: 'string' },
          },
          uncertaintyNote: { type: 'string' },
          falsificationCheck: { type: 'string' },
        },
        required: [
          'category',
          'answer',
          'timeframeWindow',
          'confidenceScore',
          'baseRateScore',
          'confidenceBand',
          'chartFactors',
          'practicalSteps',
          'uncertaintyNote',
          'falsificationCheck',
        ],
      };

      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        system_instruction: `You are the Life-Question Advisory Engine inside Sidereal, a Quantum-Inspired AI + Vedic/Western Astrology Research Platform.
${langInstruction}

Guidelines:
- Directly address the user's real-life question (e.g. buying a house/property, money/financial strain, career growth/job switch, relationships, etc.) using BOTH traditional astrological symbolism (relevant houses such as 4th for home/property, 2nd & 11th for wealth/income, 6th for debt/service, 10th for career, 7th for partnerships, plus current Vimshottari Mahadasha/Antardasha, Gochara transits, and QUBO ground-state factors) AND grounded practical planning steps.
- Be honest and calm about uncertainty: never promise guaranteed wealth, legal outcomes, medical diagnoses, or exact future dates.
- Keep confidenceScore realistic and calibrated between 18 and 72 (never 90–100%). Compare it fairly against baseRateScore.
- Provide 3-4 specific chartFactors referencing exact signs/houses/dashas from the supplied data, and 3 concrete practicalSteps.`,
        input: `User Problem / Question: "${question.trim().slice(0, 600)}"

Active Chart Summary:
${JSON.stringify(chartSummary, null, 2)}

Active QUBO Summary:
${JSON.stringify(quboSummary, null, 2)}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        generation_config: {
          thinking_level: 'low',
        },
      });

      const parsed = safeJsonParse<Record<string, unknown>>(
        interaction.output_text,
        'The advisory engine returned an empty response.'
      );

      res.json({
        id: `qa-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        question: question.trim().slice(0, 600),
        language: lang,
        askedAt: new Date().toISOString(),
        ...parsed,
      });
    } catch (err) {
      const { status, message } = formatHttpError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/agents/ask', async (req: Request, res: Response) => {
    try {
      const { agentName, agentRole, question, chartSummary, quboSummary } = req.body ?? {};
      if (!question || typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Please enter a question.' });
        return;
      }

      const ai = getAiClient();
      const targetName = typeof agentName === 'string' ? agentName : 'Council Synthesis';
      const targetRole =
        typeof agentRole === 'string'
          ? agentRole
          : 'Combined Vedic, Western, Quantum-Inspired, and Scientific Validation perspective';

      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        system_instruction: `You are the "${targetName}" inside Sidereal, a Quantum-Inspired AI Astrology Intelligence Platform.
Role: ${targetRole}.
Keep your answer concise (2 short paragraphs max, under 180 words), strictly referencing the supplied ephemeris/Dasha/QUBO data. Frame insights honestly as symbolic/exploratory hypotheses with clear uncertainty notes, never claiming quantum physics proves planetary causation.`,
        input: `Question: ${question.trim().slice(0, 600)}

Active Chart Summary:
${JSON.stringify(chartSummary ?? {}, null, 2)}

Active QUBO Summary:
${JSON.stringify(quboSummary ?? {}, null, 2)}`,
        generation_config: {
          thinking_level: 'minimal',
        },
      });

      res.json({
        agentName: targetName,
        answer: interaction.output_text?.trim() || 'No response text was returned.',
        answeredAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = formatHttpError(err);
      res.status(status).json({ error: message });
    }
  });

  const LENS_DIRECTIVES: Record<string, string> = {
    balanced:
      'Focus lens: Balanced Classical Jyotish. Synthesize Brihat Parashara Hora Shastra, Phaladeepika, Saravali, and Uttara Kalamrita with the user’s active D1/D9/D10 placements, Vimshottari Dasha, Gochara transits, and QUBO summary.',
    bphs:
      'Focus lens: Parashari (Brihat Parashara Hora Shastra). Anchor reasoning strictly on Lagna lord placement, Bhava lords (house ownership), planetary dignity (exalted/own/debilitated), classical Yogas, and Vimshottari Mahadasha/Antardasha principles.',
    phaladeepika:
      'Focus lens: Phaladeepika & Classical Yogas. Highlight exact Yogas present/absent, planetary strength per Saravali/Brihat Jataka, and Gochara transit results from natal Moon.',
    jaimini:
      'Focus lens: Divisional & Vargottama Analysis (D9 Navamsa & D10 Dashamsa). Compare D1 promises against D9 (dharma, maturity, marriage) and D10 (career, authority) placements, spotlighting Vargottama stability.',
    upaya:
      'Focus lens: Sattvic Upaya & Practical Alignment (BPHS Shanti & Phaladeepika Ch. 26). Offer grounded traditional remedies (routine discipline, charity/Dana, mantra/mindfulness, ethical timing) paired with realistic real-world action steps. Avoid fear-mongering or pushing expensive gemstones.',
  };

  function buildVedicAssistantPrompt(params: {
    lang: string;
    lensKey: string;
    classicalReferences: unknown;
    chartSummary: unknown;
    quboSummary: unknown;
    transcript: string;
  }) {
    const langMeta = SUPPORTED_SERVER_LANGS[params.lang];
    const langDirective =
      params.lang !== 'en' && langMeta
        ? `Reply strictly in clear, respectful, natural ${langMeta.name} using native ${langMeta.script} script. Keep classical text names, planet degrees, house labels (e.g., H10, D9, D10), and Dasha names crisp and readable.`
        : 'Reply in clear, insightful, well-structured English.';
    const lensLine = LENS_DIRECTIVES[params.lensKey] || LENS_DIRECTIVES.balanced;

    const systemInstruction = `You are the Classical Vedic AI Astrological Assistant inside Sidereal.
You draw on established classical Jyotish treatises — Brihat Parashara Hora Shastra (BPHS), Phaladeepika, Saravali, Brihat Jataka, Uttara Kalamrita, and Jaimini Sutras — combined strictly with the user's computed birth chart data below.
${langDirective}
${lensLine}

Response style (designed for clarity and engagement):
- Open directly with the core takeaway grounded in the user's exact Lagna, planets, signs, degrees, houses, D9/D10, or active Dasha.
- Organize into 2–4 concise, readable sections with plain short labels (do NOT use raw markdown "#" headings or HTML tags; use short lines or "- " bullets).
- Cite specific classical principles naturally (e.g., "Per BPHS Ch. 46 (Vimshottari)…" or "Per Phaladeepika Ch. 10…") ONLY when relevant to the actual rule being applied — never invent fake Sanskrit verse numbers.
- Clearly connect symbolic placements to concrete, constructive real-world steps.
- Honesty & integrity: present Vedic astrology and QUBO outputs as traditional symbolic/exploratory frameworks, not scientifically proven physical causation. Never guarantee medical, legal, financial, or fatalistic outcomes. If birth time sensitivity could change a divisional chart (D9/D10), mention it briefly when relevant.`;

    const input = `ACTIVE BIRTH CHART CONTEXT:
${JSON.stringify(params.chartSummary ?? {}, null, 2)}

MATCHED CLASSICAL REFERENCES FOR THIS CHART & QUERY:
${JSON.stringify(params.classicalReferences ?? [], null, 2)}

ACTIVE QUBO OPTIMIZATION CONTEXT:
${JSON.stringify(params.quboSummary ?? {}, null, 2)}

CONVERSATION HISTORY:
${params.transcript}

Assistant:`;

    return { systemInstruction, input };
  }

  function sanitizeChatMessages(messages: unknown): Array<{ role: 'user' | 'assistant'; content: string }> {
    if (!Array.isArray(messages)) return [];
    return messages
      .filter(
        (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as { role?: unknown }).role === 'user' ||
            (m as { role?: unknown }).role === 'assistant') &&
          typeof (m as { content?: unknown }).content === 'string' &&
          (m as { content: string }).content.trim().length > 0
      )
      .slice(-14)
      .map((m) => ({
        role: m.role,
        content: m.content.trim().slice(0, 1200),
      }));
  }

  app.post('/api/chat/stream', async (req: Request, res: Response) => {
    let headersSent = false;
    try {
      const { messages, language, lens, classicalReferences, chartSummary, quboSummary } = req.body ?? {};
      const cleanedHistory = sanitizeChatMessages(messages);
      if (cleanedHistory.length === 0 || cleanedHistory[cleanedHistory.length - 1].role !== 'user') {
        res.status(400).json({ error: 'Please send a message to start the conversation.' });
        return;
      }

      const ai = getAiClient();
      const lang = normalizeLang(language);
      const lensKey = typeof lens === 'string' && lens in LENS_DIRECTIVES ? lens : 'balanced';
      const transcript = cleanedHistory
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n\n');

      const { systemInstruction, input } = buildVedicAssistantPrompt({
        lang,
        lensKey,
        classicalReferences,
        chartSummary,
        quboSummary,
        transcript,
      });

      const stream = await ai.interactions.create({
        model: MODEL,
        store: false,
        stream: true,
        system_instruction: systemInstruction,
        input,
        generation_config: {
          thinking_level: 'low',
        },
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();
      headersSent = true;

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ type: 'done', answeredAt: new Date().toISOString() })}\n\n`);
      res.end();
    } catch (err) {
      const { status, message } = formatHttpError(err);
      if (!headersSent) {
        res.status(status).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ type: 'error', message })}\n\n`);
        res.end();
      }
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const { messages, language, lens, classicalReferences, chartSummary, quboSummary } = req.body ?? {};
      const cleanedHistory = sanitizeChatMessages(messages);
      if (cleanedHistory.length === 0 || cleanedHistory[cleanedHistory.length - 1].role !== 'user') {
        res.status(400).json({ error: 'Please send a message to start the conversation.' });
        return;
      }

      const ai = getAiClient();
      const lang = normalizeLang(language);
      const lensKey = typeof lens === 'string' && lens in LENS_DIRECTIVES ? lens : 'balanced';
      const transcript = cleanedHistory
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n\n');

      const { systemInstruction, input } = buildVedicAssistantPrompt({
        lang,
        lensKey,
        classicalReferences,
        chartSummary,
        quboSummary,
        transcript,
      });

      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        system_instruction: systemInstruction,
        input,
        generation_config: {
          thinking_level: 'low',
        },
      });

      res.json({
        reply: interaction.output_text?.trim() || 'No response was returned. Please try again.',
        language: lang,
        lens: lensKey,
        answeredAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = formatHttpError(err);
      res.status(status).json({ error: message });
    }
  });

  // Mount Vite in dev, or serve static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (normalized.includes('/assets/') && !normalized.includes('/src/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(jpg|jpeg|png|webp|svg|woff2?)$/i.test(normalized)) {
            res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output missing. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sidereal server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Sidereal server:', err);
  process.exit(1);
});
