"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Flame, GraduationCap, Zap } from "lucide-react";
import { BUZZER_MILESTONES, TOTAL_CAMPAIGN_WEEKS } from "@/types/buzz";
import { computeBuzzerHiveStatus } from "@/lib/achievements";
import { useLocale } from "@/components/i18n/LocaleContext";

export interface UniversityStanding {
  rank: number;
  university: string;
  weekly_buzz_more: number;
  total_universities: number;
}

interface BuzzerHiveBarProps {
  totalBuzzes: number;
  currentCampaignWeek: number;
  universityStanding?: UniversityStanding | null;
  myUniversity?: string;
}

/**
 * Layer-Cake metric #2 (above the fold): Batch 2 collective goal + my
 * university's live rank. Value-first headline, one progress bar, and
 * descriptive left-anchored links (no right-rail actions).
 */
export function BuzzerHiveBar({
  totalBuzzes,
  currentCampaignWeek,
  universityStanding = null,
  myUniversity,
}: BuzzerHiveBarProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const status = useMemo(
    () => computeBuzzerHiveStatus(totalBuzzes, currentCampaignWeek),
    [totalBuzzes, currentCampaignWeek],
  );

  const remainingToNext = Math.max(0, status.next_milestone - status.total_buzzes);
  const uniName = universityStanding?.university || myUniversity || "";

  return (
    <div className="flex h-full flex-col gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      {/* Headline: university rank first (highest signal for the reader) */}
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F4EA] text-[#137333]">
          <GraduationCap className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="thai-safe text-base font-bold leading-snug text-[#0F172A]">
            {universityStanding && universityStanding.rank > 0 ? (
              <>
                {uniName} {isTh ? "อันดับ" : "rank"}{" "}
                <span className="tabular-nums text-[#137333]">{universityStanding.rank}</span>
                <span className="text-[#94A3B8]"> · </span>
                <span className="tabular-nums">
                  {universityStanding.weekly_buzz_more.toLocaleString()}
                </span>{" "}
                Buzz More
              </>
            ) : (
              <>
                {uniName || (isTh ? "มหาลัยของคุณ" : "Your university")}
                {isTh ? " · ยังไม่มีอันดับสัปดาห์นี้" : " · not ranked yet this week"}
              </>
            )}
          </p>
          <p className="thai-safe text-xs text-[#64748B]">
            {universityStanding && universityStanding.total_universities > 0
              ? isTh
                ? `จาก ${universityStanding.total_universities} สถาบัน · Week ${currentCampaignWeek}/${TOTAL_CAMPAIGN_WEEKS}`
                : `of ${universityStanding.total_universities} universities · Week ${currentCampaignWeek}/${TOTAL_CAMPAIGN_WEEKS}`
              : `Week ${currentCampaignWeek}/${TOTAL_CAMPAIGN_WEEKS}`}
          </p>
        </div>
      </div>

      {/* Collective goal group (soft-tinted container) */}
      <div className="flex flex-col gap-2.5 rounded-xl bg-[#F8F9FA] p-3">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="tabular-nums text-lg font-extrabold tracking-tight text-[#0F172A]">
            {status.total_buzzes.toLocaleString()}
          </span>
          <span className="tabular-nums text-xs font-semibold text-[#475569]">
            / {status.next_milestone.toLocaleString()} Buzzer
          </span>
          <span className="thai-safe text-xs text-[#64748B]">
            {remainingToNext > 0
              ? isTh
                ? `· Batch 2 ขาดอีก ${remainingToNext.toLocaleString()}`
                : `· Batch 2 needs ${remainingToNext.toLocaleString()} more`
              : isTh
                ? "· ทะลุเป้า 10,000 แล้ว"
                : "· 10,000 goal reached"}
          </span>
        </div>

        <div
          className="relative h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(status.progress_pct)}
          aria-label={isTh ? "ความคืบหน้ารัง Buzzer" : "Buzzer Hive progress"}
        >
          <div
            className="h-full rounded-full bg-[#1A73E8] transition-[width] duration-500"
            style={{ width: `${Math.max(4, status.progress_pct)}%` }}
          />
        </div>

        <ol className="grid grid-cols-5 gap-1" aria-label={isTh ? "เป้าหมาย Buzzer" : "Buzzer milestones"}>
          {BUZZER_MILESTONES.map((milestone) => {
            const reached = status.total_buzzes >= milestone;
            const isNext = status.next_milestone === milestone && !reached;
            return (
              <li
                key={milestone}
                className={`flex items-center justify-center gap-1 rounded-lg px-1 py-1 text-[11px] tabular-nums ${
                  reached
                    ? "bg-[#E6F4EA] font-bold text-[#137333]"
                    : isNext
                      ? "bg-[#E8F0FE] font-bold text-[#174EA6]"
                      : "font-medium text-[#94A3B8]"
                }`}
              >
                {reached ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0 stroke-[2.2]" aria-hidden="true" />
                ) : isNext ? (
                  <Flame className="h-3 w-3 shrink-0 stroke-[2]" aria-hidden="true" />
                ) : (
                  <Zap className="h-3 w-3 shrink-0 stroke-[1.75]" aria-hidden="true" />
                )}
                {milestone >= 1000 ? `${milestone / 1000}k` : milestone}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Descriptive, left-anchored links */}
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold">
        <Link
          href="/community"
          className="taste-link thai-safe inline-flex items-center gap-1 text-[#1A73E8] hover:text-[#174EA6]"
        >
          {isTh ? "ดูทำเนียบบอส W1–W6" : "See Boss Hall of Fame W1–W6"}
          <ArrowRight className="taste-arrow h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          href="/guide"
          className="taste-link thai-safe inline-flex items-center gap-1 text-[#475569] hover:text-[#0F172A]"
        >
          {isTh ? "อ่านคัมภีร์ขึ้นฟีด" : "Read the feed playbook"}
          <ArrowRight className="taste-arrow h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          href="/feedback"
          className="taste-link thai-safe inline-flex items-center gap-1 text-[#9A4A00] hover:text-[#451A03]"
        >
          {isTh ? "แจ้งบัครับแต้มพิเศษ" : "Report a bug for bonus points"}
          <ArrowRight className="taste-arrow h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
