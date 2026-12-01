"use client";

import { useState } from "react";
import { Check, Copy, Megaphone, Share2, Users } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  FOUNDING_MEMBER_LIMIT,
  SQUAD_RECRUITER_MIN_INVITES,
} from "@/lib/avatar-frames";
import {
  readLocalBackup,
  recordSquadReferralShare,
  syncLocalBonusPointsToServer,
} from "@/lib/local-backup";
import { formatUniversityCompact } from "@/lib/universities";

export interface SquadReferralButtonProps {
  variant?: "banner" | "compact";
  tone?: "light" | "dark";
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
  tone = "light",
  className = "",
}: SquadReferralButtonProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, prestige, habitState, setWallet, openStoryModal, showToast } =
    useAppShell();
  const [copied, setCopied] = useState(false);

  const gsaCode = (profile.gsa_id || "GSABUZZ").trim().toUpperCase();
  const compactUni =
    formatUniversityCompact(profile.university, locale) ||
    profile.university ||
    "GSA Thailand";
  const seatsLeft = Math.max(
    0,
    FOUNDING_MEMBER_LIMIT - prestige.totalMemberCount,
  );
  const verifiedCount = prestige.verifiedRecruitCount;

  const handleCopyInvite = async () => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://gsa-buzz-thailand.vercel.app";
    const inviteUrl = `${origin}/?ref=${encodeURIComponent(gsaCode)}`;
    const seatHookTh =
      seatsLeft > 0
        ? `ตอนนี้รุ่นบุกเบิก Founding 100 เหลืออีก ${seatsLeft} ที่นั่งก่อนปิดกรอบ Limited ถาวร`
        : "มาช่วยกันดันคลิปและแบกคะแนนมหาลัยขึ้น Top 10";
    const inviteMessage = isTh
      ? `เพื่อนๆ ชาว ${compactUni} ใน GSA มาเข้าแก๊ง GSA Buzz Thailand กัน! ${seatHookTh} เข้าผ่านลิงก์นี้รับทันที +30 แต้มมหาลัย: ${inviteUrl}`
      : `Hey ${compactUni} GSA squad! Join GSA Buzz Thailand to boost each other's clips & climb the University Throne (+30 Uni Pts via my link): ${inviteUrl}`;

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
          ? `คัดลอกลิงก์ชวนเพื่อนในรุ่นแล้ว · +${addedPoints} แต้มมหาลัย (ชวนจริง ${verifiedCount}/${SQUAD_RECRUITER_MIN_INVITES} คน)`
          : `Cohort invite copied · +${addedPoints} Uni Pts (${verifiedCount}/${SQUAD_RECRUITER_MIN_INVITES} verified invites)`,
        "success",
      );
    } else {
      showToast(
        isTh
          ? `คัดลอกข้อความชวนเพื่อนแล้ว (${prevCount >= 3 ? "พร้อมส่งลงกลุ่มรุ่น!" : `${cappedProgress}/3`})`
          : "Invite message copied — paste it into your GSA group chat.",
        "info",
      );
    }
  };

  const handleOpenRecruitStory = () => {
    openStoryModal({
      kind: "UNIVERSITY",
      eyebrow:
        seatsLeft > 0
          ? `FOUNDING 100 · ${seatsLeft} SEATS LEFT`
          : "GSA COHORT RECRUITMENT",
      headline: isTh
        ? `ตามหาชาว ${compactUni} เข้าแก๊ง GSA Buzz`
        : `Calling ${compactUni} GSA Ambassadors`,
      subline:
        prestige.myUniversityRank !== null
          ? isTh
            ? `ตอนนี้เราอยู่อันดับ #${prestige.myUniversityRank} · เข้าผ่านลิงก์รับ +30 แต้ม & กรอบ Founding 100`
            : `Currently #${prestige.myUniversityRank} · Join via my link for +30 pts & Founding 100`
          : isTh
            ? "ช่วยดันคลิปให้กัน + สะสมกรอบ Founding 100 ปิดแจกถาวรเมื่อครบ 100 คน"
            : "Boost clips together & claim the Founding 100 limited frame",
      name: profile.nickname || profile.email.split("@")[0] || "GSA Ambassador",
      university: profile.university || "GSA Thailand",
      gsaId: profile.gsa_id,
      avatarUrl: profile.avatar_url,
      streakCount: habitState.streakCount,
      shareUrl: `gsa-buzz-thailand.vercel.app/?ref=${gsaCode}`,
    });
  };

  if (variant === "compact") {
    const toneClass =
      tone === "dark"
        ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
        : "border-[#FBBC04]/70 bg-[#FEF7E0] text-[#451A03] hover:bg-[#FDE68A]";
    const iconColor = tone === "dark" ? "text-[#FDE68A]" : "text-[#B45309]";

    return (
      <button
        type="button"
        onClick={() => void handleCopyInvite()}
        className={`taste-btn thai-safe inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${toneClass} ${className}`}
      >
        {copied ? (
          <Check
            className="h-3.5 w-3.5 shrink-0 text-[#34A853] stroke-[2.2]"
            aria-hidden="true"
          />
        ) : (
          <Megaphone
            className={`h-3.5 w-3.5 shrink-0 stroke-[2] ${iconColor}`}
            aria-hidden="true"
          />
        )}
        <span>
          {copied
            ? isTh
              ? "คัดลอกลิงก์แล้ว"
              : "Invite copied"
            : isTh
              ? `ชวนเพื่อนในรุ่น (${verifiedCount}/${SQUAD_RECRUITER_MIN_INVITES})`
              : `Invite squad (${verifiedCount}/${SQUAD_RECRUITER_MIN_INVITES})`}
        </span>
      </button>
    );
  }

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] text-[#FDE68A]">
            <Users className="h-4 w-4 stroke-[2]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="thai-safe text-sm font-bold text-[#0F172A]">
              {isTh
                ? "ชวนเพื่อนในรุ่นเข้าแก๊ง GSA Buzz"
                : "Invite Your GSA Cohort"}
            </p>
            <p className="thai-safe mt-0.5 text-xs leading-relaxed text-[#64748B]">
              {isTh
                ? `แชร์ลิงก์ ?ref=${gsaCode} ชวนเพื่อนเข้าสมัครจริงครบ ${SQUAD_RECRUITER_MIN_INVITES} คน ปลดล็อกกรอบ “ผู้นำแก๊งรุ่น” พร้อมรับ +30 แต้มมหาลัย`
                : `Share ?ref=${gsaCode} — bring ${SQUAD_RECRUITER_MIN_INVITES} verified peers to unlock the Squad Recruiter frame + 30 Uni Pts.`}
            </p>
          </div>
        </div>

        <span className="tabular-nums inline-flex shrink-0 items-center rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-bold text-[#174EA6]">
          {isTh
            ? `ชวนจริง ${verifiedCount}/${SQUAD_RECRUITER_MIN_INVITES} คน`
            : `${verifiedCount}/${SQUAD_RECRUITER_MIN_INVITES} joined`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => void handleCopyInvite()}
          className="taste-btn thai-safe inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
        >
          {copied ? (
            <>
              <Check
                className="h-4 w-4 text-[#34A853] stroke-[2.2]"
                aria-hidden="true"
              />
              <span>
                {isTh ? "คัดลอกลิงก์ชวนเพื่อนแล้ว" : "Copied invite link"}
              </span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh ? "คัดลอกลิงก์ชวนเพื่อนในรุ่น" : "Copy cohort invite link"}
              </span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleOpenRecruitStory}
          className="taste-btn thai-safe inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          <Share2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          <span>
            {isTh ? "การ์ดสตอรี่ชวนเพื่อนร่วมมอ" : "Campus Recruit Story"}
          </span>
        </button>
      </div>
    </div>
  );
}
