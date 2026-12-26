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
  RefreshCw,
  Share2,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { Attachment, ChatMessage, Language, Persona, RouteTier } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { SUPPORTED_ACCEPT, processSelectedFile } from "../utils/files";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { HavynLogoMark } from "./HavynLogo";
import { NeuralThinking } from "./NeuralThinking";

interface ChatViewProps {
  messages: ChatMessage[];
  persona: Persona;
  liveWeb: boolean;
  liveWebEnabled?: boolean;
  voiceModeEnabled?: boolean;
  language: Language;
  isStreaming: boolean;
  cooldownSeconds: number;
  onChangePersona: (p: Persona) => void;
  onToggleLiveWeb: () => void;
  onSendMessage: (text: string, attachments: Attachment[]) => void;
  onStopStreaming: () => void;
  onRegenerate: (assistantMessageId: string) => void;
  onEditAndResend: (userMessageId: string, newText: string) => void;
  onOpenVoice: () => void;
  onOpenShareCard: (question: string, answer: string) => void;
}

function getRouteLabel(route: RouteTier | undefined, t: ReturnType<typeof getStrings>): string {
  if (route === "web") return t.routeWeb;
  if (route === "vision") return t.routeVision;
  if (route === "turbo") return t.routeTurbo;
  return t.routeStandard;
}

