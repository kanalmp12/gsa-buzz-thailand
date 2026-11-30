"use client";

import { useEffect, useState } from "react";
import { Archive, CheckCircle2, ChevronDown, ChevronUp, Clock, Plus, Ticket, Zap } from "lucide-react";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { computeBacklogTicketSummary, getBangkokWeekCountdown } from "@/lib/buzz";

export function TicketStatusBar() {
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const { weeklySupportCount, wallet, ticketSummary, openSubmitSheet } =
    useAppShell();
  const [countdown, setCountdown] = useState(() => getBangkokWeekCountdown());
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getBangkokWeekCountdown());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const backlogTickets = computeBacklogTicketSummary(
    weeklySupportCount,
    wallet.backlog_submitted_this_week,
  );
  const totalReadyTickets =
    ticketSummary.remainingUnlockedCount + backlogTickets.remainingUnlockedCount;
  const isDailyCapped = wallet.daily_buzz_count >= wallet.daily_buzz_limit;

  const countdownText = isTh ? countdown.formattedTh : countdown.formatted;

  // Layer-Cake: the first locked ticket shows the exact gap ("ขาดอีก X Buzz"),
  // later locked tickets simply read "ล็อก" so the row stays scannable.
  const firstLockedMission = ticketSummary.slots.find((s) => s.state === "locked")?.missionNumber;

  return (
    <div className="flex h-full flex-col gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      {/* Headline: value first */}
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
          <Ticket className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="thai-safe text-base font-bold leading-snug text-[#0F172A]">
            {totalReadyTickets > 0
              ? isTh
                ? <>ส่งคลิปได้อีก <span className="tabular-nums text-[#1A73E8]">{totalReadyTickets}</span> ใบ</>
                : <><span className="tabular-nums text-[#1A73E8]">{totalReadyTickets}</span> tickets ready</>
              : isTh
                ? "ตั๋วสัปดาห์นี้ใช้ครบแล้ว"
                : "All tickets used this week"}
          </p>
          <p className="thai-safe text-xs text-[#64748B]">
            Week {wallet.current_campaign_week} · {t.ticketBar.endsIn} {countdownText}
          </p>
        </div>
      </div>

      {/* Ticket group (soft-tinted container) */}
      <div className="flex flex-col gap-2 rounded-xl bg-[#F8F9FA] p-3">
        <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-3" role="list">
          {ticketSummary.slots.map((slot) => {
            const isReady = slot.state === "unlocked";
            const isUsed = slot.state === "used";
            const gap = Math.max(0, slot.requiredSupports - weeklySupportCount);
            const label = isReady
              ? isTh ? "พร้อมใช้" : "Ready"
              : isUsed
                ? isTh ? "ส่งแล้ว" : "Sent"
                : slot.missionNumber === firstLockedMission && gap > 0
                  ? isTh ? `ขาดอีก ${gap} Buzz` : `${gap} Buzz to go`
                  : isTh ? "ล็อก" : "Locked";

            const inner = (
              <>
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    isReady ? "bg-[#1A73E8]" : isUsed ? "bg-[#34A853]" : "bg-[#CBD5E1]"
                  }`}
                />
                <span className="font-semibold">Ticket {slot.missionNumber}:</span>
                <span className="truncate">{label}</span>
              </>
            );

            return (
              <li key={slot.missionNumber}>
                {isReady ? (
                  <button
                    type="button"
                    onClick={() => openSubmitSheet(slot.missionNumber)}
                    className="taste-btn thai-safe flex min-h-[38px] w-full items-center gap-1.5 rounded-lg border border-[#1A73E8]/45 bg-white px-3 text-xs text-[#174EA6] hover:border-[#1A73E8] hover:bg-[#F0F7FF]"
                  >
                    {inner}
                  </button>
                ) : (
                  <span
                    className={`thai-safe flex min-h-[38px] w-full items-center gap-1.5 rounded-lg border px-3 text-xs ${
                      isUsed
                        ? "border-[#34A853]/30 bg-white text-[#137333]"
                        : "border-[#E2E8F0] bg-white text-[#64748B]"
                    }`}
                  >
                    {inner}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={() => openSubmitSheet()}
          className="taste-btn thai-safe inline-flex min-h-[34px] w-fit items-center gap-1.5 rounded-lg px-1 text-xs font-semibold text-[#9A4A00] hover:text-[#451A03]"
        >
          <Archive className="h-3.5 w-3.5 stroke-[1.9]" aria-hidden="true" />
          <span>
            {isTh
              ? `ตั๋วย้อนหลังพร้อมใช้ ${backlogTickets.remainingUnlockedCount} ใบ · รับ 1.5x Retro Bonus`
              : `${backlogTickets.remainingUnlockedCount} backlog tickets ready · 1.5x Retro Bonus`}
          </span>
        </button>
      </div>

      {/* Primary CTA stays in the main column (left-anchored, full-width on mobile) */}
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => openSubmitSheet()}
          className="taste-btn thai-safe inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1A73E8] px-4 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(26,115,232,0.22)] hover:bg-[#1557B0] sm:w-auto"
        >
          {totalReadyTickets > 0 ? (
            <Plus className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 stroke-[2]" aria-hidden="true" />
          )}
          <span>{isTh ? "ส่งลิงก์ภารกิจ" : "Submit mission link"}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowDetails((prev) => !prev)}
          aria-expanded={showDetails}
          className="thai-safe inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2 text-xs font-medium text-[#475569] transition-colors hover:text-[#0F172A]"
        >
          <span>{isTh ? "ดูโควตา Buzz & Honey" : "View Buzz & Honey quota"}</span>
          {showDetails ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Expandable Progressive Disclosure Drawer for Detailed Wallet & Countdown */}
      {showDetails ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-medium text-[#0F172A]">
              <Clock className="h-3.5 w-3.5 text-[#1A73E8]" aria-hidden="true" />
              <span>
                Week {wallet.current_campaign_week} · {t.ticketBar.endsIn}{" "}
                {countdownText}
              </span>
            </span>

            <span
              className={`tabular-nums inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                isDailyCapped
                  ? "border-[#EA4335]/30 bg-[#FCE8E6] text-[#A50E0E]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
              }`}
            >
              <Zap className="h-3.5 w-3.5 text-[#9A4A00]" aria-hidden="true" />
              <span>
                {t.ticketBar.dailyBuzzLabel}: {wallet.daily_buzz_count}/
                {wallet.daily_buzz_limit}
              </span>
            </span>

            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-lg border border-[#FBBC04]/45 bg-[#FEF7E0] px-2.5 py-1 font-medium text-[#451A03]">
              <HoneyIcon className="h-3.5 w-3.5" />
              <span>
                {wallet.weekly_honey_earned} Honey ({wallet.honey_spendable}{" "}
                {t.ticketBar.honeySpendableLabel})
              </span>
            </span>

            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-lg border border-[#1A73E8]/20 bg-[#E8F0FE] px-2.5 py-1 font-medium text-[#174EA6]">
              <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {wallet.weekly_buzz_more} Buzz More · Backlog{" "}
                {wallet.backlog_submitted_this_week}/{wallet.backlog_limit}
              </span>
            </span>
          </div>

          <span className="thai-safe text-[#64748B]">
            {isTh
              ? "ตั๋วปัจจุบันปลดล็อกที่ 0 / 3 / 6 Buzz · ตั๋วย้อนหลังปลดล็อกที่ 0 / 2 / 4 Buzz"
              : "Current tickets unlock at 0/3/6 Buzz · Backlog tickets unlock at 0/2/4 Buzz"}
          </span>
        </div>
      ) : null}
    </div>
  );
}
