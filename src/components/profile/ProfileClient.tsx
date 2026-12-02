"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
} from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eButton } from "@m3e/react/button";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { M3eShape, type ShapeName } from "@m3e/react/shape";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  ExternalLink,
  Flame,
  Globe,
  GraduationCap,
  Lightbulb,
  Lock,
  LogOut,
  MapPin,
  Palette,
  Pencil,
  Plus,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Tv,
  UserCog,
  Zap,
} from "lucide-react";
import {
  completeOnboardingAction,
  signOutAction,
  updateProfileAction,
  verifyGsaIdentityAction,
} from "@/app/actions";
import {
  GSA_ID_REGEX,
  getClipVideoLinks,
  getClipWave,
  getInitials,
  getWaveMeta,
  normalizeGsaId,
  platformLabel,
  type WeekCountdown,
} from "@/lib/buzz";
import { sanitizeSocialLinks } from "@/lib/social";
import { getAchievementById } from "@/lib/achievements";
import {
  formatUniversityCompact,
  formatUniversityDisplay,
} from "@/lib/universities";
import type { SocialLinkItem } from "@/types/buzz";
import { LocaleSwitcher, useLocale } from "@/components/i18n/LocaleContext";
import {
  BuzzBoltIcon,
  HoneyIcon,
  PlatformIcon,
  SocialLinkIconRow,
} from "@/components/icons/PlatformIcons";
import { UniversityCombobox } from "@/components/shared/UniversityCombobox";
import { SocialLinksEditor } from "@/components/shared/SocialLinksEditor";
import { SquadReferralButton } from "@/components/shared/SquadReferralButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import { AchievementsShowcase } from "./AchievementsShowcase";
import { ProfileVideoGallery } from "./ProfileVideoGallery";
import { AvatarFramePicker } from "@/components/profile/AvatarFramePicker";
import { ThemeModeSegmented } from "@/components/shell/ThemeContext";
import {
  getSegPos,
  M3eSegmentedSection,
  M3eShapeMedallion,
} from "./M3eExpressivePrimitives";

export interface ProfileClientProps {
  weekCountdown: WeekCountdown;
  view?: "profile" | "settings";
}

const AVATAR_MORPH_SEQUENCE: readonly ShapeName[] = [
  "12-sided-cookie",
  "8-leaf-clover",
  "bun",
  "sunny",
];

