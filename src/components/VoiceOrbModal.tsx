import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2, X } from "lucide-react";
import { ChatMessage, Language, Persona } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { requestHavynChat } from "../utils/api";

interface SpeechRecEvent {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
      isFinal: boolean;
    };
    length: number;
  };
}

interface SpeechRecInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface VoiceOrbModalProps {
  open: boolean;
  apiKey: string;
  language: Language;
  persona: Persona;
  liveWeb: boolean;
  remoteSystemNote?: string;
  dailyLimitReached?: boolean;
  dailyLimit?: number;
  messages: ChatMessage[];
  onClose: () => void;
  onAppendVoiceTurn: (userText: string, assistantText: string) => void;
  onMessageSent?: () => void;
}

function stripForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " Code block ready on screen. ")
    .replace(/[#*`_~>|]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}

export function VoiceOrbModal({
  open,
  apiKey,
  language,
  persona,
  liveWeb,
  remoteSystemNote,
  dailyLimitReached = false,
  dailyLimit = 0,
  messages,
  onClose,
  onAppendVoiceTurn,
  onMessageSent,
}: VoiceOrbModalProps) {
  const t = getStrings(language);
  const [voiceLang, setVoiceLang] = useState<"en-US" | "bn-BD">(language === "bn" ? "bn-BD" : "en-US");
  const [status, setStatus] = useState<"idle" | "listening" | "thinking" | "speaking">("idle");
  const [transcript, setTranscript] = useState("");
  const [replyPreview, setReplyPreview] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recRef = useRef<SpeechRecInstance | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeRef = useRef(open);

  useEffect(() => {
    setVoiceLang(language === "bn" ? "bn-BD" : "en-US");
  }, [language]);

  const stopAll = useCallback(() => {
    try {
      recRef.current?.abort();
    } catch {
      // Ignore stop errors
    }
    recRef.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setStatus("idle");
  }, []);

  useEffect(() => {
    activeRef.current = open;
    if (!open) {
      stopAll();
      setTranscript("");
      setReplyPreview("");
      setErrorMsg(null);
    }
    return () => {
      stopAll();
    };
  }, [open, stopAll]);

  const speakText = useCallback(
    (rawText: string) => {
      if (!activeRef.current || typeof window === "undefined" || !("speechSynthesis" in window)) {
        setStatus("idle");
        return;
      }
      const clean = stripForSpeech(rawText);
      if (!clean) {
        setStatus("idle");
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = voiceLang;
      utterance.rate = voiceLang === "bn-BD" ? 0.96 : 1.0;

      const voices = window.speechSynthesis.getVoices();
      const matched = voices.find((v) => v.lang.toLowerCase().startsWith(voiceLang.slice(0, 2).toLowerCase()));
      if (matched) utterance.voice = matched;

      utterance.onstart = () => setStatus("speaking");
      utterance.onend = () => {
        if (activeRef.current) setStatus("idle");
      };
      utterance.onerror = () => {
        if (activeRef.current) setStatus("idle");
      };
      window.speechSynthesis.speak(utterance);
    },
    [voiceLang]
  );

  const sendVoicePrompt = useCallback(
    async (spokenText: string) => {
      if (!spokenText.trim() || !activeRef.current) return;
      if (dailyLimitReached && dailyLimit > 0) {
        setErrorMsg(
          voiceLang === "bn-BD"
            ? `আজকের মেসেজ সীমা (${dailyLimit}) পূর্ণ হয়েছে। আগামীকাল আবার চেষ্টা করুন।`
            : `Daily message limit (${dailyLimit}) reached for today. Please try again tomorrow.`
        );
        setStatus("idle");
        return;
      }
      setStatus("thinking");
      setReplyPreview("");
      setErrorMsg(null);

      const userMsg: ChatMessage = {
        id: `v_u_${Date.now()}`,
        role: "user",
        text: spokenText.trim(),
        createdAt: Date.now(),
      };

      const controller = new AbortController();
      abortRef.current = controller;

      let handoffToSpeech = false;
      try {
        const result = await requestHavynChat({
          apiKey,
          messages: [...messages.slice(-12), userMsg],
          persona,
          mode: "chat",
          liveWeb,
          language: voiceLang === "bn-BD" ? "bn" : "en",
          remoteSystemNote,
          signal: controller.signal,
        });

        if (!activeRef.current) return;

        if (!result.ok) {
          if (result.code !== "aborted") {
            setErrorMsg(result.message);
          }
          return;
        }

        onMessageSent?.();
        setReplyPreview(result.text);
        onAppendVoiceTurn(spokenText.trim(), result.text);
        handoffToSpeech = true;
        speakText(result.text);
      } catch {
        if (activeRef.current && !controller.signal.aborted) {
          setErrorMsg(
            voiceLang === "bn-BD"
              ? "Havyn AI নিউরাল কোর সাময়িকভাবে ব্যস্ত আছে। আবার চেষ্টা করুন।"
              : "Havyn AI Neural Core is temporarily busy. Please try again."
          );
        }
      } finally {
        if (activeRef.current && !handoffToSpeech) {
          setStatus("idle");
        }
      }
    },
    [
      apiKey,
      dailyLimit,
      dailyLimitReached,
      liveWeb,
      messages,
      onAppendVoiceTurn,
      onMessageSent,
      persona,
      remoteSystemNote,
      speakText,
      voiceLang,
    ]
  );

  const startListening = () => {
    setErrorMsg(null);
    if (status === "listening" || status === "speaking" || status === "thinking") {
      stopAll();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      setErrorMsg(t.voiceUnsupported);
      return;
    }

    const rec = new RecCtor();
    rec.lang = voiceLang;
    rec.continuous = false;
    rec.interimResults = true;
    recRef.current = rec;

    let finalText = "";
    setTranscript("");
    setStatus("listening");

    rec.onresult = (e: SpeechRecEvent) => {
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          finalText += res[0].transcript;
        } else {
          interim += res[0].transcript;
        }
      }
      setTranscript((finalText || interim).trim());
    };

    rec.onerror = (e) => {
      if (e.error !== "aborted") {
        setStatus("idle");
      }
    };

    rec.onend = () => {
      recRef.current = null;
      if (activeRef.current && finalText.trim()) {
        void sendVoicePrompt(finalText.trim());
      } else if (activeRef.current) {
        setStatus((prev) => (prev === "listening" ? "idle" : prev));
      }
    };

    try {
      rec.start();
    } catch {
      setErrorMsg(t.voiceUnsupported);
      setStatus("idle");
    }
  };

  if (!open) return null;

  const statusLabel =
    status === "listening"
      ? t.voiceListening
      : status === "thinking"
      ? t.voiceThinking
      : status === "speaking"
      ? t.voiceSpeaking
      : t.voiceTapToSpeak;

  const bars = [0.45, 0.72, 1.0, 0.65, 0.9, 0.55, 0.8];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between p-6 sm:p-10"
      role="dialog"
      aria-modal="true"
      aria-label={t.voiceMode}
    >
      <div className="absolute inset-0 bg-[#05060B]/88 backdrop-blur-2xl" />

      {/* Top row: language switch & close */}
      <div className="relative z-10 flex w-full max-w-2xl items-center justify-between">
        <div className="inline-flex items-center gap-1 rounded-2xl border border-white/15 bg-white/[0.06] p-1">
          <button
            type="button"
            onClick={() => setVoiceLang("bn-BD")}
            className={`min-h-[36px] rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              voiceLang === "bn-BD" ? "bg-white text-[#090A0F]" : "text-slate-300 hover:text-white"
            }`}
          >
            {t.voiceLangBn}
          </button>
          <button
            type="button"
            onClick={() => setVoiceLang("en-US")}
            className={`min-h-[36px] rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              voiceLang === "en-US" ? "bg-white text-[#090A0F]" : "text-slate-300 hover:text-white"
            }`}
          >
            {t.voiceLangEn}
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t.voiceEnd}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.07] text-white transition-colors hover:bg-white/[0.15]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Center glowing animated orb + soundwave */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <button
          type="button"
          onClick={startListening}
          aria-label={statusLabel}
          className="group relative flex h-44 w-44 sm:h-52 sm:w-52 items-center justify-center rounded-full transition-transform duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          {/* Outer diffused glow */}
          <span
            className={`absolute inset-0 rounded-full blur-2xl transition-opacity duration-500 ${
              status === "listening"
                ? "bg-sky-300/35 opacity-100 animate-orb-breathe"
                : status === "speaking"
                ? "bg-indigo-200/35 opacity-100 animate-orb-breathe"
                : status === "thinking"
                ? "bg-slate-200/28 opacity-90 animate-orb-breathe"
                : "bg-white/12 opacity-60"
            }`}
          />
          {/* Frosted liquid glass sphere */}
          <span className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-full border border-white/30 bg-gradient-to-br from-white/22 via-white/8 to-white/4 shadow-[inset_0_2px_20px_rgba(255,255,255,0.28),0_24px_60px_-10px_rgba(0,0,0,0.8)] backdrop-blur-xl">
            {status === "idle" ? (
              <Mic className="h-10 w-10 text-white transition-transform duration-200 group-hover:scale-110" />
            ) : (
              <div className="flex h-12 items-center gap-1.5" aria-hidden="true">
                {bars.map((scale, i) => (
                  <span
                    key={i}
                    className="voice-bar w-1.5 rounded-full bg-white"
                    style={{
                      height: `${Math.round(scale * 44)}px`,
                      animationDelay: `${i * 110}ms`,
                      animationDuration: status === "thinking" ? "1.6s" : "0.95s",
                    }}
                  />
                ))}
              </div>
            )}
          </span>
        </button>

        <div className="mt-7 flex items-center gap-2 text-base font-medium text-white">
          {status === "speaking" && <Volume2 className="h-4 w-4 text-sky-200" />}
          <span>{statusLabel}</span>
        </div>

        <div className="mt-4 max-w-lg min-h-[72px] px-4">
          {transcript && (
            <p className="text-sm text-slate-300">“{transcript}”</p>
          )}
          {replyPreview && (
            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-white/90">
              {stripForSpeech(replyPreview)}
            </p>
          )}
          {errorMsg && (
            <p className="mt-2 text-xs text-rose-300">{errorMsg}</p>
          )}
        </div>
      </div>

      {/* Bottom close pill */}
      <button
        type="button"
        onClick={onClose}
        className="relative z-10 inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] px-6 text-sm font-medium text-white transition-colors hover:bg-white/[0.15]"
      >
        <MicOff className="h-4 w-4" />
        <span>{t.voiceEnd}</span>
      </button>
    </div>
  );
}
