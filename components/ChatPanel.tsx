'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  Bookmark,
  Bot,
  Check,
  CloudSun,
  Copy,
  Cpu,
  Download,
  Eye,
  FileText,
  KeyRound,
  Pencil,
  RotateCcw,
  Sparkles,
  TerminalSquare,
  Trash2,
  UploadCloud,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ApiErrorCode,
  AssistantPersona,
  ChatAttachment,
  ChatMessage,
  CreatedArtifactData,
  GeminiModelId,
  LocalBridgeResult,
  LocalBridgeStatus,
  SourceItem,
  VoiceLanguageMode,
  WeatherData,
} from '@/lib/types';
import { CommandInput } from './CommandInput';
import { MarkdownMessage } from './MarkdownMessage';
import { NewsTabController } from './NewsTabController';

type ChatPanelProps = {
  messages: ChatMessage[];
  model: GeminiModelId;
  persona: AssistantPersona;
  onPersonaChange: (persona: AssistantPersona) => void;
  isLoading: boolean;
  forceSearch: boolean;
  onToggleForceSearch: () => void;
  voiceLang: VoiceLanguageMode;
  onChangeVoiceLang: (lang: VoiceLanguageMode) => void;
  handsFreeVoice: boolean;
  onToggleHandsFreeVoice: () => void;
  isHandsFreeSpeaking?: boolean;
  onStopHandsFreeSpeaking?: () => void;
  bridgeStatus: LocalBridgeStatus;
  apiKeyError: { code: ApiErrorCode; message: string } | null;
  onDismissApiKeyError: () => void;
  onSendMessage: (text: string, attachments?: ChatAttachment[]) => void;
  onEditMessage?: (messageId: string, newText: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onTogglePinMessage: (messageId: string) => void;
  onOpenTeacherStudio: () => void;
  onCopyAllSources: (sources: SourceItem[]) => void;
  onOpenSingleSource: (source: SourceItem) => void;
};

function WeatherCard({ weather }: { weather: WeatherData }) {
  return (
    <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs dark:border-sky-900 dark:bg-sky-950/30">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CloudSun className="h-5 w-5 text-sky-600 dark:text-sky-400" />
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">
              {weather.location}
              {weather.country ? `, ${weather.country}` : ''}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {weather.condition} · Feels like {weather.feelsLikeC}°C
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl font-semibold text-slate-950 dark:text-white">
            {weather.tempC}°C
          </p>
          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            Humidity {weather.humidity}% · Wind {weather.windKmh} km/h
          </p>
        </div>
      </div>

      {weather.forecast.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-sky-200/70 pt-2.5 dark:border-sky-900/70">
          {weather.forecast.map((day) => (
            <div
              key={day.date}
              className="rounded-lg bg-white/80 px-2.5 py-1.5 dark:bg-slate-900/60"
            >
              <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                {day.date}
              </p>
              <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                {day.condition}
              </p>
              <p className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                {day.tempMinC}° / {day.tempMaxC}°C
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CreatedArtifactCard({ artifact }: { artifact: CreatedArtifactData }) {
  const [previewOpen, setPreviewOpen] = useState(false);

  function handleDownload() {
    const blob = new Blob([artifact.content], { type: artifact.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = artifact.filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  const canPreviewHtml = artifact.format === 'html' || artifact.format === 'ppt';

  return (
    <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 text-xs dark:border-indigo-900 dark:bg-indigo-950/30">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">
            {artifact.title}
          </p>
          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {artifact.filename} · {artifact.format.toUpperCase()}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {canPreviewHtml && (
            <button
              type="button"
              onClick={() => setPreviewOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-300"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{previewOpen ? 'Hide Preview' : 'Live Preview'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-indigo-700"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {canPreviewHtml && previewOpen && (
        <iframe
          title={artifact.filename}
          srcDoc={artifact.content}
          sandbox="allow-scripts"
          className="mt-3 h-72 w-full rounded-lg border border-slate-200 bg-white dark:border-slate-700"
        />
      )}
    </div>
  );
}

function SystemStatsCard({ result }: { result: LocalBridgeResult }) {
  const data = result.data;
  const ramPercent = typeof data?.ramPercent === 'number' ? data.ramPercent : null;
  const usedRamGb = typeof data?.usedRamGb === 'number' ? data.usedRamGb : null;
  const totalRamGb = typeof data?.totalRamGb === 'number' ? data.totalRamGb : null;
  const cpus = typeof data?.cpus === 'number' ? data.cpus : null;
  const uptimeHours = typeof data?.uptimeHours === 'number' ? data.uptimeHours : null;

  if (!result.ok || ramPercent === null) {
    return (
      <div
        className={`mt-3 rounded-xl border p-3 font-mono text-xs ${
          result.ok
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
            : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
        }`}
      >
        <div className="mb-1 flex items-center gap-1.5 font-semibold">
          <TerminalSquare className="h-3.5 w-3.5" />
          <span>
            Local Bridge ({result.action}): {result.ok ? 'Executed' : 'Offline Notice'}
          </span>
        </div>
        <p className="whitespace-pre-wrap text-[11px]">{result.summary}</p>
      </div>
    );
  }

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/50">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
          <Cpu className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Local System Stats</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          {uptimeHours !== null && <span>{uptimeHours}h uptime</span>}
          {uptimeHours !== null && cpus !== null && <span aria-hidden="true">·</span>}
          {cpus !== null && <span>{cpus} CPU cores</span>}
        </div>
      </div>

      <div className="space-y-3 p-3.5">
        {data?.osLabel && (
          <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
            {data.osLabel} · {data.cpuModel}
          </p>
        )}

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Memory Usage
            </span>
            <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
              {usedRamGb} GB / {totalRamGb} GB ({ramPercent}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${
                ramPercent > 85
                  ? 'bg-rose-500'
                  : ramPercent > 65
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, ramPercent))}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChatPanel({
  messages,
  model,
  isLoading,
  voiceLang,
  handsFreeVoice,
  onToggleHandsFreeVoice,
  isHandsFreeSpeaking = false,
  onStopHandsFreeSpeaking,
  apiKeyError,
  onDismissApiKeyError,
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onTogglePinMessage,
  onCopyAllSources,
  onOpenSingleSource,
}: ChatPanelProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [showPinnedOnly] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [droppedFiles, setDroppedFiles] = useState<File[]>([]);

  const now = isClient ? new Date() : null;
  const greeting = !now
    ? 'Welcome back'
    : now.getHours() < 12
    ? 'Good morning'
    : now.getHours() < 17
    ? 'Good afternoon'
    : 'Good evening';

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  // Stop speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function handleScroll() {
    const el = scrollerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 140);
  }

  async function handleCopyMessage(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  function handleToggleSpeak(id: string, text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingMsgId === id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const plainText = text
      .replace(/```[\s\S]*?```/g, ' code block omitted ')
      .replace(/[#*_`>|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const utterance = new SpeechSynthesisUtterance(plainText);
    const hasDevanagari = /[\u0900-\u097F]/.test(plainText);
    utterance.lang = hasDevanagari || voiceLang === 'hi-IN' ? 'hi-IN' : 'en-IN';
    utterance.rate = 1.0;
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(id);
    window.speechSynthesis.speak(utterance);
  }

  function findPrecedingUserPrompt(index: number): string | null {
    for (let i = index - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user') {
        return messages[i].content;
      }
    }
    return null;
  }

  const displayedMessages = showPinnedOnly
    ? messages.filter((m) => m.pinned)
    : messages;

  return (
    <section
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          setIsDraggingFiles(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) {
          setIsDraggingFiles(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFiles(false);
        const files = Array.from(e.dataTransfer?.files || []);
        if (files.length > 0) {
          setDroppedFiles(files);
        }
      }}
      className="relative flex h-full flex-col bg-white dark:bg-slate-950"
    >
      {/* Drag & Drop HUD Overlay */}
      {isDraggingFiles && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-2 rounded-3xl border border-cyan-400/50 bg-slate-900/90 px-8 py-6 text-center shadow-2xl">
            <UploadCloud className="h-8 w-8 text-cyan-400" />
            <p className="text-sm font-semibold text-white">
              Drop photos or files for Kova
            </p>
            <p className="text-xs text-slate-400">
              Images, code, CSV, JSON, Markdown, or text files
            </p>
          </div>
        </div>
      )}
      {/* Inline API Setup / Error Banner */}
      {apiKeyError && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 sm:px-6 dark:border-amber-900 dark:bg-amber-950/50">
          <div className="mx-auto flex max-w-3xl items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
              <div>
                <p className="font-semibold">Gemini API Notice</p>
                <p className="mt-0.5">{apiKeyError.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissApiKeyError}
              className="rounded-md px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Chat History / Clean ChatGPT Empty Welcome */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="relative flex-1 overflow-y-auto px-4 py-6 sm:px-6"
      >
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center py-8 text-center">
            <div className="relative mb-5 flex h-16 w-16 items-center justify-center">
              <span className="absolute inset-0 animate-ping rounded-full bg-cyan-400/20 [animation-duration:2.8s]" />
              <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-cyan-400 ring-1 ring-cyan-400/40 shadow-[0_0_32px_rgba(34,211,238,0.25)] dark:bg-slate-900">
                <Sparkles className="h-6 w-6" />
              </span>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              {greeting}. Kova Online.
            </h1>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Speak in English or Hindi, drop a photo or file to analyze, control apps &amp; media, or ask anything.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {[
                { label: 'System diagnostics', prompt: 'Check my PC RAM & CPU stats' },
                { label: 'Weather today', prompt: 'Weather in New Delhi' },
                { label: 'Open YouTube', prompt: 'Open YouTube' },
                { label: 'Build HTML page', prompt: 'Create an HTML landing page for a minimal portfolio' },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => onSendMessage(chip.prompt)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-cyan-400/60 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-cyan-500/40 dark:hover:bg-slate-800"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {displayedMessages.map((msg, idx) => {
              const prevPrompt =
                msg.role === 'assistant' ? findPrecedingUserPrompt(idx) : null;
              const isSpeaking = speakingMsgId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`group flex gap-3 ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div className="flex min-w-0 max-w-[90%] flex-col sm:max-w-[85%]">
                    <div
                      className={`overflow-x-auto break-words rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-slate-900 text-white dark:bg-blue-600'
                          : msg.errorCode
                          ? 'border border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-100'
                          : 'border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {/* Clean unboxed metadata header for assistant messages */}
                      {msg.role === 'assistant' && (
                        <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {msg.errorCode ? (
                            <span className="inline-flex items-center gap-1 font-mono font-semibold text-rose-700 dark:text-rose-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              {msg.errorCode}
                            </span>
                          ) : (
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {msg.skillUsed
                                ? msg.skillUsed
                                : msg.intent === 'NEWS'
                                ? 'Search Grounded'
                                : msg.intent === 'LOCAL_TASK'
                                ? 'Local Action'
                                : msg.intent === 'WEATHER'
                                ? 'Weather & Utilities'
                                : msg.intent === 'CREATE'
                                ? 'AI Creator'
                                : msg.intent === 'TRANSLATE'
                                ? 'Translator'
                                : msg.intent === 'TEACHER'
                                ? 'Teacher Co-Pilot'
                                : 'Kova'}
                            </span>
                          )}
                          {msg.detectedLanguage && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {msg.detectedLanguage}
                              </span>
                            </>
                          )}
                          {msg.modelUsed && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{msg.modelUsed}</span>
                            </>
                          )}
                          {typeof msg.durationMs === 'number' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {Math.round(msg.durationMs)}ms
                              </span>
                            </>
                          )}
                          {msg.pinned && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-amber-600 dark:text-amber-400">
                                Pinned
                              </span>
                            </>
                          )}
                        </div>
                      )}

                      {msg.role === 'user' ? (
                        editingMsgId === msg.id ? (
                          <div className="min-w-[240px] space-y-2">
                            <textarea
                              rows={2}
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  const next = editingText.trim();
                                  if (next && onEditMessage) {
                                    setEditingMsgId(null);
                                    onEditMessage(msg.id, next);
                                  }
                                } else if (e.key === 'Escape') {
                                  setEditingMsgId(null);
                                }
                              }}
                              aria-label="Edit message"
                              className="w-full resize-y rounded-xl bg-white/15 px-3 py-2 text-sm text-white placeholder-white/60 outline-none ring-1 ring-white/30 focus:ring-white"
                            />
                            <div className="flex justify-end gap-1.5 text-xs">
                              <button
                                type="button"
                                onClick={() => setEditingMsgId(null)}
                                className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-white hover:bg-white/25"
                              >
                                <X className="h-3 w-3" />
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = editingText.trim();
                                  if (next && onEditMessage) {
                                    setEditingMsgId(null);
                                    onEditMessage(msg.id, next);
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-50"
                              >
                                <Check className="h-3 w-3" />
                                Save &amp; Send
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {msg.attachments.map((att) =>
                                  att.kind === 'image' && att.dataUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      key={att.id}
                                      src={att.dataUrl}
                                      alt={att.name}
                                      className="max-h-48 max-w-[240px] rounded-xl border border-white/20 object-cover"
                                    />
                                  ) : (
                                    <span
                                      key={att.id}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs"
                                    >
                                      <FileText className="h-3.5 w-3.5" />
                                      <span className="max-w-[160px] truncate">{att.name}</span>
                                    </span>
                                  )
                                )}
                              </div>
                            )}
                            {msg.content && (
                              <div className="whitespace-pre-wrap">{msg.content}</div>
                            )}
                          </div>
                        )
                      ) : (
                        <MarkdownMessage content={msg.content} />
                      )}

                      {msg.weather && <WeatherCard weather={msg.weather} />}

                      {msg.createdArtifact && (
                        <CreatedArtifactCard artifact={msg.createdArtifact} />
                      )}

                      {msg.localResult && (
                        <SystemStatsCard result={msg.localResult} />
                      )}

                      {msg.sources && msg.sources.length > 0 && (
                        <NewsTabController
                          sources={msg.sources}
                          onCopyAll={onCopyAllSources}
                          onOpenSingle={onOpenSingleSource}
                        />
                      )}
                    </div>

                    {/* User Message Action Bar (Edit / Copy / Delete) */}
                    {msg.role === 'user' && editingMsgId !== msg.id && (
                      <div className="no-print mt-1 flex items-center justify-end gap-1 px-1 text-slate-400">
                        {onEditMessage && !isLoading && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditingText(msg.content);
                            }}
                            title="Edit & resend"
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg.id, msg.content)}
                          title="Copy"
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          <Copy className="h-3 w-3" />
                          <span>{copiedMsgId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        {onDeleteMessage && (
                          <button
                            type="button"
                            onClick={() => onDeleteMessage(msg.id)}
                            title="Delete message"
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition hover:bg-slate-200/70 hover:text-rose-500 dark:hover:bg-slate-800"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Assistant Message Action Bar */}
                    {msg.role === 'assistant' && (
                      <div className="no-print mt-1.5 flex flex-wrap items-center gap-1 px-1 text-slate-500 dark:text-slate-400">
                        <span className="mr-1.5 font-mono text-[11px] tabular-nums text-slate-400">
                          {msg.timestamp}
                        </span>

                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                        >
                          {copiedMsgId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span className="text-emerald-700 dark:text-emerald-400">
                                Copied
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleSpeak(msg.id, msg.content)}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white ${
                            isSpeaking ? 'text-blue-600 dark:text-blue-400' : ''
                          }`}
                        >
                          {isSpeaking ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" />
                              <span>Read</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onTogglePinMessage(msg.id)}
                          aria-pressed={Boolean(msg.pinned)}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white ${
                            msg.pinned ? 'text-amber-600 dark:text-amber-400' : ''
                          }`}
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                          <span>{msg.pinned ? 'Pinned' : 'Pin'}</span>
                        </button>

                        {prevPrompt && !isLoading && (
                          <button
                            type="button"
                            onClick={() => onSendMessage(prevPrompt)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Retry</span>
                          </button>
                        )}

                        {onDeleteMessage && (
                          <button
                            type="button"
                            onClick={() => onDeleteMessage(msg.id)}
                            title="Delete message"
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-slate-200/70 hover:text-rose-500 dark:hover:bg-slate-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {msg.role === 'user' && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-3">
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-400 [animation-delay:-0.2s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.1s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600" />
                  </span>
                  <span>{`Kova is thinking (${model})...`}</span>
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Scroll-to-Bottom Button */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={() => endRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className="no-print absolute right-6 bottom-32 z-10 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-md transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          <span>Latest</span>
        </button>
      )}

      <CommandInput
        isLoading={isLoading}
        isSpeaking={Boolean(speakingMsgId) || isHandsFreeSpeaking}
        onStopSpeaking={() => {
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
          }
          setSpeakingMsgId(null);
          onStopHandsFreeSpeaking?.();
        }}
        voiceLang={voiceLang}
        handsFreeVoice={handsFreeVoice}
        onToggleHandsFreeVoice={onToggleHandsFreeVoice}
        onSendMessage={onSendMessage}
        externalDroppedFiles={droppedFiles}
        onClearExternalDroppedFiles={() => setDroppedFiles([])}
      />
    </section>
  );
}
