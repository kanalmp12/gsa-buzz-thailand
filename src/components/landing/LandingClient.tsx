"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Crown,
  Layers,
  ShieldCheck,
  Trophy,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FOUNDING_MEMBER_LIMIT, type AvatarFrameId } from "@/lib/avatar-frames";
import {
  setPendingHuntCode,
  setPendingReferralCode,
} from "@/lib/local-backup";
import type { WeekCountdown } from "@/lib/buzz";
import { formatUniversityCompact } from "@/lib/universities";
import type { LandingStats } from "@/types/buzz";
import { useLocale, LocaleSwitcher } from "@/components/i18n/LocaleContext";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";
import { CommunityBuzzTree } from "@/components/shared/CommunityBuzzTree";
import { UserAvatar } from "@/components/shared/UserAvatar";

interface GoogleCredentialResponse {
  credential: string;
  select_by?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    nonce?: string;
    ux_mode?: "popup" | "redirect";
    itp_support?: boolean;
    use_fedcm_for_prompt?: boolean;
    auto_select?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
    },
  ) => void;
  prompt: () => void;
  cancel: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

export interface LandingClientProps {
  stats: LandingStats;
  weekCountdown: WeekCountdown;
  authError?: string;
}

async function generateNoncePair(): Promise<{
  rawNonce: string;
  hashedNonce: string;
}> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const rawNonce = btoa(String.fromCharCode(...bytes));
  const encoded = new TextEncoder().encode(rawNonce);
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashedNonce = hashArray
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { rawNonce, hashedNonce };
}

function OfficialGoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
      />
    </svg>
  );
}

/**
 * Custom flat-vector bee swarm artwork — replaces generic boxed preview frames
 * with an airy, unbordered vector composition native to GSA Buzz.
 */
