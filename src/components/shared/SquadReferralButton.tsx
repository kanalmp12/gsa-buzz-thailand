"use client";

import { useState } from "react";
import { Check, Copy, Megaphone } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { formatUniversityCompact } from "@/lib/universities";

export interface SquadReferralButtonProps {
  variant?: "banner" | "compact";
  shortLabel?: boolean;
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
  shortLabel = false,
  className = "",
}: SquadReferralButtonProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, showToast } = useAppShell();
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
        : "https://gsa-buzz.vercel.app";
    const inviteUrl = `${origin}/?ref=${encodeURIComponent(gsaCode)}`;
    const inviteMessage = isTh
      ? `มาช่วยกันรดน้ำ Buzz Tree 10,000 และแบก ${compactUni} ขึ้นโพเดียมอันดับ 1 ใน GSA Buzz กัน เข้าผ่านลิงก์นี้รับทันที +30 แต้มมหาลัย: ${inviteUrl}`
      : `Help grow Thailand's 10,000 Buzz Tree and carry ${compactUni} to #1 on GSA Buzz. Join via my link for +30 University Pts: ${inviteUrl}`;

    await copyTextSafe(inviteMessage);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2600);

    const verifiedCount = profile.verified_recruit_count ?? 0;
    showToast(
      isTh
        ? `คัดลอกลิงก์ชวนเพื่อนแล้ว · รับ +30 แต้มทันทีเมื่อเพื่อนสมัครเข้าใช้งานผ่านลิงก์นี้ (ชวนสำเร็จแล้ว ${verifiedCount} คน)`
        : `Invite link copied · You'll earn +30 pts once a friend joins via this link (${verifiedCount} verified)`,
      "info",
    );
  };

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={() => void handleCopyInvite()}
        className={`m3e-morph-pill thai-safe inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-surface-container-high px-3.5 text-xs font-bold text-on-surface transition-colors hover:bg-surface-container-highest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${shortLabel ? "whitespace-nowrap" : ""} ${className}`}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 shrink-0 text-secondary stroke-[2.2]" aria-hidden="true" />
        ) : (
          <Megaphone className="h-3.5 w-3.5 shrink-0 text-primary stroke-[2]" aria-hidden="true" />
        )}
        <span className="truncate">
          {copied ? (
            isTh ? (
              shortLabel ? "คัดลอกแล้ว" : "คัดลอกลิงก์ชวนเพื่อนแล้ว"
            ) : shortLabel ? (
              "Copied"
            ) : (
              "Invite copied"
            )
          ) : isTh ? (
            shortLabel ? (
              <>
                ชวนเพื่อน<span className="hidden sm:inline"> (+30)</span>
              </>
            ) : (
              "ชวนเพื่อนม.เดียวกันมาแบก (+30 แต้มมหาลัย/คน)"
            )
          ) : shortLabel ? (
            <>
              Invite<span className="hidden sm:inline"> (+30)</span>
            </>
          ) : (
            "Invite campus squad (+30 Uni Pts/peer)"
          )}
        </span>
      </button>
    );
  }

  return (
    <div
      className={`flex flex-col gap-3 rounded-[24px] bg-surface-container-low p-4 ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBBC04] text-[#2B1D00]">
          <Megaphone className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="thai-safe text-sm font-semibold text-on-surface">
            {isTh
              ? "ชวนเพื่อนม.เดียวกันมาแบก (+30 แต้ม/คน)"
              : "Recruit Your Campus Squad (+30 Pts/peer)"}
          </p>
          <p className="thai-safe mt-0.5 text-xs leading-relaxed text-on-surface-variant">
            {isTh
              ? `แชร์ลิงก์ ?ref=${gsaCode} ลงกลุ่มมหาลัย สะสมครบ 3 คนปลดล็อกเหรียญ “ผู้ปลุกระดม” (+50 แต้ม)`
              : `Share ?ref=${gsaCode} in your campus chat. Invite 3 peers to unlock Squad Recruiter (+50 Pts).`}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void handleCopyInvite()}
        className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-xs font-bold shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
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
