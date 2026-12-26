import { useEffect, useState } from "react";
import { Download, Loader2, Share2, X } from "lucide-react";
import { Language } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { renderSolutionCardDataUrl } from "../utils/shareCard";

interface ShareCardModalProps {
  open: boolean;
  question: string;
  answer: string;
  language: Language;
  onClose: () => void;
}

export function ShareCardModal({ open, question, answer, language, onClose }: ShareCardModalProps) {
  const t = getStrings(language);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setRendering(true);
    setDataUrl(null);
    renderSolutionCardDataUrl(question, answer)
      .then((url) => {
        if (active) {
          setDataUrl(url);
          setRendering(false);
        }
      })
      .catch(() => {
        if (active) setRendering(false);
      });
    return () => {
      active = false;
    };
  }, [open, question, answer]);

  if (!open) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.download = `havyn-ai-solution-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
  };

  const handleNativeShare = async () => {
    if (!dataUrl) return;
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], "havyn-ai-solution.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Havyn AI Solution Card",
          text: "Shared from Havyn AI — Engineered by Hasib Shikder",
        });
        return;
      }
    } catch {
      // Fall back to direct download
    }
    handleDownload();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.shareModalTitle}
    >
      <div className="absolute inset-0 bg-black/65 backdrop-blur-md" onClick={onClose} aria-hidden="true" />
      <div className="glass-panel-strong animate-panel-in relative z-10 flex max-h-[92dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-[28px] p-5 sm:p-6">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-900/10 dark:border-white/10">
          <h2 className="text-base font-semibold tracking-tight text-slate-950 dark:text-white">
            {t.shareModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-900/8 dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto havyn-scroll rounded-2xl border border-slate-900/10 bg-black/20 p-2 dark:border-white/10">
          {rendering || !dataUrl ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-sm text-slate-500 dark:text-slate-300">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span>{t.shareRendering}</span>
            </div>
          ) : (
            <img
              src={dataUrl}
              alt="Havyn AI Solution Card"
              className="w-full rounded-xl object-contain"
            />
          )}
        </div>

        <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
          {t.shareFooterNote}
        </p>

        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!dataUrl}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-slate-950 px-4 text-sm font-semibold text-white transition-transform hover:scale-[1.01] disabled:opacity-50 dark:bg-white dark:text-[#090A0F]"
          >
            <Download className="h-4 w-4" />
            <span>{t.shareDownload}</span>
          </button>
          <button
            type="button"
            onClick={handleNativeShare}
            disabled={!dataUrl}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-900/15 bg-white/75 px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-white disabled:opacity-50 dark:border-white/18 dark:bg-white/[0.08] dark:text-white dark:hover:bg-white/[0.14]"
          >
            <Share2 className="h-4 w-4" />
            <span>{t.shareNative}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
