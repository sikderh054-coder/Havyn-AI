import React, { useRef, useState } from "react";
import {
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  Copy,
  FileText,
  RefreshCw,
  RotateCcw,
  Share2,
  Square,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { Attachment, ChatMessage, Language } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { SUPPORTED_ACCEPT, processSelectedFile } from "../utils/files";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { HavynLogoMark } from "./HavynLogo";
import { NeuralThinking } from "./NeuralThinking";

interface StudyLabViewProps {
  messages: ChatMessage[];
  activeAttachments: Attachment[];
  language: Language;
  isStreaming: boolean;
  cooldownSeconds: number;
  onSetAttachments: (items: Attachment[]) => void;
  onSolve: (prompt: string, attachments: Attachment[]) => void;
  onFollowUp: (prompt: string) => void;
  onRetryMessage: (assistantMessageId: string) => void;
  onStopStreaming: () => void;
  onResetSession: () => void;
  onOpenShareCard: (question: string, answer: string) => void;
}

export function StudyLabView({
  messages,
  activeAttachments,
  language,
  isStreaming,
  cooldownSeconds,
  onSetAttachments,
  onSolve,
  onFollowUp,
  onRetryMessage,
  onStopStreaming,
  onResetSession,
  onOpenShareCard,
}: StudyLabViewProps) {
  const t = getStrings(language);
  const [prompt, setPrompt] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const handleToggleSpeak = (id: string, rawText: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = rawText.replace(/```[\s\S]*?```/g, " Code snippet. ").replace(/[#*`_~>|]/g, "").trim();
    if (!plain) return;
    const isBn = /[\u0980-\u09FF]/.test(plain);
    const u = new SpeechSynthesisUtterance(plain);
    u.lang = isBn ? "bn-BD" : "en-US";
    u.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
    u.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur));
    setSpeakingId(id);
    window.speechSynthesis.speak(u);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const next: Attachment[] = [];
    for (const f of Array.from(files).slice(0, 4)) {
      const res = await processSelectedFile(f);
      if (res.error) setError(res.error);
      else if (res.attachment) next.push(res.attachment);
    }
    if (next.length > 0) {
      onSetAttachments([...activeAttachments, ...next].slice(0, 4));
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    void handleFiles(e.dataTransfer.files);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((p) => (p === id ? null : p)), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const triggerSolve = () => {
    if (isStreaming || cooldownSeconds > 0) return;
    if (activeAttachments.length === 0 && !prompt.trim()) return;
    onSolve(
      prompt.trim() ||
        (language === "bn"
          ? "সংযুক্ত প্রশ্ন বা সমস্যাটি বাংলায় ধাপে ধাপে সহজভাবে সমাধান করে দাও এবং চূড়ান্ত উত্তর আলাদাভাবে দেখাও।"
          : "Solve the attached problem(s) step-by-step with clear formulas and highlight the final answer."),
      activeAttachments
    );
  };

  const triggerFollowUp = () => {
    if (isStreaming || cooldownSeconds > 0) return;
    const cleaned = followUp.trim();
    if (!cleaned) return;
    onFollowUp(cleaned);
    setFollowUp("");
  };

  const hasSolution = messages.length > 0;

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 pt-3 pb-6 havyn-scroll">
      <div className="mx-auto w-full max-w-6xl space-y-5">
        {/* Clean Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
              {t.studyTitle}
            </h1>
            <p className="mt-1.5 max-w-[60ch] text-sm text-slate-600 dark:text-slate-400">
              {t.studySubtitle}
            </p>
          </div>

          {hasSolution && (
            <button
              type="button"
              onClick={() => {
                setPrompt("");
                setFollowUp("");
                onResetSession();
              }}
              className="glass-subtle inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.clearScan}</span>
            </button>
          )}
        </div>

        {/* 2-Column Balanced Workspace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(320px,420px)_1fr] items-start">
          {/* Left Scanner Panel */}
          <div className="glass-panel rounded-[26px] p-5 space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept={SUPPORTED_ACCEPT}
              multiple
              className="hidden"
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => void handleFiles(e.target.files)}
            />

            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`flex min-h-[168px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed p-5 text-center transition-colors ${
                dragActive
                  ? "border-slate-950 bg-slate-900/6 dark:border-white dark:bg-white/10"
                  : "border-slate-900/20 bg-white/40 hover:bg-white/65 dark:border-white/18 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
              }`}
            >
              <Upload className="mb-3 h-6 w-6 text-slate-600 dark:text-slate-300" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                {t.dropHere}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                JPG · PNG · WEBP · PDF · TXT
              </p>
            </div>

            {/* Dual Upload Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-900/12 bg-white/75 px-3 text-xs font-semibold text-slate-900 transition-colors hover:bg-white dark:border-white/15 dark:bg-white/[0.08] dark:text-white dark:hover:bg-white/[0.14] whitespace-nowrap"
              >
                <Camera className="h-4 w-4 shrink-0" />
                <span>{t.openCamera}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-900/12 bg-white/75 px-3 text-xs font-semibold text-slate-900 transition-colors hover:bg-white dark:border-white/15 dark:bg-white/[0.08] dark:text-white dark:hover:bg-white/[0.14] whitespace-nowrap"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span>{t.uploadScan}</span>
              </button>
            </div>

            {/* Uploaded Previews */}
            {activeAttachments.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5">
                {activeAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative overflow-hidden rounded-2xl border border-slate-900/10 bg-white/60 dark:border-white/12 dark:bg-black/30"
                  >
                    {att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="h-28 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-28 flex-col items-center justify-center gap-1.5 p-3 text-center">
                        <FileText className="h-6 w-6 text-slate-600 dark:text-slate-300" />
                        <span className="line-clamp-2 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                          {att.name}
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onSetAttachments(activeAttachments.filter((a) => a.id !== att.id))}
                      aria-label="Remove scan"
                      className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/85"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {t.studyPromptLabel}
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={3}
                placeholder={t.studyPromptPlaceholder}
                className="w-full resize-none rounded-2xl border border-slate-900/12 bg-white/75 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/12 dark:border-white/14 dark:bg-black/35 dark:text-white dark:placeholder:text-slate-500 dark:focus:ring-white/20"
              />
            </div>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-indigo-400/30 bg-slate-950 text-sm font-semibold text-white transition-transform active:scale-[0.99] dark:bg-gradient-to-br dark:from-indigo-500 dark:to-cyan-500 dark:text-white dark:shadow-[0_0_22px_-4px_rgba(34,211,238,0.55)]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>{t.stop}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={triggerSolve}
                disabled={cooldownSeconds > 0 || (activeAttachments.length === 0 && !prompt.trim())}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-indigo-400/25 bg-slate-950 px-4 text-sm font-semibold text-white transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-40 dark:border-cyan-300/40 dark:bg-gradient-to-br dark:from-cyan-400 dark:to-indigo-500 dark:text-white dark:shadow-[0_0_24px_-4px_rgba(56,189,248,0.6)]"
              >
                <BookOpen className="h-4 w-4" />
                <span>{t.analyzeBtn}</span>
              </button>
            )}
          </div>

          {/* Right Solution & Follow-Up Chat Panel */}
          <div className="glass-panel flex min-h-[440px] flex-col rounded-[26px] p-5 sm:p-6">
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center py-12 px-4">
                <BookOpen className="mb-4 h-9 w-9 text-slate-400 dark:text-slate-500" />
                <p className="max-w-[38ch] text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {t.studyEmptyHint}
                </p>
              </div>
            ) : (
              <div className="flex-1 space-y-5">
                {messages.map((msg, idx) => {
                  const isUser = msg.role === "user";
                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-slate-950 px-4 py-2.5 text-sm text-white dark:bg-white/[0.12] dark:text-white">
                          {msg.text}
                        </div>
                      </div>
                    );
                  }
                  const prevQ = idx > 0 ? messages[idx - 1]?.text || "" : "";
                  const isActive = isStreaming && idx === messages.length - 1;
                  return (
                    <div key={msg.id} className="space-y-2.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <HavynLogoMark size="sm" />
                        <span className="font-semibold text-slate-900 dark:text-white">Havyn Study Lab</span>
                        <span aria-hidden="true">·</span>
                        <span>{t.routeStandard}</span>
                      </div>
                      <div
                        className={`overflow-hidden rounded-3xl rounded-tl-md border backdrop-blur-2xl transition-colors ${
                          msg.error
                            ? "border-rose-500/35 bg-rose-500/[0.08] text-rose-800 dark:text-rose-200"
                            : "havyn-editorial-card border-cyan-600/20 dark:border-cyan-400/20"
                        }`}
                      >
                        <div className="p-4 sm:p-5">
                          {isActive && !msg.text ? (
                            <NeuralThinking label={t.thinkingText} />
                          ) : msg.text ? (
                            msg.error ? (
                              <div className="space-y-3">
                                <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                                <button
                                  type="button"
                                  onClick={() => onRetryMessage(msg.id)}
                                  disabled={cooldownSeconds > 0 || isStreaming}
                                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                                >
                                  <RefreshCw className="h-3.5 w-3.5" />
                                  <span>{t.retry}</span>
                                </button>
                              </div>
                            ) : (
                              <MarkdownRenderer content={msg.text} />
                            )
                          ) : (
                            <div className="space-y-3">
                              <p className="text-sm leading-relaxed text-rose-700 dark:text-rose-300">
                                No solution text was received. Please tap Retry.
                              </p>
                              <button
                                type="button"
                                onClick={() => onRetryMessage(msg.id)}
                                disabled={cooldownSeconds > 0 || isStreaming}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                <span>{t.retry}</span>
                              </button>
                            </div>
                          )}
                        </div>
                        {msg.text && !msg.error && !isActive && (
                          <div className="flex flex-wrap items-center gap-1 border-t border-slate-900/8 bg-slate-900/[0.025] px-3 py-2 dark:border-white/[0.08] dark:bg-white/[0.025]">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.text)}
                              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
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
                              onClick={() => onOpenShareCard(prevQ, msg.text)}
                              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                              <span>{t.shareCard}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Follow-up Study Chat Input */}
            {hasSolution && (
              <div className="mt-5 flex items-center gap-2 border-t border-slate-900/10 pt-4 dark:border-white/10">
                <input
                  type="text"
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      triggerFollowUp();
                    }
                  }}
                  placeholder={t.studyPlaceholder}
                  className="min-h-[44px] flex-1 rounded-2xl border border-slate-900/12 bg-white/75 px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/12 dark:border-white/14 dark:bg-black/35 dark:text-white dark:placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={triggerFollowUp}
                  disabled={isStreaming || cooldownSeconds > 0 || !followUp.trim()}
                  aria-label={t.send}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-indigo-400/25 bg-slate-950 text-white transition-transform hover:scale-[1.03] active:scale-95 disabled:opacity-35 dark:border-cyan-300/40 dark:bg-gradient-to-br dark:from-cyan-400 dark:to-indigo-500 dark:text-white dark:shadow-[0_0_24px_-4px_rgba(56,189,248,0.6)]"
                >
                  <ArrowUp className="h-4.5 w-4.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
