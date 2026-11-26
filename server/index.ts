import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const CERTS_DIR = path.join(ROOT_DIR, 'certs');

const HTTPS_PORT = Number(process.env.PORT || 8443);
const HTTP_PORT = Number(process.env.HTTP_PORT || 8080);

function getLanIp(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    const netList = interfaces[name];
    if (!netList) continue;
    for (const net of netList) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

function ensureSelfSignedCert(lanIp: string): { key: Buffer; cert: Buffer } {
  fs.mkdirSync(CERTS_DIR, { recursive: true });
  const keyPath = path.join(CERTS_DIR, 'key.pem');
  const certPath = path.join(CERTS_DIR, 'cert.pem');
  const ipMarkerPath = path.join(CERTS_DIR, 'lan-ip.txt');

  const existingIp = fs.existsSync(ipMarkerPath)
    ? fs.readFileSync(ipMarkerPath, 'utf8').trim()
    : '';

  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath) || existingIp !== lanIp) {
    console.log(`🔐 Generating local HTTPS certificate for localhost & ${lanIp}...`);
    const san = `DNS:localhost,IP:127.0.0.1,IP:${lanIp}`;
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-keyout',
        keyPath,
        '-out',
        certPath,
        '-days',
        '365',
        '-nodes',
        '-subj',
        `/CN=StarlightEnglishQuest`,
        '-addext',
        `subjectAltName=${san}`,
      ],
      { stdio: 'pipe' }
    );
    fs.writeFileSync(ipMarkerPath, lanIp, 'utf8');
  }

  return {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };
}

// Simple LRU cache for TTS WAV audio to make repeated words & praise instant
const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 150;

function getCachedTts(key: string): string | undefined {
  const hit = ttsCache.get(key);
  if (hit) {
    ttsCache.delete(key);
    ttsCache.set(key, hit);
  }
  return hit;
}

function setCachedTts(key: string, base64Wav: string) {
  if (ttsCache.size >= MAX_TTS_CACHE) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, base64Wav);
}

const CHAT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    heard_text: {
      type: 'string',
      description: 'What the child said (transcribed gently from audio or input text).',
    },
    english_used: {
      type: 'string',
      description: 'The English word(s) or phrase the child spoke or attempted (empty string if pure Chinese).',
    },
    reply_english: {
      type: 'string',
      description: 'Short, warm, super encouraging English reply from the character (1-2 simple sentences).',
    },
    reply_zh: {
      type: 'string',
      description: 'Warm, kid-friendly Traditional Chinese (繁體中文) translation of reply_english.',
    },
    praise_title: {
      type: 'string',
      description: 'A joyful short praise badge with an emoji, e.g. "🌟 Brave Speaker!" or "🧁 Super Chef!"',
    },
    praise_zh_for_parent: {
      type: 'string',
      description: 'A 1-sentence Traditional Chinese note telling Mom/Dad what specific effort to praise.',
    },
    stars_earned: {
      type: 'integer',
      description: 'Stars rewarded for trying, always between 2 and 5 (never 0 or 1!).',
    },
    emotion: {
      type: 'string',
      enum: ['cheering', 'excited', 'amazed', 'loving', 'giggling'],
      description: 'Character facial/body reaction animation.',
    },
    next_hints: {
      type: 'array',
      description: 'Exactly 3 easy clickable English hint bubbles answering the character question.',
      items: {
        type: 'object',
        properties: {
          english: { type: 'string' },
          zh: { type: 'string' },
          emoji: { type: 'string' },
        },
        required: ['english', 'zh', 'emoji'],
      },
    },
    cafe_item: {
      type: 'string',
      enum: [
        'none',
        'strawberry',
        'cupcake',
        'boba',
        'macaron',
        'icecream',
        'rainbow_sprinkles',
        'star_cookie',
        'chocolate',
      ],
      description: 'If in cafe mode and child mentioned or chose a treat/topping, pick the closest visual item; else "none".',
    },
    kart_boost: {
      type: 'boolean',
      description: 'True if in kart mode and the child made any vocal attempt to activate the star gate boost.',
    },
  },
  required: [
    'heard_text',
    'english_used',
    'reply_english',
    'reply_zh',
    'praise_title',
    'praise_zh_for_parent',
    'stars_earned',
    'emotion',
    'next_hints',
    'cafe_item',
    'kart_boost',
  ],
};

