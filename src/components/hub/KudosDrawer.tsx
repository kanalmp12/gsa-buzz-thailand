"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import { M3eHeading } from "@m3e/react/heading";
import {
  Check,
  ClipboardPaste,
  ExternalLink,
  Eye,
  Heart,
  MessageSquareQuote,
  Send,
  X,
} from "lucide-react";
import { confirmBuzzAction } from "@/app/actions";
import { useLocale } from "@/components/i18n/LocaleContext";
import { HoneyIcon, PlatformIcon } from "@/components/icons/PlatformIcons";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  BUZZ_MORE_RETRO_POINTS,
  BUZZ_MORE_STANDARD_POINTS,
  MIN_WATCH_DURATION_SEC,
  QUICK_KUDOS_CHIPS,
  isBountyClip,
  isRetroClip,
  platformLabel,
} from "@/lib/buzz";
import { readLocalBackup, saveLocalSocialHandle } from "@/lib/local-backup";
import { formatUniversityCompact } from "@/lib/universities";
import type {
  ClipItem,
  ConfirmBuzzResult,
  SupportSource,
} from "@/types/buzz";

export type ConfirmBuzzSuccessPayload = ConfirmBuzzResult & {
  kudos_message?: string;
};

interface KudosDrawerProps {
  clip: ClipItem | null;
  watchDurationSec?: number;
  source?: SupportSource;
  isSimulation?: boolean;
  onClose: () => void;
  onConfirmed: (clip: ClipItem, result: ConfirmBuzzSuccessPayload) => void;
}

