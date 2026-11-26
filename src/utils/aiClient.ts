import type {
  AppSettings,
  CafeItemType,
  CharacterId,
  ChatMessage,
  ChatTurnResult,
  GameMode,
  VoiceSpeed,
} from '../types';
import { playBase64Wav, speakBrowserFallback } from './audio';

export interface ServerHealth {
  ok: boolean;
  hasServerApiKey: boolean;
  lanIp: string;
  httpsPort: number;
  lanUrl: string;
  qrDataUrl?: string;
}

let cachedHasLocalServer: boolean | null = null;
const browserTtsCache = new Map<string, string>();

const DIRECT_CHAT_SCHEMA = {
  type: 'object',
  properties: {
    heard_text: { type: 'string' },
    english_used: { type: 'string' },
    reply_english: { type: 'string' },
    reply_zh: { type: 'string' },
    praise_title: { type: 'string' },
    praise_zh_for_parent: { type: 'string' },
    stars_earned: { type: 'integer' },
    emotion: {
      type: 'string',
      enum: ['cheering', 'excited', 'amazed', 'loving', 'giggling'],
    },
    next_hints: {
      type: 'array',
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
    },
    kart_boost: { type: 'boolean' },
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

function buildDirectSystemInstruction(params: {
  character: CharacterId;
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
      ? `LEVEL 1 (TRUE BEGINNER / PRE-A1): Use VERY simple, super short English sentences (MAX 12-15 words total in reply_english). Accept single words, hesitant pronunciation, or mixed Mandarin+English! Always give an easy 2-choice question. next_hints MUST be 1-3 words each.`
      : params.level === 2
      ? `LEVEL 2 (BEGINNER SHORT SENTENCES): Keep reply_english to 2 short cheerful sentences (MAX 22 words). Encourage simple sentence frames ("I want...", "I like..."). next_hints should be 3-5 word sentences.`
      : `LEVEL 3 (PLAYFUL MINI-CHAT): Keep reply_english to 2-3 playful sentences (MAX 30 words). Ask fun easy follow-up questions.`;

  return `${persona}

CORE RULES (ALWAYS FOLLOW):
1. CONFIDENCE & PRAISE FIRST: ${params.childName} is shy and opens up when genuinely praised! ALWAYS begin with warm, SPECIFIC praise about what she just tried.
2. ZERO SHAME / NATURAL RECASTING: NEVER say "wrong" or "try again" negatively. Naturally model the right English form happily.
3. MIXED CHINESE/ENGLISH SUPPORT: If she speaks Mandarin or mixes Chinese+English (e.g. "我要 strawberry"), cheer her warmly and gently model the English phrase!
4. ALWAYS REWARD EFFORT: stars_earned MUST be 3-5 whenever she speaks (minimum 2, NEVER 0 or 1).
5. CURRENT MODE: ${params.mode} | SCENE: ${params.sceneContext}

${levelGuide}

Output valid JSON matching the requested schema.`;
}

export async function fetchServerHealth(): Promise<ServerHealth | null> {
  try {
    const res = await fetch('./api/health');
    if (!res.ok) {
      cachedHasLocalServer = false;
      return null;
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      cachedHasLocalServer = false;
      return null;
    }
    const data = (await res.json()) as ServerHealth;
    cachedHasLocalServer = Boolean(data?.ok);
    return data;
  } catch {
    cachedHasLocalServer = false;
    return null;
  }
}

export async function testGeminiApiKey(apiKey: string): Promise<{ ok: boolean; message: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) return { ok: false, message: '請先貼上 Gemini API Key' };
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey,
      },
      body: JSON.stringify({
        model: 'gemini-3.5-flash-lite',
        input: [{ type: 'user_input', content: [{ type: 'text', text: 'Say OK' }] }],
        generation_config: { thinking_level: 'low' },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, message: `金鑰驗證失敗 (${res.status})：${errText.slice(0, 100)}` };
    }
    return { ok: true, message: '✅ 金鑰有效！Gemini AI 語音對話與角色配音已就緒！' };
  } catch (err: any) {
    return { ok: false, message: `連線錯誤：${err?.message || '無法連線至 Google AI'}` };
  }
}

