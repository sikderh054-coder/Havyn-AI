import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Mic,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { Attachment, ChatMessage, Language } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { SUPPORTED_ACCEPT, processSelectedFile } from "../utils/files";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { HavynLogoMark } from "./HavynLogo";
import { NeuralThinking } from "./NeuralThinking";

interface ChatViewProps {
  messages: ChatMessage[];
  liveWeb: boolean;
  liveWebEnabled?: boolean;
  voiceModeEnabled?: boolean;
  language: Language;
  isStreaming: boolean;
  cooldownSeconds: number;
  onToggleLiveWeb: () => void;
  onSendMessage: (text: string, attachments: Attachment[]) => void;
  onStopStreaming: () => void;
  onRegenerate: (assistantMessageId: string) => void;
  onEditAndResend: (userMessageId: string, newText: string) => void;
  onOpenVoice: () => void;
  onOpenShareCard: (question: string, answer: string) => void;
}

export function ChatView({
  messages,
  liveWeb,
  liveWebEnabled = true,
  voiceModeEnabled = true,
  language,
  isStreaming,
  cooldownSeconds,
  onToggleLiveWeb,
  onSendMessage,
  onStopStreaming,
  onRegenerate,
  onEditAndResend,
  onOpenVoice,
  onOpenShareCard,
}: ChatViewProps) {
  const t = getStrings(language);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const plusMenuRef = useRef<HTMLDivElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prevStreamingRef = useRef(isStreaming);
  const prevCountRef = useRef(messages.length);

  // Clean up TTS speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Close + popup menu on outside click or Escape
  useEffect(() => {
    if (!plusMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setPlusMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPlusMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [plusMenuOpen]);

  // Smart scroll: follow bottom when sending a prompt, scroll smoothly to TOP of AI response when finished
  useEffect(() => {
    const wasStreaming = prevStreamingRef.current;
    const prevCount = prevCountRef.current;
    prevStreamingRef.current = isStreaming;
    prevCountRef.current = messages.length;

    const lastMsg = messages[messages.length - 1];
    if (!lastMsg) return;

    if (wasStreaming && !isStreaming && lastMsg.role === "assistant") {
      const targetEl = messageRefs.current[lastMsg.id];
      if (targetEl) {
        window.requestAnimationFrame(() => {
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        return;
      }
    }

    if (
      messages.length > prevCount &&
      (lastMsg.role === "user" || (lastMsg.role === "assistant" && !lastMsg.text))
    ) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, isStreaming]);

  const handleToggleSpeak = (id: string, rawText: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = rawText
      .replace(/```[\s\S]*?```/g, " Code snippet on screen. ")
      .replace(/[#*`_~>|]/g, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .trim();
    if (!plain) return;

    const isBn = /[\u0980-\u09FF]/.test(plain);
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.lang = isBn ? "bn-BD" : "en-US";
    utterance.rate = isBn ? 0.96 : 1.0;

    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(isBn ? "bn" : "en"));
    if (match) utterance.voice = match;

    utterance.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
    utterance.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur));
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFileError(null);
    const added: Attachment[] = [];
    for (const file of Array.from(files).slice(0, 5)) {
      const res = await processSelectedFile(file);
      if (res.error) {
        setFileError(res.error);
      } else if (res.attachment) {
        added.push(res.attachment);
      }
    }
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 5));
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSend = () => {
    if (isStreaming || cooldownSeconds > 0) return;
    const trimmed = input.trim();
    if (!trimmed && attachments.length === 0) return;
    setPlusMenuOpen(false);
    onSendMessage(trimmed, attachments);
    setInput("");
    setAttachments([]);
    setFileError(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const findPreviousQuestion = (assistantIndex: number): string => {
    for (let i = assistantIndex - 1; i >= 0; i--) {
      if (messages[i].role === "user") return messages[i].text;
    }
    return "";
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Scrollable Spacious Conversation Canvas */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 havyn-scroll">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-7 pb-8 pt-4">
          {messages.length === 0 ? (
            <div className="flex min-h-[54vh] flex-col items-center justify-center px-4 text-center">
              <HavynLogoMark size="lg" className="mb-6" />
              <h1
                className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: "balance" }}
              >
                {t.chatGreetingTitle}
              </h1>
              <p className="mt-3 max-w-[44ch] text-sm sm:text-[15px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t.chatGreetingSub}
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === "user";
              const isLast = idx === messages.length - 1;

              if (isUser) {
                return (
                  <div key={msg.id} className="group flex flex-col items-end gap-1.5 animate-panel-in">
                    {editingId === msg.id ? (
                      <div className="w-full max-w-[88%] rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-sm dark:border-white/10 dark:bg-[#191B21]">
                        <textarea
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          rows={3}
                          className="w-full resize-none rounded-xl bg-slate-100/80 px-3 py-2 text-sm text-slate-900 focus:outline-none dark:bg-black/30 dark:text-white"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[34px] rounded-full px-3.5 text-xs font-medium text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const cleaned = editingText.trim();
                              if (cleaned) {
                                onEditAndResend(msg.id, cleaned);
                              }
                              setEditingId(null);
                            }}
                            className="min-h-[34px] rounded-full bg-slate-950 px-4 text-xs font-semibold text-white dark:bg-white dark:text-[#0E0F12]"
                          >
                            {t.saveEdit}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap justify-end gap-2 max-w-[85%]">
                            {msg.attachments.map((att) =>
                              att.previewUrl ? (
                                <img
                                  key={att.id}
                                  src={att.previewUrl}
                                  alt={att.name}
                                  className="h-24 w-24 rounded-2xl object-cover"
                                />
                              ) : (
                                <div
                                  key={att.id}
                                  className="inline-flex items-center gap-2 rounded-2xl bg-slate-900/[0.06] px-3 py-2 text-xs text-slate-700 dark:bg-[#22242B] dark:text-slate-200"
                                >
                                  <FileText className="h-3.5 w-3.5 shrink-0" />
                                  <span className="max-w-[160px] truncate">{att.name}</span>
                                </div>
                              )
                            )}
                          </div>
                        )}
                        {msg.text && (
                          <div className="max-w-[85%] rounded-[24px] rounded-br-md bg-slate-900/[0.065] px-4 py-2.5 text-[15px] leading-relaxed text-slate-900 dark:bg-[#22242B] dark:text-slate-100 whitespace-pre-wrap">
                            {msg.text}
                          </div>
                        )}
                        {!isStreaming && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(msg.id);
                              setEditingText(msg.text);
                            }}
                            className="inline-flex min-h-[26px] items-center gap-1 rounded-full px-2 text-[11px] text-slate-400 opacity-75 transition-opacity hover:text-slate-800 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 dark:text-slate-500 dark:hover:text-slate-200"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>{t.edit}</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                );
              }

              // Borderless Gemini-style AI response directly on background
              const isActiveStream = isStreaming && isLast;
              return (
                <div
                  key={msg.id}
                  ref={(el) => {
                    messageRefs.current[msg.id] = el;
                  }}
                  className="animate-panel-in scroll-mt-4"
                >
                  <div className="flex items-start gap-3.5">
                    <HavynLogoMark size="sm" className="mt-0.5 shrink-0" />

                    <div className="min-w-0 flex-1 space-y-2.5">
                      {isActiveStream && !msg.text ? (
                        <NeuralThinking label={t.thinkingText} />
                      ) : msg.text ? (
                        msg.error ? (
                          <div className="space-y-3 rounded-2xl bg-rose-500/[0.08] px-4 py-3.5 text-rose-800 dark:text-rose-200">
                            <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                            <button
                              type="button"
                              onClick={() => onRegenerate(msg.id)}
                              disabled={cooldownSeconds > 0 || isStreaming}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-rose-600 px-4 text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>{t.retry}</span>
                            </button>
                          </div>
                        ) : (
                          <div className="transition-opacity duration-200">
                            <MarkdownRenderer content={msg.text} />
                          </div>
                        )
                      ) : (
                        <div className="space-y-3 rounded-2xl bg-rose-500/[0.08] px-4 py-3.5">
                          <p className="text-sm leading-relaxed text-rose-700 dark:text-rose-300">
                            No response text was received. Please tap Retry to try again.
                          </p>
                          <button
                            type="button"
                            onClick={() => onRegenerate(msg.id)}
                            disabled={cooldownSeconds > 0 || isStreaming}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-rose-600 px-4 text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>{t.retry}</span>
                          </button>
                        </div>
                      )}

                      {/* Grounded Live Web & News sources */}
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="pt-2">
                          <div className="mb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                            {t.sources}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {msg.citations.slice(0, 6).map((c, ci) => {
                              let host = c.url;
                              try {
                                host = new URL(c.url).hostname.replace(/^www\./, "");
                              } catch {
                                // keep raw
                              }
                              return (
                                <a
                                  key={`${c.url}_${ci}`}
                                  href={c.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex max-w-[230px] items-center gap-1.5 rounded-full bg-slate-900/[0.05] px-3 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12]"
                                >
                                  <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                                  <span className="truncate">{c.title || host}</span>
                                </a>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Subtle Monochrome Icon Action Row */}
                      {msg.text && !msg.error && !isActiveStream && (
                        <div className="flex items-center gap-1 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.text)}
                            title={copiedId === msg.id ? t.copied : t.copy}
                            aria-label={copiedId === msg.id ? t.copied : t.copy}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-900/[0.06] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                          >
                            {copiedId === msg.id ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleSpeak(msg.id, msg.text)}
                            title={speakingId === msg.id ? t.stopListen : t.listen}
                            aria-label={speakingId === msg.id ? t.stopListen : t.listen}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                              speakingId === msg.id
                                ? "bg-slate-900/[0.08] text-slate-950 dark:bg-white/[0.14] dark:text-white"
                                : "text-slate-500 hover:bg-slate-900/[0.06] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                            }`}
                          >
                            {speakingId === msg.id ? (
                              <Square className="h-3 w-3 fill-current" />
                            ) : (
                              <Volume2 className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onRegenerate(msg.id)}
                            title={t.regenerate}
                            aria-label={t.regenerate}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-900/[0.06] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenShareCard(findPreviousQuestion(idx), msg.text)}
                            title={t.shareCard}
                            aria-label={t.shareCard}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-900/[0.06] hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={scrollEndRef} />
        </div>
      </div>

      {/* Sleek Floating Pill Composer Bar */}
      <div className="shrink-0 px-3 sm:px-6 pt-1 pb-safe">
        <div className="mx-auto w-full max-w-3xl space-y-2">
          {fileError && (
            <div className="rounded-2xl bg-rose-500/10 px-4 py-2 text-xs text-rose-700 dark:text-rose-200">
              {fileError}
            </div>
          )}

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-1">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="relative flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-1.5 pr-2.5 shadow-sm dark:border-white/[0.08] dark:bg-[#1A1C23]"
                >
                  {att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-9 w-9 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/6 dark:bg-white/10">
                      <FileText className="h-4 w-4" />
                    </span>
                  )}
                  <span className="max-w-[130px] truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                    {att.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                    aria-label="Remove attachment"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/10 text-slate-700 hover:bg-slate-900/20 dark:bg-white/15 dark:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="relative flex items-end gap-1.5 rounded-[28px] border border-slate-200/90 bg-white px-2 py-1.5 shadow-[0_8px_30px_-10px_rgba(15,23,42,0.12)] transition-colors dark:border-white/[0.07] dark:bg-[#191B21] dark:shadow-[0_14px_38px_-12px_rgba(0,0,0,0.65)]">
            <input
              ref={fileInputRef}
              type="file"
              accept={SUPPORTED_ACCEPT}
              multiple
              className="hidden"
              onChange={(e) => void handleFiles(e.target.files)}
            />

            {/* Left (+) Trigger & Popup Menu */}
            <div ref={plusMenuRef} className="relative flex items-center gap-1 shrink-0 pb-0.5">
              <button
                type="button"
                onClick={() => setPlusMenuOpen((o) => !o)}
                aria-expanded={plusMenuOpen}
                aria-label="More input options"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                  plusMenuOpen
                    ? "bg-slate-900/10 text-slate-950 dark:bg-white/[0.14] dark:text-white"
                    : "text-slate-600 hover:bg-slate-900/[0.06] hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white"
                }`}
              >
                <Plus className={`h-5 w-5 transition-transform duration-150 ${plusMenuOpen ? "rotate-45" : ""}`} />
              </button>

              {liveWeb && liveWebEnabled && (
                <button
                  type="button"
                  onClick={onToggleLiveWeb}
                  title={t.liveWebOn}
                  aria-label={t.liveWebOn}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-indigo-500/12 px-2.5 text-[11px] font-medium text-indigo-700 transition-colors hover:bg-indigo-500/20 dark:bg-indigo-400/15 dark:text-indigo-200 dark:hover:bg-indigo-400/25"
                >
                  <Globe className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{t.liveWeb}</span>
                </button>
              )}

              {plusMenuOpen && (
                <div
                  role="menu"
                  className="animate-panel-in absolute bottom-full left-0 z-40 mb-3 w-56 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl dark:border-white/[0.09] dark:bg-[#1E2027]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPlusMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-left text-xs font-medium text-slate-800 transition-colors hover:bg-slate-900/[0.05] dark:text-slate-100 dark:hover:bg-white/[0.07]"
                  >
                    <Paperclip className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                    <span>{t.uploadFileOption}</span>
                  </button>

                  {liveWebEnabled && (
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={liveWeb}
                      onClick={() => {
                        onToggleLiveWeb();
                        setPlusMenuOpen(false);
                      }}
                      className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-xs font-medium text-slate-800 transition-colors hover:bg-slate-900/[0.05] dark:text-slate-100 dark:hover:bg-white/[0.07]"
                    >
                      <span className="inline-flex items-center gap-3">
                        <Globe
                          className={`h-4 w-4 shrink-0 ${
                            liveWeb
                              ? "text-indigo-600 dark:text-indigo-300"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        />
                        <span>{t.liveWebOption}</span>
                      </span>
                      {liveWeb && <Check className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Center Input */}
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t.inputPlaceholder}
              rows={1}
              className="max-h-[140px] min-h-[42px] flex-1 resize-none bg-transparent px-1.5 py-2 text-[15px] leading-6 text-slate-950 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-slate-500 havyn-scroll"
            />

            {/* Right Mic & Send / Stop */}
            <div className="flex items-center gap-1 shrink-0 pb-0.5">
              {voiceModeEnabled && (
                <button
                  type="button"
                  onClick={onOpenVoice}
                  title={t.voiceMode}
                  aria-label={t.voiceMode}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-900/[0.06] hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white"
                >
                  <Mic className="h-[18px] w-[18px]" />
                </button>
              )}

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStreaming}
                  aria-label={t.stop}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-950 text-white transition-transform active:scale-95 dark:bg-white dark:text-[#0E0F12]"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={cooldownSeconds > 0 || (!input.trim() && attachments.length === 0)}
                  aria-label={t.send}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-950 text-white transition-transform hover:scale-[1.03] active:scale-95 disabled:opacity-30 dark:bg-white dark:text-[#0E0F12]"
                >
                  <ArrowUp className="h-[18px] w-[18px]" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
