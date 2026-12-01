"use client";

import { useEffect, useState } from "react";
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
export function ClipSocial({ clipId }: { clipId: string; isOwnClip?: boolean }) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, showToast } = useAppShell();
  const [, force] = useState(0);
  const [showAll, setShowAll] = useState(false);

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
      body: JSON.stringify({ clipId, reaction: next }),
    }).catch(() => {});

    if (next && !mine) {
      const pts = awardBeeReactionPoints(profile.uid, profile.university);
      if (pts > 0) {
        showToast(isTh ? `+${pts} แต้มมหาลัย จากการส่งผึ้ง` : `+${pts} University Pts`, "success");
        void syncLocalBonusPointsToServer(profile.uid);
      }
    }
  };

  const visible = showAll ? comments : comments.slice(0, 2);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1" role="group" aria-label={isTh ? "รีแอ็กชันผึ้ง" : "Bee reactions"}>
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
              className={`flex min-h-[48px] min-w-[48px] flex-1 flex-col items-center justify-center rounded-2xl px-1 py-1 transition-colors ${
                active ? "bg-[#FEF7E0] ring-1 ring-[#FBBC04]" : "bg-[#F8FAFC] hover:bg-[#F1F5F9]"
              }`}
            >
              <BeeIcon kind={r.key} className="h-7 w-7" />
              <span className="tabular-nums text-[10px] font-medium text-[#64748B]">{n > 0 ? n : ""}</span>
            </button>
          );
        })}
      </div>

      {comments.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          <p className="text-[11px] font-semibold text-[#64748B]">
            {isTh ? `รีวิวจากเพื่อน (${comments.length})` : `Peer reviews (${comments.length})`}
          </p>
          {visible.map((c) => (
            <div key={c.support_id} className="flex items-start gap-2.5">
              <UserAvatar src={c.supporter_avatar_url} name={c.supporter_name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#0F172A]">
                  {c.supporter_name}
                  <span className="ml-1.5 font-normal text-[#94A3B8]">
                    {formatRelativeBangkok(c.created_at, locale)}
                  </span>
                </p>
                <p className="thai-safe text-[13px] leading-snug text-[#475569]">{c.kudos_message}</p>
              </div>
            </div>
          ))}
          {comments.length > 2 ? (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="min-h-[36px] self-start text-xs font-semibold text-[#1A73E8]"
            >
              {showAll ? (isTh ? "ย่อรีวิว" : "Show fewer") : isTh ? `อ่านรีวิวทั้งหมด` : "Read all reviews"}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
