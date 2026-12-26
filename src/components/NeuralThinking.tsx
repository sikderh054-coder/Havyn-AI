interface NeuralThinkingProps {
  label: string;
}

export function NeuralThinking({ label }: NeuralThinkingProps) {
  return (
    <div
      className="flex items-center gap-3.5 py-1"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      {/* Sleek Liquid Glass animated neural pulse orb */}
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
        <span
          aria-hidden="true"
          className="animate-neural-ring absolute inset-0 rounded-full border border-sky-500/45 dark:border-sky-300/45"
        />
        <span
          aria-hidden="true"
          className="animate-neural-ring absolute inset-0 rounded-full border border-slate-400/35 dark:border-white/30"
          style={{ animationDelay: "950ms" }}
        />
        <span
          aria-hidden="true"
          className="animate-neural-orb absolute inset-1 rounded-full bg-gradient-to-br from-sky-400/60 via-indigo-400/35 to-white/50 blur-[6px] dark:from-sky-300/75 dark:via-slate-200/45 dark:to-white/60"
        />
        <span
          aria-hidden="true"
          className="animate-neural-orb relative h-5 w-5 rounded-full border border-white/75 bg-gradient-to-br from-white via-sky-200 to-sky-400/90 shadow-[inset_0_1px_2px_rgba(255,255,255,0.95),0_0_18px_rgba(56,189,248,0.5)] dark:from-white dark:via-sky-200 dark:to-indigo-300 dark:shadow-[inset_0_1px_3px_rgba(255,255,255,1),0_0_20px_rgba(186,230,253,0.65)]"
        />
      </div>

      {/* Glowing shimmer text */}
      <span className="neural-shimmer-text text-sm font-medium tracking-wide">
        {label}
      </span>
    </div>
  );
}
