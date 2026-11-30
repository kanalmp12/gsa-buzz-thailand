"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SsgoiLayoutBoundary } from "@ssgoi/react";
import { M3eAppBar } from "@m3e/react/app-bar";
import { M3eNavRail } from "@m3e/react/nav-rail";
import { M3eNavItem } from "@m3e/react/nav-bar";
import { Inbox, Plus, Trophy, User, Zap } from "lucide-react";
import { computeTicketSummary } from "@/lib/buzz";
import { formatUniversityCompact } from "@/lib/universities";
import type { ClipItem, UserProfile, WalletSummary } from "@/types/buzz";
import { useLocale, LocaleSwitcher } from "@/components/i18n/LocaleContext";
import {
  AppShellContext,
  type AppShellContextValue,
} from "@/components/shell/AppShellContext";
import { BuzzThemeProvider } from "@/components/shell/BuzzThemeProvider";
import { SnackbarProvider, useSnackbar } from "@/components/shell/SnackbarContext";
import { OnboardingModal } from "@/components/onboarding/OnboardingModal";
import { SubmitMissionSheet } from "@/components/submit/SubmitMissionSheet";

export interface AppShellProps {
  initialProfile: UserProfile;
  initialMyClips: ClipItem[];
  initialWeeklySupportCount: number;
  initialWallet: WalletSummary;
  initialKudosCount: number;
  weekId: string;
  children: ReactNode;
}

function BuzzLogoMark() {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-0.5">
      <img
        src="/brand/gsa-buzz-mark.png"
        alt="GSA Buzz"
        className="h-full w-full object-contain"
      />
    </span>
  );
}

