import { useMemo, useState } from "react";
import {
  Archive,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Eye,
  MessageSquare,
  Search,
  Share2,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import { Language, VaultRecord } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface VaultViewProps {
  records: VaultRecord[];
  language: Language;
  onOpenRecord: (rec: VaultRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
  onOpenShareCard: (question: string, answer: string) => void;
}

export function VaultView({
  records,
  language,
  onOpenRecord,
  onDeleteRecord,
  onClearAll,
  onOpenShareCard,
}: VaultViewProps) {
  const t = getStrings(language);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "chat" | "study">("all");
  const [selected, setSelected] = useState<VaultRecord | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      if (filter !== "all" && rec.kind !== filter) return false;
      if (!q) return true;
      if (rec.title.toLowerCase().includes(q)) return true;
      return rec.messages.some((m) => m.text.toLowerCase().includes(q));
    });
  }, [records, filter, query]);

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString(language === "bn" ? "bn-BD" : "en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((p) => (p === id ? null : p)), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 pt-3 pb-6 havyn-scroll">
      <div className="mx-auto w-full max-w-6xl space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
              {t.vaultTitle}
            </h1>
            <p className="mt-1.5 max-w-[58ch] text-sm text-slate-600 dark:text-slate-400">
              {t.vaultSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <WifiOff className="h-3.5 w-3.5" />
              <span>{t.vaultOfflineReady}</span>
            </span>

            {records.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (!confirmClear) {
                    setConfirmClear(true);
                    window.setTimeout(() => setConfirmClear(false), 3800);
                    return;
                  }
                  onClearAll();
                  setSelected(null);
                  setConfirmClear(false);
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  confirmClear
                    ? "border-rose-500/40 bg-rose-600 text-white"
                    : "border-slate-900/12 bg-white/60 text-slate-700 hover:bg-white dark:border-white/14 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12]"
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{confirmClear ? t.vaultClearConfirm : t.vaultClearAll}</span>
              </button>
            )}
          </div>
        </div>

        {/* Search + Filter Controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.vaultSearchPlaceholder}
              className="min-h-[44px] w-full rounded-2xl border border-slate-900/12 bg-white/70 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/12 dark:border-white/14 dark:bg-white/[0.06] dark:text-white dark:placeholder:text-slate-500"
            />
          </div>

          <div className="glass-subtle inline-flex items-center gap-1 rounded-2xl p-1 self-start">
            {(["all", "chat", "study"] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`min-h-[34px] rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === id
                    ? "bg-slate-950 text-white dark:bg-white dark:text-[#090A0F]"
                    : "text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                {id === "all" ? t.vaultFilterAll : id === "chat" ? t.vaultFilterChat : t.vaultFilterStudy}
              </button>
            ))}
          </div>
        </div>

        {/* Records Grid or Empty State */}
        {filtered.length === 0 ? (
          <div className="glass-panel flex min-h-[320px] flex-col items-center justify-center rounded-[28px] p-8 text-center">
            <Archive className="mb-3 h-8 w-8 text-slate-400 dark:text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {t.vaultEmptyTitle}
            </h2>
            <p className="mt-1.5 max-w-[38ch] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t.vaultEmptySub}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((rec) => {
              const firstReply = rec.messages.find((m) => m.role === "assistant")?.text || "";
              return (
                <div
                  key={rec.id}
                  className="glass-panel group flex flex-col justify-between rounded-[24px] p-5 transition-colors hover:border-slate-900/22 dark:hover:border-white/25"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenRecord(rec)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenRecord(rec);
                      }
                    }}
                    className="cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        {rec.kind === "study" ? (
                          <BookOpen className="h-3.5 w-3.5" />
                        ) : (
                          <MessageSquare className="h-3.5 w-3.5" />
                        )}
                        <span>{rec.kind === "study" ? t.tabStudy : t.tabChat}</span>
                      </span>
                      <span className="tabular-nums">{formatDate(rec.updatedAt)}</span>
                    </div>

                    <div className="mt-2.5">
                      <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-slate-950 transition-colors group-hover:text-sky-700 dark:text-white dark:group-hover:text-sky-200">
                        {rec.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {firstReply.replace(/[#*`>]/g, "").slice(0, 180) || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-900/8 pt-3 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => onOpenRecord(rec)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 text-xs font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] dark:bg-white dark:text-[#090A0F] whitespace-nowrap"
                    >
                      <span>{rec.kind === "study" ? t.vaultContinueStudy : t.vaultOpen}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelected(rec)}
                        title={t.vaultPreview}
                        aria-label={t.vaultPreview}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {firstReply && (
                        <button
                          type="button"
                          onClick={() => handleCopy(rec.id, firstReply)}
                          aria-label={t.copy}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          {copiedId === rec.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(rec.id)}
                        aria-label={t.vaultDelete}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/10 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Offline Reader Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
        >
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
            onClick={() => setSelected(null)}
            aria-hidden="true"
          />
          <div className="glass-panel-strong animate-panel-in relative z-10 flex max-h-[86dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[28px]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-900/10 px-6 py-4 dark:border-white/10">
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold text-slate-950 dark:text-white">
                  {selected.title}
                </h2>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {selected.kind === "study" ? t.tabStudy : t.tabChat}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {formatDate(selected.updatedAt)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label={t.close}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-900/8 dark:text-slate-400 dark:hover:bg-white/10"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6 havyn-scroll">
              {selected.messages.map((m, idx) => (
                <div key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
                  {m.role === "user" ? (
                    <div className="max-w-[85%] rounded-2xl bg-slate-950 px-4 py-2.5 text-sm text-white dark:bg-white/[0.14]">
                      {m.text}
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-2xl border border-slate-900/8 bg-white/55 p-4 dark:border-white/10 dark:bg-black/25">
                      <MarkdownRenderer content={m.text} />
                      <div className="flex items-center gap-1 pt-2 border-t border-slate-900/8 dark:border-white/10">
                        <button
                          type="button"
                          onClick={() => handleCopy(m.id, m.text)}
                          className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-xs text-slate-600 hover:bg-slate-900/6 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                          {copiedId === m.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{copiedId === m.id ? t.copied : t.copy}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const prevQ = idx > 0 ? selected.messages[idx - 1]?.text || "" : "";
                            onOpenShareCard(prevQ, m.text);
                          }}
                          className="inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-xs text-slate-600 hover:bg-slate-900/6 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          <span>{t.shareCard}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-900/10 px-6 py-3.5 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  const rec = selected;
                  setSelected(null);
                  onOpenRecord(rec);
                }}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-950 px-5 text-xs font-semibold text-white dark:bg-white dark:text-[#090A0F]"
              >
                <span>{selected.kind === "study" ? t.vaultContinueStudy : t.vaultOpen}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
