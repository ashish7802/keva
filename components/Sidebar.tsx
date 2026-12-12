'use client';

import { useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Download,
  Eraser,
  FileText,
  GraduationCap,
  MessageSquare,
  Newspaper,
  PanelLeftClose,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { ChatSession, LocalBridgeStatus } from '@/lib/types';

type SidebarProps = {
  open: boolean;
  sessions: ChatSession[];
  activeSessionId: string;
  bridgeStatus: LocalBridgeStatus;
  onRefreshBridge: () => void;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onExportSession: (session: ChatSession) => void;
  onOpenTeacherStudio: () => void;
  onQuickAction: (action: 'news' | 'stats' | 'notes' | 'clear_terminal') => void;
  onOpenSettings: () => void;
  onCloseMobile: () => void;
};

export function Sidebar({
  open,
  sessions,
  activeSessionId,
  bridgeStatus,
  onRefreshBridge,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onExportSession,
  onOpenTeacherStudio,
  onQuickAction,
  onOpenSettings,
  onCloseMobile,
}: SidebarProps) {
  const [search, setSearch] = useState('');
  const [copiedBridgeCmd, setCopiedBridgeCmd] = useState(false);

  if (!open) return null;

  const q = search.trim().toLowerCase();
  const filteredSessions = q
    ? sessions.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.messages.some((m) => m.content.toLowerCase().includes(q))
      )
    : sessions;

  async function copyBridgeCommand() {
    try {
      await navigator.clipboard.writeText('node local-bridge/server.js');
      setCopiedBridgeCmd(true);
      setTimeout(() => setCopiedBridgeCmd(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <>
      {/* Mobile Backdrop */}
      <div
        onClick={onCloseMobile}
        className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[1px] lg:hidden"
        aria-hidden="true"
      />

      <aside className="no-print fixed inset-y-0 left-0 z-40 flex h-full w-64 shrink-0 flex-col border-r border-slate-200 bg-white shadow-xl lg:static lg:z-auto lg:shadow-none dark:border-slate-800 dark:bg-slate-900">
        {/* Brand + New Chat */}
        <div className="border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 font-display text-sm font-bold text-white">
                K
              </div>
              <span className="font-display text-base font-bold tracking-tight text-slate-950 dark:text-white">
                Kova
              </span>
            </div>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:hidden dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-between rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            <span className="inline-flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              <span>New Chat</span>
            </span>
            <kbd className="hidden font-mono text-[10px] text-blue-100 sm:inline">
              Ctrl+K
            </kbd>
          </button>
        </div>

        {/* Search + Chat History */}
        <div className="flex-1 overflow-y-auto px-3 py-3.5">
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-950/70">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats..."
              aria-label="Search chat history"
              className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 outline-none dark:text-slate-100"
            />
          </div>

          <div className="mb-1.5 flex items-center justify-between px-2">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Conversations
            </p>
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {sessions.length}
            </span>
          </div>

          <div className="space-y-0.5">
            {filteredSessions.length === 0 ? (
              <p className="px-2 py-2 text-xs text-slate-400">
                No matching chats.
              </p>
            ) : (
              filteredSessions.map((session) => {
                const isActive = session.id === activeSessionId;
                return (
                  <div
                    key={session.id}
                    className={`group flex items-center justify-between rounded-lg px-2 py-1.5 text-xs transition ${
                      isActive
                        ? 'bg-slate-100 font-semibold text-slate-950 dark:bg-slate-800 dark:text-white'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSession(session.id);
                        onCloseMobile();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <MessageSquare
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{session.title}</span>
                    </button>

                    <div className="ml-1 flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                      {session.messages.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onExportSession(session);
                          }}
                          aria-label={`Export chat ${session.title}`}
                          title="Export as Markdown"
                          className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                        >
                          <Download className="h-3 w-3" />
                        </button>
                      )}
                      {sessions.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSession(session.id);
                          }}
                          aria-label={`Delete chat ${session.title}`}
                          title="Delete chat"
                          className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600 dark:hover:bg-slate-700"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Quick Workflows */}
          <p className="mt-6 mb-1.5 px-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Quick Workflows
          </p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onOpenTeacherStudio();
                onCloseMobile();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-blue-700 transition hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50"
            >
              <GraduationCap className="h-3.5 w-3.5" />
              <span>Teacher Studio</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onQuickAction('news');
                onCloseMobile();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Newspaper className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span>Daily News Briefing</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onQuickAction('stats');
                onCloseMobile();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Cpu className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>PC System Stats</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onQuickAction('notes');
                onCloseMobile();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <FileText className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>My Quick Notes</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickAction('clear_terminal')}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Eraser className="h-3.5 w-3.5 text-slate-500" />
              <span>Clear Terminal</span>
            </button>
          </div>
        </div>

        {/* Bottom Local Bridge Connection + Settings */}
        <div className="space-y-2 border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 px-1 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              {bridgeStatus === 'connected' ? (
                <>
                  <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate font-medium text-emerald-700 dark:text-emerald-400">
                    Local Bridge Online
                  </span>
                </>
              ) : bridgeStatus === 'checking' ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-slate-400" />
                  <span className="truncate text-slate-500">Checking bridge...</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate text-slate-500 dark:text-slate-400">
                    Cloud Mode
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {bridgeStatus === 'offline' && (
                <button
                  type="button"
                  onClick={() => void copyBridgeCommand()}
                  title="Copy command: node local-bridge/server.js"
                  aria-label="Copy Local Bridge start command"
                  className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  {copiedBridgeCmd ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onRefreshBridge}
                title="Re-check Local Bridge"
                aria-label="Re-check Local Bridge"
                className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <span className="inline-flex items-center gap-2">
              <Settings className="h-3.5 w-3.5 text-slate-500" />
              <span>Settings</span>
            </span>
            <span className="font-mono text-[11px] text-slate-400">Prefs</span>
          </button>
        </div>
      </aside>
    </>
  );
}
