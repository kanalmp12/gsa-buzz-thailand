"use client";

import { useMemo, useState } from "react";
import {
  Crown,
  ExternalLink,
  Eye,
  Lightbulb,
  MessageSquareQuote,
  Play,
  Plus,
  Tv,
  X,
  Zap,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyIcon, PlatformIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  BUZZ_MORE_RETRO_POINTS,
  BUZZ_MORE_STANDARD_POINTS,
  getClipVideoLinks,
  getClipWave,
  getWaveMeta,
  isRetroClip,
  platformLabel,
} from "@/lib/buzz";
import { getVideoEmbedMeta } from "@/lib/video-embed";
import { ClipQueueCard } from "@/components/hub/ClipQueueCard";
import { KudosDrawer } from "@/components/hub/KudosDrawer";
import type { ClipItem } from "@/types/buzz";

export function ProfileVideoGallery() {
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  const { profile, wallet, myClips, openSubmitSheet } = useAppShell();

  const [viewMode, setViewMode] = useState<"GALLERY" | "PEER_FEED_PREVIEW">(
    "GALLERY",
  );
  const [activeEmbedClipId, setActiveEmbedClipId] = useState<string | null>(
    () => myClips[0]?.clip_id ?? null,
  );
  const [selectedLinkIdxByClip, setSelectedLinkIdxByClip] = useState<
    Record<string, number>
  >({});
  const [simulatedClipTarget, setSimulatedClipTarget] =
    useState<ClipItem | null>(null);

  const sortedClips = useMemo(
    () =>
      [...myClips].sort(
        (a, b) =>
          (b.mission_week ?? wallet.current_campaign_week) -
            (a.mission_week ?? wallet.current_campaign_week) ||
          a.mission_number - b.mission_number,
      ),
    [myClips, wallet.current_campaign_week],
  );

  return (
    <section
      aria-label={isTh ? "แกลเลอรีคลิปวิดีโอของฉัน" : "My Video Gallery"}
      className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      {/* Top Header + View Switcher (Video Player Gallery vs Peer Feed Card Preview) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="thai-safe text-lg font-bold tracking-[-0.015em] text-[#0F172A]">
              {isTh
                ? "คลิปภารกิจของฉัน & จำลองมุมมองฟีดเพื่อน"
                : "My Video Showcase & Peer Feed Simulator"}
            </h2>
            <span className="tabular-nums rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-[#0F172A]">
              {sortedClips.length} {isTh ? "คลิป" : "clips"}
            </span>
          </div>
          <p className="thai-safe mt-0.5 text-xs text-[#475569]">
            {isTh
              ? "กดเล่นวิดีโอได้โดยตรงในหน้านี้ หรือสลับดู ‘มุมมองที่เพื่อนเห็นบนฟีด’ พร้อมทดลองกดคอมเมนต์เหมือนเพื่อนจริง"
              : "Play your submitted videos inline or switch to Peer Feed View to test how peers see and comment on your card."}
          </p>
        </div>

        {/* Toggle Pill: Playable Video Gallery vs Peer Feed Preview */}
        <div
          role="tablist"
          aria-label="Gallery View Mode"
          className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "GALLERY"}
            onClick={() => setViewMode("GALLERY")}
            className={`thai-safe inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${
              viewMode === "GALLERY"
                ? "bg-[#0F172A] text-white"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Tv className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            <span>{isTh ? "โหมดเล่นวิดีโอ" : "Video Player"}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "PEER_FEED_PREVIEW"}
            onClick={() => setViewMode("PEER_FEED_PREVIEW")}
            className={`thai-safe inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${
              viewMode === "PEER_FEED_PREVIEW"
                ? "bg-[#1A73E8] text-white"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Eye className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            <span>
              {isTh
                ? "มุมมองฟีด & ทดลองคอมเมนต์"
                : "Peer Feed & Comment Preview"}
            </span>
          </button>
        </div>
      </div>

      {sortedClips.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 py-10 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E8F0FE] text-[#1A73E8]">
            <Tv className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
          </div>
          <div className="max-w-md space-y-1">
            <p className="thai-safe text-sm font-semibold text-[#0F172A]">
              {isTh
                ? "คุณยังไม่ได้ส่งลิงก์คลิปภารกิจ"
                : "No mission videos submitted yet"}
            </p>
            <p className="thai-safe text-xs text-[#475569]">
              {isTh
                ? "เมื่อส่งลิงก์ TikTok, Reels หรือ Shorts แล้ว วิดีโอจะแสดงในหน้าโปรไฟล์นี้ให้กดเล่นได้ทันที พร้อมจำลองมุมมองการ์ดในฟีด"
                : "Submit a TikTok, Reels, or Shorts link to play it right here and preview how peers see your feed card."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openSubmitSheet()}
            className="taste-btn thai-safe inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#0F172A] px-5 text-xs font-semibold text-white hover:bg-[#1E293B]"
          >
            <Plus className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span>{t.nav.submitCta}</span>
          </button>
        </div>
      ) : viewMode === "PEER_FEED_PREVIEW" ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-xl border border-[#1A73E8]/25 bg-[#F0F7FF] px-4 py-2.5 text-xs text-[#174EA6]">
            <span className="thai-safe font-medium">
              {isTh
                ? "นี่คือการ์ดจริงที่เพื่อนต่างมหาวิทยาลัยเห็นบนหน้า Buzz Hub — ลองกด ‘1. ดูคลิป’ หรือ ‘2. ทดลองคอมเมนต์’ เพื่อดูหน้าต่างส่ง Kudos ที่เพื่อนเห็นได้เลย"
                : "This is the exact card your peers see on Buzz Hub. Click '1. Watch' or '2. Test Comment' to preview the Kudos comment drawer."}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sortedClips.map((clip) => (
              <ClipQueueCard
                key={`profile-preview-${clip.clip_id}`}
                clip={clip}
                source="QUEUE"
                currentCampaignWeek={wallet.current_campaign_week}
                myUniversity="PEER_SIMULATION_UNI"
                isOwnClip={true}
                peerPreviewMode={true}
                onConfirmClick={(c) => setSimulatedClipTarget(c)}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {sortedClips.map((clip) => {
            const links = getClipVideoLinks(clip);
            const selectedIdx = selectedLinkIdxByClip[clip.clip_id] ?? 0;
            const activeLink = links[selectedIdx] ?? links[0];
            const embedMeta = getVideoEmbedMeta(
              activeLink?.url ?? clip.video_url,
              activeLink?.platform ?? clip.platform,
            );
            const isPlaying = activeEmbedClipId === clip.clip_id;
            const wave = getClipWave(clip.buzz_count);
            const waveMeta = getWaveMeta(wave, locale);
            const clipWeek = clip.mission_week ?? wallet.current_campaign_week;
            const isRetro = isRetroClip(clip, wallet.current_campaign_week);
            const pts = isRetro
              ? BUZZ_MORE_RETRO_POINTS
              : BUZZ_MORE_STANDARD_POINTS;

            return (
              <article
                key={clip.clip_id}
                className="taste-card flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
              >
                {/* Top Video / Embed Stage */}
                <div className="flex flex-col">
                  {/* Top Bar: Week + Mission + Wave + Buzz Count */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="tabular-nums rounded-full bg-[#0F172A] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        W{clipWeek} · #{clip.mission_number}
                      </span>
                      <span
                        className="thai-safe rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: waveMeta.badgeBg,
                          color: waveMeta.badgeText,
                        }}
                      >
                        {waveMeta.shortLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="tabular-nums rounded-full bg-[#E8F0FE] px-2 py-0.5 text-[11px] font-semibold text-[#174EA6]">
                        {isRetro ? `1.5x (+${pts})` : `+${pts} pts`}
                      </span>
                      <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                        <Zap
                          className="h-3 w-3 text-[#FBBC04]"
                          aria-hidden="true"
                        />
                        {clip.buzz_count} Buzz
                      </span>
                    </div>
                  </div>

                  {/* Playable Video Container */}
                  {isPlaying && embedMeta.embedUrl ? (
                    <div className="relative bg-[#0F172A]">
                      <div className="flex items-center justify-between bg-[#0F172A] px-3 py-1.5 text-[11px] text-white">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <PlatformIcon
                            platform={activeLink?.platform ?? clip.platform}
                            className="h-3.5 w-3.5"
                          />
                          <span>
                            {platformLabel(
                              activeLink?.platform ?? clip.platform,
                            )}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveEmbedClipId(null)}
                          className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-white/20"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                          <span>{isTh ? "ย่อวิดีโอ" : "Collapse"}</span>
                        </button>
                      </div>
                      <div className="aspect-[9/13] max-h-[380px] w-full bg-black">
                        <iframe
                          src={embedMeta.embedUrl}
                          title={`Week ${clipWeek} Mission #${clip.mission_number}`}
                          className="h-full w-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          loading="lazy"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="relative flex min-h-[180px] flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#F8FAFC] to-[#F1F5F9] p-5 text-center">
                      {embedMeta.thumbnailUrl ? (
                        <img
                          src={embedMeta.thumbnailUrl}
                          alt=""
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
                        />
                      ) : null}

                      <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
                        <PlatformIcon
                          platform={activeLink?.platform ?? clip.platform}
                          className="h-6 w-6"
                        />
                      </div>

                      {clip.help_prompt ? (
                        <p className="thai-safe relative z-10 line-clamp-2 max-w-xs text-xs font-medium text-[#0F172A]">
                          “{clip.help_prompt}”
                        </p>
                      ) : null}

                      <div className="relative z-10 flex flex-wrap items-center justify-center gap-2">
                        {embedMeta.embedUrl ? (
                          <button
                            type="button"
                            onClick={() => setActiveEmbedClipId(clip.clip_id)}
                            className="taste-btn thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#0F172A] px-4 text-xs font-semibold text-white hover:bg-[#1E293B]"
                          >
                            <Play
                              className="h-3 w-3 fill-current"
                              aria-hidden="true"
                            />
                            <span>
                              {isTh ? "เล่นวิดีโอในหน้านี้" : "Play Video Inline"}
                            </span>
                          </button>
                        ) : null}

                        <a
                          href={activeLink?.url ?? clip.video_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="taste-btn thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                        >
                          <ExternalLink
                            className="h-3.5 w-3.5 stroke-[1.75]"
                            aria-hidden="true"
                          />
                          <span>
                            {isTh
                              ? `เปิดใน ${platformLabel(activeLink?.platform ?? clip.platform)}`
                              : `Open on ${platformLabel(activeLink?.platform ?? clip.platform)}`}
                          </span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Card Meta: Prompt, Platform Links & Honey Budget */}
                <div className="flex flex-col gap-3 border-t border-[#F1F5F9] p-4">
                  {clip.help_prompt ? (
                    <div className="flex items-start gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]">
                      <MessageSquareQuote
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1A73E8]"
                        aria-hidden="true"
                      />
                      <span className="thai-safe line-clamp-2">
                        {clip.help_prompt}
                      </span>
                    </div>
                  ) : null}

                  {/* Multi-platform link pills */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {links.map((link, idx) => {
                        const active = idx === selectedIdx;
                        return (
                          <div
                            key={`${link.platform}-${idx}`}
                            className="inline-flex items-center"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedLinkIdxByClip((prev) => ({
                                  ...prev,
                                  [clip.clip_id]: idx,
                                }))
                              }
                              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-l-lg border px-2.5 text-xs font-medium transition-colors ${
                                active
                                  ? "border-[#0F172A] bg-[#0F172A] text-white"
                                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]"
                              }`}
                            >
                              <PlatformIcon
                                platform={link.platform}
                                className="h-3.5 w-3.5"
                              />
                              <span>{platformLabel(link.platform)}</span>
                            </button>
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={link.url}
                              className="inline-flex min-h-[30px] items-center rounded-r-lg border border-l-0 border-[#E2E8F0] bg-white px-2 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#1A73E8]"
                            >
                              <ExternalLink
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            </a>
                          </div>
                        );
                      })}
                    </div>

                    <span className="tabular-nums inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A4A00]">
                      <HoneyIcon className="h-3.5 w-3.5" />
                      <span className="inline-flex items-center gap-0.5">
                        <Crown className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                        {clip.best_feedback_remaining ?? 1}/1
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Lightbulb
                          className="h-3 w-3 stroke-[2]"
                          aria-hidden="true"
                        />
                        {clip.helpful_tip_remaining ?? 2}/2
                      </span>
                    </span>
                  </div>

                  {/* Quick button to simulate peer comment drawer for this clip */}
                  <button
                    type="button"
                    onClick={() => setSimulatedClipTarget(clip)}
                    className="taste-btn thai-safe inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#0F172A] hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"
                  >
                    <Eye
                      className="h-3.5 w-3.5 text-[#1A73E8] stroke-[1.75]"
                      aria-hidden="true"
                    />
                    <span>
                      {isTh
                        ? "จำลองหน้าต่างตอนเพื่อนกดคอมเมนต์คลิปนี้"
                        : "Preview Peer Comment Drawer"}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Peer Comment Simulation Drawer */}
      <KudosDrawer
        clip={simulatedClipTarget}
        watchDurationSec={25}
        source="QUEUE"
        isSimulation={true}
        onClose={() => setSimulatedClipTarget(null)}
        onConfirmed={() => setSimulatedClipTarget(null)}
      />
    </section>
  );
}
