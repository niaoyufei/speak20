export type SessionPhase =
  | "WARMUP"
  | "ROLEPLAY"
  | "DIAGNOSE"
  | "SPOT_CHECK"
  | "WRAP_UP";

export type ProficiencyLevel = "beginner" | "intermediate" | "advanced";

export type VoiceOptionId =
  | "en-US-JennyNeural"
  | "en-US-GuyNeural"
  | "en-GB-SoniaNeural";

export interface VocabItem {
  term: string;
  meaningZh: string;
  example: string;
  level: ProficiencyLevel;
}

export interface HighlightPhrase {
  phrase: string;
  meaningZh: string;
  example?: string;
}

export interface Scenario {
  id: string;
  number: number;
  titleZh: string;
  titleEn: string;
  descriptionZh: string;
  category: "生活" | "出行" | "职场" | "社交";
  openingLineEn: string;
  openingLineZh: string;
  mockHints: string[];
  mockUserSamples: string[];
  mockCoachReplies: Array<{
    en: string;
    zh: string;
    highlights?: HighlightPhrase[];
  }>;
  vocab: VocabItem[];
}

export interface RewriteItem {
  userSaid: string;
  nativeWay: string;
  keyPhrase?: string;
  tipZh: string;
}

export interface ChunkItem {
  phrase: string;
  meaningZh: string;
  example: string;
}

export interface TomorrowStarter {
  topicTitleZh: string;
  openingQuestionEn: string;
}

export interface WrapUpResult {
  rewrites: RewriteItem[];
  chunks: ChunkItem[];
  tomorrowStarters: TomorrowStarter[];
}

export interface LibraryChunk extends ChunkItem {
  id: string;
  createdAt: string;
  masteredCount: number;
}

export interface AuthState {
  verified: boolean;
  code: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  translationZh?: string;
  highlights?: HighlightPhrase[];
  phase: SessionPhase;
  timestamp: number;
  isSpotCheck?: boolean;
  diagnosticRewrites?: RewriteItem[];
}

export interface ChatRequestPayload {
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  phase: SessionPhase;
  scenarioId?: string;
  level?: ProficiencyLevel;
  yesterdayChunks?: ChunkItem[];
  mode?: "chat" | "hint";
  diagnoseTurn?: number;
}

export interface ChatResponsePayload {
  reply?: string;
  translationZh?: string;
  highlights?: HighlightPhrase[];
  hintWord?: string;
  diagnosticRewrites?: RewriteItem[];
  wrapUp?: WrapUpResult;
  isSpotCheck?: boolean;
  error?: string;
}
