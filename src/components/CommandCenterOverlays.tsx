import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  Bell,
  Clock,
  Cpu,
  Download,
  Lock,
  Megaphone,
  MessageSquareWarning,
  RefreshCw,
  ShieldAlert,
  Wrench,
  X,
} from "lucide-react";
import {
  APP_VERSION,
  AppUpdateInfo,
  BRAND,
  CURRENT_APP_VERSION,
  Language,
  UrgentPopup,
  UserIdentity,
  UserWarningEntry,
} from "../types/havyn";
import { ActiveBanMatch } from "../utils/remoteControls";
import { safeExternalUrl } from "../utils/device";
import { HavynLogoMark } from "./HavynLogo";

function formatRemainingTime(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/* 1. Global App Power & Maintenance Full-Screen Lock */
export function AppLockOverlay({
  mode,
  message,
  language,
  onRetry,
  retrying,
}: {
  mode: "disabled" | "maintenance";
  message?: string;
  language: Language;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const isMaintenance = mode === "maintenance";
  const defaultTitle = isMaintenance
    ? language === "bn"
      ? "সিস্টেম রক্ষণাবেক্ষণ চলছে"
      : "Maintenance in Progress"
    : language === "bn"
    ? "Havyn AI সাময়িকভাবে বন্ধ আছে"
    : "Havyn AI Temporarily Unavailable";

  const defaultBody = isMaintenance
    ? language === "bn"
      ? "হাসিব শিকদার এই মুহূর্তে Havyn AI আপগ্রেড ও রক্ষণাবেক্ষণ করছেন। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।"
      : "Hasib Shikder is upgrading and maintaining Havyn AI right now. Normal access will return automatically once complete."
    : language === "bn"
    ? "অ্যাডমিনের নির্দেশনায় Havyn AI সাময়িকভাবে লক করা হয়েছে। চালু হলে স্বয়ংক্রিয়ভাবে আনলক হবে।"
    : "Access to Havyn AI has been temporarily paused by the owner. The app will unlock automatically as soon as service resumes.";

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-5">
      <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-2xl dark:bg-[#070B16]/95" />
      <div className="animate-panel-in relative z-10 flex w-full max-w-[440px] flex-col items-center rounded-[30px] border border-slate-200 bg-white p-7 text-center text-[#0F172A] shadow-[0_32px_80px_-20px_rgba(15,23,42,0.28)] dark:border-cyan-400/25 dark:bg-[#121622] dark:text-white dark:shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9)]">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/12 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/12 dark:text-amber-300 dark:shadow-[0_0_32px_-8px_rgba(251,191,36,0.45)]">
          {isMaintenance ? <Wrench className="h-7 w-7" /> : <Lock className="h-7 w-7" />}
        </div>
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-medium text-[#0F172A] dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300">
          <HavynLogoMark size="sm" className="h-5 w-5 text-[10px]" />
          <span>{BRAND.name}</span>
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-white">
          {defaultTitle}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#0F172A]/85 dark:text-slate-200 whitespace-pre-wrap">
          {message || defaultBody}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-cyan-300/35 bg-gradient-to-r from-cyan-500 to-indigo-600 px-5 text-sm font-semibold text-white shadow-[0_0_28px_-6px_rgba(34,211,238,0.45)] transition-transform hover:scale-[1.01] active:scale-[0.985] disabled:opacity-60 dark:from-cyan-400 dark:to-indigo-500"
          >
            <RefreshCw className={`h-4 w-4 ${retrying ? "animate-spin" : ""}`} />
            <span>
              {language === "bn" ? "পুনরায় সংযোগ করুন" : "Retry Connection"}
            </span>
          </button>
        )}
        <p className="mt-4 text-[11px] text-slate-600 dark:text-slate-400">
          {language === "bn"
            ? "স্বয়ংক্রিয়ভাবে ৩ সেকেন্ড পরপর স্ট্যাটাস চেক করা হচ্ছে..."
            : "Checking live status automatically every 3 seconds..."}
        </p>
      </div>
    </div>
  );
}

/* 2. Force Update Full-Screen Lock */
export function ForceUpdateOverlay({
  minRequiredVersion,
  updateNotes,
  updateUrl,
  language,
}: {
  minRequiredVersion?: string;
  updateNotes?: string;
  updateUrl: string;
  language: Language;
}) {
  const safeUrl = safeExternalUrl(updateUrl, BRAND.storeUrl);

  return (
    <div className="fixed inset-0 z-[105] flex items-center justify-center p-5">
      <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-2xl dark:bg-[#070B16]/90" />
      <div className="animate-panel-in relative z-10 flex w-full max-w-[440px] flex-col items-center rounded-[30px] border border-slate-200 bg-white p-7 text-center text-[#0F172A] shadow-[0_32px_80px_-20px_rgba(15,23,42,0.28)] dark:border-cyan-400/25 dark:bg-[#121622] dark:text-white dark:shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9)]">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-600/25 bg-cyan-500/12 text-cyan-700 dark:border-cyan-300/35 dark:bg-cyan-400/15 dark:text-cyan-300 dark:shadow-[0_0_32px_-8px_rgba(34,211,238,0.5)]">
          <Download className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-white">
          {language === "bn" ? "নতুন আপডেট প্রয়োজন" : "Update Required"}
        </h1>
        <p className="mt-2 font-mono text-xs font-medium text-cyan-700 dark:text-cyan-300">
          v{APP_VERSION} {minRequiredVersion ? `→ v${minRequiredVersion}+` : "→ Latest"}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[#0F172A]/85 dark:text-slate-200 whitespace-pre-wrap">
          {updateNotes ||
            (language === "bn"
              ? "Havyn AI ব্যবহার চালিয়ে যেতে অনুগ্রহ করে Havyn Store থেকে সর্বশেষ সংস্করণটি আপডেট করুন।"
              : "A newer version of Havyn AI is required to continue. Please update to the latest release from Havyn Store.")}
        </p>
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-cyan-200/40 bg-gradient-to-r from-cyan-500 to-indigo-600 px-6 text-sm font-semibold text-white shadow-[0_0_30px_-6px_rgba(34,211,238,0.45)] transition-transform hover:scale-[1.02] active:scale-[0.985] dark:from-cyan-400 dark:to-indigo-500"
        >
          <span>{language === "bn" ? "এখনই আপডেট করুন" : "Update Now"}</span>
          <ArrowUpRight className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}

/* 3. Anti-Reinstall Timed / Permanent Account Suspended Screen */
export function AccountSuspendedOverlay({
  ban,
  identity,
  nowMs,
  language,
}: {
  ban: ActiveBanMatch;
  identity: UserIdentity;
  nowMs: number;
  language: Language;
}) {
  const isTimed = ban.expiresAtMs !== null;
  const msRemaining = isTimed ? Math.max(0, (ban.expiresAtMs as number) - nowMs) : 0;

  const defaultReason =
    language === "bn"
      ? "আপনার অ্যাকাউন্টটি Havyn AI-এর নীতিমালা লঙ্ঘন বা অ্যাডমিনের সিদ্ধান্তে স্থগিত করা হয়েছে। সহায়তার জন্য হাসিব শিকদারের (@aura_of_wine_) সাথে যোগাযোগ করুন।"
      : "Your access to Havyn AI has been suspended by the administrator (Hasib Shikder) for violating platform guidelines. Reach out to @aura_of_wine_ if you believe this is a mistake.";

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-5">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-2xl dark:bg-[#0A060E]/95" />
      <div className="animate-panel-in relative z-10 w-full max-w-[460px] rounded-[30px] border border-rose-300 bg-white p-7 text-center text-[#0F172A] shadow-[0_32px_90px_-20px_rgba(225,29,72,0.22)] dark:border-rose-500/35 dark:bg-[#160B14] dark:text-white dark:shadow-[0_32px_90px_-20px_rgba(225,29,72,0.35)]">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/12 text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300 dark:shadow-[0_0_32px_-8px_rgba(244,63,94,0.5)]">
          <Ban className="h-8 w-8" />
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-white">
          {language === "bn" ? "অ্যাকাউন্ট স্থগিত করা হয়েছে" : "Account Suspended"}
        </h1>

        {/* Identity Badge */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-left text-[11px] dark:border-white/10 dark:bg-white/[0.04]">
          <div className="min-w-0">
            <div className="text-slate-600 dark:text-slate-400">{language === "bn" ? "নাম" : "Name"}</div>
            <div className="truncate font-semibold text-[#0F172A] dark:text-white">
              {identity.userName || ban.entry.name || "—"}
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-slate-600 dark:text-slate-400">User ID</div>
            <div className="truncate font-mono font-semibold text-rose-700 dark:text-rose-200 tabular-nums">
              {identity.userId || ban.entry.id || "—"}
            </div>
          </div>
          <div className="min-w-0">
            <div className="inline-flex items-center gap-0.5 text-slate-600 dark:text-slate-400">
              <Cpu className="h-2.5 w-2.5" />
              <span>Device</span>
            </div>
            <div className="truncate font-mono font-semibold text-indigo-700 dark:text-indigo-200 tabular-nums">
              {identity.deviceId}
            </div>
          </div>
        </div>

        {/* Reason */}
        <div className="mt-4 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3.5 text-sm leading-relaxed text-[#0F172A] dark:border-rose-400/20 dark:bg-rose-500/[0.08] dark:text-rose-100 whitespace-pre-wrap">
          {ban.entry.reason || defaultReason}
        </div>

        {/* Live Countdown or Permanent Badge */}
        {isTimed ? (
          <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-400/25 dark:bg-amber-500/[0.08]">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-amber-800 dark:text-amber-200/90">
              <Clock className="h-3.5 w-3.5" />
              <span>
                {language === "bn" ? "স্বয়ংক্রিয় আনলক হতে বাকি" : "Unlocks Automatically In"}
              </span>
            </div>
            <div className="mt-1 font-mono text-3xl font-bold tracking-widest text-[#0F172A] dark:text-white tabular-nums">
              {formatRemainingTime(msRemaining)}
            </div>
          </div>
        ) : (
          <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-4 py-1.5 text-xs font-semibold text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-200">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>
              {language === "bn" ? "স্থায়ী স্থগিতাদেশ (Permanent)" : "Permanent Suspension"}
            </span>
          </div>
        )}

        <a
          href={BRAND.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex min-h-[42px] items-center gap-1.5 text-xs font-medium text-slate-700 underline-offset-4 hover:text-[#0F172A] hover:underline dark:text-slate-300 dark:hover:text-white"
        >
          <span>{BRAND.instagramHandle}</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

/* 4. Direct Personal Warning Alert Modal */
export function DirectWarningModal({
  warning,
  language,
  onAcknowledge,
}: {
  warning: UserWarningEntry;
  language: Language;
  onAcknowledge: (id: string) => void;
}) {
  const modalTitle = warning.title?.trim() || "Important Notice";
  return (
    <div
      className="fixed inset-0 z-[99998] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-label={modalTitle}
    >
      <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-xl dark:bg-black/65" />
      <div className="animate-panel-in relative z-10 w-full max-w-[440px] rounded-[28px] border border-amber-400/50 bg-white p-6 sm:p-7 text-[#0F172A] shadow-[0_30px_80px_-20px_rgba(245,158,11,0.25)] dark:border-amber-400/35 dark:bg-[#121626] dark:text-white dark:shadow-[0_30px_80px_-20px_rgba(245,158,11,0.3)]">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/12 text-amber-700 dark:border-amber-300/35 dark:bg-amber-400/15 dark:text-amber-300">
            <MessageSquareWarning className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              {language === "bn" ? "জরুরি ব্যক্তিগত বার্তা" : "Direct Personal Alert"}
            </div>
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-[#0F172A] dark:text-white">
              {modalTitle}
            </h2>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-relaxed text-[#0F172A] dark:border-white/12 dark:bg-white/[0.05] dark:text-slate-100 whitespace-pre-wrap">
          {warning.message}
        </div>

        {warning.timestamp && (
          <p className="mt-2.5 text-[11px] text-slate-600 dark:text-slate-400">
            {new Date(warning.timestamp).toLocaleString(language === "bn" ? "bn-BD" : "en-US")}
          </p>
        )}

        <button
          type="button"
          onClick={() => onAcknowledge(warning.id)}
          className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-amber-200/40 bg-gradient-to-r from-amber-400 to-orange-500 px-5 text-sm font-semibold text-slate-950 shadow-[0_0_28px_-6px_rgba(251,191,36,0.55)] transition-transform hover:scale-[1.01] active:scale-[0.985]"
        >
          <span>{language === "bn" ? "আমি বুঝতে পেরেছি" : "I Understand"}</span>
        </button>
      </div>
    </div>
  );
}

/* 5. One-Time Urgent Broadcast Popup */
export function UrgentBroadcastModal({
  popup,
  language,
  onDismiss,
}: {
  popup: UrgentPopup;
  language: Language;
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[99997] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={popup.title}
    >
      <div
        className="absolute inset-0 bg-slate-900/55 backdrop-blur-lg dark:bg-black/60"
        onClick={() => onDismiss(popup.id)}
        aria-hidden="true"
      />
      <div className="animate-panel-in relative z-10 w-full max-w-[430px] rounded-[28px] border border-cyan-500/35 bg-white p-6 sm:p-7 text-[#0F172A] shadow-2xl dark:border-cyan-400/30 dark:bg-[#141824] dark:text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-cyan-600/25 bg-cyan-500/12 text-cyan-700 dark:border-cyan-300/30 dark:bg-cyan-400/15 dark:text-cyan-300">
              <Megaphone className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-[#0F172A] dark:text-white">
              {popup.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(popup.id)}
            aria-label="Dismiss"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-900/8 dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#0F172A]/85 dark:text-slate-200 whitespace-pre-wrap">
          {popup.message}
        </p>

        <button
          type="button"
          onClick={() => onDismiss(popup.id)}
          className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-cyan-300/40 bg-slate-950 text-sm font-semibold text-white dark:bg-gradient-to-r dark:from-cyan-400 dark:to-indigo-500 dark:text-white dark:shadow-[0_0_24px_-6px_rgba(34,211,238,0.5)]"
        >
          <Bell className="h-4 w-4" />
          <span>{language === "bn" ? "ঠিক আছে" : "Got It"}</span>
        </button>
      </div>
    </div>
  );
}

/* 6. Prominent Glowing Frosted-Glass Live Notice Banner */
export function LiveNoticeBanner({
  text,
  onDismiss,
}: {
  text: string;
  onDismiss: () => void;
}) {
  return (
    <div className="shrink-0 z-20 px-3 sm:px-6 pb-1.5">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 rounded-2xl border border-cyan-500/35 bg-gradient-to-r from-cyan-500/18 via-indigo-500/16 to-cyan-500/18 px-4 py-2.5 text-xs sm:text-[13px] text-[#0F172A] shadow-[0_0_24px_-6px_rgba(34,211,238,0.35),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-2xl dark:border-cyan-300/35 dark:from-cyan-400/[0.14] dark:via-indigo-500/[0.14] dark:to-cyan-400/[0.14] dark:text-cyan-50">
        <div className="flex min-w-0 items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-300" />
          <span className="font-medium leading-snug">{text}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-[#0F172A] hover:bg-slate-900/10 dark:text-cyan-100 dark:hover:bg-white/15"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/* 7. Automatic In-App Update Available Modal (from Firebase appUpdate object) */
export function UpdateAvailableModal({
  update,
  language,
  onLater,
}: {
  update: AppUpdateInfo;
  language: Language;
  onLater: () => void;
}) {
  const t = {
    title: language === "bn" ? "নতুন আপডেট এসেছে" : "Update Available",
    whatsNew: language === "bn" ? "নতুন যা থাকছে" : "What's New",
    updateNow: language === "bn" ? "এখনই আপডেট করুন" : "Update Now",
    later: language === "bn" ? "পরে" : "Later",
  };
  const safeDownloadUrl = safeExternalUrl(update.downloadUrl, BRAND.storeUrl);
  const isForced = Boolean(update.forceUpdate);

  return (
    <div
      className="fixed inset-0 z-[99998] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      <div
        className="absolute inset-0 bg-slate-900/55 backdrop-blur-md dark:bg-black/65"
        onClick={!isForced ? onLater : undefined}
        aria-hidden="true"
      />
      <div className="animate-panel-in relative z-10 w-full max-w-[420px] rounded-[28px] border border-slate-200/90 bg-white p-6 sm:p-7 text-[#0F172A] shadow-2xl dark:border-white/[0.08] dark:bg-[#16181F] dark:text-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
              <Download className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[#0F172A] dark:text-white">
                {t.title}
              </h2>
              <p className="mt-0.5 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                v{CURRENT_APP_VERSION} → v{update.latestVersion}
              </p>
            </div>
          </div>

          {!isForced && (
            <button
              type="button"
              onClick={onLater}
              aria-label={t.later}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-900/6 dark:text-slate-400 dark:hover:bg-white/[0.08]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {update.releaseNotes && (
          <div className="mt-4 rounded-2xl bg-slate-100 p-4 dark:bg-white/[0.04]">
            <div className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.whatsNew}
            </div>
            <p className="text-sm leading-relaxed text-[#0F172A] dark:text-slate-200 whitespace-pre-wrap">
              {update.releaseNotes}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
          <a
            href={safeDownloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-slate-950 px-5 text-sm font-semibold text-white transition-transform hover:scale-[1.01] active:scale-[0.985] dark:bg-white dark:text-[#0E0F12]"
          >
            <span>{t.updateNow}</span>
            <ArrowUpRight className="h-4 w-4" />
          </a>

          {!isForced && (
            <button
              type="button"
              onClick={onLater}
              className="inline-flex min-h-[46px] items-center justify-center rounded-full px-5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-900/[0.05] dark:text-slate-300 dark:hover:bg-white/[0.07] dark:hover:text-white"
            >
              {t.later}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
