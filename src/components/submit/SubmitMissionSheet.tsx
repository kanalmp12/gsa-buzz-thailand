"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import { M3eLinearProgressIndicator } from "@m3e/react/progress-indicator";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Gift,
  Link2,
  Lock,
  Plus,
  Send,
  Sparkles,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import { submitMissionClipAction } from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import {
  getSegPos,
  M3eShapeMedallion,
} from "@/components/profile/M3eExpressivePrimitives";
import { ActionLoadingIndicator } from "@/components/shared/ActionLoadingIndicator";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useModalPresence } from "@/components/shell/SnackbarContext";
import { ShadowBoostTabForm } from "@/components/submit/ShadowBoostTabForm";
import {
  CURRENT_CAMPAIGN_WEEK,
  HELP_PROMPT_SUGGESTIONS,
  MAX_HELP_PROMPT_LENGTH,
  computeBacklogTicketSummary,
  detectKnownPlatform,
  isValidVideoUrl,
  platformLabel,
} from "@/lib/buzz";
import type { ClipItem } from "@/types/buzz";

interface SubmitMissionSheetProps {
  open: boolean;
  onClose: () => void;
  initialMission?: 1 | 2 | 3;
}

type SubmissionMode = "current" | "backlog";
type WizardStep = 1 | 2;

