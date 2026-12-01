"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Lock,
  MessageSquareQuote,
  Play,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PlatformIcon } from "@/components/icons/PlatformIcons";
import { ThemeToggleCompact } from "@/components/shell/ThemeContext";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { platformLabel } from "@/lib/buzz";
import {
  claimShadowClipsForUser,
  getShadowClipsBySlug,
  setPendingShadowClaimSlug,
} from "@/lib/local-backup";
import { buildShadowCopyComment } from "@/lib/shadow-codec";
import { getVideoEmbedMeta, type VideoEmbedMeta } from "@/lib/video-embed";
import type { ShadowBoostClip } from "@/types/buzz";

interface ClaimShadowClientProps {
  slug: string;
  serverClips: ShadowBoostClip[];
  currentUser: {
    uid: string;
    nickname: string | null;
    gsa_id: string | null;
    university: string | null;
    avatar_url: string | null;
  } | null;
}

export function ClaimShadowClient({
  slug,
  serverClips,
  currentUser,
}: ClaimShadowClientProps) {
  const [localClips, setLocalClips] = useState<ShadowBoostClip[]>([]);
  const [claimedResult, setClaimedResult] = useState<{
    count: number;
    buzzes: number;
  } | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [copiedComment, setCopiedComment] = useState(false);
  const [resolvedEmbed, setResolvedEmbed] = useState<VideoEmbedMeta | null>(null);

  useEffect(() => {
    setLocalClips(getShadowClipsBySlug(slug));
  }, [slug]);

  const mergedClips = useMemo(() => {
    const byId = new Map<string, ShadowBoostClip>();
    for (const c of serverClips) byId.set(c.clip_id, c);
    for (const c of localClips) {
      const existing = byId.get(c.clip_id);
      if (!existing) {
        byId.set(c.clip_id, c);
      } else {
        byId.set(c.clip_id, {
          ...existing,
          buzz_count: Math.max(existing.buzz_count, c.buzz_count),
          comments:
            c.comments.length >= existing.comments.length
              ? c.comments
              : existing.comments,
          claimed_by_uid: existing.claimed_by_uid || c.claimed_by_uid,
        });
      }
    }
    return Array.from(byId.values());
  }, [serverClips, localClips]);

  const primaryClip = mergedClips[0] ?? null;
  const totalBuzzes = mergedClips.reduce(
    (sum, c) => sum + Math.max(1, c.buzz_count || 0),
    0,
  );
  const allComments = mergedClips.flatMap((c) => c.comments);

  const directEmbed = useMemo(
    () =>
      primaryClip
        ? getVideoEmbedMeta(primaryClip.video_url, primaryClip.platform)
        : null,
    [primaryClip],
  );

  useEffect(() => {
    if (!primaryClip || directEmbed?.embedUrl) {
      setResolvedEmbed(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/resolve-embed?url=${encodeURIComponent(primaryClip.video_url)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { embed?: VideoEmbedMeta } | null) => {
        if (!cancelled && json?.embed) {
          setResolvedEmbed(json.embed);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [primaryClip, directEmbed?.embedUrl]);

  const activeEmbed = resolvedEmbed ?? directEmbed;

  const claimUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/claim/${encodeURIComponent(slug)}`
      : `https://gsa-buzz-thailand.vercel.app/claim/${encodeURIComponent(slug)}`;

  const handleClaimNow = async () => {
    if (!currentUser) {
      setSigningIn(true);
      setPendingShadowClaimSlug(slug);
      try {
        const supabase = createClient();
        const origin = window.location.origin;
        await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(`/claim/${slug}`)}`,
          },
        });
      } catch {
        setSigningIn(false);
      }
      return;
    }

    const res = claimShadowClipsForUser(currentUser.uid, currentUser, slug);
    setClaimedResult({
      count: Math.max(1, res.claimedClips.length || mergedClips.length),
      buzzes: Math.max(totalBuzzes, res.totalBuzzesTransferred),
    });
    setLocalClips(getShadowClipsBySlug(slug));
  };

  const handleCopyInviteComment = async () => {
    const text = buildShadowCopyComment(totalBuzzes, claimUrl);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedComment(true);
      window.setTimeout(() => setCopiedComment(false), 2400);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111315]">
      {/* Minimal Editorial Top Masthead */}
      <header className="border-b border-black/5 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link
            href={currentUser ? "/hub" : "/"}
            className="inline-flex items-center gap-2.5 text-sm font-bold tracking-tight text-[#111315]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111315] text-xs font-extrabold text-[#F59E0B]">
              B
            </span>
            <span>GSA Buzz Thailand</span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggleCompact />
            <Link
              href={currentUser ? "/hub" : "/"}
              className="thai-safe inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-black/8 bg-white px-4 text-xs font-semibold text-[#111315] hover:bg-[#FAF9F6]"
            >
              <span>{currentUser ? "เข้าสู่ Buzz Hub" : "เข้าสู่ระบบ"}</span>
              <ArrowRight className="h-3.5 w-3.5 stroke-[2]" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-8 sm:py-12">
        {!primaryClip ? (
          <section className="flex flex-col items-center gap-4 rounded-2xl border border-black/5 bg-white p-8 text-center shadow-[0_8px_32px_rgba(15,23,42,0.04)]">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FAF9F6] text-[#64748B]">
              <Gift className="h-6 w-6 stroke-[1.75]" />
            </span>
            <h1 className="thai-safe text-xl font-bold text-[#111315]">
              ยินดีต้อนรับสู่ GSA Buzz Thailand
            </h1>
            <p className="thai-safe max-w-md text-sm leading-relaxed text-[#64748B]">
              หากเพื่อนของคุณแอบส่งคลิปมาช่วยดันให้ ล็อกอินด้วยบัญชี Google เพื่อรับสิทธิ์และสะสมแต้มให้มหาลัยได้ทันที
            </p>
            <button
              type="button"
              onClick={handleClaimNow}
              disabled={signingIn}
              className="thai-safe inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#111315] px-6 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
            >
              <span>
                {currentUser
                  ? "ไปที่ Buzz Hub"
                  : signingIn
                    ? "กำลังเชื่อมต่อ Google..."
                    : "เข้าสู่ระบบด้วย Google เพื่อรับสิทธิ์"}
              </span>
              <ArrowRight className="h-4 w-4 stroke-[2]" />
            </button>
          </section>
        ) : (
          <>
            {/* Zeigarnik Claim Hero Card */}
            <section className="flex flex-col gap-5 rounded-2xl border border-black/5 bg-white p-6 shadow-[0_8px_32px_rgba(15,23,42,0.05)] sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="thai-safe inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#92400E]">
                  {claimedResult || primaryClip.claimed_by_uid ? (
                    <CheckCircle2 className="h-3.5 w-3.5 stroke-[2]" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 stroke-[2]" />
                  )}
                  <span>
                    {claimedResult || primaryClip.claimed_by_uid
                      ? "รับสิทธิ์เรียบร้อยแล้ว"
                      : `มีคนช่วยดันแล้ว ${totalBuzzes} Buzz — รอเจ้าตัวมากดรับสิทธิ์`}
                  </span>
                </span>

                <span className="thai-safe text-xs text-[#64748B]">
                  แอบส่งโดย {primaryClip.nominator_name}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <h1 className="thai-safe text-2xl font-bold tracking-tight text-[#111315] sm:text-3xl">
                  เพื่อนๆ GSA แอบช่วยดันคลิปของ {primaryClip.friend_name} ไว้แล้ว
                </h1>
                <p className="thai-safe text-sm leading-relaxed text-[#475569]">
                  {primaryClip.friend_university || "GSA Thailand"}
                  {primaryClip.friend_handle
                    ? ` · @${primaryClip.friend_handle}`
                    : ""}
                  {" — "}
                  กดรับสิทธิ์เพื่อโอนยอด Buzz คอมเมนต์ และสิทธิ์แจก Honey ทั้งหมดเข้าบัญชีของคุณ พร้อมโบนัสต้อนรับ +25 แต้มมหาลัย
                </p>
              </div>

              {claimedResult ? (
                <div className="flex flex-col gap-3 rounded-2xl border border-[#188038]/15 bg-[#F2FBF5] p-5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#188038]">
                    <Sparkles className="h-4 w-4 stroke-[2]" />
                    <span className="thai-safe">
                      โอนยอด {claimedResult.buzzes} Buzz และโบนัสต้อนรับ +25 แต้มเข้ากล่องรางวัลเรียบร้อย
                    </span>
                  </div>
                  <Link
                    href="/hub"
                    className="thai-safe inline-flex min-h-[44px] w-fit items-center gap-2 rounded-full bg-[#111315] px-5 text-xs font-semibold text-white hover:bg-[#1E293B]"
                  >
                    <span>เปิด Buzz Hub & รับของขวัญ</span>
                    <ArrowRight className="h-4 w-4 stroke-[2]" />
                  </Link>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleClaimNow}
                    disabled={signingIn}
                    className="thai-safe inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#111315] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:opacity-60"
                  >
                    <Gift className="h-4 w-4 stroke-[2]" />
                    <span>
                      {currentUser
                        ? "กดรับสิทธิ์และโอนยอด Buzz ทันที"
                        : signingIn
                          ? "กำลังเชื่อมต่อ Google..."
                          : "เข้าสู่ระบบด้วย Google เพื่อรับสิทธิ์"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyInviteComment}
                    className="thai-safe inline-flex min-h-[48px] items-center gap-2 rounded-full border border-black/10 bg-[#FAF9F6] px-5 text-xs font-semibold text-[#111315] transition-colors hover:bg-[#F1F5F9]"
                  >
                    {copiedComment ? (
                      <Check className="h-4 w-4 text-[#188038] stroke-[2]" />
                    ) : (
                      <Copy className="h-4 w-4 stroke-[1.75]" />
                    )}
                    <span>
                      {copiedComment
                        ? "คัดลอกคอมเมนต์แล้ว"
                        : "คัดลอกคอมเมนต์ส่งให้เพื่อน"}
                    </span>
                  </button>
                </div>
              )}
            </section>

            {/* Always-Full Playable Video Preview */}
            <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between border-b border-black/5 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <PlatformIcon
                    platform={primaryClip.platform}
                    className="h-4 w-4"
                  />
                  <span className="thai-safe text-xs font-semibold text-[#111315]">
                    {platformLabel(primaryClip.platform)} · {totalBuzzes} Buzz
                  </span>
                </div>
                <a
                  href={primaryClip.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="thai-safe inline-flex items-center gap-1 text-xs font-semibold text-[#1A73E8] hover:underline"
                >
                  <span>เปิดคลิปต้นฉบับ</span>
                  <ExternalLink className="h-3.5 w-3.5 stroke-[2]" />
                </a>
              </div>

              <div className="bg-[#0F172A]">
                {activeEmbed?.embedUrl ? (
                  <div className="mx-auto aspect-[9/16] max-h-[680px] w-full max-w-[400px] bg-black">
                    <iframe
                      src={activeEmbed.embedUrl}
                      title={primaryClip.friend_name}
                      className="h-full w-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 p-6 text-center text-white">
                    <Play className="h-8 w-8 text-white/80 stroke-[1.75]" />
                    <p className="thai-safe text-sm font-medium text-white/90">
                      ดูคลิปต้นฉบับบน {platformLabel(primaryClip.platform)}
                    </p>
                    <a
                      href={primaryClip.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="thai-safe inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-5 text-xs font-semibold text-[#111315]"
                    >
                      <span>เปิดลิงก์วิดีโอ</span>
                      <ExternalLink className="h-3.5 w-3.5 stroke-[2]" />
                    </a>
                  </div>
                )}
              </div>
            </section>

            {/* Peer Comments Waiting to be Claimed */}
            {allComments.length > 0 ? (
              <section className="flex flex-col gap-3 rounded-2xl border border-black/5 bg-white p-6 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
                <div className="flex items-center gap-2 text-sm font-bold text-[#111315]">
                  <MessageSquareQuote className="h-4 w-4 text-[#64748B] stroke-[1.75]" />
                  <span className="thai-safe">
                    กำลังใจจากเพื่อนๆ ที่รอคุณอยู่ ({allComments.length})
                  </span>
                </div>
                <div className="flex flex-col gap-2.5">
                  {allComments.map((comment) => (
                    <div
                      key={comment.id}
                      className="flex items-start gap-3 rounded-xl border border-black/5 bg-[#FAF9F6] p-3.5"
                    >
                      <UserAvatar
                        src={comment.supporter_avatar_url}
                        name={comment.supporter_name}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="thai-safe text-xs font-semibold text-[#111315]">
                          {comment.supporter_name}{" "}
                          <span className="font-normal text-[#64748B]">
                            · {comment.supporter_university}
                          </span>
                        </p>
                        <p className="thai-safe mt-1 text-sm text-[#334155]">
                          {comment.kudos_message}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
