export function AmbientBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none" aria-hidden="true">
      {/* Soft modern dark charcoal (#0E0F12) and clean daylight surface (#F9FAFB) */}
      <div className="absolute inset-0 bg-[#F9FAFB] dark:bg-[#0E0F12] transition-colors duration-300" />

      {/* Whisper-subtle top zenith ambient glow */}
      <div
        className="absolute -top-[24%] left-[12%] h-[56vh] w-[76vw] rounded-full blur-[140px] opacity-20 dark:opacity-35"
        style={{
          background:
            "radial-gradient(circle, rgba(99, 102, 241, 0.18) 0%, rgba(56, 189, 248, 0.08) 45%, rgba(14, 15, 18, 0) 75%)",
        }}
      />

      {/* Barely-there bottom depth glow */}
      <div
        className="absolute -bottom-[22%] right-[8%] h-[48vh] w-[54vw] rounded-full blur-[140px] opacity-15 dark:opacity-25"
        style={{
          background:
            "radial-gradient(circle, rgba(14, 165, 233, 0.12) 0%, rgba(14, 15, 18, 0) 75%)",
        }}
      />
    </div>
  );
}
