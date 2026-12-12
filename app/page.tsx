'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatPanel } from '@/components/ChatPanel';
import { LiveTerminal } from '@/components/LiveTerminal';
import { SettingsModal } from '@/components/SettingsModal';
import { Sidebar } from '@/components/Sidebar';
import { StatusHeader } from '@/components/StatusHeader';
import { TeacherStudio } from '@/components/TeacherStudio';
import {
  SAMPLE_TEACHER_ARTIFACTS,
  formatSessionToMarkdown,
} from '@/lib/kova-logic';
import { kovaLogger } from '@/lib/logger';
import {
  DEFAULT_SETTINGS,
  type ApiErrorCode,
  type AssistantPersona,
  type ChatApiResponse,
  type ChatHistoryTurn,
  type ChatMessage,
  type ChatSession,
  type GeminiModelId,
  type KovaSettings,
  type LocalBridgeResult,
  type LocalBridgeStatus,
  type LocalCommand,
  type LogEntry,
  type SavedTeacherArtifact,
  type WorkspaceTab,
} from '@/lib/types';

const SESSIONS_STORAGE_KEY = 'kova_sessions_v3';
const SETTINGS_STORAGE_KEY = 'kova_settings_v3';
const TEACHER_LIBRARY_KEY = 'kova_teacher_library_v1';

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
  return clean.length > 38 ? `${clean.slice(0, 38)}...` : clean || 'New Chat';
}

