"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Check,
  Copy,
  Download,
  GitBranch,
  Radar,
  Search,
  Share2,
  Shuffle,
  Trophy,
  User,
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
  parseGsaSlotNumber,
} from "@/lib/mystery-dex";
import { formatUniversityCompact } from "@/lib/universities";
import { renderWantedPosterBlob } from "@/lib/wanted-poster";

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

export interface RecentUnlockItem {
  gsaId: string;
  nickname: string;
  university: string;
  avatarUrl: string | null;
  avatarFrame: string;
  foundingSeatNumber: number | null;
  discoveredByNickname: string | null;
  discoveredByGsaId: string | null;
  isBountyUnlock: boolean;
  unlockedToday: boolean;
}

export interface ChainRecruitPreview {
  gsaId: string;
  nickname: string;
  university: string;
  avatarUrl: string | null;
  avatarFrame: string;
  childCount: number;
}

export interface CampusRollCallItem {
  label: string;
  abbr: string;
  count: number;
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
  recentUnlocks: RecentUnlockItem[];
  myDirectRecruits: ChainRecruitPreview[];
  myChainSecondGenCount: number;
  activeCampuses: CampusRollCallItem[];
  unclaimedMajorCampuses: Array<{ abbrTh: string; abbrEn: string; nameTh: string }>;
  myRecruitCount: number;
  myScoutPoints: number;
  bangkokDate: string;
  campusSos: CampusSosSummary | null;
}

type StatusFilter = "all" | "locked" | "unlocked" | "neighbors";
type InviteTone = "group" | "dm" | "campus";
type FeedTab = "recent" | "scouts";

const PAGE_BATCH_SIZE = 100;

const COHORT_STRETCH_GOALS = [
  {
    target: 100,
    rewardTh: "กรอบ Batch 2 Century + 20 Honey ทุกคน",
    rewardEn: "Batch 2 Century frame + 20 Honey for all",
  },
  {
    target: 200,
    rewardTh: "อีเวนต์แต้ม x2 ตลอดสุดสัปดาห์",
    rewardEn: "2x points weekend event",
  },
  {
    target: 300,
    rewardTh: "VIP Buzz Pin ฟรีคนละ 1 สิทธิ์",
    rewardEn: "1 free VIP Buzz Pin per member",
  },
] as const;

// Feature detection for discrete display transitions (modern-web-guidance: animate-to-from-top-layer)
let cachedDisplayTransitionSupport: boolean | undefined;
function canTransitionDisplay(): boolean {
  if (cachedDisplayTransitionSupport !== undefined) {
    return cachedDisplayTransitionSupport;
  }
  if (
    typeof window === "undefined" ||
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  cachedDisplayTransitionSupport = getComputedStyle(probe).display === "block";
  probe.remove();
  return cachedDisplayTransitionSupport;
}

function supportsTopLayerExit(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay(),
  );
}

async function closeDialogAnimated(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute("data-closing", "");
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => window.setTimeout(r, 320)),
      ]);
    }
    if (!dialog.hasAttribute("data-closing")) return;
    dialog.removeAttribute("data-closing");
  }
  if (dialog.open) {
    dialog.close();
  }
}

// Last-resort synchronous clipboard fallback (modern-web-guidance: copy-button)
function legacyCopy(text: string): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement("textarea"), {
    value: text,
  });
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

function StatusDot({ state }: { state: "sealed" | "wanted" | "unlocked" }) {
  if (state === "unlocked") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#188038] dark:bg-[#4ADE80]"
      />
    );
  }
  if (state === "wanted") {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#FBBC04]"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-block h-2 w-2 shrink-0 rounded-full border border-current opacity-45"
    />
  );
}

