"use client";

import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Droplets,
  Lock,
  TreePine,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  CommunityBuzzTree,
  getBuzzTreeStage,
} from "@/components/shared/CommunityBuzzTree";
import { SquadReferralButton } from "@/components/shared/SquadReferralButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import type { AvatarFrameId } from "@/lib/avatar-frames";
import { formatUniversityCompact } from "@/lib/universities";

export interface BuzzTreePageClientProps {
  initialTotalBuzzes: number;
  topWaterers: Array<{
    uid: string;
    nickname: string;
    university: string;
    avatar_url: string | null;
    avatar_frame?: string | null;
    buzzCount: number;
  }>;
  topUniversities: Array<{
    rank: number;
    university: string;
    points: number;
    contributors: number;
  }>;
}

const ROADMAP_STAGES = [
  { level: 1, min: 0, th: "เมล็ดพันธุ์ GSA", en: "GSA Seedling" },
  { level: 2, min: 100, th: "ต้นกล้าพลังผึ้ง", en: "Buzz Sprout" },
  { level: 3, min: 500, th: "ต้นอ่อนแตกกิ่ง", en: "Growing Sapling" },
  { level: 4, min: 1500, th: "ต้นไม้ผลิดอกทอง", en: "Golden Blossom" },
  { level: 5, min: 3000, th: "ต้นไม้รังผึ้งทอง", en: "Honeycomb Grove" },
  { level: 6, min: 5000, th: "พฤกษาแอมบาสเดอร์", en: "Grand Ambassador Tree" },
  { level: 7, min: 8000, th: "ต้นไม้ยักษ์ GSA 10K", en: "World Tree 10K" },
] as const;

