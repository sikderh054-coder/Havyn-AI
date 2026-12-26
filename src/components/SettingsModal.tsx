import { useState } from "react";
import {
  Check,
  Cpu,
  Database,
  KeyRound,
  Languages,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { APP_VERSION, Language, Theme, UserIdentity } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { validateApiKey } from "../utils/api";

interface SettingsModalProps {
  open: boolean;
  theme: Theme;
  language: Language;
  vaultCount: number;
  identity: UserIdentity | null;
  dailyUsed?: number;
  dailyLimit?: number;
  onClose: () => void;
  onSetTheme: (theme: Theme) => void;
  onSetLanguage: (lang: Language) => void;
  onReplaceKey: (newKey: string) => Promise<void>;
  onRemoveKey: () => void;
}

export function SettingsModal({
  open,
  theme,
  language,
  vaultCount,
  identity,
  dailyUsed = 0,
  dailyLimit = 0,
  onClose,
  onSetTheme,
  onSetLanguage,
  onReplaceKey,
  onRemoveKey,
}: SettingsModalProps) {
  const t = getStrings(language);
  const [editingKey, setEditingKey] = useState(false);
  const [newKeyInput, setNewKeyInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  if (!open) return null;

  const handleSaveNewKey = async () => {
    const cleaned = newKeyInput.trim();
    if (!cleaned) {
      setFeedback({ type: "err", text: t.keyRequired });
      return;
    }
    setSaving(true);
    setFeedback(null);
    const res = await validateApiKey(cleaned);
    if (!res.valid) {
      setSaving(false);
      setFeedback({ type: "err", text: res.message || t.keyInvalid });
      return;
    }
    await onReplaceKey(cleaned);
    setSaving(false);
    setNewKeyInput("");
    setEditingKey(false);
    setFeedback({ type: "ok", text: t.keyUpdatedMsg });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.settingsTitle}
    >
      <div className="absolute inset-0 bg-black/55 backdrop-blur-md" onClick={onClose} aria-hidden="true" />
      <div className="glass-panel-strong animate-panel-in relative z-10 max-h-[90dvh] w-full max-w-[460px] overflow-y-auto rounded-[28px] p-6 sm:p-7 havyn-scroll">
        <div className="flex items-center justify-between pb-4 border-b border-slate-900/10 dark:border-white/10">
          <h2 className="text-lg font-semibold tracking-tight text-slate-950 dark:text-white">
            {t.settingsTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Member Identity & Hardware Device ID */}
          {identity && (
            <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/[0.06] p-4 dark:border-cyan-400/20 dark:bg-cyan-400/[0.05]">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-900/8 dark:border-white/10">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                  <UserCheck className="h-4 w-4 text-cyan-600 dark:text-cyan-300" />
                  <span>{language === "bn" ? "সদস্যের পরিচয়" : "Registered Member"}</span>
                </div>
                <span className="font-mono text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  v{APP_VERSION}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">
                    {language === "bn" ? "নাম" : "Name"}
                  </span>
                  <span className="truncate font-semibold text-slate-950 dark:text-white">
                    {identity.userName || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">
                    {language === "bn" ? "ইউজার আইডি" : "User ID"}
                  </span>
                  <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                    {identity.userId || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Cpu className="h-3 w-3" />
                    <span>{language === "bn" ? "ডিভাইস আইডি" : "Device ID"}</span>
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
                    {identity.deviceId}
                  </span>
                </div>
                {dailyLimit > 0 && (
                  <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-slate-900/8 dark:border-white/10">
                    <span className="text-slate-500 dark:text-slate-400">
                      {language === "bn" ? "আজকের মেসেজ সীমা" : "Daily Message Quota"}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {dailyUsed} / {dailyLimit}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Appearance */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.themeLabel}</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSetTheme("dark")}
                className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  theme === "dark"
                    ? "border-white/30 bg-slate-950 text-white dark:bg-white dark:text-[#090A0F]"
                    : "border-slate-900/10 bg-white/50 text-slate-700 hover:bg-white/80 dark:border-white/12 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
                }`}
              >
                <Moon className="h-4 w-4" />
                <span>{t.themeDark}</span>
              </button>
              <button
                type="button"
                onClick={() => onSetTheme("light")}
                className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  theme === "light"
                    ? "border-slate-900/20 bg-slate-950 text-white dark:bg-white dark:text-[#090A0F]"
                    : "border-slate-900/10 bg-white/50 text-slate-700 hover:bg-white/80 dark:border-white/12 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
                }`}
              >
                <Sun className="h-4 w-4" />
                <span>{t.themeLight}</span>
              </button>
            </div>
          </div>

          {/* Language */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Languages className="h-3.5 w-3.5" />
              <span>{t.languageLabel}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSetLanguage("en")}
                className={`inline-flex min-h-[46px] items-center justify-center rounded-2xl border px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  language === "en"
                    ? "border-slate-900/20 bg-slate-950 text-white dark:border-white/30 dark:bg-white dark:text-[#090A0F]"
                    : "border-slate-900/10 bg-white/50 text-slate-700 hover:bg-white/80 dark:border-white/12 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onSetLanguage("bn")}
                className={`inline-flex min-h-[46px] items-center justify-center rounded-2xl border px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  language === "bn"
                    ? "border-slate-900/20 bg-slate-950 text-white dark:border-white/30 dark:bg-white dark:text-[#090A0F]"
                    : "border-slate-900/10 bg-white/50 text-slate-700 hover:bg-white/80 dark:border-white/12 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>

          {/* Security & Key management */}
          <div className="space-y-3 border-t border-slate-900/10 pt-5 dark:border-white/10">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
              <div>
                <div className="text-sm font-semibold text-slate-950 dark:text-white">{t.securitySection}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {t.securityDesc}
                </p>
              </div>
            </div>

            {feedback && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  feedback.type === "ok"
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"
                    : "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-200"
                }`}
              >
                {feedback.text}
              </div>
            )}

            {!editingKey ? (
              <button
                type="button"
                onClick={() => {
                  setEditingKey(true);
                  setFeedback(null);
                }}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-900/14 bg-white/70 px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-white dark:border-white/16 dark:bg-white/[0.07] dark:text-white dark:hover:bg-white/[0.12]"
              >
                <KeyRound className="h-4 w-4" />
                <span>{t.changeKeyBtn}</span>
              </button>
            ) : (
              <div className="space-y-2.5">
                <input
                  type="password"
                  value={newKeyInput}
                  onChange={(e) => setNewKeyInput(e.target.value)}
                  placeholder={t.stepTwoPlaceholder}
                  autoComplete="off"
                  className="min-h-[44px] w-full rounded-xl border border-slate-900/14 bg-white/80 px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:border-white/15 dark:bg-black/40 dark:text-white dark:focus:ring-white/20"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveNewKey}
                    disabled={saving}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-3 text-xs font-semibold text-white dark:bg-white dark:text-[#090A0F] disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    <span>{t.saveEdit}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingKey(false);
                      setNewKeyInput("");
                    }}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-slate-900/12 px-3.5 text-xs font-medium text-slate-700 dark:border-white/15 dark:text-slate-300"
                  >
                    {t.cancel}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRemoveKey();
                  }}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/15 dark:text-rose-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.confirmRemoveKey}</span>
                </button>
              </div>
            )}
          </div>

          {/* Offline Vault Summary */}
          <div className="flex items-center justify-between border-t border-slate-900/10 pt-4 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5" />
              <span>{t.dataSection}</span>
            </span>
            <span className="font-mono tabular-nums">
              {vaultCount} {t.recordsCount}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
