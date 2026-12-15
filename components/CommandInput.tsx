'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  ArrowUp,
  BookOpen,
  Camera,
  ClipboardCheck,
  CloudSun,
  Code2,
  Cpu,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe,
  HelpCircle,
  ImagePlus,
  Languages,
  Mic,
  MicOff,
  Music,
  Newspaper,
  Paperclip,
  Presentation,
  Radio,
  Slash,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ChatAttachment, VoiceLanguageMode } from '@/lib/types';

type CommandInputProps = {
  isLoading: boolean;
  isSpeaking: boolean;
  onStopSpeaking: () => void;
  voiceLang: VoiceLanguageMode;
  handsFreeVoice: boolean;
  onToggleHandsFreeVoice: () => void;
  onSendMessage: (text: string, attachments?: ChatAttachment[]) => void;
  externalDroppedFiles?: File[];
  onClearExternalDroppedFiles?: () => void;
};

type SlashItem = {
  command: string;
  label: string;
  description: string;
  template: string;
  icon: typeof Newspaper;
};

const SLASH_COMMANDS: SlashItem[] = [
  {
    command: '/open',
    label: 'Open App or Website',
    description: 'Launch Chrome, Spotify, Word, Excel, PPT, VS Code, or YouTube',
    template: 'Open ',
    icon: ExternalLink,
  },
  {
    command: '/web',
    label: 'Web Search',
    description: 'Search the web fast in your browser',
    template: 'Search for ',
    icon: Globe,
  },
  {
    command: '/media',
    label: 'Media Control',
    description: 'Play, pause, stop, next, or mute system media',
    template: 'Pause media',
    icon: Music,
  },
  {
    command: '/files',
    label: 'File Operations',
    description: 'List, open, inspect details, or delete files in KovaNotes',
    template: 'List files',
    icon: FolderOpen,
  },
  {
    command: '/translate',
    label: 'Multilingual Translator',
    description: 'Translate between English, Hindi, Hinglish & more',
    template: 'Translate to Hindi: ',
    icon: Languages,
  },
  {
    command: '/html',
    label: 'Generate HTML Page',
    description: 'Create a live-previewable, downloadable HTML page',
    template: 'Create an HTML landing page for ',
    icon: Code2,
  },
  {
    command: '/doc',
    label: 'Draft Word Document',
    description: 'Draft a letter or document downloadable as .doc',
    template: 'Draft a formal Word document letter for ',
    icon: FileText,
  },
  {
    command: '/excel',
    label: 'Create Excel Sheet',
    description: 'Generate a structured CSV spreadsheet',
    template: 'Create an Excel budget spreadsheet for ',
    icon: FileSpreadsheet,
  },
  {
    command: '/ppt',
    label: 'Craft PPT Slide Deck',
    description: 'Generate a navigable HTML slide presentation',
    template: 'Craft a 5-slide PPT presentation on ',
    icon: Presentation,
  },
  {
    command: '/code',
    label: 'Write & Debug Code',
    description: 'Generate or debug production-ready code',
    template: 'Write code in TypeScript for ',
    icon: Code2,
  },
  {
    command: '/weather',
    label: 'Weather & Forecast',
    description: 'Check live temperature & 3-day forecast',
    template: 'Weather in ',
    icon: CloudSun,
  },
  {
    command: '/screenshot',
    label: 'Take Screenshot',
    description: 'Capture your desktop screen via Local Bridge',
    template: 'Take a screenshot',
    icon: Camera,
  },
  {
    command: '/news',
    label: 'Live News Briefing',
    description: 'Fetch grounded headlines and verified links',
    template: 'Aaj ki top tech & AI news batao',
    icon: Newspaper,
  },
  {
    command: '/stats',
    label: 'PC System Diagnostics',
    description: 'Check local CPU, RAM, OS, and uptime',
    template: 'Check my PC RAM & CPU stats',
    icon: Cpu,
  },
  {
    command: '/note',
    label: 'Create Quick Note',
    description: 'Save a markdown note via Local Bridge',
    template: 'Create a quick note named idea.md with: ',
    icon: FileText,
  },
  {
    command: '/lesson',
    label: 'Lesson Plan',
    description: 'Draft a paced classroom lesson plan',
    template: 'Create a 45-minute lesson plan with objectives and activities on: ',
    icon: BookOpen,
  },
  {
    command: '/quiz',
    label: 'Quick Quiz',
    description: 'Generate MCQs with answer key',
    template: 'Create a 5-question multiple-choice quiz with answer key on: ',
    icon: HelpCircle,
  },
  {
    command: '/grade',
    label: 'Evaluate Answer',
    description: 'Score and provide constructive feedback',
    template: 'Grade this answer out of 10 with strengths and improvements: ',
    icon: ClipboardCheck,
  },
];

