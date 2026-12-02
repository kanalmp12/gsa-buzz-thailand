"use client";

import { useEffect, useRef, useState } from "react";
import { M3eBottomSheet } from "@m3e/react/bottom-sheet";
import type { M3eBottomSheetElement } from "@m3e/web/bottom-sheet";
import { Check, Copy, Download, Share2, X } from "lucide-react";
import { M3eShapeMedallion } from "@/components/profile/M3eExpressivePrimitives";
import { ActionLoadingIndicator } from "@/components/shared/ActionLoadingIndicator";
import {
  renderEditorialStoryCard,
  type StoryCardTheme,
} from "@/lib/story-card-canvas";
import type { StoryCardPayload } from "@/types/buzz";

interface StoryFlexModalProps {
  open: boolean;
  payload: StoryCardPayload | null;
  locale: "th" | "en";
  bonusClaimedToday?: boolean;
  onStoryShared?: () => void;
  onClose: () => void;
}

const STORY_THEMES: Array<{
  id: StoryCardTheme;
  labelTh: string;
  labelEn: string;
  swatch: string;
}> = [
  {
    id: "paper",
    labelTh: "น้ำผึ้งอบอุ่น",
    labelEn: "Warm Honey",
    swatch: "bg-[#FAF8F3] ring-1 ring-[#FBBC04]",
  },
  {
    id: "ink",
    labelTh: "เอสเปรสโซทอง",
    labelEn: "Espresso Gold",
    swatch: "bg-[#14120C] ring-1 ring-[#FBBC04]",
  },
  {
    id: "campus",
    labelTh: "แคมปัสป๊อป",
    labelEn: "Campus Pop",
    swatch: "bg-[#1A73E8] ring-1 ring-[#1A73E8]/40",
  },
];