export default function HomePage() {
  const [workspace, setWorkspace] = useState<WorkspaceTab>('chat');
  const [persona, setPersona] = useState<AssistantPersona>('general');
  const [model, setModel] = useState<GeminiModelId>('gemini-4-hydrogen');
  const [forceSearch, setForceSearch] = useState(false);
  const [settings, setSettings] = useState<KovaSettings>(DEFAULT_SETTINGS);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [teacherArtifacts, setTeacherArtifacts] = useState<
    SavedTeacherArtifact[]
  >(SAMPLE_TEACHER_ARTIFACTS);
  const [activeArtifactId, setActiveArtifactId] = useState<string>(
    SAMPLE_TEACHER_ARTIFACTS[0].id
  );
  const [bridgeStatus, setBridgeStatus] =
    useState<LocalBridgeStatus>('checking');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileView, setMobileView] = useState<'chat' | 'terminal'>('chat');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [latencies, setLatencies] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [apiKeyError, setApiKeyError] = useState<{
    code: ApiErrorCode;
    message: string;
  } | null>(null);

  const initializedRef = useRef(false);
  const lastBridgeStatusRef = useRef<LocalBridgeStatus | null>(null);
  const hydratedRef = useRef(false);

  // Sync sidebar drawer state with desktop breakpoint
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const frame = window.requestAnimationFrame(() => {
      setSidebarOpen(mq.matches);
    });
    const handleChange = (e: MediaQueryListEvent) => {
      setSidebarOpen(e.matches);
    };
    mq.addEventListener('change', handleChange);
    return () => {
      window.cancelAnimationFrame(frame);
      mq.removeEventListener('change', handleChange);
    };
  }, []);

  // Hydrate persisted state from localStorage
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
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
            theme: parsed.theme === 'dark' ? 'dark' : 'light',
            defaultGradeLevel:
              parsed.defaultGradeLevel || DEFAULT_SETTINGS.defaultGradeLevel,
            defaultLanguage:
              parsed.defaultLanguage || DEFAULT_SETTINGS.defaultLanguage,
          });
        }

        const savedLibrary = localStorage.getItem(TEACHER_LIBRARY_KEY);
        if (savedLibrary) {
          const parsedLib = JSON.parse(savedLibrary) as SavedTeacherArtifact[];
          if (Array.isArray(parsedLib) && parsedLib.length > 0) {
            setTeacherArtifacts(parsedLib);
            setActiveArtifactId(parsedLib[0].id);
          }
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
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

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

  // Persist Teacher Studio library
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(
        TEACHER_LIBRARY_KEY,
        JSON.stringify(teacherArtifacts)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [teacherArtifacts]);

  // Subscribe to live terminal logger
  useEffect(() => {
    const unsubscribe = kovaLogger.subscribe((entry) => {
      setLogs((prev) => [...prev, entry]);
    });

    if (!initializedRef.current) {
      initializedRef.current = true;
      kovaLogger.emit(
        'SYSTEM',
        'Kova Command & Educator Workspace initialized'
      );
    }

    return unsubscribe;
  }, []);

  // Poll Local Bridge health
  const checkBridgeHealth = useCallback(
    async (manualTrigger = false) => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 1600);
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

  // Check Local Bridge once on mount (re-check on manual refresh or local command)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkBridgeHealth(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [checkBridgeHealth]);

  // Global keyboard shortcuts: Ctrl/Cmd+K (focus input), Ctrl/Cmd+B (sidebar), Ctrl/Cmd+J (terminal)
  useEffect(() => {
    function handleGlobalKeyDown(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'k') {
        e.preventDefault();
        setWorkspace('chat');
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
          'INFO',
          `Local Bridge unreachable at ${settings.bridgeUrl} — start local-bridge/server.js for PC actions.`
        );
        return {
          ok: false,
          action: command.action,
          summary:
            'Local Bridge is offline. Start `node local-bridge/server.js` on your PC to run local tasks.',
        };
      }
    },
    [settings.bridgeUrl]
  );

  const handleSendMessage = useCallback(
    async (text: string, attachedContext?: string) => {
      if (!activeSession) return;

      const composedPrompt = attachedContext
        ? `${text}\n\n---\nAttached Context:\n${attachedContext}`
        : text;

      const userMsg: ChatMessage = {
        id: `${Date.now()}-user`,
        role: 'user',
        content: composedPrompt,
        timestamp: new Date().toTimeString().slice(0, 8),
      };

      const history: ChatHistoryTurn[] = activeSession.messages
        .filter((m) => !m.errorCode)
        .slice(-10)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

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
      kovaLogger.emit(
        'INFO',
        `Prompt dispatched (${composedPrompt.length} chars · ${persona} mode)`
      );

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: composedPrompt,
            model,
            persona,
            history,
            forceSearch,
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
          if (
            code === 'MISSING_API_KEY' ||
            code === 'INVALID_API_KEY' ||
            code === 'PERMISSION_DENIED'
          ) {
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

        const assistantMsg: ChatMessage = {
          id: `${Date.now()}-assistant`,
          role: 'assistant',
          content: data.reply,
          intent: data.intent,
          persona,
          modelUsed: data.modelUsed,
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
                  messages: [...s.messages, assistantMsg],
                }
              : s
          )
        );

        setLatencies((prev) => [...prev, data.durationMs]);
        kovaLogger.emit(
          'DONE',
          `Response rendered in ${(data.durationMs / 1000).toFixed(2)}s (${data.modelUsed})`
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
    [activeSession, executeLocalCommand, forceSearch, model, persona]
  );

  const handleNewChat = useCallback(() => {
    const next = createEmptySession();
    setSessions((prev) => [next, ...prev]);
    setActiveSessionId(next.id);
    setWorkspace('chat');
    setMobileView('chat');
    kovaLogger.emit('SYSTEM', 'Started a new conversation');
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

  const handleExportSession = useCallback((session: ChatSession) => {
    const md = formatSessionToMarkdown(session);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = session.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'kova-chat'}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    kovaLogger.emit('SYSTEM', `Exported chat "${session.title}" as Markdown`);
  }, []);

  const handleTogglePinMessage = useCallback(
    (messageId: string) => {
      if (!activeSession) return;
      const targetSessionId = activeSession.id;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === messageId ? { ...m, pinned: !m.pinned } : m
                ),
              }
            : s
        )
      );
    },
    [activeSession]
  );

  const handleQuickAction = useCallback(
    (action: 'news' | 'stats' | 'notes' | 'clear_terminal') => {
      if (action === 'clear_terminal') {
        setLogs([]);
        kovaLogger.emit('SYSTEM', 'Terminal cleared');
        return;
      }

      setWorkspace('chat');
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
          'Available commands: api-test | health | stats | clear | help'
        );
        return;
      }

      if (cmd === 'api-test') {
        try {
          const res = await fetch('/api/health');
          const info = (await res.json()) as {
            ok?: boolean;
            apiConfigured?: boolean;
          };
          kovaLogger.emit(
            info.apiConfigured ? 'DONE' : 'ERROR',
            info.apiConfigured
              ? `Gemini API health check OK (Active model: ${model})`
              : 'GEMINI_API_KEY is not configured on the server.'
          );
        } catch {
          kovaLogger.emit('ERROR', 'Failed to reach /api/health endpoint.');
        }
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
    [checkBridgeHealth, executeLocalCommand, model]
  );

  const avgLatencyMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
      : null;

  return (
    <div className="flex h-dvh overflow-hidden bg-[#F5F6F8] dark:bg-[#0B0F17]">
      {/* Left Collapsible Sidebar */}
      <Sidebar
        open={sidebarOpen}
        sessions={sessions}
        activeSessionId={activeSession?.id ?? ''}
        bridgeStatus={bridgeStatus}
        onRefreshBridge={() => void checkBridgeHealth(true)}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setWorkspace('chat');
          setMobileView('chat');
        }}
        onNewChat={handleNewChat}
        onDeleteSession={handleDeleteSession}
        onExportSession={handleExportSession}
        onOpenTeacherStudio={() => {
          setWorkspace('teacher');
          setTerminalOpen(false);
          setMobileView('chat');
        }}
        onQuickAction={handleQuickAction}
        onOpenSettings={() => setSettingsOpen(true)}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      {/* Main Column: Header + Active Workspace + Collapsible Execution Terminal */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <StatusHeader
          workspace={workspace}
          onWorkspaceChange={(tab) => {
            setWorkspace(tab);
            if (tab === 'teacher') {
              setTerminalOpen(false);
            }
          }}
          model={model}
          onModelChange={(nextModel) => {
            setModel(nextModel);
            kovaLogger.emit('SYSTEM', `Switched model to ${nextModel}`);
          }}
          theme={settings.theme}
          onToggleTheme={() =>
            setSettings((prev) => ({
              ...prev,
              theme: prev.theme === 'dark' ? 'light' : 'dark',
            }))
          }
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          terminalOpen={terminalOpen}
          onToggleTerminal={() => setTerminalOpen((v) => !v)}
          mobileView={mobileView}
          onToggleMobileView={setMobileView}
          logCount={logs.length}
        />

        <main className="flex min-h-0 flex-1 overflow-hidden">
          {/* Center Workspace: Command Chat or Teacher Studio */}
          <div
            className={`min-h-0 flex-1 lg:block ${
              mobileView === 'chat' ? 'block' : 'hidden'
            }`}
          >
            {workspace === 'teacher' ? (
              <TeacherStudio
                model={model}
                defaultGradeLevel={settings.defaultGradeLevel}
                defaultLanguage={settings.defaultLanguage}
                artifacts={teacherArtifacts}
                activeArtifactId={activeArtifactId}
                onSelectArtifact={setActiveArtifactId}
                onSaveArtifact={(saved) => {
                  setTeacherArtifacts((prev) => [saved, ...prev]);
                  setActiveArtifactId(saved.id);
                  if (typeof saved.durationMs === 'number') {
                    setLatencies((prev) => [...prev, saved.durationMs!]);
                  }
                }}
                onDeleteArtifact={(id) => {
                  setTeacherArtifacts((prev) => {
                    const remaining = prev.filter((a) => a.id !== id);
                    if (remaining.length === 0) return prev;
                    if (activeArtifactId === id) {
                      setActiveArtifactId(remaining[0].id);
                    }
                    return remaining;
                  });
                }}
                onEmitLogs={(entries) => kovaLogger.emitBatch(entries)}
                onContinueInChat={(prompt) => {
                  setPersona('teacher');
                  setWorkspace('chat');
                  setMobileView('chat');
                  void handleSendMessage(prompt);
                }}
              />
            ) : (
              <ChatPanel
                messages={activeSession?.messages ?? []}
                model={model}
                persona={persona}
                onPersonaChange={(next) => {
                  setPersona(next);
                  kovaLogger.emit('SYSTEM', `Switched persona to ${next}`);
                }}
                isLoading={isLoading}
                forceSearch={forceSearch}
                onToggleForceSearch={() => setForceSearch((v) => !v)}
                bridgeStatus={bridgeStatus}
                apiKeyError={apiKeyError}
                onDismissApiKeyError={() => setApiKeyError(null)}
                onSendMessage={(txt, ctx) => void handleSendMessage(txt, ctx)}
                onTogglePinMessage={handleTogglePinMessage}
                onOpenTeacherStudio={() => {
                  setWorkspace('teacher');
                  setTerminalOpen(false);
                }}
                onCopyAllSources={(srcs) =>
                  kovaLogger.emit(
                    'BROWSER',
                    `Copied ${srcs.length} verified source URL(s)`
                  )
                }
                onOpenSingleSource={(src) =>
                  kovaLogger.emit('BROWSER', `Opened source: ${src.url}`)
                }
              />
            )}
          </div>

          {/* Right Collapsible Live Terminal */}
          {terminalOpen && (
            <div
              className={`min-h-0 border-l border-slate-200 lg:block lg:w-[320px] xl:w-[360px] dark:border-slate-800 ${
                mobileView === 'terminal' ? 'block flex-1' : 'hidden'
              }`}
            >
              <LiveTerminal
                logs={logs}
                bridgeStatus={bridgeStatus}
                requestCount={latencies.length}
                avgLatencyMs={avgLatencyMs}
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
          kovaLogger.emit('SYSTEM', 'Updated workspace settings');
        }}
      />
    </div>
  );
}
