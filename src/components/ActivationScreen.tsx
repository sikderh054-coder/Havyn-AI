import React, { useState } from "react";
import { ArrowUpRight, CheckCircle2, ClipboardPaste, KeyRound, Languages, Loader2, Moon, ShieldCheck, Sun } from "lucide-react";
import { BRAND, Language, Theme } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { validateApiKey } from "../utils/api";
import { HavynLogoMark } from "./HavynLogo";

interface ActivationScreenProps {
  language: Language;
  theme: Theme;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onActivated: (apiKey: string) => Promise<void>;
  onOpenBrandModal: () => void;
}

export function ActivationScreen({
  language,
  theme,
  onToggleLanguage,
  onToggleTheme,
  onActivated,
  onOpenBrandModal,
}: ActivationScreenProps) {
  const t = getStrings(language);
  const [keyInput, setKeyInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verifyAndActivate = async (candidate: string) => {
    const cleaned = candidate.trim();
    if (!cleaned) {
      setError(t.keyRequired);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await validateApiKey(cleaned);
      if (!result.valid) {
        setError(result.message || t.keyInvalid);
        setLoading(false);
        return;
      }
      await onActivated(cleaned);
    } catch {
      setError(t.keyInvalid);
      setLoading(false);
    }
  };

  const handlePasteAndActivate = async () => {
    if (keyInput.trim()) {
      await verifyAndActivate(keyInput);
      return;
    }
    try {
      if (navigator.clipboard?.readText) {
        const clip = (await navigator.clipboard.readText()).trim();
        if (clip) {
          setKeyInput(clip);
          await verifyAndActivate(clip);
          return;
        }
      }
      setError(t.clipboardEmpty);
    } catch {
      setError(t.clipboardEmpty);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifyAndActivate(keyInput);
  };

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 py-10 sm:px-6">
      {/* Minimal top utility bar */}
      <div className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-4 pt-safe-header pb-4 sm:px-8">
        <button
          type="button"
          onClick={onOpenBrandModal}
          className="inline-flex min-h-[44px] items-center gap-2.5 rounded-2xl px-2 py-1 text-left transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:focus-visible:ring-white/40"
          aria-label={t.aboutBrand}
        >
          <HavynLogoMark size="sm" />
          <span className="text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            {BRAND.name}
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="glass-subtle inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-slate-700 transition-colors hover:text-slate-950 dark:text-slate-300 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            <Languages className="h-3.5 w-3.5" />
            <span>{language === "en" ? "বাংলা" : "English"}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={t.themeLabel}
            className="glass-subtle inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-700 transition-colors hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Main Activation Liquid Glass Card */}
      <div className="glass-panel-strong animate-panel-in relative w-full max-w-[460px] overflow-hidden rounded-[30px] p-6 sm:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent"
        />

        <div className="flex flex-col items-center text-center">
          <HavynLogoMark size="lg" className="mb-5" />
          <h1
            className="text-2xl sm:text-[28px] font-semibold tracking-tight text-slate-950 dark:text-white"
            style={{ textWrap: "balance" }}
          >
            {t.activateTitle}
          </h1>
          <p className="mt-2.5 max-w-[36ch] text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {t.activateSubtitle}
          </p>
        </div>

        {/* Step 1: Generate Free Key (anchor link instead of window.open) */}
        <div className="mt-7 space-y-2">
          <a
            href={BRAND.apiKeyPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative flex min-h-[50px] w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-[0_14px_34px_-12px_rgba(15,23,42,0.55)] transition-transform duration-150 hover:scale-[1.01] active:scale-[0.985] dark:bg-white dark:text-[#090A0F] dark:shadow-[0_14px_36px_-10px_rgba(255,255,255,0.28)] whitespace-nowrap"
          >
            <KeyRound className="h-4 w-4 shrink-0" />
            <span>{t.stepOneBtn}</span>
            <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            {t.stepOneNote}
          </p>
        </div>

        {/* Hairline divider */}
        <div className="my-6 h-px w-full bg-slate-900/10 dark:bg-white/10" />

        {/* Step 2: Paste & Activate */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <input
              type="password"
              value={keyInput}
              onChange={(e) => {
                setKeyInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder={t.stepTwoPlaceholder}
              autoComplete="off"
              spellCheck={false}
              disabled={loading}
              className="min-h-[48px] w-full rounded-2xl border border-slate-900/12 bg-white/75 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900/35 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:border-white/14 dark:bg-black/35 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-white/35 dark:focus:ring-white/15"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handlePasteAndActivate}
            disabled={loading}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-900/15 bg-white/85 px-5 py-3 text-sm font-semibold text-slate-950 transition-all duration-150 hover:bg-white active:scale-[0.985] disabled:opacity-60 dark:border-white/20 dark:bg-white/[0.10] dark:text-white dark:hover:bg-white/[0.16] whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t.activating}</span>
              </>
            ) : (
              <>
                {keyInput.trim() ? <CheckCircle2 className="h-4 w-4" /> : <ClipboardPaste className="h-4 w-4" />}
                <span>{t.stepTwoBtn}</span>
              </>
            )}
          </button>
        </form>

        {/* Quiet encryption footnote */}
        <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>{t.encryptedPromise}</span>
        </div>
      </div>

      {/* Quiet creator line */}
      <p className="mt-7 text-xs text-slate-500 dark:text-slate-400">
        {t.engineeredBy}
        <span className="mx-2 opacity-50" aria-hidden="true">·</span>
        <a
          href={BRAND.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          {BRAND.instagramHandle}
        </a>
      </p>
    </div>
  );
}
