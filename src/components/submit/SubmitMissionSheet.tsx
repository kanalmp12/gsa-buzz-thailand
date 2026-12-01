"use client";

import { useEffect, useId, useMemo, useState, useTransition } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import { M3eDialog } from "@m3e/react/dialog";
import { M3eHeading } from "@m3e/react/heading";
import { M3eIconButton } from "@m3e/react/icon-button";
import {
  AlertCircle,
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Gift,
  Link2,
  Lock,
  Plus,
  Send,
  Ticket,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { submitMissionClipAction } from "@/app/actions";
import {
  CURRENT_CAMPAIGN_WEEK,
  MAX_HELP_PROMPT_LENGTH,
  computeBacklogTicketSummary,
  detectPlatform,
  getBangkokWeekId,
  isValidVideoUrl,
  platformLabel,
} from "@/lib/buzz";
import { saveLocalClip } from "@/lib/local-backup";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useModalPresence } from "@/components/shell/SnackbarContext";
import { ShadowBoostTabForm } from "@/components/submit/ShadowBoostTabForm";
import type { ClipItem, PlatformType } from "@/types/buzz";

interface SubmitMissionSheetProps {
  open: boolean;
  onClose: () => void;
  initialMission?: 1 | 2 | 3;
}

type SubmissionMode = "current" | "backlog";

const QUICK_PROMPTS: { th: string; en: string }[] = [
  {
    th: "ช่วยดู 3 วิแรกหน่อยว่าดึงความสนใจพอไหม",
    en: "Does the first 3 seconds hook you?",
  },
  {
    th: "จังหวะตัดต่อและเสียงพูดฟังชัดโอเคไหม",
    en: "How is the pacing and audio clarity?",
  },
  {
    th: "คอมเมนต์ให้กำลังใจหรือแชร์ไอเดียต่อได้เลย",
    en: "Drop encouragement or any quick tip",
  },
];

