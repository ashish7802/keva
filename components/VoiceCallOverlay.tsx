'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Sparkles,
  VolumeX,
} from 'lucide-react';
import type { DetectedLanguage, VoiceLanguageMode } from '@/lib/types';

type VoiceCallOverlayProps = {
  open: boolean;
  initialLang: VoiceLanguageMode;
  onClose: () => void;
  onExecuteTurn: (text: string) => Promise<{
    reply: string;
    detectedLanguage?: DetectedLanguage;
  } | null>;
};

type CallPhase = 'listening' | 'thinking' | 'speaking' | 'muted' | 'error';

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

export function VoiceCallOverlay({
  open,
  initialLang,
  onClose,
  onExecuteTurn,
}: VoiceCallOverlayProps) {
  const [phase, setPhase] = useState<CallPhase>('listening');
  const [lang, setLang] = useState<'en-IN' | 'hi-IN'>(
    initialLang === 'hi-IN' ? 'hi-IN' : 'en-IN'
  );
  const [muted, setMuted] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [lastReply, setLastReply] = useState(
    'Kova Voice Call connected. Speak anytime — I can chat, search, or run PC tasks.'
  );
  const [callSeconds, setCallSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openRef = useRef(open);
  const mutedRef = useRef(muted);
  const langRef = useRef(lang);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const busyRef = useRef(false);
  const startListeningRef = useRef<() => void>(() => {});

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const stopAllAudioAndMic = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const startListening = useCallback(() => {
    if (!openRef.current || mutedRef.current || busyRef.current) return;

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setPhase('error');
      setErrorMsg('Live Voice Call requires Microsoft Edge or Google Chrome.');
      return;
    }

    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }

    const recognition = new SpeechCtor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = langRef.current;

    let finalTranscript = '';

    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        parts.push(event.results[i][0].transcript);
      }
      finalTranscript = parts.join(' ').trim();
      setLiveTranscript(finalTranscript);
    };

    recognition.onerror = (ev) => {
      if (!openRef.current) return;
      if (ev?.error === 'not-allowed') {
        setPhase('error');
        setErrorMsg('Microphone permission denied. Allow mic access and reopen call.');
        return;
      }
      if (ev?.error === 'no-speech' || ev?.error === 'aborted') {
        return;
      }
    };

    recognition.onend = () => {
      if (!openRef.current || mutedRef.current || busyRef.current) return;
      const spoken = finalTranscript.trim();
      if (!spoken) {
        // Re-arm listening seamlessly while in active call
        setTimeout(() => {
          if (openRef.current && !mutedRef.current && !busyRef.current) {
            startListeningRef.current();
          }
        }, 250);
        return;
      }

      busyRef.current = true;
      setPhase('thinking');
      setLiveTranscript(spoken);

      void onExecuteTurn(spoken).then((result) => {
        if (!openRef.current) {
          busyRef.current = false;
          return;
        }
        const replyText = result?.reply?.trim() || 'Done.';
        setLastReply(replyText);

        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const cleanSpeech = replyText
            .replace(/```[\s\S]*?```/g, ' code block ready in chat ')
            .replace(/[#*_`>|]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 600);

          const utter = new SpeechSynthesisUtterance(cleanSpeech);
          const hasDevanagari = /[\u0900-\u097F]/.test(cleanSpeech);
          utter.lang =
            hasDevanagari ||
            result?.detectedLanguage === 'hi' ||
            langRef.current === 'hi-IN'
              ? 'hi-IN'
              : 'en-IN';
          utter.rate = 1.03;

          setPhase('speaking');
          utter.onend = () => {
            busyRef.current = false;
            setLiveTranscript('');
            if (openRef.current && !mutedRef.current) {
              setPhase('listening');
              startListeningRef.current();
            } else if (mutedRef.current) {
              setPhase('muted');
            }
          };
          utter.onerror = () => {
            busyRef.current = false;
            setLiveTranscript('');
            if (openRef.current && !mutedRef.current) {
              setPhase('listening');
              startListeningRef.current();
            }
          };
          window.speechSynthesis.speak(utter);
        } else {
          busyRef.current = false;
          setLiveTranscript('');
          setPhase('listening');
          startListeningRef.current();
        }
      });
    };

    recognitionRef.current = recognition;
    setPhase('listening');
    try {
      recognition.start();
    } catch {
      // ignore rapid restart errors
    }
  }, [onExecuteTurn]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  useEffect(() => {
    if (!open) {
      stopAllAudioAndMic();
      busyRef.current = false;
      return;
    }

    const resetFrame = window.requestAnimationFrame(() => {
      setCallSeconds(0);
      setMuted(false);
      mutedRef.current = false;
      setErrorMsg(null);
      setLiveTranscript('');
      startListening();
    });

    const timer = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);

    return () => {
      window.cancelAnimationFrame(resetFrame);
      window.clearInterval(timer);
      stopAllAudioAndMic();
    };
  }, [open, startListening, stopAllAudioAndMic]);

  if (!open) return null;

  const mins = String(Math.floor(callSeconds / 60)).padStart(2, '0');
  const secs = String(callSeconds % 60).padStart(2, '0');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kova Live Voice Call"
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-slate-950/95 px-6 py-8 text-white backdrop-blur-xl"
    >
      {/* Top Call Bar */}
      <div className="flex w-full max-w-xl items-center justify-between">
        <div className="flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
          <Radio className="h-3.5 w-3.5 animate-pulse" />
          <span>KOVA VOICE CALL</span>
          <span className="font-mono text-cyan-200/80">
            {mins}:{secs}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setLang((l) => (l === 'en-IN' ? 'hi-IN' : 'en-IN'))}
          className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 font-mono text-xs text-slate-200 transition hover:border-cyan-500/50"
        >
          Lang: {lang === 'hi-IN' ? 'Hindi (HI)' : 'English (EN)'}
        </button>
      </div>

      {/* Center JARVIS Orb + Live Captions */}
      <div className="flex max-w-lg flex-col items-center text-center">
        <div className="relative mb-8 flex h-40 w-40 items-center justify-center">
          <span
            className={`absolute inset-0 rounded-full transition-all duration-500 ${
              phase === 'listening'
                ? 'animate-ping bg-cyan-400/20 [animation-duration:2s]'
                : phase === 'speaking'
                ? 'animate-ping bg-emerald-400/25 [animation-duration:1.4s]'
                : phase === 'thinking'
                ? 'animate-spin border-2 border-dashed border-indigo-400/60'
                : 'bg-slate-800/40'
            }`}
          />
          <div
            className={`relative flex h-28 w-28 items-center justify-center rounded-full border transition-all duration-300 ${
              phase === 'listening'
                ? 'border-cyan-400/60 bg-slate-900 text-cyan-300 shadow-[0_0_50px_rgba(34,211,238,0.35)]'
                : phase === 'speaking'
                ? 'border-emerald-400/60 bg-slate-900 text-emerald-300 shadow-[0_0_50px_rgba(52,211,153,0.35)]'
                : phase === 'thinking'
                ? 'border-indigo-400/60 bg-slate-900 text-indigo-300 shadow-[0_0_40px_rgba(129,140,248,0.3)]'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            <Sparkles className="h-10 w-10" />
          </div>
        </div>

        <p className="font-mono text-xs uppercase tracking-widest text-cyan-400">
          {phase === 'listening'
            ? 'Listening — speak naturally'
            : phase === 'thinking'
            ? 'Executing & thinking...'
            : phase === 'speaking'
            ? 'Kova speaking...'
            : phase === 'muted'
            ? 'Microphone muted'
            : 'Voice unavailable'}
        </p>

        {errorMsg ? (
          <p className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2 text-xs text-rose-200">
            {errorMsg}
          </p>
        ) : (
          <>
            {liveTranscript && (
              <p className="mt-4 text-base font-medium text-white">
                &ldquo;{liveTranscript}&rdquo;
              </p>
            )}
            <p className="mt-3 line-clamp-4 text-xs leading-relaxed text-slate-400">
              {lastReply}
            </p>
          </>
        )}
      </div>

      {/* Bottom Call Controls */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => {
            const next = !muted;
            setMuted(next);
            mutedRef.current = next;
            if (next) {
              try {
                recognitionRef.current?.stop();
              } catch {
                // ignore
              }
              setPhase('muted');
            } else {
              startListening();
            }
          }}
          title={muted ? 'Unmute mic' : 'Mute mic'}
          aria-label={muted ? 'Unmute mic' : 'Mute mic'}
          className={`flex h-13 w-13 items-center justify-center rounded-full border transition ${
            muted
              ? 'border-amber-500/50 bg-amber-500/20 text-amber-300'
              : 'border-slate-700 bg-slate-900 text-white hover:bg-slate-800'
          }`}
        >
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        {phase === 'speaking' && (
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
              busyRef.current = false;
              setLiveTranscript('');
              if (!mutedRef.current) {
                startListening();
              }
            }}
            title="Interrupt speaking"
            aria-label="Interrupt speaking"
            className="flex h-13 w-13 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-200 transition hover:bg-slate-800"
          >
            <VolumeX className="h-5 w-5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            stopAllAudioAndMic();
            onClose();
          }}
          title="End Voice Call"
          aria-label="End Voice Call"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg shadow-rose-600/30 transition hover:bg-rose-500"
        >
          <PhoneOff className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
