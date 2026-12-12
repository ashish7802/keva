'use client';

import {
  GraduationCap,
  MessageSquare,
  Moon,
  PanelLeft,
  PanelRight,
  Sun,
  Terminal,
} from 'lucide-react';
import {
  GEMINI_MODELS,
  type GeminiModelId,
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
};

export function StatusHeader({
  workspace,
  onWorkspaceChange,
  model,
  onModelChange,
  theme,
  onToggleTheme,
  sidebarOpen,
  onToggleSidebar,
  terminalOpen,
  onToggleTerminal,
  mobileView,
  onToggleMobileView,
  logCount,
}: StatusHeaderProps) {
  return (
    <header className="no-print flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
      {/* Zone 1: Sidebar toggle + Clean Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Hide sidebar (Ctrl+B)' : 'Show sidebar (Ctrl+B)'}
          aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <div className="hidden items-center gap-1.5 text-sm sm:flex min-w-0">
          <span className="font-display font-semibold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0">
            Kova
          </span>
          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
            /
          </span>
          <span className="truncate font-medium text-slate-600 dark:text-slate-300">
            {workspace === 'teacher' ? 'Teacher Studio' : 'Command Chat'}
          </span>
        </div>
      </div>

      {/* Zone 2: Workspace Mode Segmented Switcher */}
      <nav
        aria-label="Workspace switcher"
        className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950/70"
      >
        <button
          type="button"
          onClick={() => {
            onWorkspaceChange('chat');
            onToggleMobileView('chat');
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 whitespace-nowrap shrink-0 ${
            workspace === 'chat'
              ? 'bg-white text-slate-950 shadow-2xs dark:bg-slate-800 dark:text-white'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span className="sm:hidden">Chat</span>
          <span className="hidden sm:inline">Command Chat</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onWorkspaceChange('teacher');
            onToggleMobileView('chat');
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition sm:px-3 whitespace-nowrap shrink-0 ${
            workspace === 'teacher'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <GraduationCap className="h-3.5 w-3.5" />
          <span className="sm:hidden">Teacher</span>
          <span className="hidden sm:inline">Teacher Studio</span>
        </button>
      </nav>

      {/* Zone 3: Model Selector + Theme + Terminal */}
      <div className="flex items-center gap-2 shrink-0">
        <select
          aria-label="Select Gemini Model"
          value={model}
          onChange={(e) => onModelChange(e.target.value as GeminiModelId)}
          className="hidden rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none transition hover:border-slate-300 focus:border-blue-600 md:block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-500"
        >
          {GEMINI_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label} · {m.note}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {/* Desktop Terminal Toggle */}
        <button
          type="button"
          onClick={onToggleTerminal}
          title={
            terminalOpen
              ? 'Hide Live Terminal (Ctrl+J)'
              : 'Show Live Terminal (Ctrl+J)'
          }
          className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition lg:inline-flex whitespace-nowrap shrink-0 ${
            terminalOpen
              ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800 dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
          }`}
        >
          <PanelRight className="h-3.5 w-3.5" />
          <span>Terminal</span>
          <span className="font-mono text-[11px] tabular-nums opacity-75">
            {logCount}
          </span>
        </button>

        {/* Mobile Terminal Toggle */}
        <button
          type="button"
          onClick={() =>
            onToggleMobileView(mobileView === 'terminal' ? 'chat' : 'terminal')
          }
          aria-label={
            mobileView === 'terminal'
              ? 'Return to workspace'
              : 'Open live terminal'
          }
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition lg:hidden whitespace-nowrap shrink-0 ${
            mobileView === 'terminal'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
          }`}
        >
          <Terminal className="h-3.5 w-3.5" />
          <span className="font-mono tabular-nums">{logCount}</span>
        </button>
      </div>
    </header>
  );
}
