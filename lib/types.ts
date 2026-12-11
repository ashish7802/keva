export type IntentType = 'CHAT' | 'NEWS' | 'LOCAL_TASK';

export type GeminiModelId =
  | 'gemini-3.5-flash-lite'
  | 'gemini-3.1-flash-lite'
  | 'gemini-4-hydrogen'
  | 'gemini-4-argon'
  | 'gemini-4-neon';

export const GEMINI_MODELS: { id: GeminiModelId; label: string; badge: string }[] = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', badge: 'Fast / Free-Tier' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite', badge: 'Lite' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', badge: 'Balanced' },
  { id: 'gemini-4-argon', label: 'Gemini 4 Argon', badge: 'Fast' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon', badge: 'Frontier' },
];

export type SourceItem = {
  title: string;
  url: string;
};

export type LocalCommandAction =
  | 'system_stats'
  | 'open_app'
  | 'create_note'
  | 'list_notes'
  | 'clipboard_read'
  | 'clipboard_write';

export type LocalCommand = {
  action: LocalCommandAction;
  args?: Record<string, string>;
};

export type LogTag =
  | 'SYSTEM'
  | 'GEMINI'
  | 'SEARCH'
  | 'BROWSER'
  | 'LOCAL'
  | 'INFO'
  | 'DONE'
  | 'ERROR';

export type LogEntryInput = {
  tag: LogTag;
  message: string;
};

export type LogEntry = {
  id: string;
  timestamp: string;
  tag: LogTag;
  message: string;
};

export type LocalBridgeStatus = 'checking' | 'connected' | 'offline';

export type SystemStatsData = {
  platform?: string;
  osLabel?: string;
  cpuModel?: string;
  cpus?: number;
  totalRamGb?: number;
  freeRamGb?: number;
  usedRamGb?: number;
  ramPercent?: number;
  uptimeHours?: number;
};

export type LocalBridgeResult = {
  ok: boolean;
  action: string;
  summary: string;
  data?: SystemStatsData & Record<string, unknown>;
  error?: string;
};

export type ApiErrorCode =
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'RATE_LIMIT'
  | 'BAD_REQUEST'
  | 'API_ERROR';

export type ChatApiResponse = {
  reply: string;
  sources: SourceItem[];
  intent: IntentType;
  localCommand: LocalCommand | null;
  interactionId?: string;
  durationMs: number;
  logs: LogEntryInput[];
};

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  intent?: IntentType;
  sources?: SourceItem[];
  localCommand?: LocalCommand | null;
  localResult?: LocalBridgeResult | null;
  timestamp: string;
  durationMs?: number;
  errorCode?: ApiErrorCode;
};

export type ChatSession = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  previousInteractionId?: string;
};

export type KovaSettings = {
  newsTopics: string[];
  bridgeUrl: string;
  autoOpenTabs: boolean;
};

export const DEFAULT_SETTINGS: KovaSettings = {
  newsTopics: ['Tech', 'AI', 'India', 'Finance'],
  bridgeUrl: 'http://localhost:4000',
  autoOpenTabs: false,
};
