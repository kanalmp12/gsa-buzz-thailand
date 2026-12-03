"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Archive, CheckCircle2, ChevronDown, ChevronUp, Clock, MapPin, Plus, Ticket, Zap } from "lucide-react";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { M3eShapeMedallion } from "@/components/profile/M3eExpressivePrimitives";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { computeBacklogTicketSummary, getBangkokWeekCountdown } from "@/lib/buzz";

export function TicketStatusBar({ compact = false }: { compact?: boolean }) {
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const { isSupporter, weeklySupportCount, wallet, ticketSummary, openSubmitSheet } =
    useAppShell();
  const [countdown, setCountdown] = useState(() => getBangkokWeekCountdown());
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getBangkokWeekCountdown());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  if (isSupporter) {
    return (
      <div
        className={`flex h-full flex-col justify-between gap-3.5 bg-surface-container-lowest text-on-surface ${
          compact ? "rounded-[24px] p-3.5" : "rounded-[28px] p-4 sm:p-5"
        }`}
      >
        <div className="flex items-start gap-3">
          <M3eShapeMedallion
            shape="sunny"
            hoverShape="8-leaf-clover"
            size={42}
            containerColor="var(--md-sys-color-secondary-container)"
            color="var(--md-sys-color-on-secondary-container)"
          >
            <MapPin className="h-5 w-5 stroke-[2.1]" aria-hidden="true" />
          </M3eShapeMedallion>
          <div className="min-w-0">
            <p className="thai-safe text-base font-bold leading-snug text-on-surface">
              {isTh ? "โหมดกองเชียร์มหาลัย" : "Campus Supporter Mode"}
            </p>
            <p className="thai-safe mt-1 text-xs leading-relaxed text-on-surface-variant">
              {isTh
                ? "ดูคลิปและส่งกำลังใจให้เพื่อนตัวแทน GSA เพื่อรับ +5 แต้มเข้าคะแนนสถาบันและจังหวัดของคุณได้ไม่จำกัด!"
                : "Watch & Buzz GSA clips for +5 pts straight to your campus & province territory."}
            </p>
          </div>
        </div>
        <Link
          href="/community#territory-map"
          className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-xs font-bold shadow-xs"
        >
          <MapPin className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
          <span>{isTh ? "เปิดดูแผนที่ 77 จังหวัด" : "View Live 77-Province Map"}</span>
        </Link>
      </div>
    );
  }

  const backlogTickets = computeBacklogTicketSummary(
    weeklySupportCount,
    wallet.backlog_submitted_this_week,
  );
  const totalReadyTickets =
    ticketSummary.remainingUnlockedCount + backlogTickets.remainingUnlockedCount;

  const countdownText = isTh ? countdown.formattedTh : countdown.formatted;

  const firstLockedMission = ticketSummary.slots.find((s) => s.state === "locked")?.missionNumber;

  return (
    <div
      className={`flex h-full flex-col gap-3.5 bg-surface-container-lowest text-on-surface ${
        compact ? "rounded-[24px] p-3.5" : "rounded-[28px] p-4 sm:p-5"
      }`}
    >
      {/* Headline: value first */}
      <div className="flex items-start gap-3">
        <M3eShapeMedallion
          shape="sunny"
          hoverShape="very-sunny"
          size={42}
          containerColor="#FBBC04"
          color="#2B1D00"
        >
          <Ticket className="h-5 w-5 stroke-[2.1]" aria-hidden="true" />
        </M3eShapeMedallion>
        <div className="min-w-0">
          <p className="thai-safe text-base font-bold leading-snug text-on-surface">
            {totalReadyTickets > 0
              ? isTh
                ? <>ส่งคลิปได้อีก <span className="tabular-nums text-on-primary-container">{totalReadyTickets}</span> ใบ</>
                : <><span className="tabular-nums text-on-primary-container">{totalReadyTickets}</span> tickets ready</>
              : isTh
                ? "ตั๋วสัปดาห์นี้ใช้ครบแล้ว"
                : "All tickets used this week"}
          </p>
          <p className="thai-safe text-xs text-on-surface-variant">
            {totalReadyTickets > 0
              ? isTh
                ? "เอาคลิปเก่าที่เคยลงแล้วมาวางได้เลย ไม่ต้องถ่ายใหม่!"
                : "Paste any existing clip — no need to film new!"
              : `Week ${wallet.current_campaign_week} · ${t.ticketBar.endsIn} ${countdownText}`}
          </p>
        </div>
      </div>

      {/* Ticket group (tonal container) */}
      <div className="flex flex-col gap-2.5 rounded-[20px] bg-surface-container-low p-3.5">
        <ul
          className={
            compact ? "grid grid-cols-1 gap-2" : "grid grid-cols-1 gap-2 sm:grid-cols-3"
          }
          role="list"
        >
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
                    isReady
                      ? "bg-[#FBBC04]"
                      : isUsed
                        ? "bg-secondary"
                        : "bg-outline-variant"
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
                    className="m3e-morph-pill thai-safe flex min-h-10 w-full items-center gap-1.5 rounded-2xl bg-primary-container px-3 text-xs font-semibold text-on-primary-container hover:bg-[#FBBC04] hover:text-[#2B1D00]"
                  >
                    {inner}
                  </button>
                ) : (
                  <span
                    className={`thai-safe flex min-h-10 w-full items-center gap-1.5 rounded-2xl px-3 text-xs ${
                      isUsed
                        ? "bg-secondary-container font-medium text-on-secondary-container"
                        : "bg-surface-container-lowest text-on-surface-variant"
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
          className="m3e-morph-pill thai-safe inline-flex min-h-9 w-fit items-center gap-1.5 rounded-full bg-surface-container-lowest px-3 text-xs font-semibold text-on-primary-container hover:bg-primary-container"
        >
          <Archive className="h-3.5 w-3.5 stroke-[1.9]" aria-hidden="true" />
          <span>
            {isTh
              ? `ตั๋วย้อนหลังพร้อมใช้ ${backlogTickets.remainingUnlockedCount} ใบ · 1.5x Retro Bonus`
              : `${backlogTickets.remainingUnlockedCount} backlog tickets ready · 1.5x Retro Bonus`}
          </span>
        </button>
      </div>

      {/* Primary CTA in Brand Yellow M3E Pill */}
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => openSubmitSheet()}
          className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold shadow-xs sm:w-auto"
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
          className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center gap-1 rounded-full px-3 text-xs font-semibold text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
        >
          <span>{isTh ? "ดูสถานะ Buzz & Honey" : "View Buzz & Honey status"}</span>
          {showDetails ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Expandable Progressive Disclosure Drawer for Detailed Wallet & Countdown */}
      {showDetails ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/50 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1 font-medium text-on-surface">
              <Clock className="h-3.5 w-3.5 text-on-primary-container" aria-hidden="true" />
              <span>
                Week {wallet.current_campaign_week} · {t.ticketBar.endsIn}{" "}
                {countdownText}
              </span>
            </span>

            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1 font-medium text-on-surface">
              <Zap className="h-3.5 w-3.5 text-on-primary-container" aria-hidden="true" />
              <span>
                {t.ticketBar.dailyBuzzLabel}: {wallet.daily_buzz_count} (
                {isTh ? "ไม่จำกัด" : "Unlimited"})
              </span>
            </span>

            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-primary-container px-3 py-1 font-semibold text-on-primary-container">
              <HoneyIcon className="h-3.5 w-3.5" />
              <span>
                {wallet.weekly_honey_earned} Honey ({wallet.honey_spendable}{" "}
                {t.ticketBar.honeySpendableLabel})
              </span>
            </span>

            <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1 font-medium text-on-surface">
              <Ticket className="h-3.5 w-3.5 text-on-primary-container" aria-hidden="true" />
              <span>
                {wallet.weekly_buzz_more} Buzz More · Backlog{" "}
                {wallet.backlog_submitted_this_week}/{wallet.backlog_limit}
              </span>
            </span>
          </div>

          <span className="thai-safe text-on-surface-variant">
            {isTh
              ? "ตั๋วปัจจุบันปลดล็อกที่ 0 / 3 / 6 Buzz · ตั๋วย้อนหลังปลดล็อกที่ 0 / 2 / 4 Buzz"
              : "Current tickets unlock at 0/3/6 Buzz · Backlog tickets unlock at 0/2/4 Buzz"}
          </span>
        </div>
      ) : null}
    </div>
  );
}
