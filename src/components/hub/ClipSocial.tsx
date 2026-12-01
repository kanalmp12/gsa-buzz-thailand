"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { BEE_REACTIONS, BeeIcon, type BeeReactionKey } from "@/components/icons/BeeIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useLocale } from "@/components/i18n/LocaleContext";
import {
  awardBeeReactionPoints,
  readLocalReactions,
  syncLocalBonusPointsToServer,
  writeLocalReaction,
} from "@/lib/local-backup";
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

/** Immediately appends a newly submitted comment into the live feed cache. */
export function appendClipComment(clipId: string, item: SupportKudosItem): void {
  if (!clipId || !item.kudos_message?.trim()) return;
  const prev = cache.get(clipId) ?? { counts: {}, mine: null, comments: [] };
  const exists = prev.comments.some(
    (c) =>
      c.support_id === item.support_id ||
      (c.supporter_uid === item.supporter_uid &&
        c.kudos_message.trim() === item.kudos_message.trim()),
  );
  if (exists) return;
  cache.set(clipId, {
    ...prev,
    comments: [item, ...prev.comments],
  });
  emit(clipId);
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
          const incomingComments = json?.comments?.[id] ?? [];
          const existingComments = prev?.comments ?? [];
          const mergedComments: SupportKudosItem[] = [...incomingComments];
          for (const local of existingComments) {
            const dup = mergedComments.some(
              (c) =>
                c.support_id === local.support_id ||
                (c.supporter_uid === local.supporter_uid &&
                  c.kudos_message.trim() === local.kudos_message.trim()),
            );
            if (!dup) mergedComments.unshift(local);
          }
          cache.set(id, {
            counts: rx?.counts ?? prev?.counts ?? {},
            mine: prev?.mine ?? rx?.mine ?? null,
            comments: mergedComments,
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

/**
 * 5 custom Bee reactions + unlimited readable & writable peer comments per clip.
 * All reactions and comments sync cross-device via `/api/clip-feed` (zero-migration safe).
 */
export function ClipSocial({ clipId }: { clipId: string; isOwnClip?: boolean }) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, equippedFrame, setWallet, showToast } = useAppShell();
  const [, force] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [draft, setDraft] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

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
  const localMine = readLocalReactions(profile.uid)[clipId] ?? null;
  const mine = data?.mine ?? localMine;
  const counts = data?.counts ?? {};
  const comments = data?.comments ?? [];

  const react = (key: BeeReactionKey) => {
    const next = mine === key ? null : key;
    const base = data ?? { counts: {}, mine: null, comments: [] };
    const newCounts = { ...base.counts };
    if (mine) newCounts[mine] = Math.max(0, (newCounts[mine] ?? 0) - 1);
    if (next) newCounts[next] = (newCounts[next] ?? 0) + 1;
    cache.set(clipId, { ...base, counts: newCounts, mine: next });
    writeLocalReaction(profile.uid, clipId, next);
    emit(clipId);

    fetch("/api/clip-feed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "reaction", clipId, reaction: next }),
    }).catch(() => {});

    if (next && !mine) {
      const pts = awardBeeReactionPoints(profile.uid, profile.university);
      if (pts > 0) {
        setWallet((prev) => ({
          ...prev,
          weekly_buzz_more: prev.weekly_buzz_more + pts,
          season_buzz_more: prev.season_buzz_more + pts,
        }));
        showToast(
          isTh ? `+${pts} แต้มมหาลัย จากการส่งผึ้ง` : `+${pts} University Pts`,
          "success",
        );
        void syncLocalBonusPointsToServer(profile.uid);
      }
    }
  };

  const handleSendQuickComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (text.length < 2 || sendingComment) return;
    setSendingComment(true);

    const optimistic: SupportKudosItem = {
      support_id: `local-cm-${Date.now()}`,
      clip_id: clipId,
      supporter_uid: profile.uid,
      supporter_name: profile.nickname || profile.email.split("@")[0] || "Ambassador",
      supporter_gsa_id: profile.gsa_id || "",
      supporter_university: profile.university || null,
      supporter_avatar_url: profile.avatar_url || null,
      creator_uid: "",
      week_id: "",
      kudos_message: text,
      created_at: new Date().toISOString(),
    };
    appendClipComment(clipId, optimistic);
    setDraft("");

    try {
      const res = await fetch("/api/clip-feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "comment", clipId, message: text }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (json.ok) {
        showToast(isTh ? "ส่งคอมเมนต์ให้เพื่อนแล้ว" : "Comment posted", "success");
      }
    } catch {
      // Optimistic comment remains visible
    } finally {
      setSendingComment(false);
    }
  };

  const visible = showAll ? comments : comments.slice(0, 3);

  return (
    <div className="flex flex-col gap-3">
      {/* 5 Custom Bee Reactions */}
      <div
        className="flex items-center gap-1.5"
        role="group"
        aria-label={isTh ? "รีแอ็กชันผึ้ง" : "Bee reactions"}
      >
        {BEE_REACTIONS.map((r) => {
          const active = mine === r.key;
          const n = counts[r.key] ?? 0;
          return (
            <button
              key={r.key}
              type="button"
              onClick={() => react(r.key)}
              aria-pressed={active}
              aria-label={isTh ? r.th : r.en}
              title={isTh ? r.th : r.en}
              className={`flex min-h-[48px] min-w-[44px] flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl px-1 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                active
                  ? "bg-[#FEF7E0] ring-1 ring-[#FBBC04]"
                  : "bg-[#F8FAFC] hover:bg-[#F1F5F9]"
              }`}
            >
              <BeeIcon kind={r.key} className="h-7 w-7" />
              <span className="tabular-nums text-[10px] font-medium text-[#64748B]">
                {n > 0 ? n : ""}
              </span>
            </button>
          );
        })}
      </div>

      {/* Peer Comments List + Quick Comment Input (Unlimited Clips!) */}
      <div className="flex flex-col gap-2.5">
        {comments.length > 0 ? (
          <>
            <p className="text-[11px] font-semibold text-[#64748B]">
              {isTh
                ? `คอมเมนต์จากเพื่อน (${comments.length})`
                : `Peer comments (${comments.length})`}
            </p>
            {visible.map((c) => {
              const commentFrame =
                c.supporter_uid === profile.uid
                  ? equippedFrame
                  : ((c as SupportKudosItem & { supporter_frame?: string }).supporter_frame as
                      | import("@/lib/avatar-frames").AvatarFrameId
                      | undefined) ?? "none";
              return (
                <div key={c.support_id} className="flex items-start gap-2.5">
                  <UserAvatar
                    src={c.supporter_avatar_url}
                    name={c.supporter_name}
                    size="sm"
                    frame={commentFrame}
                  />
                  <div className="min-w-0 flex-1 rounded-xl bg-[#F8FAFC] px-3 py-2">
                    <p className="truncate text-xs font-semibold text-[#0F172A]">
                      {c.supporter_name}
                      <span className="ml-1.5 font-normal text-[#94A3B8]">
                        {formatRelativeBangkok(c.created_at, locale)}
                      </span>
                    </p>
                    <p className="thai-safe mt-0.5 break-words text-[13px] leading-snug text-[#475569]">
                      {c.kudos_message}
                    </p>
                  </div>
                </div>
              );
            })}
            {comments.length > 3 ? (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="min-h-[36px] cursor-pointer self-start text-xs font-semibold text-[#1A73E8] hover:underline"
              >
                {showAll
                  ? isTh
                    ? "ย่อคอมเมนต์"
                    : "Show fewer"
                  : isTh
                    ? `อ่านคอมเมนต์ทั้งหมด (${comments.length})`
                    : `Read all (${comments.length})`}
              </button>
            ) : null}
          </>
        ) : null}

        <form onSubmit={(e) => void handleSendQuickComment(e)} className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={280}
            placeholder={
              isTh ? "เขียนคอมเมนต์ให้กำลังใจเพื่อน..." : "Write a quick peer comment..."
            }
            aria-label={isTh ? "เขียนคอมเมนต์ให้กำลังใจเพื่อน" : "Write a peer comment"}
            className="thai-safe min-h-[42px] min-w-0 flex-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#1A73E8] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={draft.trim().length < 2 || sendingComment}
            aria-label={isTh ? "ส่งคอมเมนต์" : "Send comment"}
            className="inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#0F172A] text-white transition-colors hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