export function ProfileClient({
  weekCountdown,
  view = "profile",
}: ProfileClientProps) {
  const {
    profile,
    isSupporter,
    setProfile,
    equippedFrame,
    equipFrame,
    wallet,
    myClips,
    habitState,
    ticketSummary,
    weeklySupportCount,
    performCheckIn,
    openGachaModal,
    openStoryModal,
    openSubmitSheet,
    refreshAppData,
  } = useAppShell();
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const [copiedPortfolio, setCopiedPortfolio] = useState(false);
  const [avatarShapeIdx, setAvatarShapeIdx] = useState(0);
  const [avatarHovered, setAvatarHovered] = useState(false);
  const [heroAvatarFailed, setHeroAvatarFailed] = useState(false);
  const [pinnedIds, setPinnedIds] = useState(profile.pinned_badge_ids ?? []);
  const editedPinsFor = useRef<string | null>(null);

  useEffect(() => {
    if (editedPinsFor.current === profile.uid) return;
    const serverPins = profile.pinned_badge_ids ?? [];
    setPinnedIds(serverPins);
  }, [profile.uid, profile.pinned_badge_ids]);

  const pinnedBadges = pinnedIds.map(getAchievementById).filter((badge) => badge !== undefined);

  const frameUnlockStats = {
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
    storyShareDays: Math.max(
      profile.story_share_days?.length ?? 0,
    ),
    totalHoney: Math.max(wallet.weekly_honey_earned, wallet.honey_spendable),
    unlockedBadgeCount: Math.max(
      profile.unlocked_badge_count ?? 0,
    ),
  };

  const nicknameInputId = useId();
  const nicknameErrorId = useId();
  const socialHandleInputId = useId();
  const signOutToastIdRef = useRef<ReturnType<typeof toast.loading> | null>(null);

  const initialLinks = sanitizeSocialLinks(profile.social_links, profile.social_handle);

  const [nickname, setNickname] = useState(profile.nickname ?? "");
  const [university, setUniversity] = useState(profile.university ?? "");
  const [socialHandle, setSocialHandle] = useState(profile.social_handle ?? "");
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>(initialLinks);

  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [uniError, setUniError] = useState<string | null>(null);
  const [isSaving, startSaveTransition] = useTransition();
  const [isSigningOut, startSignOutTransition] = useTransition();
  const [activeProfileTab, setActiveProfileTab] = useState<
    "videos" | "achievements" | "missions"
  >(isSupporter ? "achievements" : "videos");

  // Inline 2FA upgrade form state for Campus Supporters who also hold an official GSA Batch 2 code
  const [upgradeGsaId, setUpgradeGsaId] = useState("");
  const [upgradeFullName, setUpgradeFullName] = useState("");
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [isUpgrading, startUpgradeTransition] = useTransition();

  useEffect(() => {
    setHeroAvatarFailed(false);
  }, [profile.avatar_url]);

  useEffect(() => {
    setNickname(profile.nickname ?? "");
    setUniversity(profile.university ?? "");
    setSocialHandle(profile.social_handle ?? "");
    setSocialLinks(sanitizeSocialLinks(profile.social_links, profile.social_handle));
  }, [profile]);

  useEffect(() => {
    return () => {
      if (signOutToastIdRef.current !== null) {
        toast.dismiss(signOutToastIdRef.current);
        signOutToastIdRef.current = null;
      }
    };
  }, []);

  function validateNickname(value: string): string | null {
    const clean = value.trim();
    if (clean.length < 1 || clean.length > 40) return t.onboarding.errNickname;
    return null;
  }

  function validateUniversity(value: string): string | null {
    const clean = value.trim();
    if (clean.length < 2 || clean.length > 120) return t.onboarding.errUniversity;
    return null;
  }

  function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nErr = validateNickname(nickname);
    const uErr = validateUniversity(university);
    setNicknameError(nErr);
    setUniError(uErr);

    if (nErr || uErr) {
      toast.warning(nErr || uErr || t.onboarding.errorTitle, {
        duration: 4500,
      });
      return;
    }

    const cleanHandle = socialHandle.trim();
    const normalizedHandle = cleanHandle
      ? cleanHandle.startsWith("@")
        ? cleanHandle
        : `@${cleanHandle}`
      : "";
    startSaveTransition(async () => {
      const savePromise = updateProfileAction({
        nickname: nickname.trim(),
        university: university.trim(),
        social_handle: normalizedHandle || undefined,
        social_links: socialLinks,
      }).then((result) => {
        if (!result.ok || !result.data) {
          throw new Error(result.error ?? t.onboarding.errorTitle);
        }
        return result.data;
      });

      try {
        const updated = await toast.promise(savePromise, {
          loading: t.profile.saving,
          success: t.profile.saveSuccess,
          error: (err) =>
            err instanceof Error ? err.message : t.onboarding.errorTitle,
        });
        setProfile({
          ...updated,
          social_handle: normalizedHandle || updated.social_handle,
        });
        refreshAppData();
      } catch {
        // Error surfaced by Ding toast.promise
      }
    });
  }

  function handleSignOut() {
    const toastId = toast.loading(t.profile.signingOut);
    signOutToastIdRef.current = toastId;
    startSignOutTransition(async () => {
      try {
        await signOutAction();
      } finally {
        toast.dismiss(toastId);
        signOutToastIdRef.current = null;
      }
    });
  }

  function handleCopyPortfolio() {
    const handleOrId = profile.gsa_id || profile.uid;
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://gsa-buzz-thailand.vercel.app";
    const url = `${origin}/u/${encodeURIComponent(handleOrId)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedPortfolio(true);
    toast.success(
      isTh
        ? "คัดลอกลิงก์ Portfolio แล้ว! นำไปวางใน IG Bio ได้เลย"
        : "Portfolio link copied! Ready for your IG Bio",
      { duration: 3000 },
    );
    window.setTimeout(() => setCopiedPortfolio(false), 2400);
  }

  function handleOpenStoryCard() {
    const totalBuzzReceived = myClips.reduce(
      (sum, c) => sum + (c.buzz_count || 0),
      0,
    );
    openStoryModal({
      kind: "PROFILE",
      eyebrow: "GSA AMBASSADOR PROFILE",
      headline: `${wallet.weekly_buzz_more.toLocaleString()} PTS`,
      subline: `${myClips.length} Missions · ${totalBuzzReceived} Buzzes Received`,
      name:
        profile.nickname ||
        profile.email.split("@")[0] ||
        "GSA Ambassador",
      university: profile.university || "GSA Thailand",
      gsaId: profile.gsa_id,
      avatarUrl: profile.avatar_url,
      streakCount: habitState.streakCount,
      secondaryMetric: `Supported ${weeklySupportCount} Peers`,
      shareUrl: profile.gsa_id
        ? `gsa-buzz-thailand.vercel.app/u/${profile.gsa_id}`
        : "gsa-buzz-thailand.vercel.app",
    });
  }

  const savedLinksKey = JSON.stringify(
    sanitizeSocialLinks(profile.social_links, profile.social_handle),
  );
  const currentLinksKey = JSON.stringify(socialLinks);

  const isDirty =
    nickname.trim() !== (profile.nickname ?? "").trim() ||
    university.trim() !== (profile.university ?? "").trim() ||
    socialHandle.trim() !== (profile.social_handle ?? "").trim() ||
    currentLinksKey !== savedLinksKey;

  const formattedUniversity = formatUniversityDisplay(profile.university, locale);
  const compactUniversity = formatUniversityCompact(profile.university, locale);
  const countdownText =
    locale === "th" ? weekCountdown.formattedTh : weekCountdown.formatted;
  const activeAvatarShape =
    AVATAR_MORPH_SEQUENCE[
      avatarHovered
        ? (avatarShapeIdx + 1) % AVATAR_MORPH_SEQUENCE.length
        : avatarShapeIdx % AVATAR_MORPH_SEQUENCE.length
    ];
  const displayName = profile.nickname || t.nav.newMember;
  const cleanAvatarUrl =
    typeof profile.avatar_url === "string" ? profile.avatar_url.trim() : "";

  function handleUpgradeToGsa(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isUpgrading) return;
    const normalizedId = normalizeGsaId(upgradeGsaId);
    const cleanFullName = upgradeFullName.trim();
    setUpgradeError(null);

    if (!GSA_ID_REGEX.test(normalizedId)) {
      const msg = isTh
        ? "รหัส GSA ต้องขึ้นต้นด้วย GSATHB ตามด้วยตัวเลข 4 หลัก (เช่น GSATHB2134)"
        : "GSA ID must start with GSATHB followed by 4 digits (e.g. GSATHB2134)";
      setUpgradeError(msg);
      toast.warning(msg);
      return;
    }
    if (cleanFullName.length < 2) {
      const msg = isTh
        ? "กรุณากรอกชื่อ-นามสกุลจริงภาษาไทยตามประกาศรายชื่อ Batch 2"
        : "Please enter your official Thai full name from the Batch 2 roster";
      setUpgradeError(msg);
      toast.warning(msg);
      return;
    }

    startUpgradeTransition(async () => {
      try {
        const verifyRes = await verifyGsaIdentityAction({
          gsa_id: normalizedId,
          full_name: cleanFullName,
        });
        if (!verifyRes.ok) {
          const msg =
            verifyRes.error ??
            (isTh ? "ไม่พบรหัสหรือชื่อไม่ตรงประกาศรายชื่อ Batch 2" : "GSA verification failed");
          setUpgradeError(msg);
          toast.error(msg);
          return;
        }

        const upgradeRes = await completeOnboardingAction({
          gsa_id: normalizedId,
          full_name: cleanFullName,
          nickname: (profile.nickname ?? "").trim() || cleanFullName.slice(0, 40),
          university: (profile.university ?? "").trim(),
          social_links: profile.social_links,
          social_handle: profile.social_handle ?? undefined,
        });

        if (!upgradeRes.ok || !upgradeRes.data) {
          const msg =
            upgradeRes.error ??
            (isTh ? "อัปเกรดบัญชีไม่สำเร็จ กรุณาลองใหม่" : "Unable to upgrade account");
          setUpgradeError(msg);
          toast.error(msg);
          return;
        }

        setProfile(upgradeRes.data);
        setUpgradeGsaId("");
        setUpgradeFullName("");
        setActiveProfileTab("videos");
        toast.success(
          isTh
            ? `ยืนยันรหัส ${normalizedId} สำเร็จ! ปลดล็อกส่งคลิปและแต้มคูณ 2 (+10 pts) แล้ว`
            : `Verified ${normalizedId}! Clip submission & +10 pts unlocked.`,
        );
        refreshAppData();
      } catch {
        const msg = isTh
          ? "เชื่อมต่อระบบตรวจสอบไม่สำเร็จ กรุณาลองใหม่"
          : "Verification service unavailable. Please try again.";
        setUpgradeError(msg);
        toast.error(msg);
      }
    });
  }

  const allProfileTabs = [
    {
      id: "videos",
      label: isTh ? "คลิป" : "Videos",
      badge: `${myClips.length}`,
      icon: Tv,
      tabId: "profile-tab-videos",
      panelId: "profile-panel-videos",
    },
    {
      id: "achievements",
      label: isTh ? "เหรียญ" : "Achievements",
      icon: Trophy,
      tabId: "profile-tab-achievements",
      panelId: "profile-panel-achievements",
    },
    {
      id: "missions",
      label: isTh ? "ภารกิจ" : "Missions",
      badge: `${ticketSummary.submittedCount}/3`,
      icon: Zap,
      tabId: "profile-tab-missions",
      panelId: "profile-panel-missions",
    },
  ] as const;

  const profileTabs = isSupporter
    ? allProfileTabs.filter((tab) => tab.id === "achievements")
    : allProfileTabs;

  function handleProfileTabKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % profileTabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + profileTabs.length) % profileTabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = profileTabs.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = profileTabs[nextIndex];
    setActiveProfileTab(nextTab.id);
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      .item(nextIndex)
      ?.focus();
  }

  return (
    <div className="flex flex-col gap-3.5 pb-4 sm:gap-5">
      {view === "settings" ? (
        <header className="flex flex-col gap-3.5 rounded-[28px] bg-surface-container-lowest p-4 sm:rounded-[32px] sm:p-5">
          {/* Top Row: Morphing Back Pill + Role/GSA ID Badge */}
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/profile"
              className="m3e-morph-pill thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-[24px] bg-surface-container px-3.5 text-xs font-semibold text-on-surface hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <ArrowLeft className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              <span>{isTh ? "กลับไปโปรไฟล์" : "Back to profile"}</span>
            </Link>

            <span
              className={`tabular-nums rounded-full px-3 py-1 text-xs font-semibold ${
                isSupporter
                  ? "bg-secondary-container text-on-secondary-container"
                  : "bg-primary-container text-on-primary-container"
              }`}
            >
              {isSupporter
                ? isTh
                  ? "กองเชียร์มหาลัย"
                  : "Campus Supporter"
                : profile.gsa_id || t.profile.notSet}
            </span>
          </div>

          {/* Live Avatar Preview Lockup */}
          <div className="flex items-center gap-3.5">
            <UserAvatar
              src={profile.avatar_url}
              name={displayName}
              size="lg"
              frame={equippedFrame}
              seatNumber={profile.founding_seat_number}
            />
            <div className="min-w-0 flex-1">
              <h1 className="thai-safe truncate text-[22px] sm:text-[28px] font-extrabold leading-tight text-on-surface">
                {isTh ? "การตั้งค่าโปรไฟล์" : "Profile Settings"}
              </h1>
              <p className="thai-safe truncate text-xs text-on-surface-variant">
                {isTh
                  ? "ปรับธีมสี ภาษา กรอบโปรไฟล์ และข้อมูลแอมบาสเดอร์"
                  : "Customize theme, language, animated frame, and details."}
              </p>
            </div>
          </div>

          {/* Quick-Jump Section Pills */}
          <nav
            aria-label={isTh ? "ทางลัดหมวดตั้งค่า" : "Settings sections"}
            className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {[
              {
                href: "#settings-appearance",
                label: isTh ? "ธีม & ภาษา" : "Theme & Language",
                icon: Palette,
              },
              {
                href: "#profile-frames",
                label: isTh ? "กรอบโปรไฟล์" : "Frames",
                icon: Sparkles,
              },
              {
                href: "#settings-identity",
                label: isTh ? "ข้อมูล & ลิงก์" : "Identity",
                icon: UserCog,
              },
              {
                href: "#settings-account",
                label: isTh ? "บัญชี" : "Account",
                icon: ShieldCheck,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className="m3e-morph-pill thai-safe inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-[14px] bg-surface-container px-3 text-xs font-semibold text-on-surface-variant hover:rounded-[22px] hover:bg-primary-container hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Icon className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>
        </header>
      ) : null}

      <div hidden={view === "settings"} className="contents">
        {/* HERO MOMENT #1: Compact M3 Expressive Identity Canvas + 1-Row Tonal Bento */}
        <section
          aria-label={t.profile.title}
          className="relative flex flex-col gap-3.5 rounded-[28px] bg-surface-container-lowest p-4 [--profile-control-height:3rem] sm:gap-5 sm:rounded-[34px] sm:p-6"
        >
          {/* Single-Row Top Utility Strip (Replaces Mobile Header Check-In + Quick Actions) */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="thai-safe tabular-nums inline-flex h-(--profile-control-height) min-w-0 items-center justify-center gap-1 rounded-full bg-surface-container px-2.5 text-[11px] font-semibold text-on-surface-variant max-[360px]:flex-col max-[360px]:gap-0 max-[360px]:px-1.5">
                <span className="shrink-0">
                  W{weekCountdown.weekNumber}
                </span>
                <span aria-hidden="true" className="shrink-0 max-[360px]:hidden">·</span>
                <span className="truncate">{countdownText}</span>
              </span>

              <button
                type="button"
                onClick={performCheckIn}
                aria-label={isTh ? "เช็กอินรายวัน" : "Daily Check-In"}
                className={`m3e-morph-pill tabular-nums inline-flex h-(--profile-control-height) min-w-12 shrink-0 items-center justify-center gap-1 rounded-full px-2.5 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  habitState.checkedInToday
                    ? "bg-error-container text-on-error-container"
                    : "bg-tertiary-container text-on-tertiary-container hover:brightness-95"
                }`}
              >
                <Flame className="h-3.5 w-3.5 shrink-0 stroke-[2.1]" aria-hidden="true" />
                <span>
                  {habitState.checkedInToday
                    ? isTh
                      ? `${habitState.streakCount} วัน`
                      : `${habitState.streakCount}d`
                    : `+${habitState.nextCheckInReward}`}
                </span>
              </button>
            </div>

            <div className="m3e-connected-h shrink-0">
              <button
                type="button"
                onClick={handleCopyPortfolio}
                aria-label={
                  copiedPortfolio
                    ? isTh
                      ? "คัดลอกลิงก์แล้ว"
                      : "Copied link"
                    : isTh
                      ? "คัดลอกลิงก์ Portfolio"
                      : "Copy Portfolio link"
                }
                title={
                  isTh ? "คัดลอกลิงก์ Portfolio" : "Copy Portfolio link"
                }
                className="m3e-connected-item thai-safe inline-flex h-(--profile-control-height) w-12 items-center justify-center gap-1.5 bg-surface-container px-3 text-xs font-semibold text-on-surface hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto"
              >
                {copiedPortfolio ? (
                  <Check
                    className="h-3.5 w-3.5 text-secondary stroke-[2.2]"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy className="h-3.5 w-3.5 stroke-[1.9]" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {copiedPortfolio
                    ? isTh
                      ? "คัดลอกลิงก์แล้ว"
                      : "Copied"
                    : isTh
                      ? "คัดลอกลิงก์"
                      : "Portfolio link"}
                </span>
              </button>

              <Link
                href="/settings"
                aria-label={isTh ? "แก้ไขโปรไฟล์และตั้งค่า" : "Edit & settings"}
                title={isTh ? "แก้ไขโปรไฟล์และตั้งค่า" : "Edit & settings"}
                className="m3e-connected-item thai-safe inline-flex h-(--profile-control-height) w-12 items-center justify-center gap-1.5 bg-surface-container px-3 text-xs font-semibold text-on-surface hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto"
              >
                <Settings className="h-3.5 w-3.5 stroke-[1.9]" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {isTh ? "แก้ไข & ตั้งค่า" : "Edit & settings"}
                </span>
              </Link>
            </div>
          </div>

          {/* Tight Horizontal Identity Lockup */}
          <div className="flex items-center justify-between gap-3.5 sm:gap-5">
            <div className="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-5">
              {/* Responsive Morphing M3E Shape Avatar Pedestal */}
              <div className="relative shrink-0">
                {equippedFrame === "none" ? (
                  <button
                    type="button"
                    onClick={() =>
                      setAvatarShapeIdx(
                        (prev) => (prev + 1) % AVATAR_MORPH_SEQUENCE.length,
                      )
                    }
                    onMouseEnter={() => setAvatarHovered(true)}
                    onMouseLeave={() => setAvatarHovered(false)}
                    aria-label={
                      isTh
                        ? "เปลี่ยนรูปทรงกรอบโปรไฟล์ชั่วคราว"
                        : "Cycle expressive avatar shape"
                    }
                    title={
                      isTh ? "กดเพื่อเปลี่ยนทรงกรอบ M3E" : "Tap to morph shape"
                    }
                    className="m3e-shape-host group relative block h-[72px] w-[72px] rounded-[24px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-[88px] sm:w-[88px]"
                  >
                    <M3eShape
                      name={activeAvatarShape}
                      className="block h-full w-full"
                      style={
                        {
                          "--m3e-shape-size": "100%",
                          "--m3e-shape-container-color":
                            "var(--md-sys-color-primary-container)",
                        } as CSSProperties
                      }
                    >
                      {cleanAvatarUrl && !heroAvatarFailed ? (
                        <img
                          src={cleanAvatarUrl}
                          alt={displayName}
                          referrerPolicy="no-referrer"
                          onError={() => setHeroAvatarFailed(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center text-xl sm:text-2xl font-extrabold text-on-primary-container select-none">
                          {getInitials(profile.nickname || profile.email || "GSA")}
                        </span>
                      )}
                    </M3eShape>
                  </button>
                ) : (
                  <div className="relative flex h-[76px] w-[76px] items-center justify-center sm:h-[92px] sm:w-[92px]">
                    <M3eShape
                      name="soft-burst"
                      aria-hidden="true"
                      className="m3e-shape-host pointer-events-none absolute inset-0 h-full w-full"
                      style={
                        {
                          "--m3e-shape-size": "100%",
                          "--m3e-shape-container-color":
                            "var(--md-sys-color-primary-container)",
                        } as CSSProperties
                      }
                    />
                    <UserAvatar
                      src={profile.avatar_url}
                      name={profile.nickname || profile.email}
                      size="xl"
                      frame={equippedFrame}
                      seatNumber={profile.founding_seat_number}
                      className="relative z-10 sm:scale-110"
                    />
                  </div>
                )}

                <Link
                  href="/settings#profile-frames"
                  aria-label={
                    isTh ? "ตกแต่งกรอบโปรไฟล์" : "Customize profile frame"
                  }
                  title={isTh ? "ตกแต่งกรอบโปรไฟล์" : "Customize profile frame"}
                  className="m3e-morph-pill absolute -bottom-1 -right-1 z-20 inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface-container-high text-on-surface ring-2 ring-surface-container-lowest hover:bg-honey hover:text-on-honey-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-8 sm:w-8 sm:ring-3"
                >
                  <Pencil className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                </Link>
              </div>

              {/* Emphasized Identity Copy */}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h1 className="thai-safe truncate text-[22px] sm:text-[30px] font-extrabold leading-[1.2] text-on-surface">
                  {displayName}
                </h1>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isSupporter
                        ? "bg-secondary-container text-on-secondary-container"
                        : "bg-primary-container text-on-primary-container"
                    }`}
                  >
                    {isSupporter
                      ? isTh
                        ? "กองเชียร์มหาลัย · +5 แต้ม/คลิป"
                        : "Campus Supporter · +5 pts/clip"
                      : profile.gsa_id || t.profile.notSet}
                  </span>

                  {compactUniversity || formattedUniversity ? (
                    <span className="thai-safe inline-flex max-w-[180px] items-center gap-1 truncate rounded-full bg-surface-container px-2.5 py-0.5 text-[11px] font-medium text-on-surface sm:max-w-none">
                      <GraduationCap
                        className="h-3 w-3 shrink-0 text-on-surface-variant stroke-[1.8]"
                        aria-hidden="true"
                      />
                      <span className="truncate sm:hidden">
                        {compactUniversity || formattedUniversity}
                      </span>
                      <span className="hidden sm:inline">
                        {formattedUniversity || compactUniversity}
                      </span>
                    </span>
                  ) : null}
                </div>

                <p className="hidden truncate text-xs text-on-surface-variant sm:block">
                  {profile.email}
                </p>

                <SocialLinkIconRow
                  links={profile.social_links}
                  legacyHandle={profile.social_handle}
                  showHandleOnSingle
                />
              </div>
            </div>
          </div>

          {pinnedBadges.length > 0 && (
            <ul
              aria-label={isTh ? "เหรียญเกียรติยศที่ปักหมุด" : "Pinned medals"}
              className="flex flex-wrap gap-2"
            >
              {pinnedBadges.map((badge) => (
                <li key={badge.id} className="thai-safe max-w-full break-words rounded-full bg-surface-container px-3 py-1.5 text-xs font-semibold text-on-surface">
                  {isTh ? badge.titleTh : badge.titleEn}
                </li>
              ))}
            </ul>
          )}

          {/* Single-Row Expressive Action Bar */}
          <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
            <M3eButton
              variant="filled"
              size="small"
              shape="rounded"
              onClick={handleOpenStoryCard}
              className="buzz-btn-honey w-full [--m3e-button-container-height:var(--profile-control-height)] max-[360px]:[--m3e-button-leading-space:0.45rem] max-[360px]:[--m3e-button-trailing-space:0.45rem] sm:w-auto"
            >
              <Share2 slot="icon" className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              <span className="thai-safe whitespace-nowrap text-xs font-semibold sm:hidden">
                {isTh ? "แชร์" : "Share"}
                <span className="max-[360px]:sr-only"> Story</span>
                {" (+10)"}
              </span>
              <span className="thai-safe hidden whitespace-nowrap text-xs font-semibold sm:inline sm:text-sm">
                {isTh
                  ? "แชร์ลง IG Story (+10 แต้ม)"
                  : "Share IG Story (+10 pts)"}
              </span>
            </M3eButton>

            <SquadReferralButton
              variant="compact"
              shortLabel
              className="h-(--profile-control-height) w-full justify-center border-0 bg-primary-container text-on-primary-container hover:brightness-95 sm:w-auto sm:px-4 [&>svg]:size-4"
            />
          </div>

          {/* Single-Row 3-Column Tonal Bento KPI Strip */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {/* Tile 1: Weekly Buzz */}
            <div className="m3e-morph-tile flex flex-col justify-between gap-2 rounded-[20px] bg-primary-container px-2.5 py-2.5 text-on-primary-container sm:rounded-[24px] sm:p-4">
              <div className="flex items-center justify-between gap-1">
                <M3eShapeMedallion
                  shape="4-leaf-clover"
                  hoverShape="8-leaf-clover"
                  size={32}
                  containerColor="var(--md-sys-color-primary)"
                  color="var(--md-sys-color-on-primary)"
                >
                  <BuzzBoltIcon monochrome className="h-4 w-4" />
                </M3eShapeMedallion>

                <span className="thai-safe tabular-nums hidden rounded-full bg-surface-container-lowest/75 px-2.5 py-0.5 text-[11px] font-semibold text-on-primary-container sm:inline-flex">
                  {isTh ? "วันนี้" : "Today"} {wallet.daily_buzz_count.toLocaleString()}
                </span>
              </div>

              <div className="flex flex-col">
                <span className="tabular-nums text-[22px] sm:text-[32px] font-extrabold leading-tight">
                  {weeklySupportCount.toLocaleString()}
                </span>
                <span className="thai-safe truncate text-[11px] font-semibold text-on-primary-container/85 sm:text-xs">
                  {isTh ? "ช่วยสัปดาห์นี้" : "This week"}
                </span>
              </div>
            </div>

            {/* Tile 2: Honey Vault & Interactive Gacha Trigger */}
            <button
              type="button"
              onClick={openGachaModal}
              aria-label={
                isTh ? "เปิดกาชารังผึ้ง Honey Gacha" : "Open Honey Gacha"
              }
              className="m3e-morph-tile flex flex-col justify-between gap-2 rounded-[20px] bg-tertiary-container px-2.5 py-2.5 text-left text-on-tertiary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:rounded-[24px] sm:p-4"
            >
              <div className="flex items-center justify-between gap-1">
                <M3eShapeMedallion
                  shape="sunny"
                  hoverShape="very-sunny"
                  size={32}
                  containerColor="var(--color-honey)"
                  color="#2B1D00"
                >
                  <HoneyIcon monochrome className="h-4 w-4" />
                </M3eShapeMedallion>

                <span className="tabular-nums inline-flex items-center gap-0.5 rounded-full bg-surface-container-lowest/75 px-2 py-0.5 text-[10px] font-semibold text-on-tertiary-container sm:px-2.5 sm:text-[11px]">
                  <Sparkles className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                  <span>{wallet.honey_spendable.toLocaleString()}</span>
                </span>
              </div>

              <div className="flex flex-col">
                <span className="tabular-nums text-[22px] sm:text-[32px] font-extrabold leading-tight">
                  {wallet.weekly_honey_earned.toLocaleString()}
                </span>
                <span className="thai-safe truncate text-[11px] font-semibold text-on-tertiary-container/85 sm:text-xs">
                  {isTh ? "Honey · กาชา" : "Honey · Gacha"}
                </span>
              </div>
            </button>

            {/* Tile 3: Weekly Missions (GSA) OR Live 77-Province Map (Campus Supporter) */}
            {isSupporter ? (
              <Link
                href="/community#territory-map"
                className="m3e-morph-tile flex flex-col justify-between gap-2 rounded-[20px] bg-secondary-container px-2.5 py-2.5 text-left text-on-secondary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:rounded-[24px] sm:p-4"
              >
                <div className="flex items-center justify-between gap-1">
                  <M3eShapeMedallion
                    shape="6-sided-cookie"
                    hoverShape="12-sided-cookie"
                    size={32}
                    containerColor="var(--md-sys-color-secondary)"
                    color="var(--md-sys-color-on-secondary)"
                  >
                    <MapPin className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  </M3eShapeMedallion>

                  <span className="thai-safe tabular-nums hidden rounded-full bg-surface-container-lowest/75 px-2.5 py-0.5 text-[11px] font-semibold text-on-secondary-container sm:inline-flex">
                    +5 pts
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="tabular-nums text-[22px] sm:text-[32px] font-extrabold leading-tight">
                    77
                  </span>
                  <span className="thai-safe truncate text-[11px] font-semibold text-on-secondary-container/85 sm:text-xs">
                    {isTh ? "แผนที่จังหวัด" : "Territory Map"}
                  </span>
                </div>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setActiveProfileTab("missions")}
                className="m3e-morph-tile flex flex-col justify-between gap-2 rounded-[20px] bg-secondary-container px-2.5 py-2.5 text-left text-on-secondary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:rounded-[24px] sm:p-4"
              >
                <div className="flex items-center justify-between gap-1">
                  <M3eShapeMedallion
                    shape="6-sided-cookie"
                    hoverShape="12-sided-cookie"
                    size={32}
                    containerColor="var(--md-sys-color-secondary)"
                    color="var(--md-sys-color-on-secondary)"
                  >
                    <Zap className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  </M3eShapeMedallion>

                  <span className="thai-safe tabular-nums hidden rounded-full bg-surface-container-lowest/75 px-2.5 py-0.5 text-[11px] font-semibold text-on-secondary-container sm:inline-flex">
                    {profile.total_supports_all_time.toLocaleString()}{" "}
                    {t.profile.allTimeLabel}
                  </span>
                </div>

                <div className="flex flex-col">
                  <span className="tabular-nums text-[22px] sm:text-[32px] font-extrabold leading-tight">
                    {ticketSummary.submittedCount}/3
                  </span>
                  <span className="thai-safe truncate text-[11px] font-semibold text-on-secondary-container/85 sm:text-xs">
                    {t.profile.missionsLabel}
                  </span>
                </div>
              </button>
            )}
          </div>
        </section>

        {/* M3 Expressive Inline 2FA GSA Batch 2 Upgrade Card (Visible to Campus Supporters only) */}
        {isSupporter ? (
          <section
            aria-label={
              isTh
                ? "อัปเกรดเป็น GSA Batch 2 ตัวจริง"
                : "Upgrade to Verified GSA Batch 2"
            }
            className="flex flex-col gap-3.5 rounded-[28px] border border-outline-variant/65 bg-surface-container-lowest p-5 sm:p-6"
          >
            <div className="flex items-start gap-3">
              <M3eShapeMedallion
                shape="7-sided-cookie"
                hoverShape="sunny"
                size={42}
                containerColor="var(--md-sys-color-primary-container)"
                color="var(--md-sys-color-on-primary-container)"
              >
                <ShieldCheck className="h-5 w-5 stroke-[2.1]" aria-hidden="true" />
              </M3eShapeMedallion>
              <div className="min-w-0">
                <h2 className="thai-safe text-base font-bold text-on-surface">
                  {isTh
                    ? "เป็น GSA Batch 2 ตัวจริงอยู่แล้วใช่ไหม?"
                    : "Already a GSA Batch 2 Ambassador?"}
                </h2>
                <p className="thai-safe mt-0.5 text-xs leading-relaxed text-on-surface-variant">
                  {isTh
                    ? "ยืนยันรหัส GSATHB และชื่อ-นามสกุลจริงภาษาไทยเพื่อปลดล็อกสิทธิ์ส่งคลิปภารกิจ, แต้มคูณ 2 (+10 pts/คลิป) และชิงอันดับ Boss"
                    : "Verify your official GSATHB code + Thai full name to unlock clip submission, +10 pts/Buzz, and the Boss leaderboard."}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleUpgradeToGsa}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
            >
              <input
                type="text"
                value={upgradeGsaId}
                onChange={(e) => {
                  setUpgradeGsaId(normalizeGsaId(e.target.value));
                  setUpgradeError(null);
                }}
                maxLength={10}
                placeholder="GSATHB2134"
                aria-label={isTh ? "รหัส GSA" : "GSA ID"}
                className="tabular-nums min-h-12 rounded-2xl border border-outline-variant bg-surface-container-low px-4 text-sm font-medium uppercase text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:col-span-4"
              />
              <input
                type="text"
                value={upgradeFullName}
                onChange={(e) => {
                  setUpgradeFullName(e.target.value);
                  setUpgradeError(null);
                }}
                maxLength={100}
                placeholder={
                  isTh
                    ? "ชื่อ-นามสกุลจริงภาษาไทย (ไม่ต้องใส่คำนำหน้า)"
                    : "Official Thai full name (no honorifics)"
                }
                aria-label={isTh ? "ชื่อ-นามสกุลจริงตามประกาศ" : "Official Thai full name"}
                className="thai-safe min-h-12 rounded-2xl border border-outline-variant bg-surface-container-low px-4 text-sm text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:col-span-5"
              />
              <button
                type="submit"
                disabled={isUpgrading}
                className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold shadow-xs disabled:opacity-55 sm:col-span-3"
              >
                <ShieldCheck className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                <span>
                  {isUpgrading
                    ? isTh
                      ? "กำลังยืนยัน..."
                      : "Verifying..."
                    : isTh
                      ? "อัปเกรดเป็น GSA"
                      : "Upgrade to GSA"}
                </span>
              </button>
            </form>

            {upgradeError ? (
              <p className="thai-safe text-xs font-medium text-error" role="alert">
                {upgradeError}
              </p>
            ) : null}
          </section>
        ) : null}

        {/* Single-Row Shape-Morphing Tab Strip (3 tabs for GSAs | Achievements only for Supporters) */}
        {!isSupporter ? (
          <div
            role="tablist"
            aria-label={isTh ? "ส่วนต่าง ๆ ในโปรไฟล์" : "Profile sections"}
            className="grid w-full min-w-0 grid-cols-3 gap-1 rounded-[20px] bg-surface-container p-1 sm:inline-flex sm:w-fit sm:gap-1.5 sm:p-1.5"
          >
            {profileTabs.map((tab, index) => {
              const selected = activeProfileTab === tab.id;
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  id={tab.tabId}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveProfileTab(tab.id)}
                  onKeyDown={(event) => handleProfileTabKeyDown(event, index)}
                  className={`m3e-morph-pill thai-safe inline-flex min-h-[42px] min-w-0 items-center justify-center gap-1.5 px-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-none sm:gap-2 sm:px-5 sm:text-sm ${
                    selected
                      ? "rounded-[24px] bg-primary text-on-primary shadow-sm"
                      : "rounded-[14px] bg-transparent text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                  }`}
                >
                  <TabIcon className="h-3.5 w-3.5 shrink-0 stroke-[2] sm:h-4 sm:w-4" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                  {"badge" in tab && tab.badge ? (
                    <span
                      className={`tabular-nums shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold sm:px-2 sm:text-[11px] ${
                        selected
                          ? "bg-on-primary/20 text-on-primary"
                          : "bg-surface-container-high text-on-surface-variant"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Playable Video Gallery & Peer Feed Simulator (Verified GSA Batch 2 only) */}
        {!isSupporter ? (
          <section
            id="profile-panel-videos"
            role="tabpanel"
            aria-labelledby="profile-tab-videos"
            tabIndex={activeProfileTab === "videos" ? 0 : undefined}
            hidden={activeProfileTab !== "videos"}
          >
            <ProfileVideoGallery />
          </section>
        ) : null}

        {/* HERO MOMENT #2: Ambassador Achievements Showcase */}
        <section
          id="profile-panel-achievements"
          role="tabpanel"
          aria-labelledby="profile-tab-achievements"
          tabIndex={activeProfileTab === "achievements" || isSupporter ? 0 : undefined}
          hidden={!isSupporter && activeProfileTab !== "achievements"}
        >
          <AchievementsShowcase
            defaultExpanded
            pinnedIds={pinnedIds}
            onPinnedIdsChange={(ids) => {
              editedPinsFor.current = profile.uid;
              setPinnedIds(ids);
            }}
          />
        </section>
      </div>

      {/* Weekly Missions Track (BunPod Connected Segmented Tiles — Verified GSA Batch 2 only) */}
      <section
        id="profile-panel-missions"
        role="tabpanel"
        aria-labelledby="profile-tab-missions"
        tabIndex={activeProfileTab === "missions" ? 0 : undefined}
        hidden={isSupporter || view === "settings" || activeProfileTab !== "missions"}
      >
        <M3eSegmentedSection
          label={`${t.profile.weeklyTitle} · ${t.ticketBar.weekPrefix} ${weekCountdown.weekNumber}`}
          trailing={
            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular-nums rounded-full bg-surface-container px-3 py-1 text-xs font-medium text-on-surface-variant">
                {weekCountdown.weekId} · {t.ticketBar.endsIn} {countdownText}
              </span>
              {ticketSummary.remainingUnlockedCount > 0 ? (
                <M3eButton
                  variant="filled"
                  size="small"
                  shape="rounded"
                  onClick={() => openSubmitSheet()}
                  className="buzz-btn-primary"
                >
                  <Plus slot="icon" className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                  <span className="thai-safe text-xs font-semibold">
                    {t.nav.submitShort}
                  </span>
                </M3eButton>
              ) : null}
            </div>
          }
        >
          {ticketSummary.slots.map((slot, slotIdx) => {
            const segPos = getSegPos(slotIdx, ticketSummary.slots.length);

            if (slot.state === "used" && slot.clip) {
              const clip = slot.clip;
              const wave = getClipWave(clip.buzz_count);
              const waveMeta = getWaveMeta(wave, locale);
              const videoLinks = getClipVideoLinks(clip);
              const progressMax =
                waveMeta.nextThreshold ?? Math.max(clip.buzz_count, 30);
              const progressValue = waveMeta.nextThreshold
                ? Math.min(clip.buzz_count, waveMeta.nextThreshold)
                : progressMax;

              return (
                <div
                  key={slot.missionNumber}
                  data-seg-pos={segPos}
                  className="m3e-segmented-tile flex flex-col gap-3.5 bg-surface-container-lowest p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <M3eShapeMedallion
                        shape="6-sided-cookie"
                        hoverShape="12-sided-cookie"
                        size={40}
                        containerColor="var(--md-sys-color-primary-container)"
                        color="var(--md-sys-color-on-primary-container)"
                      >
                        <span className="tabular-nums text-xs font-extrabold">
                          #{slot.missionNumber}
                        </span>
                      </M3eShapeMedallion>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-primary-container px-2.5 py-1 text-xs font-semibold text-on-primary-container">
                          {t.hub.missionLabel}
                          {slot.missionNumber}
                        </span>
                        <span
                          className="thai-safe rounded-full px-2.5 py-1 text-xs font-semibold"
                          style={{
                            backgroundColor: waveMeta.badgeBg,
                            color: waveMeta.badgeText,
                          }}
                        >
                          {waveMeta.shortLabel}
                        </span>
                        <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-tertiary-container px-2.5 py-1 text-xs font-semibold text-on-tertiary-container">
                          <HoneyIcon className="h-3 w-3" />
                          <span className="inline-flex items-center gap-0.5">
                            <Crown className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                            {clip.best_feedback_remaining ?? 1}/1
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Lightbulb className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                            {clip.helpful_tip_remaining ?? 2}/2
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="tabular-nums flex items-center gap-1.5 rounded-full bg-surface-container px-3 py-1 text-xs font-semibold text-on-surface">
                      <Zap
                        className={
                          wave >= 2
                            ? "h-3.5 w-3.5 text-secondary stroke-[2]"
                            : "h-3.5 w-3.5 text-tertiary stroke-[2]"
                        }
                        aria-hidden="true"
                      />
                      <span>
                        {waveMeta.nextThreshold
                          ? `${clip.buzz_count}/${waveMeta.nextThreshold}`
                          : `${clip.buzz_count}`}{" "}
                        {t.queueCard.buzzUnit}
                      </span>
                    </div>
                  </div>

                  <M3eLinearProgressIndicator
                    mode="determinate"
                    variant="wavy"
                    value={progressValue}
                    max={progressMax}
                    className={wave >= 2 ? "buzz-meter-boosted" : "buzz-meter-active"}
                  />

                  {clip.help_prompt && clip.help_prompt.trim().length > 0 ? (
                    <p className="thai-safe rounded-[16px] bg-surface-container px-3.5 py-2.5 text-xs text-on-surface-variant">
                      {t.queueCard.helpPromptLabel}:{" "}
                      <span className="font-semibold text-on-surface">
                        {clip.help_prompt}
                      </span>
                    </p>
                  ) : null}

                  <div className="m3e-connected-h">
                    {videoLinks.map((link) => (
                      <a
                        key={`${link.platform}:${link.url}`}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="m3e-connected-item inline-flex min-h-[38px] items-center gap-2 bg-surface-container px-3.5 py-1.5 text-xs font-semibold text-on-surface hover:bg-surface-container-high"
                      >
                        <PlatformIcon platform={link.platform} className="h-4 w-4 shrink-0" />
                        <span>{platformLabel(link.platform)}</span>
                        <ExternalLink
                          className="h-3.5 w-3.5 shrink-0 text-on-surface-variant stroke-[1.75]"
                          aria-hidden="true"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              );
            }

            if (slot.state === "unlocked") {
              return (
                <div
                  key={slot.missionNumber}
                  data-seg-pos={segPos}
                  className="m3e-segmented-tile flex flex-wrap items-center justify-between gap-4 bg-tertiary-container p-5 text-on-tertiary-container"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <M3eShapeMedallion
                      shape="sunny"
                      hoverShape="very-sunny"
                      size={42}
                      containerColor="var(--color-honey)"
                      color="var(--md-sys-color-on-tertiary-container)"
                    >
                      <Plus className="h-4 w-4 stroke-[2.4]" aria-hidden="true" />
                    </M3eShapeMedallion>

                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="thai-safe text-sm font-bold text-on-tertiary-container">
                        {t.hub.ticketUnlockedTitle}
                        {slot.missionNumber} · {t.hub.ticketUnlockedSuffix}
                      </span>
                      <span className="thai-safe text-xs text-on-tertiary-container/80">
                        {t.hub.ticketUnlockedDesc}
                        {slot.missionNumber}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }

            const needed = Math.max(0, slot.requiredSupports - weeklySupportCount);
            const unlockMax = Math.max(1, slot.requiredSupports);
            const unlockProgress = Math.min(weeklySupportCount, unlockMax);

            return (
              <div
                key={slot.missionNumber}
                data-seg-pos={segPos}
                className="m3e-segmented-tile flex flex-col gap-3 bg-surface-container p-5 text-on-surface-variant"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <M3eShapeMedallion
                      shape="circle"
                      size={40}
                      containerColor="var(--md-sys-color-surface-container-high)"
                      color="var(--md-sys-color-on-surface-variant)"
                    >
                      <Lock className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />
                    </M3eShapeMedallion>

                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="thai-safe text-sm font-semibold text-on-surface">
                        {t.hub.missionLockedTitle}
                        {slot.missionNumber} · {t.hub.missionLockedSuffix}
                      </span>
                      <span className="thai-safe tabular-nums text-xs text-on-surface-variant">
                        {t.hub.missionLockedDescPrefix} {needed}{" "}
                        {t.hub.missionLockedDescSuffix}
                      </span>
                    </div>
                  </div>

                  <span className="tabular-nums rounded-full bg-surface-container-lowest px-2.5 py-1 text-xs font-semibold text-on-surface">
                    {unlockProgress}/{unlockMax}
                  </span>
                </div>

                <M3eLinearProgressIndicator
                  mode="determinate"
                  variant="flat"
                  value={unlockProgress}
                  max={unlockMax}
                  className="progress-indicator-primary"
                />
              </div>
            );
          })}
        </M3eSegmentedSection>
      </section>

      {/* SETTINGS VIEW: M3 Expressive / BunPod Connected Segmented Groups */}
      <div hidden={view === "profile"} className="flex flex-col gap-5 sm:gap-6">
        <M3eSegmentedSection
          id="settings-appearance"
          label={isTh ? "ธีมการแสดงผล & ภาษา" : "APPEARANCE & LANGUAGE"}
        >
          <div
            data-seg-pos="first"
            className="m3e-segmented-tile flex flex-col gap-3.5 bg-surface-container-lowest p-4 sm:p-6"
          >
            <div className="flex items-start gap-3">
              <M3eShapeMedallion
                shape="sunny"
                hoverShape="very-sunny"
                size={38}
                containerColor="var(--color-honey)"
                color="#2B1D00"
              >
                <Palette className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <div className="flex flex-col gap-0.5">
                <h2 className="thai-safe text-base font-bold text-on-surface sm:text-lg">
                  {isTh ? "ธีมการแสดงผล" : "Appearance theme"}
                </h2>
                <p className="thai-safe text-xs text-on-surface-variant">
                  {isTh
                    ? "เลือกตามการตั้งค่าของเครื่อง หรือกำหนดโหมดสว่าง/มืด"
                    : "Follow your device or choose light or dark mode."}
                </p>
              </div>
            </div>
            <ThemeModeSegmented />
          </div>

          <div
            data-seg-pos="last"
            className="m3e-segmented-tile flex flex-wrap items-center justify-between gap-3 bg-surface-container-lowest p-4 sm:p-6"
          >
            <div className="flex items-center gap-3">
              <M3eShapeMedallion
                shape="4-leaf-clover"
                hoverShape="8-leaf-clover"
                size={38}
                containerColor="var(--md-sys-color-primary-container)"
                color="var(--md-sys-color-on-primary-container)"
              >
                <Globe className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <div className="flex flex-col gap-0.5">
                <span className="thai-safe text-sm font-bold text-on-surface">
                  {isTh ? "ภาษา" : "Language"}
                </span>
                <span className="thai-safe text-xs text-on-surface-variant">
                  {isTh ? "เลือกภาษาของอินเทอร์เฟซ" : "Interface display language"}
                </span>
              </div>
            </div>

            <LocaleSwitcher />
          </div>
        </M3eSegmentedSection>

        <M3eSegmentedSection label={isTh ? "กรอบโปรไฟล์" : "PROFILE FRAMES"}>
          <div
            data-seg-pos="single"
            className="m3e-segmented-tile bg-surface-container-lowest p-4 sm:p-6"
          >
            <AvatarFramePicker
              id="profile-frames"
              avatarUrl={profile.avatar_url}
              displayName={profile.nickname || profile.email}
              equippedFrame={equippedFrame}
              unlockStats={frameUnlockStats}
              onSelectFrame={equipFrame}
            />
          </div>
        </M3eSegmentedSection>

        <M3eSegmentedSection
          id="settings-identity"
          label={t.profile.editTitle}
        >
          <form
            onSubmit={handleSaveProfile}
            noValidate
            className="flex flex-col gap-[3px]"
          >
            <div
              data-seg-pos="first"
              className="m3e-segmented-tile flex flex-col gap-3.5 bg-surface-container-lowest p-4 sm:p-5"
            >
              <div className="flex items-center gap-3">
                <M3eShapeMedallion
                  shape="6-sided-cookie"
                  hoverShape="12-sided-cookie"
                  size={38}
                  containerColor="var(--md-sys-color-secondary-container)"
                  color="var(--md-sys-color-on-secondary-container)"
                >
                  <UserCog className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                </M3eShapeMedallion>
                <h2 className="thai-safe text-base font-bold text-on-surface sm:text-lg">
                  {t.profile.editTitle}
                </h2>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={nicknameInputId}
                  className="thai-safe text-xs font-semibold text-on-surface"
                >
                  {t.onboarding.nicknameLabel}{" "}
                  <span aria-hidden="true" className="text-error">
                    *
                  </span>
                </label>
                <input
                  id={nicknameInputId}
                  name="nickname"
                  type="text"
                  required
                  maxLength={40}
                  value={nickname}
                  aria-invalid={Boolean(nicknameError)}
                  aria-describedby={nicknameError ? nicknameErrorId : undefined}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    setNicknameError(null);
                  }}
                  onBlur={() => setNicknameError(validateNickname(nickname))}
                  placeholder={t.onboarding.nicknamePlaceholder}
                  className={`thai-safe min-h-[48px] w-full rounded-[16px] border bg-surface-container-low px-4 py-2.5 text-base text-on-surface outline-none transition-colors placeholder:text-muted focus:bg-surface-container-lowest focus:ring-2 ${
                    nicknameError
                      ? "border-error focus:border-error focus:ring-error/20"
                      : "border-outline-variant focus:border-primary focus:ring-primary/20"
                  }`}
                />
                {nicknameError ? (
                  <p id={nicknameErrorId} className="thai-safe text-xs font-medium text-error">
                    {nicknameError}
                  </p>
                ) : null}
              </div>

              <UniversityCombobox
                value={university}
                onChange={(next) => {
                  setUniversity(next);
                  setUniError(null);
                }}
                onBlur={() => setUniError(validateUniversity(university))}
                error={uniError}
                label={isTh ? "มหาวิทยาลัย" : "University"}
              />

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={socialHandleInputId}
                  className="thai-safe text-xs font-semibold text-on-surface"
                >
                  {isTh
                    ? "ชื่อบัญชี TikTok / IG (ไม่บังคับ)"
                    : "TikTok / IG handle (optional)"}
                </label>
                <input
                  id={socialHandleInputId}
                  name="social_handle"
                  type="text"
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  placeholder="@yourhandle"
                  maxLength={48}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  className="min-h-[48px] w-full rounded-[16px] border border-outline-variant bg-surface-container-low px-4 py-2.5 text-base text-on-surface outline-none transition-colors placeholder:text-disabled-content focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <div
              data-seg-pos="last"
              className="m3e-segmented-tile flex flex-col gap-4 bg-surface-container-lowest p-4 sm:p-6"
            >
              <SocialLinksEditor value={socialLinks} onChange={setSocialLinks} />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div>
                  {isDirty ? (
                    <span className="thai-safe inline-flex items-center rounded-full bg-tertiary-container px-3 py-1 text-xs font-semibold text-on-tertiary-container">
                      {isTh ? "มีการแก้ไขที่ยังไม่บันทึก" : "Unsaved changes"}
                    </span>
                  ) : null}
                </div>

                <M3eButton
                  type="submit"
                  variant="filled"
                  size="medium"
                  shape="rounded"
                  disabled={isSaving || !isDirty}
                  className="buzz-btn-honey"
                >
                  <span className="thai-safe text-sm font-semibold">
                    {isSaving ? t.profile.saving : t.profile.saveChanges}
                  </span>
                </M3eButton>
              </div>
            </div>
          </form>
        </M3eSegmentedSection>

        <M3eSegmentedSection
          id="settings-account"
          label={isTh ? "บัญชีแอมบาสเดอร์" : "ACCOUNT"}
        >
          <div
            data-seg-pos="single"
            className="m3e-segmented-tile flex flex-wrap items-center justify-between gap-4 bg-surface-container-lowest p-4 sm:p-6"
          >
            <div className="flex items-center gap-3">
              <M3eShapeMedallion
                shape="12-sided-cookie"
                hoverShape="sunny"
                size={40}
                containerColor="var(--md-sys-color-surface-container-high)"
                color="var(--md-sys-color-on-surface)"
              >
                <ShieldCheck className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              </M3eShapeMedallion>

              <div className="flex flex-col gap-0.5">
                <span className="tabular-nums text-sm font-bold text-on-surface">
                  {profile.gsa_id ?? t.profile.notSet}
                </span>
                <span className="text-xs text-on-surface-variant">
                  {profile.email}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={isSigningOut}
              onClick={handleSignOut}
              className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center gap-2 rounded-[24px] bg-error-container px-5 text-sm font-semibold text-on-error-container hover:bg-error hover:text-on-error disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error"
            >
              <LogOut className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              <span>{isSigningOut ? t.profile.signingOut : t.profile.signOut}</span>
            </button>
          </div>
        </M3eSegmentedSection>
      </div>
    </div>
  );
}