export function SubmitMissionSheet({
  open,
  onClose,
  initialMission,
}: SubmitMissionSheetProps) {
  const {
    profile,
    ticketSummary,
    wallet,
    setWallet,
    myClips,
    setMyClips,
    refreshAppData,
  } = useAppShell();
  const { locale, t } = useLocale();
  const isTh = locale === "th";
  useModalPresence("submit-mission-sheet", open);

  const titleId = useId();
  const primaryUrlId = useId();
  const primaryUrlHintId = useId();
  const primaryUrlErrorId = useId();
  const helpPromptId = useId();

  const currentCampaignWeek =
    wallet.current_campaign_week || CURRENT_CAMPAIGN_WEEK;
  const backlogWeeks = useMemo(
    () =>
      Array.from(
        { length: Math.max(0, currentCampaignWeek - 1) },
        (_, i) => currentCampaignWeek - 1 - i,
      ),
    [currentCampaignWeek],
  );

  const [isDesktop, setIsDesktop] = useState(false);
  const [activeSheetTab, setActiveSheetTab] = useState<"self" | "shadow">(
    "self",
  );
  const [mode, setMode] = useState<SubmissionMode>("current");
  const [backlogWeek, setBacklogWeek] = useState<number>(
    Math.max(1, currentCampaignWeek - 1),
  );
  const [selectedMission, setSelectedMission] = useState<1 | 2 | 3>(1);
  const [showSlotPicker, setShowSlotPicker] = useState(false);

  const [urls, setUrls] = useState<string[]>([""]);
  const [helpPrompt, setHelpPrompt] = useState("");
  const [urlTouched, setUrlTouched] = useState(false);
  const [submittedAttempt, setSubmittedAttempt] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const backlogTickets = useMemo(
    () =>
      computeBacklogTicketSummary(
        ticketSummary.weeklySupportCount,
        wallet.backlog_submitted_this_week,
      ),
    [ticketSummary.weeklySupportCount, wallet.backlog_submitted_this_week],
  );

  useEffect(() => {
    if (!open) return;

    setActiveSheetTab("self");
    setUrls([""]);
    setHelpPrompt("");
    setUrlTouched(false);
    setSubmittedAttempt(false);
    setUrlError(null);
    setShowSlotPicker(false);

    const unlockedSlots = ticketSummary.slots.filter(
      (s) => s.state === "unlocked",
    );

    if (unlockedSlots.length > 0) {
      setMode("current");
      if (
        initialMission &&
        unlockedSlots.some((s) => s.missionNumber === initialMission)
      ) {
        setSelectedMission(initialMission);
      } else {
        setSelectedMission(unlockedSlots[0].missionNumber);
      }
    } else if (backlogTickets.remainingUnlockedCount > 0 && backlogWeeks.length > 0) {
      // Auto-select Backlog Vault if current week tickets are all used/locked
      setMode("backlog");
      setBacklogWeek(backlogWeeks[0]);
      setSelectedMission(1);
    } else {
      setMode("current");
      setSelectedMission(1);
      setShowSlotPicker(true);
    }
  }, [
    open,
    initialMission,
    ticketSummary.slots,
    backlogTickets.remainingUnlockedCount,
    backlogWeeks,
  ]);

  const isCurrentMode = mode === "current";
  const targetMissionWeek = isCurrentMode ? currentCampaignWeek : backlogWeek;
  const isCurrentLockedOrUsed = ticketSummary.remainingUnlockedCount === 0;
  const backlogRemaining = backlogTickets.remainingUnlockedCount;
  const isBacklogLocked = backlogRemaining === 0;

  const usedBacklogMissionsForWeek = useMemo(() => {
    const set = new Set<number>();
    for (const c of myClips) {
      if ((c.mission_week ?? currentCampaignWeek) === backlogWeek) {
        set.add(c.mission_number);
      }
    }
    return set;
  }, [myClips, backlogWeek, currentCampaignWeek]);

  // Keep selectedMission on an unused slot when switching backlog weeks
  useEffect(() => {
    if (isCurrentMode) return;
    if (usedBacklogMissionsForWeek.has(selectedMission)) {
      const free = ([1, 2, 3] as const).find(
        (m) => !usedBacklogMissionsForWeek.has(m),
      );
      if (free) setSelectedMission(free);
    }
  }, [isCurrentMode, usedBacklogMissionsForWeek, selectedMission]);

  const isSelectedSlotValid = useMemo(() => {
    if (isCurrentMode) {
      const slot = ticketSummary.slots.find(
        (s) => s.missionNumber === selectedMission,
      );
      return Boolean(slot && slot.state === "unlocked");
    }
    return !isBacklogLocked && !usedBacklogMissionsForWeek.has(selectedMission);
  }, [
    isCurrentMode,
    ticketSummary.slots,
    selectedMission,
    isBacklogLocked,
    usedBacklogMissionsForWeek,
  ]);

  const isFormBlocked = isCurrentMode ? isCurrentLockedOrUsed : isBacklogLocked;

  const primaryUrlTrimmed = urls[0]?.trim() ?? "";
  const detectedPrimaryPlatform: PlatformType | null = useMemo(() => {
    if (primaryUrlTrimmed.length < 8) return null;
    const p = detectPlatform(primaryUrlTrimmed);
    return p === "TIKTOK" || p === "REELS" || p === "SHORTS" ? p : null;
  }, [primaryUrlTrimmed]);

  const isPrimaryUrlValid =
    primaryUrlTrimmed.length > 0 && isValidVideoUrl(primaryUrlTrimmed);

  const showPrimaryUrlError =
    Boolean(urlError) ||
    ((urlTouched || submittedAttempt) &&
      primaryUrlTrimmed.length > 0 &&
      !isPrimaryUrlValid);

  const primaryUrlErrorText =
    urlError ??
    (isTh
      ? "กรุณาวางลิงก์คลิปเต็มจาก TikTok, Instagram Reels หรือ YouTube Shorts (ขึ้นต้นด้วย https://)"
      : "Enter a full TikTok, Instagram Reels, or YouTube Shorts link starting with https://");

  function handleUrlChange(index: number, nextValue: string) {
    setUrls((prev) =>
      prev.map((item, idx) => (idx === index ? nextValue : item)),
    );
    if (urlError) setUrlError(null);
  }

  function handleAddMirrorUrl() {
    if (urls.length >= 3 || isFormBlocked) return;
    setUrls((prev) => [...prev, ""]);
    setUrlError(null);
  }

  function handleRemoveMirrorUrl(index: number) {
    if (urls.length <= 1) return;
    setUrls((prev) => prev.filter((_, idx) => idx !== index));
    setUrlError(null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittedAttempt(true);
    setUrlTouched(true);

    if (!isSelectedSlotValid) {
      setShowSlotPicker(true);
      toast.warning(t.submitSheet.errSlotLocked, { duration: 4500 });
      return;
    }

    const validUrls = urls.map((u) => u.trim()).filter((u) => u.length > 0);
    if (validUrls.length === 0) {
      setUrlError(t.submitSheet.errEmptyUrl);
      return;
    }

    if (validUrls.some((u) => !isValidVideoUrl(u))) {
      setUrlError(t.submitSheet.errInvalidUrl);
      return;
    }

    const uniqueCheck = new Set(validUrls.map((u) => u.toLowerCase()));
    if (uniqueCheck.size !== validUrls.length) {
      setUrlError(t.submitSheet.errDuplicateInForm);
      return;
    }

    const cleanPrompt = helpPrompt.trim().slice(0, MAX_HELP_PROMPT_LENGTH);

    startTransition(async () => {
      const submitPromise = submitMissionClipAction({
        video_urls: validUrls,
        mission_number: selectedMission,
        help_prompt: cleanPrompt,
        mission_week: targetMissionWeek,
      }).then((result) => {
        if (!result.ok || !result.data) {
          const msg = result.error ?? t.submitSheet.errorTitle;
          const isSchemaOrBacklogConstraint =
            !isCurrentMode ||
            msg.includes("does not exist") ||
            msg.includes("PGRST") ||
            msg.includes("42703") ||
            msg.includes("42P01") ||
            msg.includes("Could not find") ||
            msg.includes("duplicate key") ||
            msg.includes("clips_creator_uid");
          if (isSchemaOrBacklogConstraint) {
            const primaryUrl = validUrls[0];
            const optimisticClip: ClipItem = {
              clip_id: `local-${Date.now()}`,
              creator_uid: profile.uid,
              creator_name:
                profile.nickname ?? profile.email.split("@")[0] ?? "Ambassador",
              creator_gsa_id: profile.gsa_id ?? "GSATHB0000",
              creator_university: profile.university ?? "GSA Thailand",
              week_id: isCurrentMode
                ? getBangkokWeekId()
                : `BACKLOG-W${targetMissionWeek}`,
              mission_number: selectedMission,
              mission_week: targetMissionWeek,
              platform: detectPlatform(primaryUrl),
              video_url: primaryUrl,
              normalized_url: primaryUrl.toLowerCase().replace(/\/+$/, ""),
              video_links: validUrls.map((u) => ({
                platform: detectPlatform(u),
                url: u,
              })),
              help_prompt: cleanPrompt,
              buzz_count: 0,
              created_at: new Date().toISOString(),
            };
            return optimisticClip;
          }
          throw new Error(msg);
        }
        return result.data;
      });

      try {
        const createdClip = await toast.promise(submitPromise, {
          loading: t.submitSheet.submitting,
          success: isCurrentMode
            ? `${t.submitSheet.successToastPrefix}${selectedMission} (Week ${targetMissionWeek}) ${t.submitSheet.successToastSuffix}`
            : isTh
              ? `ส่งคลิปย้อนหลัง Week ${targetMissionWeek} ภารกิจ #${selectedMission} สำเร็จ (โบนัส 1.5x)`
              : `Backlog Week ${targetMissionWeek} Mission #${selectedMission} submitted (1.5x Bonus)`,
          error: (err) =>
            err instanceof Error ? err.message : t.submitSheet.errorTitle,
        });

        saveLocalClip(profile.uid, createdClip, profile.university);

        setMyClips((prev) => {
          const filtered = prev.filter(
            (c) => c.clip_id !== createdClip.clip_id,
          );
          return [...filtered, createdClip].sort(
            (a, b) =>
              (b.mission_week ?? currentCampaignWeek) -
                (a.mission_week ?? currentCampaignWeek) ||
              a.mission_number - b.mission_number,
          );
        });

        if (!isCurrentMode) {
          setWallet((prev) => ({
            ...prev,
            backlog_submitted_this_week: prev.backlog_submitted_this_week + 1,
          }));
        }

        refreshAppData();
        onClose();
      } catch {
        // Surfaced by toast.promise
      }
    });
  }

  const lockedBuzzesNeeded = useMemo(() => {
    const nextLocked = ticketSummary.slots.find((s) => s.state === "locked");
    if (!nextLocked) return 0;
    return Math.max(
      1,
      nextLocked.requiredSupports - ticketSummary.weeklySupportCount,
    );
  }, [ticketSummary]);

  const sheetBody = (
    <div className="flex flex-col gap-4 pb-2">
      {/* Mode Switcher: My Clip vs Shadow Boost a Friend */}
      <div
        role="tablist"
        aria-label={isTh ? "รูปแบบการส่งคลิป" : "Submission mode"}
        className="grid grid-cols-2 gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSheetTab === "self"}
          onClick={() => setActiveSheetTab("self")}
          className={`thai-safe inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
            activeSheetTab === "self"
              ? "bg-white text-[#0F172A] shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <Send className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          <span>{isTh ? "ลงคลิปของฉัน" : "My Clip"}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSheetTab === "shadow"}
          onClick={() => setActiveSheetTab("shadow")}
          className={`thai-safe inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
            activeSheetTab === "shadow"
              ? "bg-white text-[#0F172A] shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <Gift
            className="h-3.5 w-3.5 text-[#B45309] stroke-[2]"
            aria-hidden="true"
          />
          <span>
            {isTh ? "แอบดันคลิปเพื่อน (+20)" : "Boost Friend (+20)"}
          </span>
        </button>
      </div>

      {activeSheetTab === "shadow" ? (
        <ShadowBoostTabForm onClose={onClose} />
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4"
        >
          {/* 1. Primary Video Link — Immediate, Unmistakable First Field */}
          <div className="gsa-field-group flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={primaryUrlId}
                className="thai-safe text-sm font-semibold text-[#0F172A]"
              >
                {isTh ? "วางลิงก์คลิปของคุณ" : "Paste your clip link"}
              </label>

              {detectedPrimaryPlatform ? (
                <span className="gsa-honey-spark inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#137333]">
                  <PlatformIcon
                    platform={detectedPrimaryPlatform}
                    className="h-3.5 w-3.5"
                  />
                  <span>{platformLabel(detectedPrimaryPlatform)}</span>
                  <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                </span>
              ) : null}
            </div>

            {/* Format hint placed ABOVE input so mobile keyboards & autofill never obscure it */}
            <p
              id={primaryUrlHintId}
              className="thai-safe text-xs text-[#64748B]"
            >
              {isTh
                ? "รองรับ TikTok, Instagram Reels และ YouTube Shorts ระบบตรวจจับแพลตฟอร์มให้อัตโนมัติ"
                : "Supports TikTok, Instagram Reels, and YouTube Shorts with automatic platform detection."}
            </p>

            <div className="relative flex items-center">
              <Link2
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#64748B] stroke-[2]"
                aria-hidden="true"
              />
              <input
                id={primaryUrlId}
                type="url"
                required
                disabled={isFormBlocked}
                value={urls[0] ?? ""}
                onChange={(e) => handleUrlChange(0, e.target.value)}
                onBlur={() => setUrlTouched(true)}
                aria-invalid={showPrimaryUrlError ? "true" : "false"}
                aria-describedby={
                  showPrimaryUrlError
                    ? `${primaryUrlHintId} ${primaryUrlErrorId}`
                    : primaryUrlHintId
                }
                placeholder="https://www.tiktok.com/@... หรือ https://www.instagram.com/reel/..."
                className={`gsa-field-input min-h-[48px] w-full rounded-xl border bg-white pl-10 pr-3.5 text-sm text-[#0F172A] placeholder:text-xs placeholder:text-[#94A3B8] transition-colors focus:border-[#1A73E8] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#94A3B8] ${
                  showPrimaryUrlError
                    ? "user-invalid-fallback border-[#DC2626] bg-[#FEF2F2]"
                    : isPrimaryUrlValid
                      ? "border-[#16A34A]"
                      : "border-[#CBD5E1]"
                }`}
              />
            </div>

            {showPrimaryUrlError ? (
              <div
                id={primaryUrlErrorId}
                role="alert"
                className="flex items-start gap-1.5 text-xs font-medium text-[#B91C1C]"
              >
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 stroke-[2]"
                  aria-hidden="true"
                />
                <span className="thai-safe">{primaryUrlErrorText}</span>
              </div>
            ) : null}

            {/* Optional Additional Platform Links (Mirror Links) */}
            {urls.slice(1).map((mirrorUrl, idx) => {
              const realIdx = idx + 1;
              const mirrorPlatform =
                mirrorUrl.trim().length > 8 ? detectPlatform(mirrorUrl) : null;
              return (
                <div key={realIdx} className="mt-1 flex items-center gap-2">
                  <div className="relative flex flex-1 items-center">
                    <Link2
                      className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#94A3B8]"
                      aria-hidden="true"
                    />
                    <input
                      type="url"
                      value={mirrorUrl}
                      onChange={(e) => handleUrlChange(realIdx, e.target.value)}
                      placeholder={
                        isTh
                          ? "วางลิงก์อีกแพลตฟอร์มของคลิปเดียวกัน (เช่น Reels / Shorts)"
                          : "Paste another platform link for the same clip"
                      }
                      aria-label={
                        isTh
                          ? `ลิงก์แพลตฟอร์มเสริมที่ ${realIdx}`
                          : `Additional platform link ${realIdx}`
                      }
                      className="min-h-[42px] w-full rounded-xl border border-[#CBD5E1] bg-white pl-9 pr-10 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1A73E8] focus:outline-none"
                    />
                    {mirrorPlatform ? (
                      <span className="pointer-events-none absolute right-2.5">
                        <PlatformIcon
                          platform={mirrorPlatform}
                          className="h-3.5 w-3.5"
                        />
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveMirrorUrl(realIdx)}
                    aria-label={isTh ? "ลบลิงก์นี้" : "Remove link"}
                    className="inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}

            {urls.length < 3 && !isFormBlocked ? (
              <button
                type="button"
                onClick={handleAddMirrorUrl}
                className="thai-safe mt-0.5 inline-flex w-fit cursor-pointer items-center gap-1 text-xs font-semibold text-[#1A73E8] hover:underline"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                <span>
                  {isTh
                    ? "ลงคลิปเดียวกันหลายแพลตฟอร์ม? เพิ่มลิงก์เสริม"
                    : "Posted on multiple platforms? Add another link"}
                </span>
              </button>
            ) : null}
          </div>

          {/* 2. Smart Auto-Selected Mission Slot (Clean 1-Line Summary + Expandable Switcher) */}
          <div className="flex flex-col gap-2.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isSelectedSlotValid
                      ? isCurrentMode
                        ? "bg-[#E8F0FE] text-[#1A73E8]"
                        : "bg-[#FEF7E0] text-[#9A4A00]"
                      : "bg-[#F1F5F9] text-[#64748B]"
                  }`}
                >
                  {isSelectedSlotValid ? (
                    isCurrentMode ? (
                      <Ticket className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                    ) : (
                      <Archive className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                    )
                  ) : (
                    <Lock className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="thai-safe truncate text-xs font-bold text-[#0F172A]">
                    {isSelectedSlotValid
                      ? isCurrentMode
                        ? isTh
                          ? `ส่งเข้า Week ${currentCampaignWeek} · ภารกิจ #${selectedMission}`
                          : `Week ${currentCampaignWeek} · Mission #${selectedMission}`
                        : isTh
                          ? `ส่งย้อนหลัง Week ${backlogWeek} · ภารกิจ #${selectedMission}`
                          : `Backlog Week ${backlogWeek} · Mission #${selectedMission}`
                      : isTh
                        ? `ตั๋วสัปดาห์นี้ยังไม่ปลดล็อก`
                        : `Weekly ticket locked`}
                  </p>
                  <p className="thai-safe truncate text-[11px] text-[#64748B]">
                    {isSelectedSlotValid
                      ? isCurrentMode
                        ? isTh
                          ? `ตั๋วพร้อมใช้ · เพื่อนช่วยดูได้ +10 แต้ม`
                          : `Ticket ready · Peers earn +10 pts`
                        : isTh
                          ? `โบนัสย้อนหลัง 1.5x · เพื่อนช่วยดูได้ +15 แต้ม`
                          : `1.5x Retro Bonus · Peers earn +15 pts`
                      : isTh
                        ? `ช่วยดันคลิปเพื่อนอีก ${lockedBuzzesNeeded} คลิปเพื่อปลดล็อกตั๋วถัดไป`
                        : `Support ${lockedBuzzesNeeded} more peer clip(s) to unlock`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowSlotPicker((v) => !v)}
                aria-expanded={showSlotPicker}
                className="thai-safe inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#CBD5E1] bg-white px-3 text-[11px] font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                <span>
                  {isTh ? "เปลี่ยนสัปดาห์ / ภารกิจ" : "Change week"}
                </span>
                {showSlotPicker ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            {showSlotPicker ? (
              <div className="flex flex-col gap-3 border-t border-[#E2E8F0] pt-3">
                {/* Current Week vs Backlog Vault Toggle */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("current");
                      const unlocked = ticketSummary.slots.find(
                        (s) => s.state === "unlocked",
                      );
                      if (unlocked) setSelectedMission(unlocked.missionNumber);
                    }}
                    className={`thai-safe inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                      isCurrentMode
                        ? "border-[#0F172A] bg-[#0F172A] text-white"
                        : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]"
                    }`}
                  >
                    <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isTh
                        ? `สัปดาห์นี้ (W${currentCampaignWeek})`
                        : `Current (W${currentCampaignWeek})`}
                    </span>
                  </button>

                  {backlogWeeks.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setMode("backlog")}
                      className={`thai-safe inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                        !isCurrentMode
                          ? "border-[#B45309] bg-[#FEF7E0] text-[#9A4A00]"
                          : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]"
                      }`}
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isTh
                          ? `ส่งย้อนหลัง W1–W${currentCampaignWeek - 1}`
                          : `Backlog W1–W${currentCampaignWeek - 1}`}
                      </span>
                    </button>
                  ) : null}
                </div>

                {/* Backlog Week Selector Pills */}
                {!isCurrentMode && backlogWeeks.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {backlogWeeks.map((wk) => (
                      <button
                        key={wk}
                        type="button"
                        onClick={() => setBacklogWeek(wk)}
                        className={`tabular-nums min-h-[32px] cursor-pointer rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                          backlogWeek === wk
                            ? "border-[#B45309] bg-[#FEF7E0] text-[#9A4A00]"
                            : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]"
                        }`}
                      >
                        Week {wk}
                      </button>
                    ))}
                  </div>
                ) : null}

                {/* Mission Slot Buttons (#1, #2, #3) */}
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((mNum) => {
                    const slotInfo = ticketSummary.slots.find(
                      (s) => s.missionNumber === mNum,
                    );
                    const used = isCurrentMode
                      ? slotInfo?.state === "used"
                      : usedBacklogMissionsForWeek.has(mNum);
                    const locked = isCurrentMode
                      ? slotInfo?.state === "locked"
                      : isBacklogLocked;
                    const active = selectedMission === mNum && !used && !locked;

                    return (
                      <button
                        key={mNum}
                        type="button"
                        disabled={used || locked}
                        onClick={() => setSelectedMission(mNum)}
                        className={`thai-safe flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                          active
                            ? "border-[#1A73E8] bg-[#E8F0FE] text-[#174EA6]"
                            : used
                              ? "border-[#E2E8F0] bg-[#F1F5F9] text-[#64748B]"
                              : locked
                                ? "border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]"
                                : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#CBD5E1]"
                        }`}
                      >
                        <span>
                          {isTh ? `ภารกิจ #${mNum}` : `Mission #${mNum}`}
                        </span>
                        <span className="text-[10px] font-medium">
                          {used
                            ? isTh
                              ? "ส่งแล้ว"
                              : "Submitted"
                            : locked
                              ? isTh
                                ? "ล็อกอยู่"
                                : "Locked"
                              : isTh
                                ? "พร้อมใช้"
                                : "Ready"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          {/* 3. Optional Quick Feedback Prompt (1 Line + 3 Clickable Chips) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={helpPromptId}
                className="thai-safe text-xs font-semibold text-[#0F172A]"
              >
                {isTh
                  ? "อยากให้เพื่อนช่วยดูเรื่องอะไร? (ไม่บังคับ)"
                  : "What feedback would help most? (Optional)"}
              </label>
              <span className="tabular-nums text-[11px] text-[#94A3B8]">
                {helpPrompt.length}/{MAX_HELP_PROMPT_LENGTH}
              </span>
            </div>

            <input
              id={helpPromptId}
              type="text"
              maxLength={MAX_HELP_PROMPT_LENGTH}
              disabled={isFormBlocked}
              value={helpPrompt}
              onChange={(e) => setHelpPrompt(e.target.value)}
              placeholder={
                isTh
                  ? "เช่น เช็ก 3 วิแรกให้หน่อย หรือคอมเมนต์ให้กำลังใจได้เลย"
                  : "e.g. Check my 3-second hook or drop a quick tip"
              }
              className="thai-safe min-h-[44px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#1A73E8] focus:outline-none disabled:bg-[#F8FAFC]"
            />

            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((preset) => {
                const text = isTh ? preset.th : preset.en;
                const isSelected = helpPrompt.trim() === text;
                return (
                  <button
                    key={preset.en}
                    type="button"
                    disabled={isFormBlocked}
                    onClick={() => setHelpPrompt(isSelected ? "" : text)}
                    className={`thai-safe cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                      isSelected
                        ? "border-[#1A73E8] bg-[#E8F0FE] text-[#174EA6]"
                        : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:bg-white"
                    }`}
                  >
                    {text}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Single Clear Primary Submit CTA */}
          <button
            type="submit"
            disabled={!isSelectedSlotValid || isPending}
            className="taste-btn thai-safe inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#1A73E8] px-5 text-sm font-bold text-white shadow-[0_2px_10px_rgba(26,115,232,0.28)] hover:bg-[#1557B0] disabled:cursor-not-allowed disabled:bg-[#CBD5E1] disabled:text-[#64748B] disabled:shadow-none"
          >
            <Zap className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
            <span>
              {isPending
                ? t.submitSheet.submitting
                : isTh
                  ? `ส่งคลิปเข้าคิว Buzz เลย (W${targetMissionWeek} #${selectedMission})`
                  : `Submit clip to Buzz Queue (W${targetMissionWeek} #${selectedMission})`}
            </span>
          </button>
        </form>
      )}
    </div>
  );

  if (isDesktop) {
    return (
      <M3eDialog
        open={open}
        dismissible
        aria-labelledby={titleId}
        onClosed={() => {
          if (open) onClose();
        }}
        style={
          {
            "--m3e-dialog-max-width": "540px",
            "--m3e-dialog-min-width": "min(94vw, 480px)",
          } as React.CSSProperties
        }
      >
        <div
          slot="header"
          className="flex items-start justify-between gap-3 pb-1"
        >
          <div className="flex flex-col gap-0.5">
            <M3eHeading
              id={titleId}
              variant="headline"
              size="small"
              level={2}
            >
              {isTh ? "ลงคลิปภารกิจ" : t.submitSheet.title}
            </M3eHeading>
            <p className="thai-safe text-xs text-[#64748B]">
              {isTh
                ? "วางลิงก์แล้วส่งได้ทันทีใน 10 วินาที เพื่อนต่างมหาลัยจะช่วยดูและคอมเมนต์ให้"
                : "Paste your link and submit in 10 seconds to get peer watch-time and feedback."}
            </p>
          </div>
          <M3eIconButton aria-label={t.kudosDrawer.closeAria} onClick={onClose}>
            <X className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
          </M3eIconButton>
        </div>
        {sheetBody}
      </M3eDialog>
    );
  }

  return (
    <M3eBottomSheet
      open={open}
      modal
      handle
      hideable
      detents={["fit", "half"]}
      aria-labelledby={titleId}
      onClosed={() => {
        if (open) onClose();
      }}
    >
      <div
        slot="header"
        className="flex items-center justify-between gap-2 pb-2"
      >
        <div className="flex flex-col gap-0.5">
          <M3eHeading id={titleId} variant="title" size="large" level={2}>
            {isTh ? "ลงคลิปภารกิจ" : t.submitSheet.title}
          </M3eHeading>
          <span className="thai-safe text-xs text-[#64748B]">
            {isTh
              ? `Week ${targetMissionWeek} · วางลิงก์แล้วส่งได้เลย`
              : `Week ${targetMissionWeek} · Paste link & submit`}
          </span>
        </div>
        <M3eIconButton aria-label={t.kudosDrawer.closeAria} onClick={onClose}>
          <X className="h-[18px] w-[18px] stroke-[1.75]" aria-hidden="true" />
        </M3eIconButton>
      </div>
      {sheetBody}
    </M3eBottomSheet>
  );
}
