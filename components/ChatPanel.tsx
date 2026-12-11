'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Cpu,
  Newspaper,
  Send,
  Sparkles,
  TerminalSquare,
  User,
} from 'lucide-react';
import type { ChatMessage, LocalBridgeStatus, SourceItem } from '@/lib/types';
import { NewsTabController } from './NewsTabController';

type ChatPanelProps = {
  messages: ChatMessage[];
  isLoading: boolean;
  autoOpenTabs: boolean;
  onToggleAutoOpen: (next: boolean) => void;
  bridgeStatus: LocalBridgeStatus;
  onSendMessage: (text: string) => void;
  onOpenAllSources: (sources: SourceItem[]) => void;
  onOpenSingleSource: (source: SourceItem) => void;
};

const QUICK_PROMPTS = [
  {
    label: 'Aaj ki top tech news batao',
    icon: Newspaper,
    description: 'Live Gemini Search Grounding + source tabs',
  },
  {
    label: 'Check my PC RAM & CPU stats',
    icon: Cpu,
    description: 'Runs safely via Local Bridge (localhost:4000)',
  },
  {
    label: 'Explain Next.js App Router vs Pages Router in 3 bullets',
    icon: Sparkles,
    description: 'Standard Gemini assistant chat',
  },
];

export function ChatPanel({
  messages,
  isLoading,
  autoOpenTabs,
  onToggleAutoOpen,
  bridgeStatus,
  onSendMessage,
  onOpenAllSources,
  onOpenSingleSource,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    onSendMessage(trimmed);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  return (
    <section className="flex h-full flex-col bg-slate-50">
      {/* Scrollable Chat History */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-10 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
              <Bot className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900">
              Hey, I&apos;m Kova
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-slate-600">
              Ask anything, fetch live grounded news with auto-opening tabs, or
              run whitelisted local tasks when your Local Bridge is online.
            </p>

            {bridgeStatus === 'offline' && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
                Local Bridge offline — running in Cloud Mode. Start{' '}
                <code className="font-mono font-semibold">
                  node local-bridge/server.js
                </code>{' '}
                to enable PC tasks.
              </div>
            )}

            <div className="mt-7 grid w-full gap-2.5 sm:grid-cols-3">
              {QUICK_PROMPTS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => onSendMessage(item.label)}
                    className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-blue-300 hover:shadow-xs"
                  >
                    <Icon className="mb-2 h-4 w-4 text-blue-600" />
                    <span className="text-xs font-semibold text-slate-900">
                      {item.label}
                    </span>
                    <span className="mt-1 text-[11px] text-slate-500">
                      {item.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-800 shadow-2xs'
                  }`}
                >
                  {msg.role === 'assistant' && msg.intent && (
                    <div className="mb-1.5 flex items-center gap-2 text-[11px]">
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono font-medium text-slate-600">
                        {msg.intent}
                      </span>
                      {typeof msg.durationMs === 'number' && (
                        <span className="text-slate-400">
                          {(msg.durationMs / 1000).toFixed(2)}s
                        </span>
                      )}
                    </div>
                  )}

                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.localResult && (
                    <div
                      className={`mt-3 rounded-xl border p-3 font-mono text-xs ${
                        msg.localResult.ok
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-amber-200 bg-amber-50 text-amber-900'
                      }`}
                    >
                      <div className="mb-1 flex items-center gap-1.5 font-semibold">
                        <TerminalSquare className="h-3.5 w-3.5" />
                        <span>
                          Local Bridge ({msg.localResult.action}):{' '}
                          {msg.localResult.ok ? 'Executed' : 'Notice'}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-[11px]">
                        {msg.localResult.summary}
                      </p>
                    </div>
                  )}

                  {msg.sources && msg.sources.length > 0 && (
                    <NewsTabController
                      sources={msg.sources}
                      onOpenAll={onOpenAllSources}
                      onOpenSingle={onOpenSingleSource}
                    />
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-3">
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-2xs">
                  Kova is thinking...
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Composer Bar */}
      <div className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-600">
            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={autoOpenTabs}
                onChange={(e) => onToggleAutoOpen(e.target.checked)}
                {...({ switch: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
              />
              <span>Auto-open news tabs</span>
            </label>
            <span className="text-[11px] text-slate-400">
              Enter to send · Shift+Enter for new line
            </span>
          </div>

          <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/15">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask Kova anything, request live news, or run a local PC task..."
              className="max-h-36 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-slate-900 placeholder-slate-400 outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
