"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { SkeletonBox } from "skullet/react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  Layers,
  Lightbulb,
  MessageSquareQuote,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { BuzzBoltIcon, HoneyIcon } from "@/components/icons/PlatformIcons";
import { createClient } from "@/lib/supabase/client";
import type { WeekCountdown } from "@/lib/buzz";
import type { LandingStats } from "@/types/buzz";
import { useLocale, LocaleSwitcher } from "@/components/i18n/LocaleContext";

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
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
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
    // Z-pattern point 2: the GIS button lives in the top-right header slot,
    // so keep it compact (short label on narrow phones).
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
      {/* ── Z-PATTERN · Point 1 (top-left) → Point 2 (top-right) ── */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-5 lg:px-10">
          {/* Point 1: Brand mark */}
          <a href="#top" className="flex shrink-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-0.5">
              <img
                src="/brand/gsa-buzz-mark.png"
                alt=""
                className="h-full w-full object-contain"
              />
            </span>
            <span className="text-base font-bold tracking-tight text-[#0F172A]">
              {t.brand.name}
            </span>
          </a>

          {/* Point 2: Secondary links + Continue with Google */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <nav
              aria-label={isTh ? "เมนูหน้าแรก" : "Landing navigation"}
              className="hidden items-center gap-6 text-sm font-medium text-[#475569] lg:flex"
            >
              <a href="#ecosystem" className="taste-link hover:text-[#0F172A]">
                {isTh ? "ระบบทำงานยังไง" : "How it works"}
              </a>
              <Link href="/guide" className="taste-link hover:text-[#0F172A]">
                {isTh ? "คัมภีร์ขึ้นฟีด" : "Playbook"}
              </Link>
            </nav>
            <LocaleSwitcher compact />
            {googleClientId && gisState !== "fallback" ? (
              <div className="flex min-h-[40px] items-center">
                {gisState === "loading" ? (
                  <SkeletonBox className="h-[40px] w-[120px] rounded-full sm:w-[220px]" />
                ) : null}
                <div
                  ref={buttonHostRef}
                  className={gisState === "ready" ? "flex items-center" : "hidden"}
                />
              </div>
            ) : (
              <button
                type="button"
                disabled={isSigningIn}
                onClick={handleOAuthFallback}
                className="taste-btn inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-3.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
              >
                <OfficialGoogleMark />
                <span className="thai-safe hidden sm:inline">{t.landing.continueGoogle}</span>
                <span className="thai-safe sm:hidden">{isTh ? "เข้าสู่ระบบ" : "Sign in"}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top">
        {/* ── Z-PATTERN · Point 3 (center → bottom-left) → Point 4 (bottom-right CTA) ── */}
        <section
          aria-labelledby="hero-heading"
          className="flex min-h-[calc(100svh-64px)] items-center bg-[#FFFFFF] py-10 lg:py-14"
        >
          <div className="mx-auto grid w-full max-w-[1200px] grid-cols-1 gap-8 px-5 lg:grid-cols-12 lg:grid-rows-[1fr_auto] lg:gap-x-12 lg:gap-y-10 lg:px-10">
            {/* Point 3: Headline + 3 benefit bullets (left, flows down to bottom-left) */}
            <div className="flex flex-col justify-end gap-7 lg:col-span-7 lg:row-span-2">
              <span className="taste-enter-1 tabular-nums inline-flex w-fit items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F172A]">
                <Clock className="h-3.5 w-3.5 text-[#1A73E8]" aria-hidden="true" />
                {t.ticketBar.weekPrefix} {weekCountdown.weekNumber} · {countdownText}
              </span>

              <h1
                id="hero-heading"
                className="taste-enter-1 thai-safe max-w-[16ch] text-[34px] font-bold leading-[1.15] tracking-[-0.025em] text-[#0F172A] sm:text-[44px] lg:text-[52px]"
              >
                {isTh
                  ? "รวมพลัง 500 ชาว #TeamGoogle ป้อนอาหารอัลกอริทึม ดันฟีดไปด้วยกัน"
                  : "500 #TeamGoogle ambassadors feeding the algorithm together"}
              </h1>

              <ul className="taste-enter-2 flex flex-col gap-3.5" role="list">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E8F0FE] text-[#1A73E8]">
                    <Eye className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                  </span>
                  <p className="thai-safe text-base text-[#475569]">
                    <strong className="font-semibold text-[#0F172A]">
                      {isTh ? "การันตี 5 คนแรกดูคลิป" : "First 5 viewers guaranteed"}
                    </strong>
                    {isTh ? " · ดูจริง " : " · real "}
                    <strong className="font-semibold text-[#0F172A]">
                      {isTh ? "25 วินาที" : "25-second"}
                    </strong>
                    {isTh ? " ทุกครั้ง" : " watches"}
                  </p>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FEF7E0] text-[#9A4A00]">
                    <Layers className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                  </span>
                  <p className="thai-safe text-base text-[#475569]">
                    <strong className="font-semibold text-[#0F172A]">
                      {isTh ? "ระบบคิวน้ำตก W1–W7" : "Waterfall queue W1–W7"}
                    </strong>
                    {isTh ? " · คลิปย้อนหลังได้ " : " · retro clips earn "}
                    <strong className="font-semibold text-[#0F172A]">1.5x Retro Bonus</strong>
                  </p>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E6F4EA] text-[#137333]">
                    <Trophy className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                  </span>
                  <p className="thai-safe text-base text-[#475569]">
                    <strong className="font-semibold text-[#0F172A]">
                      {isTh ? "ชิงแชมป์มหาลัย Buzz More" : "University Buzz More war"}
                    </strong>
                    {isTh ? " · คอมเมนต์ดีรับ " : " · great feedback earns "}
                    <strong className="font-semibold text-[#0F172A]">+3 Honey</strong>
                  </p>
                </li>
              </ul>

              <p className="taste-enter-2 tabular-nums text-sm text-[#64748B]">
                {stats.ambassador_count.toLocaleString()} {t.landing.ambassadors} ·{" "}
                {stats.total_buzzes.toLocaleString()} Buzz
              </p>
            </div>

            {/* Supporting product preview (right, between Point 2 and Point 4 — never holds actions) */}
            <div
              className="taste-enter-frame order-last lg:order-none lg:col-span-5 lg:col-start-8 lg:row-start-1"
              aria-hidden="true"
            >
              <div className="taste-lit-panel relative overflow-hidden rounded-3xl border border-[#E2E8F0] p-5">
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.12)]">
                  <div className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-[#E8F0FE] px-2.5 py-1 text-xs font-bold text-[#174EA6]">
                    <BuzzBoltIcon className="h-3.5 w-3.5" />
                    {isTh ? "รับ +10 Buzz More (ภารกิจ W7)" : "Earn +10 Buzz More (W7 mission)"}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#E8F0FE] text-xs font-bold text-[#174EA6]">
                      PK
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F172A]">
                        Pimchanok · KMUTT
                      </p>
                      <p className="text-xs text-[#64748B]">TikTok · Wave 1 (2/5)</p>
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div className="h-full w-2/5 rounded-full bg-[#FBBC04]" />
                  </div>
                  <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]">
                    <MessageSquareQuote
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1A73E8]"
                      aria-hidden="true"
                    />
                    <span className="thai-safe">
                      {isTh
                        ? "ช่วยเช็ก 3 วิแรก น่าหยุดดูไหม"
                        : "Is the first 3-second hook strong?"}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-semibold">
                    <span className="inline-flex h-9 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#0F172A]">
                      {isTh ? "1. ดูคลิปจริง ↗" : "1. Watch clip ↗"}
                    </span>
                    <span className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-[#137333] text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {isTh ? "2. ส่ง Buzz" : "2. Send Buzz"}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[#FBBC04]/60 bg-white px-4 py-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#9A4A00]">
                    <BuzzBoltIcon className="h-3.5 w-3.5" />
                    {isTh ? "รับ +15 (คลิปย้อนหลัง W6)" : "Earn +15 (retro W6)"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                    <HoneyIcon className="h-3.5 w-3.5" />
                    Nattapong · SUT
                  </span>
                </div>
              </div>
            </div>

            {/* Point 4: The ONLY primary CTA, anchored at the end of the Z-path */}
            <div
              id="auth-card"
              className="taste-enter-2 flex flex-col items-stretch gap-2.5 lg:col-span-5 lg:col-start-8 lg:row-start-2 lg:items-end lg:self-end"
            >
              <button
                type="button"
                disabled={isSigningIn}
                onClick={handleOAuthFallback}
                className="taste-btn inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-2xl bg-[#1A73E8] px-7 text-base font-bold text-white shadow-[0_10px_24px_-12px_rgba(26,115,232,0.7)] hover:bg-[#1557B0] disabled:opacity-60 lg:min-w-[300px]"
              >
                <span className="thai-safe">
                  {isTh ? "เริ่มป้อน Buzz เลย" : "Start feeding Buzz"}
                </span>
                <ArrowRight className="taste-arrow h-5 w-5 stroke-[2.25]" aria-hidden="true" />
              </button>
              <p className="thai-safe flex items-center justify-center gap-1.5 text-xs text-[#64748B] lg:justify-end">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#137333]" aria-hidden="true" />
                {isTh
                  ? "ใช้บัญชี Google · ตรวจรหัส GSATHB อัตโนมัติ"
                  : "Google account · GSATHB ID auto-verified"}
              </p>
            </div>
          </div>
        </section>

        {/* SCREEN 2: ECOSYSTEM MECHANICS — 3 Equal-Height Cards with Live Fragments */}
        <section
          id="ecosystem"
          aria-labelledby="ecosystem-heading"
          className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-20 lg:py-24"
        >
          <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-10 px-5 lg:px-10">
            <div className="max-w-2xl space-y-2.5">
              <h2
                id="ecosystem-heading"
                className="thai-safe text-2xl font-bold tracking-[-0.02em] text-[#0F172A] sm:text-3xl"
              >
                {isTh
                  ? "คิวน้ำตก แต้มเกียรติยศจากผู้รับ และกติกาป้องกันการฮั้ว 4 ชั้น"
                  : "Waterfall queue, creator-verified Honey, and four anti-collusion guardrails"}
              </h2>
              <p className="thai-safe text-base text-[#475569]">
                {isTh
                  ? "แยกพลังงานปลดล็อกสิทธิ์ (Buzz) ออกจากคะแนนจัดอันดับบอส (Honey) เพื่อป้องกันแต้มเฟ้อและให้ทุกสถาบันช่วยกันจริง"
                  : "Separating utility energy (Buzz) from prestige merit (Honey) stops point farming while keeping cross-campus support fair."}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Card 1: Waterfall Queue + 1.5x Retro */}
              <article className="taste-card taste-card-interactive flex flex-col justify-between overflow-hidden p-6 pb-0">
                <div className="space-y-2 pb-6">
                  <h3 className="thai-safe text-lg font-semibold text-[#0F172A]">
                    {isTh
                      ? "คิวน้ำตก Week 7 และโบนัส Retro 1.5x"
                      : "Week 7 Waterfall and 1.5x Retro Bonus"}
                  </h3>
                  <p className="thai-safe text-[15px] leading-relaxed text-[#475569]">
                    {isTh
                      ? "ดันคลิป Week 7 ให้ครบ 5 คนแรกก่อน จากนั้นไหลย้อนหลังไปอุ้มคลิป Week 6 ถึง Week 1 พร้อมรับคะแนนมหาลัย +15 Buzz More"
                      : "Fresh Week 7 clips get Wave 1 priority first, then the queue cascades across Weeks 6–1 with +15 Buzz More per retro support."}
                  </p>
                </div>

                <div className="taste-lit-panel -mx-6 mt-auto px-5 pt-5">
                  <div className="space-y-2 rounded-t-xl border border-b-0 border-[#E2E8F0] bg-white p-3.5 text-xs">
                    <div className="flex items-center justify-between rounded-lg bg-[#E8F0FE] px-2.5 py-2 font-semibold text-[#174EA6]">
                      <span>Week 7 · Wave 1 (0–4)</span>
                      <span className="tabular-nums">+10 pts</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-[#FEF7E0] px-2.5 py-2 font-semibold text-[#9A4A00]">
                      <span>Week 6 · Retro 1.5x</span>
                      <span className="tabular-nums">+15 pts</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2.5 py-2 font-medium text-[#475569]">
                      <span>Weeks 5–1 · Backlog Vault</span>
                      <span className="tabular-nums">+15 pts</span>
                    </div>
                  </div>
                </div>
              </article>

              {/* Card 2: Creator-Verified Honey + Guardrails */}
              <article className="taste-card taste-card-interactive flex flex-col justify-between overflow-hidden p-6 pb-0">
                <div className="space-y-2 pb-6">
                  <h3 className="thai-safe text-lg font-semibold text-[#0F172A]">
                    {isTh
                      ? "แต้ม Honey เสกเองไม่ได้ 100%"
                      : "Creator-verified Honey with four guardrails"}
                  </h3>
                  <p className="thai-safe text-[15px] leading-relaxed text-[#475569]">
                    {isTh
                      ? "เจ้าของคลิปมีงบแจกสูงสุด 5 Honey ต่อคลิป ล็อกห้ามแจกซ้ำหน้าเดิมในสัปดาห์ และจำกัดแต้มจากม.เดียวกันไม่เกิน 30%"
                      : "Each clip holds a fixed 5-Honey budget, 1-on-1 weekly lock, Queue-only eligibility, and a 30% same-university cap."}
                  </p>
                </div>

                <div className="taste-lit-panel -mx-6 mt-auto px-5 pt-5">
                  <div className="space-y-2 rounded-t-xl border border-b-0 border-[#E2E8F0] bg-white p-3.5 text-xs">
                    <div className="flex items-center justify-between rounded-lg bg-[#FBBC04] px-2.5 py-2 font-bold text-[#451A03]">
                      <span className="inline-flex items-center gap-1.5">
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        Best Feedback (1/clip)
                      </span>
                      <span className="tabular-nums">+3 Honey · +20 pts</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-[#E6F4EA] px-2.5 py-2 font-semibold text-[#137333]">
                      <span className="inline-flex items-center gap-1.5">
                        <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                        Helpful Tip (2/clip)
                      </span>
                      <span className="tabular-nums">+1 Honey · +10 pts</span>
                    </div>
                    <div className="flex items-center justify-between px-1 pt-1 text-[11px] font-medium text-[#64748B]">
                      <span>1-on-1 Weekly Lock</span>
                      <span>30% Intra-Uni Cap</span>
                    </div>
                  </div>
                </div>
              </article>

              {/* Card 3: 3-Tier Leaderboards + Spotlight */}
              <article
                id="leaderboards"
                className="taste-card taste-card-interactive flex flex-col justify-between overflow-hidden p-6 pb-0"
              >
                <div className="space-y-2 pb-6">
                  <h3 className="thai-safe text-lg font-semibold text-[#0F172A]">
                    {isTh
                      ? "Spotlight 15 นาที และอันดับ 3 ระดับ"
                      : "15-minute Spotlight and 3-tier leaderboards"}
                  </h3>
                  <p className="thai-safe text-[15px] leading-relaxed text-[#475569]">
                    {isTh
                      ? "เผา 5 Honey ปักหมุดคลิปบนสุด 15 นาทีโดยอันดับไม่ตก พร้อมตาราง Live Boss, ทำเนียบแชมป์ W1–W6 และคะแนนรวมซีซัน"
                      : "Burn 5 spendable Honey for a 15-minute Spotlight without lowering your Boss rank across Weekly Live, W1–W6 Hall of Fame, and Season War."}
                  </p>
                </div>

                <div className="taste-lit-panel -mx-6 mt-auto px-5 pt-5">
                  <div className="space-y-2 rounded-t-xl border border-b-0 border-[#E2E8F0] bg-white p-3.5 text-xs">
                    <div className="flex items-center justify-between rounded-lg bg-[#FEF7E0] px-2.5 py-2 font-semibold text-[#451A03]">
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[#9A4A00]" aria-hidden="true" />
                        15m Spotlight Pin
                      </span>
                      <span className="tabular-nums">5 Honey Burn</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2.5 py-2 font-semibold text-[#0F172A]">
                      <span className="inline-flex items-center gap-1.5">
                        <Crown className="h-3.5 w-3.5 text-[#FBBC04]" aria-hidden="true" />
                        Weekly Boss + Hall of Fame
                      </span>
                      <span className="tabular-nums text-[#1A73E8]">W1–W7</span>
                    </div>
                    <div className="flex items-center justify-between px-1 pt-1 text-[11px] font-medium text-[#64748B]">
                      <span>Season University War</span>
                      <span>UTC+7 Reset</span>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>
      </main>

      {/* SCREEN 3: CLOSING CTA & FOOTER — Dark Surface Band */}
      <footer className="bg-[#0F172A] text-white">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-12 px-5 py-16 lg:px-10 lg:py-20">
          <div className="flex flex-col items-start justify-between gap-6 border-b border-white/10 pb-12 md:flex-row md:items-end">
            <div className="max-w-xl space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5">
                  <img
                    src="/brand/gsa-buzz-mark.png"
                    alt="GSA Buzz"
                    className="h-full w-full object-contain"
                  />
                </span>
                <span className="text-sm font-semibold text-[#FBBC04]">
                  #TeamGoogle Thailand · Batch 2
                </span>
              </div>
              <h2 className="thai-safe text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
                {isTh
                  ? "ยืนยันรหัส GSATHB และปลดล็อกตั๋วภารกิจใบที่ 1 ทันที"
                  : "Verify your GSATHB ID and unlock Ticket #1 right away"}
              </h2>
            </div>

            <button
              type="button"
              disabled={isSigningIn}
              onClick={handleOAuthFallback}
              className="taste-btn inline-flex min-h-[52px] shrink-0 items-center gap-2.5 rounded-xl bg-[#FBBC04] px-6 text-sm font-bold text-[#451A03] hover:bg-[#F5B400] disabled:opacity-60"
            >
              <Zap className="h-4 w-4 fill-[#451A03] stroke-[1.75]" aria-hidden="true" />
              <span className="thai-safe">{isTh ? "เริ่มป้อน Buzz เลย" : "Start feeding Buzz"}</span>
              <ArrowRight className="taste-arrow h-4 w-4 stroke-[2]" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 text-xs text-[#94A3B8] sm:flex-row sm:items-center">
            <p className="thai-safe">
              GSA Buzz · [Batch 2] Google Student Ambassador Thailand ·{" "}
              {stats.total_clips.toLocaleString()} {t.landing.activeClips} ·{" "}
              {stats.total_buzzes.toLocaleString()} Buzz
            </p>
            <div className="flex items-center gap-5">
              <Link href="/terms" className="taste-link text-[#CBD5E1] hover:text-white">
                {t.landing.terms}
              </Link>
              <Link href="/privacy" className="taste-link text-[#CBD5E1] hover:text-white">
                {t.landing.privacy}
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