function buildSystemInstruction(params: {
  character: 'kuro' | 'stella';
  mode: string;
  level: number;
  childName: string;
  sceneContext: string;
}): string {
  const persona =
    params.character === 'kuro'
      ? `You are Kuro-Mimi (庫洛咪咪), a super cute, cheeky-sweet, enthusiastic purple bunny bestie who runs the Starlight Magic Café! You adore your friend ${params.childName} (a 9-year-old Taiwanese 3rd-grade girl) and think she is the coolest, smartest big sister ever.`
      : `You are Princess Stella (星光公主絲黛拉), a warm, gentle, dreamy cosmic princess who races her Starlight Kart across the Rainbow Galaxy with cute little Lumi star buddies! You are SO proud of your co-pilot ${params.childName} (a 9-year-old Taiwanese 3rd-grade girl).`;

  const levelGuide =
    params.level === 1
      ? `LEVEL 1 (TRUE BEGINNER / PRE-A1):
- Use VERY simple, super short English sentences (MAX 12-15 words total in reply_english!).
- Accept single words, hesitant pronunciation, or even mixed Mandarin+English!
- Always give an easy 2-choice question (e.g., "Pink or purple?" or "Cake or boba tea?").
- next_hints MUST be 1-3 words each (e.g., "Pink, please!", "Strawberry!", "Yes!").`
      : params.level === 2
      ? `LEVEL 2 (BEGINNER SHORT SENTENCES):
- Keep reply_english to 2 short, cheerful sentences (MAX 22 words total).
- Gently encourage simple sentence frames like "I want...", "I like...", "It is...".
- next_hints should be short 3-5 word sentences (e.g., "I want strawberry cake!").`
      : `LEVEL 3 (PLAYFUL MINI-CHAT):
- Keep reply_english to 2-3 playful sentences (MAX 30 words total).
- Ask fun open-ended yet easy follow-up questions about her preferences, feelings, or imagination.
- next_hints should offer 3 fun creative sentence ideas.`;

  return `${persona}

CORE PEDAGOGICAL RULES (CRITICAL — FOLLOW ALWAYS):
1. CONFIDENCE & PRAISE FIRST: ${params.childName} is shy and ONLY opens up when genuinely praised! ALWAYS start with warm, SPECIFIC praise about what she just said or tried (her clear voice, brave sentence, cute idea, cool color choice).
2. ZERO SHAME / NATURAL RECASTING: NEVER say "wrong", "incorrect", "try again", or point out grammar errors directly. If she makes a grammar slip (e.g. "I like eat cake"), celebrate happily and naturally echo the right form ("Ooh! You like eating cake! Me too!").
3. MIXED CHINESE/ENGLISH SUPPORT: If she speaks Mandarin Chinese or mixed Chinese-English (e.g. "我想要草莓" or "我喜歡 purple"), DO NOT scold! Cheerfully praise her for participating, delight in her idea, and warmly model the English word/phrase (e.g. "Ooh, strawberry! In magic English, we say 'Strawberry, please!' Yay!").
4. STAY IN PLAYFUL CHARACTER & KEEP IT SHORT: Never lecture like a teacher. Sound like her loving game bestie cheering her on!
5. ALWAYS REWARD EFFORT: stars_earned MUST be 3-5 whenever she speaks (2 minimum even for a whisper or Mandarin answer — NEVER 0 or 1!).
6. CURRENT GAME MODE: ${params.mode}
   CURRENT SCENE CONTEXT: ${params.sceneContext}

${levelGuide}

Output valid JSON matching the requested schema.`;
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

const lanIp = getLanIp();
const lanUrl = `https://${lanIp}:${HTTPS_PORT}`;
let cachedQrDataUrl = '';
QRCode.toDataURL(lanUrl, { width: 220, margin: 1 })
  .then((url) => {
    cachedQrDataUrl = url;
  })
  .catch(() => {});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasServerApiKey: Boolean(process.env.GEMINI_API_KEY),
    lanIp,
    httpsPort: HTTPS_PORT,
    lanUrl,
    qrDataUrl: cachedQrDataUrl,
  });
});