export function MysteryDexClient({
  slots,
  dailyWantedIds,
  topScouts,
  recentUnlocks,
  myDirectRecruits,
  myChainSecondGenCount,
  activeCampuses,
  unclaimedMajorCampuses,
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
  const [feedTab, setFeedTab] = useState<FeedTab>("recent");

  // Interactive Mystery Target Roulette state
  const [featuredTargetId, setFeaturedTargetId] = useState<string>(
    () => dailyWantedIds[0] ?? slots.find((s) => !s.isUnlocked)?.gsaId ?? "",
  );
  const [isRolling, setIsRolling] = useState(false);
  const rollTimerRef = useRef<number | null>(null);

  // Native <dialog> Poster & Hunt Studio state
  const [selectedSlot, setSelectedSlot] = useState<MysteryDexSlot | null>(null);
  const [inviteTone, setInviteTone] = useState<InviteTone>("group");
  const [isExportingPoster, setIsExportingPoster] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const dialogTitleId = useId();
  const modalCopySourceId = useId();
  const campusChallengeCopyId = useId();
  const campusSosCopyId = useId();

  // Accessible copy feedback state (modern-web-guidance: copy-button)
  const [copyFeedback, setCopyFeedback] = useState<{
    id: string;
    ok: boolean;
    message: string;
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const lastAnnouncementRef = useRef("");

  const myGsaId = profile.gsa_id?.trim().toUpperCase() || "";
  const mySlotNum = useMemo(() => parseGsaSlotNumber(myGsaId), [myGsaId]);

  const totalCount = slots.length;
  const unlockedCount = useMemo(
    () => slots.filter((s) => s.isUnlocked).length,
    [slots],
  );
  const lockedSlots = useMemo(
    () => slots.filter((s) => !s.isUnlocked),
    [slots],
  );
  const lockedCount = lockedSlots.length;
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

  const featuredTargetSlot = useMemo(() => {
    return (
      slotById.get(featuredTargetId) ??
      dailyWantedSlots.find((s) => !s.isUnlocked) ??
      lockedSlots[0] ??
      slots[0] ??
      null
    );
  }, [featuredTargetId, slotById, dailyWantedSlots, lockedSlots, slots]);

  const neighborLockedCount = useMemo(() => {
    if (!mySlotNum) return 0;
    return slots.filter(
      (s) =>
        !s.isUnlocked &&
        s.slotNumber !== mySlotNum &&
        Math.abs(s.slotNumber - mySlotNum) <= 8,
    ).length;
  }, [slots, mySlotNum]);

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
      const pct = total > 0 ? Math.round((unlocked / total) * 100) : 0;
      return { ...ch, total, unlocked, pct };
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

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (rollTimerRef.current !== null) window.clearTimeout(rollTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Report copy result into accessible role="status" bubble (with VoiceOver repeat dedup)
  const reportCopy = useCallback(
    (sourceId: string, ok: boolean, customToast?: string) => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      let msg = ok
        ? isTh
          ? "คัดลอกแล้ว"
          : "Copied"
        : isTh
          ? "คัดลอกไม่สำเร็จ"
          : "Copy failed";
      if (msg === lastAnnouncementRef.current) {
        msg += "\u00A0";
      }
      lastAnnouncementRef.current = msg;
      setCopyFeedback({ id: sourceId, ok, message: msg });
      if (customToast) {
        showToast(customToast, ok ? "success" : "error");
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopyFeedback(null);
        copyTimerRef.current = null;
      }, 2200);
    },
    [isTh, showToast],
  );

  const performCopyText = useCallback(
    async (text: string, sourceId: string, toastMsg?: string) => {
      if (!text.trim()) return;
      try {
        await navigator.clipboard.writeText(text);
        reportCopy(sourceId, true, toastMsg);
      } catch {
        const ok = legacyCopy(text);
        reportCopy(
          sourceId,
          ok,
          ok
            ? toastMsg
            : isTh
              ? "คัดลอกไม่สำเร็จ กรุณาคัดลอกข้อความด้วยตนเอง"
              : "Copy failed — please copy manually",
        );
      }
    },
    [isTh, reportCopy],
  );

  // Declarative Invoker Commands (`command="--copy"` + `commandfor`) with single-path fallback
  useEffect(() => {
    const handleCopyFromTarget = (targetEl: HTMLElement | null) => {
      if (!targetEl) return;
      const text =
        targetEl instanceof HTMLInputElement ||
        targetEl instanceof HTMLTextAreaElement
          ? targetEl.value
          : (targetEl.innerText || targetEl.textContent || "").trim();
      void performCopyText(
        text,
        targetEl.id,
        isTh ? "คัดลอกข้อความพร้อมส่งลงกลุ่มแล้ว" : "Copied invite message",
      );
    };

    if ("CommandEvent" in window) {
      const onCommand = (event: Event) => {
        const cmdEvent = event as Event & {
          command?: string;
          target?: EventTarget | null;
        };
        if (cmdEvent.command === "--copy" && cmdEvent.target instanceof HTMLElement) {
          handleCopyFromTarget(cmdEvent.target);
        }
      };
      document.addEventListener("command", onCommand, true);
      return () => document.removeEventListener("command", onCommand, true);
    }

    const onFallbackClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      const btn = (event.target as Element | null)?.closest?.(
        'button[command="--copy"]',
      );
      if (!btn) return;
      const targetId = btn.getAttribute("commandfor");
      if (!targetId) return;
      handleCopyFromTarget(document.getElementById(targetId));
    };
    document.addEventListener("click", onFallbackClick);
    return () => document.removeEventListener("click", onFallbackClick);
  }, [isTh, performCopyText]);

  // Native <dialog> open/close + top-layer exit animation + Safari pointer-position light dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selectedSlot) {
      dialog.removeAttribute("data-closing");
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      void closeDialogAnimated(dialog);
    }
  }, [selectedSlot]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      dialog.removeAttribute("data-closing");
      setSelectedSlot(null);
    };
    const handleCancel = (event: Event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        void closeDialogAnimated(dialog);
      }
    };
    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("cancel", handleCancel);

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
          void closeDialogAnimated(dialog);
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
      dialog.removeEventListener("cancel", handleCancel);
      cleanupOutside?.();
    };
  }, []);

  const requestCloseDialog = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      void closeDialogAnimated(dialog);
    } else {
      setSelectedSlot(null);
    }
  }, []);

  // Mechanical Mystery Target Roulette — rolls real sealed codes to eliminate choice paralysis
  const handleRollMysteryTarget = useCallback(
    (openModalOnLand = false) => {
      if (lockedSlots.length === 0 || isRolling) return;
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      const pickRandomLocked = (excludeId?: string) => {
        const pool =
          lockedSlots.length > 1 && excludeId
            ? lockedSlots.filter((s) => s.gsaId !== excludeId)
            : lockedSlots;
        return pool[Math.floor(Math.random() * pool.length)];
      };

      const finalChoice = pickRandomLocked(featuredTargetId);
      if (!finalChoice) return;

      if (reducedMotion) {
        setFeaturedTargetId(finalChoice.gsaId);
        if (openModalOnLand) {
          setInviteTone("group");
          setSelectedSlot(finalChoice);
        }
        return;
      }

      setIsRolling(true);
      const steps = 8;
      let current = 0;

      const tick = () => {
        current += 1;
        if (current >= steps) {
          setFeaturedTargetId(finalChoice.gsaId);
          setIsRolling(false);
          rollTimerRef.current = null;
          if (openModalOnLand) {
            setInviteTone("group");
            setSelectedSlot(finalChoice);
          }
          return;
        }
        const preview = pickRandomLocked();
        if (preview) setFeaturedTargetId(preview.gsaId);
        const delay = 48 + current * 20;
        rollTimerRef.current = window.setTimeout(tick, delay);
      };

      tick();
    },
    [featuredTargetId, isRolling, lockedSlots],
  );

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
    formatUniversityCompact(
      campusSos?.university ?? profile.university ?? "",
      locale,
    ) ||
    campusSos?.university ||
    profile.university ||
    "";

  const campusChallengeMessage = useMemo(() => {
    const link = buildHuntUrl();
    const missingList = unclaimedMajorCampuses
      .slice(0, 6)
      .map((u) => (isTh ? u.abbrTh : u.abbrEn))
      .join(" / ");
    const topLeader = activeCampuses[0];
    if (!isTh) {
      return `GSA Thailand Batch 2 Album is at ${unlockedCount}/${totalCount} seats (${activeCampuses.length} campuses active${
        topLeader ? `, led by ${topLeader.abbr}` : ""
      }). Still 0 members from ${missingList || "several campuses"} — claim your seat & +30 pts before the roster fills:\n${link}`;
    }
    return `เช็คชื่อสมุดรุ่น GSA Batch 2 ตอนนี้เปิดช่องแล้ว ${unlockedCount}/${totalCount} คน (${activeCampuses.length} มหาลัย${
      topLeader ? ` · ${topLeader.abbr} นำอยู่` : ""
    })${
      missingList ? ` — แต่ ${missingList} ยัง 0 คนอยู่เลย มีใครอยู่บ้าง?` : ""
    } กดลิงก์นี้เข้าเปิดช่องมหาลัยตัวเอง รับฟรี +30 แต้มทันที\n${link}`;
  }, [
    activeCampuses,
    buildHuntUrl,
    isTh,
    totalCount,
    unclaimedMajorCampuses,
    unlockedCount,
  ]);

  const campusSosMessage = useMemo(() => {
    const link = buildHuntUrl();
    if (!isTh) {
      if (campusSos && campusSos.rank > 1) {
        return `${compactMyUni} is currently #${campusSos.rank} on GSA Buzz Thailand (${campusSos.contributors} active), trailing #1 by ${campusSos.gapToFirst} pts. Join via my link to claim your Batch 2 slot (+30 pts each) before all ${totalCount} seats are claimed:\n${link}`;
      }
      return `${compactMyUni || "Our campus"} is #1 on GSA Buzz Thailand right now. Claim your Batch 2 seat (+30 pts each) while ${lockedCount} seats remain:\n${link}`;
    }
    if (campusSos && campusSos.rank > 1) {
      return `ชาว ${compactMyUni} ในรุ่น GSA Batch 2 อยู่ไหนกันบ้าง ตอนนี้ม.เราอยู่อันดับ #${campusSos.rank} (${campusSos.contributors} คน) ตามอันดับ #1 แค่ ${campusSos.gapToFirst.toLocaleString()} แต้ม กดลิงก์นี้เข้ามายืนยันช่องในสมุดรุ่น รับคนละ +30 แต้มทันที ก่อนเพื่อนม.อื่นชวนครบทั้งรุ่น\n${link}`;
    }
    return `ชาว ${compactMyUni || "GSA Batch 2"} ตอนนี้ม.เราขึ้นนำอันดับ #1 แล้ว มาช่วยกันรักษาบัลลังก์และเปิดช่องในสมุดรุ่น (เหลืออีก ${lockedCount} ที่นั่ง) เข้าผ่านลิงก์นี้รับ +30 แต้มทันที\n${link}`;
  }, [buildHuntUrl, campusSos, compactMyUni, isTh, lockedCount, totalCount]);

  const buildHuntMessage = useCallback(
    (targetGsaId: string, isBounty: boolean, tone: InviteTone) => {
      const link = buildHuntUrl(targetGsaId);
      const pts = isBounty ? SCOUT_DAILY_BOUNTY_TOTAL : SCOUT_UNLOCK_POINTS;
      if (tone === "campus") return campusSosMessage;
      if (!isTh) {
        if (tone === "dm") {
          return `Are you ${targetGsaId} in GSA Thailand Batch 2? Your slot in the cohort album is still sealed. Join through this link to unlock your card and claim +30 pts:\n${link}`;
        }
        return `Looking for ${targetGsaId} in GSA Thailand Batch 2 (${
          isBounty ? `+${pts} pts daily bounty` : `${lockedCount} seats left`
        }). Who owns this code? Claim your seat and +30 pts here:\n${link}`;
      }
      if (tone === "dm") {
        return `เธอใช่รหัส ${targetGsaId} ในรุ่น GSA Batch 2 ไหม ช่องของเธอในสมุดรุ่นยังว่างอยู่เลย กดลิงก์นี้เข้ามาเปิดการ์ดรุ่น + รับ +30 แต้มเข้ามหาลัยกัน\n${link}`;
      }
      return `ตามหาเจ้าของรหัส ${targetGsaId} ในรุ่น GSA Batch 2 ค้าบ (เหลืออีก ${lockedCount} ที่นั่งที่ยังไม่มีคนจอง${
        isBounty ? ` · รหัสนี้เป็นเป้ารายวัน +${pts} แต้ม` : ""
      }) ใครเป็นเจ้าของรหัสนี้กดลิงก์เข้ามาเปิดการ์ดสมุดรุ่น + รับฟรี +30 แต้มได้เลย\n${link}`;
    },
    [buildHuntUrl, campusSosMessage, isTh, lockedCount],
  );

  const handleExportWantedPoster = useCallback(
    async (slot: MysteryDexSlot, tryNativeShare: boolean) => {
      if (isExportingPoster) return;
      setIsExportingPoster(true);
      try {
        const blob = await renderWantedPosterBlob({
          targetGsaId: slot.gsaId,
          isDailyWanted: slot.isDailyWanted,
          rewardPoints: slot.isDailyWanted
            ? SCOUT_DAILY_BOUNTY_TOTAL
            : SCOUT_UNLOCK_POINTS,
          scoutNickname:
            profile.nickname || profile.email.split("@")[0] || "GSA Ambassador",
          scoutGsaId: myGsaId,
          scoutUniversity: compactMyUni || "GSA Thailand Batch 2",
          unlockedCount,
          totalCount,
          locale,
        });

        if (!blob) {
          showToast(
            isTh ? "สร้างรูปการ์ดไม่สำเร็จ ลองอีกครั้ง" : "Unable to render poster",
            "error",
          );
          return;
        }

        const fileName = `gsa-wanted-${slot.gsaId.toLowerCase()}.png`;
        if (
          tryNativeShare &&
          typeof navigator !== "undefined" &&
          typeof navigator.share === "function"
        ) {
          const file = new File([blob], fileName, { type: "image/png" });
          if (
            typeof navigator.canShare === "function" &&
            navigator.canShare({ files: [file] })
          ) {
            try {
              await navigator.share({
                title: isTh
                  ? `ตามหารหัส ${slot.gsaId} · GSA Batch 2`
                  : `Find ${slot.gsaId} · GSA Batch 2`,
                text: buildHuntMessage(slot.gsaId, slot.isDailyWanted, inviteTone),
                files: [file],
              });
              return;
            } catch {
              return;
            }
          }
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);

        showToast(
          isTh
            ? `บันทึกรูปการ์ดตามหา ${slot.gsaId} แล้ว ส่งลงกลุ่ม LINE / สตอรี่ได้เลย`
            : `Saved wanted card for ${slot.gsaId}`,
          "success",
        );
      } finally {
        setIsExportingPoster(false);
      }
    },
    [
      buildHuntMessage,
      compactMyUni,
      inviteTone,
      isExportingPoster,
      isTh,
      locale,
      myGsaId,
      profile.email,
      profile.nickname,
      showToast,
      totalCount,
      unlockedCount,
    ],
  );

  const handleShareDexStory = () => {
    const wantedPreview = dailyWantedSlots
      .filter((s) => !s.isUnlocked)
      .map((s) => s.gsaId)
      .join(" · ");
    openStoryModal({
      kind: topScouts.length >= 2 ? "LEADERBOARD" : "PROFILE",
      eyebrow: `GSA BATCH 2 · COHORT ALBUM`,
      headline: isTh
        ? `เปิดสมุดรุ่นแล้ว ${unlockedCount} / ${totalCount} คน`
        : `${unlockedCount} / ${totalCount} Cohort Unlocked`,
      subline: isTh
        ? wantedPreview
          ? `ตามหาด่วนวันนี้: ${wantedPreview} · เหลืออีก ${lockedCount} ที่นั่ง`
          : `เหลืออีก ${lockedCount} ที่นั่งที่ยังไม่มีคนตามเจอ`
        : `${lockedCount} Batch 2 seats left to unlock`,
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
      communityCampusesCount: activeCampuses.length,
      shareUrl: buildHuntUrl(),
    });
  };

  const latestUnlock = recentUnlocks[0] ?? null;

  return (
    <div className="flex flex-col gap-10 pb-14">
      {/* STAGE 1: Editorial Scarcity Hero + Live Interactive Collector Card Stage */}
      <section className="gsa-dex-hero-enter gsa-dex-stage relative overflow-hidden rounded-3xl border p-6 sm:p-8">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left Column: Real Presence + Clear Scarcity Headline + 2 Actions + Batch Stretch Goals */}
          <div className="flex flex-col gap-6 lg:col-span-7">
            {/* Live Cohort Presence Face Stack */}
            <div className="flex flex-wrap items-center gap-3">
              {recentUnlocks.length > 0 ? (
                <div className="flex items-center -space-x-2">
                  {recentUnlocks.slice(0, 5).map((member) => (
                    <UserAvatar
                      key={member.gsaId}
                      src={member.avatarUrl}
                      name={member.nickname}
                      size="xs"
                      frame={sanitizeAvatarFrameId(member.avatarFrame)}
                      className="ring-2 ring-white"
                    />
                  ))}
                </div>
              ) : null}
              <p className="thai-safe tabular-nums text-xs font-medium text-[#475569]">
                {isTh
                  ? `เข้าสมุดรุ่นแล้ว ${unlockedCount.toLocaleString()} / ${totalCount.toLocaleString()} คน · เหลืออีก ${lockedCount.toLocaleString()} ที่นั่ง`
                  : `${unlockedCount.toLocaleString()} / ${totalCount.toLocaleString()} unlocked · ${lockedCount.toLocaleString()} seats left`}
              </p>
            </div>

            <div>
              <h1 className="thai-safe text-2xl font-semibold leading-[1.18] text-[#0F172A] sm:text-4xl">
                {isTh
                  ? `ตามหาอีก ${lockedCount.toLocaleString()} คนในรุ่นให้ครบสมุด`
                  : `Find the remaining ${lockedCount.toLocaleString()} Batch 2 peers`}
              </h1>
              <p className="thai-safe mt-3 max-w-xl text-sm leading-relaxed text-[#475569] sm:text-base">
                {isTh
                  ? `โควต้ารุ่น Batch 2 มีแค่ ${totalCount} ที่นั่ง ใครตามเพื่อนเข้ามาก่อนรับ +${SCOUT_UNLOCK_POINTS} แต้มถาวรทันที (ไม่ติดเพดาน) ทั้งคะแนนส่วนตัวและคะแนนรวมมหาลัย`
                  : `Batch 2 is capped at ${totalCount} seats. Every peer who unlocks through your link awards +${SCOUT_UNLOCK_POINTS} permanent league and campus points.`}
              </p>
            </div>

            {/* Primary & Secondary Actions (Verb + Object) */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleRollMysteryTarget(true)}
                disabled={lockedCount === 0}
                className="taste-btn thai-safe inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#1A73E8] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1557B0] disabled:opacity-50"
              >
                <Shuffle className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                <span>
                  {isTh ? "สุ่มรหัสตามหาเลย" : "Roll a mystery target"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleShareDexStory}
                className="taste-btn thai-safe inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
              >
                <Share2 className="h-4 w-4 stroke-[1.75] text-[#475569]" aria-hidden="true" />
                <span>
                  {isTh ? "แชร์ยอดรุ่นลงสตอรี่" : "Share album to Story"}
                </span>
              </button>
            </div>

            {/* Cohort Progress Bar + Community Stretch Goals (100 / 200 / 300) */}
            <div className="flex flex-col gap-3 border-t border-[#E2E8F0] pt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="thai-safe text-xs font-semibold text-[#0F172A]">
                  {isTh
                    ? `รางวัลปลดล็อกทั้งรุ่น · เป้าถัดไป ${nextMilestone} คน`
                    : `Cohort stretch goals · Next at ${nextMilestone} seats`}
                </span>
                <span className="font-mono tabular-nums text-xs text-[#64748B]">
                  {unlockedCount}/{nextMilestone} ({totalPct}%)
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                <div
                  className="h-full rounded-full bg-[#1A73E8] transition-[width] duration-300"
                  style={{ width: `${milestonePct}%` }}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {COHORT_STRETCH_GOALS.map((goal) => {
                  const reached = unlockedCount >= goal.target;
                  return (
                    <div
                      key={goal.target}
                      className={`flex flex-col gap-1 rounded-xl border px-3 py-2.5 ${
                        reached
                          ? "border-[#188038]/35 bg-[#E6F4EA]"
                          : "border-[#E2E8F0] bg-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#0F172A]">
                          {goal.target} {isTh ? "คน" : "seats"}
                        </span>
                        <StatusDot state={reached ? "unlocked" : "sealed"} />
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

          {/* Right Column: Interactive Collector Showcase (Real Active Target + Latest Unlock + Your Card) */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            {featuredTargetSlot ? (
              <div className="gsa-dex-dossier relative flex flex-col justify-between gap-5 overflow-hidden rounded-2xl border p-6">
                {/* Precision corner hairlines */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-3 h-3 w-3 border-l border-t border-white/25"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-3 h-3 w-3 border-r border-t border-white/25"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 left-3 h-3 w-3 border-b border-l border-white/25"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 right-3 h-3 w-3 border-b border-r border-white/25"
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-mono tabular-nums text-xs text-slate-300">
                    <StatusDot
                      state={
                        featuredTargetSlot.isDailyWanted ? "wanted" : "sealed"
                      }
                    />
                    <span>
                      {featuredTargetSlot.isDailyWanted
                        ? isTh
                          ? "เป้ารายวันวันนี้"
                          : "Today's wanted"
                        : isTh
                          ? "เป้าหมายที่สุ่มได้"
                          : "Active target"}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums rounded-md bg-[#FBBC04]/15 px-2 py-0.5 text-xs font-semibold text-[#FBBC04]">
                    +
                    {featuredTargetSlot.isDailyWanted
                      ? SCOUT_DAILY_BOUNTY_TOTAL
                      : SCOUT_UNLOCK_POINTS}{" "}
                    pts
                  </span>
                </div>

                <div className="flex flex-col items-center py-3 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-white/25 bg-white/5 text-slate-300">
                    <User className="h-7 w-7 stroke-[1.5]" aria-hidden="true" />
                  </div>
                  <p className="font-mono tabular-nums mt-4 text-3xl font-semibold tracking-wide text-white">
                    {featuredTargetSlot.gsaId}
                  </p>
                  <p className="thai-safe mt-1 text-xs text-slate-400">
                    {isRolling
                      ? isTh
                        ? "กำลังสุ่มรหัสที่ยังว่าง..."
                        : "Rolling sealed seats..."
                      : isTh
                        ? "ยังไม่ทราบตัวตน · ส่งใบประกาศตามหาลงกลุ่มรุ่นได้เลย"
                        : "Identity hidden · Drop the wanted card in OpenChat"}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setInviteTone("group");
                      setSelectedSlot(featuredTargetSlot);
                    }}
                    className="thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FBBC04] px-4 text-xs font-semibold text-[#1F1604] transition-colors hover:bg-[#F5B400]"
                  >
                    <span>{isTh ? "เปิดใบประกาศตามหา" : "Open wanted card"}</span>
                    <ArrowUpRight className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRollMysteryTarget(false)}
                    disabled={isRolling || lockedCount <= 1}
                    className="thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-medium text-white transition-colors hover:bg-white/10 disabled:opacity-45"
                  >
                    <Shuffle className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                    <span>{isTh ? "สุ่มรหัสอื่น" : "Roll another"}</span>
                  </button>
                </div>
              </div>
            ) : null}

            {/* Two Real Companion Preview Cards (Latest Unlocked + Your Scout Card) */}
            <div className="grid grid-cols-2 gap-3">
              {latestUnlock ? (
                <button
                  type="button"
                  onClick={() => {
                    const matched = slotById.get(latestUnlock.gsaId);
                    if (matched) setSelectedSlot(matched);
                  }}
                  className="gsa-dex-unlocked-card flex min-h-[104px] cursor-pointer flex-col justify-between rounded-2xl border p-4 text-left"
                >
                  <div className="flex items-center justify-between gap-1 text-xs text-[#64748B]">
                    <span className="thai-safe truncate">
                      {isTh ? "เปิดล่าสุด" : "Latest unlock"}
                    </span>
                    <StatusDot state="unlocked" />
                  </div>
                  <div className="mt-2 flex items-center gap-2.5">
                    <UserAvatar
                      src={latestUnlock.avatarUrl}
                      name={latestUnlock.nickname}
                      size="sm"
                      frame={sanitizeAvatarFrameId(latestUnlock.avatarFrame)}
                    />
                    <div className="min-w-0">
                      <p className="thai-safe truncate text-xs font-semibold text-[#0F172A]">
                        {latestUnlock.nickname}
                      </p>
                      <p className="font-mono tabular-nums truncate text-[11px] text-[#64748B]">
                        {latestUnlock.gsaId}
                      </p>
                    </div>
                  </div>
                </button>
              ) : null}

              <div className="flex min-h-[104px] flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex items-center justify-between gap-1 text-xs text-[#64748B]">
                  <span className="thai-safe">
                    {isTh ? "สถิตินักตามหาของคุณ" : "Your scout score"}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <div>
                    <p className="font-mono tabular-nums text-xl font-semibold text-[#1A73E8]">
                      +{myScoutPoints.toLocaleString()}
                    </p>
                    <p className="thai-safe text-[11px] text-[#64748B]">
                      {isTh
                        ? `ชวนแล้ว ${myRecruitCount} คน${
                            myChainSecondGenCount > 0
                              ? ` · ขยายต่อ +${myChainSecondGenCount}`
                              : ""
                          }`
                        : `${myRecruitCount} direct${
                            myChainSecondGenCount > 0
                              ? ` · +${myChainSecondGenCount} chain`
                              : ""
                          }`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STAGE 2: Today's 3 Shared Daily Wanted Dossiers (+50 pts) */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="thai-safe text-lg font-semibold text-[#0F172A]">
              {isTh
                ? `ประกาศตามหาด่วนวันนี้ · 3 รหัส (+${SCOUT_DAILY_BOUNTY_TOTAL} แต้ม)`
                : `Today's 3 wanted codes (+${SCOUT_DAILY_BOUNTY_TOTAL} pts)`}
            </h2>
            <p className="thai-safe mt-1 text-sm text-[#475569]">
              {isTh
                ? "ทุกคนทั้งประเทศเห็น 3 รหัสเดียวกันในวันนี้ ใครส่งลิงก์ให้เจ้าของรหัสเข้ามาก่อนรับโบนัส +50 แต้มทันที"
                : "Everyone across Thailand hunts the same 3 codes today. First scout to unlock each wins +50 pts."}
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs text-[#64748B]">
            {bangkokDate}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {dailyWantedSlots.map((slot) => {
            if (slot.isUnlocked) {
              return (
                <button
                  key={slot.gsaId}
                  type="button"
                  onClick={() => setSelectedSlot(slot)}
                  className="gsa-dex-unlocked-card flex min-h-[144px] cursor-pointer flex-col justify-between rounded-2xl border border-[#188038]/40 p-5 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs font-medium text-[#188038]">
                      <StatusDot state="unlocked" />
                      <span>{slot.gsaId}</span>
                    </span>
                    <span className="thai-safe rounded-md bg-[#E6F4EA] px-2 py-0.5 text-xs font-medium text-[#137333]">
                      {isTh ? "เจอตัวแล้ว" : "Found"}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <UserAvatar
                      src={slot.avatarUrl ?? null}
                      name={slot.nickname || slot.gsaId}
                      size="md"
                      frame={sanitizeAvatarFrameId(slot.avatarFrame)}
                      seatNumber={slot.foundingSeatNumber}
                    />
                    <div className="min-w-0">
                      <p className="thai-safe truncate text-sm font-semibold text-[#0F172A]">
                        {slot.nickname}
                      </p>
                      <p className="thai-safe truncate text-xs text-[#64748B]">
                        {slot.discoveredByNickname
                          ? isTh
                            ? `ปลดล็อกโดย ${slot.discoveredByNickname}`
                            : `Found by ${slot.discoveredByNickname}`
                          : formatUniversityCompact(slot.university ?? "", locale) ||
                            slot.university ||
                            "GSA Batch 2"}
                      </p>
                    </div>
                  </div>
                </button>
              );
            }

            return (
              <button
                key={slot.gsaId}
                type="button"
                onClick={() => {
                  setInviteTone("group");
                  setSelectedSlot(slot);
                }}
                className="gsa-dex-dossier flex min-h-[144px] cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-mono tabular-nums text-xs text-slate-400">
                    <StatusDot state="wanted" />
                    <span>#{slot.slotNumber}</span>
                  </span>
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#FBBC04]">
                    +{SCOUT_DAILY_BOUNTY_TOTAL} pts
                  </span>
                </div>

                <div className="my-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono tabular-nums text-xl font-semibold text-white">
                      {slot.gsaId}
                    </p>
                    <p className="thai-safe mt-0.5 text-xs text-slate-400">
                      {isTh ? "ยังไม่ทราบตัวตน" : "Identity sealed"}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-dashed border-white/25 bg-white/5 text-slate-300">
                    <User className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs font-medium text-slate-200">
                  <span className="thai-safe">
                    {isTh ? "สร้างใบประกาศและลิงก์ตามหา" : "Create wanted card & link"}
                  </span>
                  <ArrowUpRight className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* STAGE 3: Conversation Starters — Recruitment Chain Tree + Live Campus Roll Call */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left (7 cols): Live Discovery Feed, Top Scouts & Your Recruitment Chain */}
        <div className="flex flex-col gap-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="thai-safe text-base font-semibold text-[#0F172A]">
                {isTh ? "ความเคลื่อนไหวและสายตามหารุ่น" : "Live discoveries and scout chain"}
              </h2>
              <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
                {isTh
                  ? "ชวนเพื่อนเข้ามาเป็นทอดๆ ครบ 2 คนปลดล็อกกรอบ Squad Recruiter ทันที"
                  : "Recruit peers in a chain — 2 verified unlocks earn the Squad Recruiter frame."}
              </p>
            </div>

            <div
              className="flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1"
              role="group"
              aria-label="Discovery view"
            >
              <button
                type="button"
                onClick={() => setFeedTab("recent")}
                className={`thai-safe min-h-[34px] cursor-pointer rounded-lg px-3 text-xs font-medium transition-colors ${
                  feedTab === "recent"
                    ? "bg-white text-[#0F172A] shadow-xs"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                {isTh ? "เปิดช่องล่าสุด" : "Recent unlocks"}
              </button>
              <button
                type="button"
                onClick={() => setFeedTab("scouts")}
                className={`thai-safe min-h-[34px] cursor-pointer rounded-lg px-3 text-xs font-medium transition-colors ${
                  feedTab === "scouts"
                    ? "bg-white text-[#0F172A] shadow-xs"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                {isTh ? `ยอดนักตามหา (${topScouts.length})` : `Top scouts (${topScouts.length})`}
              </button>
            </div>
          </div>

          {/* Personal Chain Ripple Strip (Gen 1 -> Gen 2) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8F0FE] text-[#1A73E8]">
                <GitBranch className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="thai-safe text-xs font-semibold text-[#0F172A]">
                  {myDirectRecruits.length > 0
                    ? isTh
                      ? `สายชวนของคุณ: ชวนตรง ${myDirectRecruits.length} คน · เพื่อนชวนต่ออีก ${myChainSecondGenCount} คน`
                      : `Your chain: ${myDirectRecruits.length} direct · ${myChainSecondGenCount} second-gen`
                    : isTh
                      ? "สายชวนของคุณยังไม่เริ่ม (0/2 คนสู่กรอบ Squad Recruiter)"
                      : "Start your chain (0/2 unlocks for Squad Recruiter frame)"}
                </p>
                <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
                  {myDirectRecruits.length > 0
                    ? isTh
                      ? `สมาชิกในสาย: ${myDirectRecruits.map((r) => r.nickname).slice(0, 4).join(", ")}`
                      : `Chain peers: ${myDirectRecruits.map((r) => r.nickname).slice(0, 4).join(", ")}`
                    : isTh
                      ? "กดสุ่มรหัสหรือแตะช่องเงาด้านล่าง เพื่อสร้างใบประกาศตามหาลงกลุ่มรุ่น"
                      : "Roll a code or tap any sealed slot below to drop a wanted card."}
                </p>
              </div>
            </div>

            {myDirectRecruits.length > 0 ? (
              <div className="flex items-center -space-x-1.5">
                {myDirectRecruits.slice(0, 4).map((r) => (
                  <UserAvatar
                    key={r.gsaId}
                    src={r.avatarUrl}
                    name={r.nickname}
                    size="xs"
                    frame={sanitizeAvatarFrameId(r.avatarFrame)}
                    className="ring-2 ring-white"
                  />
                ))}
              </div>
            ) : null}
          </div>

          {/* Tab Content: Recent Unlocks vs Top Scouts */}
          {feedTab === "recent" ? (
            <ul className="divide-y divide-[#F1F5F9]" role="list">
              {recentUnlocks.slice(0, 6).map((item) => {
                const shortUni =
                  formatUniversityCompact(item.university, locale) ||
                  item.university;
                return (
                  <li key={item.gsaId}>
                    <button
                      type="button"
                      onClick={() => {
                        const matched = slotById.get(item.gsaId);
                        if (matched) setSelectedSlot(matched);
                      }}
                      className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[#F8FAFC]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <UserAvatar
                          src={item.avatarUrl}
                          name={item.nickname}
                          size="sm"
                          frame={sanitizeAvatarFrameId(item.avatarFrame)}
                          seatNumber={item.foundingSeatNumber}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="thai-safe truncate text-sm font-medium text-[#0F172A]">
                              {item.nickname}
                            </span>
                            <span className="font-mono tabular-nums text-xs text-[#64748B]">
                              {item.gsaId}
                            </span>
                          </div>
                          <p className="thai-safe truncate text-xs text-[#64748B]">
                            {shortUni}
                            {item.discoveredByNickname
                              ? isTh
                                ? ` · ตามเจอโดย ${item.discoveredByNickname}`
                                : ` · found by ${item.discoveredByNickname}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      {item.discoveredByNickname ? (
                        <span className="font-mono tabular-nums shrink-0 rounded-md bg-[#E8F0FE] px-2 py-0.5 text-xs font-medium text-[#174EA6]">
                          +{item.isBountyUnlock ? SCOUT_DAILY_BOUNTY_TOTAL : SCOUT_UNLOCK_POINTS}
                        </span>
                      ) : (
                        <span className="thai-safe shrink-0 text-xs text-[#64748B]">
                          {isTh ? "เปิดช่องแล้ว" : "Joined"}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : topScouts.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-8 text-center">
              <Trophy className="h-5 w-5 stroke-[1.5] text-[#64748B]" aria-hidden="true" />
              <p className="thai-safe text-sm font-medium text-[#0F172A]">
                {isTh ? "อันดับ #1 ยอดนักตามหายังว่างอยู่" : "The #1 Top Scout spot is open"}
              </p>
              <p className="thai-safe max-w-sm text-xs text-[#64748B]">
                {isTh
                  ? "ชวนเพื่อนในรุ่น 1 คนเข้ามาเปิดช่องผ่านลิงก์ของคุณเพื่อขึ้นนำตารางทันที"
                  : "Recruit the first verified peer via your link to take #1."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]" role="list">
              {topScouts.slice(0, 6).map((s) => {
                const isMe = s.uid === profile.uid;
                return (
                  <li
                    key={s.uid}
                    className={`flex min-h-[56px] items-center justify-between gap-3 py-2.5 ${
                      isMe ? "rounded-lg bg-[#EFF6FF] px-2.5" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono tabular-nums w-6 text-xs font-semibold text-[#64748B]">
                        #{s.rank}
                      </span>
                      <UserAvatar
                        src={s.avatarUrl}
                        name={s.nickname}
                        size="sm"
                        frame={
                          isMe
                            ? equippedFrame
                            : sanitizeAvatarFrameId(s.avatarFrame)
                        }
                        seatNumber={s.foundingSeatNumber}
                      />
                      <div className="min-w-0">
                        <p className="thai-safe truncate text-sm font-medium text-[#0F172A]">
                          {s.nickname}
                        </p>
                        <p className="thai-safe truncate text-xs text-[#64748B]">
                          {formatUniversityCompact(s.university, locale) ||
                            s.university}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums shrink-0 text-xs font-semibold text-[#1A73E8]">
                      {s.recruitCount} {isTh ? "คน" : "found"} · +{s.pointsEarned} pts
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right (5 cols): Campus Roll Call & Call Out 0-Member Universities */}
        <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="thai-safe text-base font-semibold text-[#0F172A]">
                  {isTh ? "เช็คชื่อมหาลัยในรุ่น" : "Campus roll call"}
                </h2>
                <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
                  {isTh
                    ? `เปิดตี้แล้ว ${activeCampuses.length} สถาบัน · โพสต์ถามหามหาลัยที่ยัง 0 คนลงกลุ่มรุ่นได้เลย`
                    : `${activeCampuses.length} campuses active — call out missing campuses in OpenChat.`}
                </p>
              </div>
              <Building2 className="h-4 w-4 shrink-0 stroke-[1.5] text-[#64748B]" aria-hidden="true" />
            </div>

            {/* Active Campuses Chip Cloud */}
            <div className="flex flex-wrap gap-1.5">
              {activeCampuses.slice(0, 8).map((c) => (
                <span
                  key={c.label}
                  className="thai-safe inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A]"
                >
                  <span>{c.abbr}</span>
                  <span className="font-mono tabular-nums text-[#1A73E8]">
                    {c.count}
                  </span>
                </span>
              ))}
            </div>

            {/* Missing Major Campuses (0 Members Yet — Conversation Igniter!) */}
            {unclaimedMajorCampuses.length > 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="thai-safe text-xs font-semibold text-[#0F172A]">
                    {isTh
                      ? "มหาลัยดังที่ยัง 0 คนในสมุดรุ่น"
                      : "Campuses with 0 members yet"}
                  </span>
                  <span className="font-mono tabular-nums text-xs text-[#C5221F]">
                    0 {isTh ? "คน" : "active"}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {unclaimedMajorCampuses.slice(0, 8).map((u) => (
                    <span
                      key={u.abbrEn}
                      className="thai-safe rounded-md border border-dashed border-[#CBD5E1] bg-white px-2 py-0.5 text-xs text-[#475569]"
                    >
                      {isTh ? u.abbrTh : u.abbrEn}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Campus SOS Live Standing */}
            {campusSos ? (
              <div className="rounded-xl border border-[#1A73E8]/25 bg-[#E8F0FE] p-4">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#174EA6]">
                  <span className="thai-safe">{compactMyUni}</span>
                  <span className="font-mono tabular-nums">
                    #{campusSos.rank} · {campusSos.contributors}{" "}
                    {isTh ? "คน" : "active"}
                  </span>
                </div>
                <p className="thai-safe mt-1 text-xs leading-relaxed text-[#174EA6]/90">
                  {campusSos.rank === 1
                    ? isTh
                      ? "ม.ของคุณนำอันดับ #1 อยู่ ชวนเพื่อนม.เดียวกันมาปิดเกมทิ้งห่าง"
                      : "Your campus holds #1 — invite teammates to secure the lead."
                    : isTh
                      ? `ตามอันดับ #1 อยู่ ${campusSos.gapToFirst.toLocaleString()} แต้ม ชวนเพื่อนม.เดียวกันเข้ามาเสริมทัพรับแต้มทันที`
                      : `Trailing #1 by ${campusSos.gapToFirst.toLocaleString()} pts — rally campus teammates now.`}
                </p>
              </div>
            ) : null}
          </div>

          {/* Hidden live text elements targeted declaratively by Invoker Commands (`command="--copy"`) */}
          <div className="sr-only" aria-hidden="true">
            <pre id={campusChallengeCopyId}>{campusChallengeMessage}</pre>
            <pre id={campusSosCopyId}>{campusSosMessage}</pre>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              {...({
                command: "--copy",
                commandfor: campusChallengeCopyId,
              } as Record<string, string>)}
              className="taste-btn thai-safe inline-flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl bg-[#0F172A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B]"
            >
              <span>
                {isTh
                  ? "คัดลอกโพสต์ท้าทายมหาลัยที่ยัง 0 คน"
                  : "Copy 0-member campus challenge"}
              </span>
              {copyFeedback?.id === campusChallengeCopyId && copyFeedback.ok ? (
                <Check className="h-4 w-4 shrink-0 stroke-[1.75]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 shrink-0 stroke-[1.75]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              {...({
                command: "--copy",
                commandfor: campusSosCopyId,
              } as Record<string, string>)}
              className="taste-btn thai-safe inline-flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
            >
              <span>
                {isTh
                  ? `ขอเสริมทัพกลุ่ม ${compactMyUni || "มหาลัยตัวเอง"}`
                  : `Copy ${compactMyUni || "campus"} SOS invite`}
              </span>
              {copyFeedback?.id === campusSosCopyId && copyFeedback.ok ? (
                <Check className="h-4 w-4 shrink-0 stroke-[1.75] text-[#188038]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 shrink-0 stroke-[1.75] text-[#64748B]" aria-hidden="true" />
              )}
            </button>

            <div className="flex min-h-[18px] items-center justify-end">
              <span
                role="status"
                data-visible={
                  copyFeedback?.id === campusChallengeCopyId ||
                  copyFeedback?.id === campusSosCopyId
                    ? "true"
                    : "false"
                }
                className="gsa-copy-tip thai-safe text-xs font-medium text-[#188038]"
              >
                {copyFeedback?.id === campusChallengeCopyId ||
                copyFeedback?.id === campusSosCopyId
                  ? copyFeedback.message
                  : ""}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* STAGE 4: Complete 553-Seat Collectible Album Grid */}
      <section className="flex flex-col gap-5 rounded-3xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="thai-safe text-lg font-semibold text-[#0F172A]">
                {isTh ? "สมุดสะสมรุ่นครบทุกที่นั่ง" : "Complete Batch 2 album"}
              </h2>
              <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
                {isTh
                  ? "แตะที่ช่องเงาเพื่อออกใบประกาศตามหาและส่งลิงก์ให้เจ้าของรหัส"
                  : "Tap any sealed sleeve to generate a wanted poster and invite link."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[210px] flex-1 sm:flex-none">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[1.5] text-[#64748B]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isTh ? "ค้นหาเลข 4 หลัก หรือชื่อ" : "Search 4 digits or name"}
                  className="thai-safe min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1A73E8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter cohort album"
            >
              {(
                [
                  {
                    key: "all" as const,
                    label: isTh ? `ทั้งหมด (${totalCount})` : `All (${totalCount})`,
                  },
                  {
                    key: "locked" as const,
                    label: isTh ? `ยังเป็นเงา (${lockedCount})` : `Sealed (${lockedCount})`,
                  },
                  {
                    key: "unlocked" as const,
                    label: isTh ? `เปิดแล้ว (${unlockedCount})` : `Unlocked (${unlockedCount})`,
                  },
                  ...(mySlotNum
                    ? [
                        {
                          key: "neighbors" as const,
                          label: isTh
                            ? `เลขใกล้คุณ ±8 (${neighborLockedCount})`
                            : `Nearby ±8 (${neighborLockedCount})`,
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
                    className={`thai-safe tabular-nums min-h-[40px] cursor-pointer rounded-xl px-3.5 text-xs font-medium transition-colors ${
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

          {/* Chapter Progress Selector (100 seats per page) */}
          {statusFilter !== "neighbors" ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              <button
                type="button"
                onClick={() => setSelectedChapter("all")}
                className={`thai-safe flex min-h-[48px] cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                  selectedChapter === "all"
                    ? "border-[#1A73E8] bg-[#E8F0FE] text-[#174EA6]"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]"
                }`}
              >
                <span>{isTh ? "ทุกช่วงรหัส" : "All chapters"}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-75">
                  {unlockedCount}/{totalCount}
                </span>
              </button>
              {chapterStats.map((ch) => {
                const active = selectedChapter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChapter(ch.id)}
                    className={`flex min-h-[48px] cursor-pointer flex-col justify-between gap-1.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                      active
                        ? "border-[#1A73E8] bg-[#E8F0FE] text-[#174EA6]"
                        : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-mono tabular-nums text-[11px] font-semibold">
                      <span>{ch.label}</span>
                      <span className="opacity-75">
                        {ch.unlocked}/{ch.total}
                      </span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                      <div
                        className="h-full rounded-full bg-[#1A73E8]"
                        style={{ width: `${Math.max(ch.unlocked > 0 ? 6 : 0, ch.pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-[#1A73E8]/25 bg-[#E8F0FE] px-4 py-3 text-xs text-[#174EA6]">
              <Radar className="h-4 w-4 shrink-0 stroke-[1.75]" aria-hidden="true" />
              <span className="thai-safe">
                {isTh
                  ? `เพื่อนเลขรหัสใกล้กับ ${myGsaId} (±8 ลำดับ) ที่มักลงทะเบียนช่วงเดียวกัน`
                  : `Showing serial neighbors within ±8 of ${myGsaId}.`}
              </span>
            </div>
          )}
        </div>

        {/* Collectible Sleeve Grid */}
        {visibleSlots.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <Users className="h-5 w-5 stroke-[1.5] text-[#64748B]" aria-hidden="true" />
            <p className="thai-safe text-sm font-medium text-[#0F172A]">
              {isTh ? "ไม่พบรหัสที่ตรงกับคำค้นหา" : "No matching cohort slots"}
            </p>
            <p className="thai-safe text-xs text-[#64748B]">
              {isTh
                ? "ลองค้นหาเลข 4 หลักท้าย เช่น 2042 หรือสลับตัวกรอง"
                : "Try searching 4 digits (e.g. 2042) or switching filters."}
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
                      className={`gsa-dex-sleeve group relative flex min-h-[164px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left ${
                        isDeferred ? "gsa-dex-card-deferred" : ""
                      } ${
                        slot.isDailyWanted
                          ? "border-[#FBBC04]/70"
                          : "border-dashed"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-[#64748B]">
                          <StatusDot
                            state={slot.isDailyWanted ? "wanted" : "sealed"}
                          />
                          <span>#{slot.slotNumber}</span>
                        </span>
                        <span
                          className={`font-mono tabular-nums rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                            slot.isDailyWanted
                              ? "bg-[#FEF7E0] text-[#9A4A00]"
                              : "bg-white/80 text-[#475569] group-hover:bg-[#1A73E8] group-hover:text-white"
                          }`}
                        >
                          +
                          {slot.isDailyWanted
                            ? SCOUT_DAILY_BOUNTY_TOTAL
                            : SCOUT_UNLOCK_POINTS}
                        </span>
                      </div>

                      <div className="flex flex-col items-center py-2 text-center">
                        <span className="font-mono tabular-nums text-2xl font-semibold tracking-tight text-[#0F172A]/20 transition-colors group-hover:text-[#1A73E8]/40 dark:text-white/20 dark:group-hover:text-[#60A5FA]/50">
                          {slot.slotNumber}
                        </span>
                        <span className="font-mono tabular-nums mt-1 text-xs font-semibold text-[#0F172A]">
                          {slot.gsaId}
                        </span>
                      </div>

                      <span className="thai-safe block w-full text-center text-[11px] font-medium text-[#64748B] group-hover:text-[#1A73E8]">
                        {isTh ? "ออกใบประกาศตามหา" : "Create wanted card"}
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
                    className={`gsa-dex-unlocked-card relative flex min-h-[164px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left ${
                      isDeferred ? "gsa-dex-card-deferred" : ""
                    } ${
                      isSelf
                        ? "border-[#1A73E8] bg-[#EFF6FF]"
                        : ""
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-[#64748B]">
                        <StatusDot state="unlocked" />
                        <span>#{slot.slotNumber}</span>
                      </span>
                      {isSelf ? (
                        <span className="thai-safe rounded-md bg-[#1A73E8] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          {isTh ? "คุณ" : "You"}
                        </span>
                      ) : slot.discoveredByNickname ? (
                        <span className="thai-safe max-w-[10ch] truncate rounded-md bg-[#FEF7E0] px-1.5 py-0.5 text-[10px] font-medium text-[#9A4A00]">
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
                        <p className="thai-safe truncate text-xs font-semibold text-[#0F172A]">
                          {slot.nickname}
                        </p>
                        {shortUni ? (
                          <p className="thai-safe truncate text-[11px] text-[#64748B]">
                            {shortUni}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <span className="font-mono tabular-nums block w-full text-center text-[11px] text-[#64748B]">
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
                  className="taste-btn thai-safe inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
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

      {/* STAGE 5: Native <dialog> Wanted Poster & Hunt Studio */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        {...({ closedby: "any" } as Record<string, string>)}
        className="gsa-native-dialog m-auto w-[min(94vw,480px)] rounded-3xl border border-[#E2E8F0] bg-white p-0 text-[#0F172A] shadow-2xl"
      >
        {selectedSlot ? (
          <div className="flex flex-col gap-5 p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-mono tabular-nums text-xs text-[#64748B]">
                  <StatusDot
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
                    <span className="font-semibold text-[#1A73E8]">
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
                  className="thai-safe mt-1.5 text-lg font-semibold text-[#0F172A]"
                >
                  {selectedSlot.isUnlocked
                    ? selectedSlot.nickname
                    : isTh
                      ? `ใบประกาศตามหา ${selectedSlot.gsaId}`
                      : `Wanted card · ${selectedSlot.gsaId}`}
                </h1>
              </div>

              <button
                type="button"
                aria-label={isTh ? "ปิดหน้าต่าง" : "Close dialog"}
                onClick={requestCloseDialog}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
              </button>
            </div>

            {selectedSlot.isUnlocked ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-4 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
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
                      <p className="thai-safe truncate text-base font-semibold text-[#0F172A]">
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
                      <p className="thai-safe mt-1.5 text-xs font-medium text-[#174EA6]">
                        {isTh
                          ? `ปลดล็อกเข้าสมุดโดย ${selectedSlot.discoveredByNickname} (${selectedSlot.discoveredByGsaId})`
                          : `Unlocked by ${selectedSlot.discoveredByNickname}`}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/u/${encodeURIComponent(selectedSlot.gsaId)}`}
                    className="taste-btn thai-safe inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1A73E8] px-4 text-sm font-semibold text-white hover:bg-[#1557B0]"
                  >
                    <span>{isTh ? "เปิดโปรไฟล์สาธารณะ" : "View profile"}</span>
                    <ArrowUpRight className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={requestCloseDialog}
                    className="taste-btn thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#0F172A]"
                  >
                    {isTh ? "ปิด" : "Close"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {/* Live Shareable Wanted Poster Preview + 1-Tap PNG Export */}
                <div className="gsa-dex-dossier relative flex flex-col gap-4 rounded-2xl border p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span className="font-mono tabular-nums">
                      GSA BATCH 2 · {unlockedCount}/{totalCount}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#FBBC04]">
                      +
                      {selectedSlot.isDailyWanted
                        ? SCOUT_DAILY_BOUNTY_TOTAL
                        : SCOUT_UNLOCK_POINTS}{" "}
                      pts
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-dashed border-white/25 bg-white/5 text-slate-300">
                      <User className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-mono tabular-nums text-2xl font-semibold text-white">
                        {selectedSlot.gsaId}
                      </p>
                      <p className="thai-safe mt-0.5 text-xs text-slate-400">
                        {isTh
                          ? `ประกาศตามหาโดย ${profile.nickname || "คุณ"}${
                              compactMyUni ? ` · ${compactMyUni}` : ""
                            }`
                          : `Searched by ${profile.nickname || "you"}`}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isExportingPoster}
                      onClick={() =>
                        void handleExportWantedPoster(selectedSlot, false)
                      }
                      className="thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FBBC04] px-3 text-xs font-semibold text-[#1F1604] transition-colors hover:bg-[#F5B400] disabled:opacity-50"
                    >
                      <Download className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                      <span>
                        {isExportingPoster
                          ? isTh
                            ? "กำลังสร้างรูป..."
                            : "Rendering..."
                          : isTh
                            ? "บันทึกรูปส่ง LINE"
                            : "Save PNG poster"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isExportingPoster}
                      onClick={() =>
                        void handleExportWantedPoster(selectedSlot, true)
                      }
                      className="thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-medium text-white transition-colors hover:bg-white/15 disabled:opacity-50"
                    >
                      <Share2 className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                      <span>{isTh ? "แชร์รูปการ์ด" : "Share poster"}</span>
                    </button>
                  </div>
                </div>

                {/* Viral Copy Templates + Declarative Copy Command */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="thai-safe text-xs font-medium text-[#475569]">
                      {isTh ? "ข้อความชวนพร้อมลิงก์" : "Invite message"}
                    </span>
                    <div className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                      {(
                        [
                          { id: "group" as const, label: isTh ? "กลุ่มรุ่น" : "OpenChat" },
                          { id: "dm" as const, label: isTh ? "ทัก DM" : "DM" },
                          { id: "campus" as const, label: isTh ? "เสริมทัพม." : "Campus" },
                        ]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setInviteTone(opt.id)}
                          className={`thai-safe min-h-[30px] cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors ${
                            inviteTone === opt.id
                              ? "bg-white text-[#0F172A] shadow-xs"
                              : "text-[#475569] hover:text-[#0F172A]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    id={modalCopySourceId}
                    className="thai-safe rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs leading-relaxed text-[#0F172A] break-words whitespace-pre-wrap"
                  >
                    {buildHuntMessage(
                      selectedSlot.gsaId,
                      selectedSlot.isDailyWanted,
                      inviteTone,
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      autoFocus
                      {...({
                        command: "--copy",
                        commandfor: modalCopySourceId,
                      } as Record<string, string>)}
                      className="taste-btn thai-safe inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1A73E8] px-4 text-sm font-semibold text-white hover:bg-[#1557B0]"
                    >
                      {copyFeedback?.id === modalCopySourceId && copyFeedback.ok ? (
                        <Check className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
                      )}
                      <span>
                        {isTh ? "คัดลอกข้อความพร้อมลิงก์" : "Copy message & link"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void performCopyText(
                          buildHuntUrl(selectedSlot.gsaId),
                          `link:${selectedSlot.gsaId}`,
                          isTh
                            ? `คัดลอกลิงก์ ${selectedSlot.gsaId} แล้ว`
                            : `Copied link for ${selectedSlot.gsaId}`,
                        )
                      }
                      className="taste-btn thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-4 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      <span>{isTh ? "เฉพาะลิงก์" : "Link only"}</span>
                    </button>
                  </div>

                  {/* Accessible live feedback region kept outside button, toggled via opacity */}
                  <div className="flex min-h-[18px] items-center justify-center">
                    <span
                      role="status"
                      data-visible={
                        copyFeedback?.id === modalCopySourceId ||
                        copyFeedback?.id === `link:${selectedSlot.gsaId}`
                          ? "true"
                          : "false"
                      }
                      className="gsa-copy-tip thai-safe text-xs font-medium text-[#188038]"
                    >
                      {copyFeedback?.id === modalCopySourceId ||
                      copyFeedback?.id === `link:${selectedSlot.gsaId}`
                        ? copyFeedback.message
                        : ""}
                    </span>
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