type SpeechRecognitionInstance = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const emptySubscribe = () => () => {};
function getSpeechSupportSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function readBrowserFileAsAttachment(file: File): Promise<ChatAttachment> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const isImage = file.type.startsWith('image/');

  if (isImage) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.readAsDataURL(file);
    });
    return {
      id,
      name: file.name,
      mimeType: file.type || 'image/png',
      sizeBytes: file.size,
      kind: 'image',
      dataUrl,
    };
  }

  const textContent = await new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsText(file);
  });

  return {
    id,
    name: file.name,
    mimeType: file.type || 'text/plain',
    sizeBytes: file.size,
    kind: 'file',
    textContent,
  };
}

export function CommandInput({
  isLoading,
  isSpeaking,
  onStopSpeaking,
  voiceLang,
  handsFreeVoice,
  onToggleHandsFreeVoice,
  onSendMessage,
  externalDroppedFiles,
  onClearExternalDroppedFiles,
}: CommandInputProps) {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [slashIndex, setSlashIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const speechSupported = useSyncExternalStore(
    emptySubscribe,
    getSpeechSupportSnapshot,
    () => false
  );
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleFocusEvent() {
      textareaRef.current?.focus();
    }
    window.addEventListener('kova:focus-input', handleFocusEvent);
    return () => window.removeEventListener('kova:focus-input', handleFocusEvent);
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }, [input]);

  useEffect(() => {
    if (!externalDroppedFiles || externalDroppedFiles.length === 0) return;
    let cancelled = false;
    void Promise.all(externalDroppedFiles.map(readBrowserFileAsAttachment)).then(
      (items) => {
        if (!cancelled) {
          setAttachments((prev) => [...prev, ...items].slice(0, 6));
          onClearExternalDroppedFiles?.();
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [externalDroppedFiles, onClearExternalDroppedFiles]);

  const showSlashMenu =
    input.startsWith('/') && !input.includes(' ') && input.length <= 12;

  const filteredSlash = showSlashMenu
    ? SLASH_COMMANDS.filter((item) =>
        item.command.startsWith(input.toLowerCase())
      )
    : [];

  function applySlashCommand(item: SlashItem) {
    setInput(item.template);
    setSlashIndex(0);
    textareaRef.current?.focus();
  }

  async function handleFilesSelected(files: FileList | File[] | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files).slice(0, 6);
    const parsed = await Promise.all(list.map(readBrowserFileAsAttachment));
    setAttachments((prev) => [...prev, ...parsed].slice(0, 6));
    textareaRef.current?.focus();
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  function toggleVoice() {
    setVoiceError(null);
    if (isSpeaking) {
      onStopSpeaking();
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setVoiceError(
        'Voice recognition requires Microsoft Edge or Google Chrome.'
      );
      return;
    }

    const recognition = new SpeechCtor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = voiceLang === 'hi-IN' ? 'hi-IN' : 'en-IN';

    let latestTranscript = '';
    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        parts.push(event.results[i][0].transcript);
      }
      latestTranscript = parts.join(' ').trim();
      setInput(latestTranscript);
    };
    recognition.onerror = (ev) => {
      setIsListening(false);
      if (ev?.error === 'not-allowed') {
        setVoiceError('Microphone permission denied. Allow mic access in browser.');
      } else if (ev?.error && ev.error !== 'aborted' && ev.error !== 'no-speech') {
        setVoiceError(`Voice error: ${ev.error}`);
      }
    };
    recognition.onend = () => {
      setIsListening(false);
      if (handsFreeVoice && latestTranscript && !isLoading) {
        const currentAttachments = attachments;
        setInput('');
        setAttachments([]);
        onSendMessage(
          latestTranscript,
          currentAttachments.length > 0 ? currentAttachments : undefined
        );
      }
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      void handleFilesSelected(files);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if ((!trimmed && attachments.length === 0) || isLoading) return;
    const payloadAttachments = attachments.length > 0 ? attachments : undefined;
    setInput('');
    setAttachments([]);
    setVoiceError(null);
    onSendMessage(trimmed, payloadAttachments);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (showSlashMenu && filteredSlash.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % filteredSlash.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + filteredSlash.length) % filteredSlash.length);
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter') {
        e.preventDefault();
        applySlashCommand(filteredSlash[slashIndex] ?? filteredSlash[0]);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  return (
    <div className="no-print bg-white px-4 pt-2 pb-4 sm:px-6 dark:bg-slate-950">
      <div className="relative mx-auto max-w-3xl">
        {/* Slash Command Popup */}
        {showSlashMenu && filteredSlash.length > 0 && (
          <div className="absolute right-0 bottom-full left-0 z-20 mb-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-3.5 py-2 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/70 dark:text-cyan-400">
              <Slash className="h-3.5 w-3.5" />
              <span>J.A.R.V.I.S. Quick Commands</span>
            </div>
            <div className="max-h-64 overflow-y-auto p-1.5">
              {filteredSlash.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === slashIndex;
                return (
                  <button
                    key={item.command}
                    type="button"
                    onClick={() => applySlashCommand(item)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                      active
                        ? 'bg-cyan-50 text-cyan-950 dark:bg-cyan-950/50 dark:text-cyan-100'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {item.command}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* JARVIS Live Voice HUD Strip */}
        {(isListening || isSpeaking || voiceError) && (
          <div className="mb-2 flex items-center justify-between gap-3 rounded-2xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2 text-xs text-cyan-900 dark:border-cyan-500/30 dark:bg-cyan-950/40 dark:text-cyan-200">
            <div className="flex items-center gap-2.5">
              {isListening ? (
                <>
                  <span className="flex items-center gap-0.5">
                    <span className="h-3 w-1 animate-pulse rounded-full bg-cyan-400" />
                    <span className="h-4 w-1 animate-pulse rounded-full bg-cyan-300 [animation-delay:120ms]" />
                    <span className="h-2.5 w-1 animate-pulse rounded-full bg-cyan-400 [animation-delay:240ms]" />
                  </span>
                  <span className="font-medium">
                    Listening ({voiceLang === 'hi-IN' ? 'Hindi' : 'EN/HI'}) — speak now...
                  </span>
                </>
              ) : isSpeaking ? (
                <>
                  <Radio className="h-4 w-4 animate-pulse text-emerald-400" />
                  <span className="font-medium">Kova is speaking...</span>
                </>
              ) : (
                <span className="text-amber-600 dark:text-amber-300">{voiceError}</span>
              )}
            </div>

            {isSpeaking && (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-700 dark:bg-cyan-500/20 dark:text-cyan-200 dark:hover:bg-cyan-500/30"
              >
                Stop Voice
              </button>
            )}
          </div>
        )}

        {/* Hidden File & Photo Inputs */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.txt,.md,.csv,.json,.ts,.tsx,.js,.jsx,.py,.html,.css,.sql,.log,.xml,.yaml,.yml"
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={photoInputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Floating JARVIS Multimodal Composer */}
        <form
          onSubmit={handleSubmit}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingOver(false);
            void handleFilesSelected(e.dataTransfer.files);
          }}
          className={`rounded-3xl border bg-slate-50 px-3 py-2 shadow-sm transition dark:bg-slate-900/90 ${
            isDraggingOver
              ? 'border-cyan-500 ring-2 ring-cyan-500/30'
              : 'border-slate-200 focus-within:border-cyan-500/60 focus-within:bg-white focus-within:ring-2 focus-within:ring-cyan-500/15 dark:border-slate-800 dark:focus-within:border-cyan-500/50 dark:focus-within:bg-slate-900'
          }`}
        >
          {/* Attachment Previews */}
          {attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2 px-1 pt-1">
              {attachments.map((att) =>
                att.kind === 'image' && att.dataUrl ? (
                  <div
                    key={att.id}
                    className="group relative h-14 w-14 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-rose-600"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <FileText className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span className="max-w-[140px] truncate font-medium">
                      {att.name}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {formatBytes(att.sizeBytes)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="ml-0.5 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-rose-500 dark:hover:bg-slate-700"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )
              )}
            </div>
          )}

          <div className="flex items-end gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach file (code, text, CSV, JSON, MD)"
              aria-label="Attach file"
              className="mb-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-cyan-300"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              title="Attach photo or screenshot"
              aria-label="Attach photo"
              className="mb-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-cyan-300"
            >
              <ImagePlus className="h-4 w-4" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setSlashIndex(0);
              }}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder="Ask Kova, drop a photo/file, or tap mic..."
              aria-label="Command prompt input"
              className="max-h-36 min-h-[36px] flex-1 resize-none bg-transparent py-1.5 pl-1 text-sm text-slate-900 placeholder-slate-400 outline-none dark:text-slate-100"
            />

            <div className="mb-0.5 flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleHandsFreeVoice}
                aria-pressed={handsFreeVoice}
                title={
                  handsFreeVoice
                    ? 'JARVIS Hands-Free Voice ON (auto-speaks replies)'
                    : 'Turn on JARVIS Hands-Free Voice'
                }
                aria-label="Toggle hands-free voice"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
                  handsFreeVoice
                    ? 'bg-emerald-500/20 text-emerald-600 ring-1 ring-emerald-500/40 dark:text-emerald-300'
                    : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-cyan-300'
                }`}
              >
                {handsFreeVoice ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={toggleVoice}
                title={
                  !speechSupported
                    ? 'Voice input (requires Edge or Chrome)'
                    : isListening
                    ? 'Stop listening'
                    : 'Voice command (speak in English or Hindi)'
                }
                aria-label={isListening ? 'Stop listening' : 'Voice command'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
                  isListening
                    ? 'animate-pulse bg-rose-500/20 text-rose-500 ring-1 ring-rose-500/50'
                    : 'bg-cyan-500/15 text-cyan-600 hover:bg-cyan-500/25 dark:text-cyan-300'
                }`}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>

              <button
                type="submit"
                disabled={isLoading || (!input.trim() && attachments.length === 0)}
                aria-label="Send message"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-30 dark:bg-cyan-400 dark:text-slate-950 dark:hover:bg-cyan-300"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
