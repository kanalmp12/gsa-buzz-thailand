"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SsgoiLayoutBoundary } from "@ssgoi/react";
import { M3eAppBar } from "@m3e/react/app-bar";
import { M3eNavRail } from "@m3e/react/nav-rail";
import { M3eNavItem } from "@m3e/react/nav-bar";
import {
  BookOpen,
  Bug,
  Check,
  Flame,
  Gift,
  Hexagon,
  Inbox,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radar,
  TreePine,
  Trophy,
  User,
  X,
  Zap,
} from "lucide-react";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { sanitizeAvatarFrameId, type AvatarFrameId } from "@/lib/avatar-frames";
import { computeTicketSummary } from "@/lib/buzz";
import { resolveMemberRole } from "@/lib/gsa-meta";
import {
  claimAllPendingGifts,
  claimPendingReferralOnLogin,
  claimShadowClipsForUser,
  getActivePendingGifts,
  getDailyHabitState,
  getLocalEquippedFrame,
  getPinnedBadgeIds,
  hydrateLocalBackupFromServerMeta,
  setLocalEquippedFrame,
  setLocalPinnedBadgeIds,
  togglePinnedBadge,
  getPendingShadowClaimSlug,
  getReadKudosIds,
  getShadowBoostClips,
  hasClaimedStoryShareToday,
  mergeClipsWithLocalBackup,
  mergeWalletWithLocalBackup,
  recordStoryShareBonus,
  syncLocalBonusPointsToServer,
  performDailyCheckIn,
  readLocalBackup,
  saveLocalAvatarUrl,
  type DailyHabitState,
} from "@/lib/local-backup";
import { formatUniversityCompact } from "@/lib/universities";
import type {
  ClipItem,
  PendingGiftItem,
  ShadowBoostClip,
  StoryCardPayload,
  UserPrestigeSummary,
  UserProfile,
  WalletSummary,
} from "@/types/buzz";
import { useLocale, LocaleSwitcher } from "@/components/i18n/LocaleContext";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";
import { HoneyGachaModal } from "@/components/habits/HoneyGachaModal";
import { PendingGiftBoxModal } from "@/components/habits/PendingGiftBoxModal";
import { StoryFlexModal } from "@/components/shared/StoryFlexModal";
import { UserAvatar } from "@/components/shared/UserAvatar";
import {
  AppShellContext,
  type AppShellContextValue,
} from "@/components/shell/AppShellContext";
import { BuzzThemeProvider } from "@/components/shell/BuzzThemeProvider";
import { SnackbarProvider, useSnackbar } from "@/components/shell/SnackbarContext";
import { OnboardingModal } from "@/components/onboarding/OnboardingModal";
import { UniversityRepairModal } from "@/components/onboarding/UniversityRepairModal";
import { SubmitMissionSheet } from "@/components/submit/SubmitMissionSheet";

const SIDEBAR_STORAGE_KEY = "gsa_buzz_sidebar_collapsed";

const DEFAULT_PRESTIGE: UserPrestigeSummary = {
  foundingSeatNumber: null,
  totalMemberCount: 0,
  verifiedRecruitCount: 0,
  isThroneSovereign: false,
  myUniversityRank: null,
  myBossRank: null,
};

export interface AppShellProps {
  initialProfile: UserProfile;
  initialMyClips: ClipItem[];
  initialWeeklySupportCount: number;
  initialWallet: WalletSummary;
  initialKudosCount: number;
  initialPrestige?: UserPrestigeSummary;
  weekId: string;
  children: ReactNode;
}

