"use client";

import { useState } from "react";
import { toast } from "@yusufceng1z/ding-react";
import {
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Gift,
  Link2,
  Send,
} from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleContext";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { M3eShapeMedallion } from "@/components/profile/M3eExpressivePrimitives";
import { UniversityCombobox } from "@/components/shared/UniversityCombobox";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  detectKnownPlatform,
  normalizeGsaId,
  GSA_ID_REGEX,
  isValidVideoUrl,
  platformLabel,
} from "@/lib/buzz";
import { buildShadowCopyComment } from "@/lib/shadow-codec";
import type { ShadowBoostClip } from "@/types/buzz";

interface ShadowBoostTabFormProps {
  onClose: () => void;
}

export function ShadowBoostTabForm({ onClose }: ShadowBoostTabFormProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const {
    profile,
    refreshAppData,
  } = useAppShell();

  const [videoUrl, setVideoUrl] = useState("");
  const [friendName, setFriendName] = useState("");
  const [friendHandle, setFriendHandle] = useState("");
  const [friendUniversity, setFriendUniversity] = useState(
    profile.university ?? "",
  );
  const [friendGsaId, setFriendGsaId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdShadow, setCreatedShadow] = useState<ShadowBoostClip | null>(
    null,
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedComment, setCopiedComment] = useState(false);

  const detectedPlatform = detectKnownPlatform(videoUrl);

  const handleSubmitShadow = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUrl = videoUrl.trim();
    if (!isValidVideoUrl(cleanUrl)) {
      setErrorMsg(
        isTh
          ? "วางลิงก์คลิป TikTok / IG Reels / YouTube Shorts ให้ถูกต้อง"
          : "Enter a valid TikTok, Reels, or Shorts URL.",
      );
      return;
    }

    const cleanName = friendName.trim();
    const cleanHandle = friendHandle.trim().replace(/^@+/, "");
    if (!cleanName && !cleanHandle) {
      setErrorMsg(
        isTh
          ? "กรอกชื่อเล่นหรือ @handle ของเพื่อน"
          : "Enter your friend's nickname or @handle.",
      );
      return;
    }

    if (!friendUniversity.trim()) {
      setErrorMsg(
        isTh
          ? "เลือกมหาวิทยาลัยของเพื่อน"
          : "Select your friend's university.",
      );
      return;
    }

    if (!GSA_ID_REGEX.test(normalizeGsaId(friendGsaId))) {
      toast.warning(isTh ? "กรอกรหัส GSA ของเพื่อนให้ถูกต้อง" : "Enter your friend's valid GSA ID.");
      return;
    }
    setSubmitting(true);
    try {
      const displayFriend = cleanName || `@${cleanHandle}`;
      const nominatorName =
        profile.nickname || profile.email.split("@")[0] || "GSA Friend";

      const response = await fetch("/api/shadow-boost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoUrl: cleanUrl,
          friendName: displayFriend,
          friendHandle: cleanHandle || displayFriend,
          friendUniversity: friendUniversity.trim(),
          friendGsaId: normalizeGsaId(friendGsaId),
          nominatorName,
        }),
      });
      const data = await response.json() as Partial<{ clip: ShadowBoostClip; pointsAwarded: number }>;
      if (!response.ok || !data.clip) throw new Error("Shadow Boost was not saved");
      const shadowClip = data.clip;
      const pointsAwarded = data.pointsAwarded ?? 0;
      refreshAppData();
      setCreatedShadow(shadowClip);

      toast.success(
        isTh
          ? `แอบส่งคลิปของ ${shadowClip.friend_name} เข้าคิวแล้ว! รับทันที +${pointsAwarded} แต้มมหาลัย`
          : `Shadow Boosted ${shadowClip.friend_name}! Awarded +${pointsAwarded} University Pts`,
        { duration: 4500 },
      );
    } catch {
      toast.error(isTh ? "ส่ง Shadow Boost ไม่สำเร็จ กรุณาลองอีกครั้ง" : "Could not submit Shadow Boost. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (createdShadow) {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://gsa-buzz-thailand.vercel.app";
    const claimUrl = `${origin}/claim/${encodeURIComponent(createdShadow.claim_slug)}`;
    const copyCommentText = buildShadowCopyComment(
      Math.max(1, createdShadow.buzz_count),
      claimUrl,
    );

    return (
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center gap-3 rounded-[24px] bg-secondary-container p-4 text-on-secondary-container">
          <M3eShapeMedallion
            shape="sunny"
            size={42}
            containerColor="var(--md-sys-color-secondary)"
            color="var(--md-sys-color-on-secondary)"
          >
            <CheckCircle2 className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
          </M3eShapeMedallion>
          <div className="min-w-0 flex-1">
            <h3 className="thai-safe text-sm font-bold">
              {isTh
                ? `เข้าคิวแล้ว · ${createdShadow.friend_name} (+20 แต้ม)`
                : `Queued · ${createdShadow.friend_name} (+20 Pts)`}
            </h3>
            <p className="thai-safe text-xs opacity-85">
              {isTh
                ? "คัดลอกคอมเมนต์ไปแปะใต้คลิปเพื่อน"
                : "Copy & paste the comment under your friend's video"}
            </p>
          </div>
        </div>

        {/* Primary Next Step: 1-Click Copy Comment Box */}
        <div className="flex flex-col gap-2.5 rounded-[24px] bg-surface-container-low p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="thai-safe text-xs font-bold text-on-surface">
              {isTh ? "คอมเมนต์พร้อมแปะ" : "Comment template"}
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(copyCommentText).catch(() => {});
                setCopiedComment(true);
                window.setTimeout(() => setCopiedComment(false), 2200);
              }}
              className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold shadow-xs"
            >
              {copiedComment ? (
                <Check className="h-3.5 w-3.5 stroke-[2.4]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              )}
              <span>
                {copiedComment
                  ? isTh
                    ? "คัดลอกแล้ว"
                    : "Copied"
                  : isTh
                    ? "คัดลอกคอมเมนต์"
                    : "Copy Comment"}
              </span>
            </button>
          </div>
          <p className="thai-safe rounded-[16px] bg-surface-container-lowest p-3 text-xs leading-relaxed text-on-surface-variant">
            {copyCommentText}
          </p>
        </div>

        {/* Copyable Claim URL */}
        <div className="flex items-center justify-between gap-2 rounded-[20px] bg-surface-container-low px-4 py-3">
          <span className="min-w-0 truncate font-mono text-xs text-on-surface-variant">
            {claimUrl}
          </span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(claimUrl).catch(() => {});
              setCopiedLink(true);
              window.setTimeout(() => setCopiedLink(false), 2200);
            }}
            className="m3e-morph-pill thai-safe inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full bg-surface-container-lowest px-3 text-xs font-bold text-on-surface hover:bg-surface-container"
          >
            {copiedLink ? (
              <Check
                className="h-3.5 w-3.5 text-secondary stroke-[2.4]"
                aria-hidden="true"
              />
            ) : (
              <Link2 className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
            )}
            <span>
              {copiedLink
                ? isTh
                  ? "คัดลอกแล้ว"
                  : "Copied"
                : isTh
                  ? "คัดลอกลิงก์"
                  : "Copy Link"}
            </span>
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setCreatedShadow(null);
              setVideoUrl("");
              setFriendName("");
              setFriendHandle("");
              setFriendGsaId("");
            }}
            className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center rounded-full bg-surface-container-low px-4 text-xs font-bold text-on-surface hover:bg-surface-container"
          >
            {isTh ? "ส่งให้เพื่อนอีกคน" : "Boost another"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center rounded-full px-5 text-xs font-bold shadow-xs"
          >
            {isTh ? "เสร็จสิ้น" : "Done"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmitShadow}
      noValidate
      className="flex flex-col gap-3.5"
    >
      {/* Compact Reward Strip — Zero Slop Paragraph */}
      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-surface-container-low px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <M3eShapeMedallion
            shape="7-sided-cookie"
            size={34}
            containerColor="#FBBC04"
            color="#2B1D00"
          >
            <Gift className="h-4 w-4 stroke-[2]" aria-hidden="true" />
          </M3eShapeMedallion>
          <span className="thai-safe truncate text-xs font-bold text-on-surface">
            {isTh ? "ส่งคลิปเพื่อนเข้าคิว" : "Boost a friend's clip"}
          </span>
        </div>
        <span className="thai-safe shrink-0 rounded-full bg-honey-container px-2.5 py-1 text-[11px] font-bold text-on-honey-container">
          {isTh ? "+20 แต้มมหาลัย" : "+20 Uni Pts"}
        </span>
      </div>

      {/* Friend's Video URL */}
      <div className="flex flex-col gap-1.5">
        <label className="thai-safe px-1 text-xs font-bold text-on-surface">
          {isTh ? "ลิงก์คลิปของเพื่อน" : "Friend's video URL"}
        </label>
        <div className="relative flex items-center">
          {detectedPlatform ? (
            <span className="pointer-events-none absolute left-3 inline-flex items-center gap-1.5 rounded-xl bg-surface-container-high px-2.5 py-1 text-xs font-bold text-on-surface">
              <PlatformIcon
                platform={detectedPlatform}
                className="h-3.5 w-3.5 shrink-0"
              />
              <span>{platformLabel(detectedPlatform)}</span>
            </span>
          ) : (
            <Link2
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-on-surface-variant stroke-[2]"
              aria-hidden="true"
            />
          )}
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => {
              setVideoUrl(e.target.value);
              setErrorMsg(null);
            }}
            placeholder={
              isTh
                ? "วางลิงก์ TikTok, IG Reels หรือ YouTube Shorts..."
                : "Paste a TikTok, IG Reels, or YouTube Shorts URL..."
            }
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className={`min-h-[48px] w-full rounded-[18px] bg-surface-container-low pr-3.5 text-sm text-on-surface outline-none transition-colors placeholder:text-xs placeholder:text-disabled-content focus:bg-surface-container-lowest focus:ring-inset focus:ring-2 focus:ring-[#FBBC04] ${
              detectedPlatform ? "pl-28" : "pl-10"
            }`}
          />
        </div>
      </div>

      {/* Friend's Nickname & @handle */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className="thai-safe px-1 text-xs font-bold text-on-surface">
            {isTh ? "ชื่อเล่นเพื่อน" : "Friend's nickname"}
          </label>
          <input
            type="text"
            value={friendName}
            onChange={(e) => {
              setFriendName(e.target.value);
              setErrorMsg(null);
            }}
            placeholder={isTh ? "เช่น มินนี่, บีม" : "e.g. Minnie, Beam"}
            className="thai-safe min-h-[48px] w-full rounded-[18px] bg-surface-container-low px-3.5 text-sm text-on-surface outline-none transition-colors placeholder:text-xs placeholder:text-disabled-content focus:bg-surface-container-lowest focus:ring-inset focus:ring-2 focus:ring-[#FBBC04]"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="thai-safe px-1 text-xs font-bold text-on-surface">
            {isTh ? "ชื่อช่อง / @handle" : "Channel / @handle"}
          </label>
          <input
            type="text"
            value={friendHandle}
            onChange={(e) => {
              setFriendHandle(e.target.value);
              setErrorMsg(null);
            }}
            placeholder="@username"
            autoCorrect="off"
            autoCapitalize="none"
            className="min-h-[48px] w-full rounded-[18px] bg-surface-container-low px-3.5 text-sm text-on-surface outline-none transition-colors placeholder:text-xs placeholder:text-disabled-content focus:bg-surface-container-lowest focus:ring-inset focus:ring-2 focus:ring-[#FBBC04]"
          />
        </div>
      </div>

      {/* Friend's University */}
      <UniversityCombobox
        value={friendUniversity}
        onChange={(next) => {
          setFriendUniversity(next);
          setErrorMsg(null);
        }}
        label={isTh ? "มหาวิทยาลัยของเพื่อน" : "Friend's university"}
      />

      <div className="flex flex-col gap-1.5">
        <label className="thai-safe px-1 text-xs font-bold text-on-surface-variant">
          {isTh ? "รหัส GSA ของเพื่อน" : "Friend’s GSA ID"}
        </label>
        <input
          type="text"
          value={friendGsaId}
          onChange={(e) => setFriendGsaId(e.target.value)}
          placeholder="GSATHB0123"
          autoCorrect="off"
          autoCapitalize="characters"
          className="min-h-[46px] w-full rounded-[18px] bg-surface-container-low px-3.5 font-mono text-sm text-on-surface outline-none transition-colors placeholder:text-xs placeholder:text-disabled-content focus:bg-surface-container-lowest focus:ring-inset focus:ring-2 focus:ring-[#FBBC04]"
        />
      </div>

      {errorMsg ? (
        <p className="thai-safe px-1 text-xs font-medium text-error">
          {errorMsg}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="m3e-morph-pill thai-safe inline-flex min-h-[44px] items-center rounded-full bg-surface-container-low px-4 text-xs font-bold text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        >
          {isTh ? "ยกเลิก" : "Cancel"}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="buzz-btn-honey m3e-morph-pill thai-safe inline-flex min-h-[48px] items-center gap-2 rounded-full px-5 text-sm font-bold shadow-xs"
        >
          {submitting ? (
            <Flame className="h-4 w-4 animate-spin stroke-[2.2]" />
          ) : (
            <Send className="h-4 w-4 stroke-[2.2]" />
          )}
          <span>
            {submitting
              ? isTh
                ? "กำลังส่ง..."
                : "Submitting..."
              : isTh
                ? "ส่งแอบดัน · +20 แต้ม"
                : "Shadow Boost · +20 Pts"}
          </span>
        </button>
      </div>
    </form>
  );
}