export function ChatView({
  messages,
  persona,
  liveWeb,
  liveWebEnabled = true,
  voiceModeEnabled = true,
  language,
  isStreaming,
  cooldownSeconds,
  onChangePersona,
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

  const fileInputRef = useRef<HTMLInputElement>(null);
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

  // Smart scroll: follow bottom when sending a prompt, scroll smoothly to TOP of AI card when generation finishes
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

    if (messages.length > prevCount && (lastMsg.role === "user" || (lastMsg.role === "assistant" && !lastMsg.text))) {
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
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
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

  const personas: Array<{ id: Persona; label: string }> = [
    { id: "friendly", label: t.personaFriendly },
    { id: "tutor", label: t.personaTutor },
    { id: "coder", label: t.personaCoder },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Compact Persona Pill Switcher */}
      <div className="flex items-center justify-center px-4 pt-2 pb-3 shrink-0">
        <div
          className="glass-subtle inline-flex items-center gap-1 rounded-2xl p-1"
          role="tablist"
          aria-label="Assistant tone"
        >
          {personas.map((p) => {
            const active = persona === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangePersona(p.id)}
                className={`min-h-[34px] rounded-xl px-3.5 text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
                  active
                    ? "border border-indigo-400/20 bg-slate-950 text-white shadow-sm dark:border-cyan-300/35 dark:bg-gradient-to-r dark:from-indigo-500/80 dark:to-cyan-500/80 dark:text-white dark:shadow-[0_0_20px_-4px_rgba(34,211,238,0.45)]"
                    : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Conversation Canvas */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 havyn-scroll">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 pb-6 pt-2">
          {messages.length === 0 ? (
            <div className="flex min-h-[42vh] flex-col items-center justify-center text-center px-4">
              <HavynLogoMark size="lg" className="mb-6" />
              <h1
                className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: "balance" }}
              >
                {t.chatGreetingTitle}
              </h1>
              <p className="mt-3 max-w-[44ch] text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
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
                      <div className="glass-panel w-full max-w-[88%] rounded-2xl p-3 space-y-2.5">
                        <textarea
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          rows={3}
                          className="w-full resize-none rounded-xl border border-slate-900/12 bg-white/75 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:border-white/14 dark:bg-black/40 dark:text-white"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[34px] rounded-xl px-3 text-xs font-medium text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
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
                            className="min-h-[34px] rounded-xl bg-slate-950 px-3.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090A0F]"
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
                                  className="h-24 w-24 rounded-2xl border border-slate-900/10 object-cover dark:border-white/15"
                                />
                              ) : (
                                <div
                                  key={att.id}
                                  className="glass-subtle inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
                                >
                                  <FileText className="h-3.5 w-3.5 shrink-0" />
                                  <span className="max-w-[160px] truncate">{att.name}</span>
                                </div>
                              )
                            )}
                          </div>
                        )}
                        {msg.text && (
                          <div className="max-w-[85%] rounded-[22px] rounded-br-md border border-slate-900/10 bg-slate-950 px-4 py-3 text-sm sm:text-[15px] leading-relaxed text-white shadow-sm dark:border-white/15 dark:bg-white/[0.13] dark:text-white whitespace-pre-wrap">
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
                            className="inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[11px] text-slate-500 opacity-75 transition-opacity hover:text-slate-900 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 dark:text-slate-400 dark:hover:text-white"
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

              // Assistant response
              const isActiveStream = isStreaming && isLast;
              return (
                <div
                  key={msg.id}
                  ref={(el) => {
                    messageRefs.current[msg.id] = el;
                  }}
                  className="flex flex-col gap-2 animate-panel-in scroll-mt-4"
                >
                  <div className="flex items-start gap-3">
                    <HavynLogoMark size="sm" className="mt-1" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-900 dark:text-white">Havyn AI</span>
                        <span aria-hidden="true">·</span>
                        <span>{getRouteLabel(msg.route, t)}</span>
                      </div>

                      {/* Modern Luminous Liquid Glass Editorial Card */}
                      <div
                        className={`relative overflow-hidden rounded-3xl rounded-tl-md border backdrop-blur-2xl transition-colors ${
                          msg.error
                            ? "border-rose-500/35 bg-rose-500/[0.08] text-rose-800 dark:text-rose-200"
                            : "havyn-editorial-card border-cyan-600/20 dark:border-cyan-400/20"
                        }`}
                      >
                        <div className="px-4 py-4 sm:px-6 sm:py-5">
                          {isActiveStream && !msg.text ? (
                            <NeuralThinking label={t.thinkingText} />
                          ) : msg.text ? (
                            msg.error ? (
                              <div className="space-y-3">
                                <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                                <button
                                  type="button"
                                  onClick={() => onRegenerate(msg.id)}
                                  disabled={cooldownSeconds > 0 || isStreaming}
                                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 dark:bg-rose-500 dark:text-white"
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
                            <div className="space-y-3">
                              <p className="text-sm leading-relaxed text-rose-700 dark:text-rose-300">
                                No response text was received. Please tap Retry to try again.
                              </p>
                              <button
                                type="button"
                                onClick={() => onRegenerate(msg.id)}
                                disabled={cooldownSeconds > 0 || isStreaming}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                <span>{t.retry}</span>
                              </button>
                            </div>
                          )}

                          {/* Grounded Live Web & News sources */}
                          {msg.citations && msg.citations.length > 0 && (
                            <div className="mt-4 border-t border-slate-900/10 pt-3.5 dark:border-white/10">
                              <div className="mb-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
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
                                      className="inline-flex max-w-[230px] items-center gap-1.5 rounded-xl border border-cyan-600/20 bg-cyan-500/[0.06] px-2.5 py-1.5 text-[11px] font-medium text-slate-800 transition-colors hover:bg-cyan-500/[0.14] dark:border-cyan-400/20 dark:bg-cyan-400/[0.07] dark:text-cyan-100 dark:hover:bg-cyan-400/[0.15]"
                                    >
                                      <ExternalLink className="h-3 w-3 shrink-0 text-cyan-600 dark:text-cyan-300" />
                                      <span className="truncate">{c.title || host}</span>
                                    </a>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Integrated Bottom Glass Toolbar inside the card */}
                        {msg.text && !msg.error && !isActiveStream && (
                          <div className="flex flex-wrap items-center gap-1 border-t border-slate-900/8 bg-slate-900/[0.025] px-3 py-2 sm:px-4 dark:border-white/[0.08] dark:bg-white/[0.025]">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.text)}
                              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              {copiedId === msg.id ? <Check className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-300" /> : <Copy className="h-3.5 w-3.5" />}
                              <span>{copiedId === msg.id ? t.copied : t.copy}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleSpeak(msg.id, msg.text)}
                              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors ${
                                speakingId === msg.id
                                  ? "bg-cyan-500/15 text-cyan-700 dark:bg-cyan-400/20 dark:text-cyan-200"
                                  : "text-slate-600 hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                              }`}
                            >
                              {speakingId === msg.id ? <Square className="h-3 w-3 fill-current" /> : <Volume2 className="h-3.5 w-3.5" />}
                              <span>{speakingId === msg.id ? t.stopListen : t.listen}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRegenerate(msg.id)}
                              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>{t.regenerate}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenShareCard(findPreviousQuestion(idx), msg.text)}
                              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                              <span>{t.shareCard}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={scrollEndRef} />
        </div>
      </div>

      {/* Composer Area */}
      <div className="shrink-0 px-4 sm:px-6 pb-2">
        <div className="mx-auto w-full max-w-3xl space-y-2">
          {fileError && (
            <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200">
              {fileError}
            </div>
          )}

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="glass-subtle relative flex items-center gap-2 rounded-2xl p-1.5 pr-2.5"
                >
                  {att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-10 w-10 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/8 dark:bg-white/10">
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

          <div className="glass-panel-strong rounded-[26px] p-2 sm:p-2.5">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t.inputPlaceholder}
              rows={1}
              className="max-h-[150px] min-h-[42px] w-full resize-none bg-transparent px-3 pt-1.5 pb-1 text-sm sm:text-[15px] text-slate-950 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-slate-500 havyn-scroll"
            />

            <div className="mt-1 flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={SUPPORTED_ACCEPT}
                  multiple
                  className="hidden"
                  onChange={(e) => void handleFiles(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title={t.attachFile}
                  aria-label={t.attachFile}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <Paperclip className="h-[18px] w-[18px]" />
                </button>

                {liveWebEnabled && (
                  <button
                    type="button"
                    onClick={onToggleLiveWeb}
                    aria-pressed={liveWeb}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0 ${
                      liveWeb
                        ? "border border-cyan-300/40 bg-cyan-600 text-white shadow-[0_0_20px_-4px_rgba(34,211,238,0.5)] dark:bg-gradient-to-r dark:from-cyan-400 dark:to-indigo-400 dark:text-[#081020]"
                        : "text-slate-600 hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0" />
                    <span>{liveWeb ? t.liveWebOn : t.liveWeb}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {voiceModeEnabled && (
                  <button
                    type="button"
                    onClick={onOpenVoice}
                    title={t.voiceMode}
                    aria-label={t.voiceMode}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-900/10 text-slate-700 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:border-indigo-400/20 dark:text-slate-200 dark:hover:bg-indigo-400/15 dark:hover:text-white"
                  >
                    <Mic className="h-[18px] w-[18px]" />
                  </button>
                )}

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={onStopStreaming}
                    aria-label={t.stop}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-400/30 bg-slate-950 text-white transition-transform active:scale-95 dark:bg-gradient-to-br dark:from-indigo-500 dark:to-cyan-500 dark:text-white dark:shadow-[0_0_22px_-4px_rgba(34,211,238,0.55)]"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={cooldownSeconds > 0 || (!input.trim() && attachments.length === 0)}
                    aria-label={t.send}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-400/25 bg-slate-950 text-white transition-transform hover:scale-[1.04] active:scale-95 disabled:opacity-35 dark:border-cyan-300/40 dark:bg-gradient-to-br dark:from-cyan-400 dark:to-indigo-500 dark:text-white dark:shadow-[0_0_24px_-4px_rgba(56,189,248,0.6)]"
                  >
                    <ArrowUp className="h-[18px] w-[18px]" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
