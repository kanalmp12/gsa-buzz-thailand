"use client";

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eCard } from "@m3e/react/card";
import { M3eFormField, type M3eFormFieldElement } from "@m3e/react/form-field";
import { M3eButton } from "@m3e/react/button";
import { M3eHeading } from "@m3e/react/heading";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { M3eDivider } from "@m3e/react/divider";
import {
  Check,
  Copy,
  Crown,
  ExternalLink,
  Flame,
  GraduationCap,
  Lightbulb,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  completeOnboardingAction,
  signOutAction,
  updateProfileAction,
  verifyGsaIdentityAction,
} from "@/app/actions";
import {
  evaluateUserAchievements,
  type EvaluatedAchievement,
} from "@/lib/achievements";
import {
  GSA_ID_REGEX,
  getClipVideoLinks,
  getClipWave,
  getWaveMeta,
  normalizeGsaId,
  platformLabel,
  type WeekCountdown,
} from "@/lib/buzz";
import { sanitizeSocialLinks } from "@/lib/social";
import { getStoryShareDayCount, readLocalBackup, saveLocalSocialHandle } from "@/lib/local-backup";
import {
  formatUniversityDisplay,
  isVerifiedUniversity,
} from "@/lib/universities";
import type { SocialLinkItem } from "@/types/buzz";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  BuzzBoltIcon,
  HoneyIcon,
  PlatformIcon,
  SocialLinkIconRow,
} from "@/components/icons/PlatformIcons";
import { UniversityCombobox } from "@/components/shared/UniversityCombobox";
import { SocialLinksEditor } from "@/components/shared/SocialLinksEditor";
import { SquadReferralButton } from "@/components/shared/SquadReferralButton";
import { FrameFlairBadge, UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import { ThemeModeSegmented } from "@/components/shell/ThemeContext";
import { AchievementShowcasePill } from "./AchievementBadgeFrame";
import { AchievementsShowcase } from "./AchievementsShowcase";
import {
  ProfileCustomizeModal,
  type CustomizeStudioTab,
} from "./ProfileCustomizeModal";
import { ProfileVideoGallery } from "./ProfileVideoGallery";

export interface ProfileClientProps {
  weekCountdown: WeekCountdown;
}

export function ProfileClient({ weekCountdown }: ProfileClientProps) {
  const {
    profile,
    setProfile,
    isSupporter,
    prestige,
    equippedFrame,
    pinnedBadgeIds,
    wallet,
    myClips,
    habitState,
    ticketSummary,
    weeklySupportCount,
    openStoryModal,
    openSubmitSheet,
    refreshAppData,
  } = useAppShell();
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const [copiedPortfolio, setCopiedPortfolio] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [customizeTab, setCustomizeTab] = useState<CustomizeStudioTab>("frames");

  // Supporter -> Verified GSA Batch 2 upgrade state (2FA code + official Thai full name)
  const [upgradeGsaId, setUpgradeGsaId] = useState("");
  const [upgradeFullName, setUpgradeFullName] = useState("");
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [isUpgrading, setIsUpgrading] = useState(false);

  async function handleUpgradeToGsa(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isUpgrading) return;
    const normGsa = normalizeGsaId(upgradeGsaId);
    const cleanName = upgradeFullName.trim();
    setUpgradeError(null);

    if (!GSA_ID_REGEX.test(normGsa)) {
      setUpgradeError(
        isTh
          ? "รูปแบบรหัส GSA ต้องเป็น GSATHB ตามด้วยตัวเลข 4 หลัก (เช่น GSATHB2134)"
          : "GSA ID must be GSATHB followed by 4 digits (e.g. GSATHB2134)",
      );
      return;
    }
    if (cleanName.length < 2) {
      setUpgradeError(
        isTh
          ? "กรุณากรอกชื่อ-นามสกุลจริงภาษาไทยตามประกาศรายชื่อ Batch 2"
          : "Please enter your official Thai full name from the Batch 2 roster",
      );
      return;
    }
    if (!isVerifiedUniversity(profile.university)) {
      setUpgradeError(
        isTh
          ? "กรุณาเลือกมหาวิทยาลัยจริงในโปรไฟล์ด้านล่างก่อนอัปเกรด"
          : "Please save a verified university in your profile first",
      );
      return;
    }

    setIsUpgrading(true);
    try {
      const verifyRes = await verifyGsaIdentityAction({
        gsa_id: normGsa,
        full_name: cleanName,
      });
      if (!verifyRes.ok) {
        setUpgradeError(
          verifyRes.error ??
            (isTh ? "ยืนยันรหัส GSA ไม่สำเร็จ" : "GSA verification failed"),
        );
        return;
      }

      const saveRes = await completeOnboardingAction({
        gsa_id: normGsa,
        full_name: cleanName,
        nickname: profile.nickname?.trim() || cleanName.split(/\s+/)[0] || "Ambassador",
        university: profile.university || "",
        social_links: profile.social_links,
      });

      if (!saveRes.ok || !saveRes.data) {
        setUpgradeError(
          saveRes.error ??
            (isTh ? "อัปเกรดบัญชีไม่สำเร็จ" : "Unable to upgrade account"),
        );
        return;
      }

      setProfile(saveRes.data);
      setUpgradeGsaId("");
      setUpgradeFullName("");
      toast.success(
        isTh
          ? `อัปเกรดเป็น GSA Batch 2 (${normGsa}) สำเร็จ! ปลดล็อกสิทธิ์ส่งคลิปและช่องในสมุดรุ่นแล้ว`
          : `Upgraded to Verified GSA Batch 2 (${normGsa})! Clip uploads & Mystery Dex unlocked.`,
        { duration: 5000 },
      );
      refreshAppData();
    } finally {
      setIsUpgrading(false);
    }
  }

  const openCustomizeStudio = (tab: CustomizeStudioTab = "frames") => {
    setCustomizeTab(tab);
    setCustomizeOpen(true);
  };

  const unlockStats = useMemo(
    () => ({
      totalSupports: Math.max(
        wallet.weekly_buzz_earned,
        wallet.daily_buzz_count,
        profile.total_supports_all_time ?? 0,
      ),
      streakCount: habitState.streakCount,
      referralCount: Math.max(
        readLocalBackup(profile.uid).referralCount,
        prestige.verifiedRecruitCount,
      ),
      verifiedRecruitCount: prestige.verifiedRecruitCount,
      foundingSeatNumber: prestige.foundingSeatNumber,
      isThroneSovereign: prestige.isThroneSovereign,
      storyShareDays: Math.max(
        getStoryShareDayCount(profile.uid),
        prestige.storyShareDays?.length ?? 0,
      ),
      totalHoney: Math.max(wallet.weekly_honey_earned, wallet.honey_spendable),
      unlockedBadgeCount: Math.max(
        readLocalBackup(profile.uid).claimedAchievementIds.length,
        prestige.claimedAchievementIds?.length ?? 0,
      ),
    }),
    [
      wallet.weekly_buzz_earned,
      wallet.daily_buzz_count,
      wallet.weekly_honey_earned,
      wallet.honey_spendable,
      profile.total_supports_all_time,
      profile.uid,
      habitState.streakCount,
      prestige.verifiedRecruitCount,
      prestige.foundingSeatNumber,
      prestige.isThroneSovereign,
      prestige.storyShareDays,
      prestige.claimedAchievementIds,
    ],
  );

  const headerShowcaseBadges = useMemo(() => {
    if (pinnedBadgeIds.length === 0) return [];
    const backup = readLocalBackup(profile.uid);
    const evaluated = evaluateUserAchievements({
      profile,
      wallet,
      myClips,
      weeklySupportCount,
      feedbackSubmittedCount: backup.feedbackItems.length,
      retroRescuedCount: backup.retroRescuedCount,
      dethronedKingCount: backup.dethronedKingCount,
      referralCount: Math.max(backup.referralCount, prestige.verifiedRecruitCount),
      gachaBadgeIds: backup.gachaUnlockedBadgeIds,
    });
    const unlockedById = new Map(
      evaluated.filter((a) => a.unlocked).map((a) => [a.id, a]),
    );
    return pinnedBadgeIds
      .map((id) => unlockedById.get(id))
      .filter((x): x is EvaluatedAchievement => Boolean(x))
      .slice(0, 3);
  }, [
    profile,
    wallet,
    myClips,
    weeklySupportCount,
    prestige.verifiedRecruitCount,
    pinnedBadgeIds,
  ]);

  const nicknameInputId = useId();
  const socialHandleInputId = useId();
  const nicknameFieldRef = useRef<M3eFormFieldElement | null>(null);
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

  useEffect(() => {
    const localHandle = readLocalBackup(profile.uid).socialHandle;
    setNickname(profile.nickname ?? "");
    setUniversity(profile.university ?? "");
    setSocialHandle(profile.social_handle ?? localHandle ?? "");
    setSocialLinks(sanitizeSocialLinks(profile.social_links, profile.social_handle));
    queueMicrotask(() => {
      nicknameFieldRef.current?.notifyControlStateChange(false);
    });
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
    if (!isVerifiedUniversity(value)) {
      return locale === "th"
        ? "กรุณาเลือกชื่อมหาวิทยาลัยหรือสถาบันจริงจากรายการที่รับรองเท่านั้น"
        : "Please select a real verified university from the dropdown.";
    }
    return null;
  }

  function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nErr = validateNickname(nickname);
    const uErr = validateUniversity(university);
    setNicknameError(nErr);
    setUniError(uErr);

    queueMicrotask(() => {
      nicknameFieldRef.current?.notifyControlStateChange(true);
    });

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
    saveLocalSocialHandle(profile.uid, normalizedHandle);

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
  const countdownText =
    locale === "th" ? weekCountdown.formattedTh : weekCountdown.formatted;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <M3eHeading variant="headline" size="medium" level={1}>
            {t.profile.title}
          </M3eHeading>
          <p className="thai-safe text-sm text-[#575752]">
            {t.profile.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const handleOrId = profile.gsa_id || profile.uid;
              const origin =
                typeof window !== "undefined"
                  ? window.location.origin
                  : "https://gsa-buzz-thailand.vercel.app";
              const url = `${origin}/u/${encodeURIComponent(handleOrId)}`;
              navigator.clipboard?.writeText(url).catch(() => {});
              setCopiedPortfolio(true);
              toast.success(
                locale === "th"
                  ? "คัดลอกลิงก์ Portfolio แล้ว! นำไปวางใน IG Bio ได้เลย"
                  : "Portfolio link copied! Ready for your IG Bio",
                { duration: 3000 },
              );
              window.setTimeout(() => setCopiedPortfolio(false), 2400);
            }}
            className="thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 text-xs font-semibold text-[#111315] transition-colors hover:bg-[#FAF9F6]"
          >
            {copiedPortfolio ? (
              <Check className="h-3.5 w-3.5 text-[#188038] stroke-[2]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            )}
            <span>
              {copiedPortfolio
                ? locale === "th"
                  ? "คัดลอกลิงก์แล้ว"
                  : "Copied Link"
                : locale === "th"
                  ? "คัดลอกลิงก์ Portfolio"
                  : "Copy Portfolio Link"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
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
            }}
            className="thai-safe inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full bg-[#111315] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B]"
          >
            <Share2 className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            <span>
              {locale === "th"
                ? "แชร์ลง IG Story (+10 แต้ม)"
                : "Share IG Story (+10 pts)"}
            </span>
          </button>

          <SquadReferralButton variant="compact" />
        </div>
      </div>

      {/* Ambassador Identity Card */}
      <M3eCard
        variant="outlined"
        className="w-full"
        style={
          {
            "--m3e-card-shape": "16px",
            "--m3e-outlined-card-container-color": "var(--surface-card)",
            "--m3e-outlined-card-outline-color": "var(--border-hairline)",
          } as React.CSSProperties
        }
      >
        <div slot="content" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              {/* Profile Avatar with Floating Pencil Customization Trigger */}
              <div className="relative inline-flex shrink-0">
                <UserAvatar
                  src={profile.avatar_url}
                  name={profile.nickname || profile.email}
                  size="xl"
                  frame={equippedFrame}
                  seatNumber={prestige.foundingSeatNumber}
                />
                <button
                  type="button"
                  onClick={() => openCustomizeStudio("frames")}
                  title={
                    locale === "th"
                      ? "ตกแต่งกรอบโปรไฟล์และตราความสำเร็จ"
                      : "Customize avatar frame & showcase badges"
                  }
                  aria-label={
                    locale === "th"
                      ? "ตกแต่งกรอบโปรไฟล์และตราความสำเร็จ"
                      : "Customize avatar frame & showcase badges"
                  }
                  className="absolute -right-1 -bottom-1 z-30 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#0F172A] text-white shadow-md transition-transform hover:scale-110 hover:bg-[#1A73E8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
                >
                  <Pencil className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                </button>
              </div>

              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="thai-safe text-lg font-semibold text-[#1A1A18]">
                    {profile.nickname || t.nav.newMember}
                  </span>
                  <FrameFlairBadge
                    frame={equippedFrame}
                    seatNumber={prestige.foundingSeatNumber}
                    locale={locale}
                  />
                  <span className="tabular-nums rounded-md bg-[#E8F0FE] px-2 py-1 text-xs font-medium text-[#174EA6]">
                    {isSupporter
                      ? isTh
                        ? "กองเชียร์มหาลัย · +5 แต้ม/คลิป"
                        : "Campus Supporter · +5 pts/clip"
                      : profile.gsa_id || t.profile.notSet}
                  </span>
                  {habitState.streakCount > 0 ? (
                    <span className="tabular-nums inline-flex items-center gap-1 rounded-md bg-[#FCE8E6] px-2 py-1 text-xs font-semibold text-[#C5221F]">
                      <Flame className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                      <span>
                        {locale === "th"
                          ? `${habitState.streakCount} วัน`
                          : `${habitState.streakCount}d streak`}
                      </span>
                    </span>
                  ) : null}
                </div>
                <span className="text-xs text-[#575752]">{profile.email}</span>

                {/* Inline Pinned Showcase Achievements (with Rare Animated Frames) + Quick Customize Pill */}
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {headerShowcaseBadges.map((b) => (
                    <AchievementShowcasePill
                      key={`hdr-ach-${b.id}`}
                      badge={b}
                      locale={locale}
                      size="sm"
                      showRarityDot
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => openCustomizeStudio("badges")}
                    className="thai-safe inline-flex min-h-[26px] cursor-pointer items-center gap-1 rounded-full border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569] transition-colors hover:border-[#1A73E8] hover:bg-[#E8F0FE] hover:text-[#174EA6]"
                  >
                    <Pencil className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                    <span>
                      {locale === "th" ? "แต่งกรอบ & ตรา" : "Style & Badges"}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start gap-2 sm:items-end">
              {formattedUniversity ? (
                <div className="inline-flex items-center gap-2 rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-3 py-2 text-xs font-medium text-[#1A1A18]">
                  <GraduationCap
                    className="h-4 w-4 shrink-0 text-[#575752] stroke-[1.5]"
                    aria-hidden="true"
                  />
                  <span className="thai-safe">{formattedUniversity}</span>
                </div>
              ) : null}

              <SocialLinkIconRow
                links={profile.social_links}
                legacyHandle={profile.social_handle}
                showHandleOnSingle
              />
            </div>
          </div>

          {/* Dual-Currency Wallet & Stats Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="flex flex-col gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <span className="tabular-nums inline-flex items-center gap-1.5 text-lg font-semibold text-[#0F172A]">
                <BuzzBoltIcon className="h-4 w-4" />
                <span>{wallet.daily_buzz_count.toLocaleString()}</span>
              </span>
              <span className="thai-safe text-xs text-[#475569]">
                {locale === "th" ? "ช่วยเพื่อนวันนี้ (ไม่จำกัด)" : "Helped today (Unlimited)"}
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <span className="tabular-nums inline-flex items-center gap-1.5 text-lg font-semibold text-[#1A73E8]">
                <BuzzBoltIcon className="h-4 w-4" />
                <span>{weeklySupportCount.toLocaleString()}</span>
              </span>
              <span className="thai-safe text-xs text-[#475569]">
                {t.profile.thisWeekLabel}
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl border border-[#FBBC04]/45 bg-[#FEF7E0] p-3">
              <span className="tabular-nums inline-flex items-center gap-1.5 text-lg font-semibold text-[#291F00]">
                <HoneyIcon className="h-4 w-4" />
                <span>{wallet.weekly_honey_earned.toLocaleString()}</span>
              </span>
              <span className="thai-safe text-xs text-[#8A5300]">
                {t.profile.weeklyHoneyLabel}
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl border border-[#FBBC04]/30 bg-[#FEF7E0]/60 p-3">
              <span className="tabular-nums inline-flex items-center gap-1.5 text-lg font-semibold text-[#291F00]">
                <Sparkles className="h-4 w-4 text-[#B45309] stroke-[2]" aria-hidden="true" />
                <span>{wallet.honey_spendable.toLocaleString()}</span>
              </span>
              <span className="thai-safe text-xs text-[#8A5300]">
                {t.profile.spendableHoneyLabel}
              </span>
            </div>
            <div className="col-span-2 flex flex-col gap-1 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-3 sm:col-span-2 lg:col-span-1">
              {isSupporter ? (
                <>
                  <span className="tabular-nums text-lg font-semibold text-[#1A73E8]">
                    {wallet.season_buzz_more.toLocaleString()}
                  </span>
                  <span className="thai-safe text-xs text-[#475569]">
                    {isTh ? "พลังช่วยกู้จังหวัดรวม" : "Total Campus Rally Pts"}
                  </span>
                </>
              ) : (
                <>
                  <span className="tabular-nums text-lg font-semibold text-[#0F172A]">
                    {ticketSummary.submittedCount}/3
                  </span>
                  <span className="thai-safe text-xs text-[#475569]">
                    {t.profile.missionsLabel} ({profile.total_supports_all_time.toLocaleString()}{" "}
                    {t.profile.allTimeLabel})
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </M3eCard>

      {/* Inline 2FA Upgrade Card for Campus Supporters who are actually GSA Batch 2 Ambassadors */}
      {isSupporter ? (
        <M3eCard
          variant="outlined"
          className="w-full"
          style={
            {
              "--m3e-card-shape": "16px",
              "--m3e-outlined-card-container-color": "var(--surface-card)",
              "--m3e-outlined-card-outline-color": "var(--accent-blue)",
            } as React.CSSProperties
          }
        >
          <div slot="content" className="flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
                <ShieldCheck className="h-5 w-5 stroke-[2]" aria-hidden="true" />
              </span>
              <div>
                <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                  {isTh
                    ? "เป็น GSA Batch 2 ตัวจริงใช่ไหม? อัปเกรดบัญชีที่นี่"
                    : "Are you a Verified GSA Batch 2 Ambassador? Upgrade here"}
                </h2>
                <p className="thai-safe mt-0.5 text-xs leading-relaxed text-[#475569]">
                  {isTh
                    ? "ยืนยันรหัส GSATHB2xxx คู่กับชื่อ-นามสกุลจริงภาษาไทย เพื่อปลดล็อกสิทธิ์ส่งคลิปภารกิจ 3 ช่อง, รับแต้ม +10/+15 ต่อ Buzz และปลดล็อกช่องในสมุดรุ่น 553 คนทันที (คะแนนที่สะสมไว้ไม่หาย)"
                    : "Verify your GSATHB2xxx ID paired with your official Thai full name to unlock clip uploads, +10/+15 pts per Buzz, and your Mystery Dex seat."}
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => void handleUpgradeToGsa(e)}
              className="grid grid-cols-1 gap-3 sm:grid-cols-12"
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
                aria-label="GSA ID"
                className="tabular-nums min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm font-medium uppercase text-[#0F172A] outline-none focus:border-[#1A73E8] sm:col-span-4"
              />
              <input
                type="text"
                value={upgradeFullName}
                onChange={(e) => {
                  setUpgradeFullName(e.target.value);
                  setUpgradeError(null);
                }}
                maxLength={100}
                placeholder={isTh ? "ชื่อ-นามสกุลจริงภาษาไทย (ตามประกาศรายชื่อ)" : "Official Thai full name"}
                aria-label={isTh ? "ชื่อ-นามสกุลจริงภาษาไทย" : "Official Thai full name"}
                className="thai-safe min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#1A73E8] sm:col-span-5"
              />
              <button
                type="submit"
                disabled={isUpgrading}
                className="taste-btn thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl bg-[#1A73E8] px-4 text-xs font-bold text-white hover:bg-[#1557B0] disabled:opacity-50 sm:col-span-3"
              >
                {isUpgrading
                  ? isTh
                    ? "กำลังยืนยัน..."
                    : "Verifying..."
                  : isTh
                    ? "ยืนยันและอัปเกรด"
                    : "Verify & Upgrade"}
              </button>
            </form>

            {upgradeError ? (
              <p className="thai-safe text-xs font-medium text-[#C5221F]">
                {upgradeError}
              </p>
            ) : null}
          </div>
        </M3eCard>
      ) : null}

      {/* Playable Video Gallery & Peer Feed Simulator (Verified GSA Only) */}
      {!isSupporter ? <ProfileVideoGallery /> : null}

      {/* Ambassador Achievements Showcase (Framed Medals + Quick Pin Studio Trigger) */}
      <AchievementsShowcase
        onOpenCustomize={() => openCustomizeStudio("badges")}
      />

      {/* Unified Profile Customization Studio Modal (Avatar Frames + Pinned Achievements) */}
      <ProfileCustomizeModal
        open={customizeOpen}
        initialTab={customizeTab}
        unlockStats={unlockStats}
        onClose={() => setCustomizeOpen(false)}
      />

      {/* Weekly Missions Summary (Verified GSA Only) */}
      {!isSupporter ? (
      <M3eCard
        variant="outlined"
        className="w-full"
        style={
          {
            "--m3e-card-shape": "16px",
            "--m3e-outlined-card-container-color": "var(--surface-card)",
            "--m3e-outlined-card-outline-color": "var(--border-hairline)",
          } as React.CSSProperties
        }
      >
        <div slot="content" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <M3eHeading variant="title" size="large" level={2}>
                {t.profile.weeklyTitle}
              </M3eHeading>
              <p className="tabular-nums text-xs text-[#575752]">
                {t.ticketBar.weekPrefix} {weekCountdown.weekNumber} ({weekCountdown.weekId}) ·{" "}
                {t.ticketBar.endsIn} {countdownText}
              </p>
            </div>
            {ticketSummary.remainingUnlockedCount > 0 ? (
              <button
                type="button"
                onClick={() => openSubmitSheet()}
                className="thai-safe inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#FBBC04] px-4 py-2 text-xs font-medium text-[#291F00] transition-colors hover:bg-[#F2B400]"
              >
                <Plus className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                <span>{t.nav.submitShort}</span>
              </button>
            ) : null}
          </div>

          <div className="flex flex-col gap-3">
            {ticketSummary.slots.map((slot) => {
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
                    className="flex flex-col gap-3 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#E8F0FE] px-2 py-1 text-xs font-medium text-[#174EA6]">
                          {t.hub.missionLabel}
                          {slot.missionNumber}
                        </span>
                        <span
                          className="thai-safe rounded-md px-2 py-1 text-xs font-semibold"
                          style={{
                            backgroundColor: waveMeta.badgeBg,
                            color: waveMeta.badgeText,
                          }}
                        >
                          {waveMeta.shortLabel}
                        </span>
                        <span className="tabular-nums inline-flex items-center gap-1.5 rounded-md bg-[#FEF7E0] px-2 py-1 text-xs font-medium text-[#8A5300]">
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

                      <div className="tabular-nums flex items-center gap-2 text-xs font-medium text-[#1A1A18]">
                        <Zap
                          className={
                            wave >= 2
                              ? "h-4 w-4 text-[#188038] stroke-[1.5]"
                              : "h-4 w-4 text-[#8A5300] stroke-[1.5]"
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
                      <p className="thai-safe text-xs text-[#575752]">
                        {t.queueCard.helpPromptLabel}:{" "}
                        <span className="font-medium text-[#1A1A18]">
                          {clip.help_prompt}
                        </span>
                      </p>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                      {videoLinks.map((link) => (
                        <a
                          key={`${link.platform}:${link.url}`}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[rgba(26,26,24,0.08)] bg-white px-3 py-1 text-xs font-medium text-[#1A1A18] transition-colors hover:bg-[#F1F1EE]"
                        >
                          <PlatformIcon platform={link.platform} className="h-4 w-4 shrink-0" />
                          <span>{platformLabel(link.platform)}</span>
                          <ExternalLink className="h-4 w-4 shrink-0 text-[#7A7A74] stroke-[1.5]" aria-hidden="true" />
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
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#FBBC04] bg-[#FEF7E0] p-4"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="thai-safe text-sm font-medium text-[#291F00]">
                        {t.hub.ticketUnlockedTitle}
                        {slot.missionNumber} · {t.hub.ticketUnlockedSuffix}
                      </span>
                      <span className="thai-safe text-xs text-[#575752]">
                        {t.hub.ticketUnlockedDesc}
                        {slot.missionNumber}
                      </span>
                    </div>
                    <M3eButton
                      variant="tonal"
                      size="small"
                      onClick={() => openSubmitSheet(slot.missionNumber)}
                    >
                      <Plus slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                      {t.hub.submitMissionBtn}
                      {slot.missionNumber}
                    </M3eButton>
                  </div>
                );
              }

              const needed = Math.max(0, slot.requiredSupports - weeklySupportCount);
              return (
                <div
                  key={slot.missionNumber}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] p-4"
                >
                  <div className="flex items-center gap-3">
                    <Lock className="h-4 w-4 shrink-0 text-[#7A7A74] stroke-[1.5]" aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                      <span className="thai-safe text-sm font-medium text-[#575752]">
                        {t.hub.missionLockedTitle}
                        {slot.missionNumber} · {t.hub.missionLockedSuffix}
                      </span>
                      <span className="thai-safe tabular-nums text-xs text-[#7A7A74]">
                        {t.hub.missionLockedDescPrefix} {needed} {t.hub.missionLockedDescSuffix}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </M3eCard>
      ) : null}

      {/* Appearance / Theme Settings Card */}
      <M3eCard
        variant="outlined"
        className="w-full"
        style={
          {
            "--m3e-card-shape": "16px",
            "--m3e-outlined-card-container-color": "var(--surface-card)",
            "--m3e-outlined-card-outline-color": "var(--border-hairline)",
          } as React.CSSProperties
        }
      >
        <div slot="content" className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <M3eHeading variant="title" size="large" level={2}>
              {locale === "th" ? "ธีมการแสดงผล (Light / Dark Mode)" : "Appearance (Light / Dark Mode)"}
            </M3eHeading>
            <p className="thai-safe text-xs text-[var(--ink-secondary)]">
              {locale === "th"
                ? "เลือกให้ปรับตามระบบของเครื่อง หรือล็อกโหมดสว่าง / โหมดมืดตามที่ต้องการ"
                : "Follow your device color scheme or pin Light / Dark mode."}
            </p>
          </div>
          <ThemeModeSegmented />
        </div>
      </M3eCard>

      {/* Edit Profile Form */}
      <M3eCard
        variant="outlined"
        className="w-full"
        style={
          {
            "--m3e-card-shape": "16px",
            "--m3e-outlined-card-container-color": "var(--surface-card)",
            "--m3e-outlined-card-outline-color": "var(--border-hairline)",
          } as React.CSSProperties
        }
      >
        <div slot="content" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <M3eHeading variant="title" size="large" level={2}>
              {t.profile.editTitle}
            </M3eHeading>
            <p className="thai-safe text-xs text-[#575752]">
              {t.profile.editSubtitle}
            </p>
          </div>

          <form onSubmit={handleSaveProfile} noValidate className="flex flex-col gap-4">
            <div className="field-group">
              <M3eFormField
                ref={nicknameFieldRef}
                variant="outlined"
                floatLabel="auto"
                hideSubscript="auto"
                error={Boolean(nicknameError)}
                className="w-full"
              >
                <label slot="label" htmlFor={nicknameInputId}>
                  {t.onboarding.nicknameLabel}
                </label>
                <input
                  id={nicknameInputId}
                  name="nickname"
                  type="text"
                  required
                  maxLength={40}
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    setNicknameError(null);
                  }}
                  onBlur={() => setNicknameError(validateNickname(nickname))}
                  placeholder={t.onboarding.nicknamePlaceholder}
                  className="thai-safe"
                />
                {nicknameError ? <span slot="error">{nicknameError}</span> : null}
              </M3eFormField>
            </div>

            <UniversityCombobox
              value={university}
              onChange={(next) => {
                setUniversity(next);
                setUniError(null);
              }}
              onBlur={() => setUniError(validateUniversity(university))}
              error={uniError}
              label={t.onboarding.universityLabel}
              hint={t.onboarding.universityHint}
            />

            {/* Optional Social Handle (@username) for Real-App Comment Verification */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={socialHandleInputId}
                className="thai-safe text-xs font-semibold text-[#0F172A]"
              >
                {locale === "th"
                  ? "Social Handle (@username) สำหรับยืนยันคอมเมนต์ใน TikTok / IG (ไม่บังคับ)"
                  : "Social Handle (@username) for TikTok / IG comment verification (optional)"}
              </label>
              <input
                id={socialHandleInputId}
                type="text"
                value={socialHandle}
                onChange={(e) => setSocialHandle(e.target.value)}
                placeholder="@yourhandle"
                maxLength={48}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/20"
              />
              <span className="thai-safe text-[11px] text-[#64748B]">
                {locale === "th"
                  ? "จะแสดงอัตโนมัติตอนส่ง Buzz เพื่อให้เจ้าของคลิปเช็กได้ทันทีว่าคุณกดไลก์และเม้นท์ในแอปจริง"
                  : "Shown automatically when you send a Buzz so creators can verify your real-app comment."}
              </span>
            </div>

            <SocialLinksEditor value={socialLinks} onChange={setSocialLinks} />

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSaving || !isDirty}
                className="taste-btn thai-safe inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#1A73E8] px-5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(26,115,232,0.22)] hover:bg-[#1557B0] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isSaving ? t.profile.saving : t.profile.saveChanges}
              </button>
            </div>
          </form>

          <M3eDivider />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-col gap-1">
              <span className="tabular-nums text-xs font-medium text-[#1A1A18]">
                {profile.gsa_id ?? t.profile.notSet}
              </span>
              <span className="text-xs text-[#575752]">
                {profile.email}
              </span>
            </div>

            <button
              type="button"
              disabled={isSigningOut}
              onClick={handleSignOut}
              className="thai-safe inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#D93025] transition-colors hover:bg-[#FEF2F2] disabled:opacity-50"
            >
              <LogOut className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              <span>{isSigningOut ? t.profile.signingOut : t.profile.signOut}</span>
            </button>
          </div>
        </div>
      </M3eCard>
    </div>
  );
}
