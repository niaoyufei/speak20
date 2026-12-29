export type SessionPhase =
  | "WARMUP"
  | "ROLEPLAY"
  | "DIAGNOSE"
  | "SPOT_CHECK"
  | "WRAP_UP";

export type AgeTrack = "preschool" | "primary" | "junior" | "adult";

export type ProficiencyLevel = "beginner" | "intermediate" | "advanced";

export type VoiceOptionId =
  | "en-US-JennyNeural"
  | "en-US-GuyNeural"
  | "en-GB-SoniaNeural";

export interface TrackConfig {
  id: AgeTrack;
  label: string;
  ageRange: string;
  tagline: string;
  totalMinutes: number;
  warmupMinutes: number;
  roleplayMinutes: number;
  diagnoseMinutes: number;
  defaultRate: number;
  accentColor: string;
  badgeClass: string;
  phase3Label: string;
}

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
  track?: AgeTrack;
  number: number;
  titleZh: string;
  titleEn: string;
  descriptionZh: string;
  category: string;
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
  intendedZh?: string;
  nativeWay: string;
  keyPhrase?: string;
  tipZh: string;
}

export interface ScenarioGoalItem {
  titleZh: string;
  completed: boolean;
}

export interface IntentRewriteResult {
  casualEn: string;
  politeEn: string;
  keyPhrase: string;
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
  goals?: ScenarioGoalItem[];
  completionRate?: number;
  praiseEn?: string;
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
  track?: AgeTrack;
  level?: ProficiencyLevel;
  yesterdayChunks?: ChunkItem[];
  mode?: "chat" | "hint" | "rewrite_intent";
  chineseIntent?: string;
  originalUserSaid?: string;
  diagnoseTurn?: number;
}

export interface ChatResponsePayload {
  reply?: string;
  translationZh?: string;
  highlights?: HighlightPhrase[];
  hintWord?: string;
  diagnosticRewrites?: RewriteItem[];
  intentRewrite?: IntentRewriteResult;
  wrapUp?: WrapUpResult;
  isSpotCheck?: boolean;
  error?: string;
}
