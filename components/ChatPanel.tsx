'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  Bot,
  Check,
  Clock,
  Code2,
  Copy,
  Cpu,
  FileText,
  KeyRound,
  Newspaper,
  RotateCcw,
  Sparkles,
  TerminalSquare,
  User,
} from 'lucide-react';
import type {
  ApiErrorCode,
  ChatMessage,
  LocalBridgeResult,
  LocalBridgeStatus,
  SourceItem,
} from '@/lib/types';
import { CommandInput } from './CommandInput';
import { MarkdownMessage } from './MarkdownMessage';
import { NewsTabController } from './NewsTabController';

type ChatPanelProps = {
  messages: ChatMessage[];
  isLoading: boolean;
  autoOpenTabs: boolean;
  onToggleAutoOpen: (next: boolean) => void;
  bridgeStatus: LocalBridgeStatus;
  apiKeyError: { code: ApiErrorCode; message: string } | null;
  onDismissApiKeyError: () => void;
  onSendMessage: (text: string) => void;
  onOpenAllSources: (sources: SourceItem[]) => void;
  onOpenSingleSource: (source: SourceItem) => void;
};

const BENTO_CARDS = [
  {
    title: 'Live Tech & AI Briefing',
    prompt: 'Aaj ki top tech & AI news batao',
    description: 'Search-grounded headlines with clickable source cards.',
    icon: Newspaper,
    accent: 'text-blue-600 bg-blue-50 border-blue-100',
  },
  {
    title: 'PC System Diagnostics',
    prompt: 'Check my PC RAM & CPU stats',
    description: 'Inspect local CPU, memory bars & uptime via Bridge.',
    icon: Cpu,
    accent: 'text-emerald-600 bg-emerald-50 border-emerald-100',
  },
  {
    title: 'Save a Quick Note',
    prompt: 'Create a quick note named sprint-plan.md with my top 3 priorities today',
    description: 'Write markdown notes directly into ~/KovaNotes.',
    icon: FileText,
    accent: 'text-amber-600 bg-amber-50 border-amber-100',
  },
  {
    title: 'Code & Architecture',
    prompt: 'Write a clean TypeScript debounce hook with cleanup and usage example',
    description: 'Syntax-highlighted code blocks with one-click copy.',
    icon: Code2,
    accent: 'text-violet-600 bg-violet-50 border-violet-100',
  },
];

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
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}
      >
        <div className="mb-1 flex items-center gap-1.5 font-semibold">
          <TerminalSquare className="h-3.5 w-3.5" />
          <span>
            Local Bridge ({result.action}): {result.ok ? 'Executed' : 'Notice'}
          </span>
        </div>
        <p className="whitespace-pre-wrap text-[11px]">{result.summary}</p>
      </div>
    );
  }

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/80">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
          <Cpu className="h-3.5 w-3.5 text-emerald-600" />
          <span>Local System Stats</span>
        </div>
        <div className="flex items-center gap-2">
          {uptimeHours !== null && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700">
              <Clock className="h-3 w-3" />
              {uptimeHours}h uptime
            </span>
          )}
          {cpus !== null && (
            <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-700">
              {cpus} CPU cores
            </span>
          )}
        </div>
      </div>

      <div className="space-y-3 p-3.5">
        {data?.osLabel && (
          <p className="font-mono text-[11px] text-zinc-600">
            {data.osLabel} · {data.cpuModel}
          </p>
        )}

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700">Memory Usage</span>
            <span className="font-mono text-[11px] text-zinc-600">
              {usedRamGb} GB / {totalRamGb} GB ({ramPercent}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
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
  isLoading,
  autoOpenTabs,
  onToggleAutoOpen,
  bridgeStatus,
  apiKeyError,
  onDismissApiKeyError,
  onSendMessage,
  onOpenAllSources,
  onOpenSingleSource,
}: ChatPanelProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [formattedDate, setFormattedDate] = useState('');
  const [greeting, setGreeting] = useState('Welcome back');
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date();
    setFormattedDate(
      new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      }).format(now)
    );
    const hour = now.getHours();
    if (hour < 12) setGreeting('Good morning');
    else if (hour < 17) setGreeting('Good afternoon');
    else setGreeting('Good evening');
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  function handleScroll() {
    const el = scrollerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 120);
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

  function findPrecedingUserPrompt(index: number): string | null {
    for (let i = index - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user') {
        return messages[i].content;
      }
    }
    return null;
  }

  return (
    <section className="relative flex h-full flex-col bg-[#FAFAFA]">
      {/* Inline API Key Setup Banner */}
      {apiKeyError && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 sm:px-6">
          <div className="mx-auto flex max-w-3xl items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-900">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">Gemini API Key Setup Required</p>
                <p className="mt-0.5 text-amber-800">{apiKeyError.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissApiKeyError}
              className="rounded-md px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Chat History */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="relative flex-1 overflow-y-auto px-4 py-6 sm:px-6"
      >
        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-3xl flex-col justify-center rounded-3xl bg-[radial-gradient(ellipse_at_top,_rgba(24,24,27,0.035),_transparent_65%)] py-6">
            <div className="mb-6">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-zinc-900" />
                <span>{formattedDate || 'Today'}</span>
                <span className="text-zinc-300">·</span>
                <span
                  className={
                    bridgeStatus === 'connected'
                      ? 'text-emerald-600'
                      : 'text-amber-700'
                  }
                >
                  {bridgeStatus === 'connected' ? 'Bridge Online' : 'Cloud Mode'}
                </span>
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-[28px]">
                {greeting}. What would you like to run?
              </h2>
              <p className="mt-1.5 text-sm text-zinc-500">
                Ask anything, search live news with Grounding, or press{' '}
                <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-zinc-700">
                  /
                </kbd>{' '}
                for quick commands.
              </p>
            </div>

            {/* Bento Dashboard Starter Grid */}
            <div className="grid gap-3 sm:grid-cols-2">
              {BENTO_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.title}
                    type="button"
                    onClick={() => onSendMessage(card.prompt)}
                    className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 text-left shadow-2xs transition duration-150 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border ${card.accent}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="font-mono text-[10px] text-zinc-400 opacity-0 transition group-hover:opacity-100">
                        Run -&gt;
                      </span>
                    </div>
                    <div className="mt-3">
                      <p className="text-sm font-semibold text-zinc-900">
                        {card.title}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {card.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.map((msg, idx) => {
              const prevPrompt =
                msg.role === 'assistant' ? findPrecedingUserPrompt(idx) : null;

              return (
                <div
                  key={msg.id}
                  className={`group flex gap-3 ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white shadow-2xs">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div className="flex max-w-[88%] flex-col">
                    <div
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-zinc-900 text-white shadow-2xs'
                          : msg.errorCode
                          ? 'border border-rose-200 bg-rose-50/70 text-rose-900'
                          : 'border border-zinc-200 bg-white text-zinc-800 shadow-2xs'
                      }`}
                    >
                      {msg.role === 'assistant' && (msg.intent || msg.errorCode) && (
                        <div className="mb-1.5 flex items-center gap-2 text-[11px]">
                          {msg.errorCode ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-1.5 py-0.5 font-mono font-medium text-rose-700">
                              <AlertTriangle className="h-3 w-3" />
                              {msg.errorCode}
                            </span>
                          ) : (
                            <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono font-medium text-zinc-600">
                              {msg.intent}
                            </span>
                          )}
                          {typeof msg.durationMs === 'number' && (
                            <span className="font-mono text-[10px] text-zinc-400">
                              {(msg.durationMs / 1000).toFixed(2)}s
                            </span>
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
                          onOpenAll={onOpenAllSources}
                          onOpenSingle={onOpenSingleSource}
                        />
                      )}
                    </div>

                    {/* Subtle Hover Actions on Assistant Messages */}
                    {msg.role === 'assistant' && (
                      <div className="mt-1 flex items-center gap-1 px-1 opacity-0 transition group-hover:opacity-100">
                        <span className="mr-1 font-mono text-[10px] text-zinc-400">
                          {msg.timestamp}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-900"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              <span className="text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        {prevPrompt && !isLoading && (
                          <button
                            type="button"
                            onClick={() => onSendMessage(prevPrompt)}
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-900"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Retry</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {msg.role === 'user' && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 shadow-2xs">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-3">
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-2.5 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600 shadow-2xs">
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.2s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-600 [animation-delay:-0.1s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-900" />
                  </span>
                  <span>Thinking &amp; grounding with Gemini...</span>
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Floating Scroll-to-Bottom Pill */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={() => endRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className="absolute right-6 bottom-32 z-10 inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-md transition hover:bg-zinc-50 hover:text-zinc-950"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          <span>Latest</span>
        </button>
      )}

      <CommandInput
        isLoading={isLoading}
        autoOpenTabs={autoOpenTabs}
        onToggleAutoOpen={onToggleAutoOpen}
        onSendMessage={onSendMessage}
      />
    </section>
  );
}
