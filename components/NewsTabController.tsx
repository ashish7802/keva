'use client';

import { ExternalLink, Globe } from 'lucide-react';
import type { SourceItem } from '@/lib/types';

type NewsTabControllerProps = {
  sources: SourceItem[];
  onOpenAll: (sources: SourceItem[]) => void;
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
  onOpenAll,
  onOpenSingle,
}: NewsTabControllerProps) {
  if (!sources || sources.length === 0) return null;

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Globe className="h-3.5 w-3.5 text-blue-600" />
          <span>Verified Sources ({sources.length})</span>
        </div>
        <button
          type="button"
          onClick={() => onOpenAll(sources)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-slate-800 active:scale-[0.98]"
        >
          <ExternalLink className="h-3 w-3" />
          <span>Open All Sources</span>
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {sources.map((src, idx) => (
          <a
            key={`${src.url}-${idx}`}
            href={src.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpenSingle(src)}
            className="group flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-left transition hover:border-blue-300 hover:shadow-xs"
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-slate-900 group-hover:text-blue-700">
                {src.title}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {getHostname(src.url)}
              </p>
            </div>
            <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-blue-600" />
          </a>
        ))}
      </div>
    </div>
  );
}
