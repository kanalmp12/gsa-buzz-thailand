"use client";

import { useState } from "react";
import { Check, Copy, Megaphone } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  readLocalBackup,
  recordSquadReferralShare,
  syncLocalBonusPointsToServer,
} from "@/lib/local-backup";
import { formatUniversityCompact } from "@/lib/universities";

export interface SquadReferralButtonProps {
  variant?: "banner" | "compact";
  className?: string;
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function SquadReferralButton({
  variant = "banner",
  className = "",
}: SquadReferralButtonProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, setWallet, showToast } = useAppShell();
  const [copied, setCopied] = useState(false);

  const gsaCode = (profile.gsa_id || "GSABUZZ").trim().toUpperCase();
  const compactUni =
    formatUniversityCompact(profile.university, locale) ||
    profile.university ||
    "GSA Thailand";

  const handleCopyInvite = async () => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://gsa-buzz-thailand.vercel.app";
    const inviteUrl = `${origin}/?ref=${encodeURIComponent(gsaCode)}`;
    const inviteMessage = isTh
      ? `มาช่วยกันรดน้ำต้นไม้ Buzz Tree 10,000 และแบก ${compactUni} ขึ้นโพเดียมอันดับ 1 ใน GSA Buzz กัน! เข้าผ่านลิงก์นี้รับทันที +30 แต้มมหาลัย: ${inviteUrl}`
      : `Help grow Thailand's 10,000 Buzz Tree & carry ${compactUni} to #1 on GSA Buzz! Join via my link for +30 University Pts: ${inviteUrl}`;

    await copyTextSafe(inviteMessage);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2600);

    const prevCount = readLocalBackup(profile.uid).referralCount;
    const { referralCount, addedPoints } = recordSquadReferralShare(
      profile.uid,
      profile.university,
    );

    if (addedPoints > 0) {
      setWallet((prev) => ({
        ...prev,
        weekly_buzz_more: prev.weekly_buzz_more + addedPoints,
        season_buzz_more: prev.season_buzz_more + addedPoints,
      }));
      void syncLocalBonusPointsToServer(profile.uid);
    }

    const cappedProgress = Math.min(3, referralCount);
    if (addedPoints > 0) {
      showToast(
        isTh
          ? `คัดลอกลิงก์ชวนเพื่อนแล้ว · +${addedPoints} แต้มมหาลัย (คืบหน้าเหรียญผู้ปลุกระดม ${cappedProgress}/3)`
          : `Invite link copied · +${addedPoints} Uni Pts (Squad Recruiter ${cappedProgress}/3)`,
        "success",
      );
    } else {
      showToast(
        isTh
          ? `คัดลอกข้อความชวนเพื่อนแล้ว (${prevCount >= 3 ? "ปลดล็อกเหรียญผู้ปลุกระดมแล้ว!" : `${cappedProgress}/3`}) ส่งลงกลุ่มม.ได้เลย`
          : "Invite message copied! Paste it into your campus GSA group chat.",
        "info",
      );
    }
  };

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={() => void handleCopyInvite()}
        className={`taste-btn thai-safe inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#FBBC04]/70 bg-[#FEF7E0] px-3.5 py-1.5 text-xs font-bold text-[#451A03] transition-colors hover:bg-[#FDE68A] ${className}`}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 shrink-0 text-[#188038] stroke-[2.2]" aria-hidden="true" />
        ) : (
          <Megaphone className="h-3.5 w-3.5 shrink-0 text-[#B45309] stroke-[2]" aria-hidden="true" />
        )}
        <span>
          {copied
            ? isTh
              ? "คัดลอกลิงก์ชวนเพื่อนแล้ว!"
              : "Invite copied!"
            : isTh
              ? "ชวนเพื่อนม.เดียวกันมาแบก (+30 แต้มมหาลัย/คน)"
              : "Invite campus squad (+30 Uni Pts/peer)"}
        </span>
      </button>
    );
  }

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border border-[#FBBC04]/55 bg-[#FFFBEB] p-4 ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBBC04] text-[#451A03]">
          <Megaphone className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="thai-safe text-sm font-bold text-[#0F172A]">
            {isTh
              ? "ชวนเพื่อนม.เดียวกันมาแบก (+30 แต้ม/คน)"
              : "Recruit Your Campus Squad (+30 Pts/peer)"}
          </p>
          <p className="thai-safe mt-0.5 text-xs leading-relaxed text-[#78350F]">
            {isTh
              ? `แชร์ลิงก์ ?ref=${gsaCode} ลงกลุ่มมหาลัย สะสมครบ 3 คนปลดล็อกเหรียญ “ผู้ปลุกระดม” (+50 แต้ม)`
              : `Share ?ref=${gsaCode} in your campus chat. Invite 3 peers to unlock Squad Recruiter (+50 Pts).`}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void handleCopyInvite()}
        className="taste-btn thai-safe inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4 text-[#34A853] stroke-[2.2]" aria-hidden="true" />
            <span>
              {isTh
                ? "คัดลอกข้อความ + ลิงก์ชวนเพื่อนแล้ว"
                : "Copied invite message & link"}
            </span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
            <span>
              {isTh
                ? "คัดลอกลิงก์ชวนเพื่อนมาแบกมหาลัย"
                : "Copy campus invite link (+30 Pts)"}
            </span>
          </>
        )}
      </button>
    </div>
  );
}
