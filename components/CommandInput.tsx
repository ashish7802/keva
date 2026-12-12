'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  ArrowUp,
  BookOpen,
  ClipboardCheck,
  Cpu,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe,
  HelpCircle,
  Mic,
  MicOff,
  Newspaper,
  Paperclip,
  Slash,
  X,
} from 'lucide-react';

type CommandInputProps = {
  isLoading: boolean;
  forceSearch: boolean;
  onToggleForceSearch: () => void;
  onSendMessage: (text: string, attachedContext?: string) => void;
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
    command: '/lesson',
    label: 'Lesson Plan Prompt',
    description: 'Draft a paced classroom lesson plan in chat',
    template: 'Create a 45-minute Grade 9 lesson plan with objectives and activities on: ',
    icon: BookOpen,
  },
  {
    command: '/quiz',
    label: 'Classroom Quiz',
    description: 'Generate MCQs with answer key and explanations',
    template: 'Create a 5-question multiple-choice quiz with answer key on: ',
    icon: HelpCircle,
  },
  {
    command: '/rubric',
    label: 'Grading Rubric',
    description: 'Build a 4-level assessment table in Markdown',
    template: 'Create a 4-level grading rubric table (Exemplary to Beginning) for: ',
    icon: FileSpreadsheet,
  },
  {
    command: '/grade',
    label: 'Evaluate Student Answer',
    description: 'Score and provide constructive feedback',
    template: 'Grade this student answer out of 10 with strengths, improvements, and feedback: ',
    icon: ClipboardCheck,
  },
  {
    command: '/news',
    label: 'Live News Briefing',
    description: 'Fetch grounded headlines and verified links',
    template: 'Aaj ki top tech, AI & education news batao',
    icon: Newspaper,
  },
  {
    command: '/stats',
    label: 'PC System Stats',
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
    command: '/open',
    label: 'Open Local App',
    description: 'Launch VS Code, Chrome, Terminal, or Notepad',
    template: 'Open ',
    icon: ExternalLink,
  },
];

type SpeechRecognitionInstance = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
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

export function CommandInput({
  isLoading,
  forceSearch,
  onToggleForceSearch,
  onSendMessage,
}: CommandInputProps) {
  const [input, setInput] = useState('');
  const [showContextBox, setShowContextBox] = useState(false);
  const [attachedContext, setAttachedContext] = useState('');
  const [slashIndex, setSlashIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const speechSupported = useSyncExternalStore(
    emptySubscribe,
    getSpeechSupportSnapshot,
    () => false
  );
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  function toggleVoice() {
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
    if (!SpeechCtor) return;

    const recognition = new SpeechCtor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-IN';

    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        parts.push(event.results[i][0].transcript);
      }
      setInput(parts.join(' ').trim());
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    const ctx = attachedContext.trim();
    setInput('');
    setAttachedContext('');
    setShowContextBox(false);
    onSendMessage(trimmed, ctx || undefined);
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
    <div className="no-print border-t border-slate-200 bg-[#F5F6F8] px-4 pt-3 pb-4 sm:px-6 dark:border-slate-800 dark:bg-[#0B0F17]">
      <div className="relative mx-auto max-w-3xl">
        {/* Slash Command Popup */}
        {showSlashMenu && filteredSlash.length > 0 && (
          <div className="absolute right-0 bottom-full left-0 z-20 mb-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-3.5 py-2 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <Slash className="h-3.5 w-3.5" />
              <span>Quick Slash Commands</span>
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
                        ? 'bg-blue-50 text-blue-950 dark:bg-blue-950/60 dark:text-blue-100'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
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

        {/* Optional Attached Context Drawer */}
        {showContextBox && (
          <div className="mb-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="attached-context-textarea"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Reference Context (Student essay, notes, or code snippet)
              </label>
              <button
                type="button"
                onClick={() => {
                  setAttachedContext('');
                  setShowContextBox(false);
                }}
                aria-label="Remove context"
                className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <textarea
              id="attached-context-textarea"
              rows={3}
              value={attachedContext}
              onChange={(e) => setAttachedContext(e.target.value)}
              placeholder="Paste passage, student work, or code here to attach with your message..."
              className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        )}

        {/* Floating Command Composer */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs transition focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-600/10 dark:border-slate-700 dark:bg-slate-900 dark:focus-within:border-blue-500"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setSlashIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ask Kova anything, or type / for teacher & system commands..."
            aria-label="Command prompt input"
            className="max-h-36 w-full resize-none bg-transparent px-2 py-1 text-sm text-slate-900 placeholder-slate-400 outline-none dark:text-slate-100"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
            {/* Left Functional Toggles */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleForceSearch}
                aria-pressed={forceSearch}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  forceSearch
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Web Search</span>
              </button>

              <button
                type="button"
                onClick={() => setShowContextBox((v) => !v)}
                aria-pressed={showContextBox || Boolean(attachedContext.trim())}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  showContextBox || attachedContext.trim()
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Paperclip className="h-3.5 w-3.5" />
                <span>
                  {attachedContext.trim() ? 'Context Attached' : 'Attach Context'}
                </span>
              </button>
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-1.5">
              <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">
                / commands
              </span>

              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  title={isListening ? 'Stop voice input' : 'Voice input'}
                  aria-label={isListening ? 'Stop voice input' : 'Voice input'}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                    isListening
                      ? 'border-rose-400 bg-rose-50 text-rose-600 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {isListening ? (
                    <MicOff className="h-3.5 w-3.5" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" />
                  )}
                </button>
              )}

              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                aria-label="Send message"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-35"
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
