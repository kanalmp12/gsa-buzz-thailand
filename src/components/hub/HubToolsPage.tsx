"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Gift,
  GraduationCap,
  Inbox,
  ListFilter,
  Sparkles,
  Ticket,
  Trophy,
  UsersRound,
  X,
  Zap,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import { DailyQuestsBar } from "@/components/habits/DailyQuestsBar";
import {
  BuzzerHiveBar,
  type UniversityStanding,
} from "@/components/hub/BuzzerHiveBar";
import { TicketStatusBar } from "@/components/hub/TicketStatusBar";
import {
  M3eSegmentedSection,
  M3eShapeMedallion,
  getSegPos,
} from "@/components/profile/M3eExpressivePrimitives";
import { RivalAlertStrip } from "@/components/shared/RivalAlertStrip";
import { SquadReferralButton } from "@/components/shared/SquadReferralButton";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import { computeRivalAlert } from "@/lib/shadow-codec";
import type { DailyKingInfo } from "@/lib/scoring";
import type {
  ClipItem,
  UniversityRankingEntry,
  WaveClipItem,
  WaveNumber,
} from "@/types/buzz";

export type WaveFilter = "all" | WaveNumber;

export type HubToolsSection = "today" | "queue" | "account";

interface HubToolsPageProps {
  initialSection: HubToolsSection;
  totalBuzzes: number;
  universityStanding: UniversityStanding | null;
  topUniversities: UniversityRankingEntry[];
  dailyKing: DailyKingInfo | null;
  waveClips: WaveClipItem[];
  queuePreview: ClipItem[];
  selectedWave: WaveFilter;
  mode?: "page" | "pane";
  onClose?: () => void;
  onSelectWave?: (wave: WaveFilter) => void;
}

const WAVE_FILTERS: WaveFilter[] = ["all", 1, 2, 3, 4];

function getWaveNumber(buzzCount: number): WaveNumber {
  return buzzCount >= 30 ? 4 : buzzCount >= 15 ? 3 : buzzCount >= 5 ? 2 : 1;
}

