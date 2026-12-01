"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  Lock,
  Pin,
  Sparkles,
  X,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { FrameFlairBadge, UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  evaluateUserAchievements,
  getRarityBadgeStyle,
  type EvaluatedAchievement,
} from "@/lib/achievements";
import type { AvatarFrameUnlockStats } from "@/lib/avatar-frames";
import { readLocalBackup } from "@/lib/local-backup";
import { AvatarFramePicker } from "./AvatarFramePicker";
import {
  AchievementMedalCrest,
  AchievementShowcasePill,
  getAchievementCardClass,
} from "./AchievementBadgeFrame";

export type CustomizeStudioTab = "frames" | "badges";

export interface ProfileCustomizeModalProps {
  open: boolean;
  initialTab?: CustomizeStudioTab;
  unlockStats: AvatarFrameUnlockStats;
  onClose: () => void;
}

export function ProfileCustomizeModal({
  open,
  initialTab = "frames",
  unlockStats,
  onClose,
}: ProfileCustomizeModalProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    prestige,
    equippedFrame,
    equipFrame,
    pinnedBadgeIds,
    togglePinBadge,
    clearPinnedBadges,
    wallet,
    myClips,
    weeklySupportCount,
    showToast,
  } = useAppShell();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [activeTab, setActiveTab] = useState<CustomizeStudioTab>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  const evaluated = useMemo<EvaluatedAchievement[]>(() => {
    const backup = readLocalBackup(profile.uid);
    return evaluateUserAchievements({
      profile,
      wallet,
      myClips,
      weeklySupportCount,
      feedbackSubmittedCount: backup.feedbackItems.length,
      retroRescuedCount: backup.retroRescuedCount,
      dethronedKingCount: backup.dethronedKingCount,
      referralCount: Math.max(backup.referralCount, prestige.verifiedRecruitCount),
      gachaBadgeIds: backup.gachaUnlockedBadgeIds,
    });
  }, [profile, wallet, myClips, weeklySupportCount, prestige.verifiedRecruitCount]);

  const sortedAchievements = useMemo(() => {
    const rarityRank: Record<string, number> = {
      MYTHIC: 0,
      EPIC: 1,
      RARE: 2,
      COMMON: 3,
    };
    return [...evaluated].sort((a, b) => {
      if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
      const aPinned = pinnedBadgeIds.includes(a.id) ? 0 : 1;
      const bPinned = pinnedBadgeIds.includes(b.id) ? 0 : 1;
      if (aPinned !== bPinned) return aPinned - bPinned;
      const rDiff = (rarityRank[a.rarity] ?? 9) - (rarityRank[b.rarity] ?? 9);
      if (rDiff !== 0) return rDiff;
      return b.progressPct - a.progressPct;
    });
  }, [evaluated, pinnedBadgeIds]);

  const unlockedCount = useMemo(
    () => evaluated.filter((a) => a.unlocked).length,
    [evaluated],
  );

  const previewBadges = useMemo(() => {
    if (pinnedBadgeIds.length === 0) return [];
    const unlockedById = new Map(
      evaluated.filter((a) => a.unlocked).map((a) => [a.id, a]),
    );
    return pinnedBadgeIds
      .map((id) => unlockedById.get(id))
      .filter((x): x is EvaluatedAchievement => Boolean(x))
      .slice(0, 3);
  }, [evaluated, pinnedBadgeIds]);

  const handleTogglePin = (badge: EvaluatedAchievement) => {
    if (!badge.unlocked) return;
    const wasPinned = pinnedBadgeIds.includes(badge.id);
    const next = togglePinBadge(badge.id);
    showToast(
      wasPinned
        ? isTh
          ? `ถอดตรา "${badge.titleTh}" ออกจากหน้าโปรไฟล์แล้ว`
          : `Unpinned "${badge.titleEn}"`
        : isTh
          ? `ติดตรา "${badge.titleTh}" บนโปรไฟล์ & ตารางอันดับแล้ว (${next.length}/3)`
          : `Pinned "${badge.titleEn}" to your profile & leaderboard (${next.length}/3)`,
      "success",
    );
  };

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-label={
        isTh
          ? "ตกแต่งโปรไฟล์ กรอบ และตราความสำเร็จ"
          : "Customize Profile Frame & Achievements"
      }
      className="gsa-dialog fixed inset-0 z-50 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-3xl overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white p-0 shadow-2xl"
    >
      <div className="flex max-h-[90dvh] flex-col">
        {/* Sticky Header + Live Identity Preview */}
        <div className="flex flex-col gap-4 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 pt-5 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="thai-safe text-base font-bold text-[#0F172A] sm:text-lg">
                {isTh ? "ตกแต่งโปรไฟล์ของคุณ" : "Profile Style Studio"}
              </h2>
              <p className="thai-safe text-xs text-[#64748B]">
                {isTh
                  ? "เลือกกรอบโปรไฟล์และติดตราความสำเร็จสูงสุด 3 ชิ้น (หรือปล่อยโล่งตามสไตล์มินิมอลได้) · ซิงก์ทันทีทุกเครื่อง"
                  : "Equip avatar frames & pin up to 3 rare achievements (or leave clean & minimal) · Synced live across all browsers."}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isTh ? "ปิดหน้าต่าง" : "Close"}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <X className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            </button>
          </div>

          {/* Live Preview Banner */}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <div className="py-1 pl-1">
              <UserAvatar
                src={profile.avatar_url}
                name={profile.nickname || profile.email}
                size="xl"
                frame={equippedFrame}
                seatNumber={prestige.foundingSeatNumber}
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="thai-safe text-base font-bold text-[#0F172A]">
                  {profile.nickname || profile.email.split("@")[0]}
                </span>
                <FrameFlairBadge
                  frame={equippedFrame}
                  seatNumber={prestige.foundingSeatNumber}
                  locale={locale}
                />
                {profile.gsa_id ? (
                  <span className="tabular-nums rounded-md bg-[#E8F0FE] px-2 py-0.5 text-[11px] font-semibold text-[#174EA6]">
                    {profile.gsa_id}
                  </span>
                ) : null}
              </div>

              {previewBadges.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {previewBadges.map((b) => (
                    <AchievementShowcasePill
                      key={`preview-${b.id}`}
                      badge={b}
                      locale={locale}
                      size="sm"
                      showRarityDot
                    />
                  ))}
                </div>
              ) : (
                <p className="thai-safe text-xs text-[#64748B]">
                  {isTh
                    ? "โหมดมินิมอล (ไม่ติดตรา) · แตะแท็บตราความสำเร็จหากอยากเลือกติดโชว์"
                    : "Minimal look (no pinned badges) · Switch to Badges tab anytime to pin up to 3."}
                </p>
              )}
            </div>
          </div>

          {/* Segmented Studio Tabs */}
          <div
            role="tablist"
            aria-label={isTh ? "หมวดหมู่การตกแต่ง" : "Customization tabs"}
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "frames"}
              onClick={() => setActiveTab("frames")}
              className={`thai-safe inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors ${
                activeTab === "frames"
                  ? "bg-[#0F172A] text-white"
                  : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              <Sparkles className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              <span>{isTh ? "กรอบโปรไฟล์" : "Avatar Frames"}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "badges"}
              onClick={() => setActiveTab("badges")}
              className={`thai-safe inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-colors ${
                activeTab === "badges"
                  ? "bg-[#0F172A] text-white"
                  : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              <Award className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              <span>
                {isTh
                  ? `ตราความสำเร็จ (${pinnedBadgeIds.length}/3)`
                  : `Showcase Badges (${pinnedBadgeIds.length}/3)`}
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {activeTab === "frames" ? (
            <AvatarFramePicker
              embedded
              avatarUrl={profile.avatar_url}
              displayName={profile.nickname || profile.email}
              equippedFrame={equippedFrame}
              unlockStats={unlockStats}
              onSelectFrame={equipFrame}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="thai-safe text-[#475569]">
                  {isTh
                    ? `ปลดล็อกแล้ว ${unlockedCount}/${evaluated.length} เหรียญ · ปักหมุดได้สูงสุด 3 ชิ้น หรือปล่อยโล่งก็ได้`
                    : `${unlockedCount}/${evaluated.length} unlocked · Pin up to 3 badges or keep it empty.`}
                </p>
                <div className="flex items-center gap-2">
                  {pinnedBadgeIds.length > 0 ? (
                    <button
                      type="button"
                      onClick={clearPinnedBadges}
                      className="thai-safe inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#CBD5E1] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#475569] transition-colors hover:bg-[#FCE8E6] hover:text-[#C5221F]"
                    >
                      <X className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                      <span>{isTh ? "ปล่อยโล่ง (ไม่ติดตรา)" : "Clear All"}</span>
                    </button>
                  ) : null}
                  <span className="tabular-nums rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-bold text-[#174EA6]">
                    {pinnedBadgeIds.length}/3 {isTh ? "ติดโชว์อยู่" : "pinned"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {sortedAchievements.map((item) => {
                  const isPinned = pinnedBadgeIds.includes(item.id);
                  const rarityStyle = getRarityBadgeStyle(item.rarity);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!item.unlocked}
                      onClick={() => handleTogglePin(item)}
                      className={`flex flex-col justify-between gap-3 rounded-2xl p-3.5 text-left transition-all ${getAchievementCardClass(
                        item.rarity,
                        item.unlocked,
                      )} ${
                        item.unlocked
                          ? isPinned
                            ? "cursor-pointer ring-2 ring-[#1A73E8] ring-offset-1"
                            : "cursor-pointer hover:-translate-y-0.5"
                          : "cursor-not-allowed"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <AchievementMedalCrest
                          iconKey={item.iconKey}
                          rarity={item.rarity}
                          unlocked={item.unlocked}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${rarityStyle.bg} ${rarityStyle.text} ${rarityStyle.border}`}
                            >
                              {isTh ? rarityStyle.labelTh : rarityStyle.labelEn}
                            </span>
                            <span className="tabular-nums rounded-md bg-[#E6F4EA] px-1.5 py-0.5 text-[10px] font-bold text-[#137333]">
                              +{item.uniPoints} pts
                            </span>
                            {isPinned ? (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#1A73E8] px-2 py-0.5 text-[10px] font-bold text-white">
                                <Pin className="h-2.5 w-2.5 stroke-[2.2]" aria-hidden="true" />
                                <span>{isTh ? "ติดโชว์" : "Pinned"}</span>
                              </span>
                            ) : item.unlocked ? (
                              <CheckCircle2
                                className="h-3.5 w-3.5 text-[#188038] stroke-[2.2]"
                                aria-hidden="true"
                              />
                            ) : (
                              <Lock
                                className="h-3.5 w-3.5 text-[#94A3B8] stroke-[1.75]"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <p className="thai-safe mt-1 text-sm font-bold text-[#0F172A]">
                            {isTh ? item.titleTh : item.titleEn}
                          </p>
                          <p className="thai-safe mt-0.5 text-[11px] leading-relaxed text-[#475569]">
                            {isTh ? item.descTh : item.descEn}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0]/70 pt-2 text-[11px]">
                        <div className="flex flex-1 items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E2E8F0]">
                            <div
                              className={`h-full rounded-full ${
                                item.unlocked ? "bg-[#34A853]" : "bg-[#1A73E8]"
                              }`}
                              style={{ width: `${item.progressPct}%` }}
                            />
                          </div>
                          <span className="tabular-nums shrink-0 font-semibold text-[#475569]">
                            {item.progress}/{item.target}
                          </span>
                        </div>

                        {item.unlocked ? (
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              isPinned
                                ? "bg-[#1A73E8] text-white"
                                : "bg-[#F1F5F9] text-[#0F172A]"
                            }`}
                          >
                            {isPinned ? (
                              <>
                                <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                                <span>{isTh ? "เลือกแล้ว" : "Pinned"}</span>
                              </>
                            ) : (
                              <>
                                <Pin className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                                <span>{isTh ? "ปักหมุด" : "Pin"}</span>
                              </>
                            )}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
          <span className="thai-safe text-[11px] text-[#64748B]">
            {isTh
              ? "บันทึกอัตโนมัติลงระบบทันที"
              : "Changes save automatically to your account"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="thai-safe inline-flex min-h-[38px] cursor-pointer items-center rounded-full bg-[#0F172A] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B]"
          >
            {isTh ? "เสร็จสิ้น" : "Done"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
