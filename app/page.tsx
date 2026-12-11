'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatPanel } from '@/components/ChatPanel';
import { LiveTerminal } from '@/components/LiveTerminal';
import { SettingsModal } from '@/components/SettingsModal';
import { Sidebar } from '@/components/Sidebar';
import { StatusHeader } from '@/components/StatusHeader';
import { kovaLogger } from '@/lib/logger';
import {
  DEFAULT_SETTINGS,
  type ApiErrorCode,
  type ChatApiResponse,
  type ChatMessage,
  type ChatSession,
  type GeminiModelId,
  type KovaSettings,
  type LocalBridgeResult,
  type LocalBridgeStatus,
  type LocalCommand,
  type LogEntry,
  type SourceItem,
} from '@/lib/types';

const SESSIONS_STORAGE_KEY = 'kova_sessions_v2';
const SETTINGS_STORAGE_KEY = 'kova_settings_v2';

function createEmptySession(): ChatSession {
  const now = new Date().toISOString();
  return {
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'New Chat',
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function deriveSessionTitle(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.length > 36 ? `${clean.slice(0, 36)}...` : clean || 'New Chat';
}

export default function HomePage() {
  const [model, setModel] = useState<GeminiModelId>('gemini-3.5-flash-lite');
  const [settings, setSettings] = useState<KovaSettings>(DEFAULT_SETTINGS);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [bridgeStatus, setBridgeStatus] =
    useState<LocalBridgeStatus>('checking');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (window.innerWidth >= 1024) {
      setSidebarOpen(true);
    }
  }, []);
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileView, setMobileView] = useState<'chat' | 'terminal'>('chat');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [apiKeyError, setApiKeyError] = useState<{
    code: ApiErrorCode;
    message: string;
  } | null>(null);

  const initializedRef = useRef(false);
  const lastBridgeStatusRef = useRef<LocalBridgeStatus | null>(null);
  const hydratedRef = useRef(false);

  // Hydrate sessions & settings from localStorage
  useEffect(() => {
    try {
      const savedSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings) as Partial<KovaSettings>;
        setSettings({
          newsTopics: parsed.newsTopics?.length
            ? parsed.newsTopics
            : DEFAULT_SETTINGS.newsTopics,
          bridgeUrl: parsed.bridgeUrl || DEFAULT_SETTINGS.bridgeUrl,
          autoOpenTabs: Boolean(parsed.autoOpenTabs),
        });
      }

      const savedSessions = localStorage.getItem(SESSIONS_STORAGE_KEY);
      if (savedSessions) {
        const parsed = JSON.parse(savedSessions) as ChatSession[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
          setActiveSessionId(parsed[0].id);
          hydratedRef.current = true;
          return;
        }
      }
    } catch {
      // Ignore malformed localStorage
    }

    const fallback = createEmptySession();
    setSessions([fallback]);
    setActiveSessionId(fallback.id);
    hydratedRef.current = true;
  }, []);

  // Persist sessions
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // Ignore storage quota errors
    }
  }, [sessions]);

  // Persist settings
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Subscribe to live terminal logger
  useEffect(() => {
    const unsubscribe = kovaLogger.subscribe((entry) => {
      setLogs((prev) => [...prev, entry]);
    });

    if (!initializedRef.current) {
      initializedRef.current = true;
      kovaLogger.emit('SYSTEM', 'Kova Command Center initialized');
    }

    return unsubscribe;
  }, []);

  // Poll Local Bridge health — ONLY log on initial mount or actual state transition
  const checkBridgeHealth = useCallback(
    async (manualTrigger = false) => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 1800);
        const res = await fetch(`${settings.bridgeUrl}/health`, {
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (res.ok) {
          const info = (await res.json()) as {
            platform?: string;
            hostname?: string;
          };
          setBridgeStatus('connected');

          if (
            lastBridgeStatusRef.current !== 'connected' ||
            manualTrigger
          ) {
            lastBridgeStatusRef.current = 'connected';
            kovaLogger.emit(
              'LOCAL',
              `Local Bridge connected (${info.platform ?? 'node'} @ ${info.hostname ?? settings.bridgeUrl})`
            );
          }
          return true;
        }
      } catch {
        // Bridge unreachable
      }

      setBridgeStatus('offline');
      if (lastBridgeStatusRef.current !== 'offline' || manualTrigger) {
        lastBridgeStatusRef.current = 'offline';
        kovaLogger.emit(
          'INFO',
          'Local Bridge offline — running in Cloud Mode'
        );
      }
      return false;
    },
    [settings.bridgeUrl]
  );

  useEffect(() => {
    void checkBridgeHealth(false);
    const interval = setInterval(() => {
      void checkBridgeHealth(false);
    }, 15000);
    return () => clearInterval(interval);
  }, [checkBridgeHealth]);

  // Global keyboard shortcuts: Ctrl/Cmd+K (focus input), Ctrl/Cmd+B (sidebar), Ctrl/Cmd+J (terminal)
  useEffect(() => {
    function handleGlobalKeyDown(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        setMobileView('chat');
        window.dispatchEvent(new CustomEvent('kova:focus-input'));
      } else if (key === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if (key === 'j') {
        e.preventDefault();
        setTerminalOpen((v) => !v);
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ?? sessions[0];

  const openSourcesInTabs = useCallback((sources: SourceItem[]) => {
    if (sources.length === 0) return;
    const toOpen = sources.slice(0, 5);
    kovaLogger.emit(
      'BROWSER',
      `Opening ${toOpen.length} source tab(s) via window.open...`
    );

    let blocked = 0;
    for (const src of toOpen) {
      const win = window.open(src.url, '_blank', 'noopener,noreferrer');
      if (!win) blocked += 1;
    }

    if (blocked > 0) {
      kovaLogger.emit(
        'ERROR',
        `Popup blocker prevented ${blocked} tab(s). Click source cards manually.`
      );
    }
  }, []);

  const executeLocalCommand = useCallback(
    async (command: LocalCommand): Promise<LocalBridgeResult> => {
      kovaLogger.emit(
        'LOCAL',
        `Dispatching "${command.action}" to ${settings.bridgeUrl}/execute...`
      );

      try {
        const res = await fetch(`${settings.bridgeUrl}/execute`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(command),
        });
        const data = (await res.json()) as LocalBridgeResult;

        if (data.ok) {
          kovaLogger.emit('LOCAL', `Completed "${command.action}"`);
        } else {
          kovaLogger.emit(
            'ERROR',
            `Local Bridge error (${command.action}): ${data.error || data.summary}`
          );
        }
        return data;
      } catch {
        setBridgeStatus('offline');
        lastBridgeStatusRef.current = 'offline';
        kovaLogger.emit(
          'ERROR',
          `Local Bridge unreachable at ${settings.bridgeUrl} — running in Cloud Mode.`
        );
        return {
          ok: false,
          action: command.action,
          summary: `Local Bridge is offline. Start \`node local-bridge/server.js\` to run local tasks.`,
        };
      }
    },
    [settings.bridgeUrl]
  );

  const handleSendMessage = useCallback(
    async (text: string) => {
      if (!activeSession) return;

      const userMsg: ChatMessage = {
        id: `${Date.now()}-user`,
        role: 'user',
        content: text,
        timestamp: new Date().toTimeString().slice(0, 8),
      };

      const targetSessionId = activeSession.id;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                title: s.messages.length === 0 ? deriveSessionTitle(text) : s.title,
                updatedAt: new Date().toISOString(),
                messages: [...s.messages, userMsg],
              }
            : s
        )
      );

      setIsLoading(true);
      kovaLogger.emit('INFO', `User prompt received (${text.length} chars)`);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            model,
            previousInteractionId: activeSession.previousInteractionId,
          }),
        });

        const data = (await res.json()) as ChatApiResponse & {
          error?: string;
          errorCode?: ApiErrorCode;
        };

        if (!res.ok) {
          const code: ApiErrorCode = data.errorCode || 'API_ERROR';
          const friendly =
            data.error || `Request failed with status ${res.status}.`;
          if (code === 'MISSING_API_KEY' || code === 'INVALID_API_KEY') {
            setApiKeyError({ code, message: friendly });
          }
          kovaLogger.emit('ERROR', friendly);

          const errorMsg: ChatMessage = {
            id: `${Date.now()}-err`,
            role: 'assistant',
            content: friendly,
            errorCode: code,
            timestamp: new Date().toTimeString().slice(0, 8),
          };
          setSessions((prev) =>
            prev.map((s) =>
              s.id === targetSessionId
                ? {
                    ...s,
                    updatedAt: new Date().toISOString(),
                    messages: [...s.messages, errorMsg],
                  }
                : s
            )
          );
          return;
        }

        setApiKeyError(null);
        if (data.logs?.length) {
          kovaLogger.emitBatch(data.logs);
        }

        let localResult: LocalBridgeResult | null = null;
        if (data.intent === 'LOCAL_TASK' && data.localCommand) {
          localResult = await executeLocalCommand(data.localCommand);
        }

        if (
          data.intent === 'NEWS' &&
          data.sources.length > 0 &&
          settings.autoOpenTabs
        ) {
          openSourcesInTabs(data.sources);
        }

        const assistantMsg: ChatMessage = {
          id: `${Date.now()}-assistant`,
          role: 'assistant',
          content: data.reply,
          intent: data.intent,
          sources: data.sources,
          localCommand: data.localCommand,
          localResult,
          timestamp: new Date().toTimeString().slice(0, 8),
          durationMs: data.durationMs,
        };

        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  updatedAt: new Date().toISOString(),
                  previousInteractionId:
                    data.interactionId ?? s.previousInteractionId,
                  messages: [...s.messages, assistantMsg],
                }
              : s
          )
        );

        kovaLogger.emit(
          'DONE',
          `Response rendered in ${(data.durationMs / 1000).toFixed(2)}s`
        );
      } catch (err) {
        const errorText =
          err instanceof Error
            ? err.message
            : 'Network error while contacting Kova API.';
        kovaLogger.emit('ERROR', errorText);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  messages: [
                    ...s.messages,
                    {
                      id: `${Date.now()}-err`,
                      role: 'assistant',
                      content: errorText,
                      errorCode: 'API_ERROR',
                      timestamp: new Date().toTimeString().slice(0, 8),
                    },
                  ],
                }
              : s
          )
        );
      } finally {
        setIsLoading(false);
      }
    },
    [
      activeSession,
      executeLocalCommand,
      model,
      openSourcesInTabs,
      settings.autoOpenTabs,
    ]
  );

  const handleNewChat = useCallback(() => {
    const next = createEmptySession();
    setSessions((prev) => [next, ...prev]);
    setActiveSessionId(next.id);
    setMobileView('chat');
    kovaLogger.emit('SYSTEM', 'Started a new chat session');
  }, []);

  const handleDeleteSession = useCallback(
    (id: string) => {
      setSessions((prev) => {
        const remaining = prev.filter((s) => s.id !== id);
        if (remaining.length === 0) {
          const fresh = createEmptySession();
          setActiveSessionId(fresh.id);
          return [fresh];
        }
        if (activeSessionId === id) {
          setActiveSessionId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeSessionId]
  );

  const handleQuickAction = useCallback(
    (action: 'news' | 'stats' | 'notes' | 'clear_terminal') => {
      setMobileView('chat');
      switch (action) {
        case 'news':
          void handleSendMessage(
            `Give me a concise live news briefing on: ${settings.newsTopics.join(', ')}`
          );
          break;
        case 'stats':
          void handleSendMessage('Check my PC RAM & CPU stats');
          break;
        case 'notes':
          void handleSendMessage('List my saved notes in KovaNotes');
          break;
        case 'clear_terminal':
          setLogs([]);
          kovaLogger.emit('SYSTEM', 'Terminal cleared');
          break;
      }
    },
    [handleSendMessage, settings.newsTopics]
  );

  const handleTerminalCommand = useCallback(
    async (rawCmd: string) => {
      const cmd = rawCmd.toLowerCase().trim();
      kovaLogger.emit('INFO', `$ ${cmd}`);

      if (cmd === 'clear') {
        setLogs([]);
        kovaLogger.emit('SYSTEM', 'Terminal cleared');
        return;
      }

      if (cmd === 'help') {
        kovaLogger.emit(
          'SYSTEM',
          'Available commands: health | stats | clear | help'
        );
        return;
      }

      if (cmd === 'health') {
        await checkBridgeHealth(true);
        return;
      }

      if (cmd === 'stats') {
        const result = await executeLocalCommand({ action: 'system_stats' });
        if (result.ok) {
          kovaLogger.emit('LOCAL', result.summary.replace(/\n/g, ' | '));
        }
        return;
      }

      kovaLogger.emit(
        'ERROR',
        `Unknown terminal command "${cmd}". Type "help" for available commands.`
      );
    },
    [checkBridgeHealth, executeLocalCommand]
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-[#FAFAFA]">
      {/* Left Collapsible Sidebar */}
      <Sidebar
        open={sidebarOpen}
        sessions={sessions}
        activeSessionId={activeSession?.id ?? ''}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setMobileView('chat');
        }}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        onQuickAction={handleQuickAction}
        onOpenSettings={() => setSettingsOpen(true)}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      {/* Right Main Area: Header + Center Chat + Collapsible Terminal */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <StatusHeader
          model={model}
          onModelChange={(nextModel) => {
            setModel(nextModel);
            kovaLogger.emit('SYSTEM', `Switched model to ${nextModel}`);
          }}
          bridgeStatus={bridgeStatus}
          onRefreshBridge={() => void checkBridgeHealth(true)}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          terminalOpen={terminalOpen}
          onToggleTerminal={() => setTerminalOpen((v) => !v)}
          mobileView={mobileView}
          onToggleMobileView={setMobileView}
          logCount={logs.length}
        />

        <main className="flex min-h-0 flex-1 overflow-hidden">
          {/* Center Chat Workspace */}
          <div
            className={`min-h-0 flex-1 lg:block ${
              mobileView === 'chat' ? 'block' : 'hidden'
            }`}
          >
            <ChatPanel
              messages={activeSession?.messages ?? []}
              isLoading={isLoading}
              autoOpenTabs={settings.autoOpenTabs}
              onToggleAutoOpen={(next) => {
                setSettings((prev) => ({ ...prev, autoOpenTabs: next }));
                kovaLogger.emit(
                  'BROWSER',
                  `Auto-open news tabs ${next ? 'enabled' : 'disabled'}`
                );
              }}
              bridgeStatus={bridgeStatus}
              apiKeyError={apiKeyError}
              onDismissApiKeyError={() => setApiKeyError(null)}
              onSendMessage={(txt) => void handleSendMessage(txt)}
              onOpenAllSources={openSourcesInTabs}
              onOpenSingleSource={(src) =>
                kovaLogger.emit('BROWSER', `Opened source: ${src.url}`)
              }
            />
          </div>

          {/* Right Collapsible Live Terminal */}
          {terminalOpen && (
            <div
              className={`min-h-0 border-l border-zinc-200 lg:block lg:w-[340px] xl:w-[380px] ${
                mobileView === 'terminal' ? 'block flex-1' : 'hidden'
              }`}
            >
              <LiveTerminal
                logs={logs}
                bridgeStatus={bridgeStatus}
                onClear={() => {
                  setLogs([]);
                  kovaLogger.emit('SYSTEM', 'Terminal cleared');
                }}
                onRunCommand={(cmd) => void handleTerminalCommand(cmd)}
              />
            </div>
          )}
        </main>
      </div>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={(next) => {
          setSettings(next);
          kovaLogger.emit('SYSTEM', 'Updated Kova settings');
        }}
      />
    </div>
  );
}
