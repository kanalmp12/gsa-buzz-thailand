"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { M3eShape, type ShapeName } from "@m3e/react/shape";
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
  Target,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  getSegPos,
  M3eShapeMedallion,
} from "@/components/profile/M3eExpressivePrimitives";
import { FrameFlairBadge, UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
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

const ROULETTE_SHAPES: ShapeName[] = [
  "sunny",
  "12-sided-cookie",
  "soft-burst",
  "8-leaf-clover",
];

const COHORT_STRETCH_GOALS = [
  {
    target: 100,
    rewardTh: "กรอบ Century + 20 Honey ทุกคน",
    rewardEn: "Century frame + 20 Honey for all",
  },
  {
    target: 200,
    rewardTh: "แต้ม x2 ตลอดสุดสัปดาห์",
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
        className="inline-block h-2 w-2 shrink-0 rounded-full bg-secondary"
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
      className="inline-block h-2 w-2 shrink-0 rounded-full bg-on-surface-variant/35"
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
  const [rollShapeStep, setRollShapeStep] = useState(0);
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

  // Mechanical Mystery Target Roulette — rolls real sealed codes + M3E shape morphing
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
        setRollShapeStep((s) => s + 1);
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
  const rouletteShape: ShapeName = isRolling
    ? ROULETTE_SHAPES[rollShapeStep % ROULETTE_SHAPES.length]
    : featuredTargetSlot?.isDailyWanted
      ? "12-sided-cookie"
      : "6-sided-cookie";

  const recentFeedSlice = recentUnlocks.slice(0, 6);
  const topScoutsSlice = topScouts.slice(0, 6);

  return (
    <div className="flex flex-col gap-6 pb-14 sm:gap-8">
      {/* =================================================================
          STAGE 1: M3 Expressive Hero + Interactive Target Roulette
         ================================================================= */}
      <section className="gsa-dex-hero-enter gsa-dex-stage relative overflow-hidden rounded-[32px] bg-surface-container-lowest p-5 sm:p-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Left Column */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            {/* Live Cohort Face Stack + Tonal Seat Pill */}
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
                      className="ring-2 ring-surface-container-lowest"
                    />
                  ))}
                </div>
              ) : null}
              <span className="thai-safe tabular-nums inline-flex items-center gap-2 rounded-full bg-surface-container-low px-3.5 py-1.5 text-xs font-bold text-on-surface-variant">
                <span>
                  {unlockedCount.toLocaleString()}/{totalCount.toLocaleString()}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isTh
                    ? `เหลือ ${lockedCount.toLocaleString()} ที่นั่ง`
                    : `${lockedCount.toLocaleString()} seats left`}
                </span>
              </span>
            </div>

            {/* Expressive Medallion + Display Headline */}
            <div className="flex items-start gap-4">
              <M3eShapeMedallion
                shape="12-sided-cookie"
                hoverShape="very-sunny"
                size={52}
                containerColor="#FBBC04"
                color="#2B1D00"
              >
                <Radar className="h-6 w-6 stroke-[2]" aria-hidden="true" />
              </M3eShapeMedallion>

              <div className="min-w-0 flex-1">
                <h1 className="thai-safe text-2xl font-extrabold leading-[1.15] text-on-surface sm:text-4xl">
                  {isTh
                    ? `ตามหาอีก ${lockedCount.toLocaleString()} คนในรุ่นให้ครบสมุด`
                    : `Find the remaining ${lockedCount.toLocaleString()} Batch 2 peers`}
                </h1>
                <p className="thai-safe mt-2 max-w-xl text-sm font-medium text-on-surface-variant">
                  {isTh
                    ? `เพื่อนเปิดช่องผ่านลิงก์คุณ รับทันที +${SCOUT_UNLOCK_POINTS} แต้มถาวรทั้งคุณและมหาลัย`
                    : `Earn +${SCOUT_UNLOCK_POINTS} permanent league & campus points for every peer who joins via your link.`}
                </p>
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleRollMysteryTarget(true)}
                disabled={lockedCount === 0}
                className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full px-6 text-sm font-bold shadow-xs disabled:opacity-50"
              >
                <Shuffle className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                <span>
                  {isTh ? "สุ่มรหัสตามหาเลย" : "Roll mystery target"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleShareDexStory}
                className="m3e-morph-pill thai-safe inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-surface-container-low px-5 text-sm font-bold text-on-surface hover:bg-surface-container"
              >
                <Share2
                  className="h-4 w-4 stroke-[2] text-on-surface-variant"
                  aria-hidden="true"
                />
                <span>
                  {isTh ? "แชร์ยอดรุ่นลงสตอรี่" : "Share to Story"}
                </span>
              </button>
            </div>

            {/* Cohort Progress + M3E Wavy Progress + 3 Tonal Stretch Goal Tiles */}
            <div className="flex flex-col gap-3 rounded-[24px] bg-surface-container-low p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="thai-safe text-xs font-bold text-on-surface">
                  {isTh
                    ? `เป้าปลดล็อกทั้งรุ่น · ถัดไป ${nextMilestone} คน`
                    : `Cohort stretch goals · Next ${nextMilestone}`}
                </span>
                <span className="tabular-nums rounded-full bg-surface-container-lowest px-2.5 py-0.5 text-xs font-bold text-on-surface-variant">
                  {unlockedCount}/{nextMilestone} ({totalPct}%)
                </span>
              </div>

              <M3eLinearProgressIndicator
                mode="determinate"
                variant="wavy"
                value={unlockedCount}
                max={Math.max(1, nextMilestone)}
                className="progress-indicator-primary w-full"
                aria-label={`${unlockedCount} / ${nextMilestone}`}
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {COHORT_STRETCH_GOALS.map((goal) => {
                  const reached = unlockedCount >= goal.target;
                  return (
                    <div
                      key={goal.target}
                      className={`flex flex-col gap-1 rounded-[18px] px-3.5 py-2.5 ${
                        reached
                          ? "bg-secondary-container text-on-secondary-container"
                          : "bg-surface-container-lowest text-on-surface"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="tabular-nums text-xs font-extrabold">
                          {goal.target} {isTh ? "คน" : "seats"}
                        </span>
                        <StatusDot state={reached ? "unlocked" : "sealed"} />
                      </div>
                      <p className="thai-safe text-xs opacity-80">
                        {isTh ? goal.rewardTh : goal.rewardEn}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Inverse Surface Roulette Dossier + 2 Bento Tiles */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            {featuredTargetSlot ? (
              <div className="gsa-dex-dossier relative flex flex-col justify-between gap-5 overflow-hidden rounded-[28px] bg-inverse-surface p-6 text-inverse-on-surface">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-inverse-on-surface/80">
                    <StatusDot
                      state={
                        featuredTargetSlot.isDailyWanted ? "wanted" : "sealed"
                      }
                    />
                    <span className="thai-safe">
                      {featuredTargetSlot.isDailyWanted
                        ? isTh
                          ? "เป้ารายวันวันนี้"
                          : "Today's wanted"
                        : isTh
                          ? "เป้าหมายที่สุ่มได้"
                          : "Active target"}
                    </span>
                  </span>
                  <span className="tabular-nums rounded-full bg-[#FBBC04] px-2.5 py-0.5 text-xs font-extrabold text-[#2B1D00]">
                    +
                    {featuredTargetSlot.isDailyWanted
                      ? SCOUT_DAILY_BOUNTY_TOTAL
                      : SCOUT_UNLOCK_POINTS}{" "}
                    pts
                  </span>
                </div>

                <div className="flex flex-col items-center py-2 text-center">
                  <span
                    className="m3e-shape-host relative inline-flex shrink-0 items-center justify-center"
                    style={{ width: "76px", height: "76px" }}
                    aria-hidden="true"
                  >
                    <M3eShape
                      name={rouletteShape}
                      className="block h-full w-full"
                      style={
                        {
                          "--m3e-shape-size": "76px",
                          "--m3e-shape-container-color": "#FBBC04",
                          color: "#2B1D00",
                        } as CSSProperties
                      }
                    >
                      <span
                        className="absolute inset-0 flex items-center justify-center"
                        style={{ color: "#2B1D00" }}
                      >
                        <User className="h-7 w-7 stroke-[2]" aria-hidden="true" />
                      </span>
                    </M3eShape>
                  </span>

                  <p className="font-mono tabular-nums mt-3 text-3xl font-extrabold tracking-wide text-inverse-on-surface">
                    {featuredTargetSlot.gsaId}
                  </p>
                  <p className="thai-safe mt-1 text-xs font-medium text-inverse-on-surface/75">
                    {isRolling
                      ? isTh
                        ? "กำลังสุ่มรหัสที่ยังว่าง..."
                        : "Rolling sealed seats..."
                      : isTh
                        ? "สร้างใบประกาศตามหาลงกลุ่มรุ่นได้เลย"
                        : "Drop this wanted card in OpenChat"}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setInviteTone("group");
                      setSelectedSlot(featuredTargetSlot);
                    }}
                    className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold shadow-xs"
                  >
                    <span>{isTh ? "เปิดใบประกาศ" : "Open poster"}</span>
                    <ArrowUpRight className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRollMysteryTarget(false)}
                    disabled={isRolling || lockedCount <= 1}
                    className="m3e-morph-pill thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-inverse-on-surface/12 px-4 text-xs font-bold text-inverse-on-surface hover:bg-inverse-on-surface/20 disabled:opacity-45"
                  >
                    <Shuffle className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                    <span>{isTh ? "สุ่มรหัสอื่น" : "Roll again"}</span>
                  </button>
                </div>
              </div>
            ) : null}

            {/* 2 Companion Bento Tiles */}
            <div className="grid grid-cols-2 gap-3">
              {latestUnlock ? (
                <button
                  type="button"
                  onClick={() => {
                    const matched = slotById.get(latestUnlock.gsaId);
                    if (matched) setSelectedSlot(matched);
                  }}
                  className="m3e-morph-tile flex min-h-[104px] cursor-pointer flex-col justify-between rounded-[24px] bg-surface-container-low p-4 text-left hover:bg-surface-container"
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-bold text-on-surface-variant">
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
                      <p className="thai-safe truncate text-xs font-bold text-on-surface">
                        {latestUnlock.nickname}
                      </p>
                      <p className="font-mono tabular-nums truncate text-[11px] text-on-surface-variant">
                        {latestUnlock.gsaId}
                      </p>
                    </div>
                  </div>
                </button>
              ) : null}

              <div className="flex min-h-[104px] flex-col justify-between rounded-[24px] bg-primary-container/65 p-4 text-on-primary-container">
                <span className="thai-safe text-xs font-bold">
                  {isTh ? "คะแนนตามหารุ่น" : "Your scout score"}
                </span>
                <div className="mt-2">
                  <p className="font-mono tabular-nums text-2xl font-extrabold">
                    +{myScoutPoints.toLocaleString()}
                  </p>
                  <p className="thai-safe text-[11px] font-medium opacity-80">
                    {isTh
                      ? `ชวนตรง ${myRecruitCount} คน${
                          myChainSecondGenCount > 0
                            ? ` · ต่อ ${myChainSecondGenCount}`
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
      </section>

      {/* =================================================================
          STAGE 2: Today's 3 Shared Daily Wanted (+50 pts)
         ================================================================= */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-3">
            <M3eShapeMedallion
              shape="sunny"
              size={36}
              containerColor="#FBBC04"
              color="#2B1D00"
            >
              <Target className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
            </M3eShapeMedallion>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="thai-safe text-lg font-extrabold text-on-surface">
                {isTh ? "เป้ารายวันวันนี้" : "Today's 3 wanted codes"}
              </h2>
              <span className="tabular-nums rounded-full bg-[#FBBC04] px-2.5 py-0.5 text-xs font-extrabold text-[#2B1D00]">
                +{SCOUT_DAILY_BOUNTY_TOTAL} pts
              </span>
            </div>
          </div>
          <span className="font-mono tabular-nums rounded-full bg-surface-container-low px-3 py-1 text-xs font-bold text-on-surface-variant">
            {bangkokDate}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {dailyWantedSlots.map((slot) => {
            if (slot.isUnlocked) {
              return (
                <button
                  key={slot.gsaId}
                  type="button"
                  onClick={() => setSelectedSlot(slot)}
                  className="m3e-morph-tile flex min-h-[144px] cursor-pointer flex-col justify-between rounded-[26px] bg-secondary-container/75 p-5 text-left text-on-secondary-container hover:bg-secondary-container"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs font-bold">
                      <StatusDot state="unlocked" />
                      <span>{slot.gsaId}</span>
                    </span>
                    <span className="thai-safe rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-bold text-on-secondary">
                      {isTh ? "เจอแล้ว" : "Found"}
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
                      <p className="thai-safe truncate text-sm font-bold">
                        {slot.nickname}
                      </p>
                      <p className="thai-safe truncate text-xs opacity-80">
                        {slot.discoveredByNickname
                          ? isTh
                            ? `โดย ${slot.discoveredByNickname}`
                            : `By ${slot.discoveredByNickname}`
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
                className="m3e-morph-tile flex min-h-[144px] cursor-pointer flex-col justify-between rounded-[26px] bg-surface-container-lowest p-5 text-left ring-inset ring-2 ring-[#FBBC04] hover:bg-surface-container-low"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-mono tabular-nums text-xs font-bold text-on-surface-variant">
                    <StatusDot state="wanted" />
                    <span>#{slot.slotNumber}</span>
                  </span>
                  <span className="tabular-nums rounded-full bg-honey-container px-2.5 py-0.5 text-xs font-extrabold text-on-honey-container">
                    +{SCOUT_DAILY_BOUNTY_TOTAL} pts
                  </span>
                </div>

                <div className="my-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono tabular-nums text-xl font-extrabold text-on-surface">
                      {slot.gsaId}
                    </p>
                    <p className="thai-safe mt-0.5 text-xs font-medium text-on-surface-variant">
                      {isTh ? "ยังไม่เปิดช่อง" : "Identity sealed"}
                    </p>
                  </div>
                  <M3eShapeMedallion
                    shape="12-sided-cookie"
                    size={42}
                    containerColor="#FBBC04"
                    color="#2B1D00"
                  >
                    <User className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                  </M3eShapeMedallion>
                </div>

                <div className="flex items-center justify-between text-xs font-bold text-primary">
                  <span className="thai-safe">
                    {isTh ? "เปิดใบประกาศ & ลิงก์" : "Create wanted card"}
                  </span>
                  <ArrowUpRight className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* =================================================================
          STAGE 3: Split Bento — Live Feed / Top Scouts + Campus Roll Call
         ================================================================= */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left (7 cols): Live Discovery Feed, Top Scouts & Recruitment Chain */}
        <div className="flex flex-col gap-4 rounded-[28px] bg-surface-container-lowest p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="thai-safe text-base font-extrabold text-on-surface">
              {isTh ? "ความเคลื่อนไหวรุ่น" : "Live cohort feed"}
            </h2>

            <div
              className="flex items-center gap-1 rounded-full bg-surface-container p-1"
              role="tablist"
              aria-label="Discovery view"
            >
              <button
                type="button"
                role="tab"
                aria-selected={feedTab === "recent"}
                onClick={() => setFeedTab("recent")}
                className={`m3e-morph-pill thai-safe min-h-[36px] cursor-pointer rounded-full px-3.5 text-xs font-bold ${
                  feedTab === "recent"
                    ? "bg-[#FBBC04] text-[#2B1D00] shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {isTh ? "เปิดช่องล่าสุด" : "Recent unlocks"}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={feedTab === "scouts"}
                onClick={() => setFeedTab("scouts")}
                className={`m3e-morph-pill thai-safe min-h-[36px] cursor-pointer rounded-full px-3.5 text-xs font-bold ${
                  feedTab === "scouts"
                    ? "bg-[#FBBC04] text-[#2B1D00] shadow-xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {isTh ? `ยอดนักตามหา (${topScouts.length})` : `Top scouts (${topScouts.length})`}
              </button>
            </div>
          </div>

          {/* Personal Chain Ripple Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-surface-container-low px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <M3eShapeMedallion
                shape="4-leaf-clover"
                size={38}
                containerColor="#FBBC04"
                color="#2B1D00"
              >
                <GitBranch className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <div className="min-w-0">
                <p className="thai-safe text-xs font-bold text-on-surface">
                  {myDirectRecruits.length > 0
                    ? isTh
                      ? `สายชวนของคุณ: ตรง ${myDirectRecruits.length} · ต่อ ${myChainSecondGenCount}`
                      : `Your chain: ${myDirectRecruits.length} direct · ${myChainSecondGenCount} gen-2`
                    : isTh
                      ? "สายชวน 0/2 สู่กรอบ Squad Recruiter"
                      : "0/2 recruits for Squad Recruiter frame"}
                </p>
                <p className="thai-safe mt-0.5 truncate text-xs text-on-surface-variant">
                  {myDirectRecruits.length > 0
                    ? myDirectRecruits.map((r) => r.nickname).slice(0, 4).join(", ")
                    : isTh
                      ? "ส่งลิงก์หรือสุ่มรหัสให้เพื่อนเข้าสมุดรุ่น"
                      : "Share a wanted link to start your chain"}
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
                    className="ring-2 ring-surface-container-low"
                  />
                ))}
              </div>
            ) : null}
          </div>

          {/* Segmented Tab Panels */}
          {feedTab === "recent" ? (
            <ul className="flex flex-col gap-[3px]" role="list">
              {recentFeedSlice.map((item, idx) => {
                const shortUni =
                  formatUniversityCompact(item.university, locale) ||
                  item.university;
                return (
                  <li key={item.gsaId}>
                    <button
                      type="button"
                      data-seg-pos={getSegPos(idx, recentFeedSlice.length)}
                      data-seg-interactive="true"
                      onClick={() => {
                        const matched = slotById.get(item.gsaId);
                        if (matched) setSelectedSlot(matched);
                      }}
                      className="m3e-segmented-tile flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 bg-surface-container-low px-4 py-2.5 text-left hover:bg-surface-container"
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
                            <span className="thai-safe truncate text-sm font-bold text-on-surface">
                              {item.nickname}
                            </span>
                            <span className="font-mono tabular-nums text-xs text-on-surface-variant">
                              {item.gsaId}
                            </span>
                          </div>
                          <p className="thai-safe truncate text-xs text-on-surface-variant">
                            {shortUni}
                            {item.discoveredByNickname
                              ? isTh
                                ? ` · โดย ${item.discoveredByNickname}`
                                : ` · by ${item.discoveredByNickname}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      {item.discoveredByNickname ? (
                        <span className="tabular-nums shrink-0 rounded-full bg-honey-container px-2.5 py-0.5 text-xs font-bold text-on-honey-container">
                          +{item.isBountyUnlock ? SCOUT_DAILY_BOUNTY_TOTAL : SCOUT_UNLOCK_POINTS}
                        </span>
                      ) : (
                        <span className="thai-safe shrink-0 rounded-full bg-surface-container-lowest px-2.5 py-0.5 text-xs font-medium text-on-surface-variant">
                          {isTh ? "เปิดแล้ว" : "Joined"}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : topScoutsSlice.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-[22px] bg-surface-container-low px-4 py-8 text-center">
              <Trophy className="h-5 w-5 stroke-[1.75] text-on-surface-variant" aria-hidden="true" />
              <p className="thai-safe text-sm font-bold text-on-surface">
                {isTh ? "อันดับ #1 ยอดนักตามหายังว่าง" : "#1 Top Scout spot is open"}
              </p>
              <p className="thai-safe max-w-sm text-xs text-on-surface-variant">
                {isTh
                  ? "ชวนเพื่อน 1 คนผ่านลิงก์ของคุณเพื่อขึ้นนำตาราง"
                  : "Recruit 1 peer via your link to take #1."}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-[3px]" role="list">
              {topScoutsSlice.map((s, idx) => {
                const isMe = s.uid === profile.uid;
                return (
                  <li
                    key={s.uid}
                    data-seg-pos={getSegPos(idx, topScoutsSlice.length)}
                    className={`m3e-segmented-tile flex min-h-[60px] items-center justify-between gap-3 px-4 py-2.5 ${
                      isMe
                        ? "bg-primary-container/70 text-on-primary-container"
                        : "bg-surface-container-low text-on-surface"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono tabular-nums w-6 text-xs font-extrabold opacity-75">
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
                        <p className="thai-safe truncate text-sm font-bold">
                          {s.nickname}
                        </p>
                        <p className="thai-safe truncate text-xs opacity-75">
                          {formatUniversityCompact(s.university, locale) ||
                            s.university}
                        </p>
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 rounded-full bg-[#FBBC04] px-2.5 py-0.5 text-xs font-extrabold text-[#2B1D00]">
                      {s.recruitCount} · +{s.pointsEarned}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right (5 cols): Campus Roll Call & 0-Member Callout */}
        <div className="flex flex-col justify-between gap-5 rounded-[28px] bg-surface-container-lowest p-5 sm:p-6 lg:col-span-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <M3eShapeMedallion
                  shape="6-sided-cookie"
                  size={36}
                  containerColor="var(--md-sys-color-primary-container)"
                  color="var(--md-sys-color-on-primary-container)"
                >
                  <Building2 className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                </M3eShapeMedallion>
                <div>
                  <h2 className="thai-safe text-base font-extrabold text-on-surface">
                    {isTh ? "เช็คชื่อมหาลัย" : "Campus roll call"}
                  </h2>
                  <p className="thai-safe text-xs font-medium text-on-surface-variant">
                    {isTh
                      ? `${activeCampuses.length} สถาบันที่เปิดตี้แล้ว`
                      : `${activeCampuses.length} active campuses`}
                  </p>
                </div>
              </div>
            </div>

            {/* Active Campuses Chip Cloud */}
            <div className="flex flex-wrap gap-1.5">
              {activeCampuses.slice(0, 8).map((c) => (
                <span
                  key={c.label}
                  className="thai-safe inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 text-xs font-bold text-on-surface"
                >
                  <span>{c.abbr}</span>
                  <span className="tabular-nums rounded-full bg-surface-container-lowest px-1.5 py-0.2 text-[11px] font-extrabold text-primary">
                    {c.count}
                  </span>
                </span>
              ))}
            </div>

            {/* Missing Major Campuses (0 Members Yet) */}
            {unclaimedMajorCampuses.length > 0 ? (
              <div className="rounded-[22px] bg-surface-container-low p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="thai-safe text-xs font-bold text-on-surface">
                    {isTh ? "มหาลัยที่ยัง 0 คน" : "0-member campuses"}
                  </span>
                  <span className="tabular-nums rounded-full bg-error-container px-2.5 py-0.5 text-[11px] font-bold text-on-error-container">
                    0 {isTh ? "คน" : "active"}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {unclaimedMajorCampuses.slice(0, 8).map((u) => (
                    <span
                      key={u.abbrEn}
                      className="thai-safe rounded-full bg-surface-container-lowest px-2.5 py-1 text-xs font-medium text-on-surface-variant"
                    >
                      {isTh ? u.abbrTh : u.abbrEn}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Campus SOS Live Standing */}
            {campusSos ? (
              <div className="rounded-[22px] bg-primary-container/65 p-4 text-on-primary-container">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="thai-safe">{compactMyUni}</span>
                  <span className="font-mono tabular-nums">
                    #{campusSos.rank} · {campusSos.contributors}{" "}
                    {isTh ? "คน" : "active"}
                  </span>
                </div>
                <p className="thai-safe mt-1 text-xs font-medium opacity-85">
                  {campusSos.rank === 1
                    ? isTh
                      ? "ม.ของคุณนำอันดับ #1 ชวนเพื่อนมาเพิ่มระยะห่างได้เลย"
                      : "Holding #1 — invite campus peers to extend the lead."
                    : isTh
                      ? `ตามอันดับ #1 อยู่ ${campusSos.gapToFirst.toLocaleString()} แต้ม ชวนเพื่อนมหาลัยมาเสริมทัพ`
                      : `Trailing #1 by ${campusSos.gapToFirst.toLocaleString()} pts — rally campus teammates.`}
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
              className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-full px-5 text-xs font-bold shadow-xs"
            >
              <span>
                {isTh
                  ? "คัดลอกโพสต์ท้าทายมหาลัย 0 คน"
                  : "Copy 0-member campus challenge"}
              </span>
              {copyFeedback?.id === campusChallengeCopyId && copyFeedback.ok ? (
                <Check className="h-4 w-4 shrink-0 stroke-[2.2]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              {...({
                command: "--copy",
                commandfor: campusSosCopyId,
              } as Record<string, string>)}
              className="m3e-morph-pill thai-safe inline-flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-full bg-surface-container-low px-5 text-xs font-bold text-on-surface hover:bg-surface-container"
            >
              <span>
                {isTh
                  ? `คัดลอกชวนเพื่อน ${compactMyUni || "มหาลัย"}`
                  : `Copy ${compactMyUni || "campus"} invite`}
              </span>
              {copyFeedback?.id === campusSosCopyId && copyFeedback.ok ? (
                <Check
                  className="h-4 w-4 shrink-0 stroke-[2.2] text-secondary"
                  aria-hidden="true"
                />
              ) : (
                <Copy
                  className="h-4 w-4 shrink-0 stroke-[2] text-on-surface-variant"
                  aria-hidden="true"
                />
              )}
            </button>

            <div className="flex min-h-[18px] items-center justify-end px-1">
              <span
                role="status"
                data-visible={
                  copyFeedback?.id === campusChallengeCopyId ||
                  copyFeedback?.id === campusSosCopyId
                    ? "true"
                    : "false"
                }
                className="gsa-copy-tip thai-safe text-xs font-bold text-secondary"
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

      {/* =================================================================
          STAGE 4: Complete Batch 2 Collector Album
         ================================================================= */}
      <section className="flex flex-col gap-5 rounded-[32px] bg-surface-container-lowest p-5 sm:p-6">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="thai-safe text-lg font-extrabold text-on-surface">
                {isTh ? "สมุดสะสมรุ่นครบทุกที่นั่ง" : "Complete Batch 2 album"}
              </h2>
              <p className="thai-safe mt-0.5 text-xs font-medium text-on-surface-variant">
                {isTh
                  ? "แตะที่ช่องเงาเพื่อออกใบประกาศและลิงก์ตามหา"
                  : "Tap any sealed card to create a wanted poster & link."}
              </p>
            </div>

            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[2] text-on-surface-variant"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isTh ? "ค้นหาเลข 4 หลัก หรือชื่อ" : "Search 4 digits or name"}
                className="thai-safe min-h-[48px] w-full rounded-full bg-surface-container-low pl-10 pr-4 text-sm text-on-surface outline-none transition-colors placeholder:text-disabled-content focus:bg-surface-container-lowest focus:ring-inset focus:ring-2 focus:ring-[#FBBC04]"
              />
            </div>
          </div>

          {/* Single-row scrollable M3E Filter Pills */}
          <div
            className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1"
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
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`m3e-morph-pill thai-safe tabular-nums shrink-0 whitespace-nowrap min-h-[42px] cursor-pointer rounded-full px-4 text-xs font-bold ${
                    active
                      ? "bg-[#FBBC04] text-[#2B1D00] shadow-xs"
                      : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Chapter Progress Selector (100 seats per page) */}
          {statusFilter !== "neighbors" ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              <button
                type="button"
                onClick={() => setSelectedChapter("all")}
                className={`m3e-morph-tile thai-safe flex min-h-[52px] cursor-pointer flex-col justify-center rounded-[18px] px-3.5 py-2 text-left text-xs font-bold ${
                  selectedChapter === "all"
                    ? "bg-primary-container text-on-primary-container ring-inset ring-2 ring-[#FBBC04]"
                    : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
              >
                <span>{isTh ? "ทุกช่วงรหัส" : "All chapters"}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-80">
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
                    className={`m3e-morph-tile flex min-h-[52px] cursor-pointer flex-col justify-between gap-1.5 rounded-[18px] px-3.5 py-2 text-left ${
                      active
                        ? "bg-primary-container text-on-primary-container ring-inset ring-2 ring-[#FBBC04]"
                        : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-mono tabular-nums text-[11px] font-bold">
                      <span>{ch.label}</span>
                      <span className="opacity-80">
                        {ch.unlocked}/{ch.total}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-on-surface/12">
                      <div
                        className="h-full rounded-full bg-[#FBBC04]"
                        style={{ width: `${Math.max(ch.unlocked > 0 ? 6 : 0, ch.pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-[20px] bg-primary-container/65 px-4 py-3 text-xs font-bold text-on-primary-container">
              <Radar className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
              <span className="thai-safe">
                {isTh
                  ? `เพื่อนเลขรหัสใกล้กับ ${myGsaId} (±8 ลำดับ) ที่มักลงทะเบียนช่วงเดียวกัน`
                  : `Showing serial neighbors within ±8 of ${myGsaId}.`}
              </span>
            </div>
          )}
        </div>

        {/* Collectible Sleeve Grid (lightweight M3E tiles + content-visibility) */}
        {visibleSlots.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <Users className="h-6 w-6 stroke-[1.75] text-on-surface-variant" aria-hidden="true" />
            <p className="thai-safe text-sm font-bold text-on-surface">
              {isTh ? "ไม่พบรหัสที่ตรงกับคำค้นหา" : "No matching cohort slots"}
            </p>
            <p className="thai-safe text-xs text-on-surface-variant">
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
                      className={`gsa-dex-sleeve m3e-morph-tile group relative flex min-h-[164px] cursor-pointer flex-col justify-between overflow-hidden rounded-[24px] p-4 text-left ${
                        isDeferred ? "gsa-dex-card-deferred" : ""
                      } ${
                        slot.isDailyWanted
                          ? "ring-inset ring-2 ring-[#FBBC04]"
                          : ""
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-bold text-on-surface-variant">
                          <StatusDot
                            state={slot.isDailyWanted ? "wanted" : "sealed"}
                          />
                          <span>#{slot.slotNumber}</span>
                        </span>
                        <span
                          className={`tabular-nums rounded-full px-2 py-0.5 text-[11px] font-extrabold transition-colors ${
                            slot.isDailyWanted
                              ? "bg-[#FBBC04] text-[#2B1D00]"
                              : "bg-surface-container-lowest text-on-surface-variant group-hover:bg-[#FBBC04] group-hover:text-[#2B1D00]"
                          }`}
                        >
                          +
                          {slot.isDailyWanted
                            ? SCOUT_DAILY_BOUNTY_TOTAL
                            : SCOUT_UNLOCK_POINTS}
                        </span>
                      </div>

                      <div className="flex flex-col items-center py-2 text-center">
                        <span className="font-mono tabular-nums text-2xl font-extrabold tracking-tight text-on-surface/22 transition-colors group-hover:text-primary">
                          {slot.slotNumber}
                        </span>
                        <span className="font-mono tabular-nums mt-1 text-xs font-bold text-on-surface">
                          {slot.gsaId}
                        </span>
                      </div>

                      <span className="thai-safe block w-full text-center text-[11px] font-bold text-on-surface-variant group-hover:text-primary">
                        {isTh ? "ออกใบประกาศ" : "Wanted card"}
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
                    className={`gsa-dex-unlocked-card m3e-morph-tile relative flex min-h-[164px] cursor-pointer flex-col justify-between overflow-hidden rounded-[24px] p-4 text-left shadow-xs ${
                      isDeferred ? "gsa-dex-card-deferred" : ""
                    } ${
                      isSelf
                        ? "bg-primary-container/55 ring-inset ring-2 ring-[#FBBC04]"
                        : ""
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-bold text-on-surface-variant">
                        <StatusDot state="unlocked" />
                        <span>#{slot.slotNumber}</span>
                      </span>
                      {isSelf ? (
                        <span className="thai-safe rounded-full bg-[#FBBC04] px-2 py-0.5 text-[10px] font-extrabold text-[#2B1D00]">
                          {isTh ? "คุณ" : "You"}
                        </span>
                      ) : slot.discoveredByNickname ? (
                        <span className="thai-safe max-w-[10ch] truncate rounded-full bg-honey-container px-2 py-0.5 text-[10px] font-bold text-on-honey-container">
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
                        <p className="thai-safe truncate text-xs font-bold text-on-surface">
                          {slot.nickname}
                        </p>
                        {shortUni ? (
                          <p className="thai-safe truncate text-[11px] text-on-surface-variant">
                            {shortUni}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <span className="font-mono tabular-nums block w-full text-center text-[11px] font-medium text-on-surface-variant">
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
                  className="m3e-morph-pill thai-safe inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-full bg-surface-container-low px-6 text-xs font-bold text-on-surface hover:bg-surface-container"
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

      {/* =================================================================
          STAGE 5: Native <dialog> Wanted Poster & Hunt Studio
         ================================================================= */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        {...({ closedby: "any" } as Record<string, string>)}
        className="gsa-native-dialog m-auto w-[min(94vw,480px)] rounded-[32px] bg-surface-container-lowest p-0 text-on-surface shadow-2xl"
      >
        {selectedSlot ? (
          <div className="flex flex-col gap-5 p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 font-mono tabular-nums text-xs font-bold text-on-surface-variant">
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
                    <span className="rounded-full bg-honey-container px-2 py-0.5 text-[11px] font-extrabold text-on-honey-container">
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
                  className="thai-safe mt-1.5 text-lg font-extrabold text-on-surface"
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
                className="m3e-morph-pill flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
              >
                <X className="h-4 w-4 stroke-[2.1]" aria-hidden="true" />
              </button>
            </div>

            {selectedSlot.isUnlocked ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-4 rounded-[24px] bg-surface-container-low p-4">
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
                      <p className="thai-safe truncate text-base font-bold text-on-surface">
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
                    <p className="thai-safe mt-0.5 text-xs text-on-surface-variant">
                      {selectedSlot.university || "GSA Thailand Batch 2"}
                    </p>
                    {selectedSlot.discoveredByNickname ? (
                      <p className="thai-safe mt-1.5 text-xs font-bold text-primary">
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
                    className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-bold shadow-xs"
                  >
                    <span>{isTh ? "เปิดโปรไฟล์สาธารณะ" : "View profile"}</span>
                    <ArrowUpRight className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={requestCloseDialog}
                    className="m3e-morph-pill thai-safe inline-flex min-h-[46px] cursor-pointer items-center justify-center rounded-full bg-surface-container-low px-5 text-sm font-bold text-on-surface hover:bg-surface-container"
                  >
                    {isTh ? "ปิด" : "Close"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {/* Live Shareable Wanted Poster Preview + 1-Tap PNG Export */}
                <div className="gsa-dex-dossier relative flex flex-col gap-4 rounded-[26px] bg-inverse-surface p-5 text-inverse-on-surface">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-inverse-on-surface/75">
                    <span className="font-mono tabular-nums">
                      GSA BATCH 2 · {unlockedCount}/{totalCount}
                    </span>
                    <span className="tabular-nums rounded-full bg-[#FBBC04] px-2.5 py-0.5 text-xs font-extrabold text-[#2B1D00]">
                      +
                      {selectedSlot.isDailyWanted
                        ? SCOUT_DAILY_BOUNTY_TOTAL
                        : SCOUT_UNLOCK_POINTS}{" "}
                      pts
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <M3eShapeMedallion
                      shape="12-sided-cookie"
                      size={48}
                      containerColor="#FBBC04"
                      color="#2B1D00"
                    >
                      <User className="h-5 w-5 stroke-[2]" aria-hidden="true" />
                    </M3eShapeMedallion>
                    <div className="min-w-0">
                      <p className="font-mono tabular-nums text-2xl font-extrabold text-inverse-on-surface">
                        {selectedSlot.gsaId}
                      </p>
                      <p className="thai-safe mt-0.5 text-xs text-inverse-on-surface/75">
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
                      className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold shadow-xs disabled:opacity-50"
                    >
                      <Download className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                      <span>
                        {isExportingPoster
                          ? isTh
                            ? "กำลังสร้าง..."
                            : "Rendering..."
                          : isTh
                            ? "บันทึกรูป LINE"
                            : "Save PNG"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isExportingPoster}
                      onClick={() =>
                        void handleExportWantedPoster(selectedSlot, true)
                      }
                      className="m3e-morph-pill thai-safe inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-inverse-on-surface/12 px-3 text-xs font-bold text-inverse-on-surface hover:bg-inverse-on-surface/20 disabled:opacity-50"
                    >
                      <Share2 className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                      <span>{isTh ? "แชร์รูปการ์ด" : "Share poster"}</span>
                    </button>
                  </div>
                </div>

                {/* Viral Copy Templates + Declarative Copy Command */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="thai-safe text-xs font-bold text-on-surface-variant">
                      {isTh ? "ข้อความชวนพร้อมลิงก์" : "Invite message"}
                    </span>
                    <div className="flex items-center gap-1 rounded-full bg-surface-container p-1">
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
                          className={`m3e-morph-pill thai-safe min-h-[30px] cursor-pointer rounded-full px-3 text-xs font-bold ${
                            inviteTone === opt.id
                              ? "bg-[#FBBC04] text-[#2B1D00] shadow-xs"
                              : "text-on-surface-variant hover:text-on-surface"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    id={modalCopySourceId}
                    className="thai-safe rounded-[20px] bg-surface-container-low p-4 text-xs leading-relaxed text-on-surface break-words whitespace-pre-wrap"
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
                      className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-bold shadow-xs"
                    >
                      {copyFeedback?.id === modalCopySourceId && copyFeedback.ok ? (
                        <Check className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                      )}
                      <span>
                        {isTh ? "คัดลอกข้อความ & ลิงก์" : "Copy message & link"}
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
                      className="m3e-morph-pill thai-safe inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-surface-container-low px-4 text-xs font-bold text-on-surface hover:bg-surface-container"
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
                      className="gsa-copy-tip thai-safe text-xs font-bold text-secondary"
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
