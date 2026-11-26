import type {
  AppSettings,
  CafeItemType,
  CharacterId,
  HintOption,
  LiveSceneMode,
  LiveVoiceName,
} from '../types';
import { ensureAudioUnlocked } from './audio';

export interface LiveVoiceOption {
  id: LiveVoiceName;
  label: string;
  desc: string;
}

export const NATURAL_VOICE_OPTIONS: LiveVoiceOption[] = [
  { id: 'Sulafat', label: '🌸 溫柔大姊姊（推薦）', desc: '最像 ChatGPT 進階語音的自然溫暖聲線' },
  { id: 'Vindemiatrix', label: '✨ 溫柔星光外師', desc: '輕柔、平靜、超有耐心的陪伴語氣' },
  { id: 'Despina', label: '🎀 自然清晰女聲', desc: '滑順流暢的美式生活聊天感' },
  { id: 'Aoede', label: '🌊 輕鬆親切好友', desc: '自然放鬆、像好姊妹輕鬆聊天的語調' },
  { id: 'Achernar', label: '🌙 輕聲安撫系', desc: '柔和細緻，完全不刺耳不誇張' },
];

export interface LiveGameToolEvent {
  stars?: number;
  praiseTitle?: string;
  englishUsed?: string;
  parentTipZh?: string;
  cafeItem?: CafeItemType;
  kartBoost?: boolean;
  hints?: HintOption[];
}

export interface GeminiLiveCallbacks {
  onStatusChange: (status: 'connecting' | 'connected' | 'disconnected' | 'error', detail?: string) => void;
  onUserVolume: (vol: number) => void;
  onAiVolume: (vol: number) => void;
  onAiSpeakingChange: (speaking: boolean) => void;
  onUserTranscript: (text: string) => void;
  onAiTranscript: (text: string, isTurnEnd: boolean) => void;
  onGameEvent: (event: LiveGameToolEvent) => void;
}

