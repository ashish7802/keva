'use client';

import { Moon, PanelLeft, PhoneCall, Sun } from 'lucide-react';
import {
  GEMINI_MODELS,
  type GeminiModelId,
  type LocalBridgeStatus,
  type ThemeMode,
  type WorkspaceTab,
} from '@/lib/types';

type StatusHeaderProps = {
  workspace: WorkspaceTab;
  onWorkspaceChange: (tab: WorkspaceTab) => void;
  model: GeminiModelId;
  onModelChange: (model: GeminiModelId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  terminalOpen: boolean;
  onToggleTerminal: () => void;
  mobileView: 'chat' | 'terminal';
  onToggleMobileView: (view: 'chat' | 'terminal') => void;
  logCount: number;
  bridgeStatus?: LocalBridgeStatus;
  onStartVoiceCall?: () => void;
};

export function StatusHeader({
  model,
  onModelChange,
  theme,
  onToggleTheme,
  sidebarOpen,
  onToggleSidebar,
  bridgeStatus = 'offline',
  onStartVoiceCall,
}: StatusHeaderProps) {
  return (
    <header className="no-print flex items-center justify-between gap-4 border-b border-slate-200/70 bg-white/90 px-3 py-2.5 backdrop-blur-md sm:px-5 dark:border-slate-800/80 dark:bg-slate-950/90">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Hide sidebar (Ctrl+B)' : 'Show sidebar (Ctrl+B)'}
          aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <select
          aria-label="Select Gemini Model"
          value={model}
          onChange={(e) => onModelChange(e.target.value as GeminiModelId)}
          className="rounded-lg bg-transparent px-2 py-1 text-sm font-semibold tracking-tight text-slate-900 outline-none transition hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800"
        >
          {GEMINI_MODELS.map((m) => (
            <option
              key={m.id}
              value={m.id}
              className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white"
            >
              KOVA · {m.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {onStartVoiceCall && (
          <button
            type="button"
            onClick={onStartVoiceCall}
            title="Start Live Voice Call with Kova"
            className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-700 transition hover:bg-cyan-500/20 dark:text-cyan-300"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            <span>Voice Call</span>
          </button>
        )}

        <span
          className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-600 sm:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          title="Local PC Bridge status"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              bridgeStatus === 'connected'
                ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                : 'bg-cyan-400'
            }`}
          />
          {bridgeStatus === 'connected' ? 'SYSTEM ONLINE' : 'CLOUD CORE'}
        </span>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  );
}
