'use client';

import { useEffect, useRef, useState } from 'react';
import { Terminal, Trash2 } from 'lucide-react';
import type { LogEntry, LogTag } from '@/lib/types';

type LiveTerminalProps = {
  logs: LogEntry[];
  onClear: () => void;
};

const TAG_STYLES: Record<LogTag, string> = {
  SYSTEM: 'text-cyan-400',
  GEMINI: 'text-violet-400',
  SEARCH: 'text-sky-400',
  BROWSER: 'text-amber-400',
  LOCAL: 'text-emerald-400',
  INFO: 'text-slate-400',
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

export function LiveTerminal({ logs, onClear }: LiveTerminalProps) {
  const [filter, setFilter] = useState<'ALL' | LogTag>('ALL');
  const bottomRef = useRef<HTMLDivElement>(null);

  const visibleLogs =
    filter === 'ALL' ? logs : logs.filter((entry) => entry.tag === filter);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleLogs.length]);

  return (
    <aside className="flex h-full flex-col bg-slate-950 text-slate-200">
      {/* Terminal Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-emerald-400" />
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-200">
            Live Execution Terminal
          </h2>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
        >
          <Trash2 className="h-3 w-3" />
          <span>Clear</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-800/80 bg-slate-900/60 px-3 py-2">
        {FILTER_OPTIONS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => setFilter(tag)}
            className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium transition ${
              filter === tag
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Log Stream */}
      <div className="terminal-scroll flex-1 overflow-y-auto p-3 font-mono text-xs leading-relaxed">
        {visibleLogs.length === 0 ? (
          <p className="text-slate-500">No logs matching filter [{filter}].</p>
        ) : (
          <div className="space-y-1.5">
            {visibleLogs.map((entry) => (
              <div key={entry.id} className="break-words">
                <span className="text-slate-500">[{entry.timestamp}]</span>{' '}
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
    </aside>
  );
}
