"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Crown,
  ExternalLink,
  HelpCircle,
  Radar,
  Search,
  Share2,
  Sparkles,
  Target,
  Trophy,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { FrameFlairBadge, UserAvatar } from "@/components/shared/UserAvatar";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import {
  MYSTERY_DEX_CHAPTERS,
  SCOUT_DAILY_BOUNTY_TOTAL,
  SCOUT_UNLOCK_POINTS,
  getNextCohortMilestone,
} from "@/lib/mystery-dex";
import { formatUniversityCompact } from "@/lib/universities";

export interface MysteryDexSlot {
  gsaId: string;
  slotNumber: number;
  isUnlocked: boolean;
  isDailyWanted: boolean;
  uid?: string;
  nickname?: string;
  university?: string;
  avatarUrl?: string | null;
  avatarFrame?: string;
  foundingSeatNumber?: number | null;
  discoveredByGsaId?: string | null;
  discoveredByNickname?: string | null;
  isBountyUnlock?: boolean;
  unlockedToday?: boolean;
}

export interface MysteryScoutLeader {
  rank: number;
  uid: string;
  gsaId: string;
  nickname: string;
  university: string;
  avatarUrl: string | null;
  avatarFrame: string;
  foundingSeatNumber: number | null;
  recruitCount: number;
  bountyCount: number;
  pointsEarned: number;
}

export interface MysteryDexClientProps {
  slots: MysteryDexSlot[];
  dailyWantedIds: string[];
  topScouts: MysteryScoutLeader[];
  myRecruitCount: number;
  myScoutPoints: number;
  bangkokDate: string;
}

type StatusFilter = "all" | "locked" | "unlocked";
type InviteTone = "group" | "dm" | "short";

const PAGE_BATCH_SIZE = 100;

