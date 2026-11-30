"use client";

import { useEffect, useId, useRef, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import type { M3eBottomSheetElement } from "@m3e/web/bottom-sheet";
import { M3eButton } from "@m3e/react/button";
import { M3eAssistChip, M3eChipSet } from "@m3e/react/chips";
import { M3eFormField } from "@m3e/react/form-field";
import type { M3eFormFieldElement } from "@m3e/web/form-field";
import { M3eHeading } from "@m3e/react/heading";
import { M3eIconButton } from "@m3e/react/icon-button";
import { M3eTextareaAutosize } from "@m3e/react/textarea-autosize";
import type { M3eTextareaAutosizeElement } from "@m3e/web/textarea-autosize";
import { MessageSquareQuote, Send, X } from "lucide-react";
import { confirmBuzzAction } from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  MIN_WATCH_DURATION_SEC,
  QUICK_KUDOS_CHIPS,
  platformLabel,
} from "@/lib/buzz";
import { formatUniversityCompact } from "@/lib/universities";
import type {
  ClipItem,
  ConfirmBuzzResult,
  SupportSource,
} from "@/types/buzz";

export type ConfirmBuzzSuccessPayload = ConfirmBuzzResult;

interface KudosDrawerProps {
  clip: ClipItem | null;
  watchDurationSec?: number;
  source?: SupportSource;
  onClose: () => void;
  onConfirmed: (clip: ClipItem, result: ConfirmBuzzSuccessPayload) => void;
}

