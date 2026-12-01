"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Gift,
  Link2,
  Send,
} from "lucide-react";
import { toast } from "@yusufceng1z/ding-react";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { UniversityCombobox } from "@/components/shared/UniversityCombobox";
import { useLocale } from "@/components/i18n/LocaleContext";
import { useAppShell } from "@/components/shell/AppShellContext";
import {
  detectPlatform,
  isValidVideoUrl,
  platformLabel,
} from "@/lib/buzz";
import { createLocalShadowBoostClip } from "@/lib/local-backup";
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
    setWallet,
    refreshShadowClips,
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

  const detectedPlatform = videoUrl.trim()
    ? detectPlatform(videoUrl)
    : "TIKTOK";

  const handleSubmitShadow = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUrl = videoUrl.trim();
    if (!isValidVideoUrl(cleanUrl)) {
      setErrorMsg(
        isTh
          ? "กรุณาวางลิงก์คลิป TikTok / IG Reels / YouTube Shorts ที่ถูกต้อง"
          : "Please enter a valid TikTok, Reels, or Shorts URL.",
      );
      return;
    }

    const cleanName = friendName.trim();
    const cleanHandle = friendHandle.trim().replace(/^@+/, "");
    if (!cleanName && !cleanHandle) {
      setErrorMsg(
        isTh
          ? "กรุณากรอกชื่อเล่นหรือ @handle ของเพื่อน"
          : "Please enter your friend's nickname or @handle.",
      );
      return;
    }

    if (!friendUniversity.trim()) {
      setErrorMsg(
        isTh
          ? "กรุณาเลือกมหาวิทยาลัยของเพื่อน"
          : "Please select your friend's university.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const displayFriend = cleanName || `@${cleanHandle}`;
      const nominatorName =
        profile.nickname || profile.email.split("@")[0] || "GSA Friend";

      let dbClipId: string | null = null;
      try {
        const res = await fetch("/api/shadow-boost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            videoUrl: cleanUrl,
            friendName: displayFriend,
            friendHandle: cleanHandle || displayFriend,
            friendUniversity: friendUniversity.trim(),
            friendGsaId: friendGsaId.trim() || undefined,
            nominatorName,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { dbClipId?: string | null };
          dbClipId = json.dbClipId ?? null;
        }
      } catch {
        // Fallback smoothly to localStorage persistence
      }

      const { shadowClip, pointsAwarded } = createLocalShadowBoostClip({
        nominatorUid: profile.uid,
        nominatorName,
        nominatorUniversity: profile.university || friendUniversity.trim(),
        friendName: displayFriend,
        friendHandle: cleanHandle || displayFriend,
        friendUniversity: friendUniversity.trim(),
        friendGsaId: friendGsaId.trim() || null,
        platform: detectPlatform(cleanUrl),
        videoUrl: cleanUrl,
        normalizedUrl: cleanUrl.toLowerCase().replace(/\/+$/, ""),
        dbClipId,
      });

      setWallet((prev) => ({
        ...prev,
        weekly_buzz_more: prev.weekly_buzz_more + pointsAwarded,
        season_buzz_more: prev.season_buzz_more + pointsAwarded,
      }));
      refreshShadowClips();
      refreshAppData();
      setCreatedShadow(shadowClip);

      toast.success(
        isTh
          ? `แอบส่งคลิปของ ${shadowClip.friend_name} เข้าคิวแล้ว! รับทันที +${pointsAwarded} แต้มมหาลัย`
          : `Shadow Boosted ${shadowClip.friend_name}! Awarded +${pointsAwarded} University Pts`,
        { duration: 4500 },
      );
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
      <div className="flex flex-col gap-4 rounded-2xl border border-black/[0.06] bg-[#FAF9F6] p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#188038] text-white">
            <CheckCircle2 className="h-5 w-5 stroke-[2]" />
          </span>
          <div className="flex flex-col gap-0.5">
            <h3 className="thai-safe text-base font-bold text-[#111315]">
              {isTh
                ? `แอบช่วยดันคลิปของ ${createdShadow.friend_name} สำเร็จ (+20 แต้มมหาลัย)`
                : `Shadow Boosted ${createdShadow.friend_name} (+20 Uni Pts)`}
            </h3>
            <p className="thai-safe text-xs leading-relaxed text-[#475569]">
              {isTh
                ? "คลิปเข้าคิว Buzz Hub แล้ว คัดลอกคอมเมนต์ด้านล่างไปแปะใต้คลิปเพื่อน เพื่อให้เจ้าตัวเข้ามากดรับแต้มได้เลย"
                : "The clip is live in the Buzz Queue. Copy the comment below and paste it under your friend's video."}
            </p>
          </div>
        </div>

        {/* Copyable Claim URL */}
        <div className="flex flex-col gap-1.5 rounded-xl border border-black/5 bg-white p-3.5">
          <span className="thai-safe text-[11px] font-semibold text-[#64748B]">
            {isTh ? "ลิงก์รับสิทธิ์ของเพื่อน" : "Friend's Claim URL"}
          </span>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-xs text-[#111315]">
              {claimUrl}
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(claimUrl).catch(() => {});
                setCopiedLink(true);
                window.setTimeout(() => setCopiedLink(false), 2200);
              }}
              className="thai-safe inline-flex shrink-0 items-center gap-1 rounded-full border border-black/10 bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-[#111315] hover:bg-[#F1F5F9]"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-[#188038] stroke-[2]" />
              ) : (
                <Link2 className="h-3.5 w-3.5 stroke-[1.75]" />
              )}
              <span>{copiedLink ? (isTh ? "คัดลอกแล้ว" : "Copied") : (isTh ? "คัดลอกลิงก์" : "Copy Link")}</span>
            </button>
          </div>
        </div>

        {/* 1-Click Copy Comment Box */}
        <div className="flex flex-col gap-2 rounded-xl border border-black/5 bg-white p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="thai-safe text-[11px] font-semibold text-[#92400E]">
              {isTh ? "ข้อความคอมเมนต์พร้อมแปะใต้คลิปเพื่อน" : "1-Click Comment Template"}
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(copyCommentText).catch(() => {});
                setCopiedComment(true);
                window.setTimeout(() => setCopiedComment(false), 2200);
              }}
              className="thai-safe inline-flex items-center gap-1 rounded-full bg-[#111315] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
            >
              {copiedComment ? (
                <Check className="h-3.5 w-3.5 stroke-[2]" />
              ) : (
                <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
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
          <p className="thai-safe rounded-lg bg-[#FAF9F6] p-2.5 text-xs leading-relaxed text-[#334155]">
            {copyCommentText}
          </p>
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
            className="thai-safe inline-flex min-h-[42px] items-center rounded-full border border-black/10 bg-white px-4 text-xs font-semibold text-[#111315] hover:bg-[#F8FAFC]"
          >
            {isTh ? "แอบช่วยเพื่อนอีกคน" : "Boost another friend"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="thai-safe inline-flex min-h-[42px] items-center rounded-full bg-[#111315] px-5 text-xs font-semibold text-white hover:bg-[#1E293B]"
          >
            {isTh ? "เสร็จสิ้น" : "Done"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmitShadow} noValidate className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-2xl border border-black/[0.06] bg-[#FAF9F6] p-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B45309]">
          <Gift className="h-4 w-4 stroke-[2]" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-0.5">
          <p className="thai-safe text-sm font-bold text-[#111315]">
            {isTh
              ? "แอบส่งคลิปเพื่อนที่ยังไม่สมัครเข้าคิวช่วยดัน รับทันที +20 แต้มมหาลัย"
              : "Secretly boost an unregistered friend's clip (+20 Uni Pts instantly)"}
          </p>
          <p className="thai-safe text-xs leading-relaxed text-[#475569]">
            {isTh
              ? "คลิปจะขึ้นคิวให้เพื่อน GSA ทั่วประเทศช่วยดูและคอมเมนต์ พร้อมสร้างลิงก์รับสิทธิ์ให้เพื่อนเข้ามากดรับยอด Buzz"
              : "Their clip enters the Buzz Queue immediately with a shareable claim link so they can sign in and collect all Buzzes."}
          </p>
        </div>
      </div>

      {/* Friend's Video URL */}
      <div className="flex flex-col gap-1.5">
        <label className="thai-safe text-xs font-semibold text-[#111315]">
          {isTh ? "ลิงก์คลิปของเพื่อน (TikTok / IG Reels / Shorts)" : "Friend's Video URL"}
        </label>
        <div className="relative flex items-center">
          <span className="pointer-events-none absolute left-3 inline-flex items-center gap-1.5 rounded-lg border border-black/8 bg-[#FAF9F6] px-2.5 py-1 text-xs font-semibold text-[#111315]">
            <PlatformIcon platform={detectedPlatform} className="h-3.5 w-3.5" />
            <span>{platformLabel(detectedPlatform)}</span>
          </span>
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => {
              setVideoUrl(e.target.value);
              setErrorMsg(null);
            }}
            placeholder="https://vt.tiktok.com/... หรือ https://instagram.com/reel/..."
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="min-h-[48px] w-full rounded-xl border border-black/10 bg-white pl-28 pr-3.5 text-sm text-[#111315] outline-none placeholder:text-xs placeholder:text-[#94A3B8] focus:border-[#111315]"
          />
        </div>
      </div>

      {/* Friend's Nickname & @handle */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className="thai-safe text-xs font-semibold text-[#111315]">
            {isTh ? "ชื่อเล่นเพื่อน" : "Friend's Nickname"}
          </label>
          <input
            type="text"
            value={friendName}
            onChange={(e) => {
              setFriendName(e.target.value);
              setErrorMsg(null);
            }}
            placeholder={isTh ? "เช่น มินนี่, บีม, ภูมิ" : "e.g. Minnie, Beam"}
            className="thai-safe min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-sm text-[#111315] outline-none placeholder:text-xs placeholder:text-[#94A3B8] focus:border-[#111315]"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="thai-safe text-xs font-semibold text-[#111315]">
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
            className="min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3.5 text-sm text-[#111315] outline-none placeholder:text-xs placeholder:text-[#94A3B8] focus:border-[#111315]"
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
        label={isTh ? "มหาวิทยาลัยของเพื่อน" : "Friend's University"}
      />

      {/* Optional GSA ID */}
      <div className="flex flex-col gap-1.5">
        <label className="thai-safe text-xs font-semibold text-[#111315]">
          {isTh ? "รหัส GSA ID ของเพื่อน (ไม่บังคับ)" : "Friend's GSA ID (Optional)"}
        </label>
        <input
          type="text"
          value={friendGsaId}
          onChange={(e) => setFriendGsaId(e.target.value)}
          placeholder="GSATHB0123"
          autoCorrect="off"
          autoCapitalize="characters"
          className="min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3.5 font-mono text-sm text-[#111315] outline-none placeholder:text-xs placeholder:text-[#94A3B8] focus:border-[#111315]"
        />
      </div>

      {errorMsg ? (
        <p className="thai-safe text-xs font-medium text-[#EA4335]">{errorMsg}</p>
      ) : null}

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="thai-safe inline-flex min-h-[44px] items-center rounded-full px-4 text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9] hover:text-[#111315]"
        >
          {isTh ? "ยกเลิก" : "Cancel"}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="taste-btn thai-safe inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#111315] px-6 text-xs font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
        >
          {submitting ? (
            <Flame className="h-4 w-4 animate-spin stroke-[2]" />
          ) : (
            <Send className="h-3.5 w-3.5 stroke-[2]" />
          )}
          <span>
            {submitting
              ? isTh
                ? "กำลังส่งแอบช่วยดัน..."
                : "Submitting..."
              : isTh
                ? "แอบดันคลิปเพื่อน (+20 แต้มมหาลัย)"
                : "Shadow Boost Friend (+20 Uni Pts)"}
          </span>
        </button>
      </div>
    </form>
  );
}
