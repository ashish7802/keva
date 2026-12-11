'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Cpu,
  ExternalLink,
  FileText,
  Mic,
  MicOff,
  Newspaper,
  Slash,
} from 'lucide-react';

type CommandInputProps = {
  isLoading: boolean;
  autoOpenTabs: boolean;
  onToggleAutoOpen: (next: boolean) => void;
  onSendMessage: (text: string) => void;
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
    command: '/news',
    label: 'Live News Briefing',
    description: 'Fetch grounded headlines and source links',
    template: 'Aaj ki top tech & AI news batao',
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

export function CommandInput({
  isLoading,
  autoOpenTabs,
  onToggleAutoOpen,
  onSendMessage,
}: CommandInputProps) {
  const [input, setInput] = useState('');
  const [slashIndex, setSlashIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  // Listen for Ctrl+K focus event
  useEffect(() => {
    function handleFocusEvent() {
      textareaRef.current?.focus();
    }
    window.addEventListener('kova:focus-input', handleFocusEvent);
    return () => window.removeEventListener('kova:focus-input', handleFocusEvent);
  }, []);

  // Auto-resize textarea height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  const showSlashMenu =
    input.startsWith('/') && !input.includes(' ') && input.length <= 10;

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
    setInput('');
    onSendMessage(trimmed);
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
    <div className="border-t border-zinc-200 bg-[#FAFAFA] px-4 pt-2 pb-4 sm:px-6">
      <div className="relative mx-auto max-w-3xl">
        {/* Slash Command Popup Menu */}
        {showSlashMenu && filteredSlash.length > 0 && (
          <div className="absolute right-0 bottom-full left-0 z-20 mb-2 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
            <div className="flex items-center gap-1.5 border-b border-zinc-100 bg-zinc-50 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              <Slash className="h-3 w-3" />
              <span>Slash Commands</span>
            </div>
            <div className="p-1.5">
              {filteredSlash.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === slashIndex;
                return (
                  <button
                    key={item.command}
                    type="button"
                    onClick={() => applySlashCommand(item)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                      active ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-700 hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 text-zinc-500" />
                      <div>
                        <p className="font-medium text-zinc-900">{item.label}</p>
                        <p className="text-[11px] text-zinc-500">{item.description}</p>
                      </div>
                    </div>
                    <span className="rounded-md bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700">
                      {item.command}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Floating Command Card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-zinc-200 bg-white p-2.5 shadow-sm transition focus-within:border-zinc-400 focus-within:ring-4 focus-within:ring-zinc-900/5"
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
            placeholder="Ask Kova anything, or type / for commands..."
            className="max-h-36 w-full resize-none bg-transparent px-2 py-1 text-sm text-zinc-900 placeholder-zinc-400 outline-none"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2">
            {/* Pill Toggle Switch */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={autoOpenTabs}
                onClick={() => onToggleAutoOpen(!autoOpenTabs)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  autoOpenTabs ? 'bg-zinc-900' : 'bg-zinc-200'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-2xs transition-transform ${
                    autoOpenTabs ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
              <span className="text-xs text-zinc-600">Auto-open news tabs</span>
            </div>

            {/* Right Action Buttons */}
            <div className="flex items-center gap-1.5">
              <span className="hidden font-mono text-[10px] text-zinc-400 sm:inline">
                Ctrl+K · / commands
              </span>

              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  title={isListening ? 'Stop voice input' : 'Voice input'}
                  aria-label={isListening ? 'Stop voice input' : 'Voice input'}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition ${
                    isListening
                      ? 'border-rose-300 bg-rose-50 text-rose-600 animate-pulse'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-35"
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
