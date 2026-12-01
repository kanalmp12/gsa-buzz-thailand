"use client";

import { useEffect, useRef, useState } from "react";
import {
  Crown,
  Flame,
  Hexagon,
  Share2,
  Sparkles,
  Ticket,
  X,
  Zap,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  GACHA_PRIZES,
  spinHoneyGacha,
  type GachaPrizeDef,
  type GachaSpinResult,
} from "@/lib/local-backup";
import { formatUniversityCompact } from "@/lib/universities";

export interface HoneyGachaModalProps {
  open: boolean;
  onClose: () => void;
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
      return <Crown className={`${className} stroke-[1.9]`} aria-hidden="true" />;
    case "vip_pin_5":
      return <Ticket className={`${className} stroke-[1.9]`} aria-hidden="true" />;
    case "boost_2x":
      return <Flame className={`${className} stroke-[1.9]`} aria-hidden="true" />;
    case "pts_50":
      return <Sparkles className={`${className} stroke-[1.9]`} aria-hidden="true" />;
    default:
      return <Zap className={`${className} stroke-[1.9]`} aria-hidden="true" />;
  }
}

function getRarityPill(rarity: GachaPrizeDef["rarity"], isTh: boolean) {
  switch (rarity) {
    case "LEGENDARY":
      return {
        label: isTh ? "ตำนาน 10%" : "Legendary 10%",
        cls: "bg-[#0F172A] text-[#FBBC04] border-[#FBBC04]/70",
      };
    case "RARE":
      return {
        label: isTh ? "หายาก" : "Rare",
        cls: "bg-[#FEF7E0] text-[#9A4A00] border-[#FBBC04]/50",
      };
    case "UNCOMMON":
      return {
        label: isTh ? "พิเศษ 25%" : "Uncommon 25%",
        cls: "bg-[#E8F0FE] text-[#174EA6] border-[#1A73E8]/30",
      };
    default:
      return {
        label: isTh ? "ทั่วไป 40%" : "Common 40%",
        cls: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
      };
  }
}

