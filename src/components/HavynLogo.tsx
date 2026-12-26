interface HavynLogoMarkProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function HavynLogoMark({ size = "md", className = "" }: HavynLogoMarkProps) {
  const dims =
    size === "sm"
      ? "h-8 w-8 rounded-xl"
      : size === "lg"
      ? "h-12 w-12 rounded-2xl"
      : "h-10 w-10 rounded-[14px]";

  const svgSize = size === "sm" ? 16 : size === "lg" ? 24 : 20;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-slate-900/15 bg-white/80 text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_-10px_rgba(15,23,42,0.3)] backdrop-blur-xl dark:border-white/20 dark:bg-white/[0.09] dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_24px_-12px_rgba(0,0,0,0.9)] ${dims} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/35 via-transparent to-transparent dark:from-white/20"
      />
      <svg
        width={svgSize}
        height={svgSize}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="relative"
      >
        <path
          d="M5.5 4.5V19.5M18.5 4.5V19.5M5.5 12H18.5"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
