"use client";

import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Lock,
  Sparkles,
  Users,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { UserAvatar } from "@/components/shared/UserAvatar";
import {
  AVATAR_FRAMES,
  FOUNDING_MEMBER_LIMIT,
  FOUNDING_MIN_BUZZES,
  SQUAD_RECRUITER_MIN_INVITES,
  getAvatarFrameDef,
  getUnlockedAvatarFrameIds,
  type AvatarFrameDef,
  type AvatarFrameId,
  type AvatarFrameUnlockStats,
} from "@/lib/avatar-frames";

export interface AvatarFramePickerProps {
  avatarUrl: string | null | undefined;
  displayName: string;
  equippedFrame: AvatarFrameId;
  unlockStats: AvatarFrameUnlockStats;
  onSelectFrame: (frameId: AvatarFrameId) => void;
  embedded?: boolean;
}

/**
 * Collapsible Animated Profile Frame Selector (or directly open when `embedded` inside the Profile Studio modal).
 * Highlights Collector Limited & Exclusive frames (Founding 100, Throne Sovereign, Squad Recruiter)
 * at the top with live progress indicators, followed by progressive community frames.
 */
export function AvatarFramePicker({
  avatarUrl,
  displayName,
  equippedFrame,
  unlockStats,
  onSelectFrame,
  embedded = false,
}: AvatarFramePickerProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const [expanded, setExpanded] = useState(embedded);

  const unlockedSet = useMemo(
    () => getUnlockedAvatarFrameIds(unlockStats),
    [unlockStats],
  );
  const activeDef = getAvatarFrameDef(equippedFrame);

  const collectorFrames = useMemo(
    () =>
      AVATAR_FRAMES.filter(
        (f) =>
          f.id === "founding-100" ||
          f.id === "throne-sovereign" ||
          f.id === "squad-recruiter",
      ),
    [],
  );
  const standardFrames = useMemo(
    () =>
      AVATAR_FRAMES.filter(
        (f) =>
          f.id !== "founding-100" &&
          f.id !== "throne-sovereign" &&
          f.id !== "squad-recruiter",
      ),
    [],
  );

  const getCollectorProgressText = (frame: AvatarFrameDef): string => {
    if (frame.id === "founding-100") {
      const seat = unlockStats.foundingSeatNumber;
      const buzzes = Math.min(unlockStats.totalSupports, FOUNDING_MIN_BUZZES);
      if (seat && seat <= FOUNDING_MEMBER_LIMIT) {
        return isTh
          ? `ที่นั่ง #${seat}/${FOUNDING_MEMBER_LIMIT} · ช่วยแล้ว ${buzzes}/${FOUNDING_MIN_BUZZES} คลิป`
          : `Seat #${seat}/${FOUNDING_MEMBER_LIMIT} · ${buzzes}/${FOUNDING_MIN_BUZZES} Buzzes`;
      }
      return isTh ? "ปิดรับครบ 100 ที่นั่งแล้ว" : "All 100 seats claimed";
    }
    if (frame.id === "throne-sovereign") {
      return unlockStats.isThroneSovereign
        ? isTh
          ? "คุณถือสิทธิ์แชมป์อยู่ในสัปดาห์นี้"
          : "Active champion this week"
        : isTh
          ? "ต้องครองมหาลัย #1 หรือ Top 3 ลีค"
          : "Requires #1 Campus or Top 3 Ace";
    }
    if (frame.id === "squad-recruiter") {
      const count = unlockStats.verifiedRecruitCount ?? 0;
      return isTh
        ? `ชวนเพื่อนเข้าจริง ${count}/${SQUAD_RECRUITER_MIN_INVITES} คน`
        : `${count}/${SQUAD_RECRUITER_MIN_INVITES} verified invites`;
    }
    return isTh ? frame.unlockTh : frame.unlockEn;
  };

  const isOpen = embedded || expanded;

  return (
    <section
      aria-label={isTh ? "กรอบโปรไฟล์เคลื่อนไหว" : "Animated Profile Frames"}
      className={embedded ? "" : "rounded-2xl border border-[#E2E8F0] bg-white"}
    >
      {/* Compact 1-Row Collapsible Trigger (hidden in embedded modal mode) */}
      {!embedded ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex min-h-[64px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1A73E8]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar
              src={avatarUrl}
              name={displayName}
              size="md"
              frame={equippedFrame}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="thai-safe inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                  <Sparkles
                    className="h-4 w-4 text-[#64748B] stroke-[1.75]"
                    aria-hidden="true"
                  />
                  <span>
                    {isTh ? "กรอบโปรไฟล์เคลื่อนไหว" : "Avatar Frames"}
                  </span>
                </span>
                <span className="tabular-nums rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                  {unlockedSet.size}/{AVATAR_FRAMES.length}
                </span>
                {unlockStats.foundingSeatNumber ? (
                  <span className="tabular-nums rounded-full bg-[#0F172A] px-2 py-0.5 text-[10px] font-bold text-[#FDE68A]">
                    Founding #{unlockStats.foundingSeatNumber}
                  </span>
                ) : null}
              </div>
              <p className="thai-safe truncate text-xs text-[#64748B]">
                {isTh
                  ? `กำลังใส่: ${activeDef.nameTh} · แตะเพื่อเปลี่ยนกรอบ`
                  : `Equipped: ${activeDef.nameEn} · Tap to customize`}
              </p>
            </div>
          </div>

          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B]">
            {expanded ? (
              <ChevronUp className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
            )}
          </span>
        </button>
      ) : null}

      {/* Expandable Collector + Standard Frame Showcase */}
      {isOpen ? (
        <div
          className={`flex flex-col gap-5 ${
            embedded ? "pt-1" : "border-t border-[#F1F5F9] p-5"
          }`}
        >
          <p className="thai-safe text-xs text-[#64748B]">
            {isTh
              ? "กรอบที่เลือกจะแสดงรอบรูปโปรไฟล์ของคุณทุกจุด ทั้งหน้าฟีด คอมเมนต์ บัลลังก์อันดับ และหน้าทำเนียบ (ซิงก์ทุกเครื่อง)"
              : "Your equipped frame appears across feed cards, comments, podiums, and the cohort directory (synced across all devices)."}
          </p>

          {/* Collector Limited & Exclusive Tier */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="thai-safe inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Crown
                  className="h-3.5 w-3.5 text-[#D97706] stroke-[2]"
                  aria-hidden="true"
                />
                <span>
                  {isTh
                    ? "กรอบ Limited & Exclusive ประจำรุ่น"
                    : "Collector Limited & Exclusive Frames"}
                </span>
              </span>
              <span className="thai-safe text-[11px] text-[#64748B]">
                {isTh ? "แรร์เฉพาะผู้พิชิตเงื่อนไข" : "Rare collector editions"}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {collectorFrames.map((frame) => {
                const isUnlocked = unlockedSet.has(frame.id);
                const isEquipped = equippedFrame === frame.id;
                const badgeLabel =
                  frame.tier === "limited"
                    ? "LIMITED 100"
                    : frame.tier === "exclusive"
                      ? isTh
                        ? "แชมป์สัปดาห์"
                        : "CHAMPION"
                      : isTh
                        ? "ชวนเพื่อนจริง"
                        : "RECRUITER";
                const badgeTone =
                  frame.tier === "limited"
                    ? "bg-[#0F172A] text-[#FDE68A]"
                    : frame.tier === "exclusive"
                      ? "bg-[#FEF7E0] text-[#9A4A00] ring-1 ring-[#FBBC04]/60"
                      : "bg-[#E8F0FE] text-[#174EA6]";

                return (
                  <button
                    key={frame.id}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => {
                      if (isUnlocked) onSelectFrame(frame.id);
                    }}
                    className={`taste-btn flex flex-col items-center gap-2.5 rounded-2xl border p-4 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                      isEquipped
                        ? "cursor-pointer border-[#1A73E8] bg-[#F0F7FF] ring-1 ring-[#1A73E8]/30"
                        : isUnlocked
                          ? "cursor-pointer border-[#CBD5E1] bg-white hover:border-[#0F172A]"
                          : "cursor-not-allowed border-[#E2E8F0] bg-[#F8FAFC] opacity-75"
                    }`}
                  >
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wide ${badgeTone}`}
                    >
                      {badgeLabel}
                    </span>

                    <div className="relative flex items-center justify-center py-1">
                      <UserAvatar
                        src={avatarUrl}
                        name={displayName}
                        size="lg"
                        frame={frame.id}
                        seatNumber={unlockStats.foundingSeatNumber}
                      />
                      {!isUnlocked ? (
                        <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#475569] text-white ring-2 ring-white">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                        </span>
                      ) : isEquipped ? (
                        <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#1A73E8] text-white ring-2 ring-white">
                          <Check
                            className="h-3 w-3 stroke-[2.5]"
                            aria-hidden="true"
                          />
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="thai-safe text-xs font-bold text-[#0F172A]">
                        {isTh ? frame.nameTh : frame.nameEn}
                      </span>
                      <span className="thai-safe text-[11px] font-medium text-[#475569]">
                        {getCollectorProgressText(frame)}
                      </span>
                      <span className="thai-safe text-[10px] leading-snug text-[#64748B]">
                        {isEquipped
                          ? isTh
                            ? "กำลังสวมใส่"
                            : "Equipped"
                          : isUnlocked
                            ? isTh
                              ? "ปลดล็อกแล้ว · แตะเพื่อใส่"
                              : "Unlocked · Tap to equip"
                            : isTh
                              ? frame.unlockTh
                              : frame.unlockEn}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Standard Progressive Frames */}
          <div className="flex flex-col gap-2.5">
            <span className="thai-safe inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
              <Users className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh ? "กรอบสะสมจากภารกิจ" : "Milestone Frames"}
              </span>
            </span>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {standardFrames.map((frame) => {
                const isUnlocked = unlockedSet.has(frame.id);
                const isEquipped = equippedFrame === frame.id;

                return (
                  <button
                    key={frame.id}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => {
                      if (isUnlocked) onSelectFrame(frame.id);
                    }}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                      isEquipped
                        ? "cursor-pointer border-[#1A73E8] bg-[#F0F7FF]"
                        : isUnlocked
                          ? "cursor-pointer border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                          : "cursor-not-allowed border-[#E2E8F0] bg-[#F8FAFC] opacity-65"
                    }`}
                  >
                    <div className="relative flex items-center justify-center py-1">
                      <UserAvatar
                        src={avatarUrl}
                        name={displayName}
                        size="md"
                        frame={frame.id}
                      />
                      {!isUnlocked ? (
                        <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#475569] text-white ring-2 ring-white">
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                        </span>
                      ) : isEquipped ? (
                        <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#1A73E8] text-white ring-2 ring-white">
                          <Check
                            className="h-2.5 w-2.5 stroke-[2.5]"
                            aria-hidden="true"
                          />
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-0.5">
                      <span className="thai-safe text-xs font-semibold text-[#0F172A]">
                        {isTh ? frame.nameTh : frame.nameEn}
                      </span>
                      <span className="thai-safe text-[10px] leading-snug text-[#64748B]">
                        {isEquipped
                          ? isTh
                            ? "กำลังสวมใส่"
                            : "Equipped"
                          : isUnlocked
                            ? isTh
                              ? "แตะเพื่อใส่"
                              : "Tap to equip"
                            : isTh
                              ? frame.unlockTh
                              : frame.unlockEn}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