async function callGeminiTtsDirect(
  text: string,
  character: CharacterId,
  speed: VoiceSpeed,
  voiceName: string,
  apiKey: string
): Promise<string | null> {
  const voice = voiceName || (character === 'stella' ? 'Vindemiatrix' : 'Sulafat');
  const cacheKey = `${voice}:${speed}:${text}`;
  const hit = browserTtsCache.get(cacheKey);
  if (hit) return hit;

  const paceInstruction =
    speed === 'very_slow'
      ? 'speaking slowly, gently, and clearly with calm natural pauses for a 9-year-old beginner English learner'
      : speed === 'slow'
      ? 'speaking calmly, warmly, and clearly at a relaxed conversational pace for a 9-year-old child'
      : 'speaking naturally, warmly, and clearly like a caring human tutor';

  const style = `warm, natural, human big-sister English tutor voice like a friendly live conversation, sincere and gentle, never exaggerated or cartoonish, ${paceInstruction}`;

  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'user_input',
          content: [
            {
              type: 'text',
              text,
              annotations: [{ type: 'speech_metadata', style }],
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [{ voice }],
      },
    }),
  });

  if (!res.ok) return null;
  const json = await res.json();
  const steps = Array.isArray(json?.steps) ? json.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i]?.type === 'model_output' && Array.isArray(steps[i].content)) {
      const audioPart = steps[i].content.find((c: any) => c?.type === 'audio' && c?.data);
      if (audioPart?.data) {
        if (browserTtsCache.size > 60) {
          const oldest = browserTtsCache.keys().next().value;
          if (oldest) browserTtsCache.delete(oldest);
        }
        browserTtsCache.set(cacheKey, audioPart.data);
        return audioPart.data as string;
      }
    }
  }
  return null;
}

async function callGeminiChatDirect(params: {
  audioBase64?: string;
  textInput?: string;
  character: CharacterId;
  mode: GameMode;
  sceneContext: string;
  history: ChatMessage[];
  settings: AppSettings;
  apiKey: string;
}): Promise<ChatTurnResult> {
  const recentHistory = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Child' : params.character}: ${m.text}`)
    .join('\n');

  const promptParts: string[] = [];
  if (recentHistory) promptParts.push(`Recent conversation:\n${recentHistory}`);
  if (params.audioBase64) {
    promptParts.push(
      `Listen carefully to the child's voice audio clip below (she is a 9-year-old beginner English speaker from Taiwan, possibly speaking softly, slowly, or mixing Mandarin and English). Transcribe gently into heard_text, praise her specifically, and reply in character!`
    );
  } else if (params.textInput) {
    promptParts.push(
      `The child said/tapped: "${params.textInput}". Praise her warmly and reply in character!`
    );
  }

  const contentParts: Array<Record<string, unknown>> = [
    { type: 'text', text: promptParts.join('\n\n') },
  ];
  if (params.audioBase64) {
    contentParts.push({
      type: 'audio',
      data: params.audioBase64,
      mime_type: 'audio/wav',
    });
  }

  const sysInstruction = buildDirectSystemInstruction({
    character: params.character,
    mode: params.mode,
    level: params.settings.level,
    childName: params.settings.childName || 'Little Star',
    sceneContext: params.sceneContext,
  });

  const models = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-4-argon'];
  let lastErr: unknown = null;

  for (const model of models) {
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': params.apiKey,
        },
        body: JSON.stringify({
          model,
          system_instruction: sysInstruction,
          input: [{ type: 'user_input', content: contentParts }],
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: DIRECT_CHAT_SCHEMA,
          },
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const steps = Array.isArray(json?.steps) ? json.steps : [];
      let rawText = '';
      for (let i = steps.length - 1; i >= 0; i--) {
        if (steps[i]?.type === 'model_output' && Array.isArray(steps[i].content)) {
          const textPart = steps[i].content.find((c: any) => c?.type === 'text' && c?.text);
          if (textPart?.text) {
            rawText = textPart.text;
            break;
          }
        }
      }
      if (!rawText) throw new Error('Empty model output');
      const parsed = JSON.parse(rawText) as ChatTurnResult;
      parsed.stars_earned = Math.max(2, Math.min(5, Number(parsed.stars_earned) || 3));
      if (!Array.isArray(parsed.next_hints) || parsed.next_hints.length === 0) {
        parsed.next_hints = [
          { english: 'Yes, please!', zh: '好呀，麻煩妳！', emoji: '✨' },
          { english: 'I like purple!', zh: '我喜歡紫色！', emoji: '💜' },
          { english: 'Thank you!', zh: '謝謝妳！', emoji: '💖' },
        ];
      }
      return parsed;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Direct Gemini call failed');
}

export async function speakCharacterLine(
  text: string,
  character: CharacterId,
  settings: AppSettings
): Promise<void> {
  if (!text.trim()) return;

  if (!settings.useGeminiVoice || settings.demoMode) {
    await speakBrowserFallback(text, character, settings.voiceSpeed);
    return;
  }

  // 1. Try local Mac HTTPS backend if running locally
  if (cachedHasLocalServer !== false) {
    try {
      const res = await fetch('./api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          character,
          speed: settings.voiceSpeed,
          voiceName: settings.voiceName,
          apiKeyOverride: settings.customApiKey || undefined,
        }),
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const json = await res.json();
        if (json.audioBase64) {
          await playBase64Wav(json.audioBase64);
          return;
        }
      }
    } catch {
      // fall through to direct browser mode or native speech
    }
  }

  // 2. Static GitHub Pages mode: direct browser call to Gemini 3.8 TTS using iPad-saved API Key
  const directKey = settings.customApiKey.trim();
  if (directKey) {
    try {
      const wavBase64 = await callGeminiTtsDirect(
        text,
        character,
        settings.voiceSpeed,
        settings.voiceName,
        directKey
      );
      if (wavBase64) {
        await playBase64Wav(wavBase64);
        return;
      }
    } catch {
      // fall through to native iPad voice
    }
  }

  // 3. Always graceful fallback to iPadOS native SpeechSynthesis
  await speakBrowserFallback(text, character, settings.voiceSpeed);
}