const QUICK_TOPIC_TAGS: { th: string; en: string }[] = [
  { th: "รีวิวฟีเจอร์ Gemini", en: "Gemini Feature Demo" },
  { th: "ทริคการเรียนด้วย AI", en: "AI Study Workflow" },
  { th: "Vlog ชีวิตในมหาลัย", en: "Campus Life Vlog" },
  { th: "สรุปเทคนิค NotebookLM", en: "NotebookLM Tips" },
  { th: "เบื้องหลังกิจกรรม GSA", en: "GSA Event Behind-the-Scenes" },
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
  useModalPresence("submit-mission-sheet", open);

  const titleId = useId();
  const topicInputId = useId();
  const helpPromptId = useId();
  const primaryUrlId = useId();
  const urlInputRef = useRef<HTMLInputElement | null>(null);

  const currentCampaignWeek =
    wallet.current_campaign_week || CURRENT_CAMPAIGN_WEEK;
  const openingStateRef = useRef({
    currentCampaignWeek,
    initialMission,
    ticketSummary,
  });
  openingStateRef.current = {
    currentCampaignWeek,
    initialMission,
    ticketSummary,
  };
  const backlogWeeks = useMemo(
    () =>
      Array.from(
        { length: Math.max(0, currentCampaignWeek - 1) },
        (_, i) => currentCampaignWeek - 1 - i,
      ),
    [currentCampaignWeek],
  );

  const [step, setStep] = useState<WizardStep>(1);
  const [mode, setMode] = useState<SubmissionMode>("current");
  const [backlogWeek, setBacklogWeek] = useState<number>(
    Math.max(1, currentCampaignWeek - 1),
  );
  const [selectedMission, setSelectedMission] = useState<1 | 2 | 3>(1);
  const [activeSheetTab, setActiveSheetTab] = useState<"self" | "shadow">(
    "self",
  );

  const [topicTag, setTopicTag] = useState("");
  const [helpPrompt, setHelpPrompt] = useState("");
  const [promptError, setPromptError] = useState<string | null>(null);

  const [urls, setUrls] = useState<string[]>([""]);
  const [showMirrorLinks, setShowMirrorLinks] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;

    const {
      currentCampaignWeek: openingWeek,
      initialMission: openingMission,
      ticketSummary: openingTickets,
    } = openingStateRef.current;

    setActiveSheetTab("self");
    setStep(1);
    setMode("current");
    setBacklogWeek(Math.max(1, openingWeek - 1));
    setTopicTag("");
    setHelpPrompt("");
    setUrls([""]);
    setShowMirrorLinks(false);
    setUrlError(null);
    setPromptError(null);

    const unlockedSlots = openingTickets.slots.filter(
      (s) => s.state === "unlocked",
    );
    if (
      openingMission &&
      unlockedSlots.some((s) => s.missionNumber === openingMission)
    ) {
      setSelectedMission(openingMission);
    } else if (unlockedSlots.length > 0) {
      setSelectedMission(unlockedSlots[0].missionNumber);
    } else {
      setSelectedMission(1);
    }
  }, [open]);

  useEffect(() => {
    if (!open || activeSheetTab !== "self" || step !== 2) return;
    const timer = window.setTimeout(() => {
      urlInputRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [open, activeSheetTab, step]);

  const isCurrentMode = mode === "current";
  const targetMissionWeek = isCurrentMode ? currentCampaignWeek : backlogWeek;

  const isCurrentLockedOrUsed = ticketSummary.remainingUnlockedCount === 0;

  const backlogTickets = useMemo(
    () =>
      computeBacklogTicketSummary(
        ticketSummary.weeklySupportCount,
        wallet.backlog_submitted_this_week,
      ),
    [ticketSummary.weeklySupportCount, wallet.backlog_submitted_this_week],
  );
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
  const canSubmit = isSelectedSlotValid && !isPending;
  const promptSuggestions = HELP_PROMPT_SUGGESTIONS[locale];

  const composedHelpPrompt = useMemo(() => {
    const cleanTopic = topicTag.trim();
    const cleanPrompt = helpPrompt.trim();
    if (cleanTopic && cleanPrompt) {
      return `[${cleanTopic}] ${cleanPrompt}`.slice(0, MAX_HELP_PROMPT_LENGTH);
    }
    if (cleanTopic) {
      return cleanTopic.slice(0, MAX_HELP_PROMPT_LENGTH);
    }
    return cleanPrompt.slice(0, MAX_HELP_PROMPT_LENGTH);
  }, [topicTag, helpPrompt]);

  function handleUrlChange(index: number, nextValue: string) {
    setUrls((prev) =>
      prev.map((item, idx) => (idx === index ? nextValue : item)),
    );
    setUrlError(null);
  }

  function handleAddUrl() {
    if (urls.length >= 4 || isFormBlocked) return;
    setShowMirrorLinks(true);
    setUrls((prev) => [...prev, ""]);
    setUrlError(null);
  }

  function handleRemoveUrl(index: number) {
    if (urls.length <= 1) return;
    setUrls((prev) => prev.filter((_, idx) => idx !== index));
    setUrlError(null);
  }

  function handleGoToStep(targetStep: WizardStep) {
    if (targetStep > 1 && !isSelectedSlotValid) {
      toast.warning(
        isCurrentMode
          ? t.submitSheet.errSlotLocked
          : locale === "th"
            ? "เลือกตั๋วที่พร้อมใช้ก่อน"
            : "Pick an available ticket first.",
        { duration: 3500 },
      );
      return;
    }
    setStep(targetStep);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step !== 2) {
      return;
    }
    if (!isSelectedSlotValid) {
      toast.warning(t.submitSheet.errSlotLocked, { duration: 4500 });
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

    if (composedHelpPrompt.length > MAX_HELP_PROMPT_LENGTH) {
      setPromptError(t.submitSheet.errHelpPromptTooLong);
      toast.warning(t.submitSheet.errHelpPromptTooLong, { duration: 4500 });
      return;
    }

    startTransition(async () => {
      const submitPromise = submitMissionClipAction({
        video_urls: validUrls,
        mission_number: selectedMission,
        help_prompt: composedHelpPrompt,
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
              ? `ส่งคลิปย้อนหลัง Week ${targetMissionWeek} ภารกิจ #${selectedMission} สำเร็จ (โบนัส 1.5x Buzz More)`
              : `Backlog Week ${targetMissionWeek} Mission #${selectedMission} submitted (1.5x Retro Bonus enabled)`,
          error: (err) =>
            err instanceof Error ? err.message : t.submitSheet.errorTitle,
        });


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
        // Error surfaced by Ding toast.promise
      }
    });
  }

  const isTh = locale === "th";

  const primaryUrlValue = urls[0] ?? "";
  const isPrimaryUrlValid = Boolean(
    primaryUrlValue.trim() && isValidVideoUrl(primaryUrlValue.trim()),
  );
  const detectedPrimaryPlatform = detectKnownPlatform(primaryUrlValue);

  const allCurrentUsed = ticketSummary.slots.every((s) => s.state === "used");
  const nextLockedSlot = ticketSummary.slots.find((s) => s.state === "locked");
  const currentLockedGap = nextLockedSlot
    ? Math.max(1, nextLockedSlot.requiredSupports - ticketSummary.weeklySupportCount)
    : 0;

  const step1DisabledLabel = isCurrentMode
    ? allCurrentUsed
      ? isTh
        ? "ส่งครบ 3 ตั๋วสัปดาห์นี้แล้ว"
        : "All 3 tickets used"
      : currentLockedGap > 0
        ? isTh
          ? `ช่วยอีก ${currentLockedGap} Buzz เพื่อปลดล็อก`
          : `Need ${currentLockedGap} more Buzz`
        : isTh
          ? "ปลดล็อกตั๋วก่อนส่ง"
          : "Unlock a ticket first"
    : isBacklogLocked
      ? isTh
        ? `ช่วยอีก ${backlogTickets.nextUnlockSupportsNeeded} Buzz`
        : `Need ${backlogTickets.nextUnlockSupportsNeeded} more Buzz`
      : isTh
        ? "เลือกตั๋วที่ว่าง"
        : "Pick an available slot";

  const stepsMeta: {
    num: WizardStep;
    label: string;
  }[] = [
    { num: 1, label: isTh ? "เลือกตั๋ว" : "Pick ticket" },
    { num: 2, label: isTh ? "วางลิงก์" : "Paste link" },
  ];

  return (
    <M3eBottomSheet
      open={open}
      modal
      handle
      hideable={!isPending}
      detents={["fit", "full"]}
      aria-labelledby={titleId}
      className="submit-mission-sheet"
      onCancel={(event) => {
        if (isPending) event.preventDefault();
      }}
      onClosed={() => {
        if (!isPending && open) onClose();
      }}
    >
      {/* Clean M3E Header */}
      <div
        slot="header"
        className="flex min-w-0 items-center justify-between gap-3"
      >
        <div className="flex min-w-0 items-center gap-3">
          <M3eShapeMedallion
            shape="4-leaf-clover"
            hoverShape="sunny"
            size={40}
            containerColor="#FBBC04"
            color="#2B1D00"
          >
            <Ticket className="h-5 w-5 stroke-[2]" aria-hidden="true" />
          </M3eShapeMedallion>
          <h2
            id={titleId}
            className="thai-safe truncate text-base font-bold text-on-surface"
          >
            {t.submitSheet.title}
          </h2>
        </div>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          disabled={isPending}
          aria-label={t.kudosDrawer.closeAria}
          className="handle-touch m3e-morph-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40"
        >
          <X className="pointer-events-none h-4 w-4 stroke-[2.1]" aria-hidden="true" />
        </button>
      </div>

      <div className="flex max-h-[min(78dvh,calc(100dvh-11rem))] min-h-0 flex-col overflow-hidden">
        {/* Borderless Top Mode Switcher */}
        <div
          role="tablist"
          aria-label={isTh ? "ประเภทการส่งคลิป" : "Submission type"}
          className="grid grid-cols-2 gap-1 rounded-full bg-surface-container p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSheetTab === "self"}
            onClick={() => setActiveSheetTab("self")}
            className={`m3e-morph-pill thai-safe inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold ${
              activeSheetTab === "self"
                ? "bg-surface-container-lowest text-on-surface shadow-xs"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Ticket className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
            <span>{isTh ? "ส่งคลิปของฉัน" : "My Mission"}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSheetTab === "shadow"}
            onClick={() => setActiveSheetTab("shadow")}
            className={`m3e-morph-pill thai-safe inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold ${
              activeSheetTab === "shadow"
                ? "bg-surface-container-lowest text-on-surface shadow-xs"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Gift className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
            <span>{isTh ? "แอบดันคลิปเพื่อน" : "Shadow Boost"}</span>
          </button>
        </div>

        {activeSheetTab === "shadow" ? (
          <div className="min-h-0 flex-1 overflow-y-auto py-4">
            <ShadowBoostTabForm onClose={onClose} />
          </div>
        ) : (
          <>
            {/* 2-Step M3E Pill Progress Strip */}
            <nav
              aria-label={isTh ? "ขั้นตอนการส่งภารกิจ" : "Submission steps"}
              className="mt-3 grid grid-cols-2 gap-2"
            >
              {stepsMeta.map((item) => {
                const isActive = step === item.num;
                const isCompleted = step > item.num;
                return (
                  <button
                    key={item.num}
                    type="button"
                    onClick={() => handleGoToStep(item.num)}
                    className={`m3e-morph-pill flex min-h-[38px] items-center justify-center gap-2 rounded-2xl px-3 text-xs font-bold ${
                      isActive
                        ? "bg-[#FBBC04]/22 text-on-surface"
                        : isCompleted
                          ? "bg-secondary-container/75 text-on-secondary-container hover:bg-secondary-container"
                          : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                        isActive
                          ? "bg-[#FBBC04] text-[#2B1D00]"
                          : isCompleted
                            ? "bg-secondary text-on-secondary"
                            : "bg-surface-container-high text-on-surface-variant"
                      }`}
                    >
                      {isCompleted ? (
                        <Check
                          className="h-3 w-3 stroke-[2.6]"
                          aria-hidden="true"
                        />
                      ) : (
                        item.num
                      )}
                    </span>
                    <span className="thai-safe truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex min-h-0 flex-1 flex-col"
            >
              {/* Scrollable Body */}
              <div className="min-h-0 flex-1 overflow-y-auto py-4">
                {/* ============================================================
                    STEP 1: TICKET SELECTION
                   ============================================================ */}
                {step === 1 ? (
                  <div className="flex flex-col gap-3">
                    {backlogWeeks.length > 0 ? (
                      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface-container p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setMode("current");
                            const firstUnlocked = ticketSummary.slots.find(
                              (s) => s.state === "unlocked",
                            );
                            if (firstUnlocked) {
                              setSelectedMission(firstUnlocked.missionNumber);
                            }
                          }}
                          className={`m3e-morph-pill thai-safe flex min-h-[38px] items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs font-bold ${
                            isCurrentMode
                              ? "bg-surface-container-lowest text-on-surface shadow-xs"
                              : "text-on-surface-variant hover:text-on-surface"
                          }`}
                        >
                          <span className="truncate">
                            W{currentCampaignWeek}
                          </span>
                          <span className="tabular-nums shrink-0 rounded-full bg-primary-container px-2 py-0.5 text-[11px] font-bold text-on-primary-container">
                            {ticketSummary.remainingUnlockedCount}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMode("backlog");
                            const firstAvailable = ([1, 2, 3] as const).find(
                              (num) => !usedBacklogMissionsForWeek.has(num),
                            );
                            setSelectedMission(firstAvailable ?? 1);
                          }}
                          className={`m3e-morph-pill thai-safe flex min-h-[38px] items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs font-bold ${
                            !isCurrentMode
                              ? "bg-surface-container-lowest text-on-surface shadow-xs"
                              : "text-on-surface-variant hover:text-on-surface"
                          }`}
                        >
                          <span className="truncate">
                            {isTh ? "ย้อนหลัง" : "Backlog"}
                          </span>
                          <span className="tabular-nums shrink-0 rounded-full bg-honey-container px-2 py-0.5 text-[11px] font-bold text-on-honey-container">
                            {backlogRemaining}
                          </span>
                        </button>
                      </div>
                    ) : null}

                    {!isCurrentMode && backlogWeeks.length > 0 ? (
                      <div className="grid grid-cols-6 gap-1.5">
                        {backlogWeeks.map((wk) => {
                          const active = backlogWeek === wk;
                          return (
                            <button
                              key={wk}
                              type="button"
                              onClick={() => setBacklogWeek(wk)}
                              className={`m3e-morph-pill tabular-nums min-h-[36px] whitespace-nowrap rounded-xl text-xs font-bold ${
                                active
                                  ? "bg-[#FBBC04] text-[#2B1D00] shadow-xs"
                                  : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                              }`}
                            >
                              W{wk}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}

                    <div className="flex flex-col gap-[3px]">
                      {([1, 2, 3] as const).map((missionNum, idx) => {
                        const segPos = getSegPos(idx, 3);

                        if (isCurrentMode) {
                          const slot = ticketSummary.slots[missionNum - 1];
                          const isUsed = slot.state === "used";
                          const isLocked = slot.state === "locked";
                          const isSelected =
                            slot.state === "unlocked" &&
                            selectedMission === missionNum;
                          const remaining = Math.max(
                            0,
                            slot.requiredSupports -
                              ticketSummary.weeklySupportCount,
                          );

                          return (
                            <button
                              key={missionNum}
                              type="button"
                              disabled={isUsed || isLocked}
                              data-seg-pos={segPos}
                              data-seg-interactive={!isUsed && !isLocked ? "true" : undefined}
                              onClick={() => setSelectedMission(missionNum)}
                              className={`m3e-segmented-tile flex flex-col gap-2 px-4 py-3.5 text-left ${
                                isSelected
                                  ? "bg-[#FBBC04]/18 ring-inset ring-2 ring-[#FBBC04]"
                                  : isUsed
                                    ? "cursor-not-allowed bg-surface-container-low/65 opacity-75"
                                    : isLocked
                                      ? "cursor-not-allowed bg-surface-container-low/75"
                                      : "bg-surface-container-low hover:bg-surface-container"
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-3">
                                  {isSelected ? (
                                    <M3eShapeMedallion
                                      shape="sunny"
                                      size={38}
                                      containerColor="#FBBC04"
                                      color="#2B1D00"
                                    >
                                      <Check
                                        className="h-4 w-4 stroke-[2.5]"
                                        aria-hidden="true"
                                      />
                                    </M3eShapeMedallion>
                                  ) : isUsed ? (
                                    <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-secondary-container text-secondary">
                                      <CheckCircle2
                                        className="h-4 w-4 stroke-[2.2]"
                                        aria-hidden="true"
                                      />
                                    </span>
                                  ) : isLocked ? (
                                    <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant">
                                      <Lock
                                        className="h-4 w-4 stroke-[1.9]"
                                        aria-hidden="true"
                                      />
                                    </span>
                                  ) : (
                                    <span className="tabular-nums flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-surface-container-highest text-xs font-bold text-on-surface">
                                      #{missionNum}
                                    </span>
                                  )}

                                  <div className="min-w-0">
                                    <p className="thai-safe truncate text-sm font-bold text-on-surface">
                                      {t.hub.missionLabel}
                                      {missionNum}
                                    </p>
                                    {isLocked ? (
                                      <p className="thai-safe truncate text-xs font-medium text-on-surface-variant">
                                        {isTh
                                          ? `ขาดอีก ${remaining} Buzz`
                                          : `${remaining} more Buzz`}
                                      </p>
                                    ) : null}
                                  </div>
                                </div>

                                {isUsed ? (
                                  <span className="thai-safe shrink-0 whitespace-nowrap rounded-full bg-secondary-container px-2.5 py-1 text-[11px] font-bold text-on-secondary-container">
                                    {t.submitSheet.sentSuffix}
                                  </span>
                                ) : isLocked ? (
                                  <span className="tabular-nums shrink-0 whitespace-nowrap rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-bold text-on-surface-variant">
                                    {ticketSummary.weeklySupportCount}/
                                    {slot.requiredSupports}
                                  </span>
                                ) : (
                                  <span
                                    className={`thai-safe shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold ${
                                      isSelected
                                        ? "bg-[#FBBC04] text-[#2B1D00]"
                                        : "bg-surface-container-high text-on-surface"
                                    }`}
                                  >
                                    {isSelected
                                      ? isTh
                                        ? "พร้อมส่ง"
                                        : "Ready"
                                      : isTh
                                        ? "เลือก"
                                        : "Select"}
                                  </span>
                                )}
                              </div>

                              {isLocked ? (
                                <M3eLinearProgressIndicator
                                  mode="determinate"
                                  variant="flat"
                                  value={Math.min(
                                    ticketSummary.weeklySupportCount,
                                    slot.requiredSupports,
                                  )}
                                  max={slot.requiredSupports}
                                  className="progress-indicator-primary w-full"
                                  aria-label={`${t.hub.missionLabel}${missionNum}: ${ticketSummary.weeklySupportCount}/${slot.requiredSupports}`}
                                />
                              ) : null}
                            </button>
                          );
                        }

                        const isUsedBacklog =
                          usedBacklogMissionsForWeek.has(missionNum);
                        const isSelected =
                          !isUsedBacklog &&
                          !isBacklogLocked &&
                          selectedMission === missionNum;

                        return (
                          <button
                            key={missionNum}
                            type="button"
                            disabled={isUsedBacklog || isBacklogLocked}
                            data-seg-pos={segPos}
                            data-seg-interactive={
                              !isUsedBacklog && !isBacklogLocked
                                ? "true"
                                : undefined
                            }
                            onClick={() => setSelectedMission(missionNum)}
                            className={`m3e-segmented-tile flex items-center justify-between gap-3 px-4 py-3.5 text-left ${
                              isSelected
                                ? "bg-[#FBBC04]/18 ring-inset ring-2 ring-[#FBBC04]"
                                : isUsedBacklog || isBacklogLocked
                                  ? "cursor-not-allowed bg-surface-container-low/70 opacity-75"
                                  : "bg-surface-container-low hover:bg-surface-container"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              {isSelected ? (
                                <M3eShapeMedallion
                                  shape="sunny"
                                  size={38}
                                  containerColor="#FBBC04"
                                  color="#2B1D00"
                                >
                                  <Check
                                    className="h-4 w-4 stroke-[2.5]"
                                    aria-hidden="true"
                                  />
                                </M3eShapeMedallion>
                              ) : isUsedBacklog ? (
                                <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-secondary-container text-secondary">
                                  <CheckCircle2
                                    className="h-4 w-4 stroke-[2.2]"
                                    aria-hidden="true"
                                  />
                                </span>
                              ) : isBacklogLocked ? (
                                <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant">
                                  <Lock
                                    className="h-4 w-4 stroke-[1.9]"
                                    aria-hidden="true"
                                  />
                                </span>
                              ) : (
                                <span className="tabular-nums flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-surface-container-highest text-xs font-bold text-on-surface">
                                  #{missionNum}
                                </span>
                              )}

                              <div className="min-w-0">
                                <p className="thai-safe truncate text-sm font-bold text-on-surface">
                                  W{backlogWeek} · {t.hub.missionLabel}
                                  {missionNum}
                                </p>
                                {isBacklogLocked && !isUsedBacklog ? (
                                  <p className="thai-safe truncate text-xs font-medium text-on-surface-variant">
                                    {isTh
                                      ? `ขาดอีก ${backlogTickets.nextUnlockSupportsNeeded} Buzz`
                                      : `${backlogTickets.nextUnlockSupportsNeeded} more Buzz`}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            {isUsedBacklog ? (
                              <span className="thai-safe shrink-0 whitespace-nowrap rounded-full bg-secondary-container px-2.5 py-1 text-[11px] font-bold text-on-secondary-container">
                                {t.submitSheet.sentSuffix}
                              </span>
                            ) : isBacklogLocked ? (
                              <span className="thai-safe shrink-0 whitespace-nowrap rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-bold text-on-surface-variant">
                                {isTh ? "ล็อก" : "Locked"}
                              </span>
                            ) : (
                              <span
                                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold ${
                                  isSelected
                                    ? "bg-[#FBBC04] text-[#2B1D00]"
                                    : "bg-honey-container text-on-honey-container"
                                }`}
                              >
                                1.5x
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* ============================================================
                    STEP 2: PASTE VIDEO LINK + COLLAPSIBLE OPTIONAL PROMPT
                   ============================================================ */}
                {step === 2 ? (
                  <div className="flex flex-col gap-3.5">
                    {/* Selected Ticket Pill Strip */}
                    <div className="flex items-center justify-between gap-2 rounded-[18px] bg-surface-container-low px-3.5 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="inline-flex h-6 items-center rounded-full bg-[#FBBC04] px-2.5 text-[11px] font-bold tabular-nums text-[#2B1D00]">
                          W{targetMissionWeek}
                        </span>
                        <span className="thai-safe truncate text-xs font-bold text-on-surface">
                          {t.hub.missionLabel}
                          {selectedMission}
                          {!isCurrentMode ? " · 1.5x" : ""}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="m3e-morph-pill thai-safe shrink-0 rounded-full bg-surface-container-lowest px-3 py-1 text-xs font-bold text-primary hover:bg-primary-container"
                      >
                        {isTh ? "เปลี่ยน" : "Change"}
                      </button>
                    </div>

                    {/* Reassuring Zero-Friction Hint: Existing clips are welcome! */}
                    <div className="flex items-start gap-2.5 rounded-[18px] bg-primary-container/65 px-3.5 py-2.5 text-xs text-on-primary-container">
                      <Sparkles
                        className="mt-0.5 h-4 w-4 shrink-0 stroke-[2]"
                        aria-hidden="true"
                      />
                      <p className="thai-safe leading-relaxed font-medium">
                        {isTh ? (
                          <>
                            <strong className="font-bold">
                              ไม่ต้องถ่ายใหม่!
                            </strong>{" "}
                            เอาคลิปเก่าที่เคยลงแล้วบน TikTok / IG Reels / Shorts มาก๊อปลิงก์วางได้เลยใน 10 วิ เพื่อให้เพื่อนๆ ช่วยกันปั๊มใจและดันคะแนนมหาลัย
                          </>
                        ) : (
                          <>
                            <strong className="font-bold">
                              No need to film a new video!
                            </strong>{" "}
                            Just paste a link to any existing TikTok, IG Reels, or YouTube Shorts clip you already posted.
                          </>
                        )}
                      </p>
                    </div>

                    {/* Primary Video URL Field (Auto-Detects Platform from Link) */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 px-1">
                        <label
                          htmlFor={primaryUrlId}
                          className="thai-safe text-xs font-bold text-on-surface"
                        >
                          {isTh
                            ? "ลิงก์คลิปเก่าหรือคลิปใหม่ (TikTok / IG Reels / Shorts)"
                            : "Existing or new video URL (TikTok / IG Reels / Shorts)"}
                        </label>
                        {isPrimaryUrlValid ? (
                          <span className="thai-safe inline-flex items-center gap-1 rounded-full bg-secondary-container px-2 py-0.5 text-[11px] font-bold text-on-secondary-container">
                            <CheckCircle2
                              className="h-3 w-3 stroke-[2.2]"
                              aria-hidden="true"
                            />
                            <span>{isTh ? "พร้อมส่ง" : "Valid"}</span>
                          </span>
                        ) : null}
                      </div>

                      <div className="relative flex items-center">
                        {detectedPrimaryPlatform ? (
                          <span className="pointer-events-none absolute left-3 inline-flex items-center gap-1.5 rounded-xl bg-surface-container-high px-2.5 py-1 text-xs font-bold text-on-surface">
                            <PlatformIcon
                              platform={detectedPrimaryPlatform}
                              className="h-3.5 w-3.5 shrink-0"
                            />
                            <span>{platformLabel(detectedPrimaryPlatform)}</span>
                          </span>
                        ) : (
                          <Link2
                            className="pointer-events-none absolute left-3.5 h-4 w-4 text-on-surface-variant stroke-[2]"
                            aria-hidden="true"
                          />
                        )}

                        <input
                          ref={urlInputRef}
                          id={primaryUrlId}
                          type="url"
                          value={primaryUrlValue}
                          onChange={(e) => handleUrlChange(0, e.target.value)}
                          placeholder={
                            isTh
                              ? "วางลิงก์คลิปเก่าหรือใหม่จาก TikTok / Reels / Shorts..."
                              : "Paste any existing or new TikTok / Reels / Shorts URL..."
                          }
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          enterKeyHint="done"
                          className={`min-h-[52px] w-full rounded-[20px] bg-surface-container-low pr-4 text-sm text-on-surface outline-none transition-colors placeholder:text-xs placeholder:text-disabled-content focus:bg-surface-container-lowest focus:ring-inset focus:ring-2 ${
                            detectedPrimaryPlatform ? "pl-28" : "pl-10"
                          } ${
                            urlError
                              ? "ring-inset ring-2 ring-error focus:ring-error"
                              : "focus:ring-[#FBBC04]"
                          }`}
                        />
                      </div>

                      {urlError ? (
                        <p className="thai-safe px-1 text-xs font-medium text-error">
                          {urlError}
                        </p>
                      ) : null}
                    </div>

                    {/* Mirror Links */}
                    {showMirrorLinks || urls.length > 1 ? (
                      <div className="flex flex-col gap-2 rounded-[22px] bg-surface-container-low p-3.5">
                        <span className="thai-safe text-xs font-bold text-on-surface">
                          {isTh ? "ลิงก์สำรอง" : "Mirror links"}
                        </span>

                        {urls.slice(1).map((url, idx) => {
                          const realIndex = idx + 1;
                          const detected = detectKnownPlatform(url);
                          return (
                            <div
                              key={realIndex}
                              className="flex items-center gap-2"
                            >
                              <div className="relative flex flex-1 items-center">
                                {detected ? (
                                  <span className="pointer-events-none absolute left-3 inline-flex items-center gap-1.5 rounded-lg bg-surface-container-high px-2 py-0.5 text-xs font-bold text-on-surface">
                                    <PlatformIcon
                                      platform={detected}
                                      className="h-3.5 w-3.5 shrink-0"
                                    />
                                    <span>{platformLabel(detected)}</span>
                                  </span>
                                ) : (
                                  <Link2
                                    className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-on-surface-variant stroke-[2]"
                                    aria-hidden="true"
                                  />
                                )}
                                <input
                                  type="url"
                                  value={url}
                                  onChange={(e) =>
                                    handleUrlChange(realIndex, e.target.value)
                                  }
                                  placeholder={t.submitSheet.urlPlaceholder}
                                  autoCorrect="off"
                                  autoCapitalize="none"
                                  spellCheck={false}
                                  className={`min-h-[44px] w-full rounded-[16px] bg-surface-container-lowest pr-3 text-sm text-on-surface outline-none focus:ring-inset focus:ring-2 focus:ring-[#FBBC04] ${
                                    detected ? "pl-28" : "pl-10"
                                  }`}
                                />
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove link ${realIndex + 1}`}
                                onClick={() => handleRemoveUrl(realIndex)}
                                className="m3e-morph-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-lowest text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
                              >
                                <Trash2
                                  className="h-4 w-4 stroke-[1.9]"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          );
                        })}

                        {urls.length < 4 ? (
                          <button
                            type="button"
                            onClick={handleAddUrl}
                            className="m3e-morph-pill thai-safe inline-flex min-h-[34px] w-fit items-center gap-1.5 rounded-full bg-surface-container-lowest px-3 text-xs font-bold text-on-surface hover:bg-surface-container"
                          >
                            <Plus
                              className="h-3.5 w-3.5 stroke-[2.2]"
                              aria-hidden="true"
                            />
                            <span>{t.submitSheet.addPlatformLink}</span>
                          </button>
                        ) : null}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleAddUrl}
                        className="m3e-morph-pill thai-safe inline-flex min-h-[36px] w-fit items-center gap-1.5 rounded-full bg-surface-container-low px-3.5 text-xs font-bold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                      >
                        <Link2
                          className="h-3.5 w-3.5 stroke-[2]"
                          aria-hidden="true"
                        />
                        <span>
                          {isTh ? "+ ลิงก์สำรอง" : "+ Mirror link"}
                        </span>
                      </button>
                    )}

                    {/* Collapsible Optional Topic & Prompt */}
                    <details
                      open={Boolean(promptError)}
                      className="m3e-details-expand group rounded-[22px] bg-surface-container-low"
                    >
                      <summary className="flex min-h-[46px] cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="thai-safe text-xs font-bold text-on-surface">
                            {isTh
                              ? "หัวข้อ & คำขอคอมเมนต์"
                              : "Topic & feedback prompt"}
                          </span>
                          <span className="thai-safe truncate rounded-full bg-surface-container-lowest px-2 py-0.5 text-[11px] font-medium text-on-surface-variant">
                            {composedHelpPrompt
                              ? composedHelpPrompt
                              : isTh
                                ? "ไม่บังคับ"
                                : "Optional"}
                          </span>
                        </div>
                        <ChevronDown
                          className="h-4 w-4 shrink-0 text-on-surface-variant transition-transform duration-200 group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>

                      <div className="flex flex-col gap-3.5 px-4 pb-4 pt-1">
                        <div className="flex flex-col gap-2">
                          <label
                            htmlFor={topicInputId}
                            className="thai-safe text-xs font-bold text-on-surface-variant"
                          >
                            {isTh ? "หัวข้อคลิป" : "Short topic"}
                          </label>
                          <input
                            id={topicInputId}
                            type="text"
                            maxLength={45}
                            value={topicTag}
                            onChange={(e) => setTopicTag(e.target.value)}
                            placeholder={
                              isTh
                                ? "เช่น รีวิว Gemini Live..."
                                : "e.g. Gemini Live demo..."
                            }
                            className="thai-safe min-h-[44px] w-full rounded-[16px] bg-surface-container-lowest px-3.5 text-sm text-on-surface outline-none placeholder:text-xs placeholder:text-disabled-content focus:ring-inset focus:ring-2 focus:ring-[#FBBC04]"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {QUICK_TOPIC_TAGS.map((tag) => {
                              const label = isTh ? tag.th : tag.en;
                              const active = topicTag === label;
                              return (
                                <button
                                  key={label}
                                  type="button"
                                  onClick={() =>
                                    setTopicTag(active ? "" : label)
                                  }
                                  className={`m3e-morph-pill thai-safe inline-flex min-h-[30px] items-center whitespace-nowrap rounded-full px-3 text-xs font-bold ${
                                    active
                                      ? "bg-[#FBBC04] text-[#2B1D00]"
                                      : "bg-surface-container-lowest text-on-surface-variant hover:text-on-surface"
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={helpPromptId}
                              className="thai-safe text-xs font-bold text-on-surface-variant"
                            >
                              {isTh
                                ? "จุดที่อยากให้เพื่อนช่วยดู"
                                : "Feedback request"}
                            </label>
                            <span className="tabular-nums text-[11px] font-medium text-on-surface-variant">
                              {composedHelpPrompt.length}/
                              {MAX_HELP_PROMPT_LENGTH}
                            </span>
                          </div>
                          <textarea
                            id={helpPromptId}
                            rows={2}
                            maxLength={MAX_HELP_PROMPT_LENGTH}
                            value={helpPrompt}
                            onChange={(e) => {
                              setHelpPrompt(e.target.value);
                              setPromptError(null);
                            }}
                            placeholder={t.submitSheet.helpPromptPlaceholder}
                            className={`thai-safe w-full resize-none rounded-[16px] bg-surface-container-lowest p-3 text-sm text-on-surface outline-none placeholder:text-xs placeholder:text-disabled-content focus:ring-inset focus:ring-2 ${
                              promptError
                                ? "ring-inset ring-2 ring-error focus:ring-error"
                                : "focus:ring-[#FBBC04]"
                            }`}
                          />
                          {promptError ? (
                            <p className="thai-safe text-xs font-medium text-error">
                              {promptError}
                            </p>
                          ) : null}
                          <div className="flex flex-wrap gap-1.5">
                            {promptSuggestions.map((suggestion) => (
                              <button
                                key={suggestion}
                                type="button"
                                onClick={() => {
                                  setHelpPrompt(suggestion);
                                  setPromptError(null);
                                }}
                                className="m3e-morph-pill thai-safe inline-flex min-h-[30px] items-center whitespace-nowrap rounded-full bg-surface-container-lowest px-2.5 py-1 text-xs font-medium text-on-surface-variant hover:bg-[#FBBC04]/20 hover:text-on-surface"
                              >
                                + {suggestion}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </details>
                  </div>
                ) : null}
              </div>

              {/* Sticky Footer */}
              <div className="flex shrink-0 items-center justify-between gap-3 pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))]">
                {step === 1 ? (
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={isPending}
                    className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center rounded-full bg-surface-container-low px-4 text-xs font-bold text-on-surface-variant hover:bg-surface-container hover:text-on-surface disabled:opacity-40"
                  >
                    {t.submitSheet.cancel}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    disabled={isPending}
                    className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface-container-low px-4 text-xs font-bold text-on-surface hover:bg-surface-container disabled:opacity-40"
                  >
                    <ArrowLeft
                      className="h-3.5 w-3.5 stroke-[2.2]"
                      aria-hidden="true"
                    />
                    <span>{isTh ? "ย้อนกลับ" : "Back"}</span>
                  </button>
                )}

                {step === 1 ? (
                  <button
                    key="submit-step-1-next"
                    type="button"
                    disabled={!isSelectedSlotValid}
                    onClick={(e) => {
                      e.preventDefault();
                      handleGoToStep(2);
                    }}
                    className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[46px] items-center gap-2 rounded-full px-5 text-sm font-bold shadow-xs"
                  >
                    <span>
                      {isSelectedSlotValid
                        ? isTh
                          ? "ถัดไป · วางลิงก์"
                          : "Next · Paste link"
                        : step1DisabledLabel}
                    </span>
                    {isSelectedSlotValid ? (
                      <ArrowRight
                        className="h-4 w-4 stroke-[2.2]"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                ) : (
                  <button
                    key="submit-step-2-submit"
                    type="submit"
                    disabled={!canSubmit}
                    aria-busy={isPending}
                    className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 text-sm font-bold shadow-xs"
                  >
                    {isPending ? (
                      <ActionLoadingIndicator />
                    ) : (
                      <Send
                        className="h-4 w-4 stroke-[2.2]"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {isPending
                        ? t.submitSheet.submitting
                        : isTh
                          ? `ส่งภารกิจ #${selectedMission}`
                          : `Submit Mission #${selectedMission}`}
                    </span>
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </div>
    </M3eBottomSheet>
  );
}
