"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { SkeletonBox } from "skullet/react";
import {
  Clock,
  HeartHandshake,
  HelpCircle,
  ShieldCheck,
  UserRound,
  Users,
  Video,
  X,
  Zap,
} from "lucide-react";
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
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (authError && !authErrorToastShownRef.current) {
      authErrorToastShownRef.current = true;
      toast.error(t.landing.signInErrorTitle, {
        description: t.landing.signInErrorDefault,
        duration: 6000,
      });
    }
  }, [authError, t.landing.signInErrorDefault, t.landing.signInErrorTitle]);

  useEffect(() => {
    if (!helpOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setHelpOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [helpOpen]);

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
    const availableWidth = hostEl.clientWidth > 0 ? hostEl.clientWidth - 4 : 320;
    const width = Math.min(368, Math.max(240, availableWidth));
    gis.renderButton(hostEl, {
      type: "standard",
      theme: "outline",
      size: "large",
      shape: "rectangular",
      text: "continue_with",
      logo_alignment: "left",
      width,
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

  const headingLine1 =
    authMode === "signup" ? t.landing.signUpTitleLine1 : t.landing.logInTitleLine1;
  const headingLine2 =
    authMode === "signup" ? t.landing.signUpTitleLine2 : t.landing.logInTitleLine2;

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#F5F5F5] text-[#161823]">
      {/* Desktop Top Navigation Bar (>= 1024px) */}
      <header className="hidden lg:mx-auto lg:flex lg:w-full lg:max-w-[1160px] lg:items-center lg:justify-between lg:px-10 lg:pb-2 lg:pt-6">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-0.5">
            <img
              src="/brand/gsa-buzz-mark.png"
              alt="GSA Buzz"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="text-lg font-bold tracking-tight text-[#0F172A]">
            {t.brand.name}
          </span>
          <span className="rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-xs font-semibold text-[#B45309]">
            {t.brand.batch}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#475569]">
            <Clock className="h-4 w-4 text-[#1A73E8] stroke-[1.75]" aria-hidden="true" />
            <span className="thai-safe tabular-nums">
              {t.ticketBar.weekPrefix} {weekCountdown.weekNumber} · {countdownText}
            </span>
          </div>
          <LocaleSwitcher />
        </div>
      </header>

      {/* Main Responsive Stage: Full-Screen Phone on Mobile, 12-Col Editorial Split on Desktop */}
      <main className="flex w-full flex-1 flex-col md:items-center md:justify-center lg:mx-auto lg:grid lg:max-w-[1160px] lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-10 lg:py-4">
        {/* Left Editorial + Live Pulse Column (Desktop >= 1024px) */}
        <section className="hidden lg:col-span-6 lg:flex lg:flex-col lg:gap-5 xl:col-span-7">
          <div className="flex flex-col gap-3">
            <p className="thai-safe text-xs font-semibold text-[#1A73E8]">
              {t.brand.cohortTag}
            </p>
            <h2 className="thai-safe max-w-xl text-[38px] font-bold leading-[1.14] tracking-[-0.025em] text-[#0F172A] xl:text-[44px]">
              {t.landing.headline}
            </h2>
            <p className="thai-safe max-w-lg text-[15px] leading-relaxed text-[#475569]">
              {t.landing.description}
            </p>
          </div>

          {/* Live Weekly Pulse Card */}
          <div
            aria-label={t.landing.pulseLabel}
            className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_6px_24px_rgba(15,23,42,0.04)]"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="thai-safe inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                <Zap className="h-4 w-4 text-[#FBBC04] fill-[#FBBC04] stroke-[2]" aria-hidden="true" />
                {t.landing.pulseLabel}
              </span>
              <span className="tabular-nums rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-medium text-[#475569]">
                {stats.week_id || weekCountdown.weekId}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-0.5 rounded-xl bg-[#F8FAFC] px-3.5 py-3">
                <span className="tabular-nums text-2xl font-bold tracking-tight text-[#0F172A]">
                  {stats.total_buzzes.toLocaleString()}
                </span>
                <span className="thai-safe truncate text-xs text-[#64748B]">
                  Buzz
                </span>
              </div>

              <div className="flex flex-col gap-0.5 rounded-xl bg-[#F8FAFC] px-3.5 py-3">
                <div className="flex items-center gap-1.5">
                  <Video className="h-4 w-4 shrink-0 text-[#1A73E8]" aria-hidden="true" />
                  <span className="tabular-nums text-2xl font-bold tracking-tight text-[#0F172A]">
                    {stats.total_clips.toLocaleString()}
                  </span>
                </div>
                <span className="thai-safe truncate text-xs text-[#6B6D76]">
                  {t.landing.activeClips}
                </span>
              </div>

              <div className="flex flex-col gap-0.5 rounded-xl bg-[#F5F5F5] px-3.5 py-3">
                <div className="flex items-center gap-1.5">
                  <Users className="h-4 w-4 shrink-0 text-[#161823]" aria-hidden="true" />
                  <span className="tabular-nums text-2xl font-bold tracking-tight text-[#161823]">
                    {stats.ambassador_count.toLocaleString()}
                  </span>
                </div>
                <span className="thai-safe truncate text-xs text-[#6B6D76]">
                  {t.landing.ambassadors}
                </span>
              </div>
            </div>

            <ul className="grid grid-cols-1 gap-2 border-t border-[rgba(22,24,35,0.06)] pt-3.5 text-xs text-[#575962]">
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#161823]" aria-hidden="true" />
                <span className="thai-safe">{t.landing.rule1}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-[#161823]" aria-hidden="true" />
                <span className="thai-safe">{t.landing.rule2}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <HeartHandshake className="h-4 w-4 shrink-0 text-[#161823]" aria-hidden="true" />
                <span className="thai-safe">{t.landing.rule3}</span>
              </li>
            </ul>
          </div>
        </section>

        {/* Right Auth Card (Full Screen on Mobile, Clean Compact Card on Tablet/Desktop) */}
        <div className="flex flex-1 flex-col md:flex-none lg:col-span-6 lg:items-end xl:col-span-5">
          <div className="relative flex min-h-dvh w-full flex-col bg-[#F5F5F5] md:mx-auto md:my-6 md:min-h-0 md:w-[440px] md:max-w-[440px] md:overflow-hidden md:rounded-[28px] md:bg-white md:shadow-[0_12px_40px_rgba(22,24,35,0.08)] md:ring-1 md:ring-[rgba(22,24,35,0.06)] lg:mx-0 lg:my-0 lg:w-full">
            {/* Mobile / Tablet Top Utility Row (< 1024px) */}
            <header className="flex items-center justify-between px-6 pb-2 pt-5 lg:hidden">
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                aria-label={t.landing.helpAriaLabel}
                className="-ml-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#161823] transition-colors hover:bg-[#E6E6E8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FE2C55]"
              >
                <HelpCircle className="h-6 w-6 stroke-[1.75]" aria-hidden="true" />
              </button>

              <LocaleSwitcher compact />
            </header>

            {/* Bold Left-Aligned TikTok Display Heading */}
            <div className="px-7 pb-6 pt-6 lg:px-8 lg:pb-6 lg:pt-8">
              <h1
                key={authMode}
                className="thai-safe animate-tiktok-forward text-[36px] font-bold leading-[1.12] tracking-[-0.025em] text-[#161823] lg:text-[32px]"
              >
                <span className="block">{headingLine1}</span>
                <span className="block">{headingLine2}</span>
              </h1>
              <p className="thai-safe mt-2.5 text-[13px] font-medium text-[#6B6D76]">
                {t.landing.verifyNotePrefix}{" "}
                <span className="tabular-nums font-semibold text-[#161823]">
                  GSATHBxxxx
                </span>{" "}
                {t.landing.verifyNoteSuffix}
              </p>
            </div>

            {/* Soft-Filled TikTok Action Rows (Single Mounted GIS Host) */}
            <div className="flex flex-col gap-3 px-7 lg:px-8">
              {gisState !== "fallback" ? (
                <div
                  className={`relative flex min-h-[52px] w-full items-center justify-center rounded-[12px] border border-[rgba(22,24,35,0.12)] bg-white px-2 py-1.5 transition-opacity ${
                    isSigningIn ? "pointer-events-none opacity-60" : ""
                  }`}
                >
                  <div
                    ref={buttonHostRef}
                    className="flex min-h-[44px] w-full items-center justify-center"
                  />
                  {gisState === "loading" ? (
                    <div className="absolute inset-x-2 flex items-center">
                      <SkeletonBox height={44} width="100%" radius={8} />
                    </div>
                  ) : null}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={handleOAuthFallback}
                  className="relative flex h-[52px] w-full items-center justify-center rounded-[12px] bg-[#E6E6E8] px-12 text-[15px] font-semibold text-[#161823] transition-colors hover:bg-[#DCDCE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FE2C55] active:scale-[0.99] disabled:opacity-50 lg:bg-[#F2F2F4] lg:hover:bg-[#E6E6E8]"
                >
                  <span className="absolute left-4 flex items-center justify-center">
                    <OfficialGoogleMark />
                  </span>
                  <span className="thai-safe truncate">
                    {isSigningIn ? t.landing.connectGoogle : t.landing.continueGoogle}
                  </span>
                </button>
              )}

              {gisState === "ready" ? (
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={handleOAuthFallback}
                  className="relative flex h-[52px] w-full items-center justify-center rounded-[12px] bg-[#E6E6E8] px-12 text-[15px] font-semibold text-[#161823] transition-colors hover:bg-[#DCDCE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FE2C55] active:scale-[0.99] disabled:opacity-50 lg:bg-[#F2F2F4] lg:hover:bg-[#E6E6E8]"
                >
                  <UserRound
                    className="absolute left-4 h-5 w-5 text-[#161823] stroke-[1.75]"
                    aria-hidden="true"
                  />
                  <span className="thai-safe truncate">{t.landing.useBrowserRedirect}</span>
                </button>
              ) : null}

              {/* Weekly Pulse Row on Mobile/Tablet only (Desktop shows full card on left) */}
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="relative flex h-[52px] w-full items-center justify-center rounded-[12px] bg-[#F1F5F9] px-12 text-[15px] font-semibold text-[#0F172A] transition-colors hover:bg-[#E2E8F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] active:scale-[0.99] lg:hidden"
              >
                <Zap
                  className="absolute left-4 h-5 w-5 text-[#FBBC04] fill-[#FBBC04] stroke-[1.9]"
                  aria-hidden="true"
                />
                <span className="thai-safe tabular-nums truncate">
                  {t.landing.pulseRowPrefix} · {stats.total_buzzes.toLocaleString()} Buzz
                </span>
              </button>

              {isSigningIn ? (
                <div className="flex items-center justify-center gap-2 pt-1 text-[13px] font-medium text-[#0F172A]">
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#1A73E8]" />
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#FBBC04]" />
                  </span>
                  <span className="thai-safe">{t.landing.signingIn}</span>
                </div>
              ) : null}
            </div>

            {/* Bottom Legal Disclaimer + Pinned Mode-Toggle Footer Strip */}
            <div className="mt-auto flex flex-col pt-6 lg:pt-8">
              <p className="thai-safe px-8 pb-5 text-center text-[12px] leading-[1.55] text-[#64748B]">
                {t.landing.legalPrefix}{" "}
                <Link
                  href="/terms"
                  className="font-medium text-[#1A73E8] hover:underline"
                >
                  {t.landing.terms}
                </Link>{" "}
                {t.landing.legalMid}{" "}
                <Link
                  href="/privacy"
                  className="font-medium text-[#1A73E8] hover:underline"
                >
                  {t.landing.privacy}
                </Link>{" "}
                {t.landing.legalSuffix}
              </p>

              <footer className="bg-[#F1F5F9] px-6 py-4.5 pb-[max(1.125rem,env(safe-area-inset-bottom,0px))] text-center text-[15px] text-[#475569]">
                <p className="thai-safe">
                  {authMode === "signup"
                    ? t.landing.alreadyHaveAccount
                    : t.landing.noAccountYet}{" "}
                  <button
                    type="button"
                    onClick={() =>
                      setAuthMode((prev) => (prev === "signup" ? "login" : "signup"))
                    }
                    className="font-semibold text-[#1A73E8] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
                  >
                    {authMode === "signup" ? t.landing.logInAction : t.landing.signUpAction}
                  </button>
                </p>
              </footer>
            </div>

            {/* Mobile/Tablet Weekly Pulse & Help Sheet */}
            {helpOpen ? (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={t.landing.helpSheetTitle}
                className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(15,23,42,0.45)] md:absolute md:items-end lg:hidden"
                onClick={() => setHelpOpen(false)}
              >
                <div
                  className="animate-tiktok-sheet flex w-full max-w-[440px] flex-col gap-5 rounded-t-[24px] bg-white px-6 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] pt-3 text-[#0F172A] shadow-xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mx-auto h-1 w-9 rounded-full bg-[#CBD5E1]" aria-hidden="true" />

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-0.5">
                        <img
                          src="/brand/gsa-buzz-mark.png"
                          alt="GSA Buzz"
                          className="h-full w-full object-contain"
                        />
                      </span>
                      <div>
                        <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                          {t.landing.helpSheetTitle}
                        </h2>
                        <p className="thai-safe tabular-nums text-xs text-[#64748B]">
                          {t.ticketBar.weekPrefix} {weekCountdown.weekNumber} · {countdownText}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setHelpOpen(false)}
                      aria-label="Close"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F5] text-[#161823] hover:bg-[#E6E6E8]"
                    >
                      <X className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[#F5F5F5] p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="thai-safe text-xs font-medium text-[#6B6D76]">
                        {t.landing.pulseLabel}
                      </span>
                      <span className="tabular-nums text-xs font-medium text-[#6B6D76]">
                        {stats.week_id || weekCountdown.weekId}
                      </span>
                    </div>
                    <p className="tabular-nums mt-1 text-3xl font-bold tracking-tight text-[#161823]">
                      {stats.total_buzzes.toLocaleString()}
                    </p>
                    <p className="thai-safe text-xs text-[#6B6D76]">
                      {t.landing.buzzesSentLabel}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <div className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5">
                        <Video className="h-4 w-4 shrink-0 text-[#FE2C55]" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="tabular-nums text-sm font-bold text-[#161823]">
                            {stats.total_clips.toLocaleString()}
                          </p>
                          <p className="thai-safe truncate text-xs text-[#6B6D76]">
                            {t.landing.activeClips}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5">
                        <Users className="h-4 w-4 shrink-0 text-[#161823]" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="tabular-nums text-sm font-bold text-[#161823]">
                            {stats.ambassador_count.toLocaleString()}
                          </p>
                          <p className="thai-safe truncate text-xs text-[#6B6D76]">
                            {t.landing.ambassadors}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <ul className="flex flex-col gap-2.5 text-xs text-[#575962]">
                    <li className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#161823]" aria-hidden="true" />
                      <span className="thai-safe">{t.landing.rule1}</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#161823]" aria-hidden="true" />
                      <span className="thai-safe">{t.landing.rule2}</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-[#161823]" aria-hidden="true" />
                      <span className="thai-safe">{t.landing.rule3}</span>
                    </li>
                  </ul>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </main>

      {/* Quiet Desktop Footer (>= 1024px) */}
      <footer className="hidden lg:mx-auto lg:flex lg:w-full lg:max-w-[1160px] lg:items-center lg:justify-between lg:px-10 lg:pb-6 lg:pt-2 lg:text-xs lg:text-[#6B6D76]">
        <span className="thai-safe">{t.brand.cohortTag}</span>
        <div className="flex items-center gap-5">
          <Link href="/privacy" className="hover:text-[#161823] hover:underline">
            {t.landing.privacy}
          </Link>
          <Link href="/terms" className="hover:text-[#161823] hover:underline">
            {t.landing.terms}
          </Link>
        </div>
      </footer>
    </div>
  );
}
