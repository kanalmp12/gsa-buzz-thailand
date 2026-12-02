"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import type { M3eBottomSheetElement } from "@m3e/web/bottom-sheet";
import { M3eShape, type ShapeName } from "@m3e/react/shape";
import {
  ArrowRight,
  ChevronDown,
  Crown,
  Flame,
  Share2,
  Ticket,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import {
  getSegPos,
  M3eShapeMedallion,
} from "@/components/profile/M3eExpressivePrimitives";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  GACHA_PRIZES,
  type GachaPrizeDef,
  type GachaSpinResult,
} from "@/lib/reward-model";
import { runRewardAction } from "@/lib/rewards-client";
import { formatUniversityCompact } from "@/lib/universities";

export interface HoneyGachaModalProps {
  open: boolean;
  onClose: () => void;
}

const SPIN_SHAPES: ShapeName[] = [
  "sunny",
  "12-sided-cookie",
  "soft-burst",
  "8-leaf-clover",
  "very-sunny",
];

function getStageShape(
  isSpinning: boolean,
  reelIndex: number,
  prize: GachaPrizeDef | null,
): ShapeName {
  if (isSpinning) {
    return SPIN_SHAPES[reelIndex % SPIN_SHAPES.length];
  }
  if (!prize) return "6-sided-cookie";
  switch (prize.rarity) {
    case "LEGENDARY":
      return "very-sunny";
    case "RARE":
      return "12-sided-cookie";
    case "UNCOMMON":
      return "8-leaf-clover";
    default:
      return "4-leaf-clover";
  }
}

function PrizeIcon({
  prizeId,
  className = "h-5 w-5",
}: {
  prizeId: GachaPrizeDef["id"];
  className?: string;
}) {
  switch (prizeId) {
    case "legendary_badge":
      return (
        <Crown className={`${className} stroke-[1.9]`} aria-hidden="true" />
      );
    case "vip_pin_5":
      return (
        <Ticket className={`${className} stroke-[1.9]`} aria-hidden="true" />
      );
    case "boost_2x":
      return (
        <Flame className={`${className} stroke-[1.9]`} aria-hidden="true" />
      );
    case "pts_50":
      return (
        <Trophy className={`${className} stroke-[1.9]`} aria-hidden="true" />
      );
    default:
      return <Zap className={`${className} stroke-[1.9]`} aria-hidden="true" />;
  }
}

function getRarityPill(rarity: GachaPrizeDef["rarity"], isTh: boolean) {
  switch (rarity) {
    case "LEGENDARY":
      return {
        label: isTh ? "ตำนาน" : "Legendary",
        cls: "bg-[#FBBC04] text-[#2B1D00]",
      };
    case "RARE":
      return {
        label: isTh ? "หายาก" : "Rare",
        cls: "bg-honey-container text-on-honey-container",
      };
    case "UNCOMMON":
      return {
        label: isTh ? "พิเศษ" : "Uncommon",
        cls: "bg-primary-container text-on-primary-container",
      };
    default:
      return {
        label: isTh ? "ทั่วไป" : "Common",
        cls: "bg-surface-container-high text-on-surface-variant",
      };
  }
}

