export type CharacterId = 'kuro' | 'stella';

export type GameMode = 'home' | 'chatgpt' | 'live' | 'warmup' | 'cafe' | 'kart' | 'garage';

export type LiveSceneMode = 'collab' | 'cafe' | 'kart';

export type LiveVoiceName = 'Sulafat' | 'Vindemiatrix' | 'Despina' | 'Aoede' | 'Achernar';

export type DifficultyLevel = 1 | 2 | 3;

export type VoiceSpeed = 'very_slow' | 'slow' | 'normal';

export type CharacterEmotion = 'cheering' | 'excited' | 'amazed' | 'loving' | 'giggling';

export type CafeItemType =
  | 'none'
  | 'strawberry'
  | 'cupcake'
  | 'boba'
  | 'macaron'
  | 'icecream'
  | 'rainbow_sprinkles'
  | 'star_cookie'
  | 'chocolate';

export interface HintOption {
  english: string;
  zh: string;
  emoji: string;
}

export interface ChatTurnResult {
  heard_text: string;
  english_used: string;
  reply_english: string;
  reply_zh: string;
  praise_title: string;
  praise_zh_for_parent: string;
  stars_earned: number;
  emotion: CharacterEmotion;
  next_hints: HintOption[];
  cafe_item: CafeItemType;
  kart_boost: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  zh?: string;
  praiseTitle?: string;
  starsEarned?: number;
  timestamp: number;
}

export interface PraiseRecord {
  id: string;
  timestamp: number;
  mode: GameMode;
  character: CharacterId;
  childSaid: string;
  englishUsed: string;
  praiseTitle: string;
  parentTipZh: string;
  stars: number;
}

export interface AppSettings {
  childName: string;
  level: DifficultyLevel;
  showZhHints: boolean;
  voiceSpeed: VoiceSpeed;
  voiceName: LiveVoiceName;
  headphoneMode: boolean;
  useGeminiVoice: boolean;
  demoMode: boolean;
  customApiKey: string;
}

export interface VocabCard {
  id: string;
  word: string;
  phrase: string;
  zh: string;
  emoji: string;
  colorClass: string;
}

export interface VocabPack {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  gradient: string;
  cards: VocabCard[];
}

export interface KartGate {
  id: string;
  title: string;
  emoji: string;
  promptEnglish: string;
  promptZh: string;
  hints: HintOption[];
  successPraise: string;
  successZh: string;
}

export interface KartTrack {
  id: string;
  name: string;
  englishName: string;
  emoji: string;
  badgeColor: string;
  difficultyLabel: string;
  gates: KartGate[];
}

export interface GarageItem {
  id: string;
  name: string;
  englishName: string;
  emoji: string;
  cost: number;
  category: 'kart' | 'hat' | 'buddy';
  description: string;
}

export interface SessionStage {
  id: string;
  minutes: number;
  title: string;
  subtitle: string;
  emoji: string;
  recommendedMode: GameMode | 'break';
  breakDrawingPrompt?: string;
}
