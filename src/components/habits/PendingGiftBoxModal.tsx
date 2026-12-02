"use client";

import { useEffect, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { CheckCircle2, Clock, Gift, Sparkles, X } from "lucide-react";
import type { PendingGiftItem } from "@/types/buzz";

interface PendingGiftBoxModalProps {
  open: boolean;
  gifts: PendingGiftItem[];
  locale: "th" | "en";
  onClaimAll: () => Promise<{
    claimedCount: number;
    totalPoints: number;
    totalFreeSpins: number;
  }>;
  onClose: () => void;
}

function formatRemainingTime(expiresAt: string, nowMs: number): string {
  const diff = Math.max(0, new Date(expiresAt).getTime() - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function PendingGiftBoxModal({
  open,
  gifts,
  locale,
  onClaimAll,
  onClose,
}: PendingGiftBoxModalProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claiming, setClaiming] = useState(false);
  const [claimedSummary, setClaimedSummary] = useState<{
    claimedCount: number;
    totalPoints: number;
    totalFreeSpins: number;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setClaimedSummary(null);
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const totalPendingPts = gifts.reduce((sum, g) => sum + (g.points || 0), 0);
  const totalPendingSpins = gifts.reduce(
    (sum, g) => sum + (g.freeSpins || 0),
    0,
  );

  const handleClaim = async () => {
    if (claiming) return;
    setClaiming(true);
    try {
      const res = await onClaimAll();
      if (res.claimedCount > 0) setClaimedSummary(res);
    } catch {
      toast.error(locale === "th" ? "รับรางวัลไม่สำเร็จ กรุณาลองอีกครั้ง" : "Could not claim rewards. Try again.");
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={locale === "th" ? "กล่องรางวัลรอรับ" : "Pending Gift Box"}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[460px] flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-[0_24px_64px_rgba(15,23,42,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-black/5 px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B45309]">
              <Gift className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <h2 className="thai-safe text-base font-bold text-[#111315]">
                {locale === "th" ? "กล่องรางวัลรอรับ (24 ชม.)" : "24h Pending Gift Vault"}
              </h2>
              <p className="thai-safe text-xs text-[#64748B]">
                {locale === "th"
                  ? "กดรับก่อนหมดเวลา 24 ชม. เพื่อบวกคะแนนให้มหาลัยทันที"
                  : "Claim within 24 hours to credit your university score"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-black/5 bg-[#FAF9F6] text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#111315]"
          >
            <X className="h-4 w-4 stroke-[1.75]" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-6 py-5">
          {claimedSummary ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#188038]/15 bg-[#F2FBF5] px-5 py-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#188038] text-white">
                <CheckCircle2 className="h-6 w-6 stroke-[2]" />
              </span>
              <h3 className="thai-safe text-base font-bold text-[#111315]">
                {locale === "th"
                  ? "รับรางวัลทั้งหมดเรียบร้อยแล้ว"
                  : "All rewards claimed"}
              </h3>
              <p className="thai-safe text-sm font-semibold text-[#188038]">
                {claimedSummary.totalPoints > 0
                  ? `+${claimedSummary.totalPoints} ${locale === "th" ? "แต้มมหาลัย" : "Uni Pts"}`
                  : ""}
                {claimedSummary.totalPoints > 0 && claimedSummary.totalFreeSpins > 0
                  ? " · "
                  : ""}
                {claimedSummary.totalFreeSpins > 0
                  ? `+${claimedSummary.totalFreeSpins} ${locale === "th" ? "สุ่มกาชาฟรี" : "Free Spins"}`
                  : ""}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="thai-safe mt-1 inline-flex min-h-[40px] items-center rounded-full bg-[#111315] px-5 text-xs font-semibold text-white hover:bg-[#1E293B]"
              >
                {locale === "th" ? "ปิดหน้าต่าง" : "Done"}
              </button>
            </div>
          ) : gifts.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-black/5 bg-[#FAF9F6] px-5 py-10 text-center">
              <Sparkles className="h-6 w-6 text-[#94A3B8] stroke-[1.5]" />
              <p className="thai-safe text-sm font-semibold text-[#111315]">
                {locale === "th"
                  ? "ยังไม่มีรางวัลค้างรับในกล่อง"
                  : "Your gift vault is clear"}
              </p>
              <p className="thai-safe max-w-xs text-xs leading-relaxed text-[#64748B]">
                {locale === "th"
                  ? "ทำภารกิจรายวัน ปลดล็อกตราความสำเร็จ หรือรับสิทธิ์คลิปที่เพื่อนแอบช่วยดัน เพื่อสะสมรางวัลเข้ากล่องนี้"
                  : "Complete Daily Quests, unlock achievements, or claim Shadow Boost clips to collect rewards here."}
              </p>
            </div>
          ) : (
            <>
              {gifts.map((gift) => (
                <div
                  key={gift.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-black/[0.06] bg-[#FAF9F6] p-4"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="thai-safe text-sm font-semibold text-[#111315]">
                      {locale === "th" ? gift.titleTh : gift.titleEn}
                    </span>
                    {gift.subtitleTh || gift.subtitleEn ? (
                      <span className="thai-safe text-xs text-[#64748B]">
                        {locale === "th"
                          ? gift.subtitleTh || gift.subtitleEn
                          : gift.subtitleEn || gift.subtitleTh}
                      </span>
                    ) : null}
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {gift.points > 0 ? (
                        <span className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#B45309] ring-1 ring-black/5">
                          +{gift.points} pts
                        </span>
                      ) : null}
                      {gift.freeSpins > 0 ? (
                        <span className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#1A73E8] ring-1 ring-black/5">
                          +{gift.freeSpins}{" "}
                          {locale === "th" ? "สุ่มฟรี" : "Free Spin"}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[#475569] ring-1 ring-black/5">
                    <Clock className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                    <span>{formatRemainingTime(gift.expires_at, nowMs)}</span>
                  </span>
                </div>
              ))}
            </>
          )}
        </div>

        {/* Claim All Footer */}
        {!claimedSummary && gifts.length > 0 ? (
          <div className="flex flex-col gap-2 border-t border-black/5 bg-[#FAF9F6] px-6 py-4">
            <div className="flex items-center justify-between text-xs text-[#475569]">
              <span className="thai-safe">
                {locale === "th"
                  ? `รวมทั้งหมด ${gifts.length} รายการ`
                  : `${gifts.length} pending reward${gifts.length > 1 ? "s" : ""}`}
              </span>
              <span className="font-bold tabular-nums text-[#111315]">
                {totalPendingPts > 0 ? `+${totalPendingPts} pts` : ""}
                {totalPendingPts > 0 && totalPendingSpins > 0 ? " · " : ""}
                {totalPendingSpins > 0
                  ? `+${totalPendingSpins} ${locale === "th" ? "สุ่มฟรี" : "spins"}`
                  : ""}
              </span>
            </div>
            <button
              type="button"
              onClick={handleClaim}
              disabled={claiming}
              className="thai-safe inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#111315] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B]"
            >
              <Gift className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              <span>
                {locale === "th"
                  ? "เปิดรับรางวัลทั้งหมด"
                  : "Claim All Rewards"}
              </span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
