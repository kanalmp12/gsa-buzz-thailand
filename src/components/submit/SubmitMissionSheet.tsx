"use client";

import { useEffect, useId, useMemo, useState, useTransition } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import { M3eDialog } from "@m3e/react/dialog";
import { M3eButton } from "@m3e/react/button";
import { M3eButtonGroup } from "@m3e/react/button-group";
import { M3eHeading } from "@m3e/react/heading";
import { M3eIconButton } from "@m3e/react/icon-button";
import {
  Archive,
  Check,
  Lock,
  MessageSquarePlus,
  Plus,
  Sparkles,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import { submitMissionClipAction } from "@/app/actions";
import {
  CURRENT_CAMPAIGN_WEEK,
  HELP_PROMPT_SUGGESTIONS,
  MAX_HELP_PROMPT_LENGTH,
  detectPlatform,
  isValidVideoUrl,
  platformLabel,
} from "@/lib/buzz";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useModalPresence } from "@/components/shell/SnackbarContext";

interface SubmitMissionSheetProps {
  open: boolean;
  onClose: () => void;
  initialMission?: 1 | 2 | 3;
}

type SubmissionMode = "current" | "backlog";

export function SubmitMissionSheet({
  open,
  onClose,
  initialMission,
}: SubmitMissionSheetProps) {
  const {
    ticketSummary,
    wallet,
    setWallet,
    myClips,
    setMyClips,
    refreshAppData,
  } = useAppShell();
  const { locale, t } = useLocale();
  useModalPresence("submit-mission-sheet", open);

  const titleId = useId();
  const helpPromptId = useId();
  const weekSelectId = useId();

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
  const [mode, setMode] = useState<SubmissionMode>("current");
  const [backlogWeek, setBacklogWeek] = useState<number>(
    Math.max(1, currentCampaignWeek - 1),
  );
  const [urls, setUrls] = useState<string[]>([""]);
  const [helpPrompt, setHelpPrompt] = useState("");
  const [selectedMission, setSelectedMission] = useState<1 | 2 | 3>(1);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return;

    setMode("current");
    setBacklogWeek(Math.max(1, currentCampaignWeek - 1));
    setUrls([""]);
    setHelpPrompt("");
    setUrlError(null);
    setPromptError(null);

    const unlockedSlots = ticketSummary.slots.filter((s) => s.state === "unlocked");
    if (
      initialMission &&
      unlockedSlots.some((s) => s.missionNumber === initialMission)
    ) {
      setSelectedMission(initialMission);
    } else if (unlockedSlots.length > 0) {
      setSelectedMission(unlockedSlots[0].missionNumber);
    } else {
      setSelectedMission(1);
    }
  }, [open, initialMission, ticketSummary.slots, currentCampaignWeek]);

  const isCurrentMode = mode === "current";
  const targetMissionWeek = isCurrentMode ? currentCampaignWeek : backlogWeek;

  // Current week quota state
  const isCurrentLockedOrUsed = ticketSummary.remainingUnlockedCount === 0;

  // Backlog Vault quota state (unlocked after >= 1 weekly support, max 3/week)
  const backlogRemaining = Math.max(
    0,
    wallet.backlog_limit - wallet.backlog_submitted_this_week,
  );
  const isBacklogLocked = !wallet.backlog_unlocked || backlogRemaining === 0;

  const isFormBlocked = isCurrentMode ? isCurrentLockedOrUsed : isBacklogLocked;
  const canSubmit = !isFormBlocked && !isPending;
  const promptSuggestions = HELP_PROMPT_SUGGESTIONS[locale];

  // Check if a given mission slot for the selected backlog week is already submitted
  const usedBacklogMissionsForWeek = useMemo(() => {
    const set = new Set<number>();
    for (const c of myClips) {
      if ((c.mission_week ?? currentCampaignWeek) === backlogWeek) {
        set.add(c.mission_number);
      }
    }
    return set;
  }, [myClips, backlogWeek, currentCampaignWeek]);

  function handleUrlChange(index: number, nextValue: string) {
    setUrls((prev) => prev.map((item, idx) => (idx === index ? nextValue : item)));
    setUrlError(null);
  }

  function handleAddUrl() {
    if (urls.length >= 4 || isFormBlocked) return;
    setUrls((prev) => [...prev, ""]);
    setUrlError(null);
  }

  function handleRemoveUrl(index: number) {
    if (urls.length <= 1) return;
    setUrls((prev) => prev.filter((_, idx) => idx !== index));
    setUrlError(null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isFormBlocked) {
      toast.warning(
        isCurrentMode
          ? t.submitSheet.errSlotLocked
          : locale === "th"
            ? "Backlog Vault ล็อกอยู่: ช่วย Buzz เพื่อนอย่างน้อย 1 คลิปในสัปดาห์นี้ (ส่งได้สูงสุด 3 คลิป/สัปดาห์)"
            : "Backlog Vault locked: complete at least 1 Buzz this week (max 3 backlog clips/week)",
        { duration: 4500 },
      );
      return;
    }

    const validUrls = urls.map((u) => u.trim()).filter((u) => u.length > 0);
    if (validUrls.length === 0) {
      setUrlError(t.submitSheet.errEmptyUrl);
      toast.warning(t.submitSheet.errEmptyUrl, { duration: 4500 });
      return;
    }

    if (validUrls.some((u) => !isValidVideoUrl(u))) {
      setUrlError(t.submitSheet.errInvalidUrl);
      toast.warning(t.submitSheet.errInvalidUrl, { duration: 4500 });
      return;
    }

    const uniqueCheck = new Set(validUrls.map((u) => u.toLowerCase()));
    if (uniqueCheck.size !== validUrls.length) {
      setUrlError(t.submitSheet.errDuplicateInForm);
      toast.warning(t.submitSheet.errDuplicateInForm, { duration: 4500 });
      return;
    }

    const trimmedPrompt = helpPrompt.trim();
    if (trimmedPrompt.length > MAX_HELP_PROMPT_LENGTH) {
      setPromptError(t.submitSheet.errHelpPromptTooLong);
      toast.warning(t.submitSheet.errHelpPromptTooLong, { duration: 4500 });
      return;
    }

    if (isCurrentMode) {
      const chosenSlot = ticketSummary.slots.find(
        (s) => s.missionNumber === selectedMission,
      );
      if (!chosenSlot || chosenSlot.state !== "unlocked") {
        toast.warning(t.submitSheet.errSlotLocked, { duration: 4500 });
        return;
      }
    }

    startTransition(async () => {
      const submitPromise = submitMissionClipAction({
        video_urls: validUrls,
        mission_number: selectedMission,
        help_prompt: trimmedPrompt,
        mission_week: targetMissionWeek,
      }).then((result) => {
        if (!result.ok || !result.data) {
          throw new Error(result.error ?? t.submitSheet.errorTitle);
        }
        return result.data;
      });

      try {
        const createdClip = await toast.promise(submitPromise, {
          loading: t.submitSheet.submitting,
          success: isCurrentMode
            ? `${t.submitSheet.successToastPrefix}${selectedMission} (Week ${targetMissionWeek}) ${t.submitSheet.successToastSuffix}`
            : locale === "th"
              ? `ส่งคลิปย้อนหลัง Week ${targetMissionWeek} ภารกิจ #${selectedMission} สำเร็จ (เพื่อนรับโบนัส 1.5x Buzz More)`
              : `Backlog Week ${targetMissionWeek} Mission #${selectedMission} submitted (1.5x Retro Bonus enabled)`,
          error: (err) =>
            err instanceof Error ? err.message : t.submitSheet.errorTitle,
        });

        setMyClips((prev) => {
          const filtered = prev.filter((c) => c.clip_id !== createdClip.clip_id);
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
        // Error surfaced by Ding toast.promise
      }
    });
  }

  const formContent = (
    <div className="flex flex-col gap-4 pb-2">
      {/* Mode Switcher: Current Week (Week 7) vs Backlog Vault (Weeks 1–6) */}
      {backlogWeeks.length > 0 ? (
        <div
          role="tablist"
          aria-label="Mission Week Mode"
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isCurrentMode}
            onClick={() => {
              setMode("current");
              const firstUnlocked = ticketSummary.slots.find(
                (s) => s.state === "unlocked",
              );
              if (firstUnlocked) setSelectedMission(firstUnlocked.missionNumber);
            }}
            className={`thai-safe flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              isCurrentMode
                ? "bg-white text-[#1A73E8] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Ticket className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            <span>
              {locale === "th"
                ? `สัปดาห์ปัจจุบัน (Week ${currentCampaignWeek})`
                : `Current (Week ${currentCampaignWeek})`}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={!isCurrentMode}
            onClick={() => {
              setMode("backlog");
              setSelectedMission(1);
            }}
            className={`thai-safe flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              !isCurrentMode
                ? "bg-white text-[#B45309] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Archive className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            <span>
              {locale === "th"
                ? `Backlog ย้อนหลัง (W1–W${currentCampaignWeek - 1})`
                : `Backlog Vault (W1–W${currentCampaignWeek - 1})`}
            </span>
          </button>
        </div>
      ) : null}

      {/* Quota Status Banner (Separated for Current Week vs Backlog Vault) */}
      {isCurrentMode ? (
        <div
          className={
            ticketSummary.remainingUnlockedCount > 0
              ? "flex items-start justify-between gap-3 rounded-xl border border-[#FBBC04]/40 bg-[#FEF7E0] px-4 py-3 text-[#451A03]"
              : "flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-3 text-[#0F172A]"
          }
        >
          <div className="flex items-start gap-3">
            <Ticket
              className="mt-1 h-4 w-4 shrink-0 text-[#B45309] stroke-[1.5]"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <span className="tabular-nums text-sm font-semibold">
                Week {currentCampaignWeek}: {ticketSummary.submittedCount}{" "}
                {t.submitSheet.ticketsUsedSuffix}
              </span>
              {ticketSummary.submittedCount >= 3 ? (
                <span className="thai-safe text-xs text-[#475569]">
                  {t.submitSheet.allSubmittedMsg}
                </span>
              ) : ticketSummary.remainingUnlockedCount > 0 ? (
                <span className="thai-safe text-xs text-[#451A03]">
                  {t.submitSheet.unlockedReadyPrefix
                    ? `${t.submitSheet.unlockedReadyPrefix} `
                    : ""}
                  {ticketSummary.remainingUnlockedCount}{" "}
                  {t.submitSheet.unlockedReadySuffix}
                  {ticketSummary.nextUnlockSupportsNeeded > 0
                    ? ` · ${t.submitSheet.morePeerPrefix} ${ticketSummary.nextUnlockSupportsNeeded} ${t.submitSheet.morePeerSuffix}`
                    : ""}
                </span>
              ) : (
                <span className="thai-safe text-xs text-[#475569]">
                  {t.submitSheet.lockedMsgPrefix}{" "}
                  <strong className="tabular-nums font-semibold text-[#0F172A]">
                    {ticketSummary.nextUnlockSupportsNeeded}
                  </strong>{" "}
                  {t.submitSheet.lockedMsgSuffix}
                  {ticketSummary.unlockedCount + 1}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          className={
            !isBacklogLocked
              ? "flex items-start gap-3 rounded-xl border border-[#FBBC04]/50 bg-[#FEF7E0] px-4 py-3 text-[#451A03]"
              : "flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-3 text-[#475569]"
          }
        >
          <Sparkles
            className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] stroke-[1.75]"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <span className="tabular-nums text-sm font-semibold text-[#0F172A]">
              Backlog Vault: {wallet.backlog_submitted_this_week}/
              {wallet.backlog_limit}{" "}
              {locale === "th" ? "คลิปที่ใช้สัปดาห์นี้" : "used this week"}
            </span>
            {!wallet.backlog_unlocked ? (
              <span className="thai-safe text-xs text-[#B45309]">
                {locale === "th"
                  ? "ล็อกอยู่: ช่วย Buzz เพื่อนอย่างน้อย 1 คลิปในสัปดาห์นี้เพื่อปลดล็อกโควตาส่งคลิปย้อนหลัง (W1–W6)"
                  : "Locked: complete at least 1 Buzz support this week to unlock Backlog Vault submissions."}
              </span>
            ) : backlogRemaining === 0 ? (
              <span className="thai-safe text-xs">
                {locale === "th"
                  ? "ใช้โควตา Backlog ครบ 3 คลิปในสัปดาห์นี้แล้ว (รีเซ็ตวันจันทร์ 00:00 น.)"
                  : "Weekly backlog limit (3/week) reached. Resets Monday 00:00 UTC+7."}
              </span>
            ) : (
              <span className="thai-safe text-xs text-[#451A03]">
                {locale === "th"
                  ? `ปลดล็อกแล้ว (เหลือ ${backlogRemaining} สิทธิ์) · คลิปย้อนหลังจะได้ป้าย [Retro 1.5x Buzz More] ดึงเพื่อนมาช่วยดัน`
                  : `Unlocked (${backlogRemaining} left) · Retro clips earn supporters a 1.5x Buzz More (+15 pts) bonus!`}
              </span>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {/* Backlog Week Selector Dropdown (W1 - W6) */}
        {!isCurrentMode && backlogWeeks.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={weekSelectId}
              className="thai-safe text-xs font-medium text-[#475569]"
            >
              {locale === "th"
                ? "เลือกสัปดาห์ภารกิจย้อนหลัง (Week 1 – Week 6)"
                : `Select Backlog Mission Week (W1–W${currentCampaignWeek - 1})`}
            </label>
            <select
              id={weekSelectId}
              value={backlogWeek}
              disabled={isFormBlocked}
              onChange={(e) => setBacklogWeek(Number(e.target.value))}
              className="min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-3 text-sm font-medium text-[#0F172A] outline-none focus:border-[#1A73E8] disabled:bg-[#F1F5F9] disabled:text-[#64748B]"
            >
              {backlogWeeks.map((wk) => (
                <option key={wk} value={wk}>
                  {locale === "th"
                    ? `Week ${wk} (คลิปย้อนหลัง · โบนัส 1.5x Buzz More)`
                    : `Week ${wk} (Backlog · 1.5x Retro Bonus)`}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {/* Multi-link Video URLs (1-4) */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="thai-safe text-xs font-medium text-[#475569]">
              {t.submitSheet.linksHeading}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {urls.map((url, index) => {
              const detected = detectPlatform(url);
              const label = platformLabel(detected);
              const inputId = `${titleId}-url-${index}`;

              return (
                <div key={index} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <div className="relative flex flex-1 items-center">
                      <span className="pointer-events-none absolute left-3 inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F1F5F9] px-2 py-1 text-xs font-medium text-[#0F172A]">
                        <PlatformIcon platform={detected} className="h-4 w-4 shrink-0" />
                        <span>{label}</span>
                      </span>

                      <input
                        id={inputId}
                        aria-label={`${t.submitSheet.urlLabelPrefix} ${index + 1}`}
                        type="url"
                        disabled={isFormBlocked}
                        value={url}
                        onChange={(e) => handleUrlChange(index, e.target.value)}
                        placeholder={t.submitSheet.urlPlaceholder}
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        enterKeyHint="next"
                        className={`min-h-[48px] w-full rounded-xl border bg-white pl-32 pr-3 text-base text-[#0F172A] outline-none transition-colors placeholder:text-xs placeholder:text-[#64748B] disabled:bg-[#F1F5F9] disabled:text-[#64748B] ${
                          urlError
                            ? "border-[#EA4335] focus:border-[#EA4335]"
                            : "border-[#CBD5E1] focus:border-[#1A73E8]"
                        }`}
                      />
                    </div>

                    {urls.length > 1 ? (
                      <button
                        type="button"
                        aria-label={`Remove link ${index + 1}`}
                        onClick={() => handleRemoveUrl(index)}
                        disabled={isFormBlocked}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#EA4335]"
                      >
                        <Trash2 className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {urlError ? (
            <p className="thai-safe text-xs text-[#EA4335]">{urlError}</p>
          ) : (
            <p className="thai-safe text-xs text-[#475569]">{t.submitSheet.urlHint}</p>
          )}

          {urls.length < 4 && !isFormBlocked ? (
            <button
              type="button"
              onClick={handleAddUrl}
              className="thai-safe inline-flex min-h-[40px] w-fit items-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9]"
            >
              <Plus className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              <span>{t.submitSheet.addPlatformLink}</span>
            </button>
          ) : null}
        </div>

        {/* Creator Help Prompt */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={helpPromptId}
              className="thai-safe inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 text-[#1A73E8] stroke-[1.5]" aria-hidden="true" />
              <span>{t.submitSheet.helpPromptLabel}</span>
            </label>
            <span className="tabular-nums text-xs text-[#64748B]">
              {helpPrompt.trim().length}/{MAX_HELP_PROMPT_LENGTH}
            </span>
          </div>

          <input
            id={helpPromptId}
            type="text"
            maxLength={MAX_HELP_PROMPT_LENGTH}
            disabled={isFormBlocked}
            value={helpPrompt}
            onChange={(e) => {
              setHelpPrompt(e.target.value);
              setPromptError(null);
            }}
            placeholder={t.submitSheet.helpPromptPlaceholder}
            enterKeyHint="done"
            className={`thai-safe min-h-[48px] w-full rounded-xl border bg-white px-3 text-sm text-[#0F172A] outline-none transition-colors placeholder:text-xs placeholder:text-[#64748B] disabled:bg-[#F1F5F9] disabled:text-[#64748B] ${
              promptError
                ? "border-[#EA4335] focus:border-[#EA4335]"
                : "border-[#CBD5E1] focus:border-[#1A73E8]"
            }`}
          />

          {promptError ? (
            <p className="thai-safe text-xs text-[#EA4335]">{promptError}</p>
          ) : (
            <p className="thai-safe text-xs text-[#475569]">
              {t.submitSheet.helpPromptHint}
            </p>
          )}

          {!isFormBlocked ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {promptSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    setHelpPrompt(suggestion);
                    setPromptError(null);
                  }}
                  className="thai-safe inline-flex min-h-[32px] items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#E8F0FE] hover:text-[#1A73E8]"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Mission #1 / #2 / #3 Selector */}
        <div className="flex flex-col gap-2">
          <span className="thai-safe text-xs font-medium text-[#475569]">
            {t.submitSheet.selectMission} (Week {targetMissionWeek})
          </span>
          <M3eButtonGroup
            variant="connected"
            size="small"
            className="w-full"
            aria-label={t.submitSheet.selectMission}
          >
            {([1, 2, 3] as const).map((missionNum) => {
              if (isCurrentMode) {
                const slot = ticketSummary.slots[missionNum - 1];
                const isUsed = slot.state === "used";
                const isLocked = slot.state === "locked";
                const isSelected =
                  slot.state === "unlocked" && selectedMission === missionNum;

                return (
                  <M3eButton
                    key={missionNum}
                    type="button"
                    variant="tonal"
                    toggle
                    selected={isSelected}
                    disabled={isUsed || isLocked}
                    onClick={() => {
                      if (slot.state === "unlocked") {
                        setSelectedMission(missionNum);
                      }
                    }}
                    className="flex-1"
                  >
                    {isUsed ? (
                      <Check
                        slot="icon"
                        className="h-4 w-4 stroke-[1.5]"
                        aria-hidden="true"
                      />
                    ) : isLocked ? (
                      <Lock
                        slot="icon"
                        className="h-4 w-4 stroke-[1.5]"
                        aria-hidden="true"
                      />
                    ) : null}
                    {isUsed
                      ? `#${missionNum} ${t.submitSheet.sentSuffix}`
                      : isLocked
                        ? `#${missionNum} (${slot.requiredSupports})`
                        : `${t.hub.missionLabel}${missionNum}`}
                  </M3eButton>
                );
              }

              const isUsedBacklog = usedBacklogMissionsForWeek.has(missionNum);
              const isSelected = !isUsedBacklog && selectedMission === missionNum;
              return (
                <M3eButton
                  key={missionNum}
                  type="button"
                  variant="tonal"
                  toggle
                  selected={isSelected}
                  disabled={isUsedBacklog || isBacklogLocked}
                  onClick={() => setSelectedMission(missionNum)}
                  className="flex-1"
                >
                  {isUsedBacklog ? (
                    <Check
                      slot="icon"
                      className="h-4 w-4 stroke-[1.5]"
                      aria-hidden="true"
                    />
                  ) : null}
                  {isUsedBacklog
                    ? `#${missionNum} ${t.submitSheet.sentSuffix}`
                    : `${t.hub.missionLabel}${missionNum}`}
                </M3eButton>
              );
            })}
          </M3eButtonGroup>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <M3eButton
            type="button"
            variant="text"
            size="medium"
            onClick={onClose}
          >
            {t.submitSheet.cancel}
          </M3eButton>
          <M3eButton
            type="submit"
            variant="filled"
            size="medium"
            shape="rounded"
            disabled={!canSubmit}
            className="buzz-btn-primary"
          >
            {isPending ? t.submitSheet.submitting : t.submitSheet.submitAction}
          </M3eButton>
        </div>
      </form>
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
            "--m3e-dialog-max-width": "560px",
            "--m3e-dialog-min-width": "min(92vw, 440px)",
          } as React.CSSProperties
        }
      >
        <div slot="header" className="flex flex-col gap-1">
          <M3eHeading
            id={titleId}
            variant="headline"
            size="small"
            level={2}
          >
            {t.submitSheet.title}
          </M3eHeading>
          <p className="thai-safe text-sm text-[#475569]">
            {t.submitSheet.subtitle}
          </p>
        </div>
        {formContent}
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
        <div className="flex flex-col gap-1">
          <M3eHeading id={titleId} variant="title" size="large" level={2}>
            {t.submitSheet.title}
          </M3eHeading>
          <span className="thai-safe text-xs text-[#475569]">
            Week {targetMissionWeek} · {t.submitSheet.subtitle}
          </span>
        </div>
        <M3eIconButton aria-label={t.kudosDrawer.closeAria} onClick={onClose}>
          <X className="h-[18px] w-[18px] stroke-[1.5]" aria-hidden="true" />
        </M3eIconButton>
      </div>
      {formContent}
    </M3eBottomSheet>
  );
}
