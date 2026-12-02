"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ExternalLink, MapPin, ShieldCheck, Users, Zap } from "lucide-react";
import { toast } from "@yusufceng1z/ding-react";
import { createClient } from "@/lib/supabase/client";
import { savePendingRallyUni } from "@/lib/local-backup";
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
}

export function PublicMapClient({
  territoryMap,
  topUniversities,
  sampleClips,
  initialSelectedId,
  targetUniLabel,
  targetUniAbbr,
  isSignedIn,
}: PublicMapClientProps) {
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
      toast.error("เชื่อมต่อระบบล็อกอินไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      setIsSigningIn(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#070B12] text-[#F8FAFC]">
      {/* Minimal Clean Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070B12]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FBBC04] text-[#1F1604]">
              <MapPin className="h-4 w-4 stroke-[2.4]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white">
                GSA Buzz Thailand
              </p>
              <p className="thai-safe text-[11px] text-[#94A3B8]">
                แผนที่ศักดิ์ศรีมหาลัย 77 จังหวัด + 6 ฐานทัพต่างแดน
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {isSignedIn ? (
              <Link
                href="/hub"
                className="thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FBBC04] px-4 text-xs font-bold text-[#1F1604] hover:bg-[#F5B400]"
              >
                <span>เข้าฟีดปั๊มใจ</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void handleJoinAsSupporter()}
                className="thai-safe inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#FBBC04] px-4 text-xs font-bold text-[#1F1604] hover:bg-[#F5B400] disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                <span>
                  {isSigningIn ? "กำลังเข้าสู่ระบบ..." : "เข้าร่วมช่วยมหาลัยเลย"}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-6 sm:px-6 sm:py-8">
        {/* Focused Rally Hero */}
        <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="thai-safe text-xs font-semibold text-[#FBBC04]">
              {targetUniLabel
                ? `คำเชิญกู้ศักดิ์ศรีสถาบัน · ${targetUniLabel}`
                : "ไม่ต้องเป็น GSA ก็เข้ามาร่วมกู้ศักดิ์ศรีมหาลัยและจังหวัดตัวเองได้"}
            </p>
            <h1 className="thai-safe mt-1.5 text-2xl font-bold leading-tight text-white sm:text-4xl">
              {targetUniLabel
                ? `มาช่วยปั๊มใจดัน ${targetUniLabel} ครองพื้นที่บนแผนที่ประเทศไทย!`
                : "ใครจะครอง 77 จังหวัดประเทศไทย & 6 ฐานทัพต่างแดน?"}
            </h1>
            <p className="thai-safe mt-2 text-sm leading-relaxed text-[#94A3B8]">
              เลือกสถาบันการศึกษาจริงของคุณ (รองรับ 408 มหาลัยไทย อาชีวะ/เทคนิค และต่างประเทศ) แล้วช่วยดูและปั๊มใจให้คลิปตัวแทน GSA เพื่อสะสมแต้มดันจังหวัดของคุณขึ้นเป็นเจ้าเมือง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#CBD5E1]">
            <div className="rounded-2xl border border-white/10 bg-[#111827] px-4 py-2.5">
              <p className="font-mono text-lg font-bold text-[#FBBC04]">
                {territoryMap.claimedProvincesCount}/77
              </p>
              <p className="thai-safe text-[11px] text-[#94A3B8]">จังหวัดที่ปักธงแล้ว</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#111827] px-4 py-2.5">
              <p className="font-mono text-lg font-bold text-white">
                {territoryMap.totalGsaCount + territoryMap.totalSupportersCount}
              </p>
              <p className="thai-safe text-[11px] text-[#94A3B8]">
                นักสู้ร่วมศึก (GSA + กองเชียร์)
              </p>
            </div>
          </div>
        </section>

        {/* Interactive 77-Province + 6 Global Outpost Live Map */}
        <ThailandTerritoryMap
          snapshot={territoryMap}
          locale="th"
          initialSelectedId={initialSelectedId}
          isPublicVisitor={!isSignedIn}
          onPublicRallyJoin={(uni) => void handleJoinAsSupporter(uni)}
          compactHeader={true}
        />

        {/* Bottom 2-Column Proof: Live Top Campuses + Real GSA Clips to Support */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-[#0D121D] p-5 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="thai-safe text-base font-bold text-white">
                Top 8 มหาลัยพลังพื้นที่สูงสุดตอนนี้
              </h2>
              <span className="inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>GSA + กองเชียร์</span>
              </span>
            </div>

            <ul className="divide-y divide-white/8" role="list">
              {topUniversities.slice(0, 8).map((u) => (
                <li
                  key={u.university}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="font-mono w-6 text-xs font-bold text-[#94A3B8]">
                      #{u.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="thai-safe truncate font-medium text-white">
                        {u.university}
                      </p>
                      <p className="thai-safe text-[11px] text-[#94A3B8]">
                        GSA {u.gsa_count ?? u.contributor_count} คน
                        {(u.supporter_count ?? 0) > 0
                          ? ` · กองเชียร์ ${u.supporter_count} คน`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums shrink-0 text-xs font-bold text-[#FBBC04]">
                    {u.weekly_buzz_more.toLocaleString()} pts
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-3xl border border-white/10 bg-[#0D121D] p-5 lg:col-span-6">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="thai-safe text-base font-bold text-white">
                  วิธีช่วยมหาลัยของคุณใน 30 วินาที
                </h2>
                <ShieldCheck className="h-4 w-4 text-[#4ADE80]" aria-hidden="true" />
              </div>

              <ol className="flex flex-col gap-2 text-xs leading-relaxed text-[#CBD5E1]">
                <li className="thai-safe rounded-xl border border-white/8 bg-white/5 px-3.5 py-2.5">
                  <strong className="text-white">1. ล็อกอิน Google แล้วเลือก “กองเชียร์มหาลัย”</strong> — ไม่ต้องมีรหัส GSA ก็เล่นได้ เลือกสถาบันจริงของคุณจาก 408 สถาบัน
                </li>
                <li className="thai-safe rounded-xl border border-white/8 bg-white/5 px-3.5 py-2.5">
                  <strong className="text-white">2. ดูคลิปและกดปั๊มใจให้ตัวแทน GSA</strong> — ทุกคลิปที่คุณช่วยดูและส่งกำลังใจให้ รับทันที +5 แต้มเข้าจังหวัดและมหาลัยของคุณ
                </li>
                <li className="thai-safe rounded-xl border border-white/8 bg-white/5 px-3.5 py-2.5">
                  <strong className="text-white">3. เป็น GSA Batch 2 ตัวจริงอยู่แล้ว?</strong> — กดยืนยันรหัส GSA + ชื่อจริงไทย เพื่อรับสิทธิ์ลงคลิปและแต้มคูณ 2 (+10 pts)
                </li>
              </ol>

              {sampleClips.length > 0 ? (
                <div className="mt-1 flex flex-col gap-2">
                  <p className="thai-safe text-xs font-semibold text-[#94A3B8]">
                    ตัวอย่างคลิปตัวแทน GSA ที่กำลังรอแรงใจตอนนี้
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {sampleClips.slice(0, 4).map((clip) => (
                      <a
                        key={clip.clip_id}
                        href={clip.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#131A29] px-3 py-2.5 text-xs hover:border-[#FBBC04]/50"
                      >
                        <div className="min-w-0">
                          <p className="thai-safe truncate font-semibold text-white">
                            {clip.creator_name}
                          </p>
                          <p className="thai-safe truncate text-[11px] text-[#94A3B8]">
                            {clip.creator_university}
                          </p>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#FBBC04]" aria-hidden="true" />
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
              className="taste-btn thai-safe inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#1A73E8] px-5 text-sm font-bold text-white hover:bg-[#1557B0] disabled:opacity-50"
            >
              <Zap className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
              <span>
                {isSignedIn
                  ? "เปิดฟีดช่วยคลิปเพื่อดันจังหวัดเลย →"
                  : targetUniLabel
                    ? `ล็อกอิน Google ช่วยปั๊มใจให้ ${targetUniLabel} เลย`
                    : "ล็อกอิน Google เข้าร่วมเป็นกองเชียร์มหาลัยเลย"}
              </span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