export function KudosDrawer({
  clip,
  watchDurationSec = MIN_WATCH_DURATION_SEC,
  source = "QUEUE",
  onClose,
  onConfirmed,
}: KudosDrawerProps) {
  const { locale, t } = useLocale();
  const textareaId = useId();
  const titleId = useId();

  const sheetRef = useRef<M3eBottomSheetElement | null>(null);
  const formFieldRef = useRef<M3eFormFieldElement | null>(null);
  const autosizeRef = useRef<M3eTextareaAutosizeElement | null>(null);

  const [message, setMessage] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMessage("");
    setErrorText(null);
    setSubmitting(false);
    requestAnimationFrame(() => {
      formFieldRef.current?.notifyControlStateChange(false);
      autosizeRef.current?.reset();
    });
  }, [clip?.clip_id]);

  const syncFormField = (checkValidity = false) => {
    requestAnimationFrame(() => {
      formFieldRef.current?.notifyControlStateChange(checkValidity);
      autosizeRef.current?.resizeToFitContent(true);
    });
  };

  const handleQuickChip = (chipText: string) => {
    const trimmed = message.trim();
    const next =
      trimmed.length === 0 ? chipText : `${trimmed} ${chipText}`.slice(0, 280);
    setMessage(next);
    if (next.trim().length >= 5) {
      setErrorText(null);
    }
    syncFormField(false);
  };

  const submitKudos = async () => {
    if (!clip || submitting) return;

    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setErrorText(t.kudosDrawer.errMinChars);
      toast.warning(t.kudosDrawer.errMinChars, { duration: 4000 });
      syncFormField(true);
      return;
    }
    if (trimmed.length > 280) {
      setErrorText(`${trimmed.length}/280`);
      toast.warning(`${trimmed.length}/280`, { duration: 4000 });
      syncFormField(true);
      return;
    }

    setSubmitting(true);
    setErrorText(null);
    const toastId = toast.loading(t.kudosDrawer.sending);

    const result = await confirmBuzzAction({
      clip_id: clip.clip_id,
      kudos_message: trimmed,
      watch_duration_sec: Math.max(MIN_WATCH_DURATION_SEC, Math.floor(watchDurationSec)),
      source,
    });

    if (!result.ok || !result.data) {
      setSubmitting(false);
      const errMsg = result.error ?? t.kudosDrawer.errMinChars;
      setErrorText(errMsg);
      toast.update(toastId, {
        type: "error",
        title: errMsg,
        duration: 6000,
      });
      syncFormField(true);
      return;
    }

    toast.dismiss(toastId);
    setSubmitting(false);
    onConfirmed(clip, result.data);
  };

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitKudos();
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void submitKudos();
    }
  };

  const trimmedLen = message.trim().length;
  const isLengthValid = trimmedLen >= 5 && trimmedLen <= 280;
  const chips = QUICK_KUDOS_CHIPS[locale];

  return (
    <M3eBottomSheet
      ref={sheetRef}
      open={Boolean(clip)}
      modal
      handle
      hideable
      detents={["fit", "half"]}
      aria-labelledby={titleId}
      onClosed={() => {
        if (clip) onClose();
      }}
    >
      {clip ? (
        <>
          <div
            slot="header"
            className="flex items-start justify-between gap-3 pb-2"
          >
            <div className="min-w-0">
              <M3eHeading
                id={titleId}
                variant="title"
                size="large"
                emphasized
                level={2}
                className="thai-safe text-[#1A1A18]"
              >
                {t.kudosDrawer.sendingTo} {clip.creator_name}
              </M3eHeading>
              <p className="thai-safe mt-1 text-sm text-[#575752]">
                <span className="tabular-nums">{clip.creator_gsa_id}</span> ·{" "}
                {formatUniversityCompact(clip.creator_university, locale) ||
                  clip.creator_university}{" "}
                · {t.queueCard.missionPrefix}
                {clip.mission_number} ({platformLabel(clip.platform)})
              </p>
            </div>

            <M3eIconButton
              aria-label={t.kudosDrawer.closeAria}
              onClick={onClose}
              className="min-h-[48px] min-w-[48px] shrink-0"
            >
              <X className="h-[18px] w-[18px] text-[#575752] stroke-[1.5]" aria-hidden="true" />
            </M3eIconButton>
          </div>

          <div className="flex flex-col gap-4 pb-4">
            {/* Creator's Help Prompt Reminder */}
            {clip.help_prompt && clip.help_prompt.trim().length > 0 ? (
              <div className="flex items-start gap-2 rounded-xl border border-[#1A73E8]/25 bg-[#E8F0FE] px-3 py-2.5">
                <MessageSquareQuote
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#174EA6] stroke-[1.75]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="thai-safe text-xs font-semibold text-[#174EA6]">
                    {t.kudosDrawer.creatorAskLabel}
                  </p>
                  <p className="thai-safe text-sm font-medium text-[#1A1A18]">
                    {clip.help_prompt}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Source Honey Eligibility Banner */}
            <div
              className={`thai-safe rounded-xl border px-3 py-2 text-xs font-medium ${
                source === "QUEUE"
                  ? "border-[#FBBC04]/45 bg-[#FEF7E0] text-[#291F00]"
                  : "border-[rgba(26,26,24,0.1)] bg-[#F1F1EE] text-[#575752]"
              }`}
            >
              {source === "QUEUE"
                ? `🍯 ${t.kudosDrawer.queueEligibleNote}`
                : t.kudosDrawer.directoryIneligibleNote}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[#575752]">
                {t.kudosDrawer.quickChipsLabel}
              </span>
              <M3eChipSet aria-label={t.kudosDrawer.quickChipsLabel}>
                {chips.map((chip) => (
                  <M3eAssistChip
                    key={chip}
                    variant="outlined"
                    onClick={() => handleQuickChip(chip)}
                  >
                    <span className="thai-safe">{chip}</span>
                  </M3eAssistChip>
                ))}
              </M3eChipSet>
            </div>

            <form
              onSubmit={handleFormSubmit}
              noValidate
              className="flex flex-col gap-3"
            >
              <div className="field-group">
                <M3eFormField
                  ref={formFieldRef}
                  variant="outlined"
                  hideSubscript="never"
                  error={Boolean(errorText)}
                  className="w-full"
                >
                  <label slot="label" htmlFor={textareaId}>
                    {t.kudosDrawer.inputLabel}
                  </label>
                  <textarea
                    id={textareaId}
                    name="kudos_message"
                    required
                    minLength={5}
                    maxLength={280}
                    value={message}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMessage(val);
                      if (errorText && val.trim().length >= 5) {
                        setErrorText(null);
                      }
                    }}
                    onBlur={() => {
                      if (message.length > 0 && message.trim().length < 5) {
                        setErrorText(t.kudosDrawer.errMinChars);
                      }
                    }}
                    onKeyDown={handleTextareaKeyDown}
                    placeholder={t.kudosDrawer.inputPlaceholder}
                    className="thai-safe"
                  />
                  <span slot="hint">{t.kudosDrawer.minCharsHint}</span>
                  {errorText ? <span slot="error">{errorText}</span> : null}
                </M3eFormField>
                <M3eTextareaAutosize
                  ref={autosizeRef}
                  htmlFor={textareaId}
                  minRows={2}
                  maxRows={5}
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span
                  className={`tabular-nums text-xs font-medium ${
                    isLengthValid ? "text-[#188038]" : "text-[#575752]"
                  }`}
                >
                  {trimmedLen}/280
                </span>

                <div className="flex items-center gap-2">
                  <M3eButton
                    type="button"
                    variant="text"
                    onClick={onClose}
                    className="min-h-[48px]"
                  >
                    {t.kudosDrawer.cancel}
                  </M3eButton>
                  <M3eButton
                    type="submit"
                    variant="filled"
                    disabled={submitting}
                    className="buzz-btn-unlocked min-h-[48px]"
                  >
                    <Send slot="icon" className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                    {submitting ? t.kudosDrawer.sending : t.kudosDrawer.submit}
                  </M3eButton>
                </div>
              </div>
            </form>
          </div>
        </>
      ) : null}
    </M3eBottomSheet>
  );
}