export function MysteryDexClient({
  slots,
  dailyWantedIds,
  topScouts,
  myRecruitCount,
  myScoutPoints,
  bangkokDate,
}: MysteryDexClientProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, equippedFrame, openStoryModal, showToast } = useAppShell();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [selectedChapter, setSelectedChapter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_BATCH_SIZE);

  // Native <dialog> state (modern-web-guidance: dialog)
  const [selectedSlot, setSelectedSlot] = useState<MysteryDexSlot | null>(null);
  const [inviteTone, setInviteTone] = useState<InviteTone>("group");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const dialogTitleId = useId();

  const myGsaId = profile.gsa_id?.trim().toUpperCase() || "";
  const totalCount = slots.length;
  const unlockedCount = useMemo(
    () => slots.filter((s) => s.isUnlocked).length,
    [slots],
  );
  const lockedCount = Math.max(0, totalCount - unlockedCount);
  const nextMilestone = getNextCohortMilestone(unlockedCount, totalCount);
  const milestonePct = Math.min(
    100,
    Math.max(4, Math.round((unlockedCount / Math.max(1, nextMilestone)) * 100)),
  );
  const totalPct =
    totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  const slotById = useMemo(() => {
    const map = new Map<string, MysteryDexSlot>();
    for (const s of slots) map.set(s.gsaId, s);
    return map;
  }, [slots]);

  const dailyWantedSlots = useMemo(
    () =>
      dailyWantedIds
        .map((id) => slotById.get(id))
        .filter((s): s is MysteryDexSlot => Boolean(s)),
    [dailyWantedIds, slotById],
  );

  // Per-chapter unlock summary
  const chapterStats = useMemo(() => {
    return MYSTERY_DEX_CHAPTERS.map((ch) => {
      let total = 0;
      let unlocked = 0;
      for (const s of slots) {
        if (s.slotNumber >= ch.minNum && s.slotNumber <= ch.maxNum) {
          total += 1;
          if (s.isUnlocked) unlocked += 1;
        }
      }
      return { ...ch, total, unlocked };
    });
  }, [slots]);

  const filteredSlots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const activeChapter = MYSTERY_DEX_CHAPTERS.find(
      (c) => c.id === selectedChapter,
    );

    return slots.filter((s) => {
      if (statusFilter === "locked" && s.isUnlocked) return false;
      if (statusFilter === "unlocked" && !s.isUnlocked) return false;
      if (
        activeChapter &&
        (s.slotNumber < activeChapter.minNum ||
          s.slotNumber > activeChapter.maxNum)
      ) {
        return false;
      }
      if (!q) return true;
      if (s.gsaId.toLowerCase().includes(q)) return true;
      if (String(s.slotNumber).includes(q)) return true;
      if (s.isUnlocked) {
        if (s.nickname?.toLowerCase().includes(q)) return true;
        if (s.university?.toLowerCase().includes(q)) return true;
        if (s.discoveredByNickname?.toLowerCase().includes(q)) return true;
      }
      return false;
    });
  }, [slots, statusFilter, selectedChapter, searchQuery]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleLimit(PAGE_BATCH_SIZE);
  }, [statusFilter, selectedChapter, searchQuery]);

  const visibleSlots = useMemo(
    () => filteredSlots.slice(0, visibleLimit),
    [filteredSlots, visibleLimit],
  );

  // Open/close native <dialog> via showModal() + Safari pointer-position light-dismiss fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (selectedSlot) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [selectedSlot]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setSelectedSlot(null);
    };
    dialog.addEventListener("close", handleClose);

    // Fallback light dismiss when native closedby="any" is unsupported (e.g. Safari)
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
        if (pressedOutside && outside(e) && dialog.open) {
          dialog.close();
        }
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      cleanupOutside = () => {
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      cleanupOutside?.();
    };
  }, []);

  const buildHuntUrl = useCallback(
    (targetGsaId?: string) => {
      const origin =
        typeof window !== "undefined" && window.location.origin
          ? window.location.origin
          : "https://gsa-buzz-thailand.vercel.app";
      const params = new URLSearchParams();
      if (myGsaId) params.set("ref", myGsaId);
      if (targetGsaId) params.set("hunt", targetGsaId);
      const qs = params.toString();
      return qs ? `${origin}/?${qs}` : origin;
    },
    [myGsaId],
  );

  const buildHuntMessage = useCallback(
    (targetGsaId: string, isBounty: boolean, tone: InviteTone) => {
      const link = buildHuntUrl(targetGsaId);
      const pts = isBounty ? SCOUT_DAILY_BOUNTY_TOTAL : SCOUT_UNLOCK_POINTS;
      if (!isTh) {
        if (tone === "dm") {
          return `Hey! Are you ${targetGsaId} from GSA Thailand Batch 2? Your slot in our Mystery Cohort Dex is still a silhouette! Unlock it here (+30 welcome pts): ${link}`;
        }
        if (tone === "short") {
          return `🕵️ Hunting ${targetGsaId} in GSA Batch 2 Mystery Dex (+${pts} pts bounty)! Claim your slot: ${link}`;
        }
        return `🕵️ Calling ${targetGsaId}! Who owns this mystery silhouette in the GSA Thailand Batch 2 Album? Tap to unlock your card & claim +30 pts: ${link}`;
      }

      if (tone === "dm") {
        return `เฮ้ย! เธอใช่รหัส ${targetGsaId} ในรุ่น GSA Batch 2 ป่าว 👀 ช่องของเธอในสมุดตามหารุ่นยังเป็นเงาดำอยู่เลย กดลิงก์นี้เข้ามาปลดล็อกตัวตน + รับโบนัสเข้าลีค +30 แต้มกัน!\n${link}`;
      }
      if (tone === "short") {
        return `🕵️ ตามหาเพื่อนรหัส ${targetGsaId} ในสมุดรุ่น GSA Batch 2${
          isBounty ? " (เป้ารายวัน +50 แต้ม!)" : ""
        } เข้ามาปลดล็อกช่องกัน: ${link}`;
      }
      return `🕵️ ประกาศตามหาเพื่อนรหัส ${targetGsaId} ค้าบ! ใครเป็นเจ้าของรหัสนี้บ้างงง ช่องในสมุดรุ่น GSA Batch 2 ยังเป็นเงาปริศนาอยู่เลย มากดปลดล็อกตัวตนให้สมุดรุ่นสว่างกัน (+รับฟรี 30 แต้มด้วย!)\n${link}`;
    },
    [buildHuntUrl, isTh],
  );

  const copyText = useCallback(
    async (text: string, key: string, toastMsg: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        showToast(toastMsg, "success");
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 2200);
      } catch {
        showToast(
          isTh ? "คัดลอกไม่สำเร็จ ลองกดค้างที่ข้อความ" : "Copy failed — try copying manually",
          "error",
        );
      }
    },
    [isTh, showToast],
  );

  const handleNativeShare = useCallback(
    async (targetGsaId: string, isBounty: boolean) => {
      const link = buildHuntUrl(targetGsaId);
      const text = buildHuntMessage(targetGsaId, isBounty, inviteTone);
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        try {
          await navigator.share({
            title: isTh
              ? `ตามหาเพื่อนรหัส ${targetGsaId} · GSA Mystery Dex`
              : `Hunting ${targetGsaId} · GSA Mystery Dex`,
            text,
            url: link,
          });
          return;
        } catch {
          // User cancelled share — fall through silently
          return;
        }
      }
      await copyText(
        text,
        `msg:${targetGsaId}`,
        isTh
          ? `คัดลอกข้อความตามหา ${targetGsaId} แล้ว! ส่งลงกลุ่มรุ่นได้เลย`
          : `Copied hunt invite for ${targetGsaId}!`,
      );
    },
    [buildHuntMessage, buildHuntUrl, copyText, inviteTone, isTh],
  );

  const handleShareDexStory = () => {
    const wantedPreview = dailyWantedSlots
      .filter((s) => !s.isUnlocked)
      .map((s) => s.gsaId)
      .join(" · ");
    openStoryModal({
      kind: topScouts.length >= 2 ? "LEADERBOARD" : "PROFILE",
      eyebrow: `GSA BATCH 2 · MYSTERY DEX`,
      headline: isTh
        ? `ปลดล็อกรุ่นแล้ว ${unlockedCount}/${totalCount} คน`
        : `${unlockedCount}/${totalCount} Cohort Unlocked`,
      subline: isTh
        ? wantedPreview
          ? `กำลังตามหา: ${wantedPreview} · ใครเป็นเจ้าของรหัสทักมาเลย!`
          : `เหลืออีก ${lockedCount} รหัสปริศนาในรุ่น มาเติมสมุดให้ครบกัน!`
        : `${lockedCount} mystery silhouettes remaining in Batch 2!`,
      name: profile.nickname || profile.email.split("@")[0] || "GSA Ambassador",
      university: profile.university || "GSA Thailand",
      gsaId: myGsaId || undefined,
      avatarUrl: profile.avatar_url,
      leaderboardRows:
        topScouts.length >= 2
          ? topScouts.slice(0, 10).map((s) => ({
              rank: s.rank,
              name: s.nickname,
              subtitle:
                formatUniversityCompact(s.university, locale) ||
                s.university ||
                s.gsaId,
              score: s.pointsEarned,
              avatarUrl: s.avatarUrl,
              isHighlight: s.uid === profile.uid,
            }))
          : undefined,
      communityMembersCount: unlockedCount,
      shareUrl: buildHuntUrl(),
    });
  };

  const quickInviteGeneral = () => {
    const link = buildHuntUrl();
    const msg = isTh
      ? `🕵️ สมุดตามหาเพื่อนรุ่น GSA Thailand Batch 2 ตอนนี้ปลดล็อกไปแล้ว ${unlockedCount}/${totalCount} คน! ใครยังเป็นเงาดำอยู่ กดลิงก์นี้เข้ามาปลดล็อกรหัส GSATHB ของตัวเองกัน (+รับฟรี 30 แต้ม):\n${link}`
      : `🕵️ ${unlockedCount}/${totalCount} of GSA Thailand Batch 2 unlocked in the Mystery Dex! Claim your GSATHB slot (+30 pts):\n${link}`;
    void copyText(
      msg,
      "general-invite",
      isTh
        ? "คัดลอกข้อความชวนเพื่อนปลดล็อกสมุดรุ่นแล้ว!"
        : "Copied cohort hunt invite message!",
    );
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Collector Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#1A73E8]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 left-1/3 h-44 w-56 rounded-full bg-[#FBBC04]/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#174EA6]">
                  <Radar className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                  <span>GSA MYSTERY DEX</span>
                </span>
                <span className="tabular-nums rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-bold text-[#9A4A00]">
                  +{SCOUT_UNLOCK_POINTS} PTS / {isTh ? "คน" : "unlock"} ·{" "}
                  {isTh ? "หาได้ตลอดซีซัน" : "Everlasting"}
                </span>
              </div>

              <h1 className="thai-safe mt-2 text-xl font-extrabold tracking-[-0.02em] text-[#0F172A] sm:text-2xl">
                {isTh
                  ? "สมุดตามหาเพื่อนร่วมรุ่น GSA Batch 2"
                  : "GSA Thailand Batch 2 Mystery Dex"}
              </h1>
              <p className="thai-safe mt-1 text-xs leading-relaxed text-[#475569] sm:text-sm">
                {isTh
                  ? `เรารู้แค่รหัส GSATHB — ยังมีเพื่อนอีก ${lockedCount.toLocaleString()} คนที่เป็นเงาปริศนา! แตะที่ช่องเงาเพื่อส่งลิงก์ตามหา พอเพื่อนเข้ามาลงทะเบียน ช่องจะสว่างขึ้นทั้งประเทศ พร้อมรับ +${SCOUT_UNLOCK_POINTS} แต้มเข้าคะแนนลีค & มหาลัยทันที`
                  : `Only GSATHB codes are visible — ${lockedCount.toLocaleString()} ambassadors are still mystery silhouettes! Tap any locked slot to send a hunt link and earn +${SCOUT_UNLOCK_POINTS} universal pts when they unlock.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={quickInviteGeneral}
                className="taste-btn thai-safe inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full bg-[#1A73E8] px-4 text-xs font-bold text-white transition-colors hover:bg-[#1557B0]"
              >
                {copiedKey === "general-invite" ? (
                  <Check className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                )}
                <span>
                  {isTh ? "คัดลอกลิงก์ชวนลงกลุ่มรุ่น" : "Copy Cohort Invite"}
                </span>
              </button>
              <button
                type="button"
                onClick={handleShareDexStory}
                className="taste-btn thai-safe inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-[#FBBC04]/60 bg-[#FEF7E0] px-4 text-xs font-bold text-[#451A03] transition-colors hover:bg-[#FDE68A]"
              >
                <Share2 className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                <span>{isTh ? "แชร์ลงสตอรี่" : "Share Story"}</span>
              </button>
            </div>
          </div>

          {/* Progressive Cohort Album Progress + Personal Scout Stats */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 lg:col-span-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="tabular-nums text-2xl font-extrabold text-[#0F172A]">
                    {unlockedCount.toLocaleString()}
                  </span>
                  <span className="tabular-nums text-xs font-semibold text-[#64748B]">
                    / {totalCount.toLocaleString()}{" "}
                    {isTh ? `คนปลดล็อกแล้ว (${totalPct}%)` : `unlocked (${totalPct}%)`}
                  </span>
                </div>
                <span className="tabular-nums rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-bold text-[#137333]">
                  {isTh
                    ? `เป้าถัดไป ${nextMilestone} คน`
                    : `Next goal: ${nextMilestone}`}
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#1A73E8] via-[#34A853] to-[#FBBC04] transition-[width] duration-500"
                  style={{ width: `${milestonePct}%` }}
                />
              </div>

              <p className="thai-safe text-[11px] text-[#64748B]">
                {isTh
                  ? `ขาดอีก ${Math.max(0, nextMilestone - unlockedCount)} คนจะถึงเป้าหมาย ${nextMilestone} คนของรุ่น · ทุกคนที่ลงทะเบียนจะปลดล็อกช่องอัตโนมัติ`
                  : `${Math.max(0, nextMilestone - unlockedCount)} more unlocks to hit the ${nextMilestone}-ambassador cohort milestone.`}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 lg:col-span-5">
              <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="thai-safe text-[11px] font-medium text-[#64748B]">
                  {isTh ? "คุณตามเจอแล้ว" : "You Found"}
                </span>
                <p className="tabular-nums mt-1 text-xl font-extrabold text-[#0F172A]">
                  {myRecruitCount}{" "}
                  <span className="text-xs font-semibold text-[#64748B]">
                    {isTh ? "คน" : ""}
                  </span>
                </p>
              </div>
              <div className="flex flex-col justify-between rounded-2xl border border-[#1A73E8]/25 bg-[#E8F0FE]/60 p-3.5">
                <span className="thai-safe text-[11px] font-medium text-[#174EA6]">
                  {isTh ? "แต้มนักตามหา" : "Scout Pts"}
                </span>
                <p className="tabular-nums mt-1 text-xl font-extrabold text-[#1A73E8]">
                  +{myScoutPoints.toLocaleString()}
                </p>
              </div>
              <div className="flex flex-col justify-between rounded-2xl border border-[#FBBC04]/45 bg-[#FEF7E0]/75 p-3.5">
                <span className="thai-safe text-[11px] font-medium text-[#9A4A00]">
                  {isTh ? "กรอบ Recruiter" : "Frame Goal"}
                </span>
                <p className="tabular-nums mt-1 text-sm font-extrabold text-[#451A03]">
                  {myRecruitCount >= 2
                    ? isTh
                      ? "ปลดล็อกแล้ว ✓"
                      : "Unlocked ✓"
                    : `${myRecruitCount} / 2`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Daily Wanted 3 Mystery Bounties (+50 PTS each!) */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target
              className="h-4 w-4 text-[#EA4335] stroke-[2.2]"
              aria-hidden="true"
            />
            <h2 className="thai-safe text-sm font-bold text-[#0F172A] sm:text-base">
              {isTh
                ? "ประกาศตามหาด่วนวันนี้ · 3 รหัสปริศนา (+50 แต้ม/รหัส)"
                : "Today's 3 Wanted Mystery Codes (+50 PTS each)"}
            </h2>
          </div>
          <span className="tabular-nums text-xs text-[#64748B]">
            {isTh ? `รีเฟรชทุกวัน · ${bangkokDate}` : `Daily refresh · ${bangkokDate}`}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {dailyWantedSlots.map((slot) => {
            if (slot.isUnlocked) {
              return (
                <button
                  key={slot.gsaId}
                  type="button"
                  onClick={() => setSelectedSlot(slot)}
                  className="taste-card-interactive flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#34A853]/50 bg-[#F0FDF4] p-4 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar
                      src={slot.avatarUrl ?? null}
                      name={slot.nickname || slot.gsaId}
                      size="md"
                      frame={sanitizeAvatarFrameId(slot.avatarFrame)}
                      seatNumber={slot.foundingSeatNumber}
                    />
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#188038] px-2 py-0.5 text-[10px] font-bold text-white">
                        <UserCheck className="h-3 w-3" aria-hidden="true" />
                        <span>{isTh ? "เจอตัวแล้ว!" : "FOUND!"}</span>
                      </span>
                      <p className="thai-safe mt-1 truncate text-sm font-bold text-[#0F172A]">
                        {slot.nickname}
                      </p>
                      <p className="tabular-nums truncate text-[11px] text-[#64748B]">
                        {slot.gsaId}
                        {slot.discoveredByNickname
                          ? isTh
                            ? ` · เจอโดย ${slot.discoveredByNickname}`
                            : ` · by ${slot.discoveredByNickname}`
                          : ""}
                      </p>
                    </div>
                  </div>
                </button>
              );
            }

            return (
              <div
                key={slot.gsaId}
                className="gsa-dex-bounty-card relative flex flex-col justify-between gap-3.5 overflow-hidden rounded-2xl border p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#FBBC04]/50 bg-white/10 text-[#FBBC04]">
                      <HelpCircle className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FBBC04] px-2 py-0.5 text-[10px] font-extrabold text-[#451A03]">
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>BOUNTY +{SCOUT_DAILY_BOUNTY_TOTAL} PTS</span>
                      </span>
                      <p className="tabular-nums mt-1 text-base font-extrabold tracking-wide text-white">
                        {slot.gsaId}
                      </p>
                      <p className="thai-safe text-[11px] text-slate-300">
                        {isTh ? "ยังไม่ทราบตัวตน · รอปลดล็อก" : "Identity unknown"}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setInviteTone("group");
                    setSelectedSlot(slot);
                  }}
                  className="taste-btn thai-safe inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FBBC04] px-3 text-xs font-extrabold text-[#451A03] transition-colors hover:bg-[#F59E0B]"
                >
                  <Radar className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                  <span>
                    {isTh ? `ส่งลิงก์ตามหา ${slot.gsaId}` : `Hunt ${slot.gsaId}`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top Scouts Mini-Leaderboard */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="thai-safe inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <Trophy className="h-4 w-4 text-[#B45309] stroke-[2]" aria-hidden="true" />
            <span>
              {isTh ? "ยอดนักตามหาประจำรุ่น (Top Scouts)" : "Top Cohort Scouts"}
            </span>
          </h2>
          <span className="thai-safe text-xs text-[#64748B]">
            {isTh
              ? "ตามเจอเพื่อนผ่านลิงก์ของคุณ = รับแต้มเข้าลีคสากลอัตโนมัติ"
              : "Every friend unlocked via your link adds universal pts"}
          </span>
        </div>

        {topScouts.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <Crown className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
              <p className="thai-safe text-xs text-[#475569]">
                {isTh
                  ? "ยังไม่มีใครปลดล็อกเงาปริศนาเลย! เป็นคนแรกที่ตามหาเพื่อนเข้าสมุดรุ่นแล้วขึ้นอันดับ #1 ยอดนักตามหา"
                  : "No mystery unlocks claimed yet — invite the first friend and take #1 Top Scout!"}
              </p>
            </div>
            <button
              type="button"
              onClick={quickInviteGeneral}
              className="taste-btn thai-safe inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#FBBC04] px-3.5 text-xs font-bold text-[#451A03]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isTh ? "เริ่มตามหาเลย" : "Start Hunting"}</span>
            </button>
          </div>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {topScouts.map((s) => {
              const isMe = s.uid === profile.uid;
              return (
                <div
                  key={s.uid}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 ${
                    isMe
                      ? "border-[#1A73E8]/50 bg-[#EFF6FF]"
                      : "border-[#E2E8F0] bg-[#F8FAFC]"
                  }`}
                >
                  <span
                    className={`tabular-nums inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      s.rank === 1
                        ? "bg-[#FBBC04] text-[#451A03]"
                        : "bg-white text-[#475569] ring-1 ring-[#E2E8F0]"
                    }`}
                  >
                    {s.rank}
                  </span>
                  <UserAvatar
                    src={s.avatarUrl}
                    name={s.nickname}
                    size="xs"
                    frame={
                      isMe
                        ? equippedFrame
                        : sanitizeAvatarFrameId(s.avatarFrame)
                    }
                    seatNumber={s.foundingSeatNumber}
                  />
                  <div className="min-w-0">
                    <p className="thai-safe max-w-[12ch] truncate text-xs font-bold text-[#0F172A]">
                      {s.nickname}
                    </p>
                    <p className="tabular-nums text-[10px] font-semibold text-[#1A73E8]">
                      {s.recruitCount} {isTh ? "คน" : "found"} · +{s.pointsEarned} pts
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive Cohort Sticker Album Grid */}
      <section className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
        {/* Search + Status Filters */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isTh
                    ? "ค้นหารหัส เช่น 2042, GSATHB2042 หรือชื่อเพื่อนที่ปลดล็อกแล้ว..."
                    : "Search code (e.g. 2042, GSATHB2042) or unlocked peer..."
                }
                className="thai-safe min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1A73E8] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter slots">
              {(
                [
                  {
                    key: "all",
                    label: isTh ? `ทั้งหมด (${totalCount})` : `All (${totalCount})`,
                  },
                  {
                    key: "locked",
                    label: isTh ? `เงาปริศนา (${lockedCount})` : `Mystery (${lockedCount})`,
                  },
                  {
                    key: "unlocked",
                    label: isTh ? `ปลดล็อกแล้ว (${unlockedCount})` : `Unlocked (${unlockedCount})`,
                  },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`thai-safe tabular-nums min-h-[38px] cursor-pointer rounded-full px-3.5 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-[#0F172A] text-white"
                        : "border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chapter Range Selector (100 codes per chapter for clean Pokédex browsing) */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedChapter("all")}
              className={`thai-safe shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedChapter === "all"
                  ? "bg-[#E8F0FE] text-[#174EA6] ring-1 ring-[#1A73E8]/35"
                  : "border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
              }`}
            >
              {isTh ? "ทุกช่วงรหัส" : "All Chapters"}
            </button>
            {chapterStats.map((ch) => {
              const active = selectedChapter === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedChapter(ch.id)}
                  className={`tabular-nums shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[#E8F0FE] text-[#174EA6] ring-1 ring-[#1A73E8]/35"
                      : "border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                  }`}
                >
                  <span>{ch.label}</span>
                  <span className="ml-1.5 text-[10px] opacity-75">
                    {ch.unlocked}/{ch.total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sticker Grid */}
        {visibleSlots.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Users className="h-6 w-6 text-[#64748B]" aria-hidden="true" />
            <p className="thai-safe text-sm font-semibold text-[#0F172A]">
              {isTh ? "ไม่พบรหัสที่ตรงกับคำค้นหา" : "No matching cohort slots"}
            </p>
            <p className="thai-safe text-xs text-[#64748B]">
              {isTh
                ? "ลองพิมพ์เลข 4 หลักท้าย เช่น 2042 หรือเปลี่ยนตัวกรอง"
                : "Try searching the 4-digit code (e.g. 2042) or switching filters."}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {visibleSlots.map((slot, idx) => {
                const isDeferred = idx >= 12;

                if (!slot.isUnlocked) {
                  return (
                    <button
                      key={slot.gsaId}
                      type="button"
                      onClick={() => {
                        setInviteTone("group");
                        setSelectedSlot(slot);
                      }}
                      className={`gsa-dex-mystery-card group relative flex min-h-[148px] cursor-pointer flex-col items-center justify-between gap-2 rounded-2xl border border-dashed p-3.5 text-center transition-all ${
                        isDeferred ? "gsa-dex-card-deferred" : ""
                      } ${
                        slot.isDailyWanted
                          ? "ring-2 ring-[#FBBC04]/70"
                          : ""
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="tabular-nums text-[10px] font-bold text-[#64748B]">
                          #{slot.slotNumber}
                        </span>
                        {slot.isDailyWanted ? (
                          <span className="tabular-nums rounded-full bg-[#FBBC04] px-1.5 py-0.5 text-[9px] font-extrabold text-[#451A03]">
                            +{SCOUT_DAILY_BOUNTY_TOTAL}
                          </span>
                        ) : (
                          <span className="tabular-nums rounded-full bg-[#E2E8F0]/80 px-1.5 py-0.5 text-[9px] font-bold text-[#475569] group-hover:bg-[#1A73E8] group-hover:text-white">
                            +{SCOUT_UNLOCK_POINTS}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-1.5">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-[#94A3B8]/70 bg-white/70 text-[#64748B] transition-transform group-hover:scale-105 group-hover:border-[#1A73E8] group-hover:text-[#1A73E8]">
                          <HelpCircle className="h-5 w-5 stroke-[1.9]" aria-hidden="true" />
                        </span>
                        <p className="tabular-nums text-xs font-extrabold tracking-wide text-[#0F172A]">
                          {slot.gsaId}
                        </p>
                      </div>

                      <span className="thai-safe text-[10px] font-medium text-[#64748B] group-hover:text-[#1A73E8]">
                        {isTh ? "ยังไม่ทราบตัวตน · แตะตามหา" : "Unknown · Tap to hunt"}
                      </span>
                    </button>
                  );
                }

                const isSelf = slot.uid === profile.uid;
                const foundByMe =
                  Boolean(myGsaId) && slot.discoveredByGsaId === myGsaId;
                const frameId = isSelf
                  ? equippedFrame
                  : sanitizeAvatarFrameId(slot.avatarFrame);
                const shortUni =
                  formatUniversityCompact(slot.university ?? "", locale) ||
                  slot.university ||
                  "";

                return (
                  <button
                    key={slot.gsaId}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`taste-card-interactive relative flex min-h-[148px] cursor-pointer flex-col items-center justify-between gap-2 rounded-2xl border p-3.5 text-center transition-all ${
                      isDeferred ? "gsa-dex-card-deferred" : ""
                    } ${
                      isSelf
                        ? "border-[#1A73E8] bg-[#EFF6FF] ring-2 ring-[#1A73E8]/25"
                        : foundByMe
                          ? "border-[#FBBC04] bg-[#FFFBEB]"
                          : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="tabular-nums text-[10px] font-bold text-[#64748B]">
                        #{slot.slotNumber}
                      </span>
                      {isSelf ? (
                        <span className="rounded-full bg-[#1A73E8] px-1.5 py-0.5 text-[9px] font-bold text-white">
                          {isTh ? "คุณ" : "YOU"}
                        </span>
                      ) : slot.discoveredByNickname ? (
                        <span className="thai-safe max-w-[11ch] truncate rounded-full bg-[#FEF7E0] px-1.5 py-0.5 text-[9px] font-bold text-[#9A4A00]">
                          {isTh
                            ? `เจอโดย ${slot.discoveredByNickname}`
                            : `by ${slot.discoveredByNickname}`}
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#E6F4EA] px-1.5 py-0.5 text-[9px] font-bold text-[#137333]">
                          ✓
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col items-center gap-1.5">
                      <UserAvatar
                        src={slot.avatarUrl ?? null}
                        name={slot.nickname || slot.gsaId}
                        size="md"
                        frame={frameId}
                        seatNumber={slot.foundingSeatNumber}
                      />
                      <div className="min-w-0 max-w-full">
                        <p className="thai-safe truncate text-xs font-bold text-[#0F172A]">
                          {slot.nickname}
                        </p>
                        {shortUni ? (
                          <p className="thai-safe truncate text-[10px] text-[#64748B]">
                            {shortUni}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <span className="tabular-nums text-[10px] font-semibold text-[#64748B]">
                      {slot.gsaId}
                    </span>
                  </button>
                );
              })}
            </div>

            {filteredSlots.length > visibleLimit ? (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE)}
                  className="taste-btn thai-safe inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <span>
                    {isTh
                      ? `แสดงเพิ่มอีก (${filteredSlots.length - visibleLimit} รหัสที่เหลือ)`
                      : `Load more (${filteredSlots.length - visibleLimit} remaining)`}
                  </span>
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* Native <dialog> Inspector / Hunt & Invite Modal (modern-web-guidance: dialog) */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        {...({ closedby: "any" } as Record<string, string>)}
        className="gsa-native-dialog m-auto w-[min(92vw,460px)] rounded-3xl border border-[#E2E8F0] bg-white p-0 text-[#0F172A] shadow-2xl"
      >
        {selectedSlot ? (
          <div className="flex flex-col gap-4 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-bold text-[#475569]">
                  {selectedSlot.gsaId}
                </span>
                <h1
                  id={dialogTitleId}
                  className="thai-safe mt-1.5 text-lg font-extrabold text-[#0F172A]"
                >
                  {selectedSlot.isUnlocked
                    ? selectedSlot.nickname
                    : isTh
                      ? `ตามหาเงาปริศนา ${selectedSlot.gsaId}`
                      : `Hunt Mystery Slot ${selectedSlot.gsaId}`}
                </h1>
              </div>

              <button
                type="button"
                aria-label={isTh ? "ปิดหน้าต่าง" : "Close dialog"}
                onClick={() => dialogRef.current?.close()}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {selectedSlot.isUnlocked ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <UserAvatar
                    src={selectedSlot.avatarUrl ?? null}
                    name={selectedSlot.nickname || selectedSlot.gsaId}
                    size="lg"
                    frame={
                      selectedSlot.uid === profile.uid
                        ? equippedFrame
                        : sanitizeAvatarFrameId(selectedSlot.avatarFrame)
                    }
                    seatNumber={selectedSlot.foundingSeatNumber}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="thai-safe truncate text-base font-bold text-[#0F172A]">
                        {selectedSlot.nickname}
                      </p>
                      <FrameFlairBadge
                        frame={
                          selectedSlot.uid === profile.uid
                            ? equippedFrame
                            : sanitizeAvatarFrameId(selectedSlot.avatarFrame)
                        }
                        seatNumber={selectedSlot.foundingSeatNumber}
                        locale={locale}
                      />
                    </div>
                    <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
                      {selectedSlot.university || "GSA Thailand Batch 2"}
                    </p>
                    {selectedSlot.discoveredByNickname ? (
                      <p className="thai-safe mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-bold text-[#9A4A00]">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {isTh
                            ? `ปลดล็อกโดย ${selectedSlot.discoveredByNickname} (${selectedSlot.discoveredByGsaId})`
                            : `Discovered by ${selectedSlot.discoveredByNickname}`}
                        </span>
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/u/${encodeURIComponent(selectedSlot.gsaId)}`}
                    className="taste-btn thai-safe inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1A73E8] px-4 text-xs font-bold text-white hover:bg-[#1557B0]"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    <span>{isTh ? "เปิดโปรไฟล์สาธารณะ" : "View Public Profile"}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => dialogRef.current?.close()}
                    className="taste-btn thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A]"
                  >
                    {isTh ? "ปิด" : "Close"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="gsa-dex-bounty-card flex items-center gap-3.5 rounded-2xl border p-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#FBBC04]/60 bg-white/10 text-[#FBBC04]">
                    <HelpCircle className="h-6 w-6 stroke-[2]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FBBC04] px-2 py-0.5 text-[10px] font-extrabold text-[#451A03]">
                      {selectedSlot.isDailyWanted
                        ? isTh
                          ? `เป้ารายวัน · +${SCOUT_DAILY_BOUNTY_TOTAL} PTS`
                          : `DAILY BOUNTY · +${SCOUT_DAILY_BOUNTY_TOTAL} PTS`
                        : isTh
                          ? `รางวัลปลดล็อก · +${SCOUT_UNLOCK_POINTS} PTS`
                          : `UNLOCK REWARD · +${SCOUT_UNLOCK_POINTS} PTS`}
                    </span>
                    <p className="thai-safe mt-1 text-xs leading-relaxed text-slate-200">
                      {isTh
                        ? "ส่งข้อความหรือลิงก์นี้ไปลง LINE OpenChat / กลุ่มรุ่น หรือทักเพื่อนได้เลย พอเพื่อนลงทะเบียน ช่องนี้จะสว่างทันที!"
                        : "Share this invite to LINE OpenChat or DM. The slot unlocks nationwide the moment they join!"}
                    </p>
                  </div>
                </div>

                {/* Tone Switcher */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="thai-safe text-xs font-semibold text-[#475569]">
                      {isTh ? "เลือกสไตล์ข้อความชวน" : "Message template"}
                    </span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: "group", label: isTh ? "ลงกลุ่มรุ่น" : "Group" },
                          { id: "dm", label: isTh ? "ทัก DM" : "DM" },
                          { id: "short", label: isTh ? "สั้นกระชับ" : "Short" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setInviteTone(opt.id)}
                          className={`thai-safe cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            inviteTone === opt.id
                              ? "bg-[#1A73E8] text-white"
                              : "bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="thai-safe rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed text-[#0F172A] break-words whitespace-pre-wrap">
                    {buildHuntMessage(
                      selectedSlot.gsaId,
                      selectedSlot.isDailyWanted,
                      inviteTone,
                    )}
                  </div>
                </div>

                {/* 1-Tap Copy & Share Buttons */}
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    autoFocus
                    onClick={() =>
                      void copyText(
                        buildHuntMessage(
                          selectedSlot.gsaId,
                          selectedSlot.isDailyWanted,
                          inviteTone,
                        ),
                        `msg:${selectedSlot.gsaId}`,
                        isTh
                          ? `คัดลอกข้อความตามหา ${selectedSlot.gsaId} แล้ว! ส่งลงกลุ่มรุ่นได้เลย`
                          : `Copied hunt message for ${selectedSlot.gsaId}!`,
                      )
                    }
                    className="taste-btn thai-safe inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FBBC04] px-4 text-xs font-extrabold text-[#451A03] hover:bg-[#F59E0B]"
                  >
                    {copiedKey === `msg:${selectedSlot.gsaId}` ? (
                      <Check className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                    )}
                    <span>
                      {copiedKey === `msg:${selectedSlot.gsaId}`
                        ? isTh
                          ? "คัดลอกเรียบร้อย!"
                          : "Copied!"
                        : isTh
                          ? "คัดลอกข้อความ + ลิงก์ตามหา"
                          : "Copy Message + Hunt Link"}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          buildHuntUrl(selectedSlot.gsaId),
                          `link:${selectedSlot.gsaId}`,
                          isTh
                            ? `คัดลอกลิงก์ตามหา ${selectedSlot.gsaId} แล้ว`
                            : `Copied link for ${selectedSlot.gsaId}`,
                        )
                      }
                      className="taste-btn thai-safe inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      {copiedKey === `link:${selectedSlot.gsaId}` ? (
                        <Check className="h-3.5 w-3.5 text-[#188038]" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{isTh ? "คัดลอกเฉพาะลิงก์" : "Copy Link Only"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void handleNativeShare(
                          selectedSlot.gsaId,
                          selectedSlot.isDailyWanted,
                        )
                      }
                      className="taste-btn thai-safe inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#1A73E8]/30 bg-[#E8F0FE] px-3 text-xs font-semibold text-[#174EA6] hover:bg-[#D2E3FC]"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isTh ? "ส่งต่อทันที" : "Share Now"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
