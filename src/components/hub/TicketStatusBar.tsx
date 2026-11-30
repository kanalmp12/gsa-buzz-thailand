"use client";

import { useEffect, useState } from "react";
import { M3eButton } from "@m3e/react/button";
import { M3eCard } from "@m3e/react/card";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { CheckCircle2, Clock, Plus } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { getBangkokWeekCountdown } from "@/lib/buzz";

export function TicketStatusBar() {
  const { locale, t } = useLocale();
  const { weeklySupportCount, ticketSummary, openSubmitSheet } = useAppShell();
  const [countdown, setCountdown] = useState(() => getBangkokWeekCountdown());

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getBangkokWeekCountdown());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const progressValue = Math.min(weeklySupportCount, 6);
  const allSubmitted = ticketSummary.submittedCount >= 3;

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
          "--m3e-outlined-card-outline-color": "rgba(26, 26, 24, 0.08)",
        } as React.CSSProperties
      }
    >
      <div slot="content" className="flex flex-col gap-4">
        {/* Top row: Bangkok week countdown + primary Submit CTA */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-3 py-1 text-xs font-medium text-[#1A1A18] tabular-nums">
              <Clock className="h-4 w-4 text-[#575752] stroke-[1.5]" aria-hidden="true" />
              <span>
                {t.ticketBar.weekPrefix} {countdown.weekNumber} · {t.ticketBar.endsIn}{" "}
                {countdownText}
              </span>
            </span>

            <span className="tabular-nums text-xs font-medium text-[#575752]">
              {ticketSummary.submittedCount}/3 {t.ticketBar.submittedLabel} ·{" "}
              {weeklySupportCount}/6 {t.ticketBar.supportsLabel}
            </span>
          </div>

          <M3eButton
            variant={ticketSummary.remainingUnlockedCount > 0 ? "filled" : "tonal"}
            className={
              ticketSummary.remainingUnlockedCount > 0
                ? "buzz-btn-primary min-h-[48px] shrink-0"
                : "min-h-[48px] shrink-0"
            }
            onClick={() => openSubmitSheet()}
          >
            {allSubmitted ? (
              <CheckCircle2 slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            ) : (
              <Plus slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            )}
            {ctaLabel}
          </M3eButton>
        </div>

        {/* 6-step weekly unlock track */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#575752]">{t.ticketBar.trackLabel}</span>
            <span className="tabular-nums font-medium text-[#1A1A18]">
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

        {/* Quiet 3-Ticket Mission Ledger */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {ticketSummary.slots.map((slot) => {
            const title =
              slot.missionNumber === 1
                ? t.ticketBar.ticketFree
                : `${t.ticketBar.ticketPrefix}${slot.missionNumber} · ${slot.requiredSupports} ${t.ticketBar.supportsSuffix}`;

            if (slot.state === "used") {
              return (
                <div
                  key={slot.missionNumber}
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-[#188038]"
                    />
                    <span className="truncate text-sm font-medium text-[#1A1A18]">
                      {title}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-[#188038]">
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
                  className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[#1A73E8]/40 bg-[#FFFFFF] px-3 py-2 text-left transition-colors hover:bg-[#F7F7F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-[#1A73E8]"
                    />
                    <span className="truncate text-sm font-semibold text-[#1A1A18]">
                      {title}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#1A73E8]">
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
                className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F1F1EE] px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isNextLockedTarget ? "bg-[#FBBC04]" : "bg-[#7A7A74]"
                    }`}
                  />
                  <span className="truncate text-sm font-normal text-[#575752]">
                    {title}
                  </span>
                </div>
                <span
                  className={`shrink-0 tabular-nums text-xs font-medium ${
                    isNextLockedTarget ? "text-[#291F00]" : "text-[#7A7A74]"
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