export async function sendVoiceOrTextTurn(params: {
  audioBase64?: string;
  textInput?: string;
  character: CharacterId;
  mode: GameMode;
  sceneContext: string;
  history: ChatMessage[];
  settings: AppSettings;
}): Promise<ChatTurnResult> {
  if (params.settings.demoMode) {
    return generateDemoResponse(params.textInput || 'Magic English!', params.character, params.mode);
  }

  // 1. Local Mac HTTPS backend if present
  if (cachedHasLocalServer !== false) {
    try {
      const res = await fetch('./api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: params.audioBase64,
          audioMimeType: 'audio/wav',
          textInput: params.textInput,
          character: params.character,
          mode: params.mode,
          level: params.settings.level,
          sceneContext: params.sceneContext,
          history: params.history.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          childName: params.settings.childName || 'Little Star',
          apiKeyOverride: params.settings.customApiKey || undefined,
        }),
      });

      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        const json = await res.json();
        if (json?.ok && json?.data) {
          return json.data as ChatTurnResult;
        }
      }
    } catch {
      // fall through to direct Gemini mode
    }
  }

  // 2. Permanent Static GitHub Pages mode: call Gemini directly from iPad browser
  const directKey = params.settings.customApiKey.trim();
  if (directKey) {
    try {
      return await callGeminiChatDirect({
        ...params,
        apiKey: directKey,
      });
    } catch (err) {
      console.warn('Direct Gemini chat fallback to demo:', err);
    }
  }

  // 3. Zero-key Demo fallback so the game never breaks
  return generateDemoResponse(params.textInput || 'Yay!', params.character, params.mode);
}

