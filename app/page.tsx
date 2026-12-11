'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChatPanel } from '@/components/ChatPanel';
import { LiveTerminal } from '@/components/LiveTerminal';
import { StatusHeader } from '@/components/StatusHeader';
import { kovaLogger } from '@/lib/logger';
import type {
  ChatApiResponse,
  ChatMessage,
  GeminiModelId,
  LocalBridgeResult,
  LocalBridgeStatus,
  LocalCommand,
  LogEntry,
  SourceItem,
} from '@/lib/types';

const LOCAL_BRIDGE_URL = 'http://localhost:4000';

export default function HomePage() {
  const [model, setModel] = useState<GeminiModelId>('gemini-4-hydrogen');
  const [bridgeStatus, setBridgeStatus] =
    useState<LocalBridgeStatus>('checking');
  const [autoOpenTabs, setAutoOpenTabs] = useState(false);
  const [mobileView, setMobileView] = useState<'chat' | 'terminal'>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [previousInteractionId, setPreviousInteractionId] = useState<
    string | undefined
  >(undefined);
  const initializedRef = useRef(false);

  useEffect(() => {
    const unsubscribe = kovaLogger.subscribe((entry) => {
      setLogs((prev) => [...prev, entry]);
    });

    if (!initializedRef.current) {
      initializedRef.current = true;
      kovaLogger.emit('SYSTEM', 'Kova initialized (Cloud + Hybrid Bridge UI)');
    }

    return unsubscribe;
  }, []);

  const checkBridgeHealth = useCallback(async () => {
    setBridgeStatus('checking');
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1800);
      const res = await fetch(`${LOCAL_BRIDGE_URL}/health`, {
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (res.ok) {
        const info = (await res.json()) as { platform?: string; hostname?: string };
        setBridgeStatus('connected');
        kovaLogger.emit(
          'LOCAL',
          `Local Bridge connected (${info.platform ?? 'node'} @ ${info.hostname ?? 'localhost:4000'})`
        );
        return true;
      }
    } catch {
      // Bridge is not running locally
    }

    setBridgeStatus('offline');
    kovaLogger.emit(
      'INFO',
      'Local Bridge offline — running in Cloud Mode'
    );
    return false;
  }, []);

  useEffect(() => {
    void checkBridgeHealth();
  }, [checkBridgeHealth]);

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
        `Dispatching local command "${command.action}" to ${LOCAL_BRIDGE_URL}/execute...`
      );

      try {
        const res = await fetch(`${LOCAL_BRIDGE_URL}/execute`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(command),
        });
        const data = (await res.json()) as LocalBridgeResult;

        if (data.ok) {
          kovaLogger.emit('LOCAL', `Completed "${command.action}": ${data.summary}`);
        } else {
          kovaLogger.emit(
            'ERROR',
            `Local Bridge error (${command.action}): ${data.error || data.summary}`
          );
        }
        return data;
      } catch {
        setBridgeStatus('offline');
        kovaLogger.emit(
          'ERROR',
          'Local Bridge unreachable at localhost:4000 — running in Cloud Mode.'
        );
        return {
          ok: false,
          action: command.action,
          summary:
            'Local Bridge is offline. Start `node local-bridge/server.js` on your PC to run local tasks.',
        };
      }
    },
    []
  );

  const handleSendMessage = useCallback(
    async (text: string) => {
      const userMsg: ChatMessage = {
        id: `${Date.now()}-user`,
        role: 'user',
        content: text,
        timestamp: new Date().toTimeString().slice(0, 8),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      kovaLogger.emit('INFO', `User prompt received (${text.length} chars)`);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            model,
            previousInteractionId,
          }),
        });

        const data = (await res.json()) as ChatApiResponse & { error?: string };

        if (!res.ok) {
          throw new Error(data.error || `Request failed (${res.status})`);
        }

        if (data.logs?.length) {
          kovaLogger.emitBatch(data.logs);
        }

        if (data.interactionId) {
          setPreviousInteractionId(data.interactionId);
        }

        let localResult: LocalBridgeResult | null = null;
        if (data.intent === 'LOCAL_TASK' && data.localCommand) {
          localResult = await executeLocalCommand(data.localCommand);
        }

        if (data.intent === 'NEWS' && data.sources.length > 0 && autoOpenTabs) {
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

        setMessages((prev) => [...prev, assistantMsg]);
        kovaLogger.emit(
          'DONE',
          `Response rendered in ${(data.durationMs / 1000).toFixed(2)}s`
        );
      } catch (err) {
        const errorText =
          err instanceof Error ? err.message : 'Failed to contact Kova API.';
        kovaLogger.emit('ERROR', errorText);
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-err`,
            role: 'assistant',
            content: `Error: ${errorText}`,
            timestamp: new Date().toTimeString().slice(0, 8),
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [
      autoOpenTabs,
      executeLocalCommand,
      model,
      openSourcesInTabs,
      previousInteractionId,
    ]
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-50">
      <StatusHeader
        model={model}
        onModelChange={(nextModel) => {
          setModel(nextModel);
          kovaLogger.emit('SYSTEM', `Switched model to ${nextModel}`);
        }}
        bridgeStatus={bridgeStatus}
        onRefreshBridge={() => void checkBridgeHealth()}
        mobileView={mobileView}
        onToggleMobileView={setMobileView}
        logCount={logs.length}
      />

      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Main Chat Area (70% desktop) */}
        <div
          className={`min-h-0 flex-1 lg:block lg:w-[70%] ${
            mobileView === 'chat' ? 'block' : 'hidden'
          }`}
        >
          <ChatPanel
            messages={messages}
            isLoading={isLoading}
            autoOpenTabs={autoOpenTabs}
            onToggleAutoOpen={(next) => {
              setAutoOpenTabs(next);
              kovaLogger.emit(
                'BROWSER',
                `Auto-open news tabs ${next ? 'enabled' : 'disabled'}`
              );
            }}
            bridgeStatus={bridgeStatus}
            onSendMessage={(txt) => void handleSendMessage(txt)}
            onOpenAllSources={openSourcesInTabs}
            onOpenSingleSource={(src) =>
              kovaLogger.emit('BROWSER', `Opened source: ${src.url}`)
            }
          />
        </div>

        {/* Live Logs Terminal (30% desktop) */}
        <div
          className={`min-h-0 border-t border-slate-800 lg:block lg:w-[30%] lg:border-t-0 lg:border-l ${
            mobileView === 'terminal' ? 'block flex-1' : 'hidden'
          }`}
        >
          <LiveTerminal
            logs={logs}
            onClear={() => {
              setLogs([]);
              kovaLogger.emit('SYSTEM', 'Terminal cleared');
            }}
          />
        </div>
      </main>
    </div>
  );
}