export function HoneyGachaModal({ open, onClose }: HoneyGachaModalProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    wallet,
    habitState,
    applyRewardStatus,
    refreshAppData,
    openStoryModal,
    showToast,
  } = useAppShell();

  const [isSpinning, setIsSpinning] = useState(false);
  const [reelIndex, setReelIndex] = useState(0);
  const [lastResult, setLastResult] = useState<GachaSpinResult | null>(null);
  const sheetRef = useRef<M3eBottomSheetElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const spinRequestRef = useRef<string | null>(null);
  const sheetOpenRef = useRef(open);

  useEffect(() => {
    sheetOpenRef.current = open;
    if (!open) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsSpinning(false);
    }
  }, [open]);

  const hasFreeSpin = habitState.freeGachaSpins > 0;
  const canAfford = hasFreeSpin || wallet.honey_spendable >= 2;
  const honeyDeficit = Math.max(1, 2 - wallet.honey_spendable);
  const activePrize = isSpinning
    ? GACHA_PRIZES[reelIndex % GACHA_PRIZES.length]
    : (lastResult?.prize ?? null);
  const stageShape = getStageShape(isSpinning, reelIndex, activePrize);

  const stageMedallionStyle: { container: string; color: string } = (() => {
    if (!activePrize || isSpinning) {
      return { container: "#FBBC04", color: "#2B1D00" };
    }
    if (activePrize.rarity === "LEGENDARY" || activePrize.rarity === "RARE") {
      return { container: "#FBBC04", color: "#2B1D00" };
    }
    if (activePrize.rarity === "UNCOMMON") {
      return {
        container: "var(--md-sys-color-primary-container)",
        color: "var(--md-sys-color-on-primary-container)",
      };
    }
    return {
      container: "var(--md-sys-color-surface-container-high)",
      color: "var(--md-sys-color-on-surface)",
    };
  })();

  const handleSpin = async () => {
    if (isSpinning || !canAfford) return;
    setIsSpinning(true);
    setLastResult(null);

    const requestId = spinRequestRef.current ?? crypto.randomUUID();
    spinRequestRef.current = requestId;
    let result;
    try {
      result = await runRewardAction("spin", requestId);
    } catch (error) {
      if (error instanceof Error && error.message === "INSUFFICIENT_FUNDS") spinRequestRef.current = null;
      showToast(isTh ? "สุ่มไม่สำเร็จ กรุณาลองอีกครั้ง" : "Could not spin. Try again.", "error");
      setIsSpinning(false);
      return;
    }
    spinRequestRef.current = null;
    applyRewardStatus(result);
    refreshAppData();
    const prize = GACHA_PRIZES.find((item) => item.id === result.prizeId);
    if (!prize || !sheetOpenRef.current) {
      setIsSpinning(false);
      return;
    }
    const golden = result.badgeId === "gacha_golden_bee";
    const outcome: GachaSpinResult = {
      ok: true, prize, usedFreeSpin: result.usedFreeSpin,
      honeyCost: result.honeyCost, pointsAwarded: result.pointsAwarded, ticker: [],
      ...(result.badgeId ? {
        unlockedBadgeId: result.badgeId,
        unlockedBadgeNameTh: golden ? "ผึ้งทองคำ" : "เทพเจ้าแห่งดวง",
        unlockedBadgeNameEn: golden ? "Golden Bee" : "God of Luck",
      } : {}),
    };

    let step = 0;
    const targetIdx = Math.max(
      0,
      GACHA_PRIZES.findIndex((p) => p.id === outcome.prize?.id),
    );
    const totalSteps = 10 + targetIdx;

    timerRef.current = window.setInterval(() => {
      step += 1;
      setReelIndex(step % GACHA_PRIZES.length);
      if (step >= totalSteps) {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsSpinning(false);
        setLastResult(outcome);

        const prizeTitle =
          outcome.unlockedBadgeNameTh && isTh
            ? `ตราตำนาน: ${outcome.unlockedBadgeNameTh} (+40 pts)`
            : outcome.unlockedBadgeNameEn && !isTh
              ? `Legendary Badge: ${outcome.unlockedBadgeNameEn} (+40 pts)`
              : isTh
                ? outcome.prize!.titleTh
                : outcome.prize!.titleEn;

        showToast(
          isTh
            ? `เปิดกาชารังผึ้งได้ ${prizeTitle}`
            : `Honey Gacha reward: ${prizeTitle}`,
          outcome.prize?.rarity === "LEGENDARY" ||
            outcome.prize?.rarity === "RARE"
            ? "success"
            : "info",
        );
      }
    }, 75);
  };

  return (
    <M3eBottomSheet
      ref={sheetRef}
      open={open}
      modal
      handle
      hideable
      detents={["fit", "full"]}
      aria-labelledby="honey-gacha-title"
      className="honey-gacha-sheet"
      onClosed={onClose}
    >
      {/* Clean M3E Header — Zero Subtitle Slop */}
      <div
        slot="header"
        className="flex min-w-0 items-center justify-between gap-3"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <M3eShapeMedallion
            shape="sunny"
            hoverShape="very-sunny"
            size={40}
            containerColor="#FBBC04"
            color="#2B1D00"
          >
            <HoneyIcon monochrome className="h-5 w-5" />
          </M3eShapeMedallion>
          <h2
            id="honey-gacha-title"
            className="thai-safe truncate text-base font-bold text-on-surface"
          >
            {isTh ? "กาชารังผึ้ง" : "Honey Gacha"}
          </h2>
        </div>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            sheetRef.current?.hide();
            onClose();
          }}
          aria-label={isTh ? "ปิด" : "Close"}
          className="handle-touch m3e-morph-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        >
          <X className="pointer-events-none h-4 w-4 stroke-[2.1]" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="flex max-h-[min(80dvh,740px)] flex-col gap-3.5 overflow-y-auto pt-0 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
        {/* 2-Up Borderless Balance Pills */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex items-center justify-between rounded-[20px] bg-honey-container/80 px-4 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-on-honey-container">
              <HoneyIcon className="h-4 w-4" />
              <span>Honey</span>
            </span>
            <span className="tabular-nums text-base font-extrabold text-on-honey-container">
              {wallet.honey_spendable}
            </span>
          </div>

          <div
            className={`flex items-center justify-between rounded-[20px] px-4 py-2.5 ${
              hasFreeSpin
                ? "bg-[#FBBC04]/22 ring-inset ring-1 ring-[#FBBC04]/60 text-on-surface"
                : "bg-surface-container-low text-on-surface-variant"
            }`}
          >
            <span className="thai-safe inline-flex items-center gap-1.5 text-xs font-bold">
              <Ticket className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              <span>{isTh ? "สิทธิ์ฟรี" : "Free Spins"}</span>
            </span>
            <span className="tabular-nums text-base font-extrabold text-on-surface">
              {habitState.freeGachaSpins}
            </span>
          </div>
        </div>

        {/* Active Buffs Pills (only shown when > 0) */}
        {habitState.gachaBoostRemaining > 0 ||
        habitState.gachaVipFreeTickets > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {habitState.gachaBoostRemaining > 0 ? (
              <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-honey-subtle px-3 py-1 text-xs font-bold text-tertiary">
                <Flame className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                <span>
                  {isTh
                    ? `บูสต์ x2 คงเหลือ ${habitState.gachaBoostRemaining} คลิป`
                    : `2x Boost: ${habitState.gachaBoostRemaining} left`}
                </span>
              </span>
            ) : null}
            {habitState.gachaVipFreeTickets > 0 ? (
              <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-primary-container px-3 py-1 text-xs font-bold text-on-primary-container">
                <Ticket
                  className="h-3.5 w-3.5 stroke-[2.2]"
                  aria-hidden="true"
                />
                <span>
                  {isTh
                    ? `บัตร VIP (5 Buzz) ×${habitState.gachaVipFreeTickets}`
                    : `VIP Pin ×${habitState.gachaVipFreeTickets}`}
                </span>
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Focal M3E Shape-Morphing Honeycomb Stage */}
        <div
          className={`flex min-h-[192px] flex-col items-center justify-center gap-3 rounded-[28px] p-6 text-center transition-colors duration-200 ${
            activePrize?.rarity === "LEGENDARY" && !isSpinning
              ? "bg-honey-container text-on-honey-container"
              : activePrize?.rarity === "RARE" && !isSpinning
                ? "bg-honey-subtle text-on-surface"
                : "bg-surface-container-low text-on-surface"
          }`}
        >
          <span
            className={`m3e-shape-host relative inline-flex shrink-0 items-center justify-center transition-transform duration-150 ${
              isSpinning ? "scale-95" : "scale-100"
            }`}
            style={{ width: "84px", height: "84px" }}
            aria-hidden="true"
          >
            <M3eShape
              name={stageShape}
              className="block h-full w-full"
              style={
                {
                  "--m3e-shape-size": "84px",
                  "--m3e-shape-container-color": stageMedallionStyle.container,
                  color: stageMedallionStyle.color,
                } as CSSProperties
              }
            >
              <span
                className="absolute inset-0 flex items-center justify-center"
                style={{ color: stageMedallionStyle.color }}
              >
                {activePrize ? (
                  <PrizeIcon prizeId={activePrize.id} className="h-8 w-8" />
                ) : (
                  <HoneyIcon monochrome className="h-8 w-8" />
                )}
              </span>
            </M3eShape>
          </span>

          {activePrize ? (
            <>
              {!isSpinning ? (
                <span
                  className={`thai-safe rounded-full px-3 py-0.5 text-[11px] font-bold ${getRarityPill(activePrize.rarity, isTh).cls}`}
                >
                  {getRarityPill(activePrize.rarity, isTh).label}
                </span>
              ) : null}

              <div className="space-y-0.5">
                <p className="thai-safe text-base font-bold text-on-surface">
                  {!isSpinning && lastResult?.unlockedBadgeNameTh && isTh
                    ? `ตราตำนาน: ${lastResult.unlockedBadgeNameTh} (+40 pts)`
                    : !isSpinning && lastResult?.unlockedBadgeNameEn && !isTh
                      ? `Legendary Badge: ${lastResult.unlockedBadgeNameEn} (+40 pts)`
                      : isTh
                        ? activePrize.titleTh
                        : activePrize.titleEn}
                </p>
                <p className="thai-safe text-xs font-medium text-on-surface-variant">
                  {isSpinning
                    ? isTh
                      ? "กำลังสุ่ม..."
                      : "Spinning..."
                    : isTh
                      ? activePrize.subtitleTh
                      : activePrize.subtitleEn}
                </p>
              </div>

              {!isSpinning &&
              lastResult?.prize &&
              (lastResult.prize.rarity === "RARE" ||
                lastResult.prize.rarity === "LEGENDARY") ? (
                <button
                  type="button"
                  onClick={() => {
                    const headline =
                      lastResult.unlockedBadgeNameTh && isTh
                        ? lastResult.unlockedBadgeNameTh
                        : lastResult.unlockedBadgeNameEn && !isTh
                          ? lastResult.unlockedBadgeNameEn
                          : isTh
                            ? lastResult.prize!.titleTh
                            : lastResult.prize!.titleEn;
                    onClose();
                    openStoryModal({
                      kind: "GACHA",
                      eyebrow:
                        lastResult.prize!.rarity === "LEGENDARY"
                          ? "LEGENDARY HONEY GACHA PULL"
                          : "RARE HONEY GACHA PULL",
                      headline,
                      subline: isTh
                        ? lastResult.prize!.subtitleTh
                        : lastResult.prize!.subtitleEn,
                      name:
                        profile.nickname ||
                        profile.email.split("@")[0] ||
                        "GSA Ambassador",
                      university: profile.university || "GSA Thailand",
                      gsaId: profile.gsa_id,
                      avatarUrl: profile.avatar_url,
                      streakCount: habitState.streakCount,
                      secondaryMetric:
                        lastResult.pointsAwarded > 0
                          ? `+${lastResult.pointsAwarded} University Pts`
                          : undefined,
                    });
                  }}
                  className="m3e-morph-pill thai-safe mt-1 inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-inverse-surface px-4 text-xs font-bold text-inverse-on-surface hover:opacity-90"
                >
                  <Share2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  <span>{isTh ? "แชร์ลง IG Story" : "Share to IG Story"}</span>
                </button>
              ) : null}
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <p className="thai-safe text-base font-bold text-on-surface">
                {hasFreeSpin
                  ? isTh
                    ? "พร้อมสุ่มฟรี!"
                    : "Free spin ready!"
                  : canAfford
                    ? isTh
                      ? "แตะเพื่อเปิดกาชา"
                      : "Ready to spin"
                    : isTh
                      ? "Honey ยังไม่พอ"
                      : "Not enough Honey"}
              </p>
              <span
                className={`thai-safe rounded-full px-3 py-1 text-xs font-bold ${
                  hasFreeSpin
                    ? "bg-[#FBBC04] text-[#2B1D00]"
                    : canAfford
                      ? "bg-surface-container-lowest text-on-surface"
                      : "bg-surface-container-high text-on-surface-variant"
                }`}
              >
                {hasFreeSpin
                  ? isTh
                    ? "ใช้ 1 สิทธิ์ฟรี"
                    : "Uses 1 Free Spin"
                  : canAfford
                    ? isTh
                      ? "2 Honey / ครั้ง"
                      : "2 Honey / spin"
                    : isTh
                      ? `ขาดอีก ${honeyDeficit} Honey`
                      : `Need ${honeyDeficit} more Honey`}
              </span>
            </div>
          )}
        </div>

        {/* Unmistakable Primary Action CTA */}
        {!canAfford && !isSpinning ? (
          <Link
            href="/hub/tools"
            onClick={() => {
              sheetRef.current?.hide();
              onClose();
            }}
            className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold shadow-xs"
          >
            <span>
              {isTh
                ? `ไปศูนย์ภารกิจ · ขาดอีก ${honeyDeficit} Honey`
                : `Mission Center · Need ${honeyDeficit} Honey`}
            </span>
            <ArrowRight className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            disabled={isSpinning}
            onClick={handleSpin}
            className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold shadow-xs"
          >
            {hasFreeSpin ? (
              <Ticket className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
            ) : (
              <HoneyIcon monochrome className="h-4 w-4" />
            )}
            <span>
              {isSpinning
                ? isTh
                  ? "กำลังเปิดกาชา..."
                  : "Spinning..."
                : hasFreeSpin
                  ? isTh
                    ? `สุ่มฟรีเลย (${habitState.freeGachaSpins})`
                    : `Spin Free (${habitState.freeGachaSpins})`
                  : isTh
                    ? "สุ่มเลย · 2 Honey"
                    : "Spin · 2 Honey"}
            </span>
          </button>
        )}

        {/* Collapsible Prize Pool & Drop Rates (M3E Segmented Tiles) */}
        <details className="m3e-details-expand group rounded-[24px] bg-surface-container-low">
          <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
            <div className="flex items-center gap-2">
              <span className="thai-safe text-xs font-bold text-on-surface">
                {isTh ? "รางวัล & โอกาสออก" : "Prizes & drop rates"}
              </span>
              <span className="tabular-nums rounded-full bg-surface-container-lowest px-2 py-0.5 text-[11px] font-bold text-on-surface-variant">
                {GACHA_PRIZES.length}
              </span>
            </div>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-on-surface-variant transition-transform duration-200 group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <ul className="flex flex-col gap-[3px] px-2.5 pb-3 pt-0.5" role="list">
            {GACHA_PRIZES.map((prize, idx) => {
              const pill = getRarityPill(prize.rarity, isTh);
              return (
                <li
                  key={prize.id}
                  data-seg-pos={getSegPos(idx, GACHA_PRIZES.length)}
                  className="m3e-segmented-tile flex items-center justify-between gap-2 bg-surface-container-lowest px-3.5 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant">
                      <PrizeIcon prizeId={prize.id} className="h-3.5 w-3.5" />
                    </span>
                    <span className="thai-safe truncate font-bold text-on-surface">
                      {isTh ? prize.titleTh : prize.titleEn}
                    </span>
                  </div>
                  <span
                    className={`tabular-nums shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${pill.cls}`}
                  >
                    {prize.weight}%
                  </span>
                </li>
              );
            })}
          </ul>
        </details>

        {/* Recent Rare Pulls with Real UserAvatars */}
        {habitState.recentTicker.length > 0 ? (
          <div className="flex flex-col gap-2 rounded-[24px] bg-surface-container-low p-3.5 text-xs">
            <span className="thai-safe px-1 text-[11px] font-bold text-on-surface-variant">
              {isTh ? "สุ่มได้ล่าสุด" : "Recent rare pulls"}
            </span>
            <div className="flex flex-col gap-2">
              {habitState.recentTicker.slice(0, 3).map((entry) => {
                const uniShort =
                  formatUniversityCompact(entry.university, locale) ||
                  entry.university;
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-[16px] bg-surface-container-lowest px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <UserAvatar name={entry.nickname} size="xs" />
                      <div className="min-w-0">
                        <p className="thai-safe truncate text-xs font-bold text-on-surface">
                          {entry.nickname}
                          {uniShort ? (
                            <span className="font-normal text-on-surface-variant">
                              {" "}
                              · {uniShort}
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    <span className="thai-safe shrink-0 rounded-full bg-honey-container px-2.5 py-0.5 text-[11px] font-bold text-on-honey-container">
                      {isTh ? entry.prizeLabelTh : entry.prizeLabelEn}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </M3eBottomSheet>
  );
}
