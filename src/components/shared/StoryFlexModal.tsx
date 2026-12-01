"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, Loader2, Share2, Sparkles, X } from "lucide-react";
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

const THEME_OPTIONS: Array<{
  id: StoryCardTheme;
  label: string;
  swatch: string;
}> = [
  { id: "paper", label: "Ivory Gold", swatch: "bg-[#FBF8F1] border-[#D97706]" },
  { id: "ink", label: "Midnight", swatch: "bg-[#0A0F1E] border-[#FBBC04]" },
  { id: "campus", label: "Campus", swatch: "bg-[#1A73E8] border-[#60A5FA]" },
];

export function StoryFlexModal({
  open,
  payload,
  locale,
  bonusClaimedToday = false,
  onStoryShared,
  onClose,
}: StoryFlexModalProps) {
  const isTh = locale === "th";
  const [theme, setTheme] = useState<StoryCardTheme>("paper");
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [rendering, setRendering] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);

  useEffect(() => {
    if (!open) return;
    const isDarkActive =
      typeof document !== "undefined" &&
      document.documentElement.dataset.theme === "dark";
    setTheme(isDarkActive ? "ink" : "paper");
  }, [open]);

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
  const hasTop10 = Boolean(payload.leaderboardRows && payload.leaderboardRows.length >= 2);
  const shareCaption = isTh
    ? hasTop10
      ? `${payload.headline} — อัปเดตตาราง Top 10 ล่าสุด! มีเพื่อน GSA ร่วมดันอยู่จริง ${payload.communityMembersCount ?? ""} คน มาช่วยแบกมหาลัยกันที่ ${payload.shareUrl || "gsa-buzz-thailand.vercel.app"} #GSABuzzThailand #TeamGoogle`
      : `${payload.headline} — ${payload.subline} มาช่วยกันแบกมหาลัยใน GSA Buzz Thailand กัน! #GSABuzzThailand #TeamGoogle #GoogleStudentAmbassador`
    : `${payload.headline} — ${payload.subline} Join us on GSA Buzz Thailand! #GSABuzzThailand #TeamGoogle`;

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard?.writeText(shareCaption);
    } catch {
      // ignore
    }
    setCopiedCaption(true);
    window.setTimeout(() => setCopiedCaption(false), 2200);
  };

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
      isTh
        ? "บันทึกรูป 9:16 HD แล้ว! โพสต์ลง IG Story ได้เลย"
        : "Saved 9:16 HD PNG — ready to post to IG Story!",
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
          text: shareCaption,
        });
        onStoryShared?.();
        setStatusMessage(
          isTh ? "เปิดหน้าต่างแชร์เรียบร้อย" : "Share sheet opened",
        );
        return;
      }
    } catch {
      // Fall back to direct download
    }

    handleDownload();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isTh ? "แชร์ลง IG Story" : "Share to IG Story"}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-[460px] flex-col overflow-hidden rounded-3xl border border-black/8 bg-white shadow-[0_28px_80px_rgba(15,23,42,0.28)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Crisp Editorial Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#F1F5F9] px-5 py-4">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="thai-safe text-base font-bold text-[#0F172A]">
                {isTh ? "การ์ดแชร์ลง IG Story" : "IG Story Poster"}
              </h2>
              <span
                className={`thai-safe inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  bonusClaimedToday
                    ? "bg-[#E6F4EA] text-[#137333]"
                    : "bg-[#FEF7E0] text-[#9A4A00]"
                }`}
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>
                  {bonusClaimedToday
                    ? isTh
                      ? "รับแต้มแชร์วันนี้แล้ว"
                      : "Daily bonus claimed"
                    : isTh
                      ? "แชร์รับ +10 แต้ม & ปลดล็อกกรอบ"
                      : "Share for +10 pts & Frame"}
                </span>
              </span>
            </div>
            <p className="thai-safe text-xs text-[#64748B]">
              {isTh
                ? "เลือกสไตล์ที่ชอบแล้วแชร์ลงสตอรี่ได้เลย (1080×1920 HD)"
                : "Choose a designer style and post directly (1080×1920 HD)"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4 stroke-[2]" />
          </button>
        </div>

        {/* Theme Switcher + Elevated 9:16 Poster Preview */}
        <div className="flex flex-1 flex-col items-center gap-4 overflow-y-auto px-5 py-5">
          {/* 3-Theme Designer Picker */}
          <div className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            {THEME_OPTIONS.map((opt) => {
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  className={`thai-safe inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all ${
                    active
                      ? "bg-[#0F172A] text-white shadow-sm"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  <span
                    className={`h-3 w-3 rounded-full border ${opt.swatch}`}
                    aria-hidden="true"
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Sleek Phone-Aspect 9:16 Poster Stage */}
          <div className="relative aspect-[9/16] w-full max-w-[270px] overflow-hidden rounded-[28px] border-[4px] border-[#0F172A]/10 bg-[#0A0F1E] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)]">
            {rendering || !previewUrl ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-white/70">
                <Loader2 className="h-6 w-6 animate-spin stroke-[1.75]" />
                <span className="thai-safe text-xs">
                  {isTh ? "กำลังสร้างโปสเตอร์ HD..." : "Rendering HD poster..."}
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

          {/* 1-Click Copy Caption Helper */}
          <button
            type="button"
            onClick={() => void handleCopyCaption()}
            className="thai-safe inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-xs font-medium text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            {copiedCaption ? (
              <Check className="h-3.5 w-3.5 text-[#188038] stroke-[2.2]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            )}
            <span>
              {copiedCaption
                ? isTh
                  ? "คัดลอกแคปชัน & แฮชแท็กแล้ว!"
                  : "Caption & hashtags copied!"
                : isTh
                  ? "คัดลอกแคปชัน + #GSABuzzThailand"
                  : "Copy caption + #GSABuzzThailand"}
            </span>
          </button>

          {statusMessage ? (
            <p className="thai-safe text-center text-xs font-semibold text-[#188038]">
              {statusMessage}
            </p>
          ) : null}
        </div>

        {/* Clean Action Footer */}
        <div className="flex flex-col gap-2 border-t border-[#F1F5F9] bg-[#F8FAFC] px-5 py-4 sm:flex-row">
          <button
            type="button"
            disabled={rendering || !previewUrl}
            onClick={() => void handleNativeShare()}
            className="thai-safe inline-flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0F172A] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Share2 className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span>{isTh ? "แชร์ลง IG Story" : "Share to IG Story"}</span>
          </button>
          <button
            type="button"
            disabled={rendering || !previewUrl}
            onClick={handleDownload}
            className="thai-safe inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            <span>{isTh ? "บันทึก PNG" : "Save PNG"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
