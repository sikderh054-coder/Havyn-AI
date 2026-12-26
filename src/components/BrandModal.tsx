import { ArrowUpRight, BadgeCheck, Instagram, ShoppingBag, X } from "lucide-react";
import { BRAND, Language, VipPassData } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { HavynLogoMark } from "./HavynLogo";

interface BrandModalProps {
  open: boolean;
  language: Language;
  vipPass: VipPassData | null;
  onClose: () => void;
  onViewPass: () => void;
}

export function BrandModal({ open, language, vipPass, onClose, onViewPass }: BrandModalProps) {
  if (!open) return null;
  const t = getStrings(language);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.aboutBrand}
    >
      <div
        className="absolute inset-0 bg-black/55 backdrop-blur-md"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="glass-panel-strong animate-panel-in relative z-10 w-full max-w-[420px] overflow-hidden rounded-[28px] p-6 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-900/8 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <X className="h-4.5 w-4.5" />
        </button>

        <div className="flex flex-col items-center text-center pt-2">
          <HavynLogoMark size="lg" className="mb-4" />
          <h2 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">
            {BRAND.name}
          </h2>
          <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-200">
            {t.engineeredBy}
          </p>
          <p className="mt-2 max-w-[34ch] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {t.creatorCredit}
          </p>
        </div>

        <div className="mt-6 space-y-2.5">
          <a
            href={BRAND.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-subtle group flex min-h-[52px] w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition-colors hover:border-slate-900/20 dark:hover:border-white/25"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/6 text-slate-800 dark:bg-white/10 dark:text-white">
                <Instagram className="h-4 w-4" />
              </span>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.instagramLabel}</div>
                <div className="text-sm font-semibold text-slate-950 dark:text-white">{BRAND.instagramHandle}</div>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>

          <a
            href={BRAND.storeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-subtle group flex min-h-[52px] w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition-colors hover:border-slate-900/20 dark:hover:border-white/25"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900/6 text-slate-800 dark:bg-white/10 dark:text-white">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.storeLabel}</div>
                <div className="text-sm font-semibold text-slate-950 dark:text-white">{t.visitStore}</div>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>

          {vipPass && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewPass();
              }}
              className="flex min-h-[48px] w-full items-center justify-between rounded-2xl border border-slate-900/12 bg-slate-950 px-4 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.01] active:scale-[0.99] dark:border-white/20 dark:bg-white dark:text-[#090A0F]"
            >
              <span className="inline-flex items-center gap-2">
                <BadgeCheck className="h-4 w-4" />
                <span>{t.viewVipPass}</span>
              </span>
              <span className="font-mono text-xs opacity-75 tabular-nums">{vipPass.memberId}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
