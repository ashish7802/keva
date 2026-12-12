'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Bookmark,
  BookOpen,
  Bot,
  Check,
  Code2,
  Copy,
  Cpu,
  FileText,
  GraduationCap,
  KeyRound,
  Microscope,
  Newspaper,
  RotateCcw,
  Sparkles,
  TerminalSquare,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ApiErrorCode,
  AssistantPersona,
  ChatMessage,
  GeminiModelId,
  LocalBridgeResult,
  LocalBridgeStatus,
  SourceItem,
} from '@/lib/types';
import { CommandInput } from './CommandInput';
import { MarkdownMessage } from './MarkdownMessage';
import { NewsTabController } from './NewsTabController';

type ChatPanelProps = {
  messages: ChatMessage[];
  model: GeminiModelId;
  persona: AssistantPersona;
  onPersonaChange: (persona: AssistantPersona) => void;
  isLoading: boolean;
  forceSearch: boolean;
  onToggleForceSearch: () => void;
  bridgeStatus: LocalBridgeStatus;
  apiKeyError: { code: ApiErrorCode; message: string } | null;
  onDismissApiKeyError: () => void;
  onSendMessage: (text: string, attachedContext?: string) => void;
  onTogglePinMessage: (messageId: string) => void;
  onOpenTeacherStudio: () => void;
  onCopyAllSources: (sources: SourceItem[]) => void;
  onOpenSingleSource: (source: SourceItem) => void;
};

const PERSONAS: {
  id: AssistantPersona;
  label: string;
  icon: typeof Sparkles;
}[] = [
  { id: 'general', label: 'General', icon: Sparkles },
  { id: 'teacher', label: 'Teacher Co-Pilot', icon: GraduationCap },
  { id: 'coder', label: 'Code Architect', icon: Code2 },
  { id: 'research', label: 'Research', icon: Microscope },
];

type StarterCard = {
  title: string;
  description: string;
  prompt: string;
  icon: typeof Newspaper;
};

const STARTERS_BY_PERSONA: Record<AssistantPersona, StarterCard[]> = {
  general: [
    {
      title: 'Live Tech & AI Briefing',
      description: 'Search-grounded headlines with clickable verified links.',
      prompt: 'Aaj ki top tech & AI news batao',
      icon: Newspaper,
    },
    {
      title: 'Explain a Science Concept',
      description: 'Clear breakdown with everyday analogies and quick checks.',
      prompt: "Explain Newton's three laws of motion with simple real-life examples",
      icon: BookOpen,
    },
    {
      title: 'PC System Diagnostics',
      description: 'Inspect local CPU, memory usage & uptime via Bridge.',
      prompt: 'Check my PC RAM & CPU stats',
      icon: Cpu,
    },
    {
      title: 'Save a Quick Note',
      description: 'Create a structured markdown file inside ~/KovaNotes.',
      prompt: 'Create a quick note named sprint-plan.md with my top 3 priorities today',
      icon: FileText,
    },
  ],
  teacher: [
    {
      title: '45-Min Lesson Plan',
      description: 'Structured objectives, warm-up hook, activities & exit ticket.',
      prompt: 'Create a 45-minute Grade 9 Science lesson plan on Photosynthesis with a warm-up hook, group activity, and 3 exit ticket questions.',
      icon: BookOpen,
    },
    {
      title: 'Hinglish Concept Simplifier',
      description: 'Explain complex chapters in friendly Hinglish for students.',
      prompt: 'Grade 8 students ke liye Electricity and Circuits ko simple Hinglish me daily-life examples ke saath samjhao.',
      icon: GraduationCap,
    },
    {
      title: 'Parent Progress Note',
      description: 'Warm, constructive message template ready for parents.',
      prompt: 'Write a supportive parent-teacher message about a bright student who participates well in class but needs consistency with homework.',
      icon: FileText,
    },
    {
      title: 'Quick Classroom Quiz',
      description: '5 multiple-choice questions with an answer key table.',
      prompt: 'Create a 5-question MCQ quiz on Solar System for Grade 7 with an answer key and brief explanations.',
      icon: Sparkles,
    },
  ],
  coder: [
    {
      title: 'TypeScript Utility Hook',
      description: 'Clean, strictly typed React hook with cleanup handling.',
      prompt: 'Write a clean TypeScript useDebouncedValue hook in React with proper cleanup and usage example.',
      icon: Code2,
    },
    {
      title: 'API Error Architecture',
      description: 'Resilient retry & structured error boundary pattern.',
      prompt: 'Design a clean retry-with-exponential-backoff helper in TypeScript for Next.js API routes.',
      icon: TerminalSquare,
    },
    {
      title: 'SQL vs NoSQL Comparison',
      description: 'Concise engineering trade-offs in a Markdown table.',
      prompt: 'Compare PostgreSQL and Firestore for a multi-tenant classroom LMS in a structured comparison table.',
      icon: FileText,
    },
    {
      title: 'PC System Diagnostics',
      description: 'Inspect local machine resources via Local Bridge.',
      prompt: 'Check my PC RAM & CPU stats',
      icon: Cpu,
    },
  ],
  research: [
    {
      title: 'AI in Education 2026',
      description: 'Grounded summary of current classroom AI trends.',
      prompt: 'Give me a structured research briefing on the latest AI tools transforming K-12 education in 2026.',
      icon: Newspaper,
    },
    {
      title: 'Compare Study Methods',
      description: 'Evidence-based breakdown of active recall vs spaced repetition.',
      prompt: 'Compare active recall, spaced repetition, and interleaved practice with classroom implementation tips in a table.',
      icon: Microscope,
    },
    {
      title: 'Renewable Energy Overview',
      description: 'Executive summary with key pros, cons, and metrics.',
      prompt: 'Summarize solar vs wind vs grid-scale battery storage progress with a structured comparison table.',
      icon: BookOpen,
    },
    {
      title: 'Live Global Headlines',
      description: 'Real-time news grounded via Google Search.',
      prompt: 'Give me today’s top global science and technology headlines with sources.',
      icon: Newspaper,
    },
  ],
};

