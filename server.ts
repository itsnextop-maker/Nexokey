import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { generateAndroidProjectZip } from './server/androidProjectGenerator.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const MODEL_DEFAULT = 'gemini-helium';

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached for the configured Gemini API key. Wait a moment or check quota in Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'The server Gemini API key was rejected. Verify it in Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: `Requested model "${MODEL_DEFAULT}" was not found by the API endpoint.`,
    };
  }
  return {
    status: 500,
    message: 'AI request failed. Basic offline typing remains fully available.',
  };
}

function safeParseJson<T>(text: string | undefined, fallback: T): T {
  if (!text) return fallback;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

const WRITING_PROMPTS: Record<string, string> = {
  grammar: 'Fix grammar, agreement, and sentence correctness while keeping the original meaning and language.',
  spelling: 'Correct spelling and Unicode typos (especially Bangla conjuncts/matras or English misspellings) without altering tone.',
  punctuation: 'Add or fix punctuation, spacing, and capitalization while preserving wording.',
  rewrite: 'Rewrite the text more naturally and smoothly while preserving the exact intent.',
  tone: 'Rewrite the text in the requested tone while preserving the core message.',
  shorten: 'Make the text concise and direct without losing essential information.',
  expand: 'Expand the text with useful, natural detail matching its original context and language.',
  summarize: 'Summarize the key points clearly and concisely.',
  continue: 'Continue writing naturally from where the text ends (return the full original text plus the continuation, or just the natural continuation as noted).',
  clarity: 'Improve clarity, readability, and structure so the message is immediately easy to understand.',
  caption: 'Write a crisp, engaging social media caption inspired by this text.',
  reply: 'Draft a polite, natural message reply suitable for WhatsApp or Messenger.',
  explain: 'Explain what this text means clearly and simply in plain language.',
  cleanup: 'Clean up this voice transcript: remove filler words (um, uh, like, you know), fix grammar, spelling, capitalization, and punctuation while keeping the speaker\'s exact meaning and language.',
};

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    const configured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    res.json({
      ok: true,
      service: 'nexokey-studio-server',
      aiConfigured: configured,
      defaultModel: MODEL_DEFAULT,
      privacyMode: 'stateless-no-store',
    });
  });

  app.get('/api/android/download-project', (_req, res) => {
    const zipBuffer = generateAndroidProjectZip();
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="NEXOKEY-Android-Project.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  });

  app.post('/api/ai/writing', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Server Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets. Offline typing remains available.',
      });
      return;
    }

    const { text, action, tone, languageHint, customInstruction } = req.body ?? {};
    if (typeof text !== 'string' || text.trim().length === 0) {
      res.status(400).json({ error: 'Please type or select some text before running an AI writing action.' });
      return;
    }
    if (text.length > 6000) {
      res.status(400).json({ error: 'Input text exceeds the 6,000-character limit per request.' });
      return;
    }

    const safeAction = typeof action === 'string' && WRITING_PROMPTS[action] ? action : 'rewrite';
    const safeTone = typeof tone === 'string' && tone.trim() ? tone.trim().slice(0, 40) : 'professional';
    const safeHint = typeof languageHint === 'string' ? languageHint.slice(0, 40) : 'auto';
    const safeCustom = typeof customInstruction === 'string' ? customInstruction.trim().slice(0, 300) : '';

    const taskRule = WRITING_PROMPTS[safeAction];
    const toneGuidance =
      safeAction === 'tone'
        ? `Requested tone: ${safeTone}. Output EXACTLY ONE single rewritten message (never offer options, numbering, or alternatives). NEVER include hashtags. ` +
          (['professional', 'formal'].includes(safeTone.toLowerCase())
            ? 'Do NOT add emojis for professional/formal tone.'
            : 'Include 1-2 natural, fitting emojis that match the tone.')
        : '';
    const systemInstruction = [
      'You are the NEXOKEY writing assistant inside a multilingual keyboard.',
      'Never include markdown code fences, quotes, bullets, numbering, multiple options, or hashtags.',
      'Preserve the user\'s language (Bangla stays Bangla, Hindi stays Hindi, English stays English, etc.) unless asked otherwise.',
      `Task: ${taskRule}`,
      toneGuidance,
      safeHint !== 'auto' ? `Language context: ${safeHint}.` : '',
      safeCustom ? `Additional user instruction: ${safeCustom}` : '',
      safeAction === 'continue'
        ? 'For "continue", return only the newly added continuation text so the user can append it seamlessly.'
        : '',
      'Respond with JSON containing "result" (the ONE final ready-to-insert text) and "summary" (a brief 1-sentence note explaining what changed).',
    ]
      .filter(Boolean)
      .join(' ');

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_DEFAULT,
        system_instruction: systemInstruction,
        input: text,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              result: { type: 'string', description: 'The transformed text ready to preview and insert.' },
              summary: { type: 'string', description: 'A concise 1-sentence summary of the change.' },
            },
            required: ['result', 'summary'],
          },
        },
      });

      const parsed = safeParseJson<{ result?: string; summary?: string }>(interaction.output_text, {});
      if (!parsed.result) {
        res.status(502).json({ error: 'The model returned an unexpected format. Please try again.' });
        return;
      }

      res.json({
        result: parsed.result,
        summary: parsed.summary || 'Ready to review before inserting.',
        model: MODEL_DEFAULT,
        action: safeAction,
      });
    } catch (err) {
      const mapped = formatApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/translate', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Server Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { text, sourceLang, targetLang } = req.body ?? {};
    if (typeof text !== 'string' || text.trim().length === 0) {
      res.status(400).json({ error: 'Please provide text to translate.' });
      return;
    }
    if (text.length > 6000) {
      res.status(400).json({ error: 'Text exceeds the 6,000-character translation limit.' });
      return;
    }

    const src = typeof sourceLang === 'string' ? sourceLang.slice(0, 40) : 'Auto-detect';
    const tgt = typeof targetLang === 'string' && targetLang.trim() ? targetLang.slice(0, 40) : 'Bangla';

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_DEFAULT,
        system_instruction:
          `You are the NEXOKEY translator. Translate the user text from "${src}" to "${tgt}". ` +
          'Preserve Unicode correctness for Bangla, Arabic, Hindi, Urdu, Japanese, and Chinese. ' +
          'Return JSON with "translatedText", "detectedLanguage", and "transliteration" (phonetic Latin guide if target is non-Latin, otherwise empty string).',
        input: text,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              translatedText: { type: 'string' },
              detectedLanguage: { type: 'string' },
              transliteration: { type: 'string' },
            },
            required: ['translatedText', 'detectedLanguage', 'transliteration'],
          },
        },
      });

      const parsed = safeParseJson<{
        translatedText?: string;
        detectedLanguage?: string;
        transliteration?: string;
      }>(interaction.output_text, {});

      if (!parsed.translatedText) {
        res.status(502).json({ error: 'Translation returned empty content. Please retry.' });
        return;
      }

      res.json({
        translatedText: parsed.translatedText,
        detectedLanguage: parsed.detectedLanguage || src,
        transliteration: parsed.transliteration || '',
        model: MODEL_DEFAULT,
      });
    } catch (err) {
      const mapped = formatApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/ai/chat/stream', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Server Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { messages, contextText } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'At least one message is required.' });
      return;
    }

    const sanitized = messages
      .slice(-16)
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
      .map((m) => ({
        type: m.role === 'user' ? ('user_input' as const) : ('model_output' as const),
        content: [{ type: 'text' as const, text: m.text.slice(0, 4000) }],
      }));

    if (sanitized.length === 0) {
      res.status(400).json({ error: 'Message content cannot be empty.' });
      return;
    }

    const ctx = typeof contextText === 'string' && contextText.trim() ? contextText.trim().slice(0, 3000) : '';
    const systemInstruction = [
      'You are the NEXOKEY AI Assistant built into a mobile keyboard.',
      'Give concise, practical, clear replies suitable for quick reading and insertion inside messaging or notes apps.',
      'Support English, Bangla, and multilingual queries seamlessly.',
      ctx ? `The user explicitly attached the following editor context:\n"""\n${ctx}\n"""` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const stream = await ai.interactions.create({
        model: MODEL_DEFAULT,
        system_instruction: systemInstruction,
        input: sanitized,
        stream: true,
        store: false,
        generation_config: { thinking_level: 'low' },
      });

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          writeEvent({ type: 'delta', text: event.delta.text });
        }
      }
      writeEvent({ type: 'done', model: MODEL_DEFAULT });
      res.end();
    } catch (err) {
      const mapped = formatApiError(err);
      writeEvent({ type: 'error', error: mapped.message });
      res.end();
    }
  });

  app.post('/api/ai/handwriting', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Handwriting recognition requires a configured server Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const { imageBase64, mimeType, language } = req.body ?? {};
    if (typeof imageBase64 !== 'string' || imageBase64.length < 100) {
      res.status(400).json({ error: 'Please draw at least one character or word before recognizing.' });
      return;
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z]+;base64,/, '');
    const safeMime = mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const targetLang = language === 'bn' ? 'Bangla (Bengali script)' : language === 'auto' ? 'Bangla or English' : 'English';

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_DEFAULT,
        system_instruction:
          `You are a handwriting OCR engine for a keyboard. Examine the white-on-dark or dark-on-white handwritten stroke image and recognize the intended ${targetLang} letter(s) or word(s). ` +
          'Never invent text if the canvas is blank or illegible; if unrecognizable, return an empty candidates array and explain clearly in "note".',
        input: [
          { type: 'image', mime_type: safeMime, data: cleanBase64 },
          {
            type: 'text',
            text: `Return up to 5 ranked recognition candidates for this handwritten ${targetLang} input as JSON.`,
          },
        ],
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              candidates: {
                type: 'array',
                items: { type: 'string' },
                description: 'Ranked candidate characters or words from most likely to least likely.',
              },
              note: {
                type: 'string',
                description: 'Brief note on legibility or script detected.',
              },
            },
            required: ['candidates', 'note'],
          },
        },
      });

      const parsed = safeParseJson<{ candidates?: string[]; note?: string }>(interaction.output_text, {
        candidates: [],
        note: '',
      });

      res.json({
        candidates: Array.isArray(parsed.candidates) ? parsed.candidates.slice(0, 5) : [],
        note: parsed.note || '',
        model: MODEL_DEFAULT,
      });
    } catch (err) {
      const mapped = formatApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXOKEY Studio server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start NEXOKEY server:', err);
  process.exit(1);
});
