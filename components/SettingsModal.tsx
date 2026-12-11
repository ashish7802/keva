'use client';

import { useEffect, useRef, useState } from 'react';
import { Settings, X } from 'lucide-react';
import type { KovaSettings } from '@/lib/types';

type SettingsModalProps = {
  open: boolean;
  settings: KovaSettings;
  onClose: () => void;
  onSave: (next: KovaSettings) => void;
};

const SUGGESTED_TOPICS = [
  'Tech',
  'AI',
  'India',
  'Finance',
  'Startups',
  'Science',
  'Gaming',
  'World',
];

export function SettingsModal({
  open,
  settings,
  onClose,
  onSave,
}: SettingsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [bridgeUrl, setBridgeUrl] = useState(settings.bridgeUrl);
  const [autoOpenTabs, setAutoOpenTabs] = useState(settings.autoOpenTabs);
  const [newsTopics, setNewsTopics] = useState<string[]>(settings.newsTopics);

  useEffect(() => {
    setBridgeUrl(settings.bridgeUrl);
    setAutoOpenTabs(settings.autoOpenTabs);
    setNewsTopics(settings.newsTopics);
  }, [settings, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function toggleTopic(topic: string) {
    setNewsTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedUrl = bridgeUrl.trim().replace(/\/+$/, '') || 'http://localhost:4000';
    onSave({
      bridgeUrl: cleanedUrl,
      autoOpenTabs,
      newsTopics: newsTopics.length > 0 ? newsTopics : ['Tech', 'AI'],
    });
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[92vw] max-w-md rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/40 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
        <div className="flex items-center gap-2">
          <Settings className="h-4 w-4 text-zinc-700" />
          <h2 className="text-sm font-semibold text-zinc-900">
            Kova Settings
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 p-5">
        {/* Default News Topics */}
        <div>
          <label className="block text-xs font-semibold text-zinc-800">
            Default News Briefing Topics
          </label>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Used for the Daily News Briefing quick action and /news command.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {SUGGESTED_TOPICS.map((topic) => {
              const active = newsTopics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => toggleTopic(topic)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-white'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-100'
                  }`}
                >
                  {topic}
                </button>
              );
            })}
          </div>
        </div>

        {/* Local Bridge URL */}
        <div>
          <label
            htmlFor="bridge-url-input"
            className="block text-xs font-semibold text-zinc-800"
          >
            Local Bridge URL
          </label>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Address where <code className="font-mono">local-bridge/server.js</code> listens.
          </p>
          <input
            id="bridge-url-input"
            type="url"
            value={bridgeUrl}
            onChange={(e) => setBridgeUrl(e.target.value)}
            placeholder="http://localhost:4000"
            className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-900 outline-none transition focus:border-zinc-900 focus:bg-white"
          />
        </div>

        {/* Auto-Open Tabs */}
        <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
          <div>
            <p className="text-xs font-semibold text-zinc-800">
              Auto-open news tabs
            </p>
            <p className="text-[11px] text-zinc-500">
              Automatically open top verified URLs on news queries
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoOpenTabs}
            onClick={() => setAutoOpenTabs((v) => !v)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              autoOpenTabs ? 'bg-zinc-900' : 'bg-zinc-300'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                autoOpenTabs ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800"
          >
            Save Settings
          </button>
        </div>
      </form>
    </dialog>
  );
}
