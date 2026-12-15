export type IntentType =
  | 'CHAT'
  | 'NEWS'
  | 'LOCAL_TASK'
  | 'TEACHER'
  | 'WEATHER'
  | 'CREATE'
  | 'TRANSLATE';

export type AssistantPersona = 'general' | 'teacher' | 'coder' | 'research';

export type WorkspaceTab = 'chat' | 'teacher';

export type GeminiModelId = 'qwen2.5-0.5b-local' | 'qwen2.5-1.5b-local';

export const GEMINI_MODELS: {
  id: GeminiModelId;
  label: string;
  note: string;
}[] = [
  {
    id: 'qwen2.5-0.5b-local',
    label: 'Qwen 2.5 0.5B (Ultra-Fast)',
    note: '2-4s Local HF',
  },
  {
    id: 'qwen2.5-1.5b-local',
    label: 'Qwen 2.5 1.5B (Smart)',
    note: 'Deep Local HF',
  },
];

export type SourceItem = {
  title: string;
  url: string;
};

export type LocalCommandAction =
  | 'system_stats'
  | 'open_app'
  | 'open_url'
  | 'web_search'
  | 'app_focus'
  | 'app_type'
  | 'app_hotkey'
  | 'media_control'
  | 'create_note'
  | 'list_notes'
  | 'file_list'
  | 'file_read'
  | 'file_write'
  | 'file_open'
  | 'file_details'
  | 'file_delete'
  | 'file_organize'
  | 'run_shell'
  | 'reminder_add'
  | 'reminder_list'
  | 'reminder_delete'
  | 'memory_save'
  | 'memory_read'
  | 'screen_read'
  | 'screenshot'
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
  | 'TEACHER'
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
  | 'PERMISSION_DENIED'
  | 'MODEL_NOT_FOUND'
  | 'RATE_LIMIT'
  | 'BAD_REQUEST'
  | 'API_ERROR';

export type ChatHistoryTurn = {
  role: 'user' | 'assistant';
  content: string;
};

export type VoiceLanguageMode = 'auto' | 'en-IN' | 'hi-IN';

export type DetectedLanguage = 'en' | 'hi' | 'hinglish';

export type WeatherForecastDay = {
  date: string;
  tempMaxC: number;
  tempMinC: number;
  condition: string;
};

export type WeatherData = {
  location: string;
  country?: string;
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  condition: string;
  forecast: WeatherForecastDay[];
};

export type CreatedArtifactFormat = 'html' | 'word' | 'excel' | 'ppt' | 'code';

export type CreatedArtifactData = {
  format: CreatedArtifactFormat;
  filename: string;
  title: string;
  content: string;
  mimeType: string;
  language?: string;
};

export type CustomSkill = {
  id: string;
  name: string;
  trigger: string;
  instruction: string;
};

export type ChatApiResponse = {
  reply: string;
  sources: SourceItem[];
  intent: IntentType;
  localCommand: LocalCommand | null;
  modelUsed: GeminiModelId;
  durationMs: number;
  logs: LogEntryInput[];
  detectedLanguage?: DetectedLanguage;
  skillUsed?: string;
  weather?: WeatherData;
  createdArtifact?: CreatedArtifactData;
};

export type ChatAttachment = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'image' | 'file';
  dataUrl?: string;
  textContent?: string;
};

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: ChatAttachment[];
  intent?: IntentType;
  persona?: AssistantPersona;
  modelUsed?: GeminiModelId;
  sources?: SourceItem[];
  localCommand?: LocalCommand | null;
  localResult?: LocalBridgeResult | null;
  detectedLanguage?: DetectedLanguage;
  skillUsed?: string;
  weather?: WeatherData;
  createdArtifact?: CreatedArtifactData;
  pinned?: boolean;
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
};

export type ThemeMode = 'light' | 'dark';

export type KovaSettings = {
  newsTopics: string[];
  bridgeUrl: string;
  autoOpenTabs: boolean;
  theme: ThemeMode;
  defaultGradeLevel: GradeLevel;
  defaultLanguage: TeachingLanguage;
  voiceLang: VoiceLanguageMode;
  handsFreeVoice: boolean;
  customSkills: CustomSkill[];
};

export const DEFAULT_SETTINGS: KovaSettings = {
  newsTopics: ['Tech', 'AI', 'India', 'Education'],
  bridgeUrl: 'http://localhost:4000',
  autoOpenTabs: false,
  theme: 'dark',
  defaultGradeLevel: 'Grade 9-10',
  defaultLanguage: 'English',
  voiceLang: 'auto',
  handsFreeVoice: false,
  customSkills: [],
};

/* ---------------- Teacher Studio Types ---------------- */

export type TeacherToolType =
  | 'lesson_plan'
  | 'quiz'
  | 'rubric'
  | 'grade'
  | 'explainer';

export type GradeLevel =
  | 'Grade 1-5 (Elementary)'
  | 'Grade 6-8 (Middle School)'
  | 'Grade 9-10'
  | 'Grade 11-12 (Senior Secondary)'
  | 'College / University';

export type TeachingLanguage = 'English' | 'Hinglish' | 'Hindi';

export type LessonPlanData = {
  title: string;
  subject: string;
  gradeLevel: string;
  durationMinutes: number;
  summary: string;
  objectives: string[];
  materialsNeeded: string[];
  warmUpHook: string;
  timeline: {
    phase: string;
    minutes: number;
    teacherAction: string;
    studentActivity: string;
  }[];
  differentiation: {
    support: string;
    extension: string;
  };
  exitTicket: string[];
};

export type QuizQuestion = {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  bloomLevel: string;
};

export type QuizData = {
  title: string;
  topic: string;
  gradeLevel: string;
  difficulty: string;
  instructions: string;
  questions: QuizQuestion[];
};

export type RubricCriterion = {
  name: string;
  weightPoints: number;
  exemplary: string;
  proficient: string;
  developing: string;
  beginning: string;
};

export type RubricData = {
  title: string;
  gradeLevel: string;
  totalPoints: number;
  overview: string;
  criteria: RubricCriterion[];
};

export type GradeEvaluationData = {
  scoreAwarded: number;
  maxMarks: number;
  percentage: number;
  gradeLabel: string;
  strengths: string[];
  improvements: string[];
  modelAnswer: string;
  teacherComment: string;
};

export type ConceptExplainerData = {
  topic: string;
  gradeLevel: string;
  analogyStyle: string;
  coreIdea: string;
  realWorldAnalogy: string;
  stepByStep: string[];
  keyTerms: { term: string; definition: string }[];
  commonMisconceptions: string[];
  checkQuestions: string[];
};

export type TeacherArtifactPayload =
  | { tool: 'lesson_plan'; data: LessonPlanData }
  | { tool: 'quiz'; data: QuizData }
  | { tool: 'rubric'; data: RubricData }
  | { tool: 'grade'; data: GradeEvaluationData }
  | { tool: 'explainer'; data: ConceptExplainerData };

export type SavedTeacherArtifact = TeacherArtifactPayload & {
  id: string;
  title: string;
  createdAt: string;
  modelUsed?: GeminiModelId;
  durationMs?: number;
};

export type TeacherApiResponse = TeacherArtifactPayload & {
  modelUsed: GeminiModelId;
  durationMs: number;
  logs: LogEntryInput[];
};
