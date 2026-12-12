'use client';

import { useState } from 'react';
import { Check, Copy, ExternalLink, Globe } from 'lucide-react';
import type { SourceItem } from '@/lib/types';

type NewsTabControllerProps = {
  sources: SourceItem[];
  onCopyAll: (sources: SourceItem[]) => void;
  onOpenSingle: (source: SourceItem) => void;
};

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}

export function NewsTabController({
  sources,
  onCopyAll,
  onOpenSingle,
}: NewsTabControllerProps) {
  const [copiedAll, setCopiedAll] = useState(false);

  if (!sources || sources.length === 0) return null;

  async function handleCopyAll() {
    const text = sources.map((s) => `${s.title} — ${s.url}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Clipboard unavailable
    }
    onCopyAll(sources);
  }

  return (
    <div className="mt-4 border-t border-slate-200 pt-3.5 dark:border-slate-800">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            Verified Sources
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{sources.length} links</span>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyAll()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 transition hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
        >
          {copiedAll ? (
            <>
              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              <span>Copied Links</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy All URLs</span>
            </>
          )}
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {sources.map((src, idx) => {
          const host = getHostname(src.url);
          const initial = host.charAt(0).toUpperCase() || 'W';

          return (
            <a
              key={`${src.url}-${idx}`}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onOpenSingle(src)}
              className="group flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left transition hover:border-blue-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-blue-700 dark:hover:bg-slate-800/80"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-200/80 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {initial}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
                    {src.title}
                  </p>
                  <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {host}
                  </p>
                </div>
              </div>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-blue-600 dark:group-hover:text-blue-400" />
            </a>
          );
        })}
      </div>
    </div>
  );
}
