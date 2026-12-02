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
  GraduationCap,
  Play,
  Share2,
  UserX,
  Video,
  Zap,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon, SocialLinkIconRow } from "@/components/icons/PlatformIcons";
import { M3eShapeMedallion } from "@/components/profile/M3eExpressivePrimitives";
import { BrandLockup } from "@/components/shared/BrandLockup";
import { StoryFlexModal } from "@/components/shared/StoryFlexModal";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { BuzzThemeProvider } from "@/components/shell/BuzzThemeProvider";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import { platformLabel } from "@/lib/buzz";
import { formatUniversityCompact, formatUniversityDisplay } from "@/lib/universities";
import { getVideoEmbedMeta, type VideoEmbedMeta } from "@/lib/video-embed";
import type { ClipItem, SocialLinkItem, StoryCardPayload } from "@/types/buzz";

export interface PublicPortfolioData {
  uid: string;
  gsa_id: string;
  nickname: string;
  university: string;
  avatar_url: string | null;
  avatar_frame?: string | null;
  founding_seat_number?: number | null;
  social_links?: SocialLinkItem[];
  total_points: number;
  total_supports: number;
  total_buzz_received: number;
  streak_count: number;
  badges: string[];
  clips: ClipItem[];
}

function PublicHeader({
  isLoggedIn,
  isTh,
  brandName,
}: {
  isLoggedIn: boolean;
  isTh: boolean;
  brandName: string;
}) {
  return (
    <header className="sticky top-0 z-30 bg-surface-container-lowest/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href={isLoggedIn ? "/hub" : "/"}
          className="inline-flex min-h-[44px] min-w-0 items-center rounded-full px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          title={brandName}
        >
          <BrandLockup alt={brandName} className="h-7 max-w-[144px] sm:h-8 sm:max-w-[168px]" />
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggleCompact />
          <Link
            href={isLoggedIn ? "/hub" : "/"}
            className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-bold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>
              {isLoggedIn
                ? isTh
                  ? "เปิด Buzz Hub"
                  : "Open Buzz Hub"
                : isTh
                  ? "เข้าร่วม GSA Buzz"
                  : "Join GSA Buzz"}
            </span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 stroke-[2.2]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function PortfolioClipCard({
  clip,
  isTh,
}: {
  clip: ClipItem;
  isTh: boolean;
}) {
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
  const weekNum = clip.mission_week ?? 7;
  const missionLabel = isTh
    ? `สัปดาห์ ${weekNum} · ภารกิจ #${clip.mission_number}`
    : `Week ${weekNum} · Mission #${clip.mission_number}`;
  const platName = platformLabel(clip.platform);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[28px] bg-surface-container-lowest">
      <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface">
            <PlatformIcon platform={clip.platform} className="h-4 w-4 shrink-0" />
          </span>
          <span className="thai-safe tabular-nums truncate rounded-full bg-surface-container px-2.5 py-1 text-xs font-semibold text-on-surface">
            {missionLabel}
          </span>
        </div>
        <span className="tabular-nums inline-flex shrink-0 items-center gap-1 rounded-full bg-tertiary-container px-2.5 py-1 text-[11px] font-bold text-on-tertiary-container">
          <Zap className="h-3 w-3 shrink-0 stroke-[2.2]" aria-hidden="true" />
          <span>{clip.buzz_count} Buzz</span>
        </span>
      </div>

      {/* Concentric 9:16 Video Stage */}
      <div
        className={`mx-3 overflow-hidden rounded-[22px] ${
          meta.embedUrl ? "bg-black" : "bg-video-surface"
        }`}
      >
        {meta.embedUrl ? (
          <div className="aspect-[9/16] min-h-[400px] max-h-[560px] w-full bg-black">
            <iframe
              src={meta.embedUrl}
              title={missionLabel}
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
            />
          </div>
        ) : (
          <div className="flex aspect-[9/16] min-h-[300px] max-h-[420px] flex-col items-center justify-center gap-3 p-6 text-center text-white">
            <M3eShapeMedallion
              shape="sunny"
              hoverShape="very-sunny"
              size={52}
              containerColor="rgba(255, 255, 255, 0.14)"
              color="#FFFFFF"
            >
              <Play className="h-5 w-5 stroke-[2]" aria-hidden="true" />
            </M3eShapeMedallion>
            <p className="thai-safe text-xs font-medium text-white/85">
              {platName}
            </p>
            <a
              href={clip.video_url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${isTh ? "เปิดดูคลิป" : "Watch Clip"} — ${missionLabel}`}
              className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>{isTh ? "เปิดดูคลิป" : "Watch Clip"}</span>
              <ExternalLink className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
            </a>
          </div>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 px-4 py-3.5">
        <span className="thai-safe min-w-0 flex-1 truncate text-xs text-on-surface-variant">
          {clip.help_prompt || platName}
        </span>
        <a
          href={clip.video_url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${platName} — ${missionLabel}`}
          className="m3e-morph-pill inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-surface-container px-3.5 text-xs font-semibold text-on-surface hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <PlatformIcon platform={clip.platform} className="h-3.5 w-3.5 shrink-0" />
          <span>{platName}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-on-surface-variant stroke-[2]" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

function PublicPortfolioContent({
  portfolio,
  isLoggedIn,
}: {
  portfolio: PublicPortfolioData | null;
  isLoggedIn: boolean;
}) {
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const [copiedLink, setCopiedLink] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);

  if (!portfolio) {
    return (
      <div className="min-h-dvh bg-surface-container-low text-on-surface">
        <PublicHeader isLoggedIn={isLoggedIn} isTh={isTh} brandName={t.brand.name} />

        <main className="mx-auto max-w-xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="flex flex-col items-center gap-4 rounded-[32px] bg-surface-container-lowest p-8 text-center">
            <M3eShapeMedallion
              shape="7-sided-cookie"
              hoverShape="12-sided-cookie"
              size={64}
              containerColor="var(--md-sys-color-error-container)"
              color="var(--md-sys-color-on-error-container)"
            >
              <UserX className="h-7 w-7 stroke-[1.9]" aria-hidden="true" />
            </M3eShapeMedallion>
            <h1 className="thai-safe text-xl font-bold text-on-surface">
              {isTh
                ? "ไม่พบโปรไฟล์ GSA Ambassador นี้"
                : "GSA Ambassador profile not found"}
            </h1>
            <p className="thai-safe text-sm text-on-surface-variant">
              {isTh
                ? "ตรวจสอบรหัส GSA ID อีกครั้ง หรือเข้าสู่ GSA Buzz Thailand เพื่อดูทำเนียบ Ambassador ทั้งหมด"
                : "Double-check the GSA ID or open GSA Buzz Thailand to browse the full Ambassador Directory."}
            </p>
            <Link
              href={isLoggedIn ? "/community" : "/"}
              className="buzz-btn-honey m3e-morph-pill thai-safe mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 text-xs font-bold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>{isTh ? "กลับหน้าหลัก GSA Buzz" : "Back to GSA Buzz"}</span>
              <ArrowRight className="h-4 w-4 stroke-[2]" aria-hidden="true" />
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

  const compactUni =
    formatUniversityCompact(portfolio.university, locale) || portfolio.university;
  const fullUni =
    formatUniversityDisplay(portfolio.university, locale) || portfolio.university;

  const storyPayload: StoryCardPayload = {
    kind: "PROFILE",
    eyebrow: "GSA AMBASSADOR PORTFOLIO",
    headline: `${portfolio.total_points.toLocaleString()} PTS`,
    subline: `${portfolio.clips.length} Missions · ${portfolio.total_buzz_received} Buzzes Received`,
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
    <div className="min-h-dvh bg-surface-container-low text-on-surface">
      <PublicHeader isLoggedIn={isLoggedIn} isTh={isTh} brandName={t.brand.name} />

      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-6 sm:px-6 sm:py-10">
        {/* M3 Expressive Ambassador Hero Card */}
        <section className="taste-enter-1 flex flex-col gap-6 rounded-[32px] bg-surface-container-lowest p-6 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
              <UserAvatar
                src={portfolio.avatar_url}
                name={portfolio.nickname}
                size="xl"
                frame={sanitizeAvatarFrameId(portfolio.avatar_frame)}
                seatNumber={portfolio.founding_seat_number}
              />
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="thai-safe text-2xl font-extrabold text-on-surface sm:text-[28px]">
                    {portfolio.nickname}
                  </h1>
                  <span className="inline-flex items-center rounded-full bg-[#FBBC04] px-3 py-0.5 font-mono text-xs font-bold text-[#2B1D00]">
                    {portfolio.gsa_id}
                  </span>
                  {portfolio.streak_count > 0 ? (
                    <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-error-container px-2.5 py-0.5 text-xs font-bold text-on-error-container">
                      <Flame className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
                      <span>{portfolio.streak_count}d</span>
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    title={fullUni}
                    className="thai-safe inline-flex items-center gap-1.5 rounded-full bg-surface-container px-3 py-1 text-xs font-semibold text-on-surface-variant"
                  >
                    <GraduationCap className="h-3.5 w-3.5 shrink-0 stroke-[2]" aria-hidden="true" />
                    <span>{compactUni}</span>
                  </span>

                  {portfolio.social_links && portfolio.social_links.length > 0 ? (
                    <SocialLinkIconRow links={portfolio.social_links} />
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStoryOpen(true)}
                className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-xs font-bold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Share2 className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
                <span>{isTh ? "แชร์ลง IG Story" : "Share to IG Story"}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyPortfolioLink}
                className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-surface-container px-4 text-xs font-semibold text-on-surface hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {copiedLink ? (
                  <Check className="h-4 w-4 shrink-0 text-secondary stroke-[2.2]" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0 stroke-[1.9]" aria-hidden="true" />
                )}
                <span>
                  {copiedLink
                    ? isTh
                      ? "คัดลอกลิงก์แล้ว"
                      : "Copied Portfolio Link"
                    : isTh
                      ? "คัดลอกลิงก์ Portfolio"
                      : "Copy Portfolio Link"}
                </span>
              </button>
            </div>
          </div>

          {/* 3 Colorful M3E Bento Stat Tiles */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="m3e-morph-tile flex items-center gap-3.5 rounded-[24px] bg-[#FBBC04] p-4 text-[#2B1D00]">
              <M3eShapeMedallion
                shape="4-leaf-clover"
                hoverShape="8-leaf-clover"
                size={38}
                containerColor="#FFFDF7"
                color="#2B1D00"
              >
                <Zap className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <div className="flex min-w-0 flex-col">
                <span className="thai-safe text-xs font-semibold">
                  {isTh ? "คะแนนมหาลัย" : "University Points"}
                </span>
                <span className="tabular-nums text-2xl font-extrabold leading-tight">
                  {portfolio.total_points.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="m3e-morph-tile flex items-center gap-3.5 rounded-[24px] bg-secondary-container p-4 text-on-secondary-container">
              <M3eShapeMedallion
                shape="sunny"
                hoverShape="very-sunny"
                size={38}
                containerColor="var(--md-sys-color-secondary)"
                color="var(--md-sys-color-on-secondary)"
              >
                <Flame className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <div className="flex min-w-0 flex-col">
                <span className="thai-safe text-xs font-semibold">
                  {isTh ? "ยอด Buzz รวม" : "Buzzes Received"}
                </span>
                <span className="tabular-nums text-2xl font-extrabold leading-tight">
                  {portfolio.total_buzz_received.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="m3e-morph-tile flex items-center gap-3.5 rounded-[24px] bg-surface-container p-4 text-on-surface">
              <M3eShapeMedallion
                shape="7-sided-cookie"
                hoverShape="12-sided-cookie"
                size={38}
                containerColor="var(--md-sys-color-primary-container)"
                color="var(--md-sys-color-on-primary-container)"
              >
                <Play className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <div className="flex min-w-0 flex-col">
                <span className="thai-safe text-xs font-semibold text-on-surface-variant">
                  {isTh ? "คลิปภารกิจ" : "Mission Clips"}
                </span>
                <span className="tabular-nums text-2xl font-extrabold leading-tight">
                  {portfolio.clips.length.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Showcase Badges Row */}
          {portfolio.badges.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {portfolio.badges.slice(0, 3).map((badge) => (
                <span
                  key={badge}
                  className="thai-safe inline-flex items-center gap-1.5 rounded-full bg-surface-container px-3.5 py-1.5 text-xs font-semibold text-on-surface"
                >
                  <Award className="h-3.5 w-3.5 shrink-0 text-tertiary stroke-[2]" aria-hidden="true" />
                  <span>{badge}</span>
                </span>
              ))}
            </div>
          ) : null}
        </section>

        {/* Weekly Missions Gallery */}
        <section className="taste-enter-2 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h2 className="thai-safe text-lg font-bold text-on-surface">
              {isTh
                ? `ผลงานภารกิจรายสัปดาห์ (${portfolio.clips.length})`
                : `Weekly Missions (${portfolio.clips.length})`}
            </h2>
            <span className="thai-safe text-xs font-medium text-on-surface-variant">
              Google Student Ambassador Thailand
            </span>
          </div>

          {portfolio.clips.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-[28px] bg-surface-container-lowest px-6 py-12 text-center">
              <M3eShapeMedallion
                shape="arch"
                hoverShape="bun"
                size={56}
                containerColor="var(--md-sys-color-primary-container)"
                color="var(--md-sys-color-on-primary-container)"
              >
                <Video className="h-6 w-6 stroke-[1.9]" aria-hidden="true" />
              </M3eShapeMedallion>
              <div className="max-w-md space-y-1">
                <p className="thai-safe text-base font-bold text-on-surface">
                  {isTh
                    ? "ยังไม่มีคลิปภารกิจที่เผยแพร่ในโปรไฟล์นี้"
                    : "No mission clips published yet"}
                </p>
                <p className="thai-safe text-xs text-on-surface-variant">
                  {isTh
                    ? "เมื่อ Ambassador ส่งลิงก์ TikTok, Reels หรือ Shorts แล้ว วิดีโอจะแสดงในหน้านี้ทันที"
                    : "Mission videos submitted by this ambassador will appear right here."}
                </p>
              </div>
            </div>
          ) : (
            <ul
              role="list"
              className="grid list-none grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
            >
              {portfolio.clips.map((clip) => (
                <li key={clip.clip_id} className="min-w-0">
                  <PortfolioClipCard clip={clip} isTh={isTh} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <StoryFlexModal
        open={storyOpen}
        payload={storyPayload}
        locale={locale}
        onClose={() => setStoryOpen(false)}
      />
    </div>
  );
}

export function PublicPortfolioClient({
  portfolio,
  isLoggedIn,
}: {
  portfolio: PublicPortfolioData | null;
  isLoggedIn: boolean;
}) {
  return (
    <BuzzThemeProvider>
      <PublicPortfolioContent portfolio={portfolio} isLoggedIn={isLoggedIn} />
    </BuzzThemeProvider>
  );
}