function FlatBeeSwarmIllustration() {
  return (
    <svg
      viewBox="0 0 460 360"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-auto w-full max-w-[460px] select-none"
      aria-hidden="true"
    >
      {/* Subtle geometric honeycomb backdrop (pure flat strokes, no blobs/gradients) */}
      <g stroke="#E2E8F0" strokeWidth="1.5">
        <polygon points="245,48 282,69 282,112 245,133 208,112 208,69" fill="#FFFBEB" />
        <polygon points="319,91 356,112 356,155 319,176 282,155 282,112" fill="#FFFFFF" />
        <polygon points="171,91 208,112 208,155 171,176 134,155 134,112" fill="#FFFFFF" />
        <polygon points="245,133 282,155 282,198 245,219 208,198 208,155" fill="#FEF7E0" />
        <polygon points="319,176 356,198 356,241 319,262 282,241 282,198" fill="#F8FAFC" />
        <polygon points="171,176 208,198 208,241 171,262 134,241 134,198" fill="#F0F7FF" />
        <polygon points="245,219 282,241 282,284 245,305 208,284 208,241" fill="#FFFFFF" />
      </g>

      {/* Dashed flight trails connecting the swarm */}
      <path
        d="M66 254 C 110 218, 138 156, 198 152"
        stroke="#CBD5E1"
        strokeWidth="2"
        strokeDasharray="5 6"
        strokeLinecap="round"
      />
      <path
        d="M96 96 C 148 76, 184 82, 224 102"
        stroke="#FBBC04"
        strokeWidth="2"
        strokeDasharray="5 6"
        strokeLinecap="round"
      />
      <path
        d="M398 110 C 362 152, 336 172, 294 176"
        stroke="#93C5FD"
        strokeWidth="2"
        strokeDasharray="5 6"
        strokeLinecap="round"
      />
      <path
        d="M368 286 C 322 276, 286 250, 264 212"
        stroke="#CBD5E1"
        strokeWidth="2"
        strokeDasharray="5 6"
        strokeLinecap="round"
      />

      {/* Central Hero Flat-Vector Bee */}
      <g transform="translate(206, 128)">
        {/* Wings */}
        <ellipse cx="32" cy="18" rx="18" ry="11" transform="rotate(-24 32 18)" fill="#E8F0FE" stroke="#1A73E8" strokeWidth="2" />
        <ellipse cx="52" cy="18" rx="18" ry="11" transform="rotate(24 52 18)" fill="#E8F0FE" stroke="#1A73E8" strokeWidth="2" />
        {/* Body */}
        <rect x="14" y="24" width="56" height="36" rx="18" fill="#FBBC04" stroke="#0F172A" strokeWidth="2.4" />
        {/* Stripes */}
        <path d="M32 25 V59 M46 25 V59" stroke="#0F172A" strokeWidth="4.5" strokeLinecap="round" />
        {/* Face */}
        <circle cx="59" cy="40" r="2.6" fill="#0F172A" />
        {/* Antennae */}
        <path d="M62 25 C 66 15, 73 14, 76 17" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
        <circle cx="77" cy="17" r="2.2" fill="#1A73E8" />
        {/* Stinger */}
        <path d="M14 42 L6 42" stroke="#0F172A" strokeWidth="2.4" strokeLinecap="round" />
      </g>

      {/* Top-Left Scout Bee */}
      <g transform="translate(74, 70) rotate(-14)">
        <ellipse cx="18" cy="10" rx="10" ry="6" transform="rotate(-22 18 10)" fill="#E8F0FE" stroke="#1A73E8" strokeWidth="1.6" />
        <ellipse cx="29" cy="10" rx="10" ry="6" transform="rotate(22 29 10)" fill="#E8F0FE" stroke="#1A73E8" strokeWidth="1.6" />
        <rect x="8" y="13" width="32" height="20" rx="10" fill="#FBBC04" stroke="#0F172A" strokeWidth="2" />
        <path d="M19 14 V32 M27 14 V32" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
        <circle cx="34" cy="22" r="1.8" fill="#0F172A" />
      </g>

      {/* Top-Right Worker Bee */}
      <g transform="translate(364, 86) scale(-1, 1) rotate(-12)">
        <ellipse cx="18" cy="10" rx="10" ry="6" transform="rotate(-22 18 10)" fill="#E6F4EA" stroke="#188038" strokeWidth="1.6" />
        <ellipse cx="29" cy="10" rx="10" ry="6" transform="rotate(22 29 10)" fill="#E6F4EA" stroke="#188038" strokeWidth="1.6" />
        <rect x="8" y="13" width="32" height="20" rx="10" fill="#FBBC04" stroke="#0F172A" strokeWidth="2" />
        <path d="M19 14 V32 M27 14 V32" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
        <circle cx="34" cy="22" r="1.8" fill="#0F172A" />
      </g>

      {/* Bottom-Left Helper Bee */}
      <g transform="translate(46, 232) rotate(-18)">
        <ellipse cx="16" cy="9" rx="9" ry="5.5" transform="rotate(-20 16 9)" fill="#FEF7E0" stroke="#9A4A00" strokeWidth="1.5" />
        <ellipse cx="26" cy="9" rx="9" ry="5.5" transform="rotate(20 26 9)" fill="#FEF7E0" stroke="#9A4A00" strokeWidth="1.5" />
        <rect x="7" y="12" width="28" height="18" rx="9" fill="#FBBC04" stroke="#0F172A" strokeWidth="1.8" />
        <path d="M17 13 V29 M23 13 V29" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="30" cy="20" r="1.6" fill="#0F172A" />
      </g>

      {/* Bottom-Right Buzz Bee */}
      <g transform="translate(382, 260) scale(-1, 1) rotate(12)">
        <ellipse cx="16" cy="9" rx="9" ry="5.5" transform="rotate(-20 16 9)" fill="#E8F0FE" stroke="#1A73E8" strokeWidth="1.5" />
        <ellipse cx="26" cy="9" rx="9" ry="5.5" transform="rotate(20 26 9)" fill="#E8F0FE" stroke="#1A73E8" strokeWidth="1.5" />
        <rect x="7" y="12" width="28" height="18" rx="9" fill="#FBBC04" stroke="#0F172A" strokeWidth="1.8" />
        <path d="M17 13 V29 M23 13 V29" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="30" cy="20" r="1.6" fill="#0F172A" />
      </g>

      {/* Minimal Floating Accent Hex Dots (Google Accent Palette) */}
      <circle cx="144" cy="64" r="5" fill="#1A73E8" />
      <circle cx="332" cy="62" r="4" fill="#34A853" />
      <circle cx="122" cy="284" r="4.5" fill="#FBBC04" />
      <circle cx="318" cy="306" r="4" fill="#EA4335" />
    </svg>
  );
}