function detectCafeItem(text: string): CafeItemType {
  const lower = text.toLowerCase();
  if (lower.includes('strawberry') || lower.includes('草莓')) return 'strawberry';
  if (lower.includes('cupcake') || lower.includes('cake') || lower.includes('蛋糕')) return 'cupcake';
  if (lower.includes('boba') || lower.includes('tea') || lower.includes('珍奶') || lower.includes('奶茶')) return 'boba';
  if (lower.includes('macaron') || lower.includes('馬卡龍')) return 'macaron';
  if (lower.includes('ice cream') || lower.includes('icecream') || lower.includes('冰')) return 'icecream';
  if (lower.includes('rainbow') || lower.includes('sprinkle') || lower.includes('彩虹')) return 'rainbow_sprinkles';
  if (lower.includes('star') || lower.includes('cookie') || lower.includes('星星')) return 'star_cookie';
  if (lower.includes('chocolate') || lower.includes('巧克力')) return 'chocolate';
  return 'cupcake';
}

function generateDemoResponse(inputText: string, character: CharacterId, mode: GameMode): ChatTurnResult {
  const clean = inputText.trim() || 'Yay!';
  if (mode === 'kart') {
    return {
      heard_text: clean,
      english_used: clean,
      reply_english:
        character === 'stella'
          ? `Woohoo! "${clean}" gave us MEGA Star Turbo! You are so brave!`
          : `Hehe! Awesome job saying "${clean}"! Zooming super fast now!`,
      reply_zh: `哇呼！「${clean}」給了我們超級星光加速！妳太勇敢了！`,
      praise_title: '🚀 Star Turbo Speaker!',
      praise_zh_for_parent: `寶貝勇敢唸出了「${clean}」，聲音很有活力，快誇誇她的勇氣！`,
      stars_earned: 4,
      emotion: 'excited',
      next_hints: [
        { english: 'Go! Go! Go!', zh: '衝啊衝啊！', emoji: '🚀' },
        { english: 'Purple star!', zh: '紫色星星！', emoji: '💜' },
        { english: 'Yay! We win!', zh: '耶！我們贏了！', emoji: '🏆' },
      ],
      cafe_item: 'none',
      kart_boost: true,
    };
  }

  const item = detectCafeItem(clean);
  const replyPool = [
    {
      en: `Yay! You said "${clean}" so clearly! Do you want pink or purple sprinkles on top?`,
      zh: `耶！妳說「${clean}」好清楚喔！上面要加粉紅色還是紫色的魔法糖珠呢？`,
      hints: [
        { english: 'Purple sprinkles, please!', zh: '麻煩加紫色糖珠！', emoji: '💜' },
        { english: 'Pink, please!', zh: '麻煩粉紅色！', emoji: '🩷' },
        { english: 'Rainbow sprinkles!', zh: '彩虹糖珠！', emoji: '🌈' },
      ],
    },
    {
      en: `Ooh, yummy choice! You are a superstar chef! Want boba tea or ice cream next?`,
      zh: `喔～超好吃的選擇！妳是超級小主廚！下一個想加珍珠奶茶還是冰淇淋？`,
      hints: [
        { english: 'Boba tea, please!', zh: '麻煩珍珠奶茶！', emoji: '🧋' },
        { english: 'Ice cream, please!', zh: '麻煩冰淇淋！', emoji: '🍦' },
        { english: 'It is so yummy!', zh: '這好好吃！', emoji: '😋' },
      ],
    },
    {
      en: `Aww, I love talking with you! That looks sparkly! Should we add a star cookie or chocolate?`,
      zh: `哇，我最愛跟妳聊天了！看起來閃亮亮的！要加星星餅乾還是巧克力呢？`,
      hints: [
        { english: 'Star cookie, please!', zh: '麻煩星星餅乾！', emoji: '⭐' },
        { english: 'Chocolate, please!', zh: '麻煩巧克力！', emoji: '🍫' },
        { english: 'Thank you, Kuro!', zh: '謝謝庫洛咪咪！', emoji: '💖' },
      ],
    },
  ];
  const pick = replyPool[Math.floor(Math.random() * replyPool.length)];
  return {
    heard_text: clean,
    english_used: clean,
    reply_english: pick.en,
    reply_zh: pick.zh,
    praise_title: '🧁 Superstar Chef!',
    praise_zh_for_parent: `寶貝在甜點屋說出「${clean}」，表達越來越自然了，給她一個大擁抱！`,
    stars_earned: 4,
    emotion: 'cheering',
    next_hints: pick.hints,
    cafe_item: item,
    kart_boost: false,
  };
}
