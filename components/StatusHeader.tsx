'use client';

import { RefreshCw, Sparkles, Terminal, Wifi, WifiOff } from 'lucide-react';
import { GEMINI_MODELS, type GeminiModelId, type LocalBridgeStatus } from '@/lib/types';

type StatusHeaderProps = {
  model: GeminiModelId;
  onModelChange: (model: GeminiModelId) => void;
  bridgeStatus: LocalBridgeStatus;
  onRefreshBridge: () => void;
  mobileView: 'chat' | 'terminal';
  onToggleMobileView: (view: 'chat' | 'terminal') => void;
  logCount: number;
};

export function StatusHeader({
  model,
  onModelChange,
  bridgeStatus,
  onRefreshBridge,
  mobileView,
  onToggleMobileView,
  logCount,
}: StatusHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
      {/* Brand */}
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight text-slate-900">
              Kova
            </h1>
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
              Hybrid AI
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Gemini Grounding + Local Bridge
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        {/* Model selector */}
        <label className="flex items-center gap-1.5 text-xs text-slate-600">
          <span className="hidden sm:inline font-medium">Model:</span>
          <select
            aria-label="Select Gemini Model"
            value={model}
            onChange={(e) => onModelChange(e.target.value as GeminiModelId)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none transition hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          >
            {GEMINI_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} ({m.badge})
              </option>
            ))}
          </select>
        </label>

        {/* Local Bridge Status Badge */}
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              bridgeStatus === 'connected'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : bridgeStatus === 'checking'
                ? 'border-slate-200 bg-slate-100 text-slate-600'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {bridgeStatus === 'connected' ? (
              <>
                <Wifi className="h-3.5 w-3.5" />
                <span>Local Bridge: Connected</span>
              </>
            ) : bridgeStatus === 'checking' ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>Checking Bridge...</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Local Bridge: Offline — Cloud Mode</span>
                <span className="sm:hidden">Cloud Mode</span>
              </>
            )}
          </span>
          <button
            type="button"
            onClick={onRefreshBridge}
            title="Re-check Local Bridge at localhost:4000"
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Mobile View Switcher */}
        <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 lg:hidden">
          <button
            type="button"
            onClick={() => onToggleMobileView('chat')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              mobileView === 'chat'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => onToggleMobileView('terminal')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              mobileView === 'terminal'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600'
            }`}
          >
            <Terminal className="h-3 w-3" />
            <span>Logs ({logCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