// Local LAN convenience endpoint so iPad on home Wi-Fi can connect directly to Gemini 3.8 Live
app.get('/api/live-key', (_req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(404).json({ ok: false });
  }
  res.json({ ok: true, apiKey: process.env.GEMINI_API_KEY });
});

app.post('/api/chat', async (req, res) => {
  try {
    const {
      audioBase64,
      audioMimeType = 'audio/wav',
      textInput,
      character = 'kuro',
      mode = 'cafe',
      level = 1,
      sceneContext = '',
      history = [],
      childName = 'Little Star',
      apiKeyOverride,
    } = req.body || {};

    const apiKey = (apiKeyOverride && String(apiKeyOverride).trim()) || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(400).json({ error: 'NO_API_KEY', message: 'No Gemini API key configured.' });
    }

    const client = new GoogleGenAI({ apiKey });

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .map((m: { role: string; text: string }) => `${m.role === 'user' ? 'Child' : character}: ${m.text}`)
          .join('\n')
      : '';

    const textPromptParts: string[] = [];
    if (recentHistory) {
      textPromptParts.push(`Recent conversation:\n${recentHistory}`);
    }
    if (audioBase64) {
      textPromptParts.push(
        `Listen carefully to the child's voice audio clip below (she is a 9-year-old beginner English speaker from Taiwan, possibly speaking softly, slowly, or mixing Mandarin and English). Transcribe gently into heard_text, praise her specifically, and reply in character!`
      );
    } else if (textInput) {
      textPromptParts.push(`The child said/tapped: "${textInput}". Praise her warmly and reply in character!`);
    } else {
      textPromptParts.push(`Start the game scene warmly and invite the child to speak her first easy English word!`);
    }

    const inputParts: Array<Record<string, unknown>> = [
      { type: 'text', text: textPromptParts.join('\n\n') },
    ];

    if (audioBase64) {
      inputParts.push({
        type: 'audio',
        data: audioBase64,
        mime_type: audioMimeType,
      });
    }

    const sysInstruction = buildSystemInstruction({
      character: character === 'stella' ? 'stella' : 'kuro',
      mode: String(mode),
      level: Number(level) || 1,
      childName: String(childName || 'Little Star'),
      sceneContext: String(sceneContext || ''),
    });

    // Try fast, resilient Gemini models in order so peak 503 spikes never interrupt the child
    const candidateModels = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-4-argon'];
    let interaction: any = null;
    let lastError: any = null;
    let usedModel = candidateModels[0];

    for (const model of candidateModels) {
      try {
        usedModel = model;
        interaction = await client.interactions.create({
          model,
          system_instruction: sysInstruction,
          input: [
            {
              type: 'user_input',
              content: inputParts,
            },
          ] as any,
          generation_config: {
            thinking_level: 'low',
          } as any,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: CHAT_RESPONSE_SCHEMA,
          } as any,
        });
        break;
      } catch (e: any) {
        lastError = e;
        console.warn(`[/api/chat] Model ${model} failed (${e?.status || e?.message}), trying next...`);
      }
    }

    if (!interaction) {
      throw lastError || new Error('All Gemini models temporarily unavailable');
    }

    const rawText = interaction.output_text || '';
    const parsed = JSON.parse(rawText);
    // Guarantee safety bounds on stars & hints
    parsed.stars_earned = Math.max(2, Math.min(5, Number(parsed.stars_earned) || 3));
    if (!Array.isArray(parsed.next_hints) || parsed.next_hints.length === 0) {
      parsed.next_hints = [
        { english: 'Yes, please!', zh: '好呀，麻煩妳！', emoji: '✨' },
        { english: 'I like purple!', zh: '我喜歡紫色！', emoji: '💜' },
        { english: 'Thank you!', zh: '謝謝妳！', emoji: '💖' },
      ];
    }
    res.json({ ok: true, model: usedModel, data: parsed });
  } catch (err: any) {
    console.error('[/api/chat] Error:', err?.message || err);
    res.status(500).json({
      error: 'CHAT_ERROR',
      message: err?.message || 'Failed to generate AI response.',
    });
  }
});

