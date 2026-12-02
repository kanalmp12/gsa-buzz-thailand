"use client";

import { useEffect, useState, type FormEvent } from "react";
import { MessageCircle, Send } from "lucide-react";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { sanitizeAvatarFrameId } from "@/lib/avatar-frames";
import { BEE_REACTIONS, BeeIcon, type BeeReactionKey } from "@/components/icons/BeeIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useLocale } from "@/components/i18n/LocaleContext";
import { formatRelativeBangkok } from "@/lib/buzz";
import type { SupportKudosItem } from "@/types/buzz";

interface ClipSocialData {
  counts: Record<string, number>;
  mine: string | null;
  comments: SupportKudosItem[];
}

const cache = new Map<string, ClipSocialData>();
const listeners = new Map<string, Set<() => void>>();
let queue = new Set<string>();
let timer: number | null = null;

function emit(id: string) {
  listeners.get(id)?.forEach((fn) => fn());
}

function flush() {
  const ids = Array.from(queue);
  queue = new Set();
  timer = null;
  fetch(`/api/clip-feed?clipIds=${encodeURIComponent(ids.join(","))}`)
    .then((r) => (r.ok ? r.json() : null))
    .then(
      (
        json: {
          reactions?: Record<string, { counts: Record<string, number>; mine: string | null }>;
          comments?: Record<string, SupportKudosItem[]>;
        } | null,
      ) => {
        for (const id of ids) {
          const prev = cache.get(id);
          const rx = json?.reactions?.[id];
          cache.set(id, {
            counts: rx?.counts ?? prev?.counts ?? {},
            mine: prev?.mine ?? rx?.mine ?? null,
            comments: json?.comments?.[id] ?? prev?.comments ?? [],
          });
          emit(id);
        }
      },
    )
    .catch(() => {
      for (const id of ids) {
        if (!cache.has(id)) cache.set(id, { counts: {}, mine: null, comments: [] });
        emit(id);
      }
    });
}

function request(id: string) {
  if (cache.has(id)) return;
  queue.add(id);
  if (timer === null) timer = window.setTimeout(flush, 30);
}

