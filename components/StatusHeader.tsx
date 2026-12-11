'use client';

import { useState } from 'react';
import {
  Check,
  Copy,
  PanelLeft,
  PanelRight,
  RefreshCw,
  Terminal,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { GEMINI_MODELS, type GeminiModelId, type LocalBridgeStatus } from '@/lib/types';

type StatusHeaderProps = {
  model: GeminiModelId;
  onModelChange: (model: GeminiModelId) => void;
  bridgeStatus: LocalBridgeStatus;
  onRefreshBridge: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  terminalOpen: boolean;
  onToggleTerminal: () => void;
  mobileView: 'chat' | 'terminal';
  onToggleMobileView: (view: 'chat' | 'terminal') => void;
  logCount: number;
};

export function StatusHeader({
  model,
  onModelChange,
  bridgeStatus,
  onRefreshBridge,
  sidebarOpen,
  onToggleSidebar,
  terminalOpen,
  onToggleTerminal,
  mobileView,
  onToggleMobileView,
  logCount,
}: StatusHeaderProps) {
  const [copiedBridgeCmd, setCopiedBridgeCmd] = useState(false);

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
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-white/95 px-3 py-2.5 backdrop-blur-xs sm:px-4">
      {/* Left: Sidebar Toggle + Context */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Hide sidebar (Ctrl+B)' : 'Show sidebar (Ctrl+B)'}
          aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tracking-tight text-zinc-900">
            Command Center
          </span>
          <span className="hidden rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-600 sm:inline">
            Cloud + Local
          </span>
        </div>
      </div>

      {/* Right: Model, Bridge, Terminal Toggle */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Select Gemini Model"
          value={model}
          onChange={(e) => onModelChange(e.target.value as GeminiModelId)}
          className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-800 outline-none transition hover:border-zinc-300 focus:border-zinc-900"
        >
          {GEMINI_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label} ({m.badge})
            </option>
          ))}
        </select>

        {/* Local Bridge Status Badge + One-Click Copy Command when offline */}
        <div className="flex items-center gap-1">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              bridgeStatus === 'connected'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : bridgeStatus === 'checking'
                ? 'border-zinc-200 bg-zinc-100 text-zinc-600'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {bridgeStatus === 'connected' ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <Wifi className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Bridge Connected</span>
                <span className="sm:hidden">Bridge</span>
              </>
            ) : bridgeStatus === 'checking' ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">Checking...</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Cloud Mode</span>
              </>
            )}
          </span>

          {bridgeStatus === 'offline' && (
            <button
              type="button"
              onClick={() => void copyBridgeCommand()}
              title="Copy command: node local-bridge/server.js"
              className="hidden items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 font-mono text-[10px] text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900 md:inline-flex"
            >
              {copiedBridgeCmd ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Start Bridge</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onRefreshBridge}
            title="Re-check Local Bridge"
            aria-label="Re-check Local Bridge"
            className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-900"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Desktop Terminal Collapse Toggle */}
        <button
          type="button"
          onClick={onToggleTerminal}
          title={
            terminalOpen
              ? 'Collapse Live Terminal (Ctrl+J)'
              : 'Expand Live Terminal (Ctrl+J)'
          }
          className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition lg:inline-flex ${
            terminalOpen
              ? 'border-zinc-900 bg-zinc-900 text-white hover:bg-zinc-800'
              : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
          }`}
        >
          <PanelRight className="h-3.5 w-3.5" />
          <span>Terminal</span>
          <span
            className={`rounded px-1 font-mono text-[10px] ${
              terminalOpen ? 'bg-zinc-800 text-zinc-300' : 'bg-zinc-100 text-zinc-600'
            }`}
          >
            {logCount}
          </span>
        </button>

        {/* Mobile View Switcher */}
        <div className="flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 lg:hidden">
          <button
            type="button"
            onClick={() => onToggleMobileView('chat')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              mobileView === 'chat'
                ? 'bg-white text-zinc-900 shadow-2xs'
                : 'text-zinc-600'
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => onToggleMobileView('terminal')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              mobileView === 'terminal'
                ? 'bg-zinc-900 text-white shadow-2xs'
                : 'text-zinc-600'
            }`}
          >
            <Terminal className="h-3 w-3" />
            <span>{logCount}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
