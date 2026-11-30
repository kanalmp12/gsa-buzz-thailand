"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import { M3eDialog } from "@m3e/react/dialog";
import { M3eButton } from "@m3e/react/button";
import { M3eButtonGroup } from "@m3e/react/button-group";
import { M3eHeading } from "@m3e/react/heading";
import { M3eIconButton } from "@m3e/react/icon-button";
import { Check, Lock, Plus, Ticket, Trash2, X } from "lucide-react";
import { submitMissionClipAction } from "@/app/actions";
import { detectPlatform, isValidVideoUrl, platformLabel } from "@/lib/buzz";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useModalPresence } from "@/components/shell/SnackbarContext";

interface SubmitMissionSheetProps {
  open: boolean;
  onClose: () => void;
  initialMission?: 1 | 2 | 3;
}

export function SubmitMissionSheet({
  open,
  onClose,
  initialMission,
}: SubmitMissionSheetProps) {
  const { ticketSummary, setMyClips, refreshAppData } = useAppShell();
  const { t } = useLocale();
  useModalPresence("submit-mission-sheet", open);

  const titleId = useId();

  const [isDesktop, setIsDesktop] = useState(false);
  const [urls, setUrls] = useState<string[]>([""]);
  const [selectedMission, setSelectedMission] = useState<1 | 2 | 3>(1);
  const [urlError, setUrlError] = useState<string | null>(null);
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

    setUrls([""]);
    setUrlError(null);

    const unlockedSlots = ticketSummary.slots.filter((s) => s.state === "unlocked");
    if (
      initialMission &&
      unlockedSlots.some((s) => s.missionNumber === initialMission)
    ) {
      setSelectedMission(initialMission);
    } else if (unlockedSlots.length > 0) {
      setSelectedMission(unlockedSlots[0].missionNumber);
    }
  }, [open, initialMission, ticketSummary.slots]);

  const isAllUsed = ticketSummary.remainingUnlockedCount === 0;
  const canSubmit = !isAllUsed && !isPending;

  function handleUrlChange(index: number, nextValue: string) {
    setUrls((prev) => prev.map((item, idx) => (idx === index ? nextValue : item)));
    setUrlError(null);
  }

  function handleAddUrl() {
    if (urls.length >= 4 || isAllUsed) return;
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
    if (isAllUsed) {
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

    const chosenSlot = ticketSummary.slots.find(
      (s) => s.missionNumber === selectedMission,
    );
    if (!chosenSlot || chosenSlot.state !== "unlocked") {
      toast.warning(t.submitSheet.errSlotLocked, { duration: 4500 });
      return;
    }

    startTransition(async () => {
      const submitPromise = submitMissionClipAction({
        video_urls: validUrls,
        mission_number: selectedMission,
      }).then((result) => {
        if (!result.ok || !result.data) {
          throw new Error(result.error ?? t.submitSheet.errorTitle);
        }
        return result.data;
      });

      try {
        const createdClip = await toast.promise(submitPromise, {
          loading: t.submitSheet.submitting,
          success: `${t.submitSheet.successToastPrefix}${selectedMission} ${t.submitSheet.successToastSuffix}`,
          error: (err) =>
            err instanceof Error ? err.message : t.submitSheet.errorTitle,
        });

        setMyClips((prev) => {
          const filtered = prev.filter((c) => c.clip_id !== createdClip.clip_id);
          return [...filtered, createdClip].sort(
            (a, b) => a.mission_number - b.mission_number,
          );
        });

        refreshAppData();
        onClose();
      } catch {
        // Error surfaced by Ding toast.promise
      }
    });
  }

  const formContent = (
    <div className="flex flex-col gap-4 pb-2">
      {/* Ticket Status Banner */}
      <div
        className={
          ticketSummary.remainingUnlockedCount > 0
            ? "flex items-start justify-between gap-3 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#FEF7E0] px-4 py-3 text-[#291F00]"
            : "flex items-start justify-between gap-3 rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F1F1EE] px-4 py-3 text-[#1A1A18]"
        }
      >
        <div className="flex items-start gap-3">
          <Ticket
            className="mt-1 h-4 w-4 shrink-0 text-[#8A5300] stroke-[1.5]"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <span className="tabular-nums text-sm font-semibold">
              {ticketSummary.submittedCount} {t.submitSheet.ticketsUsedSuffix}
            </span>
            {ticketSummary.submittedCount >= 3 ? (
              <span className="thai-safe text-xs text-[#575752]">
                {t.submitSheet.allSubmittedMsg} ({ticketSummary.weekId})
              </span>
            ) : ticketSummary.remainingUnlockedCount > 0 ? (
              <span className="thai-safe text-xs text-[#291F00]">
                {t.submitSheet.unlockedReadyPrefix ? `${t.submitSheet.unlockedReadyPrefix} ` : ""}
                {ticketSummary.remainingUnlockedCount} {t.submitSheet.unlockedReadySuffix}
                {ticketSummary.nextUnlockSupportsNeeded > 0
                  ? ` · ${t.submitSheet.morePeerPrefix} ${ticketSummary.nextUnlockSupportsNeeded} ${t.submitSheet.morePeerSuffix}`
                  : ""}
              </span>
            ) : (
              <span className="thai-safe text-xs text-[#575752]">
                {t.submitSheet.lockedMsgPrefix}{" "}
                <strong className="tabular-nums font-semibold text-[#1A1A18]">
                  {ticketSummary.nextUnlockSupportsNeeded}
                </strong>{" "}
                {t.submitSheet.lockedMsgSuffix}
                {ticketSummary.unlockedCount + 1}
              </span>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {/* Multi-link Video URLs (1-4) */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="thai-safe text-xs font-medium text-[#575752]">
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
                      <span className="pointer-events-none absolute left-3 inline-flex items-center gap-2 rounded-md border border-[rgba(26,26,24,0.08)] bg-[#F1F1EE] px-2 py-1 text-xs font-medium text-[#1A1A18]">
                        <PlatformIcon platform={detected} className="h-4 w-4 shrink-0" />
                        <span>{label}</span>
                      </span>

                      <input
                        id={inputId}
                        aria-label={`${t.submitSheet.urlLabelPrefix} ${index + 1}`}
                        type="url"
                        disabled={isAllUsed}
                        value={url}
                        onChange={(e) => handleUrlChange(index, e.target.value)}
                        placeholder={t.submitSheet.urlPlaceholder}
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        enterKeyHint={index === urls.length - 1 ? "done" : "next"}
                        className={`min-h-[48px] w-full rounded-xl border bg-white pl-32 pr-3 text-base text-[#1A1A18] outline-none transition-colors placeholder:text-xs placeholder:text-[#7A7A74] disabled:bg-[#F1F1EE] disabled:text-[#7A7A74] ${
                          urlError
                            ? "border-[#D93025] focus:border-[#D93025]"
                            : "border-[rgba(26,26,24,0.16)] focus:border-[#1A73E8]"
                        }`}
                      />
                    </div>

                    {urls.length > 1 ? (
                      <button
                        type="button"
                        aria-label={`Remove link ${index + 1}`}
                        onClick={() => handleRemoveUrl(index)}
                        disabled={isAllUsed}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[rgba(26,26,24,0.08)] bg-[#F7F7F5] text-[#575752] transition-colors hover:bg-[#EFEFEA] hover:text-[#D93025]"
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
            <p className="thai-safe text-xs text-[#D93025]">{urlError}</p>
          ) : (
            <p className="thai-safe text-xs text-[#575752]">{t.submitSheet.urlHint}</p>
          )}

          {urls.length < 4 && !isAllUsed ? (
            <button
              type="button"
              onClick={handleAddUrl}
              className="thai-safe inline-flex min-h-[40px] w-fit items-center gap-2 rounded-xl border border-[rgba(26,26,24,0.12)] bg-[#F7F7F5] px-3 py-2 text-xs font-medium text-[#1A1A18] transition-colors hover:bg-[#EFEFEA]"
            >
              <Plus className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              <span>{t.submitSheet.addPlatformLink}</span>
            </button>
          ) : null}
        </div>

        {/* Mission #1 / #2 / #3 Selector */}
        <div className="flex flex-col gap-2">
          <span className="thai-safe text-xs font-medium text-[#575752]">
            {t.submitSheet.selectMission}
          </span>
          <M3eButtonGroup
            variant="connected"
            size="small"
            className="w-full"
            aria-label={t.submitSheet.selectMission}
          >
            {ticketSummary.slots.map((slot) => {
              const isUsed = slot.state === "used";
              const isLocked = slot.state === "locked";
              const isSelected =
                slot.state === "unlocked" && selectedMission === slot.missionNumber;

              return (
                <M3eButton
                  key={slot.missionNumber}
                  type="button"
                  variant="tonal"
                  toggle
                  selected={isSelected}
                  disabled={isUsed || isLocked}
                  onClick={() => {
                    if (slot.state === "unlocked") {
                      setSelectedMission(slot.missionNumber);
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
                    ? `#${slot.missionNumber} ${t.submitSheet.sentSuffix}`
                    : isLocked
                      ? `#${slot.missionNumber} (${slot.requiredSupports})`
                      : `${t.hub.missionLabel}${slot.missionNumber}`}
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
            "--m3e-dialog-max-width": "540px",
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
          <p className="thai-safe text-sm text-[#575752]">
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
          <span className="thai-safe text-xs text-[#575752]">
            {ticketSummary.weekId} · {t.submitSheet.subtitle}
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
