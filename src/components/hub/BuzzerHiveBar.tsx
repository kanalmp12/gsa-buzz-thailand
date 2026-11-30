"use client";

import { useMemo } from "react";
import Link from "next/link";
import { BookOpen, Bug, CheckCircle2, Flame, Sparkles, Zap } from "lucide-react";
import { BUZZER_MILESTONES, TOTAL_CAMPAIGN_WEEKS } from "@/types/buzz";
import { computeBuzzerHiveStatus } from "@/lib/achievements";
import { useLocale } from "@/components/i18n/LocaleContext";
import { BuzzBoltIcon } from "@/components/icons/PlatformIcons";

interface BuzzerHiveBarProps {
  totalBuzzes: number;
  currentCampaignWeek: number;
}

export function BuzzerHiveBar({
  totalBuzzes,
  currentCampaignWeek,
}: BuzzerHiveBarProps) {
  const { locale } = useLocale();
  const status = useMemo(
    () => computeBuzzerHiveStatus(totalBuzzes, currentCampaignWeek),
    [totalBuzzes, currentCampaignWeek],
  );

  const remainingToNext = Math.max(
    0,
    status.next_milestone - status.total_buzzes,
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      {/* Top Row: Buzzer Counter + 11-Week Campaign Timeline + Playbook/Bug Bounty Links */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* Custom SVG Honeycomb Buzzer Badge */}
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F172A] text-[#FBBC04] shadow-[0_2px_8px_rgba(15,23,42,0.12)]">
            <svg
              viewBox="0 0 36 36"
              className="h-7 w-7"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M18 3.5 30.5 10.7v14.6L18 32.5 5.5 25.3V10.7L18 3.5Z"
                stroke="#FBBC04"
                strokeWidth="2"
                fill="rgba(251,188,4,0.12)"
              />
              <path
                d="M19.5 9.5 12.5 19h5.2l-1 7.5 7-9.5h-5.2l1-7.5Z"
                fill="#FBBC04"
              />
            </svg>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1A73E8]">
                {locale === "th"
                  ? "พลังรังผึ้งรวม (Global Buzzer Hive)"
                  : "Global Buzzer Hive"}
              </span>
              <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                <span>
                  Week {currentCampaignWeek} / {TOTAL_CAMPAIGN_WEEKS}
                </span>
              </span>
            </div>

            <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
              <span className="tabular-nums text-xl font-extrabold tracking-tight text-[#0F172A]">
                {status.total_buzzes.toLocaleString()}
              </span>
              <span className="tabular-nums text-xs font-semibold text-[#475569]">
                / {status.next_milestone.toLocaleString()} Buzzer
              </span>
              <span className="thai-safe text-xs text-[#64748B]">
                {remainingToNext > 0
                  ? locale === "th"
                    ? `(อีก ${remainingToNext.toLocaleString()} ครั้งจะปลดล็อกเป้าหมายถัดไป!)`
                    : `(${remainingToNext.toLocaleString()} more to unlock next milestone!)`
                  : locale === "th"
                    ? "ทะลุเป้าหมายสูงสุด 10,000 Buzzer แล้ว!"
                    : "10,000 Buzzer Grand Goal Reached!"}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Links to Strategy Playbook & Bug Bounty */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href="/guide"
            className="taste-btn thai-safe inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#1A73E8] stroke-[1.75]" aria-hidden="true" />
            <span>
              {locale === "th" ? "คัมภีร์ขึ้นฟีด & กติกา" : "Leader Playbook"}
            </span>
          </Link>
          <Link
            href="/feedback"
            className="taste-btn thai-safe inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#FBBC04]/50 bg-[#FEF7E0]/75 px-3 text-xs font-semibold text-[#9A4A00] hover:bg-[#FEF7E0]"
          >
            <Bug className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            <span>
              {locale === "th"
                ? "แจ้งบัค / เสนอแนะ (+แต้มพิเศษ)"
                : "Bug Bounty (+Bonus)"}
            </span>
          </Link>
        </div>
      </div>

      {/* Milestone Track Bar: 500 -> 1,000 -> 3,000 -> 5,000 -> 10,000 */}
      <div className="mt-3.5 flex flex-col gap-2">
        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#1A73E8] via-[#34A853] to-[#FBBC04] transition-all duration-500"
            style={{ width: `${Math.max(4, status.progress_pct)}%` }}
          />
        </div>

        <div className="grid grid-cols-5 gap-1.5 pt-0.5">
          {BUZZER_MILESTONES.map((milestone) => {
            const reached = status.total_buzzes >= milestone;
            const isNext = status.next_milestone === milestone && !reached;
            return (
              <div
                key={milestone}
                className={`flex items-center justify-between gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] transition-colors ${
                  reached
                    ? "border-[#34A853]/40 bg-[#E6F4EA]/70 font-bold text-[#137333]"
                    : isNext
                      ? "border-[#1A73E8] bg-[#E8F0FE]/65 font-bold text-[#174EA6]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] font-medium text-[#64748B]"
                }`}
              >
                <span className="tabular-nums">
                  {milestone.toLocaleString()}
                </span>
                {reached ? (
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-[#188038] stroke-[2.2]"
                    aria-hidden="true"
                  />
                ) : isNext ? (
                  <Flame
                    className="h-3.5 w-3.5 shrink-0 text-[#1A73E8] stroke-[2]"
                    aria-hidden="true"
                  />
                ) : (
                  <Zap
                    className="h-3 w-3 shrink-0 text-[#94A3B8] stroke-[1.75]"
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom 11-Week Waterfall Notice */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5 text-[11px] text-[#475569]">
        <span className="thai-safe inline-flex items-center gap-1.5">
          <BuzzBoltIcon className="h-3 w-3" />
          <span>
            {locale === "th"
              ? `ทุกการช่วยดูคลิปเพื่อนครบ 25 วิ + คอมเมนต์ รัง Buzzer จะนับ +1 ทันที · มีตั๋วลงย้อนหลังฟรี 3 ใบ/สัปดาห์ (0 / 2 / 4 Buzz)`
              : "Every 25s watch + comment adds +1 to the Buzzer Hive · 3 Backlog Tickets/week (0 / 2 / 4 Buzz)"}
          </span>
        </span>
        <span className="thai-safe inline-flex items-center gap-1 font-semibold text-[#9A4A00]">
          <Sparkles className="h-3 w-3 stroke-[2]" aria-hidden="true" />
          <span>
            {locale === "th"
              ? `เมื่อจบ Week ${currentCampaignWeek} คลิปจะย้ายเข้าคลื่นย้อนหลัง (1.5x Bonus) เพื่อเริ่มคลื่น Week ${Math.min(TOTAL_CAMPAIGN_WEEKS, currentCampaignWeek + 1)}`
              : `After Week ${currentCampaignWeek}, clips cascade into Retro 1.5x as Week ${Math.min(TOTAL_CAMPAIGN_WEEKS, currentCampaignWeek + 1)} begins`}
          </span>
        </span>
      </div>
    </div>
  );
}