export function HoneyGachaModal({ open, onClose }: HoneyGachaModalProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    wallet,
    setWallet,
    habitState,
    refreshHabitState,
    openStoryModal,
    showToast,
  } = useAppShell();

  const [isSpinning, setIsSpinning] = useState(false);
  const [reelIndex, setReelIndex] = useState(0);
  const [lastResult, setLastResult] = useState<GachaSpinResult | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsSpinning(false);
    }
  }, [open]);

  if (!open) return null;

  const hasFreeSpin = habitState.freeGachaSpins > 0;
  const canAfford = hasFreeSpin || wallet.honey_spendable >= 2;
  const activePrize = isSpinning
    ? GACHA_PRIZES[reelIndex % GACHA_PRIZES.length]
    : (lastResult?.prize ?? null);

  const handleSpin = () => {
    if (isSpinning || !canAfford) return;

    const outcome = spinHoneyGacha(
      profile.uid,
      profile.nickname ?? profile.email.split("@")[0] ?? "Ambassador",
      profile.university,
      wallet.honey_spendable,
    );

    if (!outcome.ok || !outcome.prize) {
      showToast(
        isTh
          ? "ต้องมี 2 Honey หรือทำภารกิจรายวันครบ 3 ข้อเพื่อรับสิทธิ์สุ่มฟรี"
          : "Need 2 Honey or complete 3 Daily Quests for a Free Spin",
        "warning",
      );
      return;
    }

    setIsSpinning(true);
    setLastResult(null);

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

        // Sync wallet & habit state immediately
        setWallet((prev) => ({
          ...prev,
          honey_spendable: Math.max(0, prev.honey_spendable - outcome.honeyCost),
          weekly_buzz_more: prev.weekly_buzz_more + outcome.pointsAwarded,
          season_buzz_more: prev.season_buzz_more + outcome.pointsAwarded,
        }));
        refreshHabitState();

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
          outcome.prize?.rarity === "LEGENDARY" || outcome.prize?.rarity === "RARE"
            ? "success"
            : "info",
        );
      }
    }, 75);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isTh ? "กาชารังผึ้ง (Honey Gacha)" : "Honey Gacha"}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-2xl sm:rounded-3xl"
      >
        {/* Quiet Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF7E0] text-[#9A4A00] ring-1 ring-[#FBBC04]/50">
              <Hexagon className="h-5 w-5 stroke-[1.9]" aria-hidden="true" />
            </span>
            <div>
              <h2 className="thai-safe text-base font-semibold text-[#0F172A]">
                {isTh ? "กาชารังผึ้ง" : "Honey Gacha"}
              </h2>
              <p className="thai-safe text-xs text-[#64748B]">
                {isTh
                  ? "ใช้ 2 Honey หรือสิทธิ์สุ่มฟรีจากภารกิจรายวัน"
                  : "2 Honey per spin or 1 Free Daily Quest spin"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isTh ? "ปิด" : "Close"}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-4 overflow-y-auto p-5">
          {/* Balance & Inventory Row */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex items-center justify-between rounded-xl border border-[#FBBC04]/45 bg-[#FEF7E0] px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A4A00]">
                <HoneyIcon className="h-4 w-4" />
                <span>Honey</span>
              </span>
              <span className="tabular-nums text-sm font-semibold text-[#451A03]">
                {wallet.honey_spendable}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]">
                <Ticket className="h-4 w-4 text-[#1A73E8] stroke-[1.75]" aria-hidden="true" />
                <span>{isTh ? "สิทธิ์ฟรี" : "Free Spins"}</span>
              </span>
              <span className="tabular-nums text-sm font-semibold text-[#0F172A]">
                {habitState.freeGachaSpins}
              </span>
            </div>
          </div>

          {/* Active Buffs Inventory (only shown when > 0) */}
          {habitState.gachaBoostRemaining > 0 ||
          habitState.gachaVipFreeTickets > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {habitState.gachaBoostRemaining > 0 ? (
                <span className="tabular-nums inline-flex items-center gap-1.5 rounded-lg border border-[#FBBC04]/50 bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#9A4A00]">
                  <Flame className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  <span>
                    {isTh
                      ? `บูสต์ x2 คงเหลือ ${habitState.gachaBoostRemaining} คลิป`
                      : `2x Boost: ${habitState.gachaBoostRemaining} clips left`}
                  </span>
                </span>
              ) : null}
              {habitState.gachaVipFreeTickets > 0 ? (
                <span className="tabular-nums inline-flex items-center gap-1.5 rounded-lg border border-[#1A73E8]/30 bg-[#E8F0FE] px-2.5 py-1 text-xs font-semibold text-[#174EA6]">
                  <Ticket className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                  <span>
                    {isTh
                      ? `บัตรปักหมุด VIP (5 Buzz) ×${habitState.gachaVipFreeTickets}`
                      : `Free 5-Buzz VIP Pin ×${habitState.gachaVipFreeTickets}`}
                  </span>
                </span>
              ) : null}
            </div>
          ) : null}

          {/* Focal Honeycomb Capsule Stage — The Single Bright Moment */}
          <div
            className={`flex min-h-[156px] flex-col items-center justify-center gap-3 rounded-2xl border p-5 text-center transition-colors duration-200 ${
              activePrize?.rarity === "LEGENDARY" && !isSpinning
                ? "border-[#FBBC04] bg-[#0F172A] text-white"
                : activePrize?.rarity === "RARE" && !isSpinning
                  ? "border-[#FBBC04] bg-[#FFFBEB] text-[#0F172A]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
            }`}
          >
            {activePrize ? (
              <>
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition-transform duration-150 ${
                    isSpinning ? "scale-95" : "scale-100"
                  } ${
                    activePrize.rarity === "LEGENDARY"
                      ? "border-[#FBBC04] bg-[#FBBC04] text-[#451A03]"
                      : activePrize.rarity === "RARE"
                        ? "border-[#FBBC04]/60 bg-[#FEF7E0] text-[#9A4A00]"
                        : "border-[#CBD5E1] bg-white text-[#1A73E8]"
                  }`}
                >
                  <PrizeIcon prizeId={activePrize.id} className="h-6 w-6" />
                </span>

                <div className="space-y-1">
                  <p
                    className={`thai-safe text-base font-semibold ${
                      activePrize.rarity === "LEGENDARY" && !isSpinning
                        ? "text-[#FBBC04]"
                        : "text-[#0F172A]"
                    }`}
                  >
                    {!isSpinning && lastResult?.unlockedBadgeNameTh && isTh
                      ? `ตราตำนาน: ${lastResult.unlockedBadgeNameTh} (+40 pts)`
                      : !isSpinning && lastResult?.unlockedBadgeNameEn && !isTh
                        ? `Legendary Badge: ${lastResult.unlockedBadgeNameEn} (+40 pts)`
                        : isTh
                          ? activePrize.titleTh
                          : activePrize.titleEn}
                  </p>
                  <p
                    className={`thai-safe text-xs ${
                      activePrize.rarity === "LEGENDARY" && !isSpinning
                        ? "text-[#CBD5E1]"
                        : "text-[#64748B]"
                    }`}
                  >
                    {isSpinning
                      ? isTh
                        ? "กำลังหมุนรังผึ้ง..."
                        : "Spinning honeycomb capsule..."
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
                    className={`thai-safe mt-1 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors ${
                      lastResult.prize.rarity === "LEGENDARY"
                        ? "bg-white text-[#111315] hover:bg-[#FAF9F6]"
                        : "bg-[#111315] text-white hover:bg-[#1E293B]"
                    }`}
                  >
                    <Share2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                    <span>{isTh ? "แชร์ลง IG Story" : "Share to IG Story"}</span>
                  </button>
                ) : null}
              </>
            ) : (
              <>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FBBC04]/50 bg-[#FEF7E0] text-[#9A4A00]">
                  <Hexagon className="h-6 w-6 stroke-[1.75]" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="thai-safe text-sm font-semibold text-[#0F172A]">
                    {isTh
                      ? "พร้อมเปิดกาชารังผึ้งลุ้นรางวัลช่วยมหาลัย"
                      : "Spin the honeycomb capsule for campus rewards"}
                  </p>
                  <p className="thai-safe text-xs text-[#64748B]">
                    {isTh
                      ? "ลุ้นแต้ม +50 pts, บูสต์ x2, บัตรปักหมุด VIP ฟรี หรือตราตำนาน"
                      : "Win +50 pts, 2x Boost, Free VIP Pin, or Exclusive Legend Badges"}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Primary Spin Action */}
          <button
            type="button"
            disabled={isSpinning || !canAfford}
            onClick={handleSpin}
            className="taste-btn thai-safe inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#FBBC04] px-5 text-sm font-semibold text-[#451A03] transition-colors hover:bg-[#F5B400] disabled:cursor-not-allowed disabled:bg-[#F1F5F9] disabled:text-[#94A3B8]"
          >
            <Sparkles className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span>
              {isSpinning
                ? isTh
                  ? "กำลังสุ่ม..."
                  : "Spinning..."
                : hasFreeSpin
                  ? isTh
                    ? `สุ่มกาชาฟรี (เหลือ ${habitState.freeGachaSpins} สิทธิ์)`
                    : `Use Free Spin (${habitState.freeGachaSpins} left)`
                  : isTh
                    ? "สุ่มกาชารังผึ้ง (ใช้ 2 Honey)"
                    : "Spin Honey Gacha (2 Honey)"}
            </span>
          </button>

          {/* Drop Rate Table (Transparent Odds) */}
          <div className="flex flex-col gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <span className="thai-safe text-xs font-semibold text-[#475569]">
              {isTh ? "รายการรางวัล & โอกาสออก" : "Prize pool & drop rates"}
            </span>
            <ul className="flex flex-col gap-1.5" role="list">
              {GACHA_PRIZES.map((prize) => {
                const pill = getRarityPill(prize.rarity, isTh);
                return (
                  <li
                    key={prize.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-[#E2E8F0]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-[#475569]">
                        <PrizeIcon prizeId={prize.id} className="h-4 w-4" />
                      </span>
                      <span className="thai-safe truncate font-medium text-[#0F172A]">
                        {isTh ? prize.titleTh : prize.titleEn}
                      </span>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium ${pill.cls}`}
                    >
                      {prize.weight}%
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Subtle Live Rare Pull Ticker */}
          {habitState.recentTicker.length > 0 ? (
            <div className="flex flex-col gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs">
              <span className="thai-safe text-[11px] font-medium text-[#64748B]">
                {isTh ? "บันทึกการสุ่มระดับหายากล่าสุด" : "Recent rare pulls"}
              </span>
              <div className="flex flex-col gap-1">
                {habitState.recentTicker.slice(0, 3).map((entry) => {
                  const uniShort =
                    formatUniversityCompact(entry.university, locale) ||
                    entry.university;
                  return (
                    <p
                      key={entry.id}
                      className="thai-safe truncate text-xs text-[#0F172A]"
                    >
                      <span className="font-semibold">{entry.nickname}</span>
                      {uniShort ? (
                        <span className="text-[#64748B]"> ({uniShort})</span>
                      ) : null}{" "}
                      {isTh ? "สุ่มได้" : "pulled"}{" "}
                      <span className="font-semibold text-[#9A4A00]">
                        {isTh ? entry.prizeLabelTh : entry.prizeLabelEn}
                      </span>
                    </p>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
