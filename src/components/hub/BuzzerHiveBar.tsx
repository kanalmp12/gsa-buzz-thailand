"use client";

import { useMemo } from "react";
import Link from "next/link";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import { ArrowRight, CheckCircle2, Flame, GraduationCap, Zap } from "lucide-react";
import { BUZZER_MILESTONES, TOTAL_CAMPAIGN_WEEKS } from "@/types/buzz";
import { computeBuzzerHiveStatus } from "@/lib/achievements";
import { M3eShapeMedallion } from "@/components/profile/M3eExpressivePrimitives";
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
  compact?: boolean;
}

/**
 * Layer-Cake metric #2 (above the fold): Batch 2 collective goal + my
 * university's live rank formatted with M3 Expressive tonal cards and wavy progress.
 */
export function BuzzerHiveBar({
  totalBuzzes,
  currentCampaignWeek,
  universityStanding = null,
  myUniversity,
  compact = false,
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
    <div
      className={`flex h-full flex-col gap-3.5 bg-surface-container-lowest text-on-surface ${
        compact ? "rounded-[24px] p-3.5" : "rounded-[28px] p-4 sm:p-5"
      }`}
    >
      {/* Headline: university rank first (highest signal for the reader) */}
      <div className="flex items-start gap-3">
        <M3eShapeMedallion
          shape="4-leaf-clover"
          hoverShape="8-leaf-clover"
          size={42}
          containerColor="var(--md-sys-color-secondary-container)"
          color="var(--md-sys-color-on-secondary-container)"
        >
          <GraduationCap className="h-5 w-5 stroke-[2]" aria-hidden="true" />
        </M3eShapeMedallion>
        <div className="min-w-0">
          <p className="thai-safe text-base font-bold leading-snug text-on-surface">
            {universityStanding && universityStanding.rank > 0 ? (
              <>
                {uniName} {isTh ? "อันดับ" : "rank"}{" "}
                <span className="tabular-nums text-on-secondary-container">{universityStanding.rank}</span>
                <span className="text-on-surface-variant/50"> · </span>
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
          <p className="thai-safe text-xs text-on-surface-variant">
            {universityStanding && universityStanding.total_universities > 0
              ? isTh
                ? `จาก ${universityStanding.total_universities} สถาบัน · Week ${currentCampaignWeek}/${TOTAL_CAMPAIGN_WEEKS}`
                : `of ${universityStanding.total_universities} universities · Week ${currentCampaignWeek}/${TOTAL_CAMPAIGN_WEEKS}`
              : `Week ${currentCampaignWeek}/${TOTAL_CAMPAIGN_WEEKS}`}
          </p>
        </div>
      </div>

      {/* Collective goal group (tonal container) */}
      <div className="flex flex-col gap-2.5 rounded-[20px] bg-surface-container-low p-3.5">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="tabular-nums text-lg font-bold tracking-tight text-on-surface">
            {status.total_buzzes.toLocaleString()}
          </span>
          <span className="tabular-nums text-xs font-semibold text-on-surface-variant">
            / {status.next_milestone.toLocaleString()} Buzzer
          </span>
          <span className="thai-safe text-xs text-on-surface-variant">
            {remainingToNext > 0
              ? isTh
                ? `· Batch 2 ขาดอีก ${remainingToNext.toLocaleString()}`
                : `· Batch 2 needs ${remainingToNext.toLocaleString()} more`
              : isTh
                ? "· ทะลุเป้า 10,000 แล้ว"
                : "· 10,000 goal reached"}
          </span>
        </div>

        <M3eLinearProgressIndicator
          mode="determinate"
          variant={remainingToNext > 0 ? "wavy" : "flat"}
          value={status.progress_pct}
          max={100}
          className="progress-indicator-primary"
          aria-label={isTh ? "ความคืบหน้ารัง Buzzer" : "Buzzer Hive progress"}
        />

        <ol className="grid grid-cols-5 gap-1.5" aria-label={isTh ? "เป้าหมาย Buzzer" : "Buzzer milestones"}>
          {BUZZER_MILESTONES.map((milestone) => {
            const reached = status.total_buzzes >= milestone;
            const isNext = status.next_milestone === milestone && !reached;
            return (
              <li
                key={milestone}
                className={`flex items-center justify-center gap-1 rounded-full px-1 py-1 text-[11px] tabular-nums ${
                  reached
                    ? "bg-secondary-container font-bold text-on-secondary-container"
                    : isNext
                      ? "bg-[#FBBC04] font-bold text-[#2B1D00]"
                      : "bg-surface-container-lowest/80 font-medium text-on-surface-variant"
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

      {/* Descriptive, left-anchored tonal link pills */}
      <div className="mt-auto flex flex-wrap items-center gap-2 text-xs font-semibold">
        <Link
          href="/community"
          className="m3e-morph-pill thai-safe inline-flex items-center gap-1 rounded-full bg-surface-container-low px-3 py-1.5 text-on-surface hover:bg-primary-container hover:text-on-primary-container"
        >
          {isTh ? "ทำเนียบบอส W1–W6" : "Boss Hall of Fame"}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          href="/guide"
          className="m3e-morph-pill thai-safe inline-flex items-center gap-1 rounded-full bg-surface-container-low px-3 py-1.5 text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        >
          {isTh ? "คัมภีร์ขึ้นฟีด" : "Playbook"}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link
          href="/feedback"
          className="m3e-morph-pill thai-safe inline-flex items-center gap-1 rounded-full bg-surface-container-low px-3 py-1.5 text-on-surface-variant hover:bg-primary-container hover:text-on-primary-container"
        >
          {isTh ? "แจ้งบัครับแต้ม" : "Feedback"}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
