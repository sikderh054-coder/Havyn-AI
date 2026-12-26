import React, { useState } from "react";
import { ArrowRight, BadgeCheck, Cpu, ShieldCheck, User } from "lucide-react";
import { BRAND, Language, VipPassData } from "../types/havyn";
import { getStrings } from "../utils/i18n";
import { HavynLogoMark } from "./HavynLogo";

interface VipWelcomePassProps {
  pass: VipPassData;
  deviceId: string;
  language: Language;
  requireRegistration?: boolean;
  onEnter: (userName: string) => void;
}

export function VipWelcomePass({
  pass,
  deviceId,
  language,
  requireRegistration = false,
  onEnter,
}: VipWelcomePassProps) {
  const t = getStrings(language);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 40 });
  const [nameInput, setNameInput] = useState(pass.userName || "");
  const [nameError, setNameError] = useState<string | null>(null);

  const isFirstTimeRegistration = requireRegistration || !pass.registered;
  const displayName = nameInput.trim() || (language === "bn" ? "সম্মানিত সদস্য" : "Valued Member");
  const effectiveDeviceId = pass.deviceId || deviceId;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 16;
    const rx = (0.5 - py) * 14;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100 });
  };

  const resetTilt = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 40 });
  };

  const issuedDate = new Date(pass.issuedAt).toLocaleDateString(
    language === "bn" ? "bn-BD" : "en-US",
    { year: "numeric", month: "short", day: "numeric" }
  );

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = nameInput.trim();
    if (isFirstTimeRegistration && cleaned.length < 2) {
      setNameError(
        language === "bn"
          ? "অনুগ্রহ করে আপনার নাম লিখুন (কমপক্ষে ২ অক্ষর)।"
          : "Please enter your name (at least 2 characters)."
      );
      return;
    }
    setNameError(null);
    onEnter(cleaned || pass.userName || "Havyn Member");
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#080B14]/95 backdrop-blur-3xl">
      <div className="flex min-h-full w-full flex-col items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
        <div className="relative z-10 flex w-full max-w-[540px] flex-col items-center">
          <p className="mb-3.5 text-xs font-medium tracking-wide text-slate-300/90 whitespace-nowrap">
            {t.vipPassLabel}
          </p>

        {/* 3D Holographic Liquid Glass Membership Pass */}
        <div
          className="animate-vip-enter w-full cursor-pointer select-none"
          style={{ perspective: "1200px" }}
          onPointerMove={handlePointerMove}
          onPointerLeave={resetTilt}
        >
          <div
            className="relative overflow-hidden rounded-[28px] border border-cyan-300/25 bg-[#0C101D] p-5 sm:p-8 text-white shadow-[0_36px_90px_-20px_rgba(0,0,0,0.92),0_0_42px_-18px_rgba(34,211,238,0.28),inset_0_1px_0_rgba(255,255,255,0.32)] transition-transform duration-200 ease-out"
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transformStyle: "preserve-3d",
            }}
          >
            {/* Generated brushed black-titanium holographic foil texture */}
            <img
              src={BRAND.vipFoilImage}
              alt=""
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55 mix-blend-screen"
            />

            {/* Dynamic pointer-reactive specular glare */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-200"
              style={{
                background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.22) 0%, rgba(165,243,252,0.1) 28%, rgba(255,255,255,0) 64%)`,
              }}
            />

            {/* Continuous soft prismatic shimmer sweep */}
            <div
              aria-hidden="true"
              className="animate-holo-sweep pointer-events-none absolute inset-y-0 left-0 w-[44%]"
              style={{
                background:
                  "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.16) 50%, rgba(255,255,255,0) 100%)",
              }}
            />

            {/* Inner dark scrim ensuring crisp 4.5:1 text contrast */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0C101D]/55 via-black/30 to-[#083344]/55"
            />

            <div className="relative z-10 flex flex-col justify-between gap-6">
              {/* Top Row: Emblem + Verified Access */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <HavynLogoMark size="md" className="shrink-0 border-white/30 bg-white/15 text-white" />
                  <div className="min-w-0">
                    <div className="truncate text-base sm:text-lg font-semibold tracking-tight text-white whitespace-nowrap">
                      {BRAND.name}
                    </div>
                    <div className="truncate text-[11px] sm:text-xs text-slate-300/90 whitespace-nowrap">
                      {t.vipEcosystem}
                    </div>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-400/15 px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-semibold tracking-wide text-emerald-100 backdrop-blur-md whitespace-nowrap shrink-0">
                  <BadgeCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                  <span>{t.vipVerified}</span>
                </div>
              </div>

              {/* Live Cardholder Name Display */}
              <div className="space-y-2 rounded-2xl border border-white/14 bg-white/[0.06] px-4 py-3.5 backdrop-blur-md">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-cyan-200/80">
                      {language === "bn" ? "সদস্যের নাম" : "Cardholder Name"}
                    </div>
                    <div className="mt-0.5 truncate text-lg sm:text-xl font-semibold tracking-tight text-white">
                      {displayName}
                    </div>
                  </div>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/25 bg-cyan-400/10">
                    <User className="h-4.5 w-4.5 text-cyan-200" />
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-200/85">
                  “{t.vipCreatorLine}”
                </p>
              </div>

              {/* Bottom Row: User ID + Device ID + Issued Date */}
              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-white/14 pt-4">
                <div className="flex flex-wrap items-end gap-5">
                  <div className="space-y-0.5">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-slate-300/75">
                      {t.vipMemberId}
                    </div>
                    <div className="font-mono text-base sm:text-lg font-semibold tracking-wider text-white tabular-nums">
                      {pass.memberId}
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-slate-300/70">
                      <Cpu className="h-3 w-3 text-cyan-300/80" />
                      <span>Device</span>
                    </div>
                    <div className="font-mono text-xs sm:text-sm font-semibold tracking-wider text-cyan-200/95 tabular-nums">
                      {effectiveDeviceId}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-right">
                  <div>
                    <div className="text-[10px] font-medium uppercase tracking-wider text-slate-300/75">
                      {t.vipIssued}
                    </div>
                    <div className="text-xs font-medium text-slate-100 tabular-nums">
                      {issuedDate}
                    </div>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                    <ShieldCheck className="h-4.5 w-4.5 text-slate-100" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-3 text-xs text-slate-400">{t.vipHint}</p>

        {/* Inline Name Registration Form */}
        <form onSubmit={handleSubmit} className="mt-5 w-full max-w-[380px] space-y-3">
          {isFirstTimeRegistration ? (
            <div className="space-y-1.5">
              <label
                htmlFor="havyn-vip-name"
                className="block text-center text-xs font-medium text-slate-200"
              >
                Enter Your Name / আপনার নাম লিখুন
              </label>
              <input
                id="havyn-vip-name"
                type="text"
                maxLength={48}
                autoFocus
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (nameError) setNameError(null);
                }}
                placeholder="Enter Your Name / আপনার নাম লিখুন"
                className="min-h-[48px] w-full rounded-2xl border border-cyan-400/30 bg-white/[0.08] px-4 text-center text-sm font-medium text-white placeholder:text-slate-400 backdrop-blur-xl transition-colors focus:border-cyan-300/70 focus:bg-white/[0.12] focus:outline-none focus:ring-2 focus:ring-cyan-400/25"
              />
              {nameError && (
                <p className="text-center text-xs font-medium text-rose-300">
                  {nameError}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <label
                htmlFor="havyn-vip-name-edit"
                className="block text-center text-xs font-medium text-slate-300"
              >
                Enter Your Name / আপনার নাম লিখুন
              </label>
              <input
                id="havyn-vip-name-edit"
                type="text"
                maxLength={48}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Enter Your Name / আপনার নাম লিখুন"
                className="min-h-[44px] w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 text-center text-sm font-medium text-white placeholder:text-slate-400 backdrop-blur-xl focus:border-cyan-300/60 focus:outline-none"
              />
            </div>
          )}

          {/* Primary glowing Enter button */}
          <button
            type="submit"
            className="group inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-cyan-200/40 bg-gradient-to-r from-cyan-400 to-indigo-500 px-7 py-3 text-sm font-semibold text-white shadow-[0_0_36px_-6px_rgba(34,211,238,0.55)] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.985] whitespace-nowrap"
          >
            <span>{t.enterHavyn}</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
          </button>
        </form>
        </div>
      </div>
    </div>
  );
}
