'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  Search,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { LocalBridgeStatus, LogEntry, LogTag } from '@/lib/types';

type LiveTerminalProps = {
  logs: LogEntry[];
  bridgeStatus: LocalBridgeStatus;
  onClear: () => void;
  onRunCommand: (cmd: string) => void;
};

const TAG_STYLES: Record<LogTag, string> = {
  SYSTEM: 'text-cyan-400',
  GEMINI: 'text-violet-400',
  SEARCH: 'text-sky-400',
  BROWSER: 'text-amber-400',
  LOCAL: 'text-emerald-400',
  INFO: 'text-zinc-400',
  DONE: 'text-green-400',
  ERROR: 'text-rose-400',
};

const FILTER_OPTIONS: Array<'ALL' | LogTag> = [
  'ALL',
  'GEMINI',
  'SEARCH',
  'BROWSER',
  'LOCAL',
  'ERROR',
];

export function LiveTerminal({
  logs,
  bridgeStatus,
  onClear,
  onRunCommand,
}: LiveTerminalProps) {
  const [filter, setFilter] = useState<'ALL' | LogTag>('ALL');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [cmdInput, setCmdInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleLogs = logs.filter((entry) => {
    const matchesTag = filter === 'ALL' || entry.tag === filter;
    const matchesQuery =
      !normalizedQuery ||
      entry.message.toLowerCase().includes(normalizedQuery) ||
      entry.tag.toLowerCase().includes(normalizedQuery);
    return matchesTag && matchesQuery;
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleLogs.length]);

  async function handleCopyLogs() {
    const text = visibleLogs
      .map((l) => `[${l.timestamp}] [${l.tag}] ${l.message}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleCommandSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = cmdInput.trim();
    if (!trimmed) return;
    setCmdInput('');
    onRunCommand(trimmed);
  }

  return (
    <aside className="flex h-full flex-col bg-[#0B0D11] text-zinc-200">
      {/* Terminal Header */}
      <div className="flex items-center justify-between border-b border-zinc-800/90 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              bridgeStatus === 'connected'
                ? 'bg-emerald-400 animate-pulse'
                : 'bg-sky-400 animate-pulse'
            }`}
          />
          <Terminal className="h-3.5 w-3.5 text-zinc-400" />
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-200">
            Live Terminal
          </h2>
          <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
            {visibleLogs.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopyLogs()}
            title="Copy visible logs"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 font-mono text-[10px] text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClear}
            title="Clear logs"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 font-mono text-[10px] text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
          >
            <Trash2 className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Search + Tag Filters */}
      <div className="space-y-2 border-b border-zinc-800/80 bg-zinc-900/40 px-3 py-2">
        <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1">
          <Search className="h-3 w-3 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter logs..."
            aria-label="Filter terminal logs"
            className="w-full bg-transparent font-mono text-[11px] text-zinc-200 placeholder-zinc-600 outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1">
          {FILTER_OPTIONS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setFilter(tag)}
              className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium transition ${
                filter === tag
                  ? 'bg-zinc-700 text-white'
                  : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Log Stream */}
      <div className="terminal-scroll flex-1 overflow-y-auto p-3 font-mono text-[11px] leading-relaxed">
        {visibleLogs.length === 0 ? (
          <p className="text-zinc-600">
            No logs matching current filter. Try typing <span className="text-zinc-400">help</span> below.
          </p>
        ) : (
          <div className="space-y-1.5">
            {visibleLogs.map((entry) => (
              <div key={entry.id} className="break-words">
                <span className="text-zinc-600">[{entry.timestamp}]</span>{' '}
                <span className={`font-semibold ${TAG_STYLES[entry.tag]}`}>
                  [{entry.tag}]
                </span>{' '}
                <span className="text-zinc-200">{entry.message}</span>
              </div>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Bottom Quick Command Prompt */}
      <form
        onSubmit={handleCommandSubmit}
        className="flex items-center gap-1.5 border-t border-zinc-800/90 bg-zinc-950 px-3 py-2"
      >
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <input
          type="text"
          value={cmdInput}
          onChange={(e) => setCmdInput(e.target.value)}
          placeholder="health | stats | clear | help"
          aria-label="Terminal debug command"
          className="w-full bg-transparent font-mono text-[11px] text-zinc-200 placeholder-zinc-600 outline-none"
        />
      </form>
    </aside>
  );
}
