import { BRAND } from "../types/havyn";

export function AmbientBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none" aria-hidden="true">
      {/* Midnight Aurora deep slate-indigo canvas in dark mode, pearl mist in light mode */}
      <div className="absolute inset-0 bg-[#F2F4F8] dark:bg-[#0C101D] transition-colors duration-300" />

      {/* Generated smoked-glass refraction artwork */}
      <img
        src={BRAND.ambientImage}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover opacity-[0.12] dark:opacity-[0.38] mix-blend-normal dark:mix-blend-screen scale-105 transition-opacity duration-500"
      />

      {/* Rich Deep Indigo Aurora Glow (#1E1B4B) — top-left */}
      <div
        className="absolute -top-[18%] -left-[8%] h-[68vh] w-[62vw] rounded-full blur-[110px] opacity-30 dark:opacity-90"
        style={{
          background:
            "radial-gradient(circle, rgba(49, 46, 129, 0.58) 0%, rgba(30, 27, 75, 0.42) 45%, rgba(12, 16, 29, 0) 75%)",
        }}
      />

      {/* Soft Luminous Cyan Aurora Glow (#083344) — bottom-right */}
      <div
        className="absolute -bottom-[16%] -right-[6%] h-[62vh] w-[58vw] rounded-full blur-[110px] opacity-25 dark:opacity-85"
        style={{
          background:
            "radial-gradient(circle, rgba(8, 145, 178, 0.36) 0%, rgba(8, 51, 68, 0.52) 45%, rgba(12, 16, 29, 0) 75%)",
        }}
      />

      {/* Delicate center-right indigo-cyan depth wash */}
      <div
        className="absolute top-[22%] right-[18%] h-[42vh] w-[42vw] rounded-full blur-[130px] opacity-15 dark:opacity-45"
        style={{
          background:
            "radial-gradient(circle, rgba(99, 102, 241, 0.24) 0%, rgba(34, 211, 238, 0.14) 48%, rgba(12, 16, 29, 0) 78%)",
        }}
      />

      {/* Measured contrast veil so cards pop with crisp depth */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/55 via-white/32 to-white/68 dark:from-[#0C101D]/30 dark:via-[#0C101D]/18 dark:to-[#0C101D]/55" />
    </div>
  );
}
