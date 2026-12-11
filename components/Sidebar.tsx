'use client';

import { useState } from 'react';
import {
  Cpu,
  Eraser,
  FileText,
  MessageSquare,
  Newspaper,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ChatSession } from '@/lib/types';

type SidebarProps = {
  open: boolean;
  sessions: ChatSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onQuickAction: (action: 'news' | 'stats' | 'notes' | 'clear_terminal') => void;
  onOpenSettings: () => void;
  onCloseMobile: () => void;
};

export function Sidebar({
  open,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onQuickAction,
  onOpenSettings,
  onCloseMobile,
}: SidebarProps) {
  const [search, setSearch] = useState('');

  if (!open) return null;

  const q = search.trim().toLowerCase();
  const filteredSessions = q
    ? sessions.filter((s) => s.title.toLowerCase().includes(q))
    : sessions;

  return (
    <>
      {/* Mobile Backdrop */}
      <div
        onClick={onCloseMobile}
        className="fixed inset-0 z-30 bg-zinc-950/30 backdrop-blur-[1px] lg:hidden"
        aria-hidden="true"
      />

      <aside className="fixed inset-y-0 left-0 z-40 flex h-full w-64 shrink-0 flex-col border-r border-zinc-200 bg-white shadow-xl lg:static lg:z-auto lg:shadow-none">
        {/* Brand + New Chat */}
        <div className="border-b border-zinc-200 p-3.5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-white shadow-xs">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <div>
                <span className="text-sm font-semibold tracking-tight text-zinc-900">
                  Kova
                </span>
                <span className="ml-1.5 rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-600">
                  v2
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCloseMobile}
              title="Collapse sidebar"
              className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 lg:hidden"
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
            className="flex w-full items-center justify-between rounded-xl bg-zinc-900 px-3 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-zinc-800 active:scale-[0.99]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              <span>New Chat</span>
            </span>
            <kbd className="hidden rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[9px] text-zinc-400 sm:inline">
              Ctrl+K
            </kbd>
          </button>
        </div>

        {/* Chat History */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3">
          {sessions.length > 3 && (
            <div className="mb-2.5 flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5">
              <Search className="h-3 w-3 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats..."
                aria-label="Search chat history"
                className="w-full bg-transparent text-xs text-zinc-800 placeholder-zinc-400 outline-none"
              />
            </div>
          )}

          <p className="mb-1.5 px-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Chat History
          </p>
          <div className="space-y-0.5">
            {filteredSessions.length === 0 ? (
              <p className="px-2 py-2 text-xs text-zinc-400">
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
                        ? 'bg-zinc-100 font-medium text-zinc-950'
                        : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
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
                          isActive ? 'text-zinc-900' : 'text-zinc-400'
                        }`}
                      />
                      <span className="truncate">{session.title}</span>
                    </button>
                    {sessions.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(session.id);
                        }}
                        title="Delete chat"
                        className="ml-1 rounded p-1 text-zinc-400 opacity-0 transition hover:bg-zinc-200 hover:text-rose-600 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Quick Actions */}
          <p className="mt-5 mb-1.5 px-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Quick Actions
          </p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onQuickAction('news');
                onCloseMobile();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
            >
              <Newspaper className="h-3.5 w-3.5 text-blue-600" />
              <span>Daily News Briefing</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onQuickAction('stats');
                onCloseMobile();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
            >
              <Cpu className="h-3.5 w-3.5 text-emerald-600" />
              <span>PC System Stats</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onQuickAction('notes');
                onCloseMobile();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
            >
              <FileText className="h-3.5 w-3.5 text-amber-600" />
              <span>My Quick Notes</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickAction('clear_terminal')}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
            >
              <Eraser className="h-3.5 w-3.5 text-zinc-500" />
              <span>Clear Terminal</span>
            </button>
          </div>
        </div>

        {/* Bottom Settings */}
        <div className="border-t border-zinc-200 p-2.5">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 hover:text-zinc-900"
          >
            <span className="inline-flex items-center gap-2">
              <Settings className="h-3.5 w-3.5 text-zinc-500" />
              <span>Settings</span>
            </span>
            <span className="font-mono text-[10px] text-zinc-400">Prefs</span>
          </button>
        </div>
      </aside>
    </>
  );
}