export function StoryFlexModal({
  open,
  payload,
  locale,
  bonusClaimedToday = false,
  onStoryShared,
  onClose,
}: StoryFlexModalProps) {
  const sheetRef = useRef<M3eBottomSheetElement | null>(null);
  const [theme, setTheme] = useState<StoryCardTheme>("paper");
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [rendering, setRendering] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const isTh = locale === "th";
  const isSheetOpen = open && Boolean(payload);

  useEffect(() => {
    if (!isSheetOpen || !payload) return;
    let cancelled = false;
    setRendering(true);
    setStatusMessage(null);

    renderEditorialStoryCard(payload, theme)
      .then(({ dataUrl, blob }) => {
        if (cancelled) return;
        setPreviewUrl(dataUrl);
        setPngBlob(blob);
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isSheetOpen, payload, theme]);

  const handleClose = () => {
    sheetRef.current?.hide();
    onClose();
  };

  const fileName = payload
    ? `gsa-buzz-story-${payload.kind.toLowerCase()}.png`
    : "gsa-buzz-story.png";
  const shareCaption = payload
    ? isTh
      ? `${payload.headline} — ${payload.subline} มาช่วยกันแบกมหาลัยใน GSA Buzz Thailand กัน! #GSABuzzThailand #TeamGoogle #GoogleStudentAmbassador`
      : `${payload.headline} — ${payload.subline} Join us on GSA Buzz Thailand! #GSABuzzThailand #TeamGoogle`
    : "";

  const handleCopyCaption = async () => {
    if (!shareCaption) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(shareCaption);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      setStatusMessage(
        isTh
          ? "คัดลอกข้อความไม่ได้ในเบราว์เซอร์นี้"
          : "Clipboard access is unavailable.",
      );
    }
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setStatusMessage(
      !bonusClaimedToday
        ? isTh
          ? "บันทึกรูปแล้ว · รับ +10 แต้มมหาลัย"
          : "Story saved · +10 University Pts"
        : isTh
          ? "บันทึกรูป PNG 9:16 แล้ว พร้อมโพสต์ลง IG Story"
          : "Saved 9:16 PNG — ready to post to IG Story",
    );
    onStoryShared?.();
  };

  const handleNativeShare = async () => {
    if (!pngBlob) {
      handleDownload();
      return;
    }

    try {
      const file = new File([pngBlob], fileName, { type: "image/png" });
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: "GSA Buzz Thailand",
          text: shareCaption,
        });
        setStatusMessage(
          !bonusClaimedToday
            ? isTh
              ? "แชร์สตอรี่แล้ว · รับ +10 แต้มมหาลัย"
              : "Story shared · +10 University Pts"
            : isTh
              ? "เปิดหน้าต่างแชร์เรียบร้อย"
              : "Share sheet opened",
        );
        onStoryShared?.();
        return;
      }
    } catch {
      // User dismissed share sheet or browser lacks file share support -> fall back cleanly
    }

    handleDownload();
  };

  return (
    <M3eBottomSheet
      ref={sheetRef}
      open={isSheetOpen}
      modal
      handle
      hideable
      detents={["fit", "full"]}
      aria-labelledby="story-flex-title"
      className="story-flex-sheet"
      onClosed={() => {
        if (open) onClose();
      }}
    >
      {/* Clean M3E Header — Zero Subtitle Slop */}
      <div
        slot="header"
        className="flex min-w-0 items-center justify-between gap-3"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <M3eShapeMedallion
            shape="sunny"
            hoverShape="very-sunny"
            size={40}
            containerColor="#FBBC04"
            color="#2B1D00"
          >
            <Share2 className="h-[18px] w-[18px] stroke-[2.1]" aria-hidden="true" />
          </M3eShapeMedallion>
          <h2
            id="story-flex-title"
            className="thai-safe truncate text-base font-bold text-on-surface"
          >
            {isTh ? "การ์ดแชร์ IG Story" : "IG Story Card"}
          </h2>
        </div>

        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={handleClose}
          aria-label={isTh ? "ปิด" : "Close"}
          className="handle-touch m3e-morph-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant hover:bg-surface-container hover:text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <X className="pointer-events-none h-4 w-4 stroke-[2.1]" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      {payload ? (
        <div className="flex max-h-[min(84dvh,780px)] flex-col items-center gap-3 overflow-y-auto pt-0 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
          {/* 3-Up Single-Row M3E Theme Swatch Pill Switcher */}
          <div
            role="group"
            aria-label={isTh ? "ธีมการ์ด" : "Card theme"}
            className="grid w-full grid-cols-3 gap-1.5"
          >
            {STORY_THEMES.map((option) => {
              const active = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(option.id)}
                  className={`m3e-morph-pill thai-safe inline-flex min-h-[40px] min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-[11px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active
                      ? "bg-[#FBBC04] text-[#2B1D00] shadow-xs"
                      : "bg-surface-container-low text-on-surface hover:bg-surface-container-high dark:bg-surface-container"
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${option.swatch}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{isTh ? option.labelTh : option.labelEn}</span>
                </button>
              );
            })}
          </div>

          {/* Elevated 9:16 Live Preview Frame inside Soft Tonal Stage */}
          <div className="flex w-full items-center justify-center rounded-[24px] bg-surface-container-low p-2.5 dark:bg-surface-container">
            <div className="relative aspect-[9/16] w-full max-w-[214px] overflow-hidden rounded-[22px] bg-surface-container-lowest shadow-[0_12px_32px_rgba(31,27,19,0.12)] sm:max-w-[232px]">
              {rendering || !previewUrl ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 text-on-surface-variant">
                  <ActionLoadingIndicator />
                  <span className="thai-safe text-xs font-medium">
                    {isTh ? "กำลังสร้างการ์ด..." : "Rendering card..."}
                  </span>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt={payload.headline}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
          </div>

          {/* Status Confirmation Pill */}
          {statusMessage ? (
            <p
              role="status"
              aria-live="polite"
              className="thai-safe inline-flex items-center gap-1.5 rounded-full bg-secondary-container px-4 py-1.5 text-center text-xs font-bold text-on-secondary-container"
            >
              <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.4]" aria-hidden="true" />
              <span>{statusMessage}</span>
            </p>
          ) : null}

          {/* M3E Action Dock */}
          <div className="flex w-full flex-col gap-2.5">
            <button
              type="button"
              disabled={rendering || !previewUrl}
              onClick={handleNativeShare}
              className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Share2 className="h-4 w-4 shrink-0 stroke-[2.2]" aria-hidden="true" />
              <span>
                {isTh
                  ? bonusClaimedToday
                    ? "แชร์ลง IG Story"
                    : "แชร์ลง IG Story · +10 แต้ม"
                  : bonusClaimedToday
                    ? "Share to IG Story"
                    : "Share to IG Story · +10 Pts"}
              </span>
            </button>

            <div className="grid w-full grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={rendering || !previewUrl}
                onClick={handleDownload}
                className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-surface-container px-3.5 text-xs font-bold text-on-surface hover:bg-surface-container-high disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Download className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
                <span className="truncate">
                  {isTh ? "บันทึก PNG" : "Save PNG"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCopyCaption}
                className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-surface-container px-3.5 text-xs font-bold text-on-surface hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {copiedCaption ? (
                  <Check className="h-4 w-4 shrink-0 stroke-[2.2] text-secondary" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden="true" />
                )}
                <span className="truncate">
                  {copiedCaption
                    ? isTh
                      ? "คัดลอกแล้ว"
                      : "Copied"
                    : isTh
                      ? "คัดลอกแคปชัน"
                      : "Copy Caption"}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </M3eBottomSheet>
  );
}