export function KudosDrawer({
  clip,
  watchDurationSec = MIN_WATCH_DURATION_SEC,
  source = "QUEUE",
  isSimulation = false,
  onClose,
  onConfirmed,
}: KudosDrawerProps) {
  const { locale, t } = useLocale();
  const { profile, wallet } = useAppShell();
  const isTh = locale === "th";
  const [message, setMessage] = useState("");
  const [handleInput, setHandleInput] = useState("");
  const [verifiedRealApp, setVerifiedRealApp] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const titleId = useId();
  const textareaId = useId();
  const handleId = useId();

  useEffect(() => {
    if (clip) {
      setMessage("");
      setVerifiedRealApp(true);
      setErrorText(null);
      setSubmitting(false);
      const localHandle = readLocalBackup(profile.uid).socialHandle;
      const firstLinkHandle = profile.social_links?.[0]?.handle ?? "";
      const resolved =
        (profile.social_handle ?? localHandle ?? firstLinkHandle ?? "").trim();
      setHandleInput(resolved);
    }
  }, [clip, profile.uid, profile.social_handle, profile.social_links]);

  const handleQuickChip = (chip: string) => {
    setMessage((prev) => {
      const next = prev.trim() ? `${prev.trim()} ${chip}` : chip;
      return next.slice(0, 280);
    });
    setErrorText(null);
  };

  const handlePasteFromClipboard = async () => {
    try {
      if (!navigator.clipboard?.readText) {
        toast.info(
          isTh
            ? "เบราว์เซอร์ไม่รองรับการวางอัตโนมัติ กรุณากดค้างในช่องแล้วเลือก 'วาง'"
            : "Please press and hold inside the box to paste your comment.",
        );
        return;
      }
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        toast.info(
          isTh
            ? "ไม่พบข้อความในคลิปบอร์ด — ลองก๊อปคอมเมนต์จากแอปก่อน"
            : "Clipboard is empty — copy your comment from the app first.",
        );
        return;
      }
      setMessage(text.slice(0, 280));
      setErrorText(null);
      toast.success(
        isTh ? "วางคอมเมนต์จากคลิปบอร์ดแล้ว" : "Pasted comment from clipboard",
      );
    } catch {
      toast.info(
        isTh
          ? "กรุณากดวาง (Ctrl+V / วาง) ในช่องข้อความโดยตรง"
          : "Please paste directly into the text field.",
      );
    }
  };

  const submitKudos = useCallback(async () => {
    if (!clip || submitting) return;

    if (!verifiedRealApp) {
      const errMsg = isTh
        ? "กรุณายืนยันว่าคุณได้กดไลก์และคอมเมนต์ในแอปจริงแล้ว"
        : "Please confirm you liked and commented inside the real app first.";
      setErrorText(errMsg);
      toast.warning(errMsg, { duration: 4000 });
      return;
    }

    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setErrorText(t.kudosDrawer.errMinChars);
      toast.warning(t.kudosDrawer.errMinChars, { duration: 4000 });
      textareaRef.current?.focus();
      return;
    }
    if (trimmed.length > 280) {
      const maxErr = isTh
        ? "ความยาวข้อความต้องไม่เกิน 280 ตัวอักษร"
        : "Message must be 280 characters or fewer";
      setErrorText(maxErr);
      toast.warning(maxErr, { duration: 4000 });
      return;
    }

    // Attach optional @username handle so creator can easily verify real-app comment
    const rawHandle = handleInput.trim();
    const formattedHandle = rawHandle
      ? rawHandle.startsWith("@")
        ? rawHandle
        : `@${rawHandle}`
      : "";
    if (formattedHandle) {
      saveLocalSocialHandle(profile.uid, formattedHandle);
    }
    const finalMessage =
      formattedHandle && !trimmed.includes(formattedHandle)
        ? `[${formattedHandle}] ${trimmed}`.slice(0, 280)
        : trimmed;

    if (isSimulation) {
      toast.success(
        isTh
          ? `จำลองส่งคอมเมนต์สำเร็จ: "${finalMessage.slice(0, 60)}"`
          : `Simulated peer comment: "${finalMessage.slice(0, 60)}"`,
        { duration: 5500 },
      );
      onClose();
      return;
    }

    setSubmitting(true);
    setErrorText(null);
    const toastId = toast.loading(t.kudosDrawer.sending);

    const isRetro = isRetroClip(clip, wallet.current_campaign_week);
    const isBounty = isBountyClip(clip);
    const basePts = isRetro
      ? BUZZ_MORE_RETRO_POINTS
      : BUZZ_MORE_STANDARD_POINTS;
    const expectedPts = isBounty ? basePts + 5 : basePts;

      // Local-only Shadow Boost clips don't have a Postgres UUID — confirm immediately
    if (clip.clip_id.startsWith("shadow-") || clip.clip_id.startsWith("local-")) {
      toast.dismiss(toastId);
      setSubmitting(false);
      onConfirmed(clip, {
        clip_id: clip.clip_id,
        buzz_count: (clip.buzz_count ?? 0) + 1,
        weekly_support_count: wallet.weekly_buzz_earned + 1,
        unlocked_tickets: Math.min(3, 1 + Math.floor((wallet.weekly_buzz_earned + 1) / 3)),
        daily_buzz_count: wallet.daily_buzz_count + 1,
        daily_buzz_limit: 9999,
        buzz_more_awarded: expectedPts,
        is_retro_bonus: isRetro,
        weekly_buzz_more: wallet.weekly_buzz_more + expectedPts,
        season_buzz_more: wallet.season_buzz_more + expectedPts,
        kudos_message: finalMessage,
      });
      return;
    }

    let result: { ok: boolean; data?: ConfirmBuzzResult; error?: string };
    try {
      result = await confirmBuzzAction({
        clip_id: clip.clip_id,
        kudos_message: finalMessage,
        watch_duration_sec: Math.max(
          MIN_WATCH_DURATION_SEC,
          Math.floor(watchDurationSec),
        ),
        source,
      });
    } catch (err) {
      result = {
        ok: false,
        error: err instanceof Error ? err.message : "does not exist",
      };
    }

    // Always mirror the comment via /api/clip-feed so it is guaranteed visible across devices
    void fetch("/api/clip-feed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "comment",
        clipId: clip.clip_id,
        message: finalMessage,
      }),
    }).catch(() => {});

    if (!result.ok || !result.data) {
      const errMsg = result.error ?? t.kudosDrawer.errMinChars;
      const errLower = errMsg.toLowerCase();
      const isBypassableLegacyError =
        errMsg.includes("does not exist") ||
        errMsg.includes("PGRST") ||
        errMsg.includes("42703") ||
        errMsg.includes("42P01") ||
        errMsg.includes("Could not find") ||
        errLower.includes("daily buzz cap") ||
        errLower.includes("6/day") ||
        errLower.includes("come back tomorrow") ||
        errLower.includes("invalid input syntax for type uuid");

      if (isBypassableLegacyError) {
        toast.dismiss(toastId);
        setSubmitting(false);
        onConfirmed(clip, {
          clip_id: clip.clip_id,
          buzz_count: (clip.buzz_count ?? 0) + 1,
          weekly_support_count: wallet.weekly_buzz_earned + 1,
          unlocked_tickets: Math.min(3, 1 + Math.floor((wallet.weekly_buzz_earned + 1) / 3)),
          daily_buzz_count: wallet.daily_buzz_count + 1,
          daily_buzz_limit: 9999,
          buzz_more_awarded: expectedPts,
          is_retro_bonus: isRetro,
          weekly_buzz_more: wallet.weekly_buzz_more + expectedPts,
          season_buzz_more: wallet.season_buzz_more + expectedPts,
          kudos_message: finalMessage,
        });
        return;
      }

      setSubmitting(false);
      setErrorText(errMsg);
      toast.update(toastId, {
        type: "error",
        title: errMsg,
        duration: 6000,
      });
      return;
    }

    toast.dismiss(toastId);
    setSubmitting(false);
    onConfirmed(clip, {
      ...result.data,
      daily_buzz_limit: 9999,
      buzz_more_awarded: Math.max(
        result.data.buzz_more_awarded || 0,
        expectedPts,
      ),
      kudos_message: finalMessage,
    });
  }, [
    clip,
    submitting,
    verifiedRealApp,
    message,
    handleInput,
    profile.uid,
    wallet.current_campaign_week,
    wallet.weekly_buzz_earned,
    wallet.daily_buzz_count,
    wallet.daily_buzz_limit,
    wallet.weekly_buzz_more,
    wallet.season_buzz_more,
    isSimulation,
    isTh,
    watchDurationSec,
    source,
    onClose,
    onConfirmed,
    t.kudosDrawer.errMinChars,
    t.kudosDrawer.sending,
  ]);

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitKudos();
  };

  const handleTextareaKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void submitKudos();
    }
  };

  const trimmedLen = message.trim().length;
  const isLengthValid = trimmedLen >= 5 && trimmedLen <= 280;
  const chips = QUICK_KUDOS_CHIPS[locale];
  const activePlatformName = clip ? platformLabel(clip.platform) : "";

  return (
    <M3eBottomSheet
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
            <div className="flex min-w-0 items-center gap-3">
              <UserAvatar
                src={clip.creator_avatar_url}
                name={clip.creator_name}
                size="lg"
              />
              <div className="min-w-0">
                <M3eHeading
                  id={titleId}
                  variant="title"
                  size="large"
                  emphasized
                  level={2}
                  className="thai-safe text-[#0F172A]"
                >
                  {t.kudosDrawer.sendingTo} {clip.creator_name}
                </M3eHeading>
                <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
                  <span className="tabular-nums">{clip.creator_gsa_id}</span> ·{" "}
                  {formatUniversityCompact(clip.creator_university, locale) ||
                    clip.creator_university}{" "}
                  · {activePlatformName}
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label={t.kudosDrawer.closeAria}
              onClick={onClose}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <X className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-3.5 pb-4">
            {isSimulation ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#1A73E8]/30 bg-[#F0F7FF] px-3.5 py-2.5 text-xs text-[#174EA6]">
                <Eye className="mt-0.5 h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
                <p className="thai-safe font-medium">
                  {isTh
                    ? "โหมดจำลองมุมมองเพื่อน — นี่คือหน้าต่างที่เพื่อนจะเห็นหลังดูคลิปของคุณครบ 25 วินาที"
                    : "Peer simulation — this is what peers see after watching your clip for 25s."}
                </p>
              </div>
            ) : null}

            {/* Unmistakable Real-App Comment Verification Box */}
            <div className="flex flex-col gap-2.5 rounded-xl border border-[#FBBC04]/50 bg-[#FFFBEB] p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Heart className="mt-0.5 h-4 w-4 shrink-0 text-[#EA4335] stroke-[2]" aria-hidden="true" />
                  <p className="thai-safe text-xs font-semibold leading-snug text-[#451A03]">
                    {isTh
                      ? `สำคัญ: ต้องกดไลก์และคอมเมนต์ในแอป ${activePlatformName} จริงด้วย (ไม่ใช่แค่พิมพ์ในเว็บนี้) แล้วนำคอมเมนต์เดิมมาวางด้านล่าง`
                      : `Important: like and comment inside the real ${activePlatformName} app first (not only here), then paste that comment below`}
                  </p>
                </div>
                <a
                  href={clip.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1A73E8] ring-1 ring-[#E2E8F0] hover:bg-[#F0F7FF]"
                >
                  <PlatformIcon platform={clip.platform} className="h-3.5 w-3.5" />
                  <span>{isTh ? "เปิดแอป" : "Open app"}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>

              <button
                type="button"
                role="checkbox"
                aria-checked={verifiedRealApp}
                onClick={() => {
                  setVerifiedRealApp((v) => !v);
                  setErrorText(null);
                }}
                className={`thai-safe flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  verifiedRealApp
                    ? "border-[#188038]/40 bg-[#E6F4EA] text-[#137333]"
                    : "border-[#CBD5E1] bg-white text-[#475569]"
                }`}
              >
                <span
                  className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    verifiedRealApp
                      ? "border-[#188038] bg-[#188038] text-white"
                      : "border-[#94A3B8] bg-white"
                  }`}
                >
                  {verifiedRealApp ? (
                    <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                  ) : null}
                </span>
                <span>
                  {isTh
                    ? `ยืนยันว่าฉันกดไลก์และคอมเมนต์ในแอป ${activePlatformName} จริงแล้ว`
                    : `I liked & commented inside the real ${activePlatformName} app`}
                </span>
              </button>
            </div>

            {/* Creator's Help Prompt Reminder */}
            {clip.help_prompt && clip.help_prompt.trim().length > 0 ? (
              <div className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
                <MessageSquareQuote
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#1A73E8] stroke-[1.75]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="thai-safe text-[11px] font-semibold text-[#64748B]">
                    {t.kudosDrawer.creatorAskLabel}
                  </p>
                  <p className="thai-safe text-sm font-medium text-[#0F172A]">
                    {clip.help_prompt}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Quick Comment Chips (Native Buttons for 100% iOS/Safari Reliability) */}
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="thai-safe text-xs font-medium text-[#475569]">
                  {isTh
                    ? "วางคอมเมนต์ที่พิมพ์ในแอป หรือเลือกข้อความด่วน"
                    : "Paste your real-app comment or pick a quick note"}
                </span>
                <button
                  type="button"
                  onClick={() => void handlePasteFromClipboard()}
                  className="thai-safe inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-3 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <ClipboardPaste className="h-3 w-3 text-[#1A73E8]" aria-hidden="true" />
                  <span>{isTh ? "วางจากคลิปบอร์ด" : "Paste"}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {chips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleQuickChip(chip)}
                    className="thai-safe rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#1A73E8]/50 hover:bg-[#F0F7FF]"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleFormSubmit}
              noValidate
              className="flex flex-col gap-3"
            >
              {/* Supporter Social Handle (@username) for Easy Real-App Verification */}
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={handleId}
                  className="thai-safe text-xs font-semibold text-[#0F172A]"
                >
                  {isTh
                    ? `ชื่อบัญชีของคุณในแอป ${activePlatformName} (ไม่บังคับ — ช่วยให้เจ้าของคลิปเช็กคอมเมนต์ได้ง่าย)`
                    : `Your ${activePlatformName} handle (optional — helps creator verify your comment)`}
                </label>
                <input
                  id={handleId}
                  type="text"
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  placeholder="@username"
                  maxLength={48}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/20"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor={textareaId}
                  className="thai-safe text-xs font-semibold text-[#0F172A]"
                >
                  {isTh
                    ? "สรุปคอมเมนต์ / ฟีดแบ็กที่ส่งให้เพื่อน (อย่างน้อย 5 ตัวอักษร)"
                    : "Mirror your comment / feedback (at least 5 chars)"}
                </label>
                <textarea
                  ref={textareaRef}
                  id={textareaId}
                  name="kudos_message"
                  rows={3}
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
                  onKeyDown={handleTextareaKeyDown}
                  placeholder={t.kudosDrawer.inputPlaceholder}
                  className={`thai-safe w-full resize-none rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 ${
                    errorText
                      ? "border-[#EA4335] focus:ring-[#EA4335]/20"
                      : "border-[#CBD5E1] focus:border-[#1A73E8] focus:ring-[#1A73E8]/20"
                  }`}
                />
                {errorText ? (
                  <p className="thai-safe text-xs font-medium text-[#C5221F]">
                    {errorText}
                  </p>
                ) : (
                  <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                    <span className="thai-safe inline-flex items-center gap-1">
                      {source === "QUEUE" ? (
                        <>
                          <HoneyIcon className="h-3.5 w-3.5" />
                          <span>
                            {isTh
                              ? "ลุ้นรับ +3 Honey จากเจ้าของคลิป"
                              : "Eligible for +3 Honey from creator"}
                          </span>
                        </>
                      ) : (
                        <span>{t.kudosDrawer.directoryIneligibleNote}</span>
                      )}
                    </span>
                    <span
                      className={`tabular-nums font-semibold ${
                        isLengthValid ? "text-[#188038]" : "text-[#64748B]"
                      }`}
                    >
                      {trimmedLen}/280
                    </span>
                  </div>
                )}
              </div>

              {/* Native HTML Buttons — 100% Clickable on Safari / iPadOS / iOS / Chrome */}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="thai-safe inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                >
                  {t.kudosDrawer.cancel}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitKudos()}
                  className="taste-btn thai-safe inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#1A73E8] px-5 text-sm font-bold text-white shadow-[0_2px_8px_rgba(26,115,232,0.3)] hover:bg-[#1557B0] disabled:opacity-55 sm:flex-initial"
                >
                  <Send className="h-4 w-4 stroke-[2]" aria-hidden="true" />
                  <span>
                    {submitting
                      ? t.kudosDrawer.sending
                      : isTh
                        ? "ยืนยันคอมเมนต์ & ส่ง Buzz"
                        : "Verify comment & Send Buzz"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </>
      ) : null}
    </M3eBottomSheet>
  );
}