export function BuzzTreePageClient({
  initialTotalBuzzes,
  topWaterers,
  topUniversities,
}: BuzzTreePageClientProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, wallet, openStoryModal } = useAppShell();

  const myBuzzCount = Math.max(
    wallet.weekly_buzz_earned,
    wallet.daily_buzz_count,
    profile.total_supports_all_time ?? 0,
  );
  const totalBuzzes = Math.max(initialTotalBuzzes, myBuzzCount);
  const currentStage = getBuzzTreeStage(totalBuzzes);

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Clean Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TreePine className="h-5 w-5 text-[#188038] stroke-[2]" aria-hidden="true" />
            <h1 className="thai-safe text-xl font-semibold tracking-[-0.02em] text-[#0F172A] sm:text-2xl">
              {isTh ? "ต้นไม้พลัง Buzz Tree 10,000" : "Thailand Buzz Tree · 10,000 Goal"}
            </h1>
          </div>
          <p className="thai-safe mt-1 text-xs text-[#64748B] sm:text-sm">
            {isTh
              ? "ทุก 1 Buzz ที่ช่วยเพื่อนทั่วประเทศ = รดน้ำให้ต้นไม้ใหญ่ขึ้นไปด้วยกัน"
              : "Every Buzz across Thailand waters our shared tree toward 10,000"}
          </p>
        </div>

        <Link
          href="/hub"
          className="taste-btn thai-safe inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#188038] px-5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#137333]"
        >
          <Droplets className="h-4 w-4 stroke-[2]" aria-hidden="true" />
          <span>{isTh ? "ไปช่วยเพื่อนรดน้ำ +1 Buzz" : "Water tree (+1 Buzz)"}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </header>

      {/* Centerpiece Living Buzz Tree */}
      <CommunityBuzzTree
        totalBuzzes={totalBuzzes}
        myBuzzCount={myBuzzCount}
        userName={profile.nickname || profile.email.split("@")[0]}
        userUniversity={profile.university || undefined}
        userGsaId={profile.gsa_id || undefined}
        userAvatarUrl={profile.avatar_url}
        variant="full"
        onShareStory={openStoryModal}
      />

      {/* 7-Stage Growth Roadmap */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="thai-safe text-sm font-semibold text-[#0F172A]">
            {isTh ? "เส้นทางการเติบโต 7 ระดับ (0 → 10,000 Buzz)" : "7 Growth Stages (0 → 10,000 Buzz)"}
          </h2>
          <span className="tabular-nums text-xs font-medium text-[#188038]">
            Lv.{currentStage.level}/7
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {ROADMAP_STAGES.map((st) => {
            const unlocked = totalBuzzes >= st.min;
            const isCurrent = currentStage.level === st.level;
            return (
              <div
                key={st.level}
                className={`flex items-center gap-3 rounded-xl border p-3 transition-colors ${
                  isCurrent
                    ? "border-[#34A853] bg-[#E6F4EA]/70"
                    : unlocked
                      ? "border-[#E2E8F0] bg-[#FAFCFB]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] opacity-70"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    unlocked
                      ? "bg-[#188038] text-white"
                      : "bg-[#E2E8F0] text-[#64748B]"
                  }`}
                >
                  {unlocked ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="thai-safe truncate text-xs font-semibold text-[#0F172A]">
                    Lv.{st.level} · {isTh ? st.th : st.en}
                  </p>
                  <p className="tabular-nums text-[11px] text-[#64748B]">
                    {st.min.toLocaleString()}+ Buzz
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top Waterers + Top Campus Contributors + Squad Invite */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="thai-safe text-sm font-semibold text-[#0F172A]">
              {isTh ? "เพื่อนที่ช่วยรดน้ำต้นไม้มากที่สุด" : "Top Tree Waterers"}
            </h2>
            <Link
              href="/community"
              className="thai-safe text-xs font-semibold text-[#1A73E8] hover:underline"
            >
              {isTh ? "ดูอันดับมหาลัย →" : "University Arena →"}
            </Link>
          </div>

          {topWaterers.length > 0 ? (
            <ul className="divide-y divide-[#F1F5F9]" role="list">
              {topWaterers.map((w, i) => (
                <li
                  key={w.uid}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="tabular-nums w-5 text-xs font-bold text-[#64748B]">
                      #{i + 1}
                    </span>
                    <UserAvatar src={w.avatar_url} name={w.nickname} size="sm" frame={(w.avatar_frame as AvatarFrameId | undefined) ?? "none"} />
                    <div className="min-w-0">
                      <p className="thai-safe truncate text-xs font-semibold text-[#0F172A]">
                        {w.nickname}
                      </p>
                      <p className="truncate text-[11px] text-[#64748B]">
                        {formatUniversityCompact(w.university, locale) || w.university}
                      </p>
                    </div>
                  </div>
                  <span className="tabular-nums inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-1 text-xs font-semibold text-[#137333]">
                    <Droplets className="h-3 w-3" aria-hidden="true" />
                    {w.buzzCount} Buzz
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="thai-safe py-4 text-xs text-[#64748B]">
              {isTh
                ? "เริ่มช่วยเพื่อนคลิปแรกเพื่อเป็นนักรดน้ำคนแรกของต้นไม้"
                : "Support your first clip to become the first tree waterer."}
            </p>
          )}
        </section>

        <div className="flex flex-col gap-4 lg:col-span-5">
          {topUniversities.length > 0 ? (
            <section className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#1A73E8]" aria-hidden="true" />
                <h2 className="thai-safe text-sm font-semibold text-[#0F172A]">
                  {isTh ? "มหาลัยพลังน้ำสูงสุด" : "Top Campus Contributors"}
                </h2>
              </div>
              <ul className="divide-y divide-[#F1F5F9]" role="list">
                {topUniversities.map((u) => (
                  <li
                    key={u.university}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <span className="thai-safe truncate font-medium text-[#0F172A]">
                      #{u.rank} {formatUniversityCompact(u.university, locale) || u.university}
                    </span>
                    <span className="tabular-nums shrink-0 font-semibold text-[#1A73E8]">
                      {u.points.toLocaleString()} pts
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <SquadReferralButton variant="banner" />
        </div>
      </div>
    </div>
  );
}
