"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Copy,
  Radar,
  Search,
  Share2,
  User,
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
  parseGsaSlotNumber,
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

export interface CampusSosSummary {
  university: string;
  rank: number;
  points: number;
  contributors: number;
  gapToAbove: number;
  aboveUniversity: string | null;
  gapToFirst: number;
  activeCampusesCount: number;
}

export interface MysteryDexClientProps {
  slots: MysteryDexSlot[];
  dailyWantedIds: string[];
  topScouts: MysteryScoutLeader[];
  myRecruitCount: number;
  myScoutPoints: number;
  bangkokDate: string;
  campusSos: CampusSosSummary | null;
}

type StatusFilter = "all" | "locked" | "unlocked" | "neighbors";
type InviteTone = "group" | "dm" | "campus";

const PAGE_BATCH_SIZE = 100;

const COHORT_STRETCH_GOALS = [
  {
    target: 100,
    rewardTh: "กรอบ Batch 2 Century + 20 Honey ทุกคน",
    rewardEn: "Batch 2 Century frame + 20 Honey for all",
  },
  {
    target: 200,
    rewardTh: "คูณ 2 แต้มทุกคลิปตลอดสุดสัปดาห์",
    rewardEn: "2x points weekend event",
  },
  {
    target: 300,
    rewardTh: "VIP Buzz Pin ฟรีคนละ 1 สิทธิ์",
    rewardEn: "1 free VIP Buzz Pin for every member",
  },
] as const;

/**
 * Quiet geometric archival seal mark used on sealed ambassador dossiers.
 */
function SealedApertureMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      fill="none"
      className={className}
    >
      <circle
        cx="20"
        cy="20"
        r="17"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeDasharray="3 3"
        opacity="0.45"
      />
      <circle
        cx="20"
        cy="20"
        r="11"
        stroke="currentColor"
        strokeWidth="1.25"
        opacity="0.3"
      />
      <circle cx="20" cy="17" r="3" stroke="currentColor" strokeWidth="1.4" opacity="0.7" />
      <path
        d="M14.5 26.5C15.6 23.8 17.6 22.5 20 22.5C22.4 22.5 24.4 23.8 25.5 26.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}

/**
 * Signature status dot paired with every GSATHB serial stamp across the registry.
 */
function SerialStatusDot({
  state,
}: {
  state: "sealed" | "wanted" | "unlocked";
}) {
  if (state === "unlocked") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#16A34A] dark:bg-[#4CC38A]"
      />
    );
  }
  if (state === "wanted") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#FBBC04]"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-block h-1.5 w-1.5 shrink-0 rounded-full border border-current opacity-50"
    />
  );
}

