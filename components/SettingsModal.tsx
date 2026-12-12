'use client';

import { useEffect, useRef, useState } from 'react';
import { Settings, X } from 'lucide-react';
import type {
  GradeLevel,
  KovaSettings,
  TeachingLanguage,
  ThemeMode,
} from '@/lib/types';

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
  'Education',
  'Science',
  'Finance',
  'Startups',
  'World',
];

const GRADE_OPTIONS: GradeLevel[] = [
  'Grade 1-5 (Elementary)',
  'Grade 6-8 (Middle School)',
  'Grade 9-10',
  'Grade 11-12 (Senior Secondary)',
  'College / University',
];

const LANGUAGE_OPTIONS: TeachingLanguage[] = ['English', 'Hinglish', 'Hindi'];

export function SettingsModal({
  open,
  settings,
  onClose,
  onSave,
}: SettingsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[92vw] max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-[2px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      {open && (
        <SettingsModalContent
          settings={settings}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </dialog>
  );
}

function SettingsModalContent({
  settings,
  onClose,
  onSave,
}: Omit<SettingsModalProps, 'open'>) {
  const [bridgeUrl, setBridgeUrl] = useState(settings.bridgeUrl);
  const [autoOpenTabs, setAutoOpenTabs] = useState(settings.autoOpenTabs);
  const [newsTopics, setNewsTopics] = useState<string[]>(settings.newsTopics);
  const [theme, setTheme] = useState<ThemeMode>(settings.theme);
  const [defaultGradeLevel, setDefaultGradeLevel] = useState<GradeLevel>(
    settings.defaultGradeLevel
  );
  const [defaultLanguage, setDefaultLanguage] = useState<TeachingLanguage>(
    settings.defaultLanguage
  );

  function toggleTopic(topic: string) {
    setNewsTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedUrl =
      bridgeUrl.trim().replace(/\/+$/, '') || 'http://localhost:4000';
    onSave({
      bridgeUrl: cleanedUrl,
      autoOpenTabs,
      newsTopics: newsTopics.length > 0 ? newsTopics : ['Tech', 'AI'],
      theme,
      defaultGradeLevel,
      defaultLanguage,
    });
    onClose();
  }

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Settings className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
            Workspace Settings
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 p-5">
        {/* Theme Appearance */}
        <div>
          <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
            Appearance
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(['light', 'dark'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className={`rounded-xl border px-3 py-2 text-xs font-medium capitalize transition ${
                  theme === mode
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {mode} Mode
              </button>
            ))}
          </div>
        </div>

        {/* Teacher Studio Defaults */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="settings-grade"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Default Grade Level
            </label>
            <select
              id="settings-grade"
              value={defaultGradeLevel}
              onChange={(e) =>
                setDefaultGradeLevel(e.target.value as GradeLevel)
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {GRADE_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="settings-lang"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Teaching Language
            </label>
            <select
              id="settings-lang"
              value={defaultLanguage}
              onChange={(e) =>
                setDefaultLanguage(e.target.value as TeachingLanguage)
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Default News Topics */}
        <div>
          <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
            Default News Briefing Topics
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUGGESTED_TOPICS.map((topic) => {
              const active = newsTopics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => toggleTopic(topic)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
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
            className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            Local Bridge URL
          </label>
          <input
            id="bridge-url-input"
            type="url"
            value={bridgeUrl}
            onChange={(e) => setBridgeUrl(e.target.value)}
            placeholder="http://localhost:4000"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {/* Auto-Open Tabs */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Auto-open news tabs
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Open top verified URLs automatically on news queries
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoOpenTabs}
            aria-label="Toggle auto-open news tabs"
            onClick={() => setAutoOpenTabs((v) => !v)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              autoOpenTabs ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                autoOpenTabs ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            Save Settings
          </button>
        </div>
      </form>
    </>
  );
}
