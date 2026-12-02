"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SsgoiLayoutBoundary } from "@ssgoi/react";
import {
  BookOpen,
  Bug,
  Check,
  CalendarDays,
  Flame,
  Gift,
  Hexagon,
  Inbox,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radar,
  Settings,
  TreePine,
  Trophy,
  Ticket,
  User,
  Zap,
} from "lucide-react";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { M3eShapeMedallion } from "@/components/profile/M3eExpressivePrimitives";
import { BrandLockup } from "@/components/shared/BrandLockup";
import { computeTicketSummary } from "@/lib/buzz";
import { resolveMemberRole } from "@/lib/gsa-meta";
import { getPendingReferralCode, clearPendingReferralCode } from "@/lib/pending-referral";
import { getDailyHabitState, type DailyHabitState } from "@/lib/reward-model";
import { saveAppearance, formatRewardGift, getRewardStatus, runRewardAction, type RewardStatus } from "@/lib/rewards-client";
import { formatUniversityCompact } from "@/lib/universities";
import type {
  ClipItem,
  PendingGiftItem,
  ShadowBoostClip,
  StoryCardPayload,
  UserProfile,
  WalletSummary,
} from "@/types/buzz";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyGachaModal } from "@/components/habits/HoneyGachaModal";
import { PendingGiftBoxModal } from "@/components/habits/PendingGiftBoxModal";
import { StoryFlexModal } from "@/components/shared/StoryFlexModal";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { getUnlockedAvatarFrameIds, type AvatarFrameId } from "@/lib/avatar-frames";
import {
  AppShellContext,
  type AppShellContextValue,
} from "@/components/shell/AppShellContext";
import { BuzzThemeProvider } from "@/components/shell/BuzzThemeProvider";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";
import { SnackbarProvider, useSnackbar } from "@/components/shell/SnackbarContext";
import { OnboardingScreen } from "@/components/onboarding/OnboardingScreen";
import { UniversityRepairModal } from "@/components/onboarding/UniversityRepairModal";
import { SubmitMissionSheet } from "@/components/submit/SubmitMissionSheet";
import { MobileMenuSheet } from "@/components/shell/MobileMenuSheet";

const SIDEBAR_STORAGE_KEY = "gsa_buzz_sidebar_collapsed";

export interface AppShellProps {
  initialProfile: UserProfile;
  initialMyClips: ClipItem[];
  initialWeeklySupportCount: number;
  initialWallet: WalletSummary;
  initialKudosCount: number;
  initialEquippedFrame?: AvatarFrameId;
  weekId: string;
  children: ReactNode;
}

