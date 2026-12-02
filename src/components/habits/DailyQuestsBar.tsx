"use client";

import { useState } from "react";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Gift,
  Hexagon,
} from "lucide-react";
import { M3eShapeMedallion } from "@/components/profile/M3eExpressivePrimitives";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { runRewardAction } from "@/lib/rewards-client";
import { formatUniversityCompact } from "@/lib/universities";

export function DailyQuestsBar({ compact = false }: { compact?: boolean }) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    equippedFrame,
    habitState,
    applyRewardStatus,
    openGiftBoxModal,
    performCheckIn,
    openGachaModal,
    showToast,
  } = useAppShell();

  const [expanded, setExpanded] = useState(
    () => !habitState.dailyBoxClaimed,
  );

  const [isQueuing, setIsQueuing] = useState(false);
  const handleClaimDailyBox = async () => {
    if (isQueuing || !habitState.allQuestsDone || habitState.dailyBoxClaimed) return;
    setIsQueuing(true);
    const res = await runRewardAction("daily_quest").catch(() => null);
    setIsQueuing(false);
    if (!res) {
      showToast(isTh ? "ส่งรางวัลเข้ากล่องไม่สำเร็จ" : "Could not queue the daily reward.", "error");
      return;
    }
    applyRewardStatus(res);
    if (!res.queued) return;

    showToast(
      isTh
        ? `ส่งรางวัลภารกิจรายวัน (+${res.points} แต้ม + 1 สุ่มฟรี) เข้ากล่องรางวัล 24 ชม. แล้ว!`
        : `Daily Box (+${res.points} pts + 1 Free Spin) sent to your 24h Gift Vault!`,
      "success",
      {
        action: {
          label: isTh ? "เปิดกล่องรางวัล" : "Open Gift Vault",
          onClick: openGiftBoxModal,
        },
        duration: 6000,
      },
    );
  };

  const latestRarePull = habitState.recentTicker[0] ?? null;

  return (
    <section
      aria-label={isTh ? "ภารกิจรายวัน" : "Daily Quests"}
      className={`flex flex-col gap-3 bg-surface-container-lowest text-on-surface ${
        compact ? "rounded-[24px] p-3.5" : "rounded-[28px] p-4 sm:p-5"
      }`}
    >
      {/* Top Compact Summary Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex min-h-[40px] items-center gap-2.5 text-left"
        >
          <M3eShapeMedallion
            shape="6-sided-cookie"
            hoverShape="12-sided-cookie"
            size={40}
            containerColor="#FBBC04"
            color="#2B1D00"
          >
            <Gift className="h-[18px] w-[18px] stroke-[2.1]" aria-hidden="true" />
          </M3eShapeMedallion>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="thai-safe text-sm font-bold text-on-surface">
              {isTh ? "ภารกิจรายวัน" : "Daily Quests"}
            </span>
            <span className="tabular-nums rounded-full bg-surface-container-low px-2.5 py-0.5 text-xs font-bold text-on-surface-variant">
              {habitState.completedQuestCount}/{habitState.quests.length}
            </span>
            {habitState.gachaBoostRemaining > 0 ? (
              <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-primary-container px-2.5 py-0.5 text-[11px] font-bold text-on-primary-container">
                <Flame className="h-3 w-3 stroke-[2.2]" aria-hidden="true" />
                <span>
                  {isTh
                    ? `บูสต์ x2 (${habitState.gachaBoostRemaining})`
                    : `2x (${habitState.gachaBoostRemaining})`}
                </span>
              </span>
            ) : null}
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
          )}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {habitState.allQuestsDone && !habitState.dailyBoxClaimed ? (
            <button
              type="button"
              onClick={handleClaimDailyBox}
              disabled={isQueuing}
              className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-bold shadow-xs"
            >
              <Gift className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
              <span>
                {isTh
                  ? "รับกล่องรายวัน (+30 pts + 1 กาชาฟรี)"
                  : "Claim Daily Box (+30 pts + 1 Spin)"}
              </span>
            </button>
          ) : habitState.dailyBoxClaimed ? (
            <span className="thai-safe inline-flex min-h-9 items-center gap-1.5 rounded-full bg-secondary-container px-3 text-xs font-semibold text-on-secondary-container">
              <CheckCircle2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>{isTh ? "รับกล่องรายวันแล้ว" : "Daily Box claimed"}</span>
            </span>
          ) : null}

          <button
            type="button"
            onClick={openGachaModal}
            className={`m3e-morph-pill thai-safe inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold ${
              habitState.freeGachaSpins > 0
                ? "bg-primary-container text-on-primary-container shadow-xs hover:bg-[#FBBC04] hover:text-[#2B1D00]"
                : "bg-surface-container-low text-on-surface hover:bg-primary-container hover:text-on-primary-container"
            }`}
          >
            <Hexagon className="h-3.5 w-3.5 stroke-[2.1]" aria-hidden="true" />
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
        <div
          className={
            compact
              ? "grid grid-cols-1 gap-2 pt-0.5"
              : "grid grid-cols-1 gap-2.5 pt-0.5 sm:grid-cols-3"
          }
        >
          {habitState.quests.map((q) => (
            <div
              key={q.id}
              className={`flex flex-col gap-2.5 rounded-[20px] px-3.5 py-3 text-xs transition-colors ${
                q.done
                  ? "bg-secondary-container text-on-secondary-container"
                  : "bg-surface-container-low text-on-surface"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      q.done
                        ? "bg-secondary text-on-secondary"
                        : "bg-surface-container-lowest text-on-surface-variant"
                    }`}
                  >
                    {q.done ? (
                      <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                    ) : null}
                  </span>
                  <span className="thai-safe truncate font-semibold">
                    {isTh ? q.titleTh : q.titleEn}
                  </span>
                </div>

                {q.id === "checkin" && !q.done ? (
                  <button
                    type="button"
                    onClick={performCheckIn}
                    className="buzz-btn-honey m3e-morph-pill thai-safe shrink-0 rounded-full px-3 py-1 text-[11px] font-bold shadow-xs"
                  >
                    {isTh ? `เช็กอิน +${habitState.nextCheckInReward}` : `Check in +${habitState.nextCheckInReward}`}
                  </button>
                ) : (
                  <span className="tabular-nums shrink-0 font-bold">
                    {q.progress}/{q.target}
                  </span>
                )}
              </div>

              <M3eLinearProgressIndicator
                mode="determinate"
                variant={q.done ? "flat" : "wavy"}
                value={Math.min(q.progress, q.target)}
                max={q.target}
                className={q.done ? "progress-indicator-success" : "progress-indicator-primary"}
                aria-label={`${isTh ? q.titleTh : q.titleEn}: ${q.progress} / ${q.target}`}
              />
            </div>
          ))}
        </div>
      ) : null}

      {/* Subtle Live Gacha Rare Pull Ticker */}
      {latestRarePull ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-container-low px-3 py-2 text-[11px] text-on-surface-variant">
          <p className="thai-safe inline-flex min-w-0 items-center gap-2 truncate">
            <UserAvatar
              src={
                profile.nickname &&
                latestRarePull.nickname === profile.nickname
                  ? profile.avatar_url
                  : null
              }
              name={latestRarePull.nickname}
              size="xs"
              frame={
                profile.nickname &&
                latestRarePull.nickname === profile.nickname
                  ? equippedFrame
                  : null
              }
            />
            <span className="truncate">
              <strong className="font-semibold text-on-surface">
                {latestRarePull.nickname}
              </strong>
              {latestRarePull.university
                ? ` (${formatUniversityCompact(latestRarePull.university, locale) || latestRarePull.university})`
                : ""}{" "}
              {isTh ? "เพิ่งสุ่มกาชาได้" : "just pulled"}{" "}
              <strong className="font-semibold text-on-primary-container">
                {isTh ? latestRarePull.prizeLabelTh : latestRarePull.prizeLabelEn}
              </strong>
            </span>
          </p>
          <button
            type="button"
            onClick={openGachaModal}
            className="m3e-morph-pill thai-safe shrink-0 rounded-full bg-surface-container-lowest px-2.5 py-1 text-[11px] font-bold text-on-surface hover:bg-primary-container hover:text-on-primary-container"
          >
            {isTh ? "สุ่มบ้าง" : "Spin"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
