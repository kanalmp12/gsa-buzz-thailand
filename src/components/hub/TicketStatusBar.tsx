"use client";

import { useEffect, useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { Archive, CheckCircle2, Clock, Plus, Zap } from "lucide-react";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { getBangkokWeekCountdown } from "@/lib/buzz";

export function TicketStatusBar() {
  const { locale, t } = useLocale();
  const { weeklySupportCount, wallet, ticketSummary, openSubmitSheet } =
    useAppShell();
  const [countdown, setCountdown] = useState(() => getBangkokWeekCountdown());

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getBangkokWeekCountdown());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const progressValue = Math.min(weeklySupportCount, 6);
  const allSubmitted = ticketSummary.submittedCount >= 3;
  const isDailyCapped = wallet.daily_buzz_count >= wallet.daily_buzz_limit;

  const ctaLabel =
    ticketSummary.remainingUnlockedCount > 0
      ? `${t.ticketBar.submitReady} (${ticketSummary.remainingUnlockedCount} ${t.ticketBar.readySuffix})`
      : allSubmitted
        ? t.ticketBar.allSubmitted
        : t.ticketBar.submitReady;

  const countdownText =
    locale === "th" ? countdown.formattedTh : countdown.formatted;

  return (
    <M3eCard
      variant="outlined"
      className="w-full"
      style={
        {
          "--m3e-outlined-card-container-color": "#FFFFFF",
          "--m3e-outlined-card-outline-color": "#E2E8F0",
        } as React.CSSProperties
      }
    >
      <div slot="content" className="flex flex-col gap-4">
        {/* Top row: Telemetry pills + primary Submit CTA */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0F172A] tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[#1A73E8] stroke-[1.75]" aria-hidden="true" />
              <span>
                Week {wallet.current_campaign_week} · {t.ticketBar.endsIn}{" "}
                {countdownText}
              </span>
            </span>

            {/* Daily Buzz Cap Pill */}
            <span
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold tabular-nums ${
                isDailyCapped
                  ? "border-[#EA4335]/30 bg-[#FCE8E6] text-[#A50E0E]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
              }`}
            >
              <Zap
                className={`h-3.5 w-3.5 stroke-[1.75] ${
                  isDailyCapped ? "text-[#EA4335]" : "text-[#9A4A00]"
                }`}
                aria-hidden="true"
              />
              <span>
                {t.ticketBar.dailyBuzzLabel}: {wallet.daily_buzz_count}/
                {wallet.daily_buzz_limit}
              </span>
            </span>

            {/* Dual-Currency Honey Wallet Pill */}
            <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#FBBC04]/45 bg-[#FEF7E0] px-3 py-1 text-xs font-semibold text-[#451A03] tabular-nums">
              <HoneyIcon className="h-3.5 w-3.5" />
              <span>{wallet.weekly_honey_earned}</span>
              <span className="font-medium text-[#9A4A00]">
                ({wallet.honey_spendable} {t.ticketBar.honeySpendableLabel})
              </span>
            </span>

            {/* University Buzz More + Backlog Vault status */}
            <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#1A73E8]/20 bg-[#E8F0FE] px-3 py-1 text-xs font-semibold text-[#174EA6] tabular-nums">
              <Archive className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
              <span>
                {wallet.weekly_buzz_more} Buzz More · Backlog{" "}
                {wallet.backlog_submitted_this_week}/{wallet.backlog_limit}
              </span>
            </span>
          </div>

          <M3eButton
            variant={ticketSummary.remainingUnlockedCount > 0 ? "filled" : "tonal"}
            className={
              ticketSummary.remainingUnlockedCount > 0
                ? "buzz-btn-primary taste-btn min-h-[48px] shrink-0"
                : "taste-btn min-h-[48px] shrink-0"
            }
            onClick={() => openSubmitSheet()}
          >
            {allSubmitted ? (
              <CheckCircle2 slot="icon" className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
            ) : (
              <Plus slot="icon" className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            )}
            {ctaLabel}
          </M3eButton>
        </div>

        {isDailyCapped ? (
          <div className="thai-safe rounded-xl border border-[#EA4335]/25 bg-[#FCE8E6] px-3.5 py-2 text-xs font-semibold text-[#A50E0E]">
            {t.ticketBar.dailyCapReached}
          </div>
        ) : null}

        {/* 6-step weekly unlock track */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#475569]">
              {t.ticketBar.trackLabel} ·{" "}
              <span className="tabular-nums font-semibold text-[#0F172A]">
                {weeklySupportCount}/6 {t.ticketBar.supportsLabel}
              </span>
            </span>
            <span className="tabular-nums font-semibold text-[#0F172A]">
              {ticketSummary.nextUnlockSupportsNeeded === 0
                ? t.ticketBar.allUnlocked
                : `${t.ticketBar.moreNeeded} ${ticketSummary.nextUnlockSupportsNeeded} ${t.ticketBar.moreNeededMid}${ticketSummary.unlockedCount + 1}`}
            </span>
          </div>
          <M3eLinearProgressIndicator
            mode="determinate"
            value={progressValue}
            max={6}
            className={weeklySupportCount >= 6 ? "buzz-meter-boosted" : "buzz-meter-active"}
            aria-label={`${t.ticketBar.trackLabel}: ${progressValue}/6`}
          />
        </div>

        {/* Clean 3-Ticket Mission Ledger (Concentric 12px inner radius) */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {ticketSummary.slots.map((slot) => {
            const title =
              slot.missionNumber === 1
                ? t.ticketBar.ticketFree
                : `${t.ticketBar.ticketPrefix}${slot.missionNumber} · ${slot.requiredSupports} ${t.ticketBar.supportsSuffix}`;

            if (slot.state === "used") {
              return (
                <div
                  key={slot.missionNumber}
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-[#34A853]"
                    />
                    <span className="truncate text-sm font-medium text-[#0F172A]">
                      {title}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#137333]">
                    {t.ticketBar.stateUsed}
                  </span>
                </div>
              );
            }

            if (slot.state === "unlocked") {
              return (
                <button
                  key={slot.missionNumber}
                  type="button"
                  onClick={() => openSubmitSheet(slot.missionNumber)}
                  className="taste-btn flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[#1A73E8]/45 bg-[#FFFFFF] px-3.5 py-2 text-left hover:border-[#1A73E8] hover:bg-[#E8F0FE]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-[#1A73E8]"
                    />
                    <span className="truncate text-sm font-semibold text-[#0F172A]">
                      {title}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[#1A73E8]">
                    {t.ticketBar.stateReady}
                  </span>
                </button>
              );
            }

            const isNextLockedTarget =
              slot.missionNumber === ticketSummary.unlockedCount + 1;

            return (
              <div
                key={slot.missionNumber}
                className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-3.5 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isNextLockedTarget ? "bg-[#FBBC04]" : "bg-[#94A3B8]"
                    }`}
                  />
                  <span className="truncate text-sm font-normal text-[#475569]">
                    {title}
                  </span>
                </div>
                <span
                  className={`shrink-0 tabular-nums text-xs font-semibold ${
                    isNextLockedTarget ? "text-[#9A4A00]" : "text-[#64748B]"
                  }`}
                >
                  {isNextLockedTarget
                    ? `${Math.min(weeklySupportCount, slot.requiredSupports)}/${slot.requiredSupports}`
                    : t.ticketBar.stateLocked}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </M3eCard>
  );
}