function BuzzLogoMark({ size = "md" }: { size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  return (
    <span className={`inline-flex ${dim} shrink-0 items-center justify-center`}>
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
  initialEquippedFrame = "none",
  weekId,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useSnackbar();
  const { locale, t } = useLocale();

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const memberRole = useMemo(
    () =>
      profile.member_role ??
      resolveMemberRole({
        gsaId: profile.gsa_id,
        nickname: profile.nickname,
        university: profile.university,
      }),
    [profile.gsa_id, profile.member_role, profile.nickname, profile.university],
  );
  const isSupporter = memberRole === "supporter";
  const [equippedFrame, setEquippedFrame] = useState<AvatarFrameId>(initialEquippedFrame);
  const [myClips, setMyClips] = useState<ClipItem[]>(initialMyClips);
  const [weeklySupportCount, setWeeklySupportCount] = useState<number>(
    initialWeeklySupportCount,
  );
  const [wallet, setWallet] = useState<WalletSummary>(initialWallet);
  const [unreadKudosCount, setUnreadKudosCount] = useState<number>(initialKudosCount);
  const [habitState, setHabitState] = useState<DailyHabitState>(() =>
    getDailyHabitState(initialWallet.daily_buzz_count, {
      streakCount: initialProfile.daily_streak_count,
      lastCheckInDate: initialProfile.last_check_in_date,
      dailyQuestClaimDate: initialProfile.daily_quest_claim_date,
    }, null, initialProfile.gacha_honey_spent),
  );
  const [gachaOpen, setGachaOpen] = useState(false);
  const [pendingGifts, setPendingGifts] = useState<PendingGiftItem[]>([]);
  const [rewardStatus, setRewardStatus] = useState<RewardStatus | null>(null);
  const [giftBoxOpen, setGiftBoxOpen] = useState(false);
  const [storyPayload, setStoryPayload] = useState<StoryCardPayload | null>(
    null,
  );
  const [shadowClips, setShadowClips] = useState<ShadowBoostClip[]>([]);

  const resolveHabitState = useCallback(
    (uid: string, dailyBuzzCount: number) =>
      getDailyHabitState(dailyBuzzCount, {
        streakCount: profile.daily_streak_count,
        lastCheckInDate: profile.last_check_in_date,
        dailyQuestClaimDate: profile.daily_quest_claim_date,
      }, rewardStatus, profile.gacha_honey_spent),
    [profile.daily_quest_claim_date, profile.daily_streak_count, profile.gacha_honey_spent, profile.last_check_in_date, rewardStatus],
  );

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [submitSheetOpen, setSubmitSheetOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [preferredMission, setPreferredMission] = useState<1 | 2 | 3 | undefined>(
    undefined,
  );

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1") {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  useEffect(() => {
    setEquippedFrame(initialEquippedFrame);
    setProfile(initialProfile);
    setMyClips(initialMyClips);
    setWallet(initialWallet);
    setWeeklySupportCount(initialWeeklySupportCount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    initialProfile,
    initialEquippedFrame,
    initialMyClips,
    initialWallet,
    initialWeeklySupportCount,
    weekId,
  ]);

  useEffect(() => {
    setUnreadKudosCount(initialKudosCount);
  }, [initialKudosCount, initialProfile.uid]);

  const refreshHabitState = useCallback(() => {
    setHabitState(resolveHabitState(profile.uid, wallet.daily_buzz_count));
  }, [profile.uid, resolveHabitState, wallet.daily_buzz_count]);

  const applyRewardStatus = useCallback((status: RewardStatus) => {
    setRewardStatus(status);
    setPendingGifts(status.gifts.map(formatRewardGift));
  }, []);

  const refreshPendingGifts = useCallback(() => {
    if (memberRole !== "gsa") return;
    void getRewardStatus().then(applyRewardStatus).catch(() => {});
  }, [applyRewardStatus, memberRole]);

  useEffect(() => {
    refreshPendingGifts();
    window.addEventListener("focus", refreshPendingGifts);
    const poll = window.setInterval(() => {
      if (!document.hidden) refreshPendingGifts();
    }, 30_000);
    return () => {
      window.removeEventListener("focus", refreshPendingGifts);
      window.clearInterval(poll);
    };
  }, [refreshPendingGifts]);

  useEffect(() => {
    if (memberRole !== "gsa") return;
    const code = getPendingReferralCode();
    if (!code) return;
    void runRewardAction("referral", code).then((result) => {
      clearPendingReferralCode();
      if (result.pointsAwarded > 0) router.refresh();
    }).catch((error) => {
      if (error instanceof Error && error.message === "INVALID_REFERRAL") clearPendingReferralCode();
    });
  }, [memberRole, router]);

  const refreshShadowClips = useCallback(async () => {
    try {
      const response = await fetch("/api/shadow-boost", { cache: "no-store" });
      if (!response.ok) return;
      const result = await response.json() as { clips?: ShadowBoostClip[] };
      if (Array.isArray(result.clips)) setShadowClips(result.clips);
    } catch {
      // Keep the last server-confirmed snapshot when the network is unavailable.
    }
  }, []);

  useEffect(() => {
    if (memberRole !== "gsa") {
      setShadowClips([]);
      return;
    }
    void refreshShadowClips();
    window.addEventListener("focus", refreshShadowClips);
    return () => window.removeEventListener("focus", refreshShadowClips);
  }, [memberRole, refreshShadowClips]);

  const openGiftBoxModal = useCallback(() => {
    refreshPendingGifts();
    setGiftBoxOpen(true);
  }, [refreshPendingGifts]);

  const openStoryModal = useCallback((payload: StoryCardPayload) => {
    setStoryPayload(payload);
  }, []);

  const handleClaimAllGifts = useCallback(async () => {
    const result = await runRewardAction("claim_gifts");
    applyRewardStatus(result);
    if (result.claimedCount > 0) router.refresh();
    return result;
  }, [applyRewardStatus, router]);

  useEffect(() => {
    setHabitState(resolveHabitState(profile.uid, wallet.daily_buzz_count));
  }, [profile.uid, resolveHabitState, wallet.daily_buzz_count, wallet.weekly_buzz_more]);

  const performCheckIn = useCallback(async () => {
    try {
      const result = await runRewardAction("check_in");
      applyRewardStatus(result);
      if (result.checkedIn) router.refresh();
      showToast(
        result.checkedIn
          ? (locale === "th"
            ? `เช็กอินต่อเนื่อง ${result.streakCount} วัน · รับ +${result.pointsAwarded} แต้ม`
            : `Daily check-in · ${result.streakCount}-day streak (+${result.pointsAwarded} points)`)
          : (locale === "th" ? "เช็กอินวันนี้แล้ว" : "Already checked in today"),
        result.checkedIn ? "success" : "info",
      );
    } catch {
      showToast(locale === "th" ? "เช็กอินไม่สำเร็จ กรุณาลองอีกครั้ง" : "Could not check in. Try again.", "error");
    }
  }, [applyRewardStatus, locale, router, showToast]);

  const openGachaModal = useCallback(() => {
    setGachaOpen(true);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  // Optional keyboard shortcut: Ctrl/Cmd + B toggles sidebar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleSidebar]);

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
  const helpedCount = Math.max(
    wallet.weekly_buzz_earned,
    wallet.daily_buzz_count,
    profile.total_supports_all_time ?? 0,
  );

  const openSubmitSheet = useCallback((mission?: 1 | 2 | 3) => {
    if (isSupporter) {
      showToast(
        locale === "th"
          ? "โหมดกองเชียร์มหาลัยไม่สามารถส่งคลิปได้ · กดดูและปั๊มใจคลิปเพื่อนเพื่อดันจังหวัดคุณ (+5 แต้ม/คลิป) ได้เลย!"
          : "Campus Supporter mode cannot submit clips — watch & Buzz clips (+5 pts) to lift your province!",
        "info",
      );
      return;
    }
    setPreferredMission(mission);
    setSubmitSheetOpen(true);
  }, [isSupporter, locale, showToast]);

  const closeSubmitSheet = useCallback(() => {
    setSubmitSheetOpen(false);
    setPreferredMission(undefined);
  }, []);

  const equipFrame = useCallback((frame: AvatarFrameId) => {
    const unlocked = getUnlockedAvatarFrameIds({
      totalSupports: Math.max(
        wallet.weekly_buzz_earned,
        wallet.daily_buzz_count,
        profile.total_supports_all_time ?? 0,
      ),
      streakCount: Math.max(
        habitState.streakCount,
        profile.daily_streak_count ?? 0,
      ),
      referralCount: profile.verified_recruit_count ?? 0,
      verifiedRecruitCount: profile.verified_recruit_count ?? 0,
      foundingSeatNumber: profile.founding_seat_number ?? null,
      isThroneSovereign: profile.is_throne_sovereign ?? false,
      storyShareDays: profile.story_share_days?.length ?? 0,
      totalHoney: Math.max(wallet.weekly_honey_earned, wallet.honey_spendable),
      unlockedBadgeCount: Math.max(
        profile.unlocked_badge_count ?? 0,
      ),
    });
    if (!unlocked.has(frame)) {
      showToast(
        locale === "th" ? "เฟรมนี้ยังล็อกอยู่ ทำกิจกรรมเพื่อปลดล็อกก่อนนะ" : "This frame is still locked.",
        "info",
      );
      return;
    }
    void saveAppearance({ equippedFrame: frame }).then(() => {
      setEquippedFrame(frame);
    }).catch(() => {
      showToast(locale === "th" ? "บันทึกกรอบโปรไฟล์ไม่สำเร็จ" : "Could not save the profile frame.", "error");
    });
  }, [
    habitState.streakCount,
    locale,
    profile.daily_streak_count,
    profile.founding_seat_number,
    profile.is_throne_sovereign,
    profile.story_share_days,
    profile.total_supports_all_time,
    profile.uid,
    profile.unlocked_badge_count,
    profile.verified_recruit_count,
    showToast,
    wallet.daily_buzz_count,
    wallet.honey_spendable,
    wallet.weekly_buzz_earned,
    wallet.weekly_honey_earned,
  ]);

  const refreshAppData = useCallback(() => {
    refreshPendingGifts();
    void refreshShadowClips();
    router.refresh();
  }, [refreshPendingGifts, refreshShadowClips, router]);

  const contextValue = useMemo<AppShellContextValue>(
    () => ({
      profile,
      memberRole,
      isSupporter,
      setProfile,
      equippedFrame,
      equipFrame,
      myClips,
      setMyClips,
      weeklySupportCount,
      setWeeklySupportCount,
      wallet,
      setWallet,
      ticketSummary,
      unreadKudosCount,
      setUnreadKudosCount,
      habitState,
      refreshHabitState,
      performCheckIn,
      openGachaModal,
      pendingGifts,
      refreshPendingGifts,
      applyRewardStatus,
      openGiftBoxModal,
      openStoryModal,
      shadowClips,
      refreshShadowClips,
      openSubmitSheet,
      showToast,
      refreshAppData,
    }),
    [
      profile,
      memberRole,
      isSupporter,
      equippedFrame,
      equipFrame,
      myClips,
      weeklySupportCount,
      wallet,
      ticketSummary,
      unreadKudosCount,
      habitState,
      refreshHabitState,
      performCheckIn,
      openGachaModal,
      pendingGifts,
      refreshPendingGifts,
      applyRewardStatus,
      openGiftBoxModal,
      openStoryModal,
      shadowClips,
      refreshShadowClips,
      openSubmitSheet,
      showToast,
      refreshAppData,
    ],
  );

  const isRouteActive = (href: string) => {
    if (href === "/hub?panel=tools" || href === "/hub/tools") {
      return pathname === "/hub/tools" || pathname.startsWith("/hub/tools/");
    }
    const baseHref = href.split("?")[0] ?? href;
    if (baseHref === "/hub") {
      return pathname === "/hub";
    }
    return pathname === baseHref || pathname.startsWith(`${baseHref}/`);
  };
  const isImmersiveHub = pathname === "/hub";
  const isMenuGroupActive =
    isRouteActive("/profile") ||
    isRouteActive("/map") ||
    isRouteActive("/tree") ||
    isRouteActive("/dex") ||
    isRouteActive("/hub/tools") ||
    isRouteActive("/settings") ||
    isRouteActive("/guide") ||
    isRouteActive("/feedback");

  const handleNavClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    if (href === "/hub?panel=tools" && pathname === "/hub") {
      event.preventDefault();
      window.dispatchEvent(new CustomEvent("gsa-hub-toggle-tools"));
    }
  };

  const compactUni = formatUniversityCompact(profile.university, locale);
  const collapseLabel =
    locale === "th"
      ? sidebarCollapsed
        ? "ขยายแถบด้านซ้าย (Ctrl+B)"
        : "หุบแถบด้านซ้ายเพื่อดูเต็มจอ (Ctrl+B)"
      : sidebarCollapsed
        ? "Expand sidebar (Ctrl+B)"
        : "Collapse sidebar for full-screen view (Ctrl+B)";

  const primaryNavLinks = [
    {
      href: "/hub",
      label: t.nav.hub,
      icon: <Zap className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
    {
      href: "/community",
      label: t.nav.community,
      icon: <Trophy className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
    {
      href: "/tree",
      label: locale === "th" ? "Buzz Tree" : "Buzz Tree",
      icon: <TreePine className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
    {
      href: "/inbox",
      label: t.nav.inbox,
      icon: <Inbox className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: unreadKudosCount,
    },
    {
      href: "/profile",
      label: t.nav.profile,
      icon: <User className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
  ];

  const utilityNavLinks = [
    {
      href: "/settings",
      label: locale === "th" ? "การตั้งค่า" : "Settings",
      icon: <Settings className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
    {
      href: "/guide",
      label: locale === "th" ? "คัมภีร์ & นโยบาย" : "Playbook",
      icon: <BookOpen className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
    {
      href: "/feedback",
      label: locale === "th" ? "แจ้งบัค & ไอเดีย" : "Feedback",
      icon: <Bug className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
  ];

  const missionCenterAlertCount =
    pendingGifts.length > 0
      ? pendingGifts.length
      : !habitState.checkedInToday ||
          habitState.freeGachaSpins > 0 ||
          (habitState.allQuestsDone && !habitState.dailyBoxClaimed)
        ? 1
        : 0;

  const discoveryNavLinks = [
    {
      href: "/map",
      label: locale === "th" ? "แผนที่ 77 จังหวัด" : "77-Province Map",
      icon: <MapPin className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
    {
      href: "/dex",
      label: "Mystery Dex",
      icon: <Radar className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
    {
      href: "/hub?panel=tools",
      label: locale === "th" ? "ศูนย์ภารกิจ" : "Mission Center",
      icon: <CalendarDays className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: missionCenterAlertCount,
    },
  ];

  const navLinks = [...primaryNavLinks, ...discoveryNavLinks, ...utilityNavLinks];

  if (memberRole === "pending") {
    return (
      <AppShellContext.Provider value={contextValue}>
        <OnboardingScreen />
      </AppShellContext.Provider>
    );
  }

  return (
    <AppShellContext.Provider value={contextValue}>
      <div
        className={
          isImmersiveHub
            ? "flex h-dvh w-full flex-col overflow-hidden bg-black text-on-surface md:flex-row md:bg-surface-container-low"
            : "flex min-h-dvh w-full flex-col bg-surface-container-low text-on-surface md:flex-row"
        }
      >
        {/* Desktop Collapsible Left Sidebar — M3 Expressive Navigation Drawer (252px) <-> Rail (76px) */}
        <aside
          aria-label="Sidebar"
          className={`hidden md:sticky md:top-0 md:flex md:h-dvh md:shrink-0 md:flex-col md:overflow-hidden md:bg-surface-container-lowest md:transition-[width] md:duration-300 md:ease-[var(--m3e-spring-spatial-default)] ${
            sidebarCollapsed ? "md:w-[76px]" : "md:w-[252px]"
          }`}
        >
          {/* Sidebar Header + Collapse Toggle */}
          <div
            className={`flex items-center ${
              sidebarCollapsed
                ? "flex-col gap-2.5 px-2 pb-3 pt-4"
                : "justify-between gap-2 px-4 pb-3 pt-4"
            }`}
          >
            <Link
              href="/hub"
              className="flex min-w-0 items-center"
              title={t.brand.name}
            >
              {sidebarCollapsed ? (
                <BuzzLogoMark size="sm" />
              ) : (
                <BrandLockup alt={t.brand.name} className="h-7 max-w-[144px]" />
              )}
            </Link>

            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={collapseLabel}
              aria-expanded={!sidebarCollapsed}
              title={collapseLabel}
              className="m3e-morph-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:bg-primary-container hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Primary CTA — M3E Extended FAB <-> Squircle Rail FAB (Submit Clip for GSAs | Territory Map for Supporters) */}
          <div className="px-3 pb-3.5">
            {isSupporter ? (
              <Link
                href="/community#territory-map"
                aria-label={locale === "th" ? "ดูแผนที่ 77 จังหวัด" : "Live 77-Province Map"}
                title={locale === "th" ? "ดูแผนที่ 77 จังหวัด" : "Live 77-Province Map"}
                className={`buzz-btn-honey m3e-morph-pill thai-safe flex h-12 items-center justify-center gap-2 font-bold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  sidebarCollapsed
                    ? "mx-auto w-12 rounded-[16px] px-0 hover:rounded-[22px]"
                    : "w-full rounded-[18px] px-4 text-sm hover:rounded-[24px]"
                }`}
              >
                <MapPin className="h-[18px] w-[18px] shrink-0 stroke-[2.3]" aria-hidden="true" />
                {!sidebarCollapsed ? (
                  <span className="truncate">
                    {locale === "th" ? "แผนที่ 77 จังหวัด" : "77-Province Map"}
                  </span>
                ) : null}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openSubmitSheet()}
                aria-label={t.nav.submitCta}
                title={t.nav.submitCta}
                className={`buzz-btn-honey m3e-morph-pill thai-safe flex h-12 items-center justify-center gap-2 font-bold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  sidebarCollapsed
                    ? "mx-auto w-12 rounded-[16px] px-0 hover:rounded-[22px]"
                    : "w-full rounded-[18px] px-4 text-sm hover:rounded-[24px]"
                }`}
              >
                <Plus className="h-[18px] w-[18px] shrink-0 stroke-[2.4]" aria-hidden="true" />
                {!sidebarCollapsed ? (
                  <span className="truncate">{t.nav.submitCta}</span>
                ) : null}
              </button>
            )}
          </div>

          {/* Scrollable M3E Navigation (Rail Pills <-> Drawer Pills) */}
          <nav
            aria-label="Primary navigation"
            className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-1 ${
              sidebarCollapsed ? "flex flex-col items-center gap-1.5 px-2" : "flex flex-col gap-1 px-3"
            }`}
          >
            {sidebarCollapsed ? (
              <>
                {navLinks.map((item) => {
                  const active = isRouteActive(item.href);
                  const isMissionLink = item.href === "/hub?panel=tools";
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={(e) => handleNavClick(e, item.href)}
                      title={item.label}
                      aria-label={item.label}
                      aria-current={active ? "page" : undefined}
                      className={`m3e-morph-pill relative flex h-10 shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        active
                          ? "w-[52px] rounded-full bg-[#FBBC04] text-[#2B1D00] shadow-xs"
                          : "w-12 rounded-[16px] text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                      }`}
                    >
                      {item.icon}
                      {item.badge > 0 ? (
                        <span
                          aria-label={`${item.badge} notifications`}
                          className={`tabular-nums absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none ${
                            isMissionLink
                              ? active
                                ? "bg-[#2B1D00] text-[#FBBC04]"
                                : "bg-[#FBBC04] text-[#2B1D00]"
                              : "bg-[#BA1A1A] text-white"
                          }`}
                        >
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </>
            ) : (
              <>
                {primaryNavLinks.map((item) => {
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`m3e-morph-pill thai-safe flex h-11 shrink-0 items-center justify-between gap-2 px-3.5 text-[13.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        active
                          ? "rounded-full bg-[#FBBC04] font-bold text-[#2B1D00] shadow-xs"
                          : "rounded-[16px] font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          className={`shrink-0 ${
                            active ? "text-[#2B1D00]" : "text-on-surface-variant"
                          }`}
                        >
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge > 0 ? (
                        <span
                          aria-label={locale === "th" ? `${item.badge} คอมเมนต์ยังไม่อ่าน` : `${item.badge} unread comments`}
                          className="tabular-nums flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#BA1A1A] px-1.5 text-[11px] font-bold leading-none text-white"
                        >
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}

                <section
                  aria-label={locale === "th" ? "สำรวจฟีเจอร์" : "Explore features"}
                  className="mt-3.5 flex flex-col gap-1"
                >
                  <p className="thai-safe px-3.5 pb-0.5 text-[11px] font-bold tracking-wide text-on-surface-variant/75">
                    {locale === "th" ? "สำรวจฟีเจอร์" : "Explore"}
                  </p>
                  {discoveryNavLinks.map((item) => {
                    const active = isRouteActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={(e) => handleNavClick(e, item.href)}
                        aria-current={active ? "page" : undefined}
                        className={`m3e-morph-pill thai-safe flex h-11 shrink-0 items-center justify-between gap-2 px-3.5 text-[13.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          active
                            ? "rounded-full bg-[#FBBC04] font-bold text-[#2B1D00] shadow-xs"
                            : "rounded-[16px] font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className={active ? "text-[#2B1D00]" : "text-on-surface-variant"}>
                            {item.icon}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge > 0 ? (
                          <span
                            className={`tabular-nums flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold leading-none ${
                              active
                                ? "bg-[#2B1D00] text-[#FBBC04]"
                                : "bg-primary-container text-on-primary-container"
                            }`}
                          >
                            {item.badge > 99 ? "99+" : item.badge}
                          </span>
                        ) : null}
                      </Link>
                    );
                  })}
                </section>

                <section
                  aria-label={locale === "th" ? "เพิ่มเติม" : "More"}
                  className="mt-3.5 flex flex-col gap-1"
                >
                  <p className="thai-safe px-3.5 pb-0.5 text-[11px] font-bold tracking-wide text-on-surface-variant/75">
                    {locale === "th" ? "เพิ่มเติม" : "More"}
                  </p>
                  {utilityNavLinks.map((item) => {
                    const active = isRouteActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`m3e-morph-pill thai-safe flex h-11 shrink-0 items-center justify-between gap-2 px-3.5 text-[13.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          active
                            ? "rounded-full bg-[#FBBC04] font-bold text-[#2B1D00] shadow-xs"
                            : "rounded-[16px] font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span
                            className={`shrink-0 ${
                              active ? "text-[#2B1D00]" : "text-on-surface-variant"
                            }`}
                          >
                            {item.icon}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>
                      </Link>
                    );
                  })}
                </section>
              </>
            )}
          </nav>

          {/* Desktop Footer: M3E Tonal Habits Card + Profile Pill (No Language Toggle) */}
          {sidebarCollapsed ? (
            <div className="flex shrink-0 flex-col items-center gap-2 px-2 pb-4 pt-2">
              <button
                type="button"
                onClick={performCheckIn}
                title={
                  habitState.checkedInToday
                    ? locale === "th"
                      ? `ไฟต่อเนื่อง ${habitState.streakCount} วัน (เช็กอินแล้ว)`
                      : `${habitState.streakCount}-day streak`
                    : locale === "th"
                      ? `เช็กอินรายวัน (+${habitState.nextCheckInReward} แต้ม)`
                      : `Daily Check-In (+${habitState.nextCheckInReward} pts)`
                }
                className={`m3e-morph-pill tabular-nums flex h-9 w-12 items-center justify-center gap-1 rounded-full text-[11px] font-bold ${
                  habitState.checkedInToday
                    ? "bg-surface-container-low text-on-surface hover:bg-surface-container"
                    : "buzz-btn-honey shadow-xs"
                }`}
              >
                <Flame
                  className={`h-3.5 w-3.5 stroke-[2.1] ${
                    habitState.checkedInToday ? "text-error" : "text-[#2B1D00]"
                  }`}
                  aria-hidden="true"
                />
                <span>{habitState.streakCount}</span>
              </button>
              <button
                type="button"
                onClick={openGachaModal}
                title={locale === "th" ? "กาชารังผึ้ง (Honey Gacha)" : "Honey Gacha"}
                className={`m3e-morph-pill relative flex h-9 w-12 items-center justify-center rounded-full ${
                  habitState.freeGachaSpins > 0
                    ? "bg-primary-container text-on-primary-container hover:bg-[#FBBC04] hover:text-[#2B1D00]"
                    : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
              >
                <Hexagon className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                {habitState.freeGachaSpins > 0 ? (
                  <span className="tabular-nums absolute -right-0.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#2B1D00] px-1 text-[10px] font-bold text-[#FBBC04]">
                    {habitState.freeGachaSpins}
                  </span>
                ) : null}
              </button>
              <ThemeToggleCompact />
              <Link
                href="/profile"
                title={profile.nickname || t.nav.profile}
                className="rounded-full p-0.5 transition-transform hover:scale-105"
              >
                <UserAvatar
                  src={profile.avatar_url}
                  name={profile.nickname || profile.email}
                  size="sm"
                  frame={equippedFrame}
                />
              </Link>
            </div>
          ) : (
            <div className="flex shrink-0 flex-col gap-2.5 p-3">
              {/* Compact M3E Tonal Habits & Live Metrics Card */}
              <div className="rounded-[24px] bg-surface-container-low p-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={performCheckIn}
                    className={`m3e-morph-pill thai-safe flex h-9 items-center justify-between gap-1 rounded-full px-2.5 text-xs font-bold ${
                      habitState.checkedInToday
                        ? "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
                        : "buzz-btn-honey shadow-xs"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1">
                      <Flame
                        className={`h-3.5 w-3.5 shrink-0 stroke-[2.1] ${
                          habitState.checkedInToday ? "text-error" : "text-[#2B1D00]"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="tabular-nums truncate">
                        {habitState.checkedInToday
                          ? locale === "th"
                            ? `${habitState.streakCount} วัน`
                            : `${habitState.streakCount}d`
                          : locale === "th"
                            ? "เช็กอิน"
                            : "Check-in"}
                      </span>
                    </span>
                    {habitState.checkedInToday ? (
                      <Check
                        className="h-3 w-3 shrink-0 text-secondary stroke-[2.4]"
                        aria-hidden="true"
                      />
                    ) : (
                      <span className="tabular-nums shrink-0 text-[11px] font-extrabold text-[#2B1D00]">
                        +{habitState.nextCheckInReward}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={openGachaModal}
                    className={`m3e-morph-pill thai-safe flex h-9 items-center justify-between gap-1 rounded-full px-2.5 text-xs font-bold ${
                      habitState.freeGachaSpins > 0
                        ? "bg-primary-container text-on-primary-container hover:bg-[#FBBC04] hover:text-[#2B1D00]"
                        : "bg-surface-container-lowest text-on-surface hover:bg-surface-container"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1">
                      <HoneyIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{locale === "th" ? "หมุนกาชา" : "Spin Gacha"}</span>
                    </span>
                    {habitState.freeGachaSpins > 0 && (
                      <span className="shrink-0 whitespace-nowrap text-[11px] opacity-75">
                        {locale === "th" ? `ฟรี ${habitState.freeGachaSpins}` : `${habitState.freeGachaSpins} free`}
                      </span>
                    )}
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                  <div className="flex flex-col items-center rounded-[14px] bg-surface-container-lowest px-1 py-1.5">
                    <span className="thai-safe text-[10px] font-medium text-on-surface-variant">
                      {locale === "th" ? "ช่วยแล้ว" : "Helped"}
                    </span>
                    <span className="tabular-nums text-sm font-bold text-on-surface">
                      {helpedCount}
                    </span>
                  </div>
                  <div className="flex flex-col items-center rounded-[14px] bg-surface-container-lowest px-1 py-1.5">
                    <span className="thai-safe text-[10px] font-medium text-on-surface-variant">
                      {locale === "th" ? "แต้ม" : "Points"}
                    </span>
                    <span className="tabular-nums text-sm font-bold text-on-primary-container">
                      {wallet.weekly_buzz_more.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex flex-col items-center rounded-[14px] bg-surface-container-lowest px-1 py-1.5">
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-on-surface-variant">
                      <HoneyIcon className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>Honey</span>
                    </span>
                    <span className="tabular-nums text-sm font-bold text-on-surface">
                      {wallet.honey_spendable}
                    </span>
                  </div>
                </div>

                <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] font-semibold text-on-surface-variant">
                  <span className="tabular-nums">W{wallet.current_campaign_week}</span>
                  <span className="thai-safe tabular-nums">
                    {isSupporter
                      ? locale === "th"
                        ? "กองเชียร์ · +5/คลิป"
                        : "Supporter · +5/clip"
                      : `${ticketSummary.submittedCount}/3 ${locale === "th" ? "คลิป" : "clips"}`}
                  </span>
                </div>
              </div>

              {/* Expressive Profile Pill + Theme Toggle (No Language Switcher) */}
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  className="m3e-morph-pill flex min-w-0 flex-1 items-center gap-2.5 rounded-full bg-surface-container-low/80 p-1.5 pr-3 hover:bg-surface-container"
                >
                  <UserAvatar
                    src={profile.avatar_url}
                    name={profile.nickname || profile.email}
                    size="sm"
                    frame={equippedFrame}
                    seatNumber={profile.founding_seat_number}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="thai-safe truncate text-[13px] font-bold text-on-surface">
                      {profile.nickname || t.nav.newMember}
                    </p>
                    <p className="tabular-nums truncate text-[11px] text-on-surface-variant">
                      {compactUni || profile.gsa_id || t.nav.setupRequired}
                    </p>
                  </div>
                </Link>
                <ThemeToggleCompact />
              </div>
            </div>
          )}
        </aside>

        {/* Main Content Area — Expands to Full-Width Library View when Sidebar is Collapsed */}
        <div
          id="app-main-scroll"
          className={
            isImmersiveHub
              ? "flex h-dvh min-w-0 flex-1 flex-col overflow-hidden"
              : "flex min-h-dvh min-w-0 flex-1 flex-col"
          }
        >
          <main
            className={
              isImmersiveHub
                ? "relative z-0 h-dvh w-full flex-1 overflow-hidden bg-black p-0 md:bg-surface-container-low [&>*]:h-full"
                : `relative z-0 mx-auto w-full flex-1 overflow-x-clip px-3.5 pb-[calc(6.25rem+env(safe-area-inset-bottom,0px))] pt-[max(0.75rem,env(safe-area-inset-top,0px))] transition-[max-width] duration-200 md:px-8 md:pb-12 md:pt-7 ${
                    sidebarCollapsed ? "max-w-[1520px]" : "max-w-[1220px]"
                  }`
            }
          >
            <SsgoiLayoutBoundary>{children}</SsgoiLayoutBoundary>
          </main>
        </div>

        {/* Fixed 5-Slot M3 Expressive Floating Pill Dock (< 768px) */}
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.625rem,env(safe-area-inset-bottom,0px))] md:hidden">
          <nav
            aria-label="Primary navigation"
            className={
              isImmersiveHub
                ? "pointer-events-auto mx-auto grid h-[68px] max-w-[440px] grid-cols-5 items-center rounded-[30px] bg-[#1B1813]/92 px-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.65)] ring-1 ring-white/10 backdrop-blur-xl transition-colors"
                : "pointer-events-auto mx-auto grid h-[68px] max-w-[440px] grid-cols-5 items-center rounded-[30px] bg-surface-container-lowest/95 px-1.5 shadow-[0_10px_28px_-8px_rgba(31,27,19,0.16)] ring-1 ring-on-surface/8 backdrop-blur-xl transition-colors dark:bg-surface-container/95 dark:ring-white/10"
            }
          >
            <MobileNavLink
              href="/hub"
              label={t.nav.hub}
              active={isRouteActive("/hub")}
              dark={isImmersiveHub}
              icon={<Zap className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />}
            />

            <MobileNavLink
              href="/community"
              label={t.nav.community}
              active={isRouteActive("/community")}
              dark={isImmersiveHub}
              icon={<Trophy className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />}
            />

            {/* Centered Brand #FBBC04 Expressive Medallion (Submit CTA for GSAs | Live Map for Supporters) */}
            <div className="flex items-center justify-center">
              {isSupporter ? (
                <Link
                  href="/community#territory-map"
                  aria-label={locale === "th" ? "ดูแผนที่ 77 จังหวัด" : "Live 77-Province Map"}
                  className="group relative flex h-12 w-12 items-center justify-center rounded-full transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <M3eShapeMedallion
                    shape="4-leaf-clover"
                    hoverShape="sunny"
                    size={48}
                    containerColor="#FBBC04"
                    color="#2B1D00"
                    className="transition-transform duration-150 group-hover:scale-105"
                  >
                    <MapPin className="h-5 w-5 stroke-[2.4]" aria-hidden="true" />
                  </M3eShapeMedallion>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => openSubmitSheet()}
                  aria-label={t.nav.submitCta}
                  className="group relative flex h-12 w-12 items-center justify-center rounded-full transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <M3eShapeMedallion
                    shape="4-leaf-clover"
                    hoverShape="sunny"
                    size={48}
                    containerColor="#FBBC04"
                    color="#2B1D00"
                    className="transition-transform duration-150 group-hover:scale-105"
                  >
                    <Plus className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                  </M3eShapeMedallion>
                </button>
              )}
            </div>

            <MobileNavLink
              href="/inbox"
              label={t.nav.inbox}
              active={isRouteActive("/inbox")}
              dark={isImmersiveHub}
              badgeCount={unreadKudosCount}
              icon={<Inbox className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />}
            />

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={locale === "th" ? "เปิดเมนูทั้งหมด" : "Open full menu"}
              aria-expanded={mobileMenuOpen}
              aria-haspopup="dialog"
              aria-controls="mobile-menu-sheet"
              className="group flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span
                className={
                  mobileMenuOpen || isMenuGroupActive
                    ? "m3e-morph-pill relative flex h-8 w-[52px] items-center justify-center rounded-full bg-[#FBBC04] text-[#2B1D00] shadow-xs transition-all duration-200"
                    : isImmersiveHub
                      ? "m3e-morph-pill relative flex h-8 w-[52px] items-center justify-center rounded-full text-white/75 transition-all duration-200 group-hover:bg-white/10 group-hover:text-white"
                      : "m3e-morph-pill relative flex h-8 w-[52px] items-center justify-center rounded-full text-on-surface-variant transition-all duration-200 group-hover:bg-surface-container-high/80 group-hover:text-on-surface"
                }
              >
                <UserAvatar
                  src={profile.avatar_url}
                  name={profile.nickname || t.nav.profile}
                  size="xs"
                  frame={equippedFrame}
                />
                {missionCenterAlertCount > 0 ? (
                  <span
                    aria-hidden="true"
                    className={`absolute right-1.5 top-0.5 h-2 w-2 rounded-full ring-2 ${
                      isImmersiveHub
                        ? "ring-[#1B1813]"
                        : "ring-surface-container-lowest dark:ring-surface-container"
                    } ${
                      pendingGifts.length > 0
                        ? "bg-[#BA1A1A]"
                        : mobileMenuOpen || isMenuGroupActive
                          ? "bg-[#2B1D00]"
                          : "bg-[#FBBC04]"
                    }`}
                  />
                ) : null}
              </span>
              <span
                className={
                  isImmersiveHub
                    ? mobileMenuOpen || isMenuGroupActive
                      ? "thai-safe max-w-full truncate text-[11px] font-bold leading-tight text-[#FBBC04]"
                      : "thai-safe max-w-full truncate text-[11px] font-medium leading-tight text-white/70"
                    : mobileMenuOpen || isMenuGroupActive
                      ? "thai-safe max-w-full truncate text-[11px] font-bold leading-tight text-on-surface"
                      : "thai-safe max-w-full truncate text-[11px] font-medium leading-tight text-on-surface-variant"
                }
              >
                {locale === "th" ? "เมนู" : "Menu"}
              </span>
            </button>
          </nav>
        </div>

        <MobileMenuSheet
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          isRouteActive={isRouteActive}
          missionCenterAlertCount={missionCenterAlertCount}
          helpedCount={helpedCount}
          compactUni={compactUni}
        />
        <UniversityRepairModal />
        {!isSupporter ? (
          <SubmitMissionSheet
            open={submitSheetOpen}
            onClose={closeSubmitSheet}
            initialMission={preferredMission}
          />
        ) : null}
        <HoneyGachaModal
          open={gachaOpen}
          onClose={() => setGachaOpen(false)}
        />
        <PendingGiftBoxModal
          open={giftBoxOpen}
          gifts={pendingGifts}
          locale={locale}
          onClaimAll={handleClaimAllGifts}
          onClose={() => setGiftBoxOpen(false)}
        />
        <StoryFlexModal
          open={Boolean(storyPayload)}
          payload={storyPayload}
          locale={locale}
          bonusClaimedToday={rewardStatus?.storyClaimedToday ?? false}
          onStoryShared={async () => {
            try {
              const result = await runRewardAction("story_share");
              applyRewardStatus(result);
              if (result.pointsAwarded > 0) {
                router.refresh();
                showToast(locale === "th" ? "บันทึกการแชร์แล้ว · รับ +10 แต้ม" : "Story share recorded · +10 points", "success");
              }
            } catch {
              showToast(locale === "th" ? "บันทึกรางวัลการแชร์ไม่สำเร็จ" : "Could not record the story share reward.", "error");
            }
          }}
          onClose={() => setStoryPayload(null)}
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
  dark?: boolean;
}

function MobileNavLink({
  href,
  label,
  active,
  icon,
  badgeCount = 0,
  dark = false,
}: MobileNavLinkProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="group flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span
        className={
          active
            ? "m3e-morph-pill relative flex h-8 w-[52px] items-center justify-center rounded-full bg-[#FBBC04] text-[#2B1D00] shadow-xs transition-all duration-200"
            : dark
              ? "m3e-morph-pill relative flex h-8 w-[52px] items-center justify-center rounded-full text-white/75 transition-all duration-200 group-hover:bg-white/10 group-hover:text-white"
              : "m3e-morph-pill relative flex h-8 w-[52px] items-center justify-center rounded-full text-on-surface-variant transition-all duration-200 group-hover:bg-surface-container-high/80 group-hover:text-on-surface"
        }
      >
        {icon}
        {badgeCount > 0 ? (
          <span className="tabular-nums absolute right-1.5 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#BA1A1A] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-surface-container-lowest dark:ring-surface-container">
            {badgeCount > 99 ? "99+" : badgeCount}
          </span>
        ) : null}
      </span>
      <span
        className={
          dark
            ? active
              ? "thai-safe max-w-full truncate text-[11px] font-bold leading-tight text-[#FBBC04]"
              : "thai-safe max-w-full truncate text-[11px] font-medium leading-tight text-white/70"
            : active
              ? "thai-safe max-w-full truncate text-[11px] font-bold leading-tight text-on-surface"
              : "thai-safe max-w-full truncate text-[11px] font-medium leading-tight text-on-surface-variant"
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
