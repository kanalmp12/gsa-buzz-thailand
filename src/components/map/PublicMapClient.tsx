"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import { toast } from "@yusufceng1z/ding-react";
import { createClient } from "@/lib/supabase/client";
import { savePendingRallyUni } from "@/lib/pending-referral";
import { useLocale, LocaleSwitcher } from "@/components/i18n/LocaleContext";
import { BrandLockup } from "@/components/shared/BrandLockup";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";
import { ThailandTerritoryMap } from "@/components/map/ThailandTerritoryMap";
import type {
  TerritoryMapSnapshot,
  UniversityRankingEntry,
} from "@/types/buzz";

export interface PublicClipPreview {
  clip_id: string;
  creator_name: string;
  creator_university: string;
  platform: string;
  video_url: string;
  buzz_count: number;
}

export interface PublicMapClientProps {
  territoryMap: TerritoryMapSnapshot;
  topUniversities: UniversityRankingEntry[];
  sampleClips: PublicClipPreview[];
  initialSelectedId: string | null;
  targetUniLabel: string | null;
  targetUniAbbr: string | null;
  isSignedIn: boolean;
  myUniversity?: string | null;
  myEarnedPower?: number;
  initialMyPoured?: number;
}

export function PublicMapClient({
  territoryMap,
  topUniversities,
  sampleClips,
  initialSelectedId,
  targetUniLabel,
  targetUniAbbr,
  isSignedIn,
  myUniversity = null,
  myEarnedPower = 0,
  initialMyPoured = 0,
}: PublicMapClientProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const [isSigningIn, setIsSigningIn] = useState(false);

  async function handleJoinAsSupporter(uniHint?: string) {
    if (isSigningIn) return;
    const chosen = uniHint || targetUniAbbr || targetUniLabel || "";
    if (chosen) {
      savePendingRallyUni(chosen);
    }
    if (isSignedIn) {
      window.location.href = "/hub";
      return;
    }

    setIsSigningIn(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        toast.error(error.message);
        setIsSigningIn(false);
      }
    } catch {
      toast.error(
        isTh
          ? "เชื่อมต่อระบบล็อกอินไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"
          : "Could not start Google sign-in. Please try again.",
      );
      setIsSigningIn(false);
    }
  }

  return (
    <div className="min-h-dvh overflow-x-clip bg-surface-container-low text-on-surface">
      {/* M3 Expressive Warm Top Bar */}
      <header className="sticky top-0 z-30 border-b border-outline-variant/60 bg-surface-container-low/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <BrandLockup alt="GSA Buzz Thailand" className="h-7 sm:h-8" />
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LocaleSwitcher compact />
            <ThemeToggleCompact />
            {isSignedIn ? (
              <Link
                href="/hub"
                className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold shadow-xs sm:min-h-10 sm:px-4"
              >
                <span>{isTh ? "ไปปั๊มใจ" : "Buzz Hub"}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void handleJoinAsSupporter()}
                className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-bold shadow-xs disabled:opacity-50 sm:min-h-10 sm:px-4"
              >
                <Zap className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                <span>
                  {isSigningIn
                    ? isTh
                      ? "กำลังเข้า..."
                      : "Signing in..."
                    : isTh
                      ? "ช่วยมหาลัย"
                      : "Join Rally"}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-5 px-3.5 py-4 sm:gap-6 sm:px-6 sm:py-5">
        {/* Ultra-clean 1-line Map Title so the 77-Province Map appears immediately */}
        <section className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="thai-safe text-lg font-bold tracking-tight text-on-surface sm:text-xl">
            {targetUniLabel
              ? isTh
                ? `แผนที่ศึกมหาลัย · ช่วย ${targetUniLabel}`
                : `Live Territory Map · Rally for ${targetUniLabel}`
              : isTh
                ? "แผนที่ยึดครอง 77 จังหวัด & 6 ฐานทัพต่างแดน"
                : "Live 77-Province & 6 Global Outpost Map"}
          </h1>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono tabular-nums rounded-full bg-primary-container px-3 py-1 font-bold text-on-primary-container">
              {territoryMap.claimedProvincesCount}/77 {isTh ? "จว." : "provinces"}
            </span>
            <span className="font-mono tabular-nums rounded-full bg-surface-container px-3 py-1 font-semibold text-on-surface-variant">
              {territoryMap.totalGsaCount + territoryMap.totalSupportersCount}{" "}
              {isTh ? "คน" : "active"}
            </span>
          </div>
        </section>

        {/* Interactive 77-Province + 6 Global Outpost Live Map */}
        <ThailandTerritoryMap
          snapshot={territoryMap}
          locale={locale}
          myUniversity={myUniversity}
          myEarnedPower={myEarnedPower}
          initialMyPoured={initialMyPoured}
          initialSelectedId={initialSelectedId}
          isPublicVisitor={!isSignedIn}
          onPublicRallyJoin={(uni) => void handleJoinAsSupporter(uni)}
          compactHeader={true}
        />

        {/* Bottom 2-Column Proof: Live Top Campuses + How Supporter Mode Works */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="flex flex-col gap-3 rounded-[28px] border border-outline-variant/60 bg-surface-container-lowest p-5 sm:p-6 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="thai-safe text-base font-bold text-on-surface">
                {isTh
                  ? "Top 8 มหาลัยพลังพื้นที่สูงสุดตอนนี้"
                  : "Top 8 Campuses by Territory Power"}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-1 text-[11px] font-medium text-on-surface-variant">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="thai-safe">{isTh ? "GSA + กองเชียร์" : "GSA + Fans"}</span>
              </span>
            </div>

            {topUniversities.length === 0 ? (
              <p className="thai-safe rounded-2xl bg-surface-container p-4 text-xs text-on-surface-variant">
                {isTh
                  ? "ยังไม่มีข้อมูลคะแนนสัปดาห์นี้ เป็นสถาบันแรกที่ปักธงได้เลย!"
                  : "No campus standings yet this week — be the first to claim!"}
              </p>
            ) : (
              <ul className="divide-y divide-outline-variant/45" role="list">
                {topUniversities.slice(0, 8).map((uni) => (
                  <li
                    key={uni.university}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                          uni.rank <= 3
                            ? "bg-primary-container text-on-primary-container"
                            : "bg-surface-container text-on-surface-variant"
                        }`}
                      >
                        {uni.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="thai-safe truncate font-semibold text-on-surface">
                          {uni.university}
                        </p>
                        <p className="thai-safe text-[11px] text-on-surface-variant">
                          {isTh
                            ? `GSA ${uni.gsa_count ?? uni.contributor_count} · กองเชียร์ ${uni.supporter_count ?? 0}`
                            : `${uni.gsa_count ?? uni.contributor_count} GSAs · ${uni.supporter_count ?? 0} Supporters`}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums shrink-0 font-bold text-primary">
                      {uni.weekly_buzz_more.toLocaleString()} pts
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-[28px] border border-outline-variant/60 bg-surface-container-lowest p-5 sm:p-6 lg:col-span-6">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="thai-safe text-base font-bold text-on-surface">
                  {isTh
                    ? "คนนอกเข้ามาช่วยกู้มหาลัยได้ยังไง?"
                    : "How Campus Supporter Mode works"}
                </h2>
                <ShieldCheck className="h-5 w-5 text-secondary" aria-hidden="true" />
              </div>

              <ol className="flex flex-col gap-2 text-xs leading-relaxed text-on-surface-variant">
                <li className="thai-safe rounded-2xl bg-surface-container px-4 py-3">
                  <strong className="text-on-surface">
                    {isTh
                      ? "1. ล็อกอิน Google แล้วเลือก “กองเชียร์มหาลัย”"
                      : "1. Sign in with Google & choose Campus Supporter"}
                  </strong>{" "}
                  —{" "}
                  {isTh
                    ? "ไม่ต้องมีรหัส GSA ก็เล่นได้ เลือกสถาบันจริงของคุณจาก 408 สถาบัน"
                    : "No GSA ID required — just pick your real institution from 408 verified campuses."}
                </li>
                <li className="thai-safe rounded-2xl bg-surface-container px-4 py-3">
                  <strong className="text-on-surface">
                    {isTh
                      ? "2. ดูคลิปและกดปั๊มใจให้ตัวแทน GSA"
                      : "2. Watch & Buzz GSA mission clips"}
                  </strong>{" "}
                  —{" "}
                  {isTh
                    ? "ทุกคลิปที่คุณช่วยดูครบ 25 วิและส่งกำลังใจให้ รับทันที +5 แต้มเข้าจังหวัดและมหาลัยของคุณ"
                    : "Every verified 25s watch + comment earns +5 pts straight to your campus & province."}
                </li>
                <li className="thai-safe rounded-2xl bg-surface-container px-4 py-3">
                  <strong className="text-on-surface">
                    {isTh
                      ? "3. เป็น GSA Batch 2 ตัวจริงอยู่แล้ว?"
                      : "3. Already a verified GSA Batch 2 Ambassador?"}
                  </strong>{" "}
                  —{" "}
                  {isTh
                    ? "กดยืนยันรหัส GSA + ชื่อจริงไทย เพื่อรับสิทธิ์ลงคลิปและแต้มคูณ 2 (+10 pts)"
                    : "Verify your official GSA code + Thai full name to submit clips and earn +10 pts."}
                </li>
              </ol>

              {sampleClips.length > 0 ? (
                <div className="mt-1 flex flex-col gap-2">
                  <p className="thai-safe text-xs font-semibold text-on-surface-variant">
                    {isTh
                      ? "ตัวอย่างคลิปตัวแทน GSA ที่กำลังรอแรงใจตอนนี้"
                      : "Live GSA clips awaiting support right now"}
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {sampleClips.slice(0, 4).map((clip) => (
                      <a
                        key={clip.clip_id}
                        href={clip.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-12 items-center justify-between gap-2 rounded-2xl border border-outline-variant/60 bg-surface-container-low px-3.5 py-2.5 text-xs transition-colors hover:border-primary/50 hover:bg-surface-container"
                      >
                        <div className="min-w-0">
                          <p className="thai-safe truncate font-semibold text-on-surface">
                            {clip.creator_name}
                          </p>
                          <p className="thai-safe truncate text-[11px] text-on-surface-variant">
                            {clip.creator_university}
                          </p>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void handleJoinAsSupporter()}
              className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-bold shadow-sm disabled:opacity-50"
            >
              <Zap className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
              <span>
                {isSignedIn
                  ? isTh
                    ? "เปิดฟีดช่วยคลิปเพื่อดันจังหวัดเลย"
                    : "Open Buzz Hub to rally now"
                  : targetUniLabel
                    ? isTh
                      ? `ล็อกอิน Google ช่วยปั๊มใจให้ ${targetUniLabel} เลย`
                      : `Sign in with Google to rally for ${targetUniLabel}`
                    : isTh
                      ? "ล็อกอิน Google เข้าร่วมเป็นกองเชียร์มหาลัยเลย"
                      : "Sign in with Google as Campus Supporter"}
              </span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
