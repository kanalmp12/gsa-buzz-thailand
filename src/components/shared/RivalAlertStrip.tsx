"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck, TrendingUp, X } from "lucide-react";
import { M3eShapeMedallion } from "@/components/profile/M3eExpressivePrimitives";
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
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-[24px] px-4 py-3.5 ${
        isChase
          ? "bg-primary-container/60 text-on-surface"
          : "bg-secondary-container/70 text-on-surface"
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <M3eShapeMedallion
          shape={isChase ? "sunny" : "4-leaf-clover"}
          size={38}
          containerColor={isChase ? "#FBBC04" : "var(--md-sys-color-secondary-container)"}
          color={isChase ? "#2B1D00" : "var(--md-sys-color-on-secondary-container)"}
        >
          {isChase ? (
            <TrendingUp className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
          )}
        </M3eShapeMedallion>
        <p className="thai-safe min-w-0 flex-1 text-xs font-semibold leading-relaxed text-on-surface sm:text-sm">
          {locale === "th" ? copyTh : copyEn}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {onActionClick ? (
          <button
            type="button"
            onClick={onActionClick}
            className={`m3e-morph-pill thai-safe inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold shadow-xs ${
              isChase
                ? "buzz-btn-honey"
                : "bg-secondary text-on-secondary hover:opacity-95"
            }`}
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          </button>
        ) : actionHref ? (
          <Link
            href={actionHref}
            className={`m3e-morph-pill thai-safe inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold shadow-xs ${
              isChase
                ? "buzz-btn-honey"
                : "bg-secondary text-on-secondary hover:opacity-95"
            }`}
          >
            <span>{actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          </Link>
        ) : null}

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={locale === "th" ? "ซ่อนแจ้งเตือน" : "Dismiss alert"}
          className="flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container-lowest/70 hover:text-on-surface"
        >
          <X className="h-4 w-4 stroke-[1.9]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