/** Bee reactions + readable peer comments for one clip (batched network calls). */
export function ClipSocial({
  clipId,
  isOwnClip = false,
  showEmptyState = false,
  layout = "inline",
}: {
  clipId: string;
  isOwnClip?: boolean;
  showEmptyState?: boolean;
  layout?: "inline" | "pane";
}) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, equippedFrame, showToast } = useAppShell();
  const [, force] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [draft, setDraft] = useState("");
  const [reacting, setReacting] = useState(false);
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    const set = listeners.get(clipId) ?? new Set();
    const fn = () => force((n) => n + 1);
    set.add(fn);
    listeners.set(clipId, set);
    request(clipId);
    return () => {
      set.delete(fn);
    };
  }, [clipId]);

  const data = cache.get(clipId);
  const isLoading = !cache.has(clipId);
  const mine = data?.mine ?? null;
  const counts = data?.counts ?? {};
  const comments = data?.comments ?? [];

  const postComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = draft.trim();
    if (message.length < 5 || posting) return;
    setPosting(true);
    try {
      const response = await fetch("/api/clip-feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "comment", clipId, message }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        comment?: SupportKudosItem;
      };
      if (!response.ok || !result.ok || !result.comment) {
        showToast(
          result.error || (isTh ? "ส่งรีวิวไม่สำเร็จ ลองอีกครั้งนะ" : "Could not post your review. Try again."),
          "error",
        );
        return;
      }
      const base = cache.get(clipId) ?? { counts: {}, mine: null, comments: [] };
      cache.set(clipId, {
        ...base,
        comments: [result.comment, ...base.comments.filter((c) => c.support_id !== result.comment?.support_id)].slice(0, 30),
      });
      setDraft("");
      emit(clipId);
      showToast(isTh ? "ส่งรีวิวให้เพื่อนแล้ว" : "Review sent to your peer", "success");
    } catch {
      showToast(isTh ? "ส่งรีวิวไม่สำเร็จ ลองอีกครั้งนะ" : "Could not post your review. Try again.", "error");
    } finally {
      setPosting(false);
    }
  };

  const react = async (key: BeeReactionKey) => {
    if (reacting) return;
    const next = mine === key ? null : key;
    setReacting(true);
    try {
      const response = await fetch("/api/clip-feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clipId, reaction: next }),
      });
      const result = await response.json() as { ok?: boolean; pointsAwarded?: number };
      if (!response.ok || !result.ok) throw new Error("Unconfirmed reaction");
      const base = cache.get(clipId) ?? { counts: {}, mine: null, comments: [] };
      const counts = { ...base.counts };
      if (base.mine) counts[base.mine] = Math.max(0, (counts[base.mine] ?? 0) - 1);
      if (next) counts[next] = (counts[next] ?? 0) + 1;
      cache.set(clipId, { ...base, counts, mine: next });
      emit(clipId);
      if (result.pointsAwarded) {
        showToast(isTh ? `+${result.pointsAwarded} แต้มมหาลัย` : `+${result.pointsAwarded} University Pts`, "success");
      }
    } catch {
      showToast(isTh ? "ส่งรีแอ็กชันไม่สำเร็จ" : "Could not save your reaction.", "error");
    } finally {
      setReacting(false);
    }
  };

  const isPaneLayout = layout === "pane";
  const visible = isPaneLayout || showAll ? comments : comments.slice(0, 2);

  const renderReactionStrip = (compactGap = false) => (
    <div
      className={`flex items-center ${compactGap ? "gap-1.5" : "gap-1.5"}`}
      role="group"
      aria-label={isTh ? "รีแอ็กชันผึ้ง" : "Bee reactions"}
    >
      {BEE_REACTIONS.map((r) => {
        const active = mine === r.key;
        const n = counts[r.key] ?? 0;
        const fullLabel = isTh ? r.th : r.en;
        const shortLabel = isTh ? r.shortTh : r.shortEn;
        return (
          <button
            key={r.key}
            type="button"
            onClick={() => react(r.key)}
            aria-pressed={active}
            aria-label={fullLabel}
            title={fullLabel}
            className={`m3e-morph-pill relative flex min-h-[64px] min-w-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 py-1.5 transition-colors ${
              active
                ? "bg-surface-container-high text-on-surface font-bold ring-2 ring-[#FBBC04] shadow-xs"
                : "bg-surface-container-low text-on-surface-variant font-medium hover:bg-surface-container"
            }`}
          >
            {n > 0 ? (
              <span
                className={`tabular-nums absolute right-1 top-1 min-w-[18px] rounded-full px-1 text-center text-[10px] font-bold leading-[18px] ${
                  active
                    ? "bg-[#2B1D00] text-[#FFFDF7]"
                    : "bg-surface-container-highest text-on-surface"
                }`}
              >
                {n}
              </span>
            ) : null}
            <BeeIcon kind={r.key} className="h-8 w-8 shrink-0" />
            <span className="thai-safe text-[11px] leading-tight">
              {shortLabel}
            </span>
          </button>
        );
      })}
    </div>
  );

  if (isPaneLayout) {
    return (
      <div className="flex h-full min-h-0 flex-col bg-surface-container-lowest text-on-surface">
        {/* Bee Reactions Strip */}
        <div className="shrink-0 bg-surface-container-lowest px-4 pb-3 pt-2.5">
          <p className="thai-safe mb-2 text-[11px] font-semibold text-on-surface-variant">
            {isTh ? "ส่งรีแอ็กชันผึ้ง (ได้ +1 แต้มมหาลัย)" : "Bee reactions (+1 Campus pt)"}
          </p>
          {renderReactionStrip(false)}
        </div>

        {/* Scrollable Peer Comments Stream */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5">
          {isLoading ? (
            <div
              role="status"
              aria-label={isTh ? "กำลังโหลดรีวิว" : "Loading reviews"}
              className="flex flex-col gap-3 py-2"
            >
              <span className="sr-only">
                {isTh ? "กำลังโหลดรีวิวและรีแอ็กชัน" : "Loading reviews and reactions"}
              </span>
              <div className="h-3 w-32 rounded-full bg-surface-container-high motion-safe:animate-pulse motion-reduce:animate-none" />
              <div className="h-14 w-full rounded-2xl bg-surface-container-low motion-safe:animate-pulse motion-reduce:animate-none" />
              <div className="h-14 w-full rounded-2xl bg-surface-container-low motion-safe:animate-pulse motion-reduce:animate-none" />
            </div>
          ) : null}

          {!isLoading && comments.length > 0 ? (
            <div className="flex flex-col gap-3">
              <p className="text-xs font-semibold text-on-surface-variant">
                {isTh ? `คอมเมนต์ & รีวิวจากเพื่อน (${comments.length})` : `Comments & reviews (${comments.length})`}
              </p>
              {visible.map((c) => (
                <div key={c.support_id} className="flex items-start gap-2.5 rounded-2xl bg-surface-container-low/70 p-2.5">
                  <UserAvatar
                    src={c.supporter_avatar_url}
                    name={c.supporter_name}
                    size="sm"
                    frame={
                      c.supporter_uid === profile.uid
                        ? equippedFrame
                        : sanitizeAvatarFrameId(c.supporter_frame)
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-on-surface">
                      {c.supporter_name}
                      <span className="ml-1.5 font-normal text-on-surface-variant/70">
                        {formatRelativeBangkok(c.created_at, locale)}
                      </span>
                    </p>
                    <p className="thai-safe mt-0.5 break-words text-[13px] leading-snug text-on-surface-variant">
                      {c.kudos_message}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {!isLoading && comments.length === 0 && showEmptyState ? (
            <div className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-4 text-on-surface-variant">
              <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-on-surface-variant" aria-hidden="true" />
              <p className="thai-safe text-xs leading-relaxed">
                {isTh
                  ? "ยังไม่มีคอมเมนต์จากเพื่อน ส่งผึ้งด้านบนหรือพิมพ์รีวิวให้กำลังใจเพื่อนคนแรกได้เลย!"
                  : "No peer reviews yet. Send a Bee reaction above or leave the first comment."}
              </p>
            </div>
          ) : null}
        </div>

        {/* Sticky Bottom TikTok-Style Comment Composer */}
        {!isOwnClip ? (
          <form
            onSubmit={(event) => void postComment(event)}
            className="flex shrink-0 items-end gap-2 bg-surface-container-lowest px-4 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pt-2.5"
          >
            <label className="sr-only" htmlFor={`peer-review-${clipId}`}>
              {isTh ? "เขียนคอมเมนต์ให้เพื่อน" : "Write a comment"}
            </label>
            <textarea
              id={`peer-review-${clipId}`}
              value={draft}
              onChange={(event) => setDraft(event.target.value.slice(0, 280))}
              rows={2}
              maxLength={280}
              placeholder={
                isTh
                  ? "เขียนคอมเมนต์ให้กำลังใจเพื่อน (อย่างน้อย 5 ตัวอักษร)"
                  : "Add a supportive comment (min 5 chars)..."
              }
              className="thai-safe min-h-12 min-w-0 flex-1 resize-y rounded-[18px] border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-base text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-[#FBBC04]/40"
            />
            <button
              type="submit"
              disabled={posting || draft.trim().length < 5}
              aria-label={isTh ? "ส่งคอมเมนต์" : "Send comment"}
              className="buzz-btn-honey inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-sm transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4 stroke-[2.1]" aria-hidden="true" />
            </button>
          </form>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {renderReactionStrip(true)}

      {isLoading ? (
        <div
          role="status"
          aria-label={isTh ? "กำลังโหลดรีวิว" : "Loading reviews"}
          className="flex flex-col gap-3 py-2"
        >
          <span className="sr-only">{isTh ? "กำลังโหลดรีวิวและรีแอ็กชัน" : "Loading reviews and reactions"}</span>
          <div className="h-3 w-32 rounded-full bg-surface-container-high motion-safe:animate-pulse motion-reduce:animate-none" />
          <div className="h-10 w-full rounded-xl bg-surface-container-low motion-safe:animate-pulse motion-reduce:animate-none" />
        </div>
      ) : null}

      {!isLoading && comments.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          <p className="text-[11px] font-semibold text-on-surface-variant">
            {isTh ? `รีวิวจากเพื่อน (${comments.length})` : `Peer reviews (${comments.length})`}
          </p>
          {visible.map((c) => (
            <div key={c.support_id} className="flex items-start gap-2.5">
              <UserAvatar
                src={c.supporter_avatar_url}
                name={c.supporter_name}
                size="sm"
                frame={
                  c.supporter_uid === profile.uid
                    ? equippedFrame
                    : sanitizeAvatarFrameId(c.supporter_frame)
                }
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-on-surface">
                  {c.supporter_name}
                  <span className="ml-1.5 font-normal text-disabled-content">
                    {formatRelativeBangkok(c.created_at, locale)}
                  </span>
                </p>
                <p className="thai-safe text-[13px] leading-snug text-on-surface-variant">{c.kudos_message}</p>
              </div>
            </div>
          ))}
          {comments.length > 2 ? (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="min-h-[48px] self-start text-xs font-semibold text-primary"
            >
              {showAll ? (isTh ? "ย่อรีวิว" : "Show fewer") : isTh ? `อ่านรีวิวทั้งหมด` : "Read all reviews"}
            </button>
          ) : null}
        </div>
      ) : null}

      {!isLoading && comments.length === 0 && showEmptyState ? (
        <div className="flex items-start gap-2.5 rounded-2xl bg-surface-container-low p-3 text-on-surface-variant">
          <MessageCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="thai-safe text-xs leading-relaxed">
            {isTh ? "ยังไม่มีรีวิวจากเพื่อน ส่ง Bee reaction ให้กำลังใจได้เลย" : "No peer reviews yet. Send a Bee reaction to show support."}
          </p>
        </div>
      ) : null}

      {!isOwnClip ? (
        <form onSubmit={(event) => void postComment(event)} className="flex items-end gap-2 pt-2">
          <label className="sr-only" htmlFor={`peer-review-${clipId}`}>
            {isTh ? "เขียนรีวิวให้เพื่อน" : "Write a peer review"}
          </label>
          <textarea
            id={`peer-review-${clipId}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, 280))}
            rows={2}
            maxLength={280}
            placeholder={isTh ? "ฝากรีวิวให้กำลังใจเพื่อน (อย่างน้อย 5 ตัวอักษร)" : "Leave a supportive review (at least 5 characters)"}
            className="thai-safe min-h-12 min-w-0 flex-1 resize-y rounded-[18px] border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-base text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-[#FBBC04]/40"
          />
          <button
            type="submit"
            disabled={posting || draft.trim().length < 5}
            aria-label={isTh ? "ส่งรีวิว" : "Send review"}
            className="buzz-btn-honey inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full shadow-sm transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-4 w-4 stroke-[2.1]" aria-hidden="true" />
          </button>
        </form>
      ) : null}
    </div>
  );
}