function AppShellInner({
  initialProfile,
  initialMyClips,
  initialWeeklySupportCount,
  initialWallet,
  initialKudosCount,
  weekId,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useSnackbar();
  const { locale, t } = useLocale();

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [myClips, setMyClips] = useState<ClipItem[]>(initialMyClips);
  const [weeklySupportCount, setWeeklySupportCount] = useState<number>(
    initialWeeklySupportCount,
  );
  const [wallet, setWallet] = useState<WalletSummary>(initialWallet);
  const [unreadKudosCount, setUnreadKudosCount] = useState<number>(initialKudosCount);

  const [submitSheetOpen, setSubmitSheetOpen] = useState(false);
  const [preferredMission, setPreferredMission] = useState<1 | 2 | 3 | undefined>(
    undefined,
  );

  useEffect(() => {
    setProfile(initialProfile);
  }, [initialProfile]);

  useEffect(() => {
    setMyClips(initialMyClips);
  }, [initialMyClips]);

  useEffect(() => {
    setWeeklySupportCount(initialWeeklySupportCount);
  }, [initialWeeklySupportCount]);

  useEffect(() => {
    setWallet(initialWallet);
  }, [initialWallet]);

  useEffect(() => {
    setUnreadKudosCount(initialKudosCount);
  }, [initialKudosCount]);

  const ticketSummary = useMemo(
    () =>
      computeTicketSummary(
        weekId,
        weeklySupportCount,
        myClips,
        wallet.current_campaign_week,
      ),
    [weekId, weeklySupportCount, myClips, wallet.current_campaign_week],
  );

  const openSubmitSheet = useCallback((mission?: 1 | 2 | 3) => {
    setPreferredMission(mission);
    setSubmitSheetOpen(true);
  }, []);

  const closeSubmitSheet = useCallback(() => {
    setSubmitSheetOpen(false);
    setPreferredMission(undefined);
  }, []);

  const refreshAppData = useCallback(() => {
    router.refresh();
  }, [router]);

  const contextValue = useMemo<AppShellContextValue>(
    () => ({
      profile,
      setProfile,
      myClips,
      setMyClips,
      weeklySupportCount,
      setWeeklySupportCount,
      wallet,
      setWallet,
      ticketSummary,
      unreadKudosCount,
      openSubmitSheet,
      showToast,
      refreshAppData,
    }),
    [
      profile,
      myClips,
      weeklySupportCount,
      wallet,
      ticketSummary,
      unreadKudosCount,
      openSubmitSheet,
      showToast,
      refreshAppData,
    ],
  );

  const isRouteActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const badgeText = unreadKudosCount > 99 ? "99+" : String(unreadKudosCount);
  const compactUni = formatUniversityCompact(profile.university, locale);

  return (
    <AppShellContext.Provider value={contextValue}>
      <div className="flex min-h-dvh w-full flex-col bg-[#F7F7F5] text-[#1A1A18] md:flex-row">
        {/* Desktop / Medium Left Sidebar (248px) */}
        <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-[248px] md:shrink-0 md:flex-col md:border-r md:border-[rgba(26,26,24,0.08)] md:bg-white">
          <div className="flex items-center gap-3 px-5 pb-4 pt-6">
            <BuzzLogoMark />
            <div className="flex min-w-0 flex-col">
              <span className="text-base font-semibold tracking-tight text-[#1A1A18]">
                {t.brand.name}
              </span>
              <span className="text-xs font-normal text-[#575752]">
                {t.brand.batch}
              </span>
            </div>
          </div>

          <div className="px-4 pb-4">
            <button
              type="button"
              onClick={() => openSubmitSheet()}
              className="thai-safe flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FBBC04] px-4 py-3 text-sm font-semibold text-[#291F00] transition-colors hover:bg-[#F2B400] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] active:scale-[0.99]"
            >
              <Plus className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              <span>{t.nav.submitCta}</span>
            </button>
          </div>

          <M3eNavRail
            mode="expanded"
            aria-label="Primary navigation"
            className="flex-1 px-2"
            style={
              {
                "--m3e-nav-rail-container-color": "#FFFFFF",
                "--m3e-nav-rail-expanded-width": "100%",
                "--m3e-nav-rail-top-space": "4px",
                "--m3e-nav-item-active-container-color": "#E8F0FE",
                "--m3e-nav-item-active-icon-color": "#1A73E8",
                "--m3e-nav-item-active-label-text-color": "#174EA6",
                "--m3e-nav-item-inactive-icon-color": "#575752",
                "--m3e-nav-item-inactive-label-text-color": "#575752",
              } as React.CSSProperties
            }
          >
            <M3eNavItem
              href="/hub"
              selected={isRouteActive("/hub")}
              onClick={(e) => {
                e.preventDefault();
                router.push("/hub");
              }}
            >
              <Zap slot="icon" className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />
              {t.nav.hub}
            </M3eNavItem>

            <M3eNavItem
              href="/community"
              selected={isRouteActive("/community")}
              onClick={(e) => {
                e.preventDefault();
                router.push("/community");
              }}
            >
              <Trophy slot="icon" className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />
              {t.nav.community}
            </M3eNavItem>

            <M3eNavItem
              href="/inbox"
              selected={isRouteActive("/inbox")}
              onClick={(e) => {
                e.preventDefault();
                router.push("/inbox");
              }}
            >
              <span slot="icon" className="relative inline-flex items-center justify-center">
                <Inbox className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />
                {unreadKudosCount > 0 ? (
                  <span
                    aria-label={`${unreadKudosCount} kudos`}
                    className="tabular-nums absolute -right-2 -top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D93025] px-1 text-xs font-medium leading-none text-white"
                  >
                    {badgeText}
                  </span>
                ) : null}
              </span>
              {t.nav.inbox}
            </M3eNavItem>

            <M3eNavItem
              href="/profile"
              selected={isRouteActive("/profile")}
              onClick={(e) => {
                e.preventDefault();
                router.push("/profile");
              }}
            >
              <User slot="icon" className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />
              {t.nav.profile}
            </M3eNavItem>
          </M3eNavRail>

          {/* Desktop Footer: Dual-Currency Wallet + Locale Switcher + Ambassador Card */}
          <div className="flex flex-col gap-3 border-t border-[rgba(26,26,24,0.08)] p-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-3 py-2">
                <span className="text-[11px] font-medium text-[#575752]">
                  ⚡ {t.ticketBar.dailyBuzzLabel}
                </span>
                <span className="tabular-nums text-sm font-semibold text-[#1A1A18]">
                  {wallet.daily_buzz_count}/{wallet.daily_buzz_limit}
                </span>
              </div>
              <div className="flex flex-col rounded-xl border border-[#FBBC04]/40 bg-[#FEF7E0] px-3 py-2">
                <span className="text-[11px] font-medium text-[#8A5300]">
                  🍯 Honey
                </span>
                <span className="tabular-nums text-sm font-semibold text-[#291F00]">
                  {wallet.honey_spendable}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <LocaleSwitcher />
              <span className="tabular-nums text-xs font-medium text-[#7A7A74]">
                {ticketSummary.submittedCount}/3
              </span>
            </div>

            <Link
              href="/profile"
              className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F1F1EE] px-3 py-3 transition-colors hover:bg-[#ECECE8]"
            >
              <div className="min-w-0">
                <p className="thai-safe truncate text-sm font-medium text-[#1A1A18]">
                  {profile.nickname || t.nav.newMember}
                </p>
                <p className="tabular-nums truncate text-xs text-[#575752]">
                  {profile.gsa_id || t.nav.setupRequired}
                  {compactUni ? ` · ${compactUni}` : ""}
                </p>
              </div>
            </Link>
          </div>
        </aside>

        {/* Main Content Area */}
        <div
          id="app-main-scroll"
          className="flex min-h-dvh flex-1 flex-col"
        >
          {/* Compact Mobile Top App Bar (< 768px) */}
          <M3eAppBar
            size="small"
            scrollBehavior="elevate"
            htmlFor="app-main-scroll"
            className="sticky top-0 z-30 border-b border-[rgba(26,26,24,0.08)] md:hidden"
            style={
              {
                "--m3e-app-bar-container-color": "#FFFFFF",
                "--m3e-app-bar-container-color-on-scroll": "#FFFFFF",
                paddingTop: "env(safe-area-inset-top, 0px)",
              } as React.CSSProperties
            }
          >
            <div slot="leading" className="pl-2">
              <BuzzLogoMark />
            </div>
            <span slot="title" className="text-base font-semibold tracking-tight text-[#1A1A18]">
              {t.brand.name}
            </span>
            <div slot="trailing" className="flex items-center gap-1.5 pr-2">
              <span
                className="tabular-nums inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#FBBC04]/40 bg-[#FEF7E0] px-2 py-1 text-xs font-semibold text-[#291F00]"
                aria-label={`Honey ${wallet.honey_spendable}`}
              >
                🍯 {wallet.honey_spendable}
              </span>
              <LocaleSwitcher compact />
              <Link
                href="/profile"
                className="tabular-nums inline-flex min-h-[32px] max-w-[124px] items-center gap-1 rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#F1F1EE] px-2 py-1 text-xs font-medium text-[#1A1A18]"
              >
                <span className="truncate">{profile.gsa_id ?? t.nav.setupRequired}</span>
              </Link>
            </div>
          </M3eAppBar>

          <main className="relative z-0 mx-auto w-full max-w-6xl flex-1 overflow-x-clip px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8">
            <SsgoiLayoutBoundary>{children}</SsgoiLayoutBoundary>
          </main>
        </div>

        {/* Fixed 5-Slot Mobile Bottom Navigation Bar (< 768px) */}
        <nav
          aria-label="Primary navigation"
          className="mobile-nav-safe-pad fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 items-center border-t border-[rgba(26,26,24,0.08)] bg-white px-2 pt-2 md:hidden"
        >
          <MobileNavLink
            href="/hub"
            label={t.nav.hub}
            active={isRouteActive("/hub")}
            icon={<Zap className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />}
          />

          <MobileNavLink
            href="/community"
            label={t.nav.community}
            active={isRouteActive("/community")}
            icon={<Trophy className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />}
          />

          {/* Centered Flat #FBBC04 + Submit CTA */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => openSubmitSheet()}
              aria-label={t.nav.submitCta}
              className="flex min-h-[48px] min-w-[56px] items-center justify-center rounded-xl bg-[#FBBC04] px-3 text-[#291F00] transition-colors hover:bg-[#F2B400] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] active:scale-95"
            >
              <Plus className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />
            </button>
          </div>

          <MobileNavLink
            href="/inbox"
            label={t.nav.inbox}
            active={isRouteActive("/inbox")}
            badgeCount={unreadKudosCount}
            icon={<Inbox className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />}
          />

          <MobileNavLink
            href="/profile"
            label={t.nav.profile}
            active={isRouteActive("/profile")}
            icon={<User className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />}
          />
        </nav>

        <OnboardingModal />
        <SubmitMissionSheet
          open={submitSheetOpen}
          onClose={closeSubmitSheet}
          initialMission={preferredMission}
        />
      </div>
    </AppShellContext.Provider>
  );
}

interface MobileNavLinkProps {
  href: string;
  label: string;
  active: boolean;
  icon: ReactNode;
  badgeCount?: number;
}

function MobileNavLink({
  href,
  label,
  active,
  icon,
  badgeCount = 0,
}: MobileNavLinkProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="group flex min-h-[48px] flex-col items-center justify-center gap-1 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
    >
      <span
        className={
          active
            ? "relative flex h-8 w-12 items-center justify-center rounded-full bg-[#E8F0FE] text-[#1A73E8] transition-colors"
            : "relative flex h-8 w-12 items-center justify-center rounded-full text-[#575752] transition-colors group-hover:bg-[#F1F1EE]"
        }
      >
        {icon}
        {badgeCount > 0 ? (
          <span className="tabular-nums absolute right-1 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D93025] px-1 text-xs font-medium leading-none text-white">
            {badgeCount > 99 ? "99+" : badgeCount}
          </span>
        ) : null}
      </span>
      <span
        className={
          active
            ? "thai-safe max-w-full truncate text-xs font-medium leading-tight text-[#174EA6]"
            : "thai-safe max-w-full truncate text-xs font-normal leading-tight text-[#575752]"
        }
      >
        {label}
      </span>
    </Link>
  );
}

export function AppShellClient(props: AppShellProps) {
  return (
    <BuzzThemeProvider>
      <SnackbarProvider>
        <AppShellInner {...props} />
      </SnackbarProvider>
    </BuzzThemeProvider>
  );
}
