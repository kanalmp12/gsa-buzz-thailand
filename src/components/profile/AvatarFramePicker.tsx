"use client";

import { useMemo } from "react";
import { Check, Crown, Lock, Sparkles } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { M3eShapeMedallion } from "@/components/profile/M3eExpressivePrimitives";
import {
  AVATAR_FRAMES,
  FOUNDING_MEMBER_LIMIT,
  FOUNDING_MIN_BUZZES,
  SQUAD_RECRUITER_MIN_INVITES,
  type AvatarFrameDef,
  getUnlockedAvatarFrameIds,
  type AvatarFrameId,
  type AvatarFrameUnlockStats,
} from "@/lib/avatar-frames";

interface AvatarFramePickerProps {
  id?: string;
  avatarUrl: string | null | undefined;
  displayName: string;
  equippedFrame: AvatarFrameId;
  unlockStats: AvatarFrameUnlockStats;
  onSelectFrame: (frameId: AvatarFrameId) => void;
}

export function AvatarFramePicker({
  id,
  avatarUrl,
  displayName,
  equippedFrame,
  unlockStats,
  onSelectFrame,
}: AvatarFramePickerProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const unlocked = useMemo(() => getUnlockedAvatarFrameIds(unlockStats), [unlockStats]);
  const collectorFrames = AVATAR_FRAMES.filter(
    (frame) =>
      frame.id === "founding-100" ||
      frame.id === "throne-sovereign" ||
      frame.id === "squad-recruiter",
  );
  const standardFrames = AVATAR_FRAMES.filter(
    (frame) => !collectorFrames.some((collector) => collector.id === frame.id),
  );

  const collectorProgress = (frame: AvatarFrameDef) => {
    if (frame.id === "founding-100") {
      const seat = unlockStats.foundingSeatNumber;
      const buzzes = Math.min(unlockStats.totalSupports, FOUNDING_MIN_BUZZES);
      return seat && seat <= FOUNDING_MEMBER_LIMIT
        ? isTh
          ? `ที่นั่ง #${seat}/${FOUNDING_MEMBER_LIMIT} · ช่วยแล้ว ${buzzes}/${FOUNDING_MIN_BUZZES} คลิป`
          : `Seat #${seat}/${FOUNDING_MEMBER_LIMIT} · ${buzzes}/${FOUNDING_MIN_BUZZES} Buzzes`
        : isTh
          ? "ปิดรับครบ 100 ที่นั่งแล้ว"
          : "All 100 seats claimed";
    }
    if (frame.id === "throne-sovereign") {
      return unlockStats.isThroneSovereign
        ? isTh
          ? "คุณถือสิทธิ์แชมป์อยู่ในสัปดาห์นี้"
          : "Active champion this week"
        : isTh
          ? "ต้องครองมหาลัย #1 หรือ Top 3 ลีก"
          : "Requires #1 Campus or Top 3 Ace";
    }
    const invites = unlockStats.verifiedRecruitCount ?? 0;
    return isTh
      ? `ชวนเพื่อนเข้าจริง ${invites}/${SQUAD_RECRUITER_MIN_INVITES} คน`
      : `${invites}/${SQUAD_RECRUITER_MIN_INVITES} verified invites`;
  };

  const renderFrameCard = (frame: (typeof AVATAR_FRAMES)[number]) => {
    const canUse = unlocked.has(frame.id);
    const active = equippedFrame === frame.id;
    const isCollector = collectorFrames.some((collector) => collector.id === frame.id);
    return (
      <button
        key={frame.id}
        type="button"
        disabled={!canUse}
        aria-pressed={active}
        onClick={() => onSelectFrame(frame.id)}
        className={`m3e-morph-tile flex min-h-[144px] flex-col items-center justify-center gap-2 rounded-[22px] p-3.5 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-65 ${
          active
            ? "bg-[#FBBC04] text-[#2B1D00] ring-2 ring-[#FBBC04] shadow-xs"
            : canUse
              ? "bg-surface-container text-on-surface hover:bg-surface-container-high"
              : "bg-surface-container/60 text-on-surface-variant"
        }`}
      >
        {isCollector ? (
          <span className="rounded-full bg-tertiary-container px-2.5 py-0.5 text-[9px] font-bold text-on-tertiary-container">
            {frame.tier === "limited"
              ? "LIMITED 100"
              : frame.tier === "exclusive"
                ? isTh ? "แชมป์ประจำสัปดาห์" : "WEEKLY CHAMPION"
                : isTh ? "ชวนเพื่อนจริง" : "RECRUITER"}
          </span>
        ) : null}
        <span className="relative">
          <UserAvatar
            src={avatarUrl}
            name={displayName}
            size="lg"
            frame={frame.id}
            seatNumber={frame.id === "founding-100" ? unlockStats.foundingSeatNumber : null}
          />
          {!canUse ? (
            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-inverse-surface text-inverse-on-surface ring-2 ring-surface-container-lowest">
              <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
          ) : active ? (
            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#FFFDF7] text-[#2B1D00] ring-2 ring-[#FBBC04]">
              <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
            </span>
          ) : null}
        </span>
        <span className={`thai-safe text-xs font-bold ${active ? "text-[#2B1D00]" : "text-on-surface"}`}>
          {isTh ? frame.nameTh : frame.nameEn}
        </span>
        <span
          className={`thai-safe text-[10px] leading-snug ${
            active ? "font-semibold text-[#2B1D00]/80" : "text-on-surface-variant"
          }`}
        >
          {active
            ? isTh ? "กำลังใช้อยู่" : "Equipped"
            : canUse
              ? isTh ? "แตะเพื่อใช้" : "Tap to equip"
              : isCollector
                ? collectorProgress(frame)
                : isTh ? frame.unlockTh : frame.unlockEn}
        </span>
      </button>
    );
  };

  return (
    <section
      id={id}
      tabIndex={-1}
      aria-label={isTh ? "กรอบรูปโปรไฟล์" : "Profile avatar frames"}
      className="scroll-mt-4 flex flex-col gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <M3eShapeMedallion
            shape="very-sunny"
            hoverShape="12-sided-cookie"
            size={40}
            containerColor="var(--color-honey)"
            color="#2B1D00"
          >
            <Sparkles className="h-4 w-4 stroke-[2.1]" aria-hidden="true" />
          </M3eShapeMedallion>

          <div>
            <h2 className="thai-safe text-base font-bold text-on-surface sm:text-lg">
              {isTh ? "กรอบโปรไฟล์เคลื่อนไหว" : "Animated Profile Frames"}
            </h2>
            <p className="thai-safe mt-0.5 text-xs text-on-surface-variant">
              {isTh
                ? "กรอบที่เลือกจะแสดงรอบรูปโปรไฟล์ในฟีด คอมเมนต์ และทำเนียบรุ่น พร้อมซิงก์ข้ามอุปกรณ์"
                : "Equipped frames appear across feeds, comments, and the cohort directory, synced across devices."}
            </p>
          </div>
        </div>
        <span className="tabular-nums rounded-full bg-primary-container px-3 py-1 text-xs font-bold text-on-primary-container">
          {unlocked.size}/{AVATAR_FRAMES.length} {isTh ? "ปลดล็อก" : "unlocked"}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="thai-safe inline-flex items-center gap-1.5 text-xs font-bold text-on-surface">
          <Crown className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
          {isTh ? "กรอบ Limited & Exclusive ประจำรุ่น" : "Collector Limited & Exclusive"}
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {collectorFrames.map(renderFrameCard)}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="thai-safe text-xs font-bold text-on-surface">
          {isTh ? "กรอบสะสมตามภารกิจ" : "Progressive Community Frames"}
        </h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {standardFrames.map(renderFrameCard)}
        </div>
      </div>
    </section>
  );
}
