export type IntentType = 'CHAT' | 'NEWS' | 'LOCAL_TASK';

export type GeminiModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-4-argon'
  | 'gemini-4-neon'
  | 'gemini-3.5-flash-lite';

export const GEMINI_MODELS: { id: GeminiModelId; label: string; badge: string }[] = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', badge: 'Balanced' },
  { id: 'gemini-4-argon', label: 'Gemini 4 Argon', badge: 'Fast' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon', badge: 'Frontier' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', badge: 'Lite' },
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

export type LocalBridgeResult = {
  ok: boolean;
  action: string;
  summary: string;
  data?: Record<string, unknown>;
  error?: string;
};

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
};
