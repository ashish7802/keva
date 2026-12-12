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
  requestCount: number;
  avgLatencyMs: number | null;
  onClear: () => void;
  onRunCommand: (cmd: string) => void;
};

const TAG_STYLES: Record<LogTag, string> = {
  SYSTEM: 'text-cyan-400',
  GEMINI: 'text-indigo-400',
  SEARCH: 'text-sky-400',
  BROWSER: 'text-amber-400',
  LOCAL: 'text-emerald-400',
  TEACHER: 'text-teal-300',
  INFO: 'text-slate-400',
  DONE: 'text-emerald-400',
  ERROR: 'text-rose-400',
};

const FILTER_OPTIONS: Array<'ALL' | LogTag> = [
  'ALL',
  'GEMINI',
  'TEACHER',
  'SEARCH',
  'LOCAL',
  'ERROR',
];

export function LiveTerminal({
  logs,
  bridgeStatus,
  requestCount,
  avgLatencyMs,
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
    <aside className="no-print flex h-full flex-col bg-[#090C12] text-slate-200">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/90 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 text-blue-400" />
          <h2 className="font-mono text-xs font-semibold text-slate-100">
            Execution Log
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-slate-500">
            · {visibleLogs.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopyLogs()}
            title="Copy visible logs"
            className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-400 transition hover:border-slate-700 hover:text-slate-100"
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
            className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-400 transition hover:border-slate-700 hover:text-slate-100"
          >
            <Trash2 className="h-3 w-3" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Real Session Metrics Summary */}
      <div className="flex items-center justify-between border-b border-slate-800/70 bg-slate-950/60 px-3.5 py-1.5 font-mono text-[11px] tabular-nums text-slate-400">
        <span>
          Bridge:{' '}
          <strong
            className={
              bridgeStatus === 'connected' ? 'text-emerald-400' : 'text-slate-300'
            }
          >
            {bridgeStatus === 'connected' ? 'Online' : 'Cloud'}
          </strong>
        </span>
        <span>
          Runs: <strong className="text-slate-200">{requestCount}</strong>
          {avgLatencyMs !== null && (
            <>
              {' '}
              · Avg:{' '}
              <strong className="text-sky-400">
                {(avgLatencyMs / 1000).toFixed(2)}s
              </strong>
            </>
          )}
        </span>
      </div>

      {/* Search + Tag Filters */}
      <div className="space-y-2 border-b border-slate-800/80 bg-slate-900/40 px-3 py-2">
        <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1">
          <Search className="h-3 w-3 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter logs..."
            aria-label="Filter terminal logs"
            className="w-full bg-transparent font-mono text-[11px] text-slate-200 placeholder-slate-600 outline-none"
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
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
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
          <p className="text-slate-500">
            No matching entries. Run <span className="text-slate-300">api-test</span> or{' '}
            <span className="text-slate-300">help</span> below.
          </p>
        ) : (
          <div className="space-y-1.5">
            {visibleLogs.map((entry) => (
              <div key={entry.id} className="break-words">
                <span className="tabular-nums text-slate-500">
                  [{entry.timestamp}]
                </span>{' '}
                <span className={`font-semibold ${TAG_STYLES[entry.tag]}`}>
                  [{entry.tag}]
                </span>{' '}
                <span className="text-slate-200">{entry.message}</span>
              </div>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Interactive Command Prompt */}
      <form
        onSubmit={handleCommandSubmit}
        className="flex items-center gap-1.5 border-t border-slate-800/90 bg-slate-950 px-3 py-2"
      >
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-blue-400" />
        <input
          type="text"
          value={cmdInput}
          onChange={(e) => setCmdInput(e.target.value)}
          placeholder="api-test | health | stats | clear | help"
          aria-label="Terminal debug command"
          className="w-full bg-transparent font-mono text-[11px] text-slate-200 placeholder-slate-600 outline-none"
        />
      </form>
    </aside>
  );
}