export function MysteryDexClient({
  slots,
  dailyWantedIds,
  topScouts,
  myRecruitCount,
  myScoutPoints,
  bangkokDate,
  campusSos,
}: MysteryDexClientProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, equippedFrame, openStoryModal, showToast } = useAppShell();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [selectedChapter, setSelectedChapter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_BATCH_SIZE);

  // Native <dialog> inspector & hunt modal (modern-web-guidance: dialog)
  const [selectedSlot, setSelectedSlot] = useState<MysteryDexSlot | null>(null);
  const [inviteTone, setInviteTone] = useState<InviteTone>("group");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const dialogTitleId = useId();

  const myGsaId = profile.gsa_id?.trim().toUpperCase() || "";
  const mySlotNum = useMemo(() => parseGsaSlotNumber(myGsaId), [myGsaId]);

  const totalCount = slots.length;
  const unlockedCount = useMemo(
    () => slots.filter((s) => s.isUnlocked).length,
    [slots],
  );
  const lockedCount = Math.max(0, totalCount - unlockedCount);
  const nextMilestone = getNextCohortMilestone(unlockedCount, totalCount);
  const milestonePct = Math.min(
    100,
    Math.max(3, Math.round((unlockedCount / Math.max(1, nextMilestone)) * 100)),
  );
  const totalPct =
    totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  const neighborLockedCount = useMemo(() => {
    if (!mySlotNum) return 0;
    return slots.filter(
      (s) =>
        !s.isUnlocked &&
        s.slotNumber !== mySlotNum &&
        Math.abs(s.slotNumber - mySlotNum) <= 8,
    ).length;
  }, [slots, mySlotNum]);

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
      if (statusFilter === "neighbors") {
        if (!mySlotNum || Math.abs(s.slotNumber - mySlotNum) > 8) return false;
      }
      if (
        statusFilter !== "neighbors" &&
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
  }, [slots, statusFilter, selectedChapter, searchQuery, mySlotNum]);

  useEffect(() => {
    setVisibleLimit(PAGE_BATCH_SIZE);
  }, [statusFilter, selectedChapter, searchQuery]);

  const visibleSlots = useMemo(
    () => filteredSlots.slice(0, visibleLimit),
    [filteredSlots, visibleLimit],
  );

  // Native <dialog> open/close + Safari pointer-position light dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selectedSlot) {
      if (!dialog.open) dialog.showModal();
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

  const compactMyUni =
    formatUniversityCompact(campusSos?.university ?? profile.university ?? "", locale) ||
    campusSos?.university ||
    profile.university ||
    "";

  const buildCampusSosMessage = useCallback(() => {
    const link = buildHuntUrl();
    if (!isTh) {
      if (campusSos && campusSos.rank > 1) {
        return `${compactMyUni} is currently #${campusSos.rank} on GSA Buzz Thailand with ${campusSos.contributors} active member(s), trailing #1 by ${campusSos.gapToFirst} pts. Join via my link to claim your Batch 2 slot (+30 pts each) before all ${totalCount} cohort seats are taken:\n${link}`;
      }
      return `${compactMyUni || "Our campus"} is defending #1 on GSA Buzz Thailand. Join via my link to claim your Batch 2 slot (+30 pts each) while ${lockedCount} seats remain:\n${link}`;
    }

    if (campusSos && campusSos.rank > 1) {
      return `ชาว ${compactMyUni} ในรุ่น GSA Batch 2 อยู่ไหนกันบ้าง ตอนนี้ม.เราอยู่อันดับ #${campusSos.rank} (${campusSos.contributors} คน) ตามอันดับ #1 แค่ ${campusSos.gapToFirst.toLocaleString()} แต้ม กดลิงก์นี้เข้ามายืนยันช่องในสมุดรุ่นกัน รับทันทีคนละ +30 แต้ม ก่อนเพื่อนม.อื่นชวนครบ ${totalCount} ที่นั่ง\n${link}`;
    }
    return `ชาว ${compactMyUni || "GSA Batch 2"} ตอนนี้ม.เราขึ้นนำอันดับ #1 แล้ว มาช่วยกันรักษาบัลลังก์และปลดล็อกช่องในสมุดรุ่น (เหลืออีก ${lockedCount} ที่นั่งที่ยังไม่มีคนจอง) เข้าผ่านลิงก์นี้รับ +30 แต้มทันที\n${link}`;
  }, [buildHuntUrl, campusSos, compactMyUni, isTh, lockedCount, totalCount]);

  const buildHuntMessage = useCallback(
    (targetGsaId: string, isBounty: boolean, tone: InviteTone) => {
      const link = buildHuntUrl(targetGsaId);
      const pts = isBounty ? SCOUT_DAILY_BOUNTY_TOTAL : SCOUT_UNLOCK_POINTS;
      if (tone === "campus") {
        return buildCampusSosMessage();
      }
      if (!isTh) {
        if (tone === "dm") {
          return `Are you ${targetGsaId} from GSA Thailand Batch 2? Your slot in the cohort registry is still sealed. Join through this link to claim your seat and +30 pts:\n${link}`;
        }
        return `Looking for ${targetGsaId} in GSA Thailand Batch 2 (${isBounty ? `+${pts} pts daily bounty` : `${lockedCount} seats left`}). Claim your slot and +30 welcome pts here:\n${link}`;
      }

      if (tone === "dm") {
        return `เธอใช่รหัส ${targetGsaId} ในรุ่น GSA Batch 2 ไหม ช่องของเธอในสมุดรุ่นยังปิดอยู่ กดลิงก์นี้เข้ามาเปิดช่องพร้อมรับ +30 แต้มเข้ามหาลัยกัน\n${link}`;
      }
      return `ตามหาเพื่อนรหัส ${targetGsaId} ในสมุดรุ่น GSA Batch 2 (เหลืออีก ${lockedCount} ช่องที่ยังไม่มีคนจอง${
        isBounty ? ` · รหัสนี้เป็นเป้ารายวัน +${pts} แต้ม` : ""
      }) ใครเป็นเจ้าของรหัสกดลิงก์นี้เข้ามารับ +30 แต้มและเปิดช่องในสมุดรุ่นได้เลย\n${link}`;
    },
    [buildCampusSosMessage, buildHuntUrl, isTh, lockedCount],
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
          isTh
            ? "คัดลอกไม่สำเร็จ กรุณาคัดลอกข้อความด้วยตนเอง"
            : "Copy failed — please copy manually",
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
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function"
      ) {
        try {
          await navigator.share({
            title: isTh
              ? `ตามหารหัส ${targetGsaId} · สมุดรุ่น GSA Batch 2`
              : `Find ${targetGsaId} · GSA Batch 2 Registry`,
            text,
            url: link,
          });
          return;
        } catch {
          return;
        }
      }
      await copyText(
        text,
        `msg:${targetGsaId}`,
        isTh
          ? `คัดลอกข้อความตามหา ${targetGsaId} เรียบร้อย`
          : `Copied invite for ${targetGsaId}`,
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
      eyebrow: `GSA BATCH 2 · COHORT REGISTRY`,
      headline: isTh
        ? `เปิดสมุดรุ่นแล้ว ${unlockedCount} / ${totalCount} ที่นั่ง`
        : `${unlockedCount} / ${totalCount} seats claimed`,
      subline: isTh
        ? wantedPreview
          ? `กำลังตามหาวันนี้: ${wantedPreview} · เหลืออีก ${lockedCount} ที่นั่ง`
          : `เหลืออีก ${lockedCount} รหัสที่ยังไม่มีคนตามเจอ`
        : `${lockedCount} Batch 2 seats remaining`,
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

  const quickCopyCohortInvite = () => {
    const msg = buildCampusSosMessage();
    void copyText(
      msg,
      "cohort-invite",
      isTh
        ? "คัดลอกข้อความชวนเพื่อนเข้าสมุดรุ่นแล้ว"
        : "Copied cohort invite message",
    );
  };

  return (
    <div className="flex flex-col gap-8 pb-12">
      {/* Header + Scarcity Registry Split (Asymmetric 8 / 4 layout, quiet neutral chrome) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Main Registry Ledger (8 cols) */}
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] lg:col-span-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <SerialStatusDot state="wanted" />
                <span className="font-mono tabular-nums">
                  {isTh
                    ? `เหลืออีก ${lockedCount.toLocaleString()} จาก ${totalCount.toLocaleString()} ที่นั่ง`
                    : `${lockedCount.toLocaleString()} of ${totalCount.toLocaleString()} seats unclaimed`}
                </span>
              </div>
              <h1 className="thai-safe mt-2 text-2xl font-medium leading-[1.2] text-[#0F172A] sm:text-[28px]">
                {isTh ? "สมุดรุ่น GSA Thailand Batch 2" : "GSA Thailand Batch 2 Registry"}
              </h1>
              <p className="thai-safe mt-2 text-sm leading-relaxed text-[#475569]">
                {isTh
                  ? `รหัสที่ยังไม่ลงทะเบียนจะปิดตัวตนไว้จนกว่าเพื่อนจะตามเจอ ชวนเพื่อนมารับช่องก่อนสิทธิ์ในรุ่นจะเต็ม รับ +${SCOUT_UNLOCK_POINTS} แต้มถาวรต่อคนเข้าคะแนนลีคและมหาลัย`
                  : `Unjoined ambassadors remain sealed behind their GSATHB serial. Recruit peers before the limited ${totalCount}-seat roster fills to earn +${SCOUT_UNLOCK_POINTS} permanent league points per unlock.`}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={quickCopyCohortInvite}
                className="thai-safe inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#1A73E8] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#1557B0] active:scale-[0.98]"
              >
                {copiedKey === "cohort-invite" ? (
                  <Check className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                )}
                <span>{isTh ? "คัดลอกลิงก์ชวนเพื่อน" : "Copy invite link"}</span>
              </button>
              <button
                type="button"
                onClick={handleShareDexStory}
                className="thai-safe inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-sm font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9] active:scale-[0.98]"
              >
                <Share2 className="h-4 w-4 stroke-[1.5] text-[#475569]" aria-hidden="true" />
                <span>{isTh ? "แชร์ลงสตอรี่" : "Share story"}</span>
              </button>
            </div>
          </div>

          {/* Cohort Progress & Batch Stretch Milestones */}
          <div className="flex flex-col gap-3 border-t border-[#E2E8F0] pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="font-mono tabular-nums text-[28px] font-medium leading-none text-[#0F172A]">
                  {unlockedCount.toLocaleString()}
                </span>
                <span className="font-mono tabular-nums text-xs text-[#64748B]">
                  / {totalCount.toLocaleString()} ({totalPct}%)
                </span>
              </div>
              <span className="thai-safe font-mono tabular-nums text-xs text-[#475569]">
                {isTh
                  ? `ขาดอีก ${Math.max(0, nextMilestone - unlockedCount)} คนถึงเป้า ${nextMilestone} คน`
                  : `${Math.max(0, nextMilestone - unlockedCount)} left to ${nextMilestone} milestone`}
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
              <div
                className="h-full rounded-full bg-[#1A73E8] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${milestonePct}%` }}
              />
            </div>

            {/* Community Stretch Goals (Batch-Wide Rewards at 100 / 200 / 300) */}
            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
              {COHORT_STRETCH_GOALS.map((goal) => {
                const reached = unlockedCount >= goal.target;
                return (
                  <div
                    key={goal.target}
                    className={`flex flex-col gap-1 rounded-xl border px-3 py-2.5 ${
                      reached
                        ? "border-[#16A34A]/35 bg-[#F0FDF4]"
                        : "border-[#E2E8F0] bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono tabular-nums text-xs font-medium text-[#0F172A]">
                        {goal.target} {isTh ? "คน" : "seats"}
                      </span>
                      <SerialStatusDot state={reached ? "unlocked" : "sealed"} />
                    </div>
                    <p className="thai-safe text-xs leading-snug text-[#475569]">
                      {isTh ? goal.rewardTh : goal.rewardEn}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Personal Scout Ledger + Campus SOS Callout (4 cols) */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          {/* Numbers-Only Scout Ledger */}
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex flex-col gap-1">
              <span className="thai-safe text-xs text-[#64748B]">
                {isTh ? "คุณตามเจอแล้ว" : "Seats unlocked"}
              </span>
              <span className="font-mono tabular-nums text-[28px] font-medium leading-none text-[#0F172A]">
                {myRecruitCount}
              </span>
              <span className="thai-safe text-xs text-[#64748B]">
                {myRecruitCount >= 2
                  ? isTh
                    ? "ได้กรอบ Recruiter แล้ว"
                    : "Recruiter frame earned"
                  : isTh
                    ? `อีก ${2 - myRecruitCount} คนได้กรอบ Recruiter`
                    : `${2 - myRecruitCount} more for frame`}
              </span>
            </div>

            <div className="flex flex-col gap-1 border-l border-[#E2E8F0] pl-4">
              <span className="thai-safe text-xs text-[#64748B]">
                {isTh ? "แต้มนักตามหา" : "Scout points"}
              </span>
              <span className="font-mono tabular-nums text-[28px] font-medium leading-none text-[#1A73E8]">
                +{myScoutPoints.toLocaleString()}
              </span>
              <span className="thai-safe text-xs text-[#64748B]">
                {isTh
                  ? `+${SCOUT_UNLOCK_POINTS} / คน · ไม่ติดเพดาน`
                  : `+${SCOUT_UNLOCK_POINTS} per peer · uncapped`}
              </span>
            </div>
          </div>

          {/* Campus SOS Reinforcement Card */}
          <div className="flex flex-1 flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="thai-safe text-xs font-medium text-[#64748B]">
                  {isTh ? "เสริมทัพมหาวิทยาลัย" : "Campus reinforcement"}
                </span>
                {campusSos ? (
                  <span className="font-mono tabular-nums text-xs text-[#475569]">
                    #{campusSos.rank} · {campusSos.contributors}{" "}
                    {isTh ? "คน" : "active"}
                  </span>
                ) : null}
              </div>
              <p className="thai-safe text-sm font-medium text-[#0F172A]">
                {campusSos
                  ? campusSos.rank === 1
                    ? isTh
                      ? `${compactMyUni} ครองอันดับ #1 อยู่ ชวนเพื่อนม.เดียวกันมาทิ้งห่าง`
                      : `${compactMyUni} holds #1 — invite campus peers to extend the lead`
                    : isTh
                      ? `${compactMyUni} ตามอันดับ #1 อยู่ ${campusSos.gapToFirst.toLocaleString()} แต้ม`
                      : `${compactMyUni} trails #1 by ${campusSos.gapToFirst.toLocaleString()} pts`
                  : isTh
                    ? "ชวนเพื่อนมหาลัยเดียวกันเข้ามาร่วมเก็บคะแนน"
                    : "Invite campus peers to compete on the university throne"}
              </p>
              <p className="thai-safe text-xs leading-relaxed text-[#64748B]">
                {isTh
                  ? "เพื่อน 1 คนที่เข้าผ่านลิงก์ช่วยเพิ่มทั้งคะแนนส่วนตัวของคุณและคะแนนรวมมหาลัยทันที"
                  : "Each peer recruited via your link raises both your score and your campus total."}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                void copyText(
                  buildCampusSosMessage(),
                  "campus-sos",
                  isTh
                    ? "คัดลอกข้อความขอเสริมทัพมหาลัยแล้ว"
                    : "Copied campus reinforcement message",
                )
              }
              className="thai-safe inline-flex h-10 w-full cursor-pointer items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9] active:scale-[0.98]"
            >
              <span>
                {copiedKey === "campus-sos"
                  ? isTh
                    ? "คัดลอกข้อความเสริมทัพแล้ว"
                    : "Copied reinforcement message"
                  : isTh
                    ? "คัดลอกข้อความขอเสริมทัพลงกลุ่มม."
                    : "Copy campus call-to-arms"}
              </span>
              {copiedKey === "campus-sos" ? (
                <Check className="h-4 w-4 stroke-[1.5] text-[#16A34A]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 stroke-[1.5] text-[#64748B]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Focal Moment: 3 Daily Wanted Sealed Dossiers (+50 pts) */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="thai-safe text-base font-medium text-[#0F172A]">
              {isTh
                ? `รหัสประกาศตามหาประจำวัน (+${SCOUT_DAILY_BOUNTY_TOTAL} แต้ม)`
                : `Daily wanted dossiers (+${SCOUT_DAILY_BOUNTY_TOTAL} pts)`}
            </h2>
            <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
              {isTh
                ? "3 รหัสสุ่มเหมือนกันทั้งประเทศ เปลี่ยนใหม่ทุกเที่ยงคืน ใครตามเจอคนแรกรับโบนัสเพิ่ม +20 แต้ม"
                : "Three shared national targets refreshed daily. First scout to unlock each code earns +50 pts."}
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs text-[#64748B]">
            {bangkokDate}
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
                  className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#16A34A]/35 bg-white p-5 text-left transition-colors duration-150 hover:bg-[#F8FAFC] active:scale-[0.98]"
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
                      <div className="flex items-center gap-1.5 text-xs text-[#16A34A]">
                        <SerialStatusDot state="unlocked" />
                        <span className="font-mono tabular-nums">{slot.gsaId}</span>
                      </div>
                      <p className="thai-safe mt-1 truncate text-sm font-medium text-[#0F172A]">
                        {slot.nickname}
                      </p>
                      <p className="thai-safe truncate text-xs text-[#64748B]">
                        {slot.discoveredByNickname
                          ? isTh
                            ? `ปลดล็อกโดย ${slot.discoveredByNickname}`
                            : `Unlocked by ${slot.discoveredByNickname}`
                          : isTh
                            ? "ยืนยันตัวตนแล้ววันนี้"
                            : "Claimed today"}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 stroke-[1.5] text-[#64748B]"
                    aria-hidden="true"
                  />
                </button>
              );
            }

            return (
              <div
                key={slot.gsaId}
                className="gsa-dex-dossier flex flex-col justify-between gap-5 rounded-2xl border p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <SerialStatusDot state="wanted" />
                      <span className="font-mono tabular-nums">
                        #{slot.slotNumber}
                      </span>
                      <span className="font-mono tabular-nums text-[#FBBC04]">
                        +{SCOUT_DAILY_BOUNTY_TOTAL} pts
                      </span>
                    </div>
                    <p className="font-mono tabular-nums mt-2 text-xl font-medium tracking-normal text-white">
                      {slot.gsaId}
                    </p>
                    <p className="thai-safe mt-1 text-xs text-slate-400">
                      {isTh ? "ปิดผนึก · ยังไม่ทราบตัวตน" : "Sealed · Identity hidden"}
                    </p>
                  </div>

                  <SealedApertureMark className="h-11 w-11 shrink-0 text-slate-300" />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setInviteTone("group");
                    setSelectedSlot(slot);
                  }}
                  className="thai-safe inline-flex h-10 w-full cursor-pointer items-center justify-between rounded-lg bg-[#F8FAFC] px-4 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-white active:scale-[0.98]"
                >
                  <span>
                    {isTh ? `ส่งลิงก์ตามหา ${slot.gsaId}` : `Send hunt link`}
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 stroke-[1.5] text-[#475569]"
                    aria-hidden="true"
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top Scouts Compact Ranked Strip */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="thai-safe text-sm font-medium text-[#0F172A]">
            {isTh ? "อันดับนักตามหาประจำรุ่น" : "Top cohort scouts"}
          </h2>
          <span className="thai-safe text-xs text-[#64748B]">
            {isTh
              ? "นับจากเพื่อนที่ลงทะเบียนผ่านลิงก์จริงเท่านั้น"
              : "Counted from verified onboarding via referral link"}
          </span>
        </div>

        {topScouts.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
            <p className="thai-safe text-xs text-[#475569]">
              {isTh
                ? "ยังไม่มีใครปลดล็อกเงาปริศนา ชวนเพื่อนคนแรกเพื่อขึ้นอันดับ #1 นักตามหาประจำรุ่น"
                : "No scout unlocks recorded yet. Invite the first peer to take #1."}
            </p>
            <button
              type="button"
              onClick={quickCopyCohortInvite}
              className="thai-safe inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9]"
            >
              <Copy className="h-4 w-4 stroke-[1.5] text-[#64748B]" aria-hidden="true" />
              <span>{isTh ? "คัดลอกลิงก์ชวน" : "Copy link"}</span>
            </button>
          </div>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {topScouts.map((s) => {
              const isMe = s.uid === profile.uid;
              return (
                <div
                  key={s.uid}
                  className={`flex shrink-0 items-center gap-3 rounded-xl border px-3 py-2 ${
                    isMe
                      ? "border-[#1A73E8]/40 bg-[#EFF6FF]"
                      : "border-[#E2E8F0] bg-[#F8FAFC]"
                  }`}
                >
                  <span className="font-mono tabular-nums w-5 text-xs font-medium text-[#64748B]">
                    #{s.rank}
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
                    <p className="thai-safe max-w-[12ch] truncate text-xs font-medium text-[#0F172A]">
                      {s.nickname}
                    </p>
                    <p className="font-mono tabular-nums text-xs text-[#64748B]">
                      {s.recruitCount} {isTh ? "คน" : "found"} · +{s.pointsEarned}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Full Cohort Sticker Registry Grid */}
      <section className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        {/* Controls Row: Search + Segmented Filter */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[1.5] text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isTh ? "ค้นหารหัสหรือชื่อ" : "Search code or name"}
                className="thai-safe h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] transition-colors duration-150 focus:border-[#1A73E8] focus:bg-white focus:outline-none"
              />
            </div>

            <div
              className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1"
              role="group"
              aria-label="Filter registry"
            >
              {(
                [
                  {
                    key: "all" as const,
                    label: isTh ? `ทั้งหมด ${totalCount}` : `All ${totalCount}`,
                  },
                  {
                    key: "locked" as const,
                    label: isTh ? `ยังไม่พบ ${lockedCount}` : `Sealed ${lockedCount}`,
                  },
                  {
                    key: "unlocked" as const,
                    label: isTh ? `ปลดล็อก ${unlockedCount}` : `Open ${unlockedCount}`,
                  },
                  ...(mySlotNum
                    ? [
                        {
                          key: "neighbors" as const,
                          label: isTh
                            ? `เลขใกล้คุณ (${neighborLockedCount})`
                            : `Nearby (${neighborLockedCount})`,
                        },
                      ]
                    : []),
                ]
              ).map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`thai-safe tabular-nums h-8 cursor-pointer rounded-md px-3 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                        : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chapter Range Tabs (Hidden when viewing Neighbor Radar) */}
          {statusFilter !== "neighbors" ? (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedChapter("all")}
                className={`thai-safe h-8 shrink-0 cursor-pointer rounded-lg border px-3 text-xs font-medium transition-colors duration-150 ${
                  selectedChapter === "all"
                    ? "border-[#1A73E8]/40 bg-[#E8F0FE] text-[#174EA6]"
                    : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                }`}
              >
                {isTh ? "ทุกช่วงรหัส" : "All chapters"}
              </button>
              {chapterStats.map((ch) => {
                const active = selectedChapter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChapter(ch.id)}
                    className={`font-mono tabular-nums h-8 shrink-0 cursor-pointer rounded-lg border px-3 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "border-[#1A73E8]/40 bg-[#E8F0FE] text-[#174EA6]"
                        : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <span>{ch.label}</span>
                    <span className="ml-1.5 opacity-70">
                      {ch.unlocked}/{ch.total}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#475569]">
              <span className="thai-safe flex items-center gap-2">
                <Radar className="h-4 w-4 shrink-0 stroke-[1.5] text-[#64748B]" aria-hidden="true" />
                <span>
                  {isTh
                    ? `แสดงเพื่อนเลขรหัสใกล้กับ ${myGsaId} (±8 ลำดับ) ที่มักลงทะเบียนช่วงเดียวกัน`
                    : `Showing serial neighbors within ±8 of ${myGsaId}`}
                </span>
              </span>
            </div>
          )}
        </div>

        {/* Sticker Grid */}
        {visibleSlots.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <User className="h-5 w-5 stroke-[1.5] text-[#64748B]" aria-hidden="true" />
            <p className="thai-safe text-sm font-medium text-[#0F172A]">
              {isTh ? "ไม่พบรหัสที่ตรงกับคำค้นหา" : "No matching cohort slots"}
            </p>
            <p className="thai-safe text-xs text-[#64748B]">
              {isTh
                ? "ลองค้นหาด้วยเลข 4 หลัก เช่น 2042 หรือเปลี่ยนตัวกรอง"
                : "Try searching by 4 digits (e.g. 2042) or clear filters"}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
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
                      className={`gsa-dex-slot-sealed group flex min-h-[144px] cursor-pointer flex-col justify-between rounded-xl border border-dashed p-4 text-left active:scale-[0.98] ${
                        isDeferred ? "gsa-dex-card-deferred" : ""
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-mono tabular-nums text-xs text-[#64748B]">
                          <SerialStatusDot
                            state={slot.isDailyWanted ? "wanted" : "sealed"}
                          />
                          <span>#{slot.slotNumber}</span>
                        </span>
                        <span
                          className={`font-mono tabular-nums text-xs font-medium ${
                            slot.isDailyWanted
                              ? "text-[#B45309]"
                              : "text-[#64748B] group-hover:text-[#1A73E8]"
                          }`}
                        >
                          +
                          {slot.isDailyWanted
                            ? SCOUT_DAILY_BOUNTY_TOTAL
                            : SCOUT_UNLOCK_POINTS}
                        </span>
                      </div>

                      <div className="flex flex-col items-center gap-2 py-2 text-center">
                        <SealedApertureMark className="h-9 w-9 text-[#64748B] transition-colors duration-150 group-hover:text-[#0F172A]" />
                        <span className="font-mono tabular-nums text-xs font-medium text-[#0F172A]">
                          {slot.gsaId}
                        </span>
                      </div>

                      <span className="thai-safe block w-full text-center text-xs text-[#64748B] group-hover:text-[#1A73E8]">
                        {isTh ? "ยังไม่ทราบตัวตน" : "Sealed seat"}
                      </span>
                    </button>
                  );
                }

                const isSelf = slot.uid === profile.uid;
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
                    className={`flex min-h-[144px] cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition-colors duration-150 active:scale-[0.98] ${
                      isDeferred ? "gsa-dex-card-deferred" : ""
                    } ${
                      isSelf
                        ? "border-[#1A73E8]/50 bg-[#EFF6FF]"
                        : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-mono tabular-nums text-xs text-[#64748B]">
                        <SerialStatusDot state="unlocked" />
                        <span>#{slot.slotNumber}</span>
                      </span>
                      {isSelf ? (
                        <span className="thai-safe text-xs font-medium text-[#1A73E8]">
                          {isTh ? "คุณ" : "You"}
                        </span>
                      ) : slot.discoveredByNickname ? (
                        <span className="thai-safe max-w-[10ch] truncate text-xs text-[#64748B]">
                          {slot.discoveredByNickname}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-col items-center gap-2 py-1 text-center">
                      <UserAvatar
                        src={slot.avatarUrl ?? null}
                        name={slot.nickname || slot.gsaId}
                        size="md"
                        frame={frameId}
                        seatNumber={slot.foundingSeatNumber}
                      />
                      <div className="min-w-0 max-w-full">
                        <p className="thai-safe truncate text-xs font-medium text-[#0F172A]">
                          {slot.nickname}
                        </p>
                        {shortUni ? (
                          <p className="thai-safe truncate text-xs text-[#64748B]">
                            {shortUni}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <span className="font-mono tabular-nums block w-full text-center text-xs text-[#64748B]">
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
                  onClick={() =>
                    setVisibleLimit((prev) => prev + PAGE_BATCH_SIZE)
                  }
                  className="thai-safe inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9]"
                >
                  <span>
                    {isTh
                      ? `แสดงเพิ่มอีก (${filteredSlots.length - visibleLimit} รหัส)`
                      : `Load more (${filteredSlots.length - visibleLimit} remaining)`}
                  </span>
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* Native <dialog> Inspector & Hunt Sheet (modern-web-guidance: dialog) */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        {...({ closedby: "any" } as Record<string, string>)}
        className="gsa-native-dialog m-auto w-[min(92vw,448px)] rounded-2xl border border-[#E2E8F0] bg-white p-0 text-[#0F172A] shadow-[0_8px_24px_rgba(0,0,0,0.08)]"
      >
        {selectedSlot ? (
          <div className="flex flex-col gap-5 p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-mono tabular-nums text-xs text-[#64748B]">
                  <SerialStatusDot
                    state={
                      selectedSlot.isUnlocked
                        ? "unlocked"
                        : selectedSlot.isDailyWanted
                          ? "wanted"
                          : "sealed"
                    }
                  />
                  <span>{selectedSlot.gsaId}</span>
                  {!selectedSlot.isUnlocked ? (
                    <span className="text-[#1A73E8]">
                      +
                      {selectedSlot.isDailyWanted
                        ? SCOUT_DAILY_BOUNTY_TOTAL
                        : SCOUT_UNLOCK_POINTS}{" "}
                      pts
                    </span>
                  ) : null}
                </div>
                <h1
                  id={dialogTitleId}
                  className="thai-safe mt-1.5 text-lg font-medium text-[#0F172A]"
                >
                  {selectedSlot.isUnlocked
                    ? selectedSlot.nickname
                    : isTh
                      ? `ตามหาเจ้าของรหัส ${selectedSlot.gsaId}`
                      : `Locate ${selectedSlot.gsaId}`}
                </h1>
              </div>

              <button
                type="button"
                aria-label={isTh ? "ปิดหน้าต่าง" : "Close dialog"}
                onClick={() => dialogRef.current?.close()}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition-colors duration-150 hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              </button>
            </div>

            {selectedSlot.isUnlocked ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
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
                      <p className="thai-safe truncate text-sm font-medium text-[#0F172A]">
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
                      <p className="thai-safe mt-1 text-xs text-[#475569]">
                        {isTh
                          ? `ปลดล็อกโดย ${selectedSlot.discoveredByNickname} (${selectedSlot.discoveredByGsaId})`
                          : `Unlocked by ${selectedSlot.discoveredByNickname}`}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/u/${encodeURIComponent(selectedSlot.gsaId)}`}
                    className="thai-safe inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1A73E8] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#1557B0]"
                  >
                    <span>{isTh ? "เปิดโปรไฟล์สาธารณะ" : "View profile"}</span>
                    <ArrowUpRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => dialogRef.current?.close()}
                    className="thai-safe inline-flex h-10 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-sm font-medium text-[#0F172A]"
                  >
                    {isTh ? "ปิด" : "Close"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="gsa-dex-dossier flex items-center justify-between gap-4 rounded-xl border p-4">
                  <div className="min-w-0">
                    <p className="font-mono tabular-nums text-xs text-slate-400">
                      {selectedSlot.isDailyWanted
                        ? isTh
                          ? `เป้ารายวัน · +${SCOUT_DAILY_BOUNTY_TOTAL} แต้ม`
                          : `Daily wanted · +${SCOUT_DAILY_BOUNTY_TOTAL} pts`
                        : isTh
                          ? `รางวัลตามหา · +${SCOUT_UNLOCK_POINTS} แต้ม`
                          : `Scout reward · +${SCOUT_UNLOCK_POINTS} pts`}
                    </p>
                    <p className="thai-safe mt-1 text-xs leading-relaxed text-slate-300">
                      {isTh
                        ? "เมื่อเจ้าของรหัสลงทะเบียนผ่านลิงก์นี้ ช่องนี้จะเปิดออกพร้อมกันทั้งประเทศและคุณได้รับแต้มอัตโนมัติ"
                        : "When this ambassador joins through your link, the seat opens nationwide and points are credited automatically."}
                    </p>
                  </div>
                  <SealedApertureMark className="h-10 w-10 shrink-0 text-slate-300" />
                </div>

                {/* Invite Tone Selector */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="thai-safe text-xs text-[#64748B]">
                      {isTh ? "ข้อความชวน" : "Message template"}
                    </span>
                    <div className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                      {(
                        [
                          { id: "group" as const, label: isTh ? "กลุ่มรุ่น" : "Group" },
                          { id: "dm" as const, label: isTh ? "ทักส่วนตัว" : "DM" },
                          { id: "campus" as const, label: isTh ? "เสริมทัพม." : "Campus" },
                        ]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setInviteTone(opt.id)}
                          className={`thai-safe h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors duration-150 ${
                            inviteTone === opt.id
                              ? "bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                              : "text-[#475569] hover:text-[#0F172A]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="thai-safe rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs leading-relaxed text-[#0F172A] break-words whitespace-pre-wrap">
                    {buildHuntMessage(
                      selectedSlot.gsaId,
                      selectedSlot.isDailyWanted,
                      inviteTone,
                    )}
                  </div>
                </div>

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
                          ? `คัดลอกข้อความตามหา ${selectedSlot.gsaId} แล้ว`
                          : `Copied message for ${selectedSlot.gsaId}`,
                      )
                    }
                    className="thai-safe inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1A73E8] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#1557B0] active:scale-[0.98]"
                  >
                    {copiedKey === `msg:${selectedSlot.gsaId}` ? (
                      <Check className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                    )}
                    <span>
                      {copiedKey === `msg:${selectedSlot.gsaId}`
                        ? isTh
                          ? "คัดลอกแล้ว"
                          : "Copied"
                        : isTh
                          ? "คัดลอกข้อความพร้อมลิงก์"
                          : "Copy message and link"}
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
                            ? `คัดลอกลิงก์ ${selectedSlot.gsaId} แล้ว`
                            : `Copied link for ${selectedSlot.gsaId}`,
                        )
                      }
                      className="thai-safe inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9]"
                    >
                      <Copy className="h-4 w-4 stroke-[1.5] text-[#64748B]" aria-hidden="true" />
                      <span>{isTh ? "คัดลอกเฉพาะลิงก์" : "Copy link"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void handleNativeShare(
                          selectedSlot.gsaId,
                          selectedSlot.isDailyWanted,
                        )
                      }
                      className="thai-safe inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9]"
                    >
                      <Share2 className="h-4 w-4 stroke-[1.5] text-[#64748B]" aria-hidden="true" />
                      <span>{isTh ? "ส่งต่อ" : "Share"}</span>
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
