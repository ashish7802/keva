'use client';

import { ExternalLink, Newspaper } from 'lucide-react';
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
    <div className="mt-3 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/90">
      {/* Briefing Header Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800">
          <Newspaper className="h-3.5 w-3.5 text-blue-600" />
          <span>News Briefing Sources</span>
          <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-600">
            {sources.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onOpenAll(sources)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-zinc-800 active:scale-[0.98]"
        >
          <ExternalLink className="h-3 w-3" />
          <span>Open All Sources</span>
        </button>
      </div>

      {/* Source Chips Grid */}
      <div className="grid gap-2 p-2.5 sm:grid-cols-2">
        {sources.map((src, idx) => {
          const host = getHostname(src.url);
          const faviconUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(
            host
          )}&sz=32`;

          return (
            <a
              key={`${src.url}-${idx}`}
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onOpenSingle(src)}
              className="group flex items-center justify-between gap-2.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-left transition hover:border-zinc-300 hover:shadow-2xs"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={faviconUrl}
                  alt=""
                  width={16}
                  height={16}
                  className="h-4 w-4 shrink-0 rounded-xs bg-zinc-100"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-zinc-900 group-hover:text-blue-600">
                    {src.title}
                  </p>
                  <p className="truncate font-mono text-[10px] text-zinc-500">
                    {host}
                  </p>
                </div>
              </div>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-400 transition group-hover:text-zinc-900" />
            </a>
          );
        })}
      </div>
    </div>
  );
}
