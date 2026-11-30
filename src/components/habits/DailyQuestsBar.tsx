"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Gift,
  Hexagon,
  Sparkles,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { claimDailyQuestBox } from "@/lib/local-backup";
import { formatUniversityCompact } from "@/lib/universities";

export function DailyQuestsBar() {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    setWallet,
    habitState,
    refreshHabitState,
    performCheckIn,
    openGachaModal,
    showToast,
  } = useAppShell();

  const [expanded, setExpanded] = useState(
    () => !habitState.dailyBoxClaimed,
  );

  const handleClaimDailyBox = () => {
    if (!habitState.allQuestsDone || habitState.dailyBoxClaimed) return;
    const res = claimDailyQuestBox(profile.uid, profile.university);
    if (!res.claimed) return;

    setWallet((prev) => ({
      ...prev,
      weekly_buzz_more: prev.weekly_buzz_more + res.pointsAwarded,
      season_buzz_more: prev.season_buzz_more + res.pointsAwarded,
    }));
    refreshHabitState();
    showToast(
      isTh
        ? `เปิดกล่องรายวันสำเร็จ · รับ +${res.pointsAwarded} แต้มมหาลัย + ${res.freeSpinsAdded} สิทธิ์สุ่มกาชาฟรี`
        : `Daily Box claimed · +${res.pointsAwarded} University Pts + ${res.freeSpinsAdded} Free Gacha Spin`,
      "success",
      {
        action: {
          label: isTh ? "เปิดกาชา" : "Open Gacha",
          onClick: openGachaModal,
        },
        duration: 6000,
      },
    );
  };

  const latestRarePull = habitState.recentTicker[0] ?? null;

  return (
    <section
      aria-label={isTh ? "ภารกิจรายวัน" : "Daily Quests"}
      className="flex flex-col gap-2.5 rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      {/* Top Compact Summary Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex min-h-[32px] items-center gap-2 text-left"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FEF7E0] text-[#9A4A00]">
            <Gift className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
          </span>
          <span className="thai-safe text-sm font-semibold text-[#0F172A]">
            {isTh ? "ภารกิจรายวัน" : "Daily Quests"}
          </span>
          <span className="tabular-nums rounded-md bg-[#F1F5F9] px-2 py-0.5 text-xs font-medium text-[#475569]">
            {habitState.completedQuestCount}/{habitState.quests.length}
          </span>
          {habitState.gachaBoostRemaining > 0 ? (
            <span className="tabular-nums inline-flex items-center gap-1 rounded-md border border-[#FBBC04]/50 bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#9A4A00]">
              <Flame className="h-3 w-3 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh
                  ? `บูสต์ x2 (${habitState.gachaBoostRemaining})`
                  : `2x (${habitState.gachaBoostRemaining})`}
              </span>
            </span>
          ) : null}
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
          )}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {habitState.allQuestsDone && !habitState.dailyBoxClaimed ? (
            <button
              type="button"
              onClick={handleClaimDailyBox}
              className="taste-btn thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#FBBC04] px-3.5 text-xs font-semibold text-[#451A03] transition-colors hover:bg-[#F5B400]"
            >
              <Gift className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh
                  ? "รับกล่องรายวัน (+30 pts + 1 กาชาฟรี)"
                  : "Claim Daily Box (+30 pts + 1 Spin)"}
              </span>
            </button>
          ) : habitState.dailyBoxClaimed ? (
            <span className="thai-safe inline-flex min-h-[32px] items-center gap-1.5 rounded-xl bg-[#E6F4EA] px-3 text-xs font-medium text-[#137333]">
              <CheckCircle2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>{isTh ? "รับกล่องรายวันแล้ว" : "Daily Box claimed"}</span>
            </span>
          ) : null}

          <button
            type="button"
            onClick={openGachaModal}
            className="taste-btn thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"
          >
            <Hexagon className="h-3.5 w-3.5 text-[#9A4A00] stroke-[2]" aria-hidden="true" />
            <span>
              {habitState.freeGachaSpins > 0
                ? isTh
                  ? `กาชารังผึ้ง (ฟรี ${habitState.freeGachaSpins})`
                  : `Gacha (${habitState.freeGachaSpins} Free)`
                : isTh
                  ? "กาชารังผึ้ง"
                  : "Honey Gacha"}
            </span>
          </button>
        </div>
      </div>

      {/* Collapsible 3 Micro-Quests Row */}
      {expanded ? (
        <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
          {habitState.quests.map((q) => (
            <div
              key={q.id}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                q.done
                  ? "border-[#34A853]/30 bg-[#F4FBF6] text-[#137333]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    q.done
                      ? "bg-[#188038] text-white"
                      : "border border-[#CBD5E1] bg-white text-[#94A3B8]"
                  }`}
                >
                  {q.done ? (
                    <Check className="h-3 w-3 stroke-[2.4]" aria-hidden="true" />
                  ) : null}
                </span>
                <span className="thai-safe truncate font-medium">
                  {isTh ? q.titleTh : q.titleEn}
                </span>
              </div>

              {q.id === "checkin" && !q.done ? (
                <button
                  type="button"
                  onClick={performCheckIn}
                  className="thai-safe shrink-0 rounded-lg bg-[#0F172A] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#1E293B]"
                >
                  {isTh ? `เช็กอิน +${habitState.nextCheckInReward}` : `Check in +${habitState.nextCheckInReward}`}
                </button>
              ) : (
                <span className="tabular-nums shrink-0 font-semibold">
                  {q.progress}/{q.target}
                </span>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {/* Subtle Live Gacha Rare Pull Ticker */}
      {latestRarePull ? (
        <div className="flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2 text-[11px] text-[#64748B]">
          <p className="thai-safe inline-flex min-w-0 items-center gap-1.5 truncate">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#9A4A00] stroke-[1.75]" aria-hidden="true" />
            <span className="truncate">
              <strong className="font-semibold text-[#0F172A]">
                {latestRarePull.nickname}
              </strong>
              {latestRarePull.university
                ? ` (${formatUniversityCompact(latestRarePull.university, locale) || latestRarePull.university})`
                : ""}{" "}
              {isTh ? "เพิ่งสุ่มกาชาได้" : "just pulled"}{" "}
              <strong className="font-semibold text-[#9A4A00]">
                {isTh ? latestRarePull.prizeLabelTh : latestRarePull.prizeLabelEn}
              </strong>
            </span>
          </p>
          <button
            type="button"
            onClick={openGachaModal}
            className="thai-safe shrink-0 font-medium text-[#1A73E8] hover:underline"
          >
            {isTh ? "สุ่มบ้าง" : "Spin"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
