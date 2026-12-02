"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { M3eShape, type ShapeName } from "@m3e/react/shape";
import { Check, Flame, Gift, Target, X } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import type { WaveFilter } from "./HubToolsPage";

interface HubStatusOrbButtonProps {
  isPaneOpen: boolean;
  waveFilter: WaveFilter;
  onClick: () => void;
}

type OrbStatusMode = "gifts" | "action-ready" | "all-done" | "quest-progress";

const GIFT_SHAPES: ShapeName[] = ["sunny", "12-sided-cookie", "soft-burst"];
const READY_SHAPES: ShapeName[] = ["8-leaf-clover", "6-sided-cookie", "flower"];

/**
 * Pure Material 3 Expressive (`<M3eShape>`) top-left Mission Center status trigger.
 * Expresses urgency via organic Material shape morphing + semantic Brand Yellow tonal surface,
 * with a clean single M3 badge when gifts or ready actions await.
 */
export function HubStatusOrbButton({
  isPaneOpen,
  waveFilter,
  onClick,
}: HubStatusOrbButtonProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { pendingGifts, habitState, ticketSummary } = useAppShell();

  const [hovered, setHovered] = useState(false);
  const [shapeStep, setShapeStep] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const totalQuests = Math.max(1, habitState.quests.length);
  const completedQuests = habitState.completedQuestCount;
  const canClaimDailyBox = habitState.allQuestsDone && !habitState.dailyBoxClaimed;

  const readyActionCount =
    (habitState.checkedInToday ? 0 : 1) +
    (habitState.freeGachaSpins > 0 ? 1 : 0) +
    (canClaimDailyBox ? 1 : 0) +
    (ticketSummary.remainingUnlockedCount > 0 ? 1 : 0);

  const mode: OrbStatusMode =
    pendingGifts.length > 0
      ? "gifts"
      : readyActionCount > 0
        ? "action-ready"
        : habitState.allQuestsDone && habitState.checkedInToday
          ? "all-done"
          : "quest-progress";

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (
      isPaneOpen ||
      prefersReducedMotion ||
      (mode !== "gifts" && mode !== "action-ready")
    ) {
      return;
    }
    const intervalMs = mode === "gifts" ? 2400 : 2600;
    const id = window.setInterval(() => {
      setShapeStep((s) => s + 1);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [isPaneOpen, prefersReducedMotion, mode]);

  let activeShape: ShapeName = "4-leaf-clover";
  let containerColor = "var(--md-sys-color-primary-container)";
  let inkColor = "var(--md-sys-color-on-primary-container)";

  if (isPaneOpen) {
    activeShape = "circle";
    containerColor = "var(--md-sys-color-inverse-surface)";
    inkColor = "var(--md-sys-color-inverse-on-surface)";
  } else if (mode === "gifts") {
    activeShape = hovered
      ? "soft-burst"
      : GIFT_SHAPES[shapeStep % GIFT_SHAPES.length];
    containerColor = "#FBBC04";
    inkColor = "#2B1D00";
  } else if (mode === "action-ready") {
    activeShape = hovered
      ? "12-sided-cookie"
      : READY_SHAPES[shapeStep % READY_SHAPES.length];
    containerColor = "#FBBC04";
    inkColor = "#2B1D00";
  } else if (mode === "all-done") {
    activeShape = hovered ? "6-sided-cookie" : "4-leaf-clover";
    containerColor = "#C4EED0";
    inkColor = "#072711";
  } else {
    activeShape = hovered ? "6-sided-cookie" : "4-leaf-clover";
    containerColor = "var(--md-sys-color-primary-container)";
    inkColor = "var(--md-sys-color-on-primary-container)";
  }

  let ariaLabel = isTh ? "เปิดศูนย์ภารกิจ" : "Open Mission Center";
  if (isPaneOpen) {
    ariaLabel = isTh ? "ปิดศูนย์ภารกิจ" : "Close Mission Center";
  } else if (mode === "gifts") {
    ariaLabel = isTh
      ? `ศูนย์ภารกิจ · มีของขวัญรอรับ ${pendingGifts.length} ชิ้น`
      : `Mission Center · ${pendingGifts.length} pending gifts ready`;
  } else if (mode === "action-ready") {
    ariaLabel = !habitState.checkedInToday
      ? isTh
        ? "ศูนย์ภารกิจ · เช็กอินรายวันพร้อมรับ"
        : "Mission Center · Daily check-in ready"
      : habitState.freeGachaSpins > 0
        ? isTh
          ? `ศูนย์ภารกิจ · สุ่มกาชาฟรี ${habitState.freeGachaSpins} ครั้ง`
          : `Mission Center · ${habitState.freeGachaSpins} free Gacha spin ready`
        : canClaimDailyBox
          ? isTh
            ? "ศูนย์ภารกิจ · กล่องรางวัลรายวันพร้อมรับ"
            : "Mission Center · Daily quest box ready"
          : isTh
            ? `ศูนย์ภารกิจ · ตั๋วส่งคลิปพร้อมใช้ ${ticketSummary.remainingUnlockedCount} ใบ`
            : `Mission Center · ${ticketSummary.remainingUnlockedCount} unlocked ticket ready`;
  } else if (mode === "all-done") {
    ariaLabel = isTh
      ? "ศูนย์ภารกิจ · ภารกิจวันนี้ครบแล้ว"
      : "Mission Center · All daily quests complete";
  } else {
    ariaLabel = isTh
      ? `ศูนย์ภารกิจ · ภารกิจวันนี้ ${completedQuests}/${totalQuests}`
      : `Mission Center · Daily quests ${completedQuests}/${totalQuests}`;
  }

  const renderGlyph = () => {
    if (isPaneOpen) {
      return <X className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />;
    }
    if (mode === "gifts") {
      return <Gift className="h-[19px] w-[19px] stroke-[2.15]" aria-hidden="true" />;
    }
    if (mode === "action-ready") {
      if (!habitState.checkedInToday) {
        return <Flame className="h-[19px] w-[19px] stroke-[2.15]" aria-hidden="true" />;
      }
      if (habitState.freeGachaSpins > 0 || canClaimDailyBox) {
        return <Gift className="h-[19px] w-[19px] stroke-[2.15]" aria-hidden="true" />;
      }
      return <Target className="h-[18px] w-[18px] stroke-[2.2]" aria-hidden="true" />;
    }
    if (mode === "all-done") {
      return <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />;
    }
    if (completedQuests > 0) {
      return (
        <span className="tabular-nums text-[11px] font-extrabold leading-none">
          {completedQuests}/{totalQuests}
        </span>
      );
    }
    return <Target className="h-[18px] w-[18px] stroke-[2.2]" aria-hidden="true" />;
  };

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={ariaLabel}
      aria-expanded={isPaneOpen}
      title={ariaLabel}
      className="pointer-events-auto relative inline-flex h-12 w-12 items-center justify-center rounded-full transition-transform duration-200 active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBBC04]"
    >
      <span
        className="m3e-shape-host m3e-hub-shape-trigger relative inline-flex h-[44px] w-[44px] items-center justify-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.32)]"
        aria-hidden="true"
      >
        <M3eShape
          name={activeShape}
          className="block h-full w-full"
          style={
            {
              "--m3e-shape-size": "44px",
              "--m3e-shape-container-color": containerColor,
              color: inkColor,
            } as CSSProperties
          }
        >
          <span
            className="absolute inset-0 flex items-center justify-center"
            style={{ color: inkColor }}
          >
            {renderGlyph()}
          </span>
        </M3eShape>
      </span>

      {/* Single clean M3 count badge for pending gifts or ready actions */}
      {!isPaneOpen && mode === "gifts" ? (
        <span className="tabular-nums pointer-events-none absolute right-0 top-0 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#BA1A1A] px-1 text-[10px] font-bold leading-none text-white shadow-xs">
          {pendingGifts.length > 9 ? "9+" : pendingGifts.length}
        </span>
      ) : !isPaneOpen && mode === "action-ready" ? (
        <span className="tabular-nums pointer-events-none absolute right-0 top-0 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#2B1D00] px-1 text-[10px] font-extrabold leading-none text-[#FBBC04] shadow-xs">
          {readyActionCount}
        </span>
      ) : null}

      {/* Wave filter badge only when filtered */}
      {waveFilter !== "all" ? (
        <span className="tabular-nums pointer-events-none absolute bottom-0 right-0 rounded-full bg-[#2B1D00] px-1.5 py-[2px] text-[9px] font-extrabold leading-none text-[#FBBC04] shadow-xs">
          W{waveFilter}
        </span>
      ) : null}
    </button>
  );
}