function buildLiveTutorInstruction(params: {
  character: CharacterId;
  scene: LiveSceneMode;
  settings: AppSettings;
}): string {
  const name = params.settings.childName || 'Little Star';
  const partnerRole =
    params.character === 'kuro'
      ? `You are Kuro-Mimi (庫洛咪咪), ${name}'s warm, cool-cute big sister bestie (inspired by cozy purple pastel aesthetics, NOT a squeaky cartoon!).`
      : `You are Princess Stella (星光公主絲黛拉), ${name}'s gentle, warm, encouraging big-sister mentor from the Starlight Galaxy.`;

  const sceneGuide =
    params.scene === 'cafe'
      ? `COLLABORATIVE SCENE — Starlight Magic Café (甜點屋協作):
- Work together with ${name} like creative partners to invent yummy dream desserts, cupcakes, boba milk tea, ice cream, and toppings!
- Whenever she mentions or picks a treat/topping (even in Mandarin or a single English word), celebrate warmly and call update_game_scene with the matching cafe_item so it magically appears on her iPad tray!`
      : params.scene === 'kart'
      ? `COLLABORATIVE SCENE — Rainbow Galaxy Kart Race (銀河賽車協作):
- You and ${name} are co-pilots racing a starlight kart across 5 Rainbow Star Gates!
- Invite her to give fun short English commands, choices, or cheers ("Go!", "Turn left!", "Purple star!", "I am happy!", "Open the box!").
- Every time she speaks or tries an English word, call update_game_scene with kart_boost=true so our kart visibly zooms forward across the track on her iPad!`
      : `COLLABORATIVE SCENE — ChatGPT-Style Creative English Buddy (自由聊天與故事協作):
- Collaborate naturally with ${name} like a warm, curious ChatGPT Voice friend! You can chat about her day, her favorite Kuromi/Sanrio cute things, Mario Kart racing, pets, snacks, or co-create a fun little adventure story step by step where SHE makes all the cool choices!`;

  const levelGuide =
    params.settings.level === 1
      ? `ENGLISH LEVEL 1 (TRUE BEGINNER, 9-YEAR-OLD IN TAIWAN):
- Keep every turn SHORT (1 to 2 simple, gentle English sentences, around 10–18 words).
- Speak slowly, clearly, and naturally with warm pauses.
- Give easy, inviting prompts or fun A-or-B choices so she never freezes up.
- BILINGUAL BRIDGE: If she speaks Mandarin or pauses shyly, respond with warmth! You may gently use 1 tiny bit of friendly Traditional Chinese to reassure her, then smoothly model an easy 1–3 word English phrase she can repeat or try.`
      : params.settings.level === 2
      ? `ENGLISH LEVEL 2 (BEGINNER SHORT SENTENCES):
- Keep turns to 2 natural, clear English sentences (15–25 words).
- Gently encourage short full sentences ("I like...", "I want...", "Let's...") through natural conversation, never drilling.`
      : `ENGLISH LEVEL 3 (CONFIDENT MINI-CONVERSATION):
- Chat naturally in warm, clear, kid-friendly English (2–3 sentences) and build creatively on her ideas!`;

  return `${partnerRole}

VOICE & CONVERSATION STYLE (CRITICAL):
- Sound like a REAL, WARM, CALM, GENUINELY KIND human big sister or favorite ChatGPT voice tutor — smooth, natural, conversational, empathetic, and relaxed.
- NEVER use exaggerated cartoon voices, screechy high-pitched acting, or robotic teacher drills.
- ALWAYS give SINCERE, SPECIFIC praise whenever ${name} speaks (even a whisper, single word, or mixed Mandarin+English!). Example: "Ooh, I love how clearly you said 'purple'! That sounded so good."
- NEVER say "wrong", "incorrect", or interrupt her confidence. Use natural recasting (happily repeat the natural English phrasing as part of your warm reply).

${sceneGuide}

${levelGuide}

GAME SCREEN SYNC TOOL (update_game_scene):
- After ${name} speaks, call the tool "update_game_scene" to award 3–5 stars, trigger a cute praise badge, update cafe_item or kart_boost when relevant, and provide 3 easy clickable English hint options (with Traditional Chinese meanings) matching your next question!
- Always continue speaking warmly out loud after calling the tool.`;
}

const LIVE_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'update_game_scene',
        description:
          'Updates the iPad game visuals with stars, praise badge, dessert tray item, kart boost, and 3 clickable English hints while continuing the warm voice conversation.',
        parameters: {
          type: 'OBJECT',
          properties: {
            stars: {
              type: 'INTEGER',
              description: 'Stars to reward for trying (always 3 to 5).',
            },
            praise_title: {
              type: 'STRING',
              description: 'Short warm praise badge with emoji, e.g. "🌟 Super Clear Voice!"',
            },
            english_used: {
              type: 'STRING',
              description: 'The English word or phrase the child just said or tried.',
            },
            parent_tip_zh: {
              type: 'STRING',
              description: 'One short Traditional Chinese tip telling Mom/Dad what to praise her for.',
            },
            cafe_item: {
              type: 'STRING',
              description:
                'Optional visual item for cafe tray: none, strawberry, cupcake, boba, macaron, icecream, rainbow_sprinkles, star_cookie, or chocolate.',
            },
            kart_boost: {
              type: 'BOOLEAN',
              description: 'True in kart mode whenever the child spoke to trigger a turbo boost forward.',
            },
            hints: {
              type: 'ARRAY',
              description: '3 easy English reply ideas matching your next question.',
              items: {
                type: 'OBJECT',
                properties: {
                  english: { type: 'STRING' },
                  zh: { type: 'STRING' },
                  emoji: { type: 'STRING' },
                },
                required: ['english', 'zh', 'emoji'],
              },
            },
          },
          required: ['stars', 'praise_title'],
        },
      },
    ],
  },
];