export function HubToolsPage({
  initialSection,
  totalBuzzes,
  universityStanding,
  topUniversities,
  dailyKing,
  waveClips,
  queuePreview,
  selectedWave,
  mode = "page",
  onClose,
  onSelectWave,
}: HubToolsPageProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const {
    wallet,
    profile,
    equippedFrame,
    pendingGifts,
    habitState,
    ticketSummary,
    openGiftBoxModal,
    openGachaModal,
  } = useAppShell();
  const resolveAvatar = (uid?: string | null, rawAvatar?: string | null) =>
    uid && uid === profile.uid ? profile.avatar_url || rawAvatar || null : rawAvatar || null;
  const resolveFrame = (uid?: string | null, rawFrame?: string | null) =>
    uid && uid === profile.uid ? equippedFrame : sanitizeAvatarFrameId(rawFrame);
  const myUniversity = profile.university ?? "";
  const currentCampaignWeek = wallet.current_campaign_week;
  const [activeTab, setActiveTab] = useState<HubToolsSection>(initialSection);
  const [activeWave, setActiveWave] = useState<WaveFilter>(selectedWave);
  const isPane = mode === "pane";

  useEffect(() => {
    setActiveWave(selectedWave);
  }, [selectedWave]);

  useEffect(() => {
    setActiveTab(initialSection);
  }, [initialSection]);

  const handleWaveClick = (wave: WaveFilter) => {
    setActiveWave(wave);
    onSelectWave?.(wave);
  };

  const rivalAlert = useMemo(
    () => computeRivalAlert(topUniversities, myUniversity),
    [topUniversities, myUniversity],
  );
  const waveQueue = useMemo(
    () =>
      waveClips.filter(
        (clip) => !clip.is_own_clip && !clip.is_supported_by_me,
      ),
    [waveClips],
  );
  const helpedClips = useMemo(
    () =>
      waveClips
        .filter((clip) => clip.is_supported_by_me && !clip.is_own_clip)
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        ),
    [waveClips],
  );
  const waveCounts = useMemo(
    () =>
      WAVE_FILTERS.reduce<Record<WaveFilter, number>>(
        (counts, wave) => {
          counts[wave] =
            wave === "all"
              ? waveQueue.length
              : waveQueue.filter((clip) => clip.wave_number === wave).length;
          return counts;
        },
        { all: 0, 1: 0, 2: 0, 3: 0, 4: 0 },
      ),
    [waveQueue],
  );

  const filteredQueue = useMemo(
    () =>
      activeWave === "all"
        ? queuePreview
        : queuePreview.filter(
            (clip) => getWaveNumber(clip.buzz_count) === activeWave,
          ),
    [activeWave, queuePreview],
  );

  const tabLabels: Record<HubToolsSection, string> = {
    today: isTh ? "วันนี้" : "Today",
    queue: isTh ? "คิว" : "Queue",
    account: isTh ? "ของฉัน" : "My activity",
  };

  const renderSectionTabs = () => (
    <div
      aria-label={isTh ? "หมวดศูนย์ภารกิจ" : "Mission Center sections"}
      role="group"
      className="grid grid-cols-3 gap-2"
    >
      {(["today", "queue", "account"] as HubToolsSection[]).map((tab) => {
        const active = activeTab === tab;
        return (
          <button
            key={tab}
            type="button"
            aria-pressed={active}
            onClick={() => setActiveTab(tab)}
            className={`m3e-morph-pill thai-safe ${
              isPane ? "min-h-10 text-xs" : "min-h-12 text-sm"
            } px-2 font-bold ${
              active
                ? "rounded-full bg-[#FBBC04] text-[#2B1D00] shadow-xs"
                : "rounded-[18px] bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            }`}
          >
            {tabLabels[tab]}
          </button>
        );
      })}
    </div>
  );

  const nextClip = filteredQueue[0];
  const queueTileCount = (isPane ? 3 : 4);

  const renderBodyContent = () => (
    <>
      {activeTab === "today" ? (
        <div className={isPane ? "flex flex-col gap-3.5" : "flex flex-col gap-5"}>
          {pendingGifts.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[28px] bg-primary-container p-4 text-on-primary-container">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <M3eShapeMedallion
                  shape="sunny"
                  hoverShape="very-sunny"
                  size={44}
                  containerColor="#FBBC04"
                  color="#2B1D00"
                >
                  <Gift className="h-5 w-5 stroke-[2.15]" aria-hidden="true" />
                </M3eShapeMedallion>
                <div className="min-w-0">
                  <p className="thai-safe text-sm font-bold leading-snug">
                    {isTh
                      ? `มีของขวัญรอรับ ${pendingGifts.length} ชิ้น`
                      : `${pendingGifts.length} pending gift${pendingGifts.length > 1 ? "s" : ""} ready`}
                  </p>
                  <p className="thai-safe text-xs opacity-85">
                    {isTh
                      ? "กดเปิดกล่องเพื่อรับคะแนนและรางวัลเข้าบัญชีทันที"
                      : "Open your 24h Gift Vault to claim rewards now."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openGiftBoxModal}
                className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-bold shadow-xs"
              >
                <Gift className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                <span>{isTh ? "เปิดกล่อง" : "Open vault"}</span>
              </button>
            </div>
          ) : null}

          <DailyQuestsBar compact={isPane} />

          <BuzzerHiveBar
            compact={isPane}
            totalBuzzes={totalBuzzes}
            currentCampaignWeek={currentCampaignWeek}
            universityStanding={universityStanding}
            myUniversity={myUniversity}
          />

          {rivalAlert ? (
            <RivalAlertStrip
              alert={rivalAlert}
              locale={locale}
              actionHref="/community"
            />
          ) : null}

          <M3eSegmentedSection label={isTh ? "ไฮไลต์วันนี้" : "Today's highlights"}>
            {dailyKing ? (
              <article
                data-seg-pos={getSegPos(0, 2)}
                className="m3e-segmented-tile flex items-center gap-3 bg-surface-container-lowest px-4 py-3.5"
              >
                <UserAvatar
                  src={resolveAvatar(dailyKing.uid, dailyKing.avatar_url)}
                  name={dailyKing.nickname}
                  size="md"
                  frame={resolveFrame(dailyKing.uid, dailyKing.avatar_frame)}
                  highlight="gold"
                />
                <div className="min-w-0 flex-1">
                  <p className="thai-safe inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant">
                    <Trophy className="h-3.5 w-3.5 shrink-0 text-on-primary-container" aria-hidden="true" />
                    <span>{isTh ? "ราชา Buzz ประจำวันนี้" : "Today's Buzz leader"}</span>
                  </p>
                  <p className="thai-safe truncate text-sm font-bold text-on-surface">
                    {dailyKing.nickname}
                    {dailyKing.university ? ` · ${dailyKing.university}` : ""}
                  </p>
                </div>
                <span className="tabular-nums inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-container px-3 py-1 text-xs font-bold text-on-primary-container">
                  <Zap className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                  {dailyKing.daily_count}
                </span>
              </article>
            ) : null}

            <Link
              href="/community"
              data-seg-pos={getSegPos(dailyKing ? 1 : 0, dailyKing ? 2 : 1)}
              data-seg-interactive="true"
              className="m3e-segmented-tile flex min-h-14 items-center justify-between gap-3 bg-surface-container-lowest px-4 py-3 text-sm font-semibold text-on-surface hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="flex min-w-0 items-center gap-3">
                <M3eShapeMedallion
                  shape="4-leaf-clover"
                  hoverShape="8-leaf-clover"
                  size={38}
                  containerColor="var(--md-sys-color-primary-container)"
                  color="var(--md-sys-color-on-primary-container)"
                >
                  <GraduationCap className="h-[18px] w-[18px] stroke-[2]" aria-hidden="true" />
                </M3eShapeMedallion>
                <span className="thai-safe truncate">
                  {isTh ? "อันดับและทำเนียบ Hall of Buzz" : "Rankings & Hall of Buzz"}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
            </Link>
          </M3eSegmentedSection>
        </div>
      ) : null}

      {activeTab === "queue" ? (
        <div className={isPane ? "flex flex-col gap-3.5" : "flex flex-col gap-5"}>
          {/* M3E Wave Filter Card */}
          <section
            aria-labelledby="hub-wave-filter-title"
            className={`flex flex-col gap-3 bg-surface-container-lowest ${
              isPane ? "rounded-[24px] p-3.5" : "rounded-[28px] p-4 sm:p-5"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <M3eShapeMedallion
                  shape="6-sided-cookie"
                  hoverShape="12-sided-cookie"
                  size={38}
                  containerColor="#FBBC04"
                  color="#2B1D00"
                >
                  <ListFilter className="h-[18px] w-[18px] stroke-[2.2]" aria-hidden="true" />
                </M3eShapeMedallion>
                <h2 id="hub-wave-filter-title" className="thai-safe text-sm font-bold text-on-surface">
                  {isTh ? "เลือกกรองตาม Wave" : "Filter by wave"}
                </h2>
              </div>
              <span className="tabular-nums rounded-full bg-surface-container-low px-3 py-1 text-xs font-bold text-on-surface-variant">
                {isTh ? `เหลือ ${filteredQueue.length} คลิป` : `${filteredQueue.length} left`}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {WAVE_FILTERS.map((wave) => {
                const selected = wave === activeWave;
                const label = wave === "all" ? (isTh ? "ทั้งหมด" : "All") : `W${wave}`;
                return (
                  <button
                    key={wave}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleWaveClick(wave)}
                    className={`m3e-morph-pill thai-safe flex min-h-12 flex-col items-center justify-center px-1 text-xs font-bold ${
                      selected
                        ? "rounded-full bg-[#FBBC04] text-[#2B1D00] shadow-xs"
                        : "rounded-[16px] bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                    }`}
                  >
                    <span>{label}</span>
                    <span className="tabular-nums text-[10px] font-semibold opacity-80">
                      {waveCounts[wave]}
                    </span>
                  </button>
                );
              })}
            </div>
            {isPane ? (
              <p className="thai-safe text-[11px] font-medium text-on-surface-variant">
                {activeWave === "all"
                  ? isTh
                    ? "กำลังแสดงทุก Wave บนฟีดด้านซ้าย"
                    : "Showing all waves in the feed"
                  : isTh
                    ? `กำลังกรองฟีดเป็น Wave ${activeWave} อัตโนมัติ`
                    : `Feed filtered live to Wave ${activeWave}`}
              </p>
            ) : null}
          </section>

          <M3eSegmentedSection
            label={isTh ? "คิวคลิปช่วยเพื่อน" : "Peer support queue"}
            trailing={
              <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-[11px] font-bold text-on-primary-container">
                {activeWave === "all" ? (isTh ? "ทุก Wave" : "All waves") : `Wave ${activeWave}`}
              </span>
            }
          >
            {nextClip ? (
              isPane && onClose ? (
                <button
                  type="button"
                  data-seg-pos={getSegPos(0, queueTileCount)}
                  data-seg-interactive="true"
                  onClick={onClose}
                  className="m3e-segmented-tile flex min-h-[72px] w-full items-center gap-3 bg-surface-container-lowest px-4 py-3 text-left hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <UserAvatar
                    src={resolveAvatar(nextClip.creator_uid, nextClip.creator_avatar_url)}
                    name={nextClip.creator_name}
                    size="md"
                    frame={resolveFrame(nextClip.creator_uid, nextClip.creator_frame)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="thai-safe block truncate text-sm font-bold text-on-surface">
                      {nextClip.creator_name}
                    </span>
                    <span className="thai-safe block truncate text-xs text-on-surface-variant">
                      {nextClip.creator_university}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-right">
                      <span className="inline-block rounded-full bg-primary-container px-2 py-0.5 text-[11px] font-bold text-on-primary-container">
                        W{getWaveNumber(nextClip.buzz_count)}
                      </span>
                      <span className="tabular-nums mt-0.5 block text-[11px] text-on-surface-variant">
                        {nextClip.buzz_count} Buzz
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
                  </span>
                </button>
              ) : (
                <Link
                  href={activeWave === "all" ? "/hub" : `/hub?wave=${activeWave}`}
                  data-seg-pos={getSegPos(0, queueTileCount)}
                  data-seg-interactive="true"
                  className="m3e-segmented-tile flex min-h-[72px] items-center gap-3 bg-surface-container-lowest px-4 py-3 hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <UserAvatar
                    src={resolveAvatar(nextClip.creator_uid, nextClip.creator_avatar_url)}
                    name={nextClip.creator_name}
                    size="md"
                    frame={resolveFrame(nextClip.creator_uid, nextClip.creator_frame)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="thai-safe block truncate text-sm font-bold text-on-surface">
                      {nextClip.creator_name}
                    </span>
                    <span className="thai-safe block truncate text-xs text-on-surface-variant">
                      {nextClip.creator_university}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-right">
                      <span className="inline-block rounded-full bg-primary-container px-2 py-0.5 text-[11px] font-bold text-on-primary-container">
                        W{getWaveNumber(nextClip.buzz_count)}
                      </span>
                      <span className="tabular-nums mt-0.5 block text-[11px] text-on-surface-variant">
                        {nextClip.buzz_count} Buzz
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
                  </span>
                </Link>
              )
            ) : (
              <div
                data-seg-pos={getSegPos(0, queueTileCount)}
                className="m3e-segmented-tile flex min-h-[68px] items-center gap-3 bg-surface-container-lowest px-4 py-3 text-sm text-on-surface-variant"
              >
                <CheckCircle2 className="h-5 w-5 shrink-0 text-secondary" aria-hidden="true" />
                <span className="thai-safe">
                  {isTh ? "คิวนี้ครบแล้ว ขอบคุณที่ช่วยเพื่อน" : "Queue caught up. Thanks for helping your peers."}
                </span>
              </div>
            )}

            <details
              data-seg-pos={getSegPos(1, queueTileCount)}
              className="m3e-segmented-tile m3e-details-expand group overflow-hidden bg-surface-container-lowest"
            >
              <summary className="thai-safe flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-semibold text-on-surface marker:hidden hover:bg-surface-container">
                <span className="inline-flex items-center gap-3">
                  <M3eShapeMedallion
                    shape="4-leaf-clover"
                    hoverShape="8-leaf-clover"
                    size={36}
                    containerColor="var(--md-sys-color-secondary-container)"
                    color="var(--md-sys-color-on-secondary-container)"
                  >
                    <UsersRound className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                  </M3eShapeMedallion>
                  <span>
                    {isTh ? `คลิปที่ช่วยแล้ว · ${helpedClips.length}` : `Clips you helped · ${helpedClips.length}`}
                  </span>
                </span>
                <ChevronDown
                  className="h-4 w-4 text-on-surface-variant transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              {helpedClips.length > 0 ? (
                <ul className="flex flex-col gap-1.5 px-4 pb-3.5 pt-1">
                  {helpedClips.slice(0, 5).map((clip) => (
                    <li
                      key={clip.clip_id}
                      className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-surface-container-low px-3.5 py-2"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <UserAvatar
                          src={resolveAvatar(clip.creator_uid, clip.creator_avatar_url)}
                          name={clip.creator_name}
                          size="sm"
                          frame={resolveFrame(clip.creator_uid, clip.creator_frame)}
                        />
                        <span className="min-w-0">
                          <span className="thai-safe block truncate text-xs font-semibold text-on-surface">
                            {clip.creator_name}
                          </span>
                          <span className="thai-safe block truncate text-[11px] text-on-surface-variant">
                            {clip.creator_university}
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full bg-secondary-container px-2.5 py-0.5 text-[11px] font-bold text-on-secondary-container">
                        W{clip.wave_number}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="thai-safe px-4 pb-3.5 pt-1 text-xs text-on-surface-variant">
                  {isTh ? "คลิปที่คุณ Buzz จะมาแสดงตรงนี้" : "Clips you Buzz will appear here."}
                </p>
              )}
            </details>

            {!isPane ? (
              <Link
                href={activeWave === "all" ? "/hub" : `/hub?wave=${activeWave}`}
                data-seg-pos={getSegPos(2, queueTileCount)}
                data-seg-interactive="true"
                className="m3e-segmented-tile thai-safe flex min-h-14 items-center justify-between gap-3 bg-surface-container-lowest px-4 text-sm font-semibold text-on-surface hover:bg-surface-container"
              >
                <span className="inline-flex items-center gap-3">
                  <M3eShapeMedallion
                    shape="sunny"
                    hoverShape="very-sunny"
                    size={36}
                    containerColor="#FBBC04"
                    color="#2B1D00"
                  >
                    <Zap className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
                  </M3eShapeMedallion>
                  <span>
                    {activeWave === "all"
                      ? isTh ? "กลับไปดูคลิปในฟีด" : "Return to the clip feed"
                      : isTh ? `ดูคลิปในฟีด · Wave ${activeWave}` : `See Wave ${activeWave} in the feed`}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
              </Link>
            ) : null}

            <Link
              href="/community"
              data-seg-pos={getSegPos(isPane ? 2 : 3, queueTileCount)}
              data-seg-interactive="true"
              className="m3e-segmented-tile thai-safe flex min-h-14 items-center justify-between gap-3 bg-surface-container-lowest px-4 text-sm font-semibold text-on-surface hover:bg-surface-container"
            >
              <span className="inline-flex items-center gap-3">
                <M3eShapeMedallion
                  shape="6-sided-cookie"
                  hoverShape="12-sided-cookie"
                  size={36}
                  containerColor="var(--md-sys-color-primary-container)"
                  color="var(--md-sys-color-on-primary-container)"
                >
                  <Trophy className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                </M3eShapeMedallion>
                <span>{isTh ? "เปิด Hall of Buzz" : "Open Hall of Buzz"}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
            </Link>
          </M3eSegmentedSection>
        </div>
      ) : null}

      {activeTab === "account" ? (
        <div className={isPane ? "flex flex-col gap-3.5" : "flex flex-col gap-5"}>
          <TicketStatusBar compact={isPane} />

          {/* Expressive Honey Wallet Card */}
          <section
            aria-label={isTh ? "ยอด Honey" : "Honey balance"}
            className={`flex flex-wrap items-center justify-between gap-3 bg-surface-container-lowest ${
              isPane ? "rounded-[24px] p-4" : "rounded-[28px] p-4 sm:p-5"
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <M3eShapeMedallion
                shape="sunny"
                hoverShape="very-sunny"
                size={48}
                containerColor="#FBBC04"
                color="#2B1D00"
              >
                <HoneyIcon monochrome className="h-5 w-5" />
              </M3eShapeMedallion>
              <div className="min-w-0">
                <p className="thai-safe text-xs font-medium text-on-surface-variant">
                  {isTh ? "Honey พร้อมใช้" : "Spendable Honey"}
                </p>
                <p className="tabular-nums text-2xl font-bold text-on-surface">
                  {wallet.honey_spendable.toLocaleString()}
                </p>
                <p className="thai-safe text-[11px] text-on-surface-variant">
                  {isTh ? "ใช้ปักหมุด VIP หรือหมุนกาชา" : "Use for VIP pins or Gacha"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openGachaModal}
              className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-xs font-bold shadow-xs"
            >
              <Sparkles className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
              <span>{isTh ? "หมุนกาชา" : "Honey Gacha"}</span>
            </button>
          </section>

          <M3eSegmentedSection label={isTh ? "ทางลัดของฉัน" : "My shortcuts"}>
            <Link
              href="/profile"
              data-seg-pos={getSegPos(0, 2)}
              data-seg-interactive="true"
              className="m3e-segmented-tile thai-safe flex min-h-14 items-center justify-between gap-3 bg-surface-container-lowest px-4 text-sm font-semibold text-on-surface hover:bg-surface-container"
            >
              <span className="inline-flex items-center gap-3">
                <UserAvatar
                  src={profile.avatar_url}
                  name={profile.nickname || profile.email}
                  size="sm"
                  frame={equippedFrame}
                  seatNumber={profile.founding_seat_number}
                />
                <span>{isTh ? "โปรไฟล์และสถิติของฉัน" : "Profile & stats"}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
            </Link>

            <Link
              href="/inbox"
              data-seg-pos={getSegPos(1, 2)}
              data-seg-interactive="true"
              className="m3e-segmented-tile thai-safe flex min-h-14 items-center justify-between gap-3 bg-surface-container-lowest px-4 text-sm font-semibold text-on-surface hover:bg-surface-container"
            >
              <span className="inline-flex items-center gap-3">
                <M3eShapeMedallion
                  shape="6-sided-cookie"
                  hoverShape="12-sided-cookie"
                  size={36}
                  containerColor="var(--md-sys-color-primary-container)"
                  color="var(--md-sys-color-on-primary-container)"
                >
                  <Inbox className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                </M3eShapeMedallion>
                <span>{isTh ? "กล่องข้อความ" : "Inbox"}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
            </Link>
          </M3eSegmentedSection>

          <SquadReferralButton
            variant="compact"
            className="w-full justify-center text-center"
          />
        </div>
      ) : null}
    </>
  );

  if (isPane) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-surface-container-low text-on-surface">
        <header className="shrink-0 border-b border-outline-variant/45 bg-surface-container-lowest px-4 pb-3 pt-4">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <M3eShapeMedallion
                shape="sunny"
                hoverShape="very-sunny"
                size={36}
                containerColor="#FBBC04"
                color="#2B1D00"
              >
                <Zap className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
              </M3eShapeMedallion>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1
                    id="hub-tools-title"
                    className="thai-safe text-base font-bold leading-snug text-on-surface"
                  >
                    {isTh ? "ศูนย์ภารกิจ" : "Mission Center"}
                  </h1>
                  <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-primary-container px-2.5 py-0.5 text-[11px] font-bold text-on-primary-container">
                    <HoneyIcon className="h-3 w-3 shrink-0" />
                    <span>{wallet.honey_spendable.toLocaleString()}</span>
                    <span className="opacity-70">· W{currentCampaignWeek}</span>
                  </span>
                </div>
                <p className="thai-safe mt-0.5 truncate text-xs text-on-surface-variant">
                  {isTh
                    ? "ภารกิจรายวัน คิวช่วยเพื่อน และความคืบหน้า"
                    : "Daily missions, peer queue & progress"}
                </p>
              </div>
            </div>
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label={isTh ? "ปิดศูนย์ภารกิจ" : "Close Mission Center"}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X className="h-5 w-5 stroke-[1.9]" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="mt-3">{renderSectionTabs()}</div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-3.5">
          {renderBodyContent()}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 pb-8">
      {/* Expressive Brand Yellow Hero Card */}
      <header className="flex flex-col gap-4 rounded-[32px] bg-surface-container-lowest p-5 shadow-xs sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/hub"
            className="m3e-morph-pill thai-safe inline-flex min-h-10 items-center gap-2 rounded-full bg-surface-container-low px-3.5 text-sm font-semibold text-on-surface hover:bg-primary-container hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{isTh ? "กลับไปดูฟีด" : "Back to feed"}</span>
          </Link>

          <span className="tabular-nums rounded-full bg-primary-container px-3 py-1 text-xs font-bold text-on-primary-container">
            Week {currentCampaignWeek}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <M3eShapeMedallion
            shape="sunny"
            hoverShape="very-sunny"
            size={56}
            containerColor="#FBBC04"
            color="#2B1D00"
          >
            <Zap className="h-6 w-6 stroke-[2.2]" aria-hidden="true" />
          </M3eShapeMedallion>
          <div className="min-w-0 flex-1">
            <h1
              id="hub-tools-title"
              className="thai-safe text-2xl font-bold leading-snug text-on-surface sm:text-[26px]"
            >
              {isTh ? "ศูนย์ภารกิจ" : "Mission Center"}
            </h1>
            <p className="thai-safe mt-0.5 text-sm text-on-surface-variant">
              {isTh
                ? "ภารกิจรายวัน คิวช่วยเพื่อน และตั๋วส่งคลิปของคุณ"
                : "Daily quests, peer queue, and your mission tickets."}
            </p>
          </div>
        </div>

        {/* 3-Up Live Metric Pills */}
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col gap-0.5 rounded-[20px] bg-surface-container-low px-3 py-2.5">
            <span className="thai-safe text-[11px] font-semibold text-on-surface-variant">
              {isTh ? "ภารกิจวันนี้" : "Quests"}
            </span>
            <span className="tabular-nums text-base font-bold text-on-surface">
              {habitState.completedQuestCount}/{habitState.quests.length}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 rounded-[20px] bg-surface-container-low px-3 py-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-on-surface-variant">
              <HoneyIcon className="h-3 w-3 shrink-0" />
              <span>Honey</span>
            </span>
            <span className="tabular-nums text-base font-bold text-on-surface">
              {wallet.honey_spendable.toLocaleString()}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 rounded-[20px] bg-surface-container-low px-3 py-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-on-surface-variant">
              <Ticket className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="thai-safe">{isTh ? "ตั๋วพร้อมใช้" : "Tickets"}</span>
            </span>
            <span className="tabular-nums text-base font-bold text-on-primary-container">
              {ticketSummary.remainingUnlockedCount}/3
            </span>
          </div>
        </div>
      </header>

      {/* BunPod Shape-Morphing Section Selector on Canvas */}
      {renderSectionTabs()}

      {/* Main Tab Content directly on Warm Canvas */}
      <section aria-label={tabLabels[activeTab]} className="min-w-0">
        {renderBodyContent()}
      </section>
    </div>
  );
}