function SystemStatsCard({ result }: { result: LocalBridgeResult }) {
  const data = result.data;
  const ramPercent = typeof data?.ramPercent === 'number' ? data.ramPercent : null;
  const usedRamGb = typeof data?.usedRamGb === 'number' ? data.usedRamGb : null;
  const totalRamGb = typeof data?.totalRamGb === 'number' ? data.totalRamGb : null;
  const cpus = typeof data?.cpus === 'number' ? data.cpus : null;
  const uptimeHours = typeof data?.uptimeHours === 'number' ? data.uptimeHours : null;

  if (!result.ok || ramPercent === null) {
    return (
      <div
        className={`mt-3 rounded-xl border p-3 font-mono text-xs ${
          result.ok
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
        }`}
      >
        <div className="mb-1 flex items-center gap-1.5 font-semibold">
          <TerminalSquare className="h-3.5 w-3.5" />
          <span>
            Local Bridge ({result.action}): {result.ok ? 'Executed' : 'Offline Notice'}
          </span>
        </div>
        <p className="whitespace-pre-wrap text-[11px]">{result.summary}</p>
      </div>
    );
  }

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/50">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
          <Cpu className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Local System Stats</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          {uptimeHours !== null && <span>{uptimeHours}h uptime</span>}
          {uptimeHours !== null && cpus !== null && <span aria-hidden="true">·</span>}
          {cpus !== null && <span>{cpus} CPU cores</span>}
        </div>
      </div>

      <div className="space-y-3 p-3.5">
        {data?.osLabel && (
          <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
            {data.osLabel} · {data.cpuModel}
          </p>
        )}

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Memory Usage
            </span>
            <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
              {usedRamGb} GB / {totalRamGb} GB ({ramPercent}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${
                ramPercent > 85
                  ? 'bg-rose-500'
                  : ramPercent > 65
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, ramPercent))}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChatPanel({
  messages,
  model,
  persona,
  onPersonaChange,
  isLoading,
  forceSearch,
  onToggleForceSearch,
  bridgeStatus,
  apiKeyError,
  onDismissApiKeyError,
  onSendMessage,
  onTogglePinMessage,
  onOpenTeacherStudio,
  onCopyAllSources,
  onOpenSingleSource,
}: ChatPanelProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);

  const now = isClient ? new Date() : null;
  const formattedDate = now
    ? new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      }).format(now)
    : 'Today';
  const greeting = !now
    ? 'Welcome back'
    : now.getHours() < 12
    ? 'Good morning'
    : now.getHours() < 17
    ? 'Good afternoon'
    : 'Good evening';

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  // Stop speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function handleScroll() {
    const el = scrollerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 140);
  }

  async function handleCopyMessage(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  function handleToggleSpeak(id: string, text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingMsgId === id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const plainText = text
      .replace(/```[\s\S]*?```/g, ' code block omitted ')
      .replace(/[#*_`>|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const utterance = new SpeechSynthesisUtterance(plainText);
    utterance.rate = 1.0;
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(id);
    window.speechSynthesis.speak(utterance);
  }

  function findPrecedingUserPrompt(index: number): string | null {
    for (let i = index - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user') {
        return messages[i].content;
      }
    }
    return null;
  }

  const pinnedCount = messages.filter((m) => m.pinned).length;
  const displayedMessages = showPinnedOnly
    ? messages.filter((m) => m.pinned)
    : messages;

  const starterCards = STARTERS_BY_PERSONA[persona];

  return (
    <section className="relative flex h-full flex-col bg-[#F5F6F8] dark:bg-[#0B0F17]">
      {/* Inline API Setup / Error Banner */}
      {apiKeyError && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 sm:px-6 dark:border-amber-900 dark:bg-amber-950/50">
          <div className="mx-auto flex max-w-3xl items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
              <div>
                <p className="font-semibold">Gemini API Notice</p>
                <p className="mt-0.5">{apiKeyError.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissApiKeyError}
              className="rounded-md px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Active Chat Utility Strip (only when chat has messages) */}
      {messages.length > 0 && (
        <div className="no-print border-b border-slate-200/80 bg-white/80 px-4 py-2 backdrop-blur-xs sm:px-6 dark:border-slate-800/80 dark:bg-slate-900/80">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto">
              {PERSONAS.map((item) => {
                const active = persona === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onPersonaChange(item.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {pinnedCount > 0 && (
              <button
                type="button"
                onClick={() => setShowPinnedOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  showPinnedOnly
                    ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span className="font-mono tabular-nums">
                  Pinned ({pinnedCount})
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Chat History / Empty Welcome Canvas */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="relative flex-1 overflow-y-auto px-4 py-6 sm:px-6"
      >
        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-3xl flex-col py-4 sm:py-8">
            {/* Editorial Header Block */}
            <div className="mb-7">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{formattedDate || 'Today'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{model}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    bridgeStatus === 'connected'
                      ? 'font-medium text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {bridgeStatus === 'connected' ? 'Bridge Online' : 'Cloud Mode'}
                </span>
              </div>

              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl dark:text-white text-balance">
                {greeting}. What are we building or teaching today?
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Switch assistant focus below, type{' '}
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  /
                </kbd>{' '}
                for quick commands, or launch Teacher Studio for structured quizzes, rubrics, and lesson plans.
              </p>

              {/* Mode Segmented Selector */}
              <div
                role="tablist"
                aria-label="Assistant mode"
                className="mt-5 inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
              >
                {PERSONAS.map((item) => {
                  const Icon = item.icon;
                  const active = persona === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onPersonaChange(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Starter Prompts Grid */}
            <div className="grid gap-3 sm:grid-cols-2">
              {starterCards.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => onSendMessage(card.prompt)}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition duration-150 hover:border-blue-400 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-600"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600 dark:text-slate-600 dark:group-hover:text-blue-400" />
                    </div>
                    <div className="mt-3.5">
                      <p className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                        {card.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {card.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Teacher Studio Direct Spotlight Strip */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400">
                  <GraduationCap className="h-4.5 w-4.5" />
                </div>
                <div>
                  <p className="font-display text-sm font-semibold text-slate-950 dark:text-white">
                    Need classroom-ready worksheets, quizzes, or rubrics?
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Open Teacher Studio for interactive playable quizzes, click-to-score rubrics, paced lesson plans, and student answer grading.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenTeacherStudio}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <span>Open Teacher Studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {displayedMessages.map((msg, idx) => {
              const prevPrompt =
                msg.role === 'assistant' ? findPrecedingUserPrompt(idx) : null;
              const isSpeaking = speakingMsgId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`group flex gap-3 ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div className="flex max-w-[90%] flex-col sm:max-w-[85%]">
                    <div
                      className={`rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-slate-900 text-white dark:bg-blue-600'
                          : msg.errorCode
                          ? 'border border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-100'
                          : 'border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {/* Clean unboxed metadata header for assistant messages */}
                      {msg.role === 'assistant' && (
                        <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {msg.errorCode ? (
                            <span className="inline-flex items-center gap-1 font-mono font-semibold text-rose-700 dark:text-rose-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              {msg.errorCode}
                            </span>
                          ) : (
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {msg.intent === 'NEWS'
                                ? 'Search Grounded'
                                : msg.intent === 'LOCAL_TASK'
                                ? 'Local Action'
                                : msg.intent === 'TEACHER'
                                ? 'Teacher Co-Pilot'
                                : 'Kova'}
                            </span>
                          )}
                          {msg.modelUsed && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{msg.modelUsed}</span>
                            </>
                          )}
                          {typeof msg.durationMs === 'number' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {(msg.durationMs / 1000).toFixed(2)}s
                              </span>
                            </>
                          )}
                          {msg.pinned && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-amber-600 dark:text-amber-400">
                                Pinned
                              </span>
                            </>
                          )}
                        </div>
                      )}

                      {msg.role === 'user' ? (
                        <div className="whitespace-pre-wrap">{msg.content}</div>
                      ) : (
                        <MarkdownMessage content={msg.content} />
                      )}

                      {msg.localResult && (
                        <SystemStatsCard result={msg.localResult} />
                      )}

                      {msg.sources && msg.sources.length > 0 && (
                        <NewsTabController
                          sources={msg.sources}
                          onCopyAll={onCopyAllSources}
                          onOpenSingle={onOpenSingleSource}
                        />
                      )}
                    </div>

                    {/* Assistant Message Action Bar */}
                    {msg.role === 'assistant' && (
                      <div className="no-print mt-1.5 flex flex-wrap items-center gap-1 px-1 text-slate-500 dark:text-slate-400">
                        <span className="mr-1.5 font-mono text-[11px] tabular-nums text-slate-400">
                          {msg.timestamp}
                        </span>

                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span className="text-emerald-700 dark:text-emerald-400">
                                Copied
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleSpeak(msg.id, msg.content)}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white ${
                            isSpeaking ? 'text-blue-600 dark:text-blue-400' : ''
                          }`}
                        >
                          {isSpeaking ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" />
                              <span>Read</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onTogglePinMessage(msg.id)}
                          aria-pressed={Boolean(msg.pinned)}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white ${
                            msg.pinned ? 'text-amber-600 dark:text-amber-400' : ''
                          }`}
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                          <span>{msg.pinned ? 'Pinned' : 'Pin'}</span>
                        </button>

                        {prevPrompt && !isLoading && (
                          <button
                            type="button"
                            onClick={() => onSendMessage(prevPrompt)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Retry</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {msg.role === 'user' && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-3">
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-400 [animation-delay:-0.2s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.1s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600" />
                  </span>
                  <span>
                    {forceSearch
                      ? 'Searching the web & synthesizing reply...'
                      : `Generating response with ${model}...`}
                  </span>
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Scroll-to-Bottom Button */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={() => endRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className="no-print absolute right-6 bottom-32 z-10 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-md transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          <span>Latest</span>
        </button>
      )}

      <CommandInput
        isLoading={isLoading}
        forceSearch={forceSearch}
        onToggleForceSearch={onToggleForceSearch}
        onSendMessage={onSendMessage}
      />
    </section>
  );
}
