"use client";

import { useMemo } from "react";
import { Check, Lock, Sparkles } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { UserAvatar } from "@/components/shared/UserAvatar";
import {
  AVATAR_FRAMES,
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

export function AvatarFramePicker({
  avatarUrl,
  displayName,
  equippedFrame,
  unlockStats,
  onSelectFrame,
}: AvatarFramePickerProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";

  const unlockedSet = useMemo(
    () => getUnlockedAvatarFrameIds(unlockStats),
    [unlockStats],
  );

  return (
    <section
      aria-label={isTh ? "กรอบโปรไฟล์เคลื่อนไหว" : "Animated Profile Frames"}
      className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="thai-safe inline-flex items-center gap-2 text-base font-semibold text-[#0F172A]">
            <Sparkles className="h-4 w-4 text-[#B45309] stroke-[2]" aria-hidden="true" />
            <span>
              {isTh ? "กรอบโปรไฟล์เคลื่อนไหว" : "Animated Avatar Frames"}
            </span>
          </h2>
          <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
            {isTh
              ? "ปลดล็อกจากการแชร์สตอรี่ ชวนเพื่อน และความสำเร็จ กรอบจะแสดงบนคอมเมนต์ ฟีด และตารางอันดับ"
              : "Unlock by sharing Stories, inviting friends & achievements. Visible on comments, feed & leaderboards."}
          </p>
        </div>
        <span className="tabular-nums rounded-full bg-[#FEF7E0] px-3 py-1 text-xs font-semibold text-[#9A4A00]">
          {unlockedSet.size}/{AVATAR_FRAMES.length} {isTh ? "ปลดล็อกแล้ว" : "unlocked"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
              className={`group flex flex-col items-center gap-2.5 rounded-2xl border p-3.5 text-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                isEquipped
                  ? "cursor-pointer border-[#1A73E8] bg-[#F0F7FF] ring-1 ring-[#1A73E8]/30"
                  : isUnlocked
                    ? "cursor-pointer border-[#E2E8F0] bg-[#FAFBFC] hover:border-[#CBD5E1] hover:bg-white"
                    : "cursor-not-allowed border-[#E2E8F0] bg-[#F8FAFC] opacity-70"
              }`}
            >
              <div className="relative flex items-center justify-center py-1">
                <UserAvatar
                  src={avatarUrl}
                  name={displayName}
                  size="lg"
                  frame={frame.id}
                />
                {!isUnlocked ? (
                  <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#0F172A] text-white ring-2 ring-white">
                    <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                  </span>
                ) : isEquipped ? (
                  <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#1A73E8] text-white ring-2 ring-white">
                    <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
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
                      ? "กำลังสวมใส่อยู่"
                      : "Equipped"
                    : isUnlocked
                      ? isTh
                        ? "แตะเพื่อสวมใส่"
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
    </section>
  );
}
