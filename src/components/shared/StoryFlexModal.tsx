"use client";

import { useEffect, useState } from "react";
import { Download, Loader2, Share2, X } from "lucide-react";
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

export function StoryFlexModal({
  open,
  payload,
  locale,
  bonusClaimedToday = false,
  onStoryShared,
  onClose,
}: StoryFlexModalProps) {
  const [theme, setTheme] = useState<StoryCardTheme>("paper");
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [rendering, setRendering] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !payload) return;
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
  }, [open, payload, theme]);

  if (!open || !payload) return null;

  const fileName = `gsa-buzz-story-${payload.kind.toLowerCase()}.png`;

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onStoryShared?.();
    setStatusMessage(
      locale === "th"
        ? "บันทึกรูป PNG 9:16 แล้ว พร้อมโพสต์ลง IG Story"
        : "Saved 9:16 PNG — ready to post to IG Story",
    );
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
          text: `${payload.headline} — GSA Buzz Thailand`,
        });
        onStoryShared?.();
        setStatusMessage(
          locale === "th" ? "เปิดหน้าต่างแชร์เรียบร้อย" : "Share sheet opened",
        );
        return;
      }
    } catch {
      // User dismissed share sheet or browser lacks file share support -> fall back cleanly
    }

    handleDownload();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={locale === "th" ? "แชร์ลง IG Story" : "Share to IG Story"}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-[440px] flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-[0_24px_64px_rgba(15,23,42,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Editorial Header */}
        <div className="flex items-center justify-between gap-3 border-b border-black/5 px-5 py-4">
          <div className="flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="thai-safe text-base font-bold text-[#111315]">
                {locale === "th" ? "การ์ดแชร์ลง IG Story" : "Editorial Story Card"}
              </h2>
              <span
                className={`thai-safe rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  bonusClaimedToday
                    ? "bg-[#E6F4EA] text-[#137333]"
                    : "bg-[#FEF7E0] text-[#9A4A00]"
                }`}
              >
                {bonusClaimedToday
                  ? locale === "th"
                    ? "รับ +15 แต้มวันนี้แล้ว"
                    : "+15 pts claimed today"
                  : locale === "th"
                    ? "แชร์รับทันที +15 แต้ม"
                    : "Share for +15 pts"}
              </span>
            </div>
            <p className="thai-safe text-xs text-[#64748B]">
              {locale === "th"
                ? "ขนาด 9:16 HD (1080×1920) พร้อมโพสต์ทันที"
                : "9:16 HD (1080×1920) ready for Instagram Story"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-black/5 bg-[#FAF9F6] text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#111315]"
          >
            <X className="h-4 w-4 stroke-[1.75]" />
          </button>
        </div>

        {/* Theme Switcher + Crisp 9:16 Preview */}
        <div className="flex flex-1 flex-col items-center gap-4 overflow-y-auto px-5 py-5">
          {/* Editorial Theme Toggle */}
          <div className="inline-flex items-center gap-1 rounded-full border border-black/5 bg-[#FAF9F6] p-1">
            <button
              type="button"
              onClick={() => setTheme("paper")}
              className={`thai-safe inline-flex min-h-[34px] items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                theme === "paper"
                  ? "bg-white text-[#111315] shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                  : "text-[#64748B] hover:text-[#111315]"
              }`}
            >
              <span
                className="h-3 w-3 rounded-full border border-black/15 bg-[#FAF9F6]"
                aria-hidden="true"
              />
              <span>{locale === "th" ? "Warm Paper" : "Warm Paper"}</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme("ink")}
              className={`thai-safe inline-flex min-h-[34px] items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                theme === "ink"
                  ? "bg-[#111315] text-white shadow-[0_1px_3px_rgba(0,0,0,0.18)]"
                  : "text-[#64748B] hover:text-[#111315]"
              }`}
            >
              <span
                className="h-3 w-3 rounded-full border border-white/25 bg-[#111315]"
                aria-hidden="true"
              />
              <span>{locale === "th" ? "Deep Charcoal" : "Deep Charcoal"}</span>
            </button>
          </div>

          {/* 9:16 Live Preview Frame */}
          <div className="relative aspect-[9/16] w-full max-w-[260px] overflow-hidden rounded-2xl border border-black/8 bg-[#FAF9F6] shadow-[0_12px_36px_rgba(15,23,42,0.10)]">
            {rendering || !previewUrl ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#64748B]">
                <Loader2 className="h-5 w-5 animate-spin stroke-[1.75]" />
                <span className="thai-safe text-xs">
                  {locale === "th" ? "กำลังสร้างการ์ด..." : "Rendering card..."}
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

          {statusMessage ? (
            <p className="thai-safe text-center text-xs font-medium text-[#188038]">
              {statusMessage}
            </p>
          ) : null}
        </div>

        {/* Clean Action Footer */}
        <div className="flex flex-col gap-2 border-t border-black/5 bg-[#FAF9F6] px-5 py-4 sm:flex-row">
          <button
            type="button"
            disabled={rendering || !previewUrl}
            onClick={handleNativeShare}
            className="thai-safe inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#111315] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-50"
          >
            <Share2 className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
            <span>
              {locale === "th" ? "แชร์ลง IG Story" : "Share to IG Story"}
            </span>
          </button>
          <button
            type="button"
            disabled={rendering || !previewUrl}
            onClick={handleDownload}
            className="thai-safe inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-black/10 bg-white px-4 text-xs font-semibold text-[#111315] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
          >
            <Download className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
            <span>{locale === "th" ? "บันทึก PNG" : "Save PNG"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
