import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_SCRIPT_MODEL = 'gemini-4-hydrogen';
const GEMINI_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'llama-3.3-70b-versatile';
const ALLOWED_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr', 'Orus']);

let cachedAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

function getGeminiClients(): { ai: GoogleGenAI; ttsAi: GoogleGenAI } {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your API key in Settings > Secrets.',
    );
  }
  if (!cachedAi || !cachedTtsAi || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    // speechMetadata and speechConfig require v1beta
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return { ai: cachedAi, ttsAi: cachedTtsAi };
}

function getErrorStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const status = (err as { status?: unknown; code?: unknown }).status ?? (err as { code?: unknown }).code;
    if (typeof status === 'number' && status >= 400 && status <= 599) {
      return status;
    }
  }
  return 500;
}

function formatApiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
    return 'Gemini API key was rejected. Please verify your key in Settings > Secrets.';
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return 'Gemini API quota exceeded. Please try again shortly or check your billing key in Settings > Secrets.';
  }
  return msg || 'Upstream AI request failed.';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/director/script', async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length > 50_000) {
      res.status(400).json({ error: 'Invalid or missing script prompt.' });
      return;
    }

    const groqKey = (process.env.GROQ_API_KEY ?? '').trim();
    if (groqKey) {
      try {
        const groqRes = await fetch(GROQ_ENDPOINT, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${groqKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: GROQ_MODEL,
            response_format: { type: 'json_object' },
            temperature: 0.65,
            max_tokens: 1500,
            messages: [
              {
                role: 'system',
                content:
                  'Output strictly valid JSON matching {"beats":[{"beat":1,"sceneId":"...","voText":"...","hookLabel":"...","durationSec":5.0}]}.',
              },
              { role: 'user', content: prompt },
            ],
          }),
        });
        if (groqRes.ok) {
          const data = (await groqRes.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const content = data.choices?.[0]?.message?.content;
          if (content) {
            res.json({ text: content, source: 'groq' });
            return;
          }
        }
      } catch {
        // Fall through to Gemini
      }
    }

    try {
      const { ai } = getGeminiClients();
      const response = await ai.models.generateContent({
        model: GEMINI_SCRIPT_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });
      res.json({
        text: response.text ?? '{}',
        source: 'gemini',
      });
    } catch (err) {
      res.status(getErrorStatus(err)).json({ error: formatApiError(err) });
    }
  });

  app.post('/api/director/tts', async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 2000) {
      res.status(400).json({ error: 'Invalid or missing narration text.' });
      return;
    }

    const rawVoice = typeof req.body?.voiceName === 'string' ? req.body.voiceName.trim() : 'Charon';
    const voiceName = ALLOWED_VOICES.has(rawVoice) ? rawVoice : 'Charon';
    const style =
      typeof req.body?.style === 'string' && req.body.style.trim()
        ? req.body.style.trim().slice(0, 200)
        : 'Urgent, authoritative, clear short-form military documentary narrator';

    try {
      const { ttsAi } = getGeminiClients();
      const response = await ttsAi.models.generateContent({
        model: GEMINI_TTS_MODEL,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        const inline = (part as { inlineData?: { data?: string; mimeType?: string } }).inlineData;
        if (inline?.data) {
          res.json({
            data: inline.data,
            mimeType: inline.mimeType || 'audio/wav',
          });
          return;
        }
      }
      res.status(502).json({ error: 'Gemini TTS returned no audio data.' });
    } catch (err) {
      res.status(getErrorStatus(err)).json({ error: formatApiError(err) });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App not built.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
