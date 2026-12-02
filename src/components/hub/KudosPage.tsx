"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import { M3eHeading } from "@m3e/react/heading";
import { ActionLoadingIndicator } from "@/components/shared/ActionLoadingIndicator";
import {
  ArrowLeft,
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
import { M3eShapeMedallion } from "@/components/profile/M3eExpressivePrimitives";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { useAppShell } from "@/components/shell/AppShellContext";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import {
  QUICK_KUDOS_CHIPS,
  platformLabel,
} from "@/lib/buzz";
import { formatUniversityCompact } from "@/lib/universities";
import type {
  ClipItem,
  ConfirmBuzzResult,
  SupportSource,
} from "@/types/buzz";

export type ConfirmBuzzSuccessPayload = ConfirmBuzzResult & {
  kudos_message?: string;
};

interface KudosPageProps {
  clip: ClipItem | null;
  watchSessionId?: string;
  source?: SupportSource;
  isSimulation?: boolean;
  presentation?: "fullscreen" | "embedded";
  onClose: () => void;
  onConfirmed: (clip: ClipItem, result: ConfirmBuzzSuccessPayload) => void;
}

export function KudosPage({
  clip,
  watchSessionId = "",
  source = "QUEUE",
  isSimulation = false,
  presentation = "fullscreen",
  onClose,
  onConfirmed,
}: KudosPageProps) {
  const isEmbedded = presentation === "embedded";
  const { locale, t } = useLocale();
  const { profile, equippedFrame, wallet } = useAppShell();
  const isTh = locale === "th";
  const [message, setMessage] = useState("");
  const [handleInput, setHandleInput] = useState("");
  const [verifiedRealApp, setVerifiedRealApp] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isDraggingChips, setIsDraggingChips] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const verifyRef = useRef<HTMLInputElement | null>(null);
  const chipsRailRef = useRef<HTMLDivElement | null>(null);
  const suppressChipClickRef = useRef(false);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();
  const verifyId = useId();
  const textareaId = useId();
  const handleId = useId();
  const errorId = useId();
  const hintId = useId();
  const formId = useId();

  useEffect(() => {
    const rail = chipsRailRef.current;
    if (!rail || !clip) return;
    const handleWheel = (event: WheelEvent) => {
      if (
        Math.abs(event.deltaY) > Math.abs(event.deltaX) &&
        rail.scrollWidth > rail.clientWidth
      ) {
        event.preventDefault();
        rail.scrollLeft += event.deltaY;
      }
    };
    rail.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      rail.removeEventListener("wheel", handleWheel);
    };
  }, [clip]);

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    };
  }, []);

  const handleChipsPointerDown = (
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const rail = chipsRailRef.current;
    if (!rail || rail.scrollWidth <= rail.clientWidth) return;

    dragCleanupRef.current?.();
    const startX = event.clientX;
    const startScrollLeft = rail.scrollLeft;
    let moved = false;

    const handleMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      if (!moved && Math.abs(dx) > 4) {
        moved = true;
        setIsDraggingChips(true);
      }
      if (moved) {
        moveEvent.preventDefault();
        rail.scrollLeft = startScrollLeft - dx;
      }
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      dragCleanupRef.current = null;
    };

    const handleUp = () => {
      cleanup();
      if (moved) {
        suppressChipClickRef.current = true;
        setIsDraggingChips(false);
        window.setTimeout(() => {
          suppressChipClickRef.current = false;
        }, 80);
      }
    };

    window.addEventListener("pointermove", handleMove, { passive: false });
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    dragCleanupRef.current = cleanup;
  };

  useEffect(() => {
    if (clip) {
      setMessage("");
      setVerifiedRealApp(true);
      setErrorText(null);
      setSubmitting(false);
      const firstLinkHandle = profile.social_links?.[0]?.handle ?? "";
      const resolved =
        (profile.social_handle ?? firstLinkHandle ?? "").trim();
      setHandleInput(resolved);
    }
  }, [clip, profile.uid, profile.social_handle, profile.social_links]);

  useEffect(() => {
    if (!clip || isEmbedded) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [clip, isEmbedded]);

  const handleQuickChip = (chip: string) => {
    if (suppressChipClickRef.current) {
      suppressChipClickRef.current = false;
      return;
    }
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
      verifyRef.current?.focus();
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
      textareaRef.current?.focus();
      return;
    }

    // Attach optional @username handle so creator can easily verify real-app comment
    const rawHandle = handleInput.trim();
    const formattedHandle = rawHandle
      ? rawHandle.startsWith("@")
        ? rawHandle
        : `@${rawHandle}`
      : "";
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

    // Local-only clips cannot create a server-confirmed Buzz or reward.
    if (clip.clip_id.startsWith("shadow-") || clip.clip_id.startsWith("local-")) {
      setSubmitting(false);
      const unavailableMessage = isTh
        ? "คลิปนี้ยังไม่มีในระบบ จึงส่ง Buzz ไม่ได้ กรุณารีเฟรชแล้วลองอีกครั้ง"
        : "This clip is not available on the server. Refresh and try again.";
      setErrorText(unavailableMessage);
      toast.update(toastId, {
        type: "error",
        title: unavailableMessage,
        duration: 6000,
      });
      return;
    }

    let result: { ok: boolean; data?: ConfirmBuzzResult; error?: string };
    try {
      result = await confirmBuzzAction({
        clip_id: clip.clip_id,
        kudos_message: finalMessage,
        watch_session_id: watchSessionId,
        source,
      });
    } catch (err) {
      result = {
        ok: false,
        error: err instanceof Error ? err.message : "does not exist",
      };
    }

    if (!result.ok || !result.data) {
      const errMsg = result.error ?? t.kudosDrawer.errMinChars;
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
    watchSessionId,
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
  const hasPrompt = Boolean(
    clip?.help_prompt && clip.help_prompt.trim().length > 0,
  );

  if (!clip) return null;

  const contentInner = (
    <>
      <header
        className={
          isEmbedded
            ? "shrink-0 bg-surface-container-lowest px-4 pb-3 pt-4"
            : "shrink-0 bg-surface px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top,0px))]"
        }
      >
        <div
          className={
            isEmbedded
              ? "flex items-center gap-3"
              : "mx-auto flex w-full max-w-xl items-center gap-3"
          }
        >
          {!isEmbedded ? (
            <button
              type="button"
              aria-label={isTh ? "กลับ" : "Back"}
              onClick={onClose}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface transition-colors hover:bg-surface-container-highest"
            >
              <ArrowLeft className="h-5 w-5 stroke-[1.9]" aria-hidden="true" />
            </button>
          ) : null}
          <UserAvatar
            src={clip.creator_avatar_url}
            name={clip.creator_name}
            size="md"
            frame={
              clip.creator_uid === profile.uid
                ? equippedFrame
                : sanitizeAvatarFrameId(clip.creator_frame)
            }
          />
          <div className="min-w-0 flex-1">
            {isEmbedded ? (
              <h2
                id={titleId}
                className="thai-safe truncate text-base font-bold leading-snug text-on-surface"
              >
                {t.kudosDrawer.sendingTo} {clip.creator_name}
              </h2>
            ) : (
              <M3eHeading
                id={titleId}
                variant="title"
                size="medium"
                emphasized
                level={1}
                className="thai-safe text-on-surface"
              >
                {t.kudosDrawer.sendingTo} {clip.creator_name}
              </M3eHeading>
            )}
            <p className="thai-safe mt-0.5 flex items-center gap-1.5 truncate text-xs text-on-surface-variant">
              <PlatformIcon
                platform={clip.platform}
                className="h-3.5 w-3.5 shrink-0"
              />
              <span className="truncate">
                {activePlatformName} ·{" "}
                {formatUniversityCompact(clip.creator_university, locale) ||
                  clip.creator_university}{" "}
                · <span className="tabular-nums">{clip.creator_gsa_id}</span>
              </span>
            </p>
          </div>
          {isEmbedded ? (
            <button
              type="button"
              aria-label={isTh ? "ปิดหน้าส่ง Buzz" : "Close Send Buzz"}
              onClick={onClose}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface transition-colors hover:bg-surface-container-highest"
            >
              <X className="h-5 w-5 stroke-[2]" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </header>

      <div
        className={
          isEmbedded
            ? "flex min-h-0 w-full flex-1 flex-col"
            : "mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col"
        }
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
          <div className="flex flex-col gap-4 pb-4">
            {isSimulation ? (
              <div className="flex items-start gap-2.5 rounded-[20px] bg-surface-container-high px-3.5 py-2.5 text-xs text-on-surface">
                <Eye
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary stroke-[2]"
                  aria-hidden="true"
                />
                <p className="thai-safe font-medium">
                  {isTh
                    ? "โหมดจำลองมุมมองเพื่อน — นี่คือหน้าต่างที่เพื่อนจะเห็นหลังดูคลิปของคุณครบ 25 วินาที"
                    : "Peer simulation — this is what peers see after watching your clip for 25s."}
                </p>
              </div>
            ) : null}

            {/* Section 1: Connected M3E Segmented Boost & Prompt Stack */}
            <div className="flex flex-col gap-[3px]">
              {/* Tile 1: Real-App Boost Action */}
              <div
                data-seg-pos="first"
                className="m3e-segmented-tile flex items-center justify-between gap-3 bg-surface-container p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <M3eShapeMedallion
                    shape="7-sided-cookie"
                    hoverShape="sunny"
                    size={44}
                    containerColor="#FBBC04"
                    color="#2B1D00"
                  >
                    <Heart
                      className="h-5 w-5 fill-[#2B1D00] text-[#2B1D00] stroke-[2]"
                      aria-hidden="true"
                    />
                  </M3eShapeMedallion>
                  <div className="min-w-0">
                    <p className="thai-safe text-[13px] font-bold leading-snug text-on-surface">
                      {isTh
                        ? `กดไลก์ & คอมเมนต์ใน ${activePlatformName}`
                        : `Like & comment in ${activePlatformName}`}
                    </p>
                    <p className="thai-safe text-xs leading-snug text-on-surface-variant">
                      {isTh
                        ? "ช่วยป้อนอัลกอริทึมให้เพื่อนในแอปจริง"
                        : "Boosts their real algorithm"}
                    </p>
                  </div>
                </div>
                <a
                  href={clip.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="m3e-morph-pill thai-safe inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-surface-container-highest px-3.5 py-2 text-xs font-bold text-on-surface transition-colors hover:bg-surface-container-high"
                >
                  <span>{isTh ? "เปิดแอป" : "Open app"}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              {/* Tile 2: Expressive Real-App Verification Toggle Row */}
              <div className="relative">
                <input
                  ref={verifyRef}
                  id={verifyId}
                  name="verified_real_app"
                  type="checkbox"
                  checked={verifiedRealApp}
                  onChange={(e) => {
                    setVerifiedRealApp(e.target.checked);
                    setErrorText(null);
                  }}
                  className="peer sr-only"
                />
                <label
                  htmlFor={verifyId}
                  data-seg-pos={hasPrompt ? "middle" : "last"}
                  data-seg-interactive="true"
                  className={`m3e-segmented-tile thai-safe flex min-h-[54px] cursor-pointer items-center justify-between gap-3 px-4 py-3 text-xs font-semibold peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${
                    verifiedRealApp
                      ? "bg-[var(--accent-green-soft)] text-[var(--accent-green-ink)]"
                      : "bg-surface-container text-on-surface hover:bg-surface-container-high"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                        verifiedRealApp
                          ? "bg-[#188038] text-white"
                          : "border-2 border-outline bg-transparent"
                      }`}
                    >
                      {verifiedRealApp ? (
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      ) : null}
                    </span>
                    <span className="leading-snug">
                      {isTh
                        ? `ยืนยันว่าฉันกดไลก์และคอมเมนต์ในแอป ${activePlatformName} จริงแล้ว`
                        : `I liked & commented inside the real ${activePlatformName} app`}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                      verifiedRealApp
                        ? "justify-end bg-[#188038]"
                        : "justify-start bg-surface-container-highest"
                    }`}
                  >
                    <span
                      className={`h-5 w-5 rounded-full shadow-xs transition-transform ${
                        verifiedRealApp
                          ? "bg-white"
                          : "bg-on-surface-variant"
                      }`}
                    />
                  </span>
                </label>
              </div>

              {/* Tile 3: Creator's Help Prompt (seamless M3E bottom tile) */}
              {hasPrompt ? (
                <div
                  data-seg-pos="last"
                  className="m3e-segmented-tile flex items-start gap-3 bg-surface-container px-4 py-3.5"
                >
                  <M3eShapeMedallion
                    shape="4-leaf-clover"
                    size={36}
                    containerColor="var(--md-sys-color-surface-container-highest)"
                    color="var(--md-sys-color-on-surface)"
                  >
                    <MessageSquareQuote
                      className="h-4 w-4 stroke-[2]"
                      aria-hidden="true"
                    />
                  </M3eShapeMedallion>
                  <div className="min-w-0">
                    <p className="thai-safe text-[11px] font-semibold text-on-surface-variant">
                      {t.kudosDrawer.creatorAskLabel}
                    </p>
                    <p className="thai-safe mt-0.5 text-sm font-bold leading-snug text-on-surface">
                      {clip.help_prompt}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Section 2: Mouse-Draggable Quick-Note Rail + Crisp Paste Pill */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="thai-safe text-xs font-semibold text-on-surface-variant">
                  {isTh ? "เลือกข้อความด่วน หรือวาง" : "Quick notes or paste"}
                </span>
                <button
                  type="button"
                  onClick={() => void handlePasteFromClipboard()}
                  className="m3e-morph-pill thai-safe inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-surface-container-high px-3.5 py-1.5 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-highest"
                >
                  <ClipboardPaste
                    className="h-3.5 w-3.5 text-on-surface"
                    aria-hidden="true"
                  />
                  <span>{isTh ? "วางจากคลิปบอร์ด" : "Paste"}</span>
                </button>
              </div>
              <div
                ref={chipsRailRef}
                onPointerDown={handleChipsPointerDown}
                onDragStart={(e) => e.preventDefault()}
                className={`-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,black_0%,black_90%,transparent_100%)] ${
                  isDraggingChips ? "cursor-grabbing" : "cursor-grab"
                }`}
              >
                {chips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    draggable={false}
                    onClick={() => handleQuickChip(chip)}
                    className="m3e-morph-pill thai-safe inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-full bg-surface-container px-4 py-1.5 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container-high"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Section 3: Connected M3E Segmented Form Inputs */}
            <form
              id={formId}
              aria-labelledby={titleId}
              onSubmit={handleFormSubmit}
              noValidate
              className="flex flex-col gap-2.5"
            >
              <div className="flex flex-col gap-[3px]">
                {/* Top Tile: Supporter Social Handle (@username) */}
                <div
                  data-seg-pos="first"
                  className="m3e-segmented-tile flex flex-col gap-1 bg-surface-container px-4 py-3 focus-within:bg-surface-container-high focus-within:ring-2 focus-within:ring-inset focus-within:ring-[#FBBC04]"
                >
                  <label
                    htmlFor={handleId}
                    className="thai-safe text-[11px] font-semibold text-on-surface-variant"
                  >
                    {isTh
                      ? `ชื่อบัญชีของคุณในแอป ${activePlatformName} (ไม่บังคับ)`
                      : `Your ${activePlatformName} handle (optional)`}
                  </label>
                  <input
                    id={handleId}
                    name="supporter_handle"
                    type="text"
                    value={handleInput}
                    onChange={(e) => setHandleInput(e.target.value)}
                    placeholder="@username"
                    maxLength={48}
                    autoComplete="username"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    className="min-h-[30px] w-full bg-transparent text-base font-medium text-on-surface placeholder:text-on-surface-variant/55 focus:outline-none"
                  />
                </div>

                {/* Bottom Tile: Comment / Feedback Textarea */}
                <div
                  data-seg-pos="last"
                  className={`m3e-segmented-tile flex flex-col gap-1.5 bg-surface-container px-4 py-3 focus-within:bg-surface-container-high ${
                    errorText
                      ? "ring-2 ring-inset ring-error"
                      : "focus-within:ring-2 focus-within:ring-inset focus-within:ring-[#FBBC04]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={textareaId}
                      className="thai-safe text-[11px] font-semibold text-on-surface-variant"
                    >
                      {isTh
                        ? "สรุปคอมเมนต์ / ฟีดแบ็ก (อย่างน้อย 5 ตัวอักษร)"
                        : "Mirror your comment / feedback (min 5 chars)"}
                    </label>
                    <span
                      className={`tabular-nums shrink-0 text-[11px] font-bold ${
                        isLengthValid
                          ? "text-[var(--accent-green-ink)]"
                          : "text-on-surface-variant"
                      }`}
                    >
                      {trimmedLen}/280
                    </span>
                  </div>
                  <textarea
                    ref={textareaRef}
                    id={textareaId}
                    name="kudos_message"
                    rows={3}
                    minLength={5}
                    maxLength={280}
                    required
                    enterKeyHint="done"
                    aria-invalid={errorText ? "true" : "false"}
                    aria-describedby={errorText ? errorId : hintId}
                    value={message}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMessage(val);
                      if (
                        errorText &&
                        val.trim().length >= 5 &&
                        verifiedRealApp
                      ) {
                        setErrorText(null);
                      }
                    }}
                    onKeyDown={handleTextareaKeyDown}
                    placeholder={t.kudosDrawer.inputPlaceholder}
                    className="thai-safe min-h-[88px] max-h-[180px] w-full resize-none [field-sizing:content] bg-transparent text-base leading-relaxed text-on-surface placeholder:text-on-surface-variant/55 focus:outline-none"
                  />
                </div>
              </div>

              {errorText ? (
                <p
                  id={errorId}
                  role="alert"
                  className="thai-safe px-1 text-xs font-semibold text-error"
                >
                  {errorText}
                </p>
              ) : (
                <div
                  id={hintId}
                  className="flex items-center gap-2 px-1 text-xs font-medium text-on-surface-variant"
                >
                  {source === "QUEUE" ? (
                    <>
                      <HoneyIcon className="h-4 w-4 shrink-0" />
                      <span className="thai-safe">
                        {isTh
                          ? "ลุ้นรับ +3 Honey จากเจ้าของคลิป"
                          : "Eligible for +3 Honey from creator"}
                      </span>
                    </>
                  ) : (
                    <span className="thai-safe">
                      {t.kudosDrawer.directoryIneligibleNote}
                    </span>
                  )}
                </div>
              )}
            </form>
          </div>
        </div>

        <footer
          className={
            isEmbedded
              ? "shrink-0 bg-surface-container-lowest px-4 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] pt-2"
              : "shrink-0 bg-surface px-4 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] pt-2"
          }
        >
          <div
            className={
              isEmbedded
                ? "flex w-full items-center gap-2"
                : "mx-auto flex w-full max-w-xl items-center justify-end gap-2.5"
            }
          >
            {!isEmbedded ? (
              <button
                type="button"
                onClick={onClose}
                className="thai-safe inline-flex min-h-[52px] items-center justify-center rounded-full bg-surface-container-high px-5 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-container-highest"
              >
                {t.kudosDrawer.cancel}
              </button>
            ) : null}
            <button
              type="submit"
              form={formId}
              disabled={submitting}
              aria-busy={submitting}
              className={`buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full px-6 text-sm font-bold shadow-sm disabled:opacity-55 ${
                isEmbedded ? "w-full" : "flex-1 sm:flex-initial"
              }`}
            >
              {submitting ? (
                <ActionLoadingIndicator />
              ) : (
                <Send className="h-4 w-4 stroke-[2.1]" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? t.kudosDrawer.sending
                  : isTh
                    ? "ยืนยันคอมเมนต์ & ส่ง Buzz"
                    : "Verify comment & Send Buzz"}
              </span>
            </button>
          </div>
        </footer>
      </div>
    </>
  );

  if (isEmbedded) {
    return (
      <section
        aria-labelledby={titleId}
        className="flex h-full min-h-0 w-full flex-col bg-surface-container-lowest text-on-surface"
      >
        {contentInner}
      </section>
    );
  }

  return (
    <main className="fixed inset-0 z-[100] flex h-[100dvh] flex-col bg-surface text-on-surface">
      {contentInner}
    </main>
  );
}