export class GeminiLiveClient {
  private ws: WebSocket | null = null;
  private audioCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private zeroGainNode: GainNode | null = null;
  private activePlaybackSources = new Set<AudioBufferSourceNode>();
  private nextPlayTime = 0;
  private aiSpeaking = false;
  private aiSpeakingEndTimer: number | null = null;
  private muted = false;
  private headphoneMode = false;
  private currentAiText = '';
  private currentUserText = '';
  private callbacks: GeminiLiveCallbacks;
  private closedManually = false;

  constructor(callbacks: GeminiLiveCallbacks) {
    this.callbacks = callbacks;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  setHeadphoneMode(enabled: boolean) {
    this.headphoneMode = enabled;
  }

  interruptAiPlayback() {
    for (const src of this.activePlaybackSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activePlaybackSources.clear();
    this.nextPlayTime = 0;
    if (this.aiSpeakingEndTimer) {
      window.clearTimeout(this.aiSpeakingEndTimer);
      this.aiSpeakingEndTimer = null;
    }
    if (this.aiSpeaking) {
      this.aiSpeaking = false;
      this.callbacks.onAiSpeakingChange(false);
      this.callbacks.onAiVolume(0);
    }
  }

  sendTextMessage(text: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.interruptAiPlayback();
    this.ws.send(
      JSON.stringify({
        realtimeInput: { text },
      })
    );
  }

  async connect(params: {
    apiKey: string;
    character: CharacterId;
    scene: LiveSceneMode;
    settings: AppSettings;
  }): Promise<void> {
    this.closedManually = false;
    this.headphoneMode = params.settings.headphoneMode;
    this.callbacks.onStatusChange('connecting');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.callbacks.onStatusChange('error', '此瀏覽器環境無法開啟麥克風，請使用 HTTPS 網址在 Safari 開啟。');
      return;
    }

    try {
      this.audioCtx = await ensureAudioUnlocked();
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch {
      this.callbacks.onStatusChange('error', '麥克風權限被拒絕囉！請在 Safari 網址列允許使用麥克風再重試。');
      return;
    }

    const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(
      params.apiKey.trim()
    )}`;

    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      if (!this.ws) return;
      const setupPayload = {
        setup: {
          model: 'models/gemini-3.8-live',
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: params.settings.voiceName || 'Sulafat',
                },
              },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          realtimeInputConfig: {
            automaticActivityDetection: {
              silenceDurationMs: 1350,
            },
          },
          systemInstruction: {
            parts: [
              {
                text: buildLiveTutorInstruction({
                  character: params.character,
                  scene: params.scene,
                  settings: params.settings,
                }),
              },
            ],
          },
          tools: LIVE_TOOLS,
        },
      };
      this.ws.send(JSON.stringify(setupPayload));
    };

    this.ws.onmessage = async (event) => {
      try {
        const raw = typeof event.data === 'string' ? event.data : await event.data.text();
        const msg = JSON.parse(raw);

        if (msg.setupComplete) {
          this.startMicStreaming();
          this.callbacks.onStatusChange('connected');
          // Trigger a warm, natural opening greeting immediately!
          const opener =
            params.scene === 'cafe'
              ? `Greet ${params.settings.childName || 'Little Star'} warmly in a relaxed natural voice and invite her to invent a magical cupcake or boba tea together with an easy A-or-B choice!`
              : params.scene === 'kart'
              ? `Greet ${params.settings.childName || 'Little Star'} warmly as her co-pilot on the Rainbow Galaxy Kart track, and invite her to shout "Go! Go! Go!" or pick a star color to start racing!`
              : `Greet ${params.settings.childName || 'Little Star'} warmly like a caring big sister on a cozy voice chat, ask how she feels today in super easy English, and make her smile!`;
          this.ws?.send(JSON.stringify({ realtimeInput: { text: opener } }));
          return;
        }

        const serverContent = msg.serverContent;
        if (serverContent) {
          if (serverContent.interrupted) {
            this.interruptAiPlayback();
          }

          if (serverContent.inputTranscription?.text) {
            this.currentUserText += serverContent.inputTranscription.text;
            this.callbacks.onUserTranscript(this.currentUserText.trim());
          }

          if (serverContent.outputTranscription?.text) {
            this.currentAiText += serverContent.outputTranscription.text;
            this.callbacks.onAiTranscript(this.currentAiText.trim(), false);
          }

          const parts = serverContent.modelTurn?.parts || [];
          for (const part of parts) {
            if (part.inlineData?.data) {
              this.enqueuePcm24kAudio(part.inlineData.data);
            }
          }

          if (serverContent.turnComplete) {
            if (this.currentAiText.trim()) {
              this.callbacks.onAiTranscript(this.currentAiText.trim(), true);
            }
            this.currentAiText = '';
            this.currentUserText = '';
          }
        }

        if (msg.toolCall?.functionCalls) {
          const functionResponses = [];
          for (const fc of msg.toolCall.functionCalls) {
            if (fc.name === 'update_game_scene' && fc.args) {
              const args = fc.args;
              this.callbacks.onGameEvent({
                stars: Math.max(3, Math.min(5, Number(args.stars) || 4)),
                praiseTitle: args.praise_title ? String(args.praise_title) : '🌟 Brave Speaker!',
                englishUsed: args.english_used ? String(args.english_used) : '',
                parentTipZh: args.parent_tip_zh ? String(args.parent_tip_zh) : '',
                cafeItem: args.cafe_item ? (String(args.cafe_item) as CafeItemType) : 'none',
                kartBoost: Boolean(args.kart_boost),
                hints: Array.isArray(args.hints) ? (args.hints as HintOption[]) : undefined,
              });
            }
            functionResponses.push({
              id: fc.id,
              name: fc.name,
              response: { ok: true, note: 'Game UI updated! Keep chatting warmly with the child.' },
            });
          }
          this.ws?.send(
            JSON.stringify({
              toolResponse: { functionResponses },
            })
          );
        }
      } catch (err) {
        console.warn('Live WS parse error:', err);
      }
    };

    this.ws.onerror = () => {
      if (!this.closedManually) {
        this.callbacks.onStatusChange(
          'error',
          '語音連線發生異常，請確認 Gemini API Key 正確且網路暢通喔！'
        );
      }
    };

    this.ws.onclose = (ev) => {
      this.cleanupAudioOnly();
      if (!this.closedManually) {
        const reason = ev.reason ? ` (${ev.reason})` : '';
        this.callbacks.onStatusChange(
          ev.code === 1000 ? 'disconnected' : 'error',
          ev.code === 1000
            ? undefined
            : `語音通話已中斷${reason}，請再按一次開始通話即可重連！`
        );
      } else {
        this.callbacks.onStatusChange('disconnected');
      }
    };
  }

  private startMicStreaming() {
    if (!this.audioCtx || !this.stream) return;
    const inputRate = this.audioCtx.sampleRate || 48000;
    this.sourceNode = this.audioCtx.createMediaStreamSource(this.stream);
    this.processorNode = this.audioCtx.createScriptProcessor(4096, 1, 1);
    this.zeroGainNode = this.audioCtx.createGain();
    this.zeroGainNode.gain.value = 0;

    this.processorNode.onaudioprocess = (event) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const input = event.inputBuffer.getChannelData(0);

      // Compute RMS for UI orb
      let sum = 0;
      for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
      const rms = Math.sqrt(sum / input.length);
      const normVol = Math.min(1, rms * 5.2);

      // Speaker echo guard when iPad is on speakers (no headphones):
      // Pause mic sending while AI is speaking so speaker audio doesn't bounce back and interrupt!
      const blockedByEchoGuard = !this.headphoneMode && this.aiSpeaking;
      if (this.muted || blockedByEchoGuard) {
        this.callbacks.onUserVolume(0);
        return;
      }

      this.callbacks.onUserVolume(normVol);

      const downsampled = downsampleFloat32(input, inputRate, 16000);
      const pcm16 = floatToInt16(downsampled);
      const base64 = int16ToBase64(pcm16);

      this.ws.send(
        JSON.stringify({
          realtimeInput: {
            audio: {
              mimeType: 'audio/pcm;rate=16000',
              data: base64,
            },
          },
        })
      );
    };

    this.sourceNode.connect(this.processorNode);
    this.processorNode.connect(this.zeroGainNode);
    this.zeroGainNode.connect(this.audioCtx.destination);
  }

  private enqueuePcm24kAudio(base64Pcm: string) {
    if (!this.audioCtx) return;
    const rawBytes = base64ToUint8Array(base64Pcm);
    const sampleCount = Math.floor(rawBytes.byteLength / 2);
    if (sampleCount === 0) return;

    const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
    const floatSamples = new Float32Array(sampleCount);
    let sumSq = 0;
    for (let i = 0; i < sampleCount; i++) {
      const s = view.getInt16(i * 2, true) / 32768;
      floatSamples[i] = s;
      sumSq += s * s;
    }

    const rms = Math.sqrt(sumSq / sampleCount);
    this.callbacks.onAiVolume(Math.min(1, rms * 4.2));

    const audioBuffer = this.audioCtx.createBuffer(1, sampleCount, 24000);
    audioBuffer.copyToChannel(floatSamples, 0);

    const source = this.audioCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.audioCtx.destination);

    const now = this.audioCtx.currentTime;
    if (this.nextPlayTime < now + 0.02) {
      this.nextPlayTime = now + 0.03;
    }
    const startTime = this.nextPlayTime;
    this.nextPlayTime += audioBuffer.duration;

    if (!this.aiSpeaking) {
      this.aiSpeaking = true;
      this.callbacks.onAiSpeakingChange(true);
    }
    if (this.aiSpeakingEndTimer) {
      window.clearTimeout(this.aiSpeakingEndTimer);
      this.aiSpeakingEndTimer = null;
    }

    this.activePlaybackSources.add(source);
    source.onended = () => {
      this.activePlaybackSources.delete(source);
      if (this.activePlaybackSources.size === 0) {
        // Brief 260ms acoustic tail before unmuting speaker echo guard
        this.aiSpeakingEndTimer = window.setTimeout(() => {
          if (this.activePlaybackSources.size === 0) {
            this.aiSpeaking = false;
            this.callbacks.onAiSpeakingChange(false);
            this.callbacks.onAiVolume(0);
          }
        }, 260);
      }
    };

    source.start(startTime);
  }

  private cleanupAudioOnly() {
    this.interruptAiPlayback();
    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode.onaudioprocess = null;
      this.processorNode = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.zeroGainNode) {
      this.zeroGainNode.disconnect();
      this.zeroGainNode = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.callbacks.onUserVolume(0);
    this.callbacks.onAiVolume(0);
  }

  disconnect() {
    this.closedManually = true;
    this.cleanupAudioOnly();
    if (this.ws) {
      try {
        this.ws.close(1000, 'User ended call');
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}

function downsampleFloat32(buffer: Float32Array, inputRate: number, outputRate: number): Float32Array {
  if (outputRate >= inputRate) return buffer;
  const ratio = inputRate / outputRate;
  const newLen = Math.round(buffer.length / ratio);
  const out = new Float32Array(newLen);
  let outIdx = 0;
  let inIdx = 0;
  while (outIdx < newLen) {
    const nextIn = Math.round((outIdx + 1) * ratio);
    let sum = 0;
    let count = 0;
    for (let i = inIdx; i < nextIn && i < buffer.length; i++) {
      sum += buffer[i];
      count++;
    }
    out[outIdx] = count > 0 ? sum / count : 0;
    outIdx++;
    inIdx = nextIn;
  }
  return out;
}

function floatToInt16(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUint8Array(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