export function LandingClient({
  stats,
  weekCountdown,
  authError,
}: LandingClientProps) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? "";

  const buttonHostRef = useRef<HTMLDivElement | null>(null);
  const rawNonceRef = useRef<string>("");
  const authErrorToastShownRef = useRef(false);

  const [gisState, setGisState] = useState<"loading" | "ready" | "fallback">(
    googleClientId ? "loading" : "fallback",
  );
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [invitedByCode, setInvitedByCode] = useState<string | null>(null);
  const [huntedTargetCode, setHuntedTargetCode] = useState<string | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get("ref")?.trim();
      if (ref && ref.length >= 3 && ref.length <= 32) {
        const clean = ref.toUpperCase();
        setPendingReferralCode(clean);
        setInvitedByCode(clean);
      }
      const hunt = params.get("hunt")?.trim();
      if (hunt && /^GSATHB\d{4}$/i.test(hunt)) {
        const cleanHunt = hunt.toUpperCase();
        setPendingHuntCode(cleanHunt);
        setHuntedTargetCode(cleanHunt);
      }
    } catch {
      // Ignore URL parsing errors
    }
  }, []);

  useEffect(() => {
    if (authError && !authErrorToastShownRef.current) {
      authErrorToastShownRef.current = true;
      toast.error(t.landing.signInErrorTitle, {
        description: t.landing.signInErrorDefault,
        duration: 6000,
      });
    }
  }, [authError, t.landing.signInErrorDefault, t.landing.signInErrorTitle]);

  const initGoogleSignIn = useCallback(async () => {
    const gis = window.google?.accounts?.id;
    const hostEl = buttonHostRef.current;
    if (!gis || !hostEl || !googleClientId) return false;

    const { rawNonce, hashedNonce } = await generateNoncePair();
    rawNonceRef.current = rawNonce;

    gis.initialize({
      client_id: googleClientId,
      nonce: hashedNonce,
      ux_mode: "popup",
      itp_support: true,
      use_fedcm_for_prompt: true,
      callback: async (response: GoogleCredentialResponse) => {
        setIsSigningIn(true);
        const toastId = toast.loading(t.landing.signingIn);

        try {
          const supabase = createClient();
          const { error } = await supabase.auth.signInWithIdToken({
            provider: "google",
            token: response.credential,
            nonce: rawNonceRef.current,
          });

          if (error) {
            toast.update(toastId, {
              type: "error",
              title: t.landing.signInErrorTitle,
              description: error.message,
              duration: 6000,
            });
            setIsSigningIn(false);
            void initGoogleSignIn();
            return;
          }

          toast.dismiss(toastId);
          router.push("/hub");
          router.refresh();
        } catch {
          toast.update(toastId, {
            type: "error",
            title: t.landing.signInErrorTitle,
            description: t.landing.signInErrorDefault,
            duration: 6000,
          });
          setIsSigningIn(false);
        }
      },
    });

    hostEl.innerHTML = "";
    const isNarrow = window.innerWidth < 640;
    gis.renderButton(hostEl, {
      type: "standard",
      theme: "outline",
      size: isNarrow ? "medium" : "large",
      shape: "pill",
      text: isNarrow ? "signin" : "continue_with",
      logo_alignment: "left",
    });

    setGisState("ready");
    return true;
  }, [
    googleClientId,
    router,
    t.landing.signInErrorDefault,
    t.landing.signInErrorTitle,
    t.landing.signingIn,
  ]);

  useEffect(() => {
    if (!googleClientId) {
      setGisState("fallback");
      return;
    }

    let cancelled = false;
    // Fallback timeout so iPad/Safari users ALWAYS see a working Google button
    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) {
        setGisState((prev) => (prev === "loading" ? "fallback" : prev));
      }
    }, 2200);

    async function setup() {
      if (window.google?.accounts?.id) {
        if (!cancelled) await initGoogleSignIn();
        return;
      }

      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src="https://accounts.google.com/gsi/client"]',
      );

      if (existingScript) {
        existingScript.addEventListener(
          "load",
          () => {
            if (!cancelled) void initGoogleSignIn();
          },
          { once: true },
        );
        return;
      }

      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (!cancelled) void initGoogleSignIn();
      };
      script.onerror = () => {
        if (!cancelled) setGisState("fallback");
      };
      document.head.appendChild(script);
    }

    void setup();

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
      try {
        window.google?.accounts?.id?.cancel();
      } catch {
        // Ignore cleanup errors if GIS is not ready.
      }
    };
  }, [googleClientId, initGoogleSignIn]);

  async function handleOAuthFallback() {
    if (isSigningIn) return;
    setIsSigningIn(true);
    const toastId = toast.loading(t.landing.connectGoogle);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        toast.update(toastId, {
          type: "error",
          title: t.landing.signInErrorTitle,
          description: error.message,
          duration: 6000,
        });
        setIsSigningIn(false);
      }
    } catch {
      toast.update(toastId, {
        type: "error",
        title: t.landing.signInErrorTitle,
        description: t.landing.signInErrorDefault,
        duration: 6000,
      });
      setIsSigningIn(false);
    }
  }

  const countdownText =
    locale === "th" ? weekCountdown.formattedTh : weekCountdown.formatted;
  const isTh = locale === "th";

  return (
    <div className="min-h-dvh w-full bg-[#FFFFFF] text-[#0F172A]">
      {/* Quiet Top Bar — Z-Pattern Point 1 (Left) → Point 2 (Right) */}
      <header className="sticky top-0 z-40 border-b border-[#F1F5F9] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1160px] items-center justify-between gap-3 px-5 lg:px-10">
          <a href="#top" className="flex shrink-0 items-center gap-2.5">
            <img
              src="/brand/gsa-buzz-mark.png"
              alt="GSA Buzz"
              className="h-8 w-8 object-contain"
            />
            <span className="text-base font-semibold tracking-tight text-[#0F172A]">
              {t.brand.name}
            </span>
          </a>

          <div className="flex items-center gap-3 sm:gap-5">
            <nav
              aria-label={isTh ? "เมนูหน้าแรก" : "Landing navigation"}
              className="hidden items-center gap-6 text-sm font-medium text-[#64748B] md:flex"
            >
              <Link href="/map" className="font-semibold text-[#1A73E8] transition-colors hover:text-[#1557B0]">
                {isTh ? "แผนที่สด 77 จังหวัด" : "Live 77-Province Map"}
              </Link>
              <a href="#how" className="transition-colors hover:text-[#0F172A]">
                {isTh ? "ระบบทำงานยังไง" : "How it works"}
              </a>
              <Link href="/guide" className="transition-colors hover:text-[#0F172A]">
                {isTh ? "คัมภีร์ขึ้นฟีด" : "Playbook"}
              </Link>
            </nav>

            <ThemeToggleCompact />
            <LocaleSwitcher compact />

            {/* Guaranteed visible Continue with Google button */}
            <div className="flex items-center">
              <div
                ref={buttonHostRef}
                className={gisState === "ready" ? "flex items-center" : "hidden"}
              />
              {gisState !== "ready" ? (
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={handleOAuthFallback}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-[#0F172A] shadow-[0_1px_4px_rgba(15,23,42,0.1)] ring-1 ring-[#E2E8F0] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
                >
                  <OfficialGoogleMark />
                  <span className="thai-safe hidden sm:inline">
                    {t.landing.continueGoogle}
                  </span>
                  <span className="thai-safe sm:hidden">
                    {isTh ? "เข้าสู่ระบบ" : "Sign in"}
                  </span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {/* Clean, Spacious Hero — Pure #FFFFFF Canvas, Zero Boxy Templates */}
      <main id="top">
        <section
          aria-labelledby="hero-heading"
          className="flex min-h-[calc(100svh-64px)] items-center py-12 lg:py-16"
        >
          <div className="mx-auto grid w-full max-w-[1160px] grid-cols-1 items-center gap-12 px-5 lg:grid-cols-12 lg:gap-10 lg:px-10">
            {/* Left: Editorial Headline + Concise Value Points */}
            <div className="flex flex-col gap-7 lg:col-span-6">
              {huntedTargetCode || invitedByCode ? (
                <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#FBBC04]/60 bg-[#FFFBEB] px-3.5 py-1.5 text-xs font-semibold text-[#9A4A00]">
                  <Trophy className="h-3.5 w-3.5 shrink-0 text-[#B45309]" aria-hidden="true" />
                  <span className="thai-safe">
                    {huntedTargetCode
                      ? isTh
                        ? `เพื่อน${invitedByCode ? `รหัส ${invitedByCode}` : ""}กำลังตามหารหัส ${huntedTargetCode} ในสมุดรุ่น! เข้าสู่ระบบปลดล็อกช่องรับ +30 แต้ม`
                        : `${invitedByCode ? `${invitedByCode} is` : "A peer is"} hunting ${huntedTargetCode} in the Mystery Dex! Sign in to unlock (+30 pts)`
                      : isTh
                        ? `เพื่อนรหัส ${invitedByCode} ชวนคุณมาช่วยแบกมหาลัย · เข้าสู่ระบบรับ +30 แต้มทันที`
                        : `Invited by ${invitedByCode} · Sign in to claim +30 University Pts`}
                  </span>
                </div>
              ) : null}
              <div className="inline-flex w-fit items-center gap-2 text-xs font-medium text-[#64748B]">
                <Clock className="h-3.5 w-3.5 text-[#1A73E8]" aria-hidden="true" />
                <span className="tabular-nums">
                  {t.ticketBar.weekPrefix} {weekCountdown.weekNumber} · {countdownText}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {stats.ambassador_count.toLocaleString()} {t.landing.ambassadors}
                </span>
              </div>

              <h1
                id="hero-heading"
                className="thai-safe text-[32px] font-semibold leading-[1.22] tracking-[-0.02em] text-[#0F172A] sm:text-[42px] lg:text-[46px]"
              >
                {isTh ? (
                  <>
                    รวมพลัง 500 ชาว #TeamGoogle
                    <br className="hidden sm:inline" /> ป้อนอาหารอัลกอริทึม ดันฟีดไปด้วยกัน
                  </>
                ) : (
                  "500 #TeamGoogle ambassadors feeding the algorithm together"
                )}
              </h1>

              <ul className="flex flex-col gap-4" role="list">
                <li className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#1A73E8] stroke-[1.75]"
                    aria-hidden="true"
                  />
                  <p className="thai-safe text-[15px] leading-relaxed text-[#475569]">
                    <strong className="font-semibold text-[#0F172A]">
                      {isTh ? "การันตี 5 คนแรกดูคลิป" : "First 5 viewers guaranteed"}
                    </strong>
                    {isTh
                      ? " · ดูจริงในแอป 25 วินาที พร้อมไลก์และคอมเมนต์"
                      : " · 25 seconds in the real app with genuine comments"}
                  </p>
                </li>
                <li className="flex items-start gap-3">
                  <Layers
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309] stroke-[1.75]"
                    aria-hidden="true"
                  />
                  <p className="thai-safe text-[15px] leading-relaxed text-[#475569]">
                    <strong className="font-semibold text-[#0F172A]">
                      {isTh ? "ระบบคิวน้ำตก W1–W7" : "Waterfall queue W1–W7"}
                    </strong>
                    {isTh
                      ? " · คลิปใหม่ขึ้นก่อน คลิปย้อนหลังรับ 1.5x Retro Bonus"
                      : " · fresh clips first, retro clips earn 1.5x Retro Bonus"}
                  </p>
                </li>
                <li className="flex items-start gap-3">
                  <Trophy
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#188038] stroke-[1.75]"
                    aria-hidden="true"
                  />
                  <p className="thai-safe text-[15px] leading-relaxed text-[#475569]">
                    <strong className="font-semibold text-[#0F172A]">
                      {isTh ? "ศึกชิงพื้นที่ 77 จังหวัด + 6 ฐานต่างประเทศ" : "77-Province + 6 Global Outpost Map"}
                    </strong>
                    {isTh
                      ? " · ทั้ง GSA และกองเชียร์ภายนอกร่วมปั๊มใจกู้ศักดิ์ศรีมหาลัยได้ทันที"
                      : " · GSAs & Campus Supporters rally together to conquer their province"}
                  </p>
                </li>
              </ul>

              {/* Primary CTA + Live Public Territory Map Preview */}
              <div className="flex flex-col items-start gap-3 pt-1">
                <div className="flex w-full flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={handleOAuthFallback}
                    className="taste-btn inline-flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-[#0F172A] px-8 text-base font-semibold text-white shadow-[0_12px_28px_-12px_rgba(15,23,42,0.45)] hover:bg-[#1E293B] disabled:opacity-60 sm:w-auto"
                  >
                    <span className="thai-safe">
                      {isTh ? "เริ่มป้อน Buzz เลย" : "Start feeding Buzz"}
                    </span>
                    <ArrowRight className="taste-arrow h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  </button>

                  <Link
                    href="/map"
                    className="taste-btn inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-6 text-sm font-semibold text-[#0F172A] hover:border-[#1A73E8] hover:bg-[#F8FBFF] hover:text-[#174EA6] sm:w-auto"
                  >
                    <span className="thai-safe">
                      {isTh ? "ดูแผนที่สด 77 จังหวัด" : "Explore Live 77-Province Map"}
                    </span>
                    <ArrowRight className="taste-arrow h-4 w-4 stroke-[2]" aria-hidden="true" />
                  </Link>
                </div>
                <p className="thai-safe flex items-center gap-1.5 text-xs text-[#64748B]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#188038]" aria-hidden="true" />
                  <span>
                    {isTh
                      ? "เข้าใช้งานด้วยบัญชี Google · ตรวจรหัส GSATHB อัตโนมัติ"
                      : "Sign in with Google · GSATHB ID verified automatically"}
                  </span>
                </p>
              </div>

              {/* Founding 100 Live Seat Counter + Active Avatars + University Roll Call */}
              {(() => {
                const joinedCount = Math.max(0, stats.ambassador_count);
                const seatsLeft = Math.max(0, FOUNDING_MEMBER_LIMIT - joinedCount);
                const progressPct = Math.min(
                  100,
                  Math.round((joinedCount / FOUNDING_MEMBER_LIMIT) * 100),
                );
                const activeAvatars = stats.active_avatars ?? [];
                const rollCall = stats.university_roll_call ?? [];

                return (
                  <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#FDE68A]">
                        <Crown className="h-3 w-3 stroke-[2.2]" aria-hidden="true" />
                        <span>FOUNDING 100</span>
                      </span>
                      <span className="tabular-nums text-xs font-bold text-[#0F172A]">
                        {Math.min(joinedCount, FOUNDING_MEMBER_LIMIT)} / {FOUNDING_MEMBER_LIMIT}{" "}
                        <span className="font-medium text-[#64748B]">
                          {seatsLeft > 0
                            ? isTh
                              ? `(เหลือ ${seatsLeft} ที่นั่ง)`
                              : `(${seatsLeft} seats left)`
                            : isTh
                              ? "(ปิดรับครบแล้ว)"
                              : "(Full)"}
                        </span>
                      </span>
                    </div>

                    {/* Crisp Obsidian-Gold Progress Bar */}
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0F172A] via-[#B45309] to-[#FBBC04] transition-all duration-500"
                        style={{ width: `${Math.max(4, progressPct)}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      {activeAvatars.length > 0 ? (
                        <div className="flex items-center gap-2.5">
                          <div className="flex items-center -space-x-2">
                            {activeAvatars.slice(0, 6).map((m) => (
                              <UserAvatar
                                key={m.uid}
                                src={m.avatar_url}
                                name={m.nickname}
                                size="xs"
                                frame={(m.avatar_frame as AvatarFrameId | undefined) ?? "none"}
                                className="ring-2 ring-[#F8FAFC]"
                              />
                            ))}
                          </div>
                          <p className="thai-safe text-xs text-[#475569]">
                            {isTh
                              ? "สมัครใน 100 คนแรก + ช่วย 3 คลิป รับกรอบ Limited ปิดแจกถาวร"
                              : "First 100 members + 3 Buzzes unlock the permanent Founding 100 frame"}
                          </p>
                        </div>
                      ) : (
                        <p className="thai-safe text-xs text-[#475569]">
                          {isTh
                            ? "สมัครใน 100 คนแรก + ช่วย 3 คลิป รับกรอบรุ่นบุกเบิก Limited ถาวร"
                            : "Join among the first 100 + 3 Buzzes for the limited Founding 100 frame"}
                        </p>
                      )}
                    </div>

                    {rollCall.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E2E8F0] pt-2.5">
                        <span className="thai-safe text-[11px] font-semibold text-[#64748B]">
                          {isTh ? "มหาลัยที่เข้าแล้ว:" : "Active campuses:"}
                        </span>
                        {rollCall.slice(0, 6).map((item) => {
                          const shortUni =
                            formatUniversityCompact(item.university, locale) ||
                            item.university;
                          return (
                            <span
                              key={item.university}
                              className="thai-safe tabular-nums inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#0F172A]"
                            >
                              <span>{shortUni}</span>
                              <span className="text-[#64748B]">{item.member_count}</span>
                            </span>
                          );
                        })}
                        {rollCall.length > 6 ? (
                          <span className="tabular-nums text-[11px] font-medium text-[#64748B]">
                            +{rollCall.length - 6} {isTh ? "สถาบัน" : "more"}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })()}
            </div>

            {/* Right: Custom Flat-Vector Bee Swarm + Live 10,000 Buzz Tree */}
            <div className="flex flex-col items-center justify-center gap-5 lg:col-span-6">
              <FlatBeeSwarmIllustration />
              <div className="w-full max-w-[440px]">
                <CommunityBuzzTree
                  totalBuzzes={stats.total_buzzes}
                  variant="compact"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Simple 3-Step Strip — Clean Flat Layout, No Boxy Clutter */}
        <section id="how" className="border-t border-[#F1F5F9] bg-[#FAFAFA] py-16">
          <div className="mx-auto grid w-full max-w-[1160px] grid-cols-1 gap-8 px-5 md:grid-cols-3 lg:px-10">
            <div className="flex flex-col gap-2">
              <span className="tabular-nums text-xs font-semibold text-[#1A73E8]">01</span>
              <h2 className="thai-safe text-base font-semibold text-[#0F172A]">
                {isTh ? "เปิดแอปดูคลิปเพื่อน 25 วินาที" : "Watch in the real app for 25s"}
              </h2>
              <p className="thai-safe text-sm leading-relaxed text-[#64748B]">
                {isTh
                  ? "กดไลก์และคอมเมนต์ใน TikTok, IG Reels หรือ Shorts จริง เพื่อส่งสัญญาณให้อัลกอริทึมเปิดการมองเห็น"
                  : "Like and comment directly on TikTok, Reels, or Shorts to signal real engagement to the algorithm."}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <span className="tabular-nums text-xs font-semibold text-[#B45309]">02</span>
              <h2 className="thai-safe text-base font-semibold text-[#0F172A]">
                {isTh ? "กลับมาส่ง Buzz ปลดล็อกตั๋ว" : "Return to verify & unlock tickets"}
              </h2>
              <p className="thai-safe text-sm leading-relaxed text-[#64748B]">
                {isTh
                  ? "ส่งคอมเมนต์รับ +10 ถึง +15 Buzz More ทันที พร้อมปลดล็อกตั๋วส่งคลิปสัปดาห์ปัจจุบันและย้อนหลัง W1–W6"
                  : "Verify your comment for +10 to +15 Buzz More and unlock current and W1–W6 backlog tickets."}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <span className="tabular-nums text-xs font-semibold text-[#188038]">03</span>
              <h2 className="thai-safe text-base font-semibold text-[#0F172A]">
                {isTh ? "แจก Honey และพามหาลัยขึ้นโพเดียม" : "Award Honey & climb the podium"}
              </h2>
              <p className="thai-safe text-sm leading-relaxed text-[#64748B]">
                {isTh
                  ? "เจ้าของคลิปมอบ +3 Honey ให้คอมเมนต์ที่ช่วยได้จริง ทุกคะแนนรวมขึ้นโพเดียมมหาวิทยาลัยอันดับ 1"
                  : "Creators award +3 Honey to genuinely helpful feedback while every point boosts your campus podium."}
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#F1F5F9] bg-white">
        <div className="mx-auto flex w-full max-w-[1160px] flex-col items-start justify-between gap-4 px-5 py-8 text-xs text-[#64748B] sm:flex-row sm:items-center lg:px-10">
          <div className="flex items-center gap-2">
            <Zap className="h-3.5 w-3.5 text-[#FBBC04]" aria-hidden="true" />
            <span className="thai-safe">
              GSA Buzz · Batch 2 Thailand · {stats.total_clips.toLocaleString()}{" "}
              {t.landing.activeClips} · {stats.total_buzzes.toLocaleString()} Buzz
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/guide" className="hover:text-[#0F172A]">
              {isTh ? "คัมภีร์ขึ้นฟีด" : "Playbook"}
            </Link>
            <Link href="/terms" className="hover:text-[#0F172A]">
              {t.landing.terms}
            </Link>
            <Link href="/privacy" className="hover:text-[#0F172A]">
              {t.landing.privacy}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