function BuzzLogoMark({ size = "md" }: { size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-xl";
  return (
    <span
      className={`inline-flex ${dim} shrink-0 items-center justify-center overflow-hidden border border-[#E2E8F0] bg-white p-0.5`}
    >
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
  initialPrestige = DEFAULT_PRESTIGE,
  weekId,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useSnackbar();
  const { locale, t } = useLocale();

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const prestige = initialPrestige;
  const [equippedFrame, setEquippedFrame] = useState<AvatarFrameId>(() => {
    const f = sanitizeAvatarFrameId(initialProfile.equipped_frame);
    return f === "throne-sovereign" && !initialPrestige.isThroneSovereign
      ? "none"
      : f;
  });
  const [pinnedBadgeIds, setPinnedBadgeIds] = useState<string[]>(
    () => initialPrestige.pinnedBadgeIds ?? [],
  );
  const [myClips, setMyClips] = useState<ClipItem[]>(initialMyClips);
  const [weeklySupportCount, setWeeklySupportCount] = useState<number>(
    initialWeeklySupportCount,
  );
  const [wallet, setWallet] = useState<WalletSummary>(initialWallet);
  const [unreadKudosCount, setUnreadKudosCount] = useState<number>(initialKudosCount);
  const [habitState, setHabitState] = useState<DailyHabitState>(() =>
    getDailyHabitState(initialProfile.uid, initialWallet.daily_buzz_count),
  );
  const [gachaOpen, setGachaOpen] = useState(false);
  const [pendingGifts, setPendingGifts] = useState<PendingGiftItem[]>([]);
  const [giftBoxOpen, setGiftBoxOpen] = useState(false);
  const [storyPayload, setStoryPayload] = useState<StoryCardPayload | null>(
    null,
  );
  const [shadowClips, setShadowClips] = useState<ShadowBoostClip[]>([]);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const mobileMenuDialogRef = useRef<HTMLDialogElement | null>(null);
  const mobileMenuTitleId = useId();

  const [submitSheetOpen, setSubmitSheetOpen] = useState(false);
  const [preferredMission, setPreferredMission] = useState<1 | 2 | 3 | undefined>(
    undefined,
  );

  useEffect(() => {
    const dialog = mobileMenuDialogRef.current;
    if (!dialog) return;
    if (mobileMenuOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    const dialog = mobileMenuDialogRef.current;
    if (!dialog) return;
    const onClose = () => {
      dialog.returnValue = "";
      setMobileMenuOpen(false);
    };
    dialog.addEventListener("close", onClose);

    let cleanupOutside: (() => void) | undefined;
    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e) && dialog.open) dialog.close();
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      cleanupOutside = () => {
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }
    return () => {
      dialog.removeEventListener("close", onClose);
      cleanupOutside?.();
    };
  }, []);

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
    // 1. Hydrate local cache from Supabase `_gsa_meta` FIRST so every browser starts with identical state
    hydrateLocalBackupFromServerMeta(initialProfile.uid, initialPrestige);

    const referralResult = claimPendingReferralOnLogin(
      initialProfile.uid,
      initialProfile.gsa_id,
      initialProfile.university,
    );

    // Auto-claim pending Shadow Boost clip if user just logged in from /claim/[slug]
    const pendingSlug = getPendingShadowClaimSlug();
    if (pendingSlug) {
      const claimRes = claimShadowClipsForUser(
        initialProfile.uid,
        initialProfile,
        pendingSlug,
      );
      if (claimRes.claimedClips.length > 0) {
        showToast(
          locale === "th"
            ? `รับสิทธิ์คลิปที่เพื่อนแอบช่วยดัน (${claimRes.totalBuzzesTransferred} Buzz) สำเร็จ! เปิดกล่องรางวัลเพื่อรับโบนัส +25 แต้ม`
            : `Claimed your friend-boosted clip (${claimRes.totalBuzzesTransferred} Buzzes)! Open Gift Vault for +25 pts`,
          "success",
        );
      }
    }

    const backup = readLocalBackup(initialProfile.uid);
    const resolvedAvatar = initialProfile.avatar_url || backup.avatarUrl || null;
    if (resolvedAvatar) {
      saveLocalAvatarUrl(initialProfile.uid, resolvedAvatar);
    }

    const mergedClips = mergeClipsWithLocalBackup(
      initialProfile.uid,
      initialMyClips,
    );
    const merged = mergeWalletWithLocalBackup(
      initialProfile.uid,
      weekId,
      initialWallet,
      initialWeeklySupportCount,
      mergedClips,
    );
    setProfile({
      ...initialProfile,
      avatar_url: resolvedAvatar,
      total_supports_all_time: Math.max(
        initialProfile.total_supports_all_time ?? 0,
        merged.weeklySupportCount,
      ),
    });
    setMyClips(mergedClips);
    setWallet(merged.wallet);
    setWeeklySupportCount(merged.weeklySupportCount);
    setHabitState(
      getDailyHabitState(initialProfile.uid, merged.wallet.daily_buzz_count),
    );
    const serverPinned = initialPrestige.pinnedBadgeIds ?? [];
    setPinnedBadgeIds(
      serverPinned.length > 0 ? serverPinned : getPinnedBadgeIds(initialProfile.uid),
    );
    const serverFrame = sanitizeAvatarFrameId(initialProfile.equipped_frame);
    const localFrame = sanitizeAvatarFrameId(getLocalEquippedFrame(initialProfile.uid));
    const candidateFrame = serverFrame !== "none" ? serverFrame : localFrame;
    setEquippedFrame(
      candidateFrame === "throne-sovereign" && !initialPrestige.isThroneSovereign
        ? "none"
        : candidateFrame,
    );
    setPendingGifts(getActivePendingGifts(initialProfile.uid));
    setShadowClips(getShadowBoostClips());
    void syncLocalBonusPointsToServer(initialProfile.uid);

    if (referralResult.claimed && referralResult.refCode) {
      fetch("/api/points/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referredBy: referralResult.refCode }),
      }).catch(() => {});
      showToast(
        locale === "th"
          ? `ยินดีต้อนรับจากลิงก์ชวนเพื่อน (${referralResult.refCode}) · รับ +${referralResult.bonusPoints} แต้มมหาลัยทันที`
          : `Joined via referral (${referralResult.refCode}) · +${referralResult.bonusPoints} University Pts awarded`,
        "success",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    initialProfile,
    initialMyClips,
    initialWallet,
    initialWeeklySupportCount,
    initialPrestige,
    weekId,
  ]);

  useEffect(() => {
    const uid = initialProfile.uid;
    const tick = () => void syncLocalBonusPointsToServer(uid);
    const id = window.setInterval(tick, 20000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [initialProfile.uid]);

  useEffect(() => {
    const readIds = getReadKudosIds(initialProfile.uid);
    setUnreadKudosCount(Math.max(0, initialKudosCount - readIds.size));
  }, [initialKudosCount, initialProfile.uid]);

  const refreshHabitState = useCallback(() => {
    setHabitState(getDailyHabitState(profile.uid, wallet.daily_buzz_count));
  }, [profile.uid, wallet.daily_buzz_count]);

  const refreshPendingGifts = useCallback(() => {
    setPendingGifts(getActivePendingGifts(profile.uid));
  }, [profile.uid]);

  const refreshShadowClips = useCallback(() => {
    setShadowClips(getShadowBoostClips());
  }, []);

  const openGiftBoxModal = useCallback(() => {
    setPendingGifts(getActivePendingGifts(profile.uid));
    setGiftBoxOpen(true);
  }, [profile.uid]);

  const openStoryModal = useCallback((payload: StoryCardPayload) => {
    setStoryPayload(payload);
  }, []);

  const handleClaimAllGifts = useCallback(() => {
    const res = claimAllPendingGifts(profile.uid, profile.university);
    if (res.claimedCount > 0) {
      setWallet((prev) => ({
        ...prev,
        weekly_buzz_more: prev.weekly_buzz_more + res.totalPoints,
        season_buzz_more: prev.season_buzz_more + res.totalPoints,
      }));
      setPendingGifts(getActivePendingGifts(profile.uid));
      setHabitState(getDailyHabitState(profile.uid, wallet.daily_buzz_count));
      void syncLocalBonusPointsToServer(profile.uid);
      showToast(
        locale === "th"
          ? `เปิดรับรางวัลทั้งหมดแล้ว (+${res.totalPoints} แต้มมหาลัย${res.totalFreeSpins > 0 ? ` · +${res.totalFreeSpins} สุ่มฟรี` : ""})`
          : `Claimed all rewards (+${res.totalPoints} Uni Pts${res.totalFreeSpins > 0 ? ` · +${res.totalFreeSpins} Free Spins` : ""})`,
        "success",
      );
    }
    return res;
  }, [
    locale,
    profile.uid,
    profile.university,
    showToast,
    wallet.daily_buzz_count,
  ]);

  useEffect(() => {
    setHabitState(getDailyHabitState(profile.uid, wallet.daily_buzz_count));
  }, [profile.uid, wallet.daily_buzz_count, wallet.weekly_buzz_more]);

  const performCheckIn = useCallback(() => {
    const res = performDailyCheckIn(profile.uid, profile.university);
    if (!res.checkedIn) {
      showToast(
        locale === "th"
          ? `เช็กอินวันนี้แล้ว · ไฟต่อเนื่อง ${res.streakCount} วัน`
          : `Already checked in today · ${res.streakCount}-day streak`,
        "info",
      );
      return;
    }

    setWallet((prev) => ({
      ...prev,
      weekly_buzz_more: prev.weekly_buzz_more + res.pointsAwarded,
      season_buzz_more: prev.season_buzz_more + res.pointsAwarded,
    }));
    setHabitState(getDailyHabitState(profile.uid, wallet.daily_buzz_count));
    void syncLocalBonusPointsToServer(profile.uid);

    showToast(
      locale === "th"
        ? `เช็กอินรับไฟต่อเนื่อง ${res.streakCount} วัน · รับ +${res.pointsAwarded} แต้มมหาลัย`
        : `Daily Check-In · ${res.streakCount}-day streak (+${res.pointsAwarded} Uni Pts)`,
      "success",
    );
  }, [locale, profile.uid, profile.university, showToast, wallet.daily_buzz_count]);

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

  const memberRole = useMemo(
    () =>
      profile.member_role ??
      resolveMemberRole({
        gsaId: profile.gsa_id,
        university: profile.university,
        nickname: profile.nickname,
      }),
    [profile.member_role, profile.gsa_id, profile.university, profile.nickname],
  );
  const isSupporter = memberRole === "supporter";

  const openSubmitSheet = useCallback(
    (mission?: 1 | 2 | 3) => {
      if (isSupporter) {
        showToast(
          locale === "th"
            ? "โหมดกองเชียร์มหาลัยไม่สามารถลงคลิปได้ — ดูและส่ง Buzz เพื่อดันคะแนนจังหวัด (+5 แต้ม/คลิป) หรืออัปเกรดเป็น GSA Batch 2 ได้ในหน้าโปรไฟล์"
            : "Campus Supporters boost territory power without submitting clips (+5 pts/clip). Upgrade to Verified GSA in Profile anytime.",
          "info",
          { duration: 5000 },
        );
        return;
      }
      setPreferredMission(mission);
      setSubmitSheetOpen(true);
    },
    [isSupporter, locale, showToast],
  );

  const closeSubmitSheet = useCallback(() => {
    setSubmitSheetOpen(false);
    setPreferredMission(undefined);
  }, []);

  const equipFrame = useCallback(
    (frameId: AvatarFrameId) => {
      setEquippedFrame(frameId);
      setLocalEquippedFrame(profile.uid, frameId);
      fetch("/api/points/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ equippedFrame: frameId }),
      })
        .then(() => router.refresh())
        .catch(() => {});
      showToast(
        locale === "th" ? "เปลี่ยนกรอบโปรไฟล์เรียบร้อย!" : "Profile frame equipped!",
        "success",
      );
    },
    [locale, profile.uid, router, showToast],
  );

  const togglePinBadge = useCallback(
    (badgeId: string) => {
      const next = togglePinnedBadge(profile.uid, badgeId);
      setPinnedBadgeIds(next);
      return next;
    },
    [profile.uid],
  );

  const clearPinnedBadges = useCallback(() => {
    setLocalPinnedBadgeIds(profile.uid, []);
    setPinnedBadgeIds([]);
    fetch("/api/points/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinnedBadgeIds: [] }),
    })
      .then(() => router.refresh())
      .catch(() => {});
    showToast(
      locale === "th"
        ? "ถอดตราความสำเร็จทั้งหมดแล้ว (ปล่อยโล่งเรียบร้อย)"
        : "Cleared all showcase badges",
      "info",
    );
  }, [locale, profile.uid, router, showToast]);

  const refreshAppData = useCallback(() => {
    router.refresh();
  }, [router]);

  const contextValue = useMemo<AppShellContextValue>(
    () => ({
      profile,
      setProfile,
      memberRole,
      isSupporter,
      prestige,
      equippedFrame,
      equipFrame,
      pinnedBadgeIds,
      togglePinBadge,
      clearPinnedBadges,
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
      prestige,
      equippedFrame,
      equipFrame,
      pinnedBadgeIds,
      togglePinBadge,
      clearPinnedBadges,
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
      openGiftBoxModal,
      openStoryModal,
      shadowClips,
      refreshShadowClips,
      openSubmitSheet,
      showToast,
      refreshAppData,
    ],
  );

  const isRouteActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const badgeText = unreadKudosCount > 99 ? "99+" : String(unreadKudosCount);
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
      label: locale === "th" ? "แผนที่ & ลีค" : "Map & League",
      icon: <Trophy className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
    {
      href: "/dex",
      label: locale === "th" ? "สมุดตามหารุ่น" : "Mystery Dex",
      icon: <Radar className="h-[18px] w-[18px] text-[#1A73E8] stroke-[1.75]" aria-hidden="true" />,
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

  const secondaryNavLinks = [
    {
      href: "/tree",
      label: locale === "th" ? "ต้นไม้ Buzz Tree" : "Buzz Tree",
      icon: <TreePine className="h-4 w-4 text-[#188038] stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
    {
      href: "/guide",
      label: locale === "th" ? "คู่มือ & กติกา" : "Playbook",
      icon: <BookOpen className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
    {
      href: "/feedback",
      label: locale === "th" ? "แจ้งบัค" : "Bug Bounty",
      icon: <Bug className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />,
      badge: 0,
    },
  ];

  const navLinks = [...primaryNavLinks, ...secondaryNavLinks];

  return (
    <AppShellContext.Provider value={contextValue}>
      <div className="flex min-h-dvh w-full flex-col bg-[#F8FAFC] text-[#0F172A] md:flex-row">
        {/* Desktop Collapsible Left Sidebar (256px expanded <-> 72px compact rail) */}
        <aside
          aria-label="Sidebar"
          className={`hidden border-[#E2E8F0] bg-white md:sticky md:top-0 md:flex md:h-dvh md:shrink-0 md:flex-col md:border-r md:transition-[width] md:duration-200 md:ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
            sidebarCollapsed ? "md:w-[72px]" : "md:w-[256px]"
          }`}
        >
          {/* Sidebar Header + Collapse Toggle */}
          <div
            className={`flex items-center ${
              sidebarCollapsed
                ? "flex-col gap-2.5 px-2 pb-3 pt-4"
                : "justify-between gap-2 px-4 pb-4 pt-5"
            }`}
          >
            <Link
              href="/hub"
              className="flex min-w-0 items-center gap-2.5"
              title={t.brand.name}
            >
              <BuzzLogoMark size={sidebarCollapsed ? "sm" : "md"} />
              {!sidebarCollapsed ? (
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-base font-bold tracking-tight text-[#0F172A]">
                    {t.brand.name}
                  </span>
                  <span className="truncate text-[11px] font-medium text-[#64748B]">
                    {isSupporter
                      ? locale === "th"
                        ? "โหมดกองเชียร์มหาลัย"
                        : "Campus Supporter"
                      : t.brand.batch}
                  </span>
                </div>
              ) : null}
            </Link>

            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={collapseLabel}
              aria-expanded={!sidebarCollapsed}
              title={collapseLabel}
              className="taste-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Role-Aware Primary CTA: Submit Clip (GSA) vs Live Rally Map (Supporter) */}
          <div className={sidebarCollapsed ? "px-3 pb-3" : "px-4 pb-4"}>
            {isSupporter ? (
              <Link
                href="/community"
                aria-label={locale === "th" ? "เปิดแผนที่กู้จังหวัด" : "Open Territory Map"}
                title={locale === "th" ? "เปิดแผนที่กู้จังหวัด" : "Open Territory Map"}
                className={`taste-btn thai-safe flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1A73E8] font-bold text-white hover:bg-[#1557B0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                  sidebarCollapsed ? "px-0" : "min-h-[48px] px-4 text-sm"
                }`}
              >
                <MapPin className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                {!sidebarCollapsed ? (
                  <span>{locale === "th" ? "ดูแผนที่กู้จังหวัด" : "Rally Map"}</span>
                ) : null}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openSubmitSheet()}
                aria-label={t.nav.submitCta}
                title={t.nav.submitCta}
                className={`taste-btn thai-safe flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FBBC04] font-bold text-[#451A03] hover:bg-[#F5B400] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                  sidebarCollapsed ? "px-0" : "min-h-[48px] px-4 text-sm"
                }`}
              >
                <Plus className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                {!sidebarCollapsed ? <span>{t.nav.submitCta}</span> : null}
              </button>
            )}
          </div>

          {/* Navigation Items (5 Core Primary Items + Compact Secondary Group) */}
          {sidebarCollapsed ? (
            <nav
              aria-label="Primary navigation"
              className="flex min-h-0 flex-1 flex-col items-center gap-1.5 overflow-y-auto overscroll-contain px-2 pb-2 pt-1"
            >
              {primaryNavLinks.map((item) => {
                const active = isRouteActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={`taste-btn relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                      active
                        ? "bg-[#E8F0FE] text-[#1A73E8]"
                        : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                    }`}
                  >
                    {item.icon}
                    {item.badge > 0 ? (
                      <span
                        aria-label={`${item.badge} kudos`}
                        className="tabular-nums absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EA4335] px-1 text-[10px] font-bold leading-none text-white"
                      >
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
              <div className="my-1.5 h-px w-6 bg-[#E2E8F0]" aria-hidden="true" />
              {secondaryNavLinks.map((item) => {
                const active = isRouteActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={`taste-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                      active
                        ? "bg-[#E8F0FE] text-[#1A73E8]"
                        : "text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                    }`}
                  >
                    {item.icon}
                  </Link>
                );
              })}
            </nav>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto overscroll-contain">
              <M3eNavRail
                mode="expanded"
                aria-label="Primary navigation"
                className="px-2"
                style={
                  {
                    "--m3e-nav-rail-container-color": "var(--surface-card)",
                    "--m3e-nav-rail-expanded-width": "100%",
                    "--m3e-nav-rail-top-space": "4px",
                    "--m3e-nav-item-active-container-color": "var(--accent-blue-soft)",
                    "--m3e-nav-item-active-icon-color": "var(--accent-blue)",
                    "--m3e-nav-item-active-label-text-color": "var(--accent-blue-ink)",
                    "--m3e-nav-item-inactive-icon-color": "var(--ink-secondary)",
                    "--m3e-nav-item-inactive-label-text-color": "var(--ink-secondary)",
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
                  <Zap slot="icon" className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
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
                  <Trophy slot="icon" className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
                  {locale === "th" ? "แผนที่ & ลีค" : "Map & League"}
                </M3eNavItem>

                <M3eNavItem
                  href="/dex"
                  selected={isRouteActive("/dex")}
                  onClick={(e) => {
                    e.preventDefault();
                    router.push("/dex");
                  }}
                >
                  <Radar slot="icon" className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
                  {locale === "th" ? "สมุดตามหารุ่น" : "Mystery Dex"}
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
                    <Inbox className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
                    {unreadKudosCount > 0 ? (
                      <span
                        aria-label={`${unreadKudosCount} kudos`}
                        className="tabular-nums absolute -right-2 -top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EA4335] px-1 text-[11px] font-semibold leading-none text-white"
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
                  <User slot="icon" className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
                  {t.nav.profile}
                </M3eNavItem>
              </M3eNavRail>

              {/* Compact Secondary Navigation ("เพิ่มเติม") — keeps primary rail ultra-clean */}
              <div className="mt-2 border-t border-[#E2E8F0]/80 px-3 pb-3 pt-2.5">
                <p className="thai-safe mb-1.5 px-2 text-[11px] font-medium text-[#94A3B8]">
                  {locale === "th" ? "เพิ่มเติม" : "More"}
                </p>
                <div className="flex flex-col gap-0.5">
                  {secondaryNavLinks.map((item) => {
                    const active = isRouteActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`thai-safe flex min-h-[34px] items-center gap-2.5 rounded-lg px-2 text-xs font-medium transition-colors ${
                          active
                            ? "bg-[#E8F0FE] text-[#174EA6]"
                            : "text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                        }`}
                      >
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Desktop Footer: Daily Check-In Streak + Honey Gacha + Wallet + Profile */}
          {sidebarCollapsed ? (
            <div className="flex shrink-0 flex-col items-center gap-2 border-t border-[#E2E8F0] px-2 py-2.5">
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
                className={`tabular-nums flex h-9 w-11 items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition-colors ${
                  habitState.checkedInToday
                    ? "border-[#E2E8F0] bg-[#F8FAFC] text-[#EA4335]"
                    : "border-[#FBBC04] bg-[#FEF7E0] text-[#9A4A00] hover:bg-[#FDE68A]"
                }`}
              >
                <Flame className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                <span>{habitState.streakCount}</span>
              </button>
              <button
                type="button"
                onClick={openGachaModal}
                title={locale === "th" ? "กาชารังผึ้ง (Honey Gacha)" : "Honey Gacha"}
                className="relative flex h-9 w-11 items-center justify-center rounded-xl border border-[#FBBC04]/50 bg-[#FEF7E0] text-[#9A4A00] transition-colors hover:bg-[#FDE68A]"
              >
                <Hexagon className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                {habitState.freeGachaSpins > 0 ? (
                  <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1A73E8] px-1 text-[10px] font-semibold text-white">
                    {habitState.freeGachaSpins}
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                onClick={openGiftBoxModal}
                title={
                  locale === "th"
                    ? `กล่องรางวัลรอรับ (${pendingGifts.length})`
                    : `Pending Gift Vault (${pendingGifts.length})`
                }
                className="relative flex h-9 w-11 items-center justify-center rounded-xl border border-black/[0.06] bg-[#FAF9F6] text-[#111315] transition-colors hover:bg-[#F1F5F9]"
              >
                <Gift className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                {pendingGifts.length > 0 ? (
                  <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EA4335] px-1 text-[10px] font-semibold text-white">
                    {pendingGifts.length}
                  </span>
                ) : null}
              </button>
              <Link
                href="/profile"
                title={profile.nickname || t.nav.profile}
                className="rounded-full"
              >
                <UserAvatar
                  src={profile.avatar_url}
                  name={profile.nickname || profile.email}
                  size="sm"
                  frame={equippedFrame}
                />
              </Link>
              <ThemeToggleCompact />
              <LocaleSwitcher compact />
            </div>
          ) : (
            <div className="flex flex-col gap-3 border-t border-[#E2E8F0] p-4">
              {/* Pending Gift Box — only shown when gifts are waiting */}
              {pendingGifts.length > 0 ? (
                <button
                  type="button"
                  onClick={openGiftBoxModal}
                  className="taste-btn thai-safe flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#D97706]/30 bg-[#FFFBEB] px-3 py-2 text-left text-[#111315] transition-colors hover:bg-[#FEF3C7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Gift className="h-4 w-4 shrink-0 text-[#B45309] stroke-[1.75]" aria-hidden="true" />
                    <span className="truncate text-xs font-semibold">
                      {locale === "th" ? "กล่องรางวัลรอรับ" : "Gift Vault"}
                    </span>
                  </span>
                  <span className="tabular-nums shrink-0 rounded-full bg-[#111315] px-2 py-0.5 text-[10px] font-semibold text-white">
                    {pendingGifts.length} · 24h
                  </span>
                </button>
              ) : null}

              {/* Compact 2-Action Row: Daily Check-In + Honey Gacha */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={performCheckIn}
                  className={`taste-btn thai-safe flex min-h-[44px] cursor-pointer items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                    habitState.checkedInToday
                      ? "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:bg-[#F1F5F9]"
                      : "border-[#FBBC04] bg-[#FFFBEB] text-[#451A03] hover:bg-[#FEF3C7]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Flame
                      className={`h-4 w-4 shrink-0 stroke-[2] ${
                        habitState.streakCount > 0
                          ? "text-[#EA4335]"
                          : "text-[#B45309]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-semibold">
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
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#188038] stroke-[2.2]" aria-hidden="true" />
                  ) : (
                    <span className="tabular-nums shrink-0 text-[11px] font-semibold text-[#9A4A00]">
                      +{habitState.nextCheckInReward}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={openGachaModal}
                  className="taste-btn thai-safe relative flex min-h-[44px] cursor-pointer items-center justify-between gap-1.5 rounded-xl border border-[#FBBC04]/55 bg-[#FEF7E0] px-2.5 py-2 text-left text-[#451A03] transition-colors hover:bg-[#FDE68A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Hexagon className="h-4 w-4 shrink-0 text-[#9A4A00] stroke-[2]" aria-hidden="true" />
                    <span className="truncate text-xs font-semibold">
                      {locale === "th" ? "กาชา" : "Gacha"}
                    </span>
                  </span>
                  <span className="tabular-nums shrink-0 rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#9A4A00]">
                    {habitState.freeGachaSpins > 0
                      ? locale === "th"
                        ? `ฟรี ${habitState.freeGachaSpins}`
                        : `${habitState.freeGachaSpins} Free`
                      : `${wallet.honey_spendable}H`}
                  </span>
                </button>
              </div>

              {/* Single Clean 3-Metric Summary Card (Replaces 3 separate stacked cards) */}
              <div className="grid grid-cols-3 divide-x divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-2 text-center">
                <div className="flex flex-col items-center px-1">
                  <span className="thai-safe text-[10px] font-medium text-[#64748B]">
                    {locale === "th" ? "ช่วยแล้ว" : "Helped"}
                  </span>
                  <span className="tabular-nums text-sm font-semibold text-[#0F172A]">
                    {Math.max(
                      wallet.weekly_buzz_earned,
                      wallet.daily_buzz_count,
                      profile.total_supports_all_time ?? 0,
                    )}
                  </span>
                </div>
                <div className="flex flex-col items-center px-1">
                  <span className="thai-safe text-[10px] font-medium text-[#64748B]">
                    {locale === "th" ? "แต้ม" : "Points"}
                  </span>
                  <span className="tabular-nums text-sm font-semibold text-[#1A73E8]">
                    {wallet.weekly_buzz_more.toLocaleString()}
                  </span>
                </div>
                <div className="flex flex-col items-center px-1">
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#9A4A00]">
                    <HoneyIcon className="h-2.5 w-2.5" />
                    <span>Honey</span>
                  </span>
                  <span className="tabular-nums text-sm font-semibold text-[#451A03]">
                    {wallet.honey_spendable}
                  </span>
                </div>
              </div>

              {/* Profile Anchor + Language Switcher */}
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  className="taste-btn flex min-h-[48px] min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 transition-colors hover:border-[#CBD5E1] hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
                >
                  <UserAvatar
                    src={profile.avatar_url}
                    name={profile.nickname || profile.email}
                    size="sm"
                    frame={equippedFrame}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <p className="thai-safe truncate text-xs font-semibold text-[#0F172A]">
                        {profile.nickname || t.nav.newMember}
                      </p>
                      {habitState.streakCount > 0 ? (
                        <span className="tabular-nums inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#FCE8E6] px-1 py-0.5 text-[10px] font-semibold text-[#C5221F]">
                          <Flame className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                          <span>{habitState.streakCount}</span>
                        </span>
                      ) : null}
                    </div>
                    <p className="tabular-nums truncate text-[11px] text-[#64748B]">
                      {compactUni || profile.gsa_id || t.nav.setupRequired}
                    </p>
                  </div>
                </Link>
                <div className="flex shrink-0 items-center gap-1.5">
                  <ThemeToggleCompact />
                  <LocaleSwitcher compact />
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Main Content Area — Expands to Full-Width Library View when Sidebar is Collapsed */}
        <div
          id="app-main-scroll"
          className="flex min-h-dvh min-w-0 flex-1 flex-col"
        >
          {/* Compact Mobile Top App Bar (< 768px) */}
          <M3eAppBar
            size="small"
            scrollBehavior="elevate"
            htmlFor="app-main-scroll"
            className="sticky top-0 z-30 border-b border-[#E2E8F0] md:hidden"
            style={
              {
                "--m3e-app-bar-container-color": "var(--surface-card)",
                "--m3e-app-bar-container-color-on-scroll": "var(--surface-card)",
                paddingTop: "env(safe-area-inset-top, 0px)",
              } as React.CSSProperties
            }
          >
            <div slot="leading" className="flex items-center gap-1.5 pl-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={locale === "th" ? "เปิดเมนูทั้งหมด" : "Open all pages menu"}
                className="taste-btn flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                <Menu className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              </button>
              <BuzzLogoMark size="sm" />
            </div>
            <span slot="title" className="text-base font-bold tracking-tight text-[#0F172A]">
              {t.brand.name}
            </span>
            <div slot="trailing" className="flex items-center gap-1.5 pr-2">
              {pendingGifts.length > 0 ? (
                <button
                  type="button"
                  onClick={openGiftBoxModal}
                  aria-label={locale === "th" ? "กล่องรางวัลรอรับ" : "Gift Vault"}
                  className="relative inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#D97706]/35 bg-[#FFFBEB] px-2 py-1 text-xs font-semibold text-[#92400E]"
                >
                  <Gift className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                  <span className="tabular-nums">{pendingGifts.length}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={performCheckIn}
                aria-label={locale === "th" ? "เช็กอินรายวัน" : "Daily Check-In"}
                className={`tabular-nums inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${
                  habitState.checkedInToday
                    ? "border-[#E2E8F0] bg-[#F8FAFC] text-[#C5221F]"
                    : "border-[#FBBC04] bg-[#FFFBEB] text-[#9A4A00]"
                }`}
              >
                <Flame className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                <span>
                  {habitState.checkedInToday
                    ? habitState.streakCount
                    : `+${habitState.nextCheckInReward}`}
                </span>
              </button>
              <button
                type="button"
                onClick={openGachaModal}
                aria-label={locale === "th" ? "กาชารังผึ้ง" : "Honey Gacha"}
                className="tabular-nums inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#FBBC04]/45 bg-[#FEF7E0] px-2 py-1 text-xs font-semibold text-[#451A03]"
              >
                <HoneyIcon className="h-3.5 w-3.5" />
                <span>{wallet.honey_spendable}</span>
              </button>
              <Link
                href="/profile"
                aria-label={t.nav.profile}
                className="inline-flex items-center rounded-full"
              >
                <UserAvatar
                  src={profile.avatar_url}
                  name={profile.nickname || profile.email}
                  size="sm"
                  frame={equippedFrame}
                />
              </Link>
            </div>
          </M3eAppBar>

          {/* Native <dialog> Full-Access Mobile Navigation Sheet (Tree, Mystery Dex, Guide, Feedback & Tools) */}
          <dialog
            ref={mobileMenuDialogRef}
            aria-labelledby={mobileMenuTitleId}
            {...({ closedby: "any" } as Record<string, string>)}
            className="gsa-native-dialog m-auto w-[min(92vw,380px)] rounded-2xl border border-[#E2E8F0] bg-white p-0 text-[#0F172A] shadow-xl md:hidden"
          >
            <div className="flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <BuzzLogoMark size="sm" />
                  <div>
                    <h1
                      id={mobileMenuTitleId}
                      className="thai-safe text-base font-semibold text-[#0F172A]"
                    >
                      {locale === "th" ? "เมนูทั้งหมด" : "All pages"}
                    </h1>
                    <p className="tabular-nums text-xs text-[#64748B]">
                      {wallet.weekly_buzz_more.toLocaleString()} pts · {wallet.honey_spendable} Honey
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={locale === "th" ? "ปิดเมนู" : "Close menu"}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
                >
                  <X className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Mobile full navigation" className="grid grid-cols-1 gap-1.5">
                {navLinks.map((item) => {
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`thai-safe flex min-h-[44px] items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-[#E8F0FE] text-[#174EA6]"
                          : "bg-[#F8FAFC] text-[#0F172A] hover:bg-[#F1F5F9]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="flex h-5 w-5 items-center justify-center">
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </span>
                      {item.href === "/dex" ? (
                        <span className="tabular-nums rounded-md bg-[#E8F0FE] px-2 py-0.5 text-[11px] font-medium text-[#174EA6]">
                          +30 pts
                        </span>
                      ) : item.badge > 0 ? (
                        <span className="tabular-nums rounded-full bg-[#EA4335] px-2 py-0.5 text-[11px] font-semibold text-white">
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </nav>

              <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openGiftBoxModal();
                  }}
                  className="thai-safe inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#0F172A]"
                >
                  <Gift className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                  <span>
                    {locale === "th" ? "กล่องรางวัล" : "Gift Vault"}
                    {pendingGifts.length > 0 ? ` (${pendingGifts.length})` : ""}
                  </span>
                </button>
                <div className="flex items-center gap-1.5">
                  <ThemeToggleCompact className="h-9 w-9 rounded-lg" />
                  <LocaleSwitcher compact />
                </div>
              </div>
            </div>
          </dialog>

          <main
            className={`relative z-0 mx-auto w-full flex-1 overflow-x-clip px-4 pb-28 pt-5 transition-[max-width] duration-200 md:px-8 md:pb-12 md:pt-7 ${
              sidebarCollapsed ? "max-w-[1680px]" : "max-w-[1400px]"
            }`}
          >
            <SsgoiLayoutBoundary>{children}</SsgoiLayoutBoundary>
          </main>
        </div>

        {/* Fixed 5-Slot Mobile Bottom Navigation Bar (< 768px) */}
        <nav
          aria-label="Primary navigation"
          className="mobile-nav-safe-pad fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 items-center border-t border-[#E2E8F0] bg-white/95 px-2 pt-2 backdrop-blur-md md:hidden"
        >
          <MobileNavLink
            href="/hub"
            label={t.nav.hub}
            active={isRouteActive("/hub")}
            icon={<Zap className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />}
          />

          <MobileNavLink
            href="/community"
            label={locale === "th" ? "แผนที่ & ลีค" : "Map"}
            active={isRouteActive("/community")}
            icon={<Trophy className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />}
          />

          {/* Centered Role-Aware CTA: #FBBC04 Submit (GSA) vs #1A73E8 Territory Map (Supporter) */}
          <div className="flex items-center justify-center">
            {isSupporter ? (
              <Link
                href="/map"
                aria-label={locale === "th" ? "เปิดแผนที่กู้จังหวัด" : "Open Live Map"}
                className="taste-btn flex min-h-[48px] min-w-[56px] items-center justify-center rounded-xl bg-[#1A73E8] px-3 text-white hover:bg-[#1557B0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
              >
                <MapPin className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openSubmitSheet()}
                aria-label={t.nav.submitCta}
                className="taste-btn flex min-h-[48px] min-w-[56px] cursor-pointer items-center justify-center rounded-xl bg-[#FBBC04] px-3 text-[#451A03] hover:bg-[#F5B400] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
              >
                <Plus className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />
              </button>
            )}
          </div>

          <MobileNavLink
            href="/inbox"
            label={t.nav.inbox}
            active={isRouteActive("/inbox")}
            badgeCount={unreadKudosCount}
            icon={<Inbox className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />}
          />

          <MobileNavLink
            href="/profile"
            label={t.nav.profile}
            active={isRouteActive("/profile")}
            icon={<User className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />}
          />
        </nav>

        <OnboardingModal />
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
          onClose={() => {
            setGachaOpen(false);
            void syncLocalBonusPointsToServer(profile.uid).then(() =>
              router.refresh(),
            );
          }}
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
          bonusClaimedToday={hasClaimedStoryShareToday(profile.uid)}
          onStoryShared={() => {
            const res = recordStoryShareBonus(profile.uid, profile.university);
            if (res.awarded) {
              setWallet((prev) => ({
                ...prev,
                weekly_buzz_more: prev.weekly_buzz_more + res.points,
                season_buzz_more: prev.season_buzz_more + res.points,
              }));
              showToast(
                locale === "th"
                  ? res.unlockedStoryFrame
                    ? `แชร์สตอรี่สำเร็จ · รับ +${res.points} แต้ม & ปลดล็อกกรอบเคลื่อนไหว Story Halo!`
                    : `แชร์สตอรี่สำเร็จ · รับทันที +${res.points} แต้มมหาลัย!`
                  : res.unlockedStoryFrame
                    ? `Story shared · +${res.points} pts & unlocked Story Halo frame!`
                    : `Story shared · +${res.points} University Pts awarded!`,
                "success",
              );
              void syncLocalBonusPointsToServer(profile.uid).then(() =>
                router.refresh(),
              );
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
            : "relative flex h-8 w-12 items-center justify-center rounded-full text-[#475569] transition-colors group-hover:bg-[#F1F5F9]"
        }
      >
        {icon}
        {badgeCount > 0 ? (
          <span className="tabular-nums absolute right-1 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EA4335] px-1 text-[11px] font-semibold leading-none text-white">
            {badgeCount > 99 ? "99+" : badgeCount}
          </span>
        ) : null}
      </span>
      <span
        className={
          active
            ? "thai-safe max-w-full truncate text-xs font-semibold leading-tight text-[#174EA6]"
            : "thai-safe max-w-full truncate text-xs font-normal leading-tight text-[#475569]"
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
