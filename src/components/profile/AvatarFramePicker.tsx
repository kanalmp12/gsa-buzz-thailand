"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Lock, Sparkles } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { UserAvatar } from "@/components/shared/UserAvatar";
import {
  AVATAR_FRAMES,
  getAvatarFrameDef,
  getUnlockedAvatarFrameIds,
  type AvatarFrameId,
  type AvatarFrameUnlockStats,
} from "@/lib/avatar-frames";

export interface AvatarFramePickerProps {
  avatarUrl: string | null | undefined;
  displayName: string;
  equippedFrame: AvatarFrameId;
  unlockStats: AvatarFrameUnlockStats;
  onSelectFrame: (frameId: AvatarFrameId) => void;
}

/**
 * Collapsible Animated Profile Frame Selector (collapsed by default for quiet chrome).
 * Displays 10 progressive frames unlocked through sharing, streaks, referrals & Buzz milestones.
 */
export function AvatarFramePicker({
  avatarUrl,
  displayName,
  equippedFrame,
  unlockStats,
  onSelectFrame,
}: AvatarFramePickerProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const [expanded, setExpanded] = useState(false);

  const unlockedSet = useMemo(
    () => getUnlockedAvatarFrameIds(unlockStats),
    [unlockStats],
  );
  const activeDef = getAvatarFrameDef(equippedFrame);

  return (
    <section
      aria-label={isTh ? "กรอบโปรไฟล์เคลื่อนไหว" : "Animated Profile Frames"}
      className="rounded-2xl border border-[#E2E8F0] bg-white"
    >
      {/* Compact 1-Row Collapsible Trigger */}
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
                <Sparkles className="h-4 w-4 text-[#64748B] stroke-[1.75]" aria-hidden="true" />
                <span>{isTh ? "กรอบโปรไฟล์เคลื่อนไหว" : "Avatar Frames"}</span>
              </span>
              <span className="tabular-nums rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                {unlockedSet.size}/{AVATAR_FRAMES.length}
              </span>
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

      {/* Expandable 10-Frame Grid */}
      {expanded ? (
        <div className="flex flex-col gap-4 border-t border-[#F1F5F9] p-5">
          <p className="thai-safe text-xs text-[#64748B]">
            {isTh
              ? "กรอบที่เลือกจะแสดงรอบรูปโปรไฟล์ของคุณทุกจุด ทั้งหน้าฟีด คอมเมนต์ ตารางอันดับ และหน้า Portfolio"
              : "Your equipped frame appears across feed cards, comments, leaderboards and your public portfolio."}
          </p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {AVATAR_FRAMES.map((frame) => {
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
                        <Check className="h-2.5 w-2.5 stroke-[2.5]" aria-hidden="true" />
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
      ) : null}
    </section>
  );
}
