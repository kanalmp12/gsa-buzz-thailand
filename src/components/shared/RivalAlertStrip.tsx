"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, TrendingUp, X } from "lucide-react";
import type { RivalAlertInfo } from "@/types/buzz";

interface RivalAlertStripProps {
  alert: RivalAlertInfo | null;
  locale: "th" | "en";
  actionHref?: string;
  onActionClick?: () => void;
}

export function RivalAlertStrip({
  alert,
  locale,
  actionHref,
  onActionClick,
}: RivalAlertStripProps) {
  const [dismissed, setDismissed] = useState(false);

  if (!alert || dismissed) return null;

  const isChase = alert.mode === "CHASE";

  const copyTh = isChase
    ? `${alert.rivalUniversity} นำ ${alert.myUniversity} อยู่แค่ ${alert.pointGap} แต้ม — ช่วยเพื่อนอีก ${alert.clipsNeeded} คลิปเพื่อแซงขึ้นอันดับ #${alert.rivalRank}`
    : `${alert.myUniversity} ครองอันดับ #1 นำ ${alert.rivalUniversity} อยู่ ${alert.pointGap} แต้ม — ช่วยอีก 1 คลิปเพื่อรักษาบัลลังก์`;

  const copyEn = isChase
    ? `${alert.rivalUniversity} leads ${alert.myUniversity} by just ${alert.pointGap} pts — support ${alert.clipsNeeded} more clip${alert.clipsNeeded > 1 ? "s" : ""} to claim #${alert.rivalRank}`
    : `${alert.myUniversity} holds #1 ahead of ${alert.rivalUniversity} by ${alert.pointGap} pts — keep the lead safe`;

  const actionLabel = isChase
    ? locale === "th"
      ? "ช่วยดันเลย"
      : "Overtake now"
    : locale === "th"
      ? "ดูอันดับ"
      : "View board";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-[#FAF9F6] px-4 py-3 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            isChase
              ? "bg-[#FEF3C7] text-[#B45309]"
              : "bg-[#E6F4EA] text-[#188038]"
          }`}
        >
          {isChase ? (
            <TrendingUp className="h-4 w-4 stroke-[2]" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-4 w-4 stroke-[2]" aria-hidden="true" />
          )}
        </span>
        <p className="thai-safe min-w-0 flex-1 text-xs font-medium leading-relaxed text-[#1E293B] sm:text-sm">
          {locale === "th" ? copyTh : copyEn}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {onActionClick ? (
          <button
            type="button"
            onClick={onActionClick}
            className="thai-safe inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#111315] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B]"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          </button>
        ) : actionHref ? (
          <Link
            href={actionHref}
            className="thai-safe inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#111315] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B]"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          </Link>
        ) : null}

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={locale === "th" ? "ซ่อนแจ้งเตือน" : "Dismiss alert"}
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-black/5 hover:text-[#111315]"
        >
          <X className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