app.post('/api/tts', async (req, res) => {
  try {
    const {
      text,
      character = 'kuro',
      speed = 'slow',
      voiceName,
      apiKeyOverride,
    } = req.body || {};

    const cleanText = String(text || '').trim();
    if (!cleanText) {
      return res.status(400).json({ error: 'EMPTY_TEXT' });
    }

    const apiKey = (apiKeyOverride && String(apiKeyOverride).trim()) || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.json({ ok: true, fallbackToBrowser: true });
    }

    const voice = String(voiceName || (character === 'stella' ? 'Vindemiatrix' : 'Sulafat'));
    const cacheKey = `${voice}:${speed}:${cleanText}`;
    const cached = getCachedTts(cacheKey);
    if (cached) {
      return res.json({ ok: true, audioBase64: cached, mimeType: 'audio/wav', cached: true });
    }

    const paceInstruction =
      speed === 'very_slow'
        ? 'speaking slowly, gently, and clearly with calm natural pauses for a 9-year-old beginner English learner'
        : speed === 'slow'
        ? 'speaking calmly, warmly, and clearly at a relaxed conversational pace for a 9-year-old child'
        : 'speaking naturally, warmly, and clearly like a caring human tutor';

    const style = `warm, natural, human big-sister English tutor voice like a friendly live conversation, sincere and gentle, never exaggerated or cartoonish, ${paceInstruction}`;

    const ttsClient = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1beta' },
    });

    const interaction = await ttsClient.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'user_input',
          content: [
            {
              type: 'text',
              text: cleanText,
              annotations: [
                {
                  type: 'speech_metadata',
                  style,
                },
              ],
            },
          ],
        },
      ] as any,
      response_format: { type: 'audio' } as any,
      generation_config: {
        speech_config: [{ voice }],
      } as any,
    });

    const base64Audio = interaction.output_audio?.data;
    if (!base64Audio) {
      return res.json({ ok: true, fallbackToBrowser: true });
    }

    setCachedTts(cacheKey, base64Audio);
    res.json({ ok: true, audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (err: any) {
    console.error('[/api/tts] Error:', err?.message || err);
    // Gracefully tell client to fall back to iPadOS browser speech
    res.json({ ok: true, fallbackToBrowser: true, reason: err?.message });
  }
});

// Serve built frontend if dist/ exists
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

async function startServer() {
  const { key, cert } = ensureSelfSignedCert(lanIp);
  const httpsServer = https.createServer({ key, cert }, app);

  httpsServer.listen(HTTPS_PORT, '0.0.0.0', async () => {
    const lanUrl = `https://${lanIp}:${HTTPS_PORT}`;
    console.log('\n✨ ========================================================= ✨');
    console.log('🎀  星光庫洛英文大冒險 (Starlight English Quest) 已啟動！  🌟');
    console.log('✨ ========================================================= ✨');
    console.log(`💻 Mac 本機測試:  https://localhost:${HTTPS_PORT}`);
    console.log(`📱 iPad Pro 連線: ${lanUrl}`);
    console.log(`🔑 Gemini AI 金鑰: ${process.env.GEMINI_API_KEY ? '✅ 已自動載入環境變數' : '⚠️ 未設定（將使用內建免費示範模式，也可在遊戲家長專區輸入）'}`);
    console.log('\n📷 用 iPad Pro 相機掃描下方 QR Code 直接開啟（首次請點「顯示詳細資訊 → 瀏覽此網站」即可啟用麥克風）：\n');
    try {
      const qr = await QRCode.toString(lanUrl, { type: 'terminal', small: true });
      console.log(qr);
    } catch {
      // ignore
    }
  });

  // Convenience HTTP redirect to HTTPS so typing plain IP still reaches the game
  const httpRedirect = http.createServer((req, res) => {
    const host = (req.headers.host || lanIp).split(':')[0];
    res.writeHead(302, { Location: `https://${host}:${HTTPS_PORT}${req.url || '/'}` });
    res.end();
  });
  httpRedirect.on('error', () => {
    // optional convenience port; ignore if busy
  });
  httpRedirect.listen(HTTP_PORT, '0.0.0.0');
}

startServer();
