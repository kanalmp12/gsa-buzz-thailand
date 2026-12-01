"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  ExternalLink,
  Flame,
  Play,
  Share2,
  Sparkles,
} from "lucide-react";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { StoryFlexModal } from "@/components/shared/StoryFlexModal";
import { platformLabel } from "@/lib/buzz";
import { mergeClipsWithLocalBackup } from "@/lib/local-backup";
import type { AvatarFrameId } from "@/lib/avatar-frames";
import { getVideoEmbedMeta, type VideoEmbedMeta } from "@/lib/video-embed";
import type { ClipItem, StoryCardPayload } from "@/types/buzz";

export interface PublicPortfolioData {
  uid: string;
  gsa_id: string;
  nickname: string;
  university: string;
  avatar_url: string | null;
  avatar_frame?: AvatarFrameId | null;
  total_points: number;
  total_supports: number;
  total_buzz_received: number;
  streak_count: number;
  badges: string[];
  clips: ClipItem[];
}

function PortfolioClipCard({ clip }: { clip: ClipItem }) {
  const directMeta = getVideoEmbedMeta(clip.video_url, clip.platform);
  const [resolved, setResolved] = useState<VideoEmbedMeta | null>(null);

  useEffect(() => {
    if (directMeta.embedUrl) return;
    let cancelled = false;
    fetch(`/api/resolve-embed?url=${encodeURIComponent(clip.video_url)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { embed?: VideoEmbedMeta } | null) => {
        if (!cancelled && json?.embed) setResolved(json.embed);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [clip.video_url, directMeta.embedUrl]);

  const meta = resolved ?? directMeta;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between gap-2 border-b border-black/5 px-4 py-3">
        <div className="flex items-center gap-2">
          <PlatformIcon platform={clip.platform} className="h-4 w-4 shrink-0" />
          <span className="tabular-nums text-xs font-semibold text-[#111315]">
            Week {clip.mission_week ?? 7} · Mission #{clip.mission_number}
          </span>
        </div>
        <span className="tabular-nums rounded-full bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569] ring-1 ring-black/5">
          {clip.buzz_count} Buzz
        </span>
      </div>

      {/* Always-Full 9:16 Video Player */}
      <div className="bg-[#0F172A]">
        {meta.embedUrl ? (
          <div className="aspect-[9/16] min-h-[420px] max-h-[580px] w-full bg-black">
            <iframe
              src={meta.embedUrl}
              title={`Week ${clip.mission_week ?? 7} Mission #${clip.mission_number}`}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
            />
          </div>
        ) : (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 p-6 text-center text-white">
            <Play className="h-7 w-7 text-white/80 stroke-[1.75]" />
            <p className="thai-safe text-xs text-white/80">
              {platformLabel(clip.platform)}
            </p>
            <a
              href={clip.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="thai-safe inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-[#111315]"
            >
              <span>เปิดดูคลิป</span>
              <ExternalLink className="h-3.5 w-3.5 stroke-[2]" />
            </a>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <span className="thai-safe truncate text-xs text-[#64748B]">
          {clip.help_prompt || platformLabel(clip.platform)}
        </span>
        <a
          href={clip.video_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#111315] hover:underline"
        >
          <span>{platformLabel(clip.platform)}</span>
          <ExternalLink className="h-3 w-3 stroke-[2]" />
        </a>
      </div>
    </article>
  );
}

export function PublicPortfolioClient({
  portfolio,
  isLoggedIn,
}: {
  portfolio: PublicPortfolioData | null;
  isLoggedIn: boolean;
}) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [displayClips, setDisplayClips] = useState<ClipItem[]>(
    () => portfolio?.clips ?? [],
  );

  useEffect(() => {
    if (!portfolio) return;
    const merged = mergeClipsWithLocalBackup(portfolio.uid, portfolio.clips);
    setDisplayClips(merged);
  }, [portfolio]);

  if (!portfolio) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-[#111315]">
        <header className="border-b border-black/5 bg-white">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4">
            <Link
              href={isLoggedIn ? "/hub" : "/"}
              className="inline-flex items-center gap-2.5 text-sm font-bold text-[#111315]"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111315] text-xs font-extrabold text-[#F59E0B]">
                B
              </span>
              <span>GSA Buzz Thailand</span>
            </Link>
            <ThemeToggleCompact />
          </div>
        </header>
        <main className="mx-auto max-w-xl px-5 py-16 text-center">
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-black/5 bg-white p-8 shadow-[0_8px_32px_rgba(15,23,42,0.04)]">
            <Sparkles className="h-7 w-7 text-[#94A3B8] stroke-[1.5]" />
            <h1 className="thai-safe text-xl font-bold text-[#111315]">
              ไม่พบโปรไฟล์ GSA Ambassador นี้
            </h1>
            <p className="thai-safe text-sm text-[#64748B]">
              ตรวจสอบรหัส GSA ID อีกครั้ง หรือเข้าสู่ GSA Buzz Thailand เพื่อดูทำเนียบ Ambassador ทั้งหมด
            </p>
            <Link
              href={isLoggedIn ? "/community" : "/"}
              className="thai-safe inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111315] px-6 text-xs font-semibold text-white hover:bg-[#1E293B]"
            >
              <span>กลับหน้าหลัก GSA Buzz</span>
              <ArrowRight className="h-4 w-4 stroke-[2]" />
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const portfolioUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/u/${encodeURIComponent(portfolio.gsa_id)}`
      : `https://gsa-buzz-thailand.vercel.app/u/${encodeURIComponent(portfolio.gsa_id)}`;

  const handleCopyPortfolioLink = async () => {
    try {
      await navigator.clipboard.writeText(portfolioUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      // Ignore clipboard error
    }
  };

  const storyPayload: StoryCardPayload = {
    kind: "PROFILE",
    eyebrow: "GSA AMBASSADOR PORTFOLIO",
    headline: `${portfolio.total_points.toLocaleString()} PTS`,
    subline: `${displayClips.length} Missions · ${portfolio.total_buzz_received} Buzzes Received`,
    name: portfolio.nickname,
    university: portfolio.university,
    gsaId: portfolio.gsa_id,
    avatarUrl: portfolio.avatar_url,
    streakCount: portfolio.streak_count,
    badges: portfolio.badges.slice(0, 3),
    secondaryMetric: `Supported ${portfolio.total_supports} Peers`,
    shareUrl: `gsa-buzz-thailand.vercel.app/u/${portfolio.gsa_id}`,
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111315]">
      {/* Minimal Editorial Top Header */}
      <header className="border-b border-black/5 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link
            href={isLoggedIn ? "/hub" : "/"}
            className="inline-flex items-center gap-2.5 text-sm font-bold tracking-tight text-[#111315]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111315] text-xs font-extrabold text-[#F59E0B]">
              B
            </span>
            <span>GSA Buzz Thailand</span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggleCompact />
            <Link
              href={isLoggedIn ? "/hub" : "/"}
              className="thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-black/8 bg-white px-4 text-xs font-semibold text-[#111315] hover:bg-[#FAF9F6]"
            >
              <span>{isLoggedIn ? "เปิด Buzz Hub" : "เข้าร่วม GSA Buzz"}</span>
              <ArrowRight className="h-3.5 w-3.5 stroke-[2]" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-5 py-8 sm:py-12">
        {/* Clean Editorial Ambassador Hero Card */}
        <section className="flex flex-col gap-6 rounded-2xl border border-black/5 bg-white p-6 shadow-[0_8px_32px_rgba(15,23,42,0.04)] sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <UserAvatar
                src={portfolio.avatar_url}
                name={portfolio.nickname}
                size="xl"
                frame={portfolio.avatar_frame}
              />
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="thai-safe text-2xl font-bold tracking-tight text-[#111315]">
                    {portfolio.nickname}
                  </h1>
                  <span className="rounded-full bg-[#FAF9F6] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#475569] ring-1 ring-black/6">
                    {portfolio.gsa_id}
                  </span>
                  {portfolio.streak_count > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#B45309]">
                      <Flame className="h-3.5 w-3.5 stroke-[2]" />
                      <span>{portfolio.streak_count}d</span>
                    </span>
                  ) : null}
                </div>
                <p className="thai-safe text-sm text-[#475569]">
                  {portfolio.university}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyPortfolioLink}
                className="thai-safe inline-flex min-h-[42px] items-center gap-2 rounded-full border border-black/10 bg-white px-4 text-xs font-semibold text-[#111315] transition-colors hover:bg-[#FAF9F6]"
              >
                {copiedLink ? (
                  <Check className="h-4 w-4 text-[#188038] stroke-[2]" />
                ) : (
                  <Copy className="h-4 w-4 stroke-[1.75]" />
                )}
                <span>
                  {copiedLink ? "คัดลอกลิงก์แล้ว" : "คัดลอกลิงก์ Portfolio"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStoryOpen(true)}
                className="thai-safe inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111315] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B]"
              >
                <Share2 className="h-4 w-4 stroke-[1.75]" />
                <span>แชร์ลง IG Story</span>
              </button>
            </div>
          </div>

          {/* 3 Clean Key Metrics */}
          <div className="grid grid-cols-3 gap-3 border-t border-black/5 pt-5">
            <div className="flex flex-col gap-0.5 rounded-xl bg-[#FAF9F6] px-4 py-3">
              <span className="thai-safe text-[11px] font-medium text-[#64748B]">
                คะแนนมหาลัย
              </span>
              <span className="tabular-nums text-xl font-bold text-[#111315]">
                {portfolio.total_points.toLocaleString()}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-xl bg-[#FAF9F6] px-4 py-3">
              <span className="thai-safe text-[11px] font-medium text-[#64748B]">
                คลิปภารกิจ
              </span>
              <span className="tabular-nums text-xl font-bold text-[#111315]">
                {displayClips.length}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-xl bg-[#FAF9F6] px-4 py-3">
              <span className="thai-safe text-[11px] font-medium text-[#64748B]">
                ยอด Buzz รวม
              </span>
              <span className="tabular-nums text-xl font-bold text-[#111315]">
                {portfolio.total_buzz_received}
              </span>
            </div>
          </div>

          {/* Showcase Pinned Badges (up to 3) */}
          {portfolio.badges.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {portfolio.badges.slice(0, 3).map((badge) => (
                <span
                  key={badge}
                  className="thai-safe inline-flex items-center gap-1.5 rounded-full border border-black/6 bg-white px-3 py-1 text-xs font-semibold text-[#111315]"
                >
                  <Award className="h-3.5 w-3.5 text-[#D97706] stroke-[2]" />
                  <span>{badge}</span>
                </span>
              ))}
            </div>
          ) : null}
        </section>

        {/* Weekly Missions Gallery (W1–W7) */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="thai-safe text-base font-bold text-[#111315]">
              ผลงานภารกิจรายสัปดาห์ ({displayClips.length})
            </h2>
            <span className="thai-safe text-xs text-[#64748B]">
              Google Student Ambassador Thailand
            </span>
          </div>

          {displayClips.length === 0 ? (
            <div className="rounded-2xl border border-black/5 bg-white p-10 text-center text-sm text-[#64748B]">
              ยังไม่มีคลิปภารกิจที่เผยแพร่ในโปรไฟล์นี้
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {displayClips.map((clip) => (
                <PortfolioClipCard key={clip.clip_id} clip={clip} />
              ))}
            </div>
          )}
        </section>
      </main>

      <StoryFlexModal
        open={storyOpen}
        payload={storyPayload}
        locale="th"
        onClose={() => setStoryOpen(false)}
      />
    </div>
  );
}
