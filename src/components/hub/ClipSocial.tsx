"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Crown,
  Lightbulb,
  MessageCircle,
  Send,
  X,
} from "lucide-react";
import { awardHoneyAction } from "@/app/actions";
import { UserAvatar } from "@/components/shared/UserAvatar";
import {
  BEE_REACTIONS,
  BeeIcon,
  type BeeReactionKey,
} from "@/components/icons/BeeIcons";
import { HoneyIcon } from "@/components/icons/PlatformIcons";
import { useAppShell } from "@/components/shell/AppShellContext";
import { useLocale } from "@/components/i18n/LocaleContext";
import type { AvatarFrameId } from "@/lib/avatar-frames";
import {
  readLocalBackup,
  readLocalReactions,
  saveLocalHoneyAward,
  syncLocalBonusPointsToServer,
  writeLocalReaction,
} from "@/lib/local-backup";
import { formatRelativeBangkok } from "@/lib/buzz";
import type {
  HoneyRewardTier,
  HoneyRewardType,
  SupportKudosItem,
} from "@/types/buzz";

interface ClipSocialData {
  counts: Record<string, number>;
  mine: string | null;
  comments: SupportKudosItem[];
}

const cache = new Map<string, ClipSocialData>();
const listeners = new Map<string, Set<() => void>>();
let queue = new Set<string>();
let timer: number | null = null;
let cachedDisplayTransitionSupport: boolean | undefined;

function emit(id: string) {
  listeners.get(id)?.forEach((fn) => fn());
}

/**
 * Probes actual discrete `display` transition support (Firefox 129+ parses
 * `transition-behavior: allow-discrete` without transitioning `display`).
 */
function canTransitionDisplay(): boolean {
  if (cachedDisplayTransitionSupport !== undefined) {
    return cachedDisplayTransitionSupport;
  }
  if (
    typeof window === "undefined" ||
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  cachedDisplayTransitionSupport = getComputedStyle(probe).display === "block";
  probe.remove();
  return cachedDisplayTransitionSupport;
}

function supportsTopLayerExit(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.CSS?.supports?.("overlay", "auto")) &&
    canTransitionDisplay()
  );
}

async function closeDialogSmoothly(dialog: HTMLDialogElement | null) {
  if (!dialog || !dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute("data-closing", "");
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 320)),
      ]);
    }
    if (!dialog.hasAttribute("data-closing")) return;
    dialog.removeAttribute("data-closing");
  }
  if (dialog.open) {
    dialog.close();
  }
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

function updateCachedCommentReward(
  clipId: string,
  supportId: string,
  rewardType: HoneyRewardType,
  honeyAwarded: number,
) {
  const prev = cache.get(clipId);
  if (!prev) return;
  cache.set(clipId, {
    ...prev,
    comments: prev.comments.map((c) =>
      c.support_id === supportId
        ? { ...c, reward_type: rewardType, honey_awarded: honeyAwarded }
        : c,
    ),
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
          reactions?: Record<
            string,
            { counts: Record<string, number>; mine: string | null }
          >;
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
        if (!cache.has(id)) {
          cache.set(id, { counts: {}, mine: null, comments: [] });
        }
        emit(id);
      }
    });
}

function request(id: string) {
  if (cache.has(id)) return;
  queue.add(id);
  if (timer === null) timer = window.setTimeout(flush, 30);
}

export interface ClipSocialProps {
  clipId: string;
  isOwnClip?: boolean;
  showEmptyState?: boolean;
  layout?: string;
  clipLabel?: string;
  bestRemaining?: number;
  tipRemaining?: number;
}

/**
 * Uniform-height card bar (5 custom Bee reactions + click-to-open Comments & Honey Dialog).
 * Keeps every clip card identical in height across Profile and Feed grids, while letting
 * clip owners read comments and award Honey (+3 Best / +1 Helpful) right from the clip!
 */
export function ClipSocial({
  clipId,
  isOwnClip = false,
  clipLabel,
  bestRemaining,
  tipRemaining,
}: ClipSocialProps) {
  const { locale } = useLocale();
  const isTh = locale === "th";
  const { profile, equippedFrame, myClips, setMyClips, setWallet, showToast } =
    useAppShell();

  const [, force] = useState(0);
  const [poppedKey, setPoppedKey] = useState<BeeReactionKey | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const [awardingId, setAwardingId] = useState<string | null>(null);
  const [freshAwardId, setFreshAwardId] = useState<string | null>(null);
  const [localAwardTick, setLocalAwardTick] = useState(0);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const dialogTitleId = useId();
  const commentInputId = useId();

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

  // Merge locally persisted honey awards so awarded state never flickers across devices/reloads
  const localHoneyMap = useMemo(() => {
    void localAwardTick;
    return readLocalBackup(profile.uid).honeyAwards;
  }, [profile.uid, localAwardTick]);

  // Live Honey budget for this clip (synced with AppShell myClips + local awards)
  const matchingClip = useMemo(
    () => myClips.find((c) => c.clip_id === clipId),
    [myClips, clipId],
  );

  const { bestBudget, tipBudget } = useMemo(() => {
    const baseBest =
      bestRemaining ?? matchingClip?.best_feedback_remaining ?? 1;
    const baseTip = tipRemaining ?? matchingClip?.helpful_tip_remaining ?? 2;

    // Count local awards on this clip that haven't already decremented server budget
    let bestUsedLocal = 0;
    let tipUsedLocal = 0;
    for (const c of comments) {
      if (c.reward_type && c.reward_type !== "NONE") continue;
      const localAward = localHoneyMap[c.support_id];
      if (!localAward) continue;
      if (localAward.tier === "BEST_FEEDBACK") bestUsedLocal += 1;
      if (localAward.tier === "HELPFUL_TIP") tipUsedLocal += 1;
    }

    return {
      bestBudget: Math.max(0, baseBest - bestUsedLocal),
      tipBudget: Math.max(0, baseTip - tipUsedLocal),
    };
  }, [bestRemaining, tipRemaining, matchingClip, comments, localHoneyMap]);

  const unrewardedPeerCount = useMemo(() => {
    if (!isOwnClip) return 0;
    return comments.filter((c) => {
      if (c.supporter_uid === profile.uid) return false;
      const serverReward =
        c.reward_type && c.reward_type !== "NONE" ? c.reward_type : null;
      const reward = serverReward ?? localHoneyMap[c.support_id]?.tier;
      return !reward;
    }).length;
  }, [isOwnClip, comments, profile.uid, localHoneyMap]);

  // Native <dialog> showModal + Safari/Firefox light-dismiss & animated exit fallbacks
  const openCommentsDialog = useCallback(() => {
    setDialogOpen(true);
    queueMicrotask(() => {
      const dialog = dialogRef.current;
      if (dialog && !dialog.open) {
        dialog.removeAttribute("data-closing");
        dialog.showModal();
      }
    });
  }, []);

  const requestCloseDialog = useCallback(() => {
    void closeDialogSmoothly(dialogRef.current).then(() => {
      setDialogOpen(false);
    });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !dialogOpen) return;

    const handleCancel = (event: Event) => {
      event.preventDefault();
      requestCloseDialog();
    };

    const handleClose = () => {
      dialog.removeAttribute("data-closing");
      setDialogOpen(false);
    };

    // Mandatory fallback for browsers without native <dialog closedby="any"> (e.g. Safari)
    const handleBackdropClick = (event: MouseEvent) => {
      if ("closedBy" in HTMLDialogElement.prototype) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        requestCloseDialog();
      }
    };

    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("click", handleBackdropClick);
    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("click", handleBackdropClick);
    };
  }, [dialogOpen, requestCloseDialog]);

  const react = async (key: BeeReactionKey) => {
    const next = mine === key ? null : key;
    const base = data ?? { counts: {}, mine: null, comments: [] };
    const newCounts = { ...base.counts };
    if (mine) newCounts[mine] = Math.max(0, (newCounts[mine] ?? 0) - 1);
    if (next) newCounts[next] = (newCounts[next] ?? 0) + 1;
    cache.set(clipId, { ...base, counts: newCounts, mine: next });
    emit(clipId);

    if (next) {
      setPoppedKey(null);
      requestAnimationFrame(() => setPoppedKey(key));
    }

    try {
      const response = await fetch("/api/clip-feed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "reaction", clipId, reaction: next }),
      });
      const result = await response.json() as { ok?: boolean; pointsAwarded?: number };
      if (!response.ok || !result.ok) throw new Error("Could not save reaction");
      writeLocalReaction(profile.uid, clipId, next);
      const points = Number(result.pointsAwarded) || 0;
      if (points > 0) {
        setWallet((prev) => ({
          ...prev,
          weekly_buzz_more: prev.weekly_buzz_more + points,
          season_buzz_more: prev.season_buzz_more + points,
        }));
        showToast(
          isTh
            ? `+${points} แต้มมหาลัย จากการส่งผึ้ง`
            : `+${points} University Pts`,
          "success",
        );
      }
    } catch {
      const rollbackCounts = { ...newCounts };
      if (next) rollbackCounts[next] = Math.max(0, (rollbackCounts[next] ?? 0) - 1);
      if (mine) rollbackCounts[mine] = (rollbackCounts[mine] ?? 0) + 1;
      cache.set(clipId, { ...base, counts: rollbackCounts, mine });
      emit(clipId);
      showToast(isTh ? "ส่งรีแอ็กชันไม่สำเร็จ" : "Could not save your reaction.", "error");
    }
  };

  const handleAwardInlineHoney = async (
    item: SupportKudosItem,
    tier: HoneyRewardTier,
  ) => {
    if (awardingId) return;
    setAwardingId(item.support_id);

    const isUuidSupport =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        item.support_id,
      );

    let resolvedHoney = tier === "BEST_FEEDBACK" ? 3 : 1;
    let resolvedBonus = tier === "BEST_FEEDBACK" ? 20 : 10;
    let resolvedRewardType: HoneyRewardType = tier;
    let nextBest =
      tier === "BEST_FEEDBACK" ? Math.max(0, bestBudget - 1) : bestBudget;
    let nextTip =
      tier === "HELPFUL_TIP" ? Math.max(0, tipBudget - 1) : tipBudget;

    if (isUuidSupport) {
      try {
        const res = await awardHoneyAction({
          support_id: item.support_id,
          tier,
        });
        if (res.ok && res.data) {
          resolvedHoney = res.data.honey_awarded;
          resolvedBonus = res.data.buzz_more_bonus;
          resolvedRewardType = res.data.reward_type;
          nextBest = res.data.best_feedback_remaining;
          nextTip = res.data.helpful_tip_remaining;
        } else {
          const errMsg = res.error ?? "";
          const isFallbackable =
            errMsg.includes("Could not find") ||
            errMsg.includes("PGRST") ||
            errMsg.includes("does not exist") ||
            errMsg.includes("42703") ||
            errMsg.includes("42P01");
          if (!isFallbackable && errMsg) {
            setAwardingId(null);
            showToast(errMsg, "error");
            return;
          }
        }
      } catch {
        // Gracefully proceed with local persistence fallback
      }
    }

    saveLocalHoneyAward(
      profile.uid,
      {
        support_id: item.support_id,
        clip_id: clipId,
        supporter_uid: item.supporter_uid,
        supporter_name: item.supporter_name,
        tier,
        honey_awarded: resolvedHoney,
        buzz_more_bonus: resolvedBonus,
        created_at: new Date().toISOString(),
      },
      profile.university,
    );

    updateCachedCommentReward(
      clipId,
      item.support_id,
      resolvedRewardType,
      resolvedHoney,
    );

    setMyClips((prev) =>
      prev.map((c) =>
        c.clip_id === clipId
          ? {
              ...c,
              best_feedback_remaining: nextBest,
              helpful_tip_remaining: nextTip,
            }
          : c,
      ),
    );

    if (resolvedBonus > 0) {
      setWallet((prev) => ({
        ...prev,
        weekly_buzz_more: prev.weekly_buzz_more + resolvedBonus,
        season_buzz_more: prev.season_buzz_more + resolvedBonus,
      }));
      void syncLocalBonusPointsToServer(profile.uid);
    }

    setLocalAwardTick((n) => n + 1);
    setFreshAwardId(item.support_id);
    setAwardingId(null);

    showToast(
      isTh
        ? `มอบ +${resolvedHoney} Honey ให้ ${item.supporter_name} แล้ว (+${resolvedBonus} แต้มมหาลัย)`
        : `Awarded +${resolvedHoney} Honey to ${item.supporter_name} (+${resolvedBonus} pts)`,
      "success",
    );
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
      supporter_name:
        profile.nickname || profile.email.split("@")[0] || "Ambassador",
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
        showToast(
          isTh ? "ส่งคอมเมนต์ให้เพื่อนแล้ว" : "Comment posted",
          "success",
        );
      }
    } catch {
      // Optimistic comment remains visible
    } finally {
      setSendingComment(false);
    }
  };

  // IME-safe Enter-to-submit for Thai/CJK keyboards (modern-web-guidance: ime-safe-enter-submit)
  const handleCommentKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const nativeEvent = e.nativeEvent as KeyboardEvent;
      if (nativeEvent.isComposing || nativeEvent.keyCode === 229) {
        return;
      }
      if (draft.trim().length >= 2 && !sendingComment) {
        formRef.current?.requestSubmit();
      }
    }
  };

  const canAwardAnyHoney = isOwnClip && (bestBudget > 0 || tipBudget > 0);

  return (
    <div className="flex flex-col gap-2.5">
      {/* Row 1: 5 Custom Bee Reactions (Uniform Height on Every Card) */}
      <div
        className="flex items-center gap-1.5"
        role="group"
        aria-label={isTh ? "รีแอ็กชันผึ้ง" : "Bee reactions"}
      >
        {BEE_REACTIONS.map((r) => {
          const active = mine === r.key;
          const n = counts[r.key] ?? 0;
          const isPopping = poppedKey === r.key;
          return (
            <button
              key={r.key}
              type="button"
              onClick={() => react(r.key)}
              aria-pressed={active}
              aria-label={isTh ? r.th : r.en}
              title={isTh ? r.th : r.en}
              className={`taste-btn flex min-h-[46px] min-w-[44px] flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl px-1 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8] ${
                active
                  ? "bg-[#FEF7E0] ring-1 ring-[#FBBC04]"
                  : "bg-[#F8FAFC] hover:bg-[#F1F5F9]"
              }`}
            >
              <BeeIcon
                kind={r.key}
                className={`h-7 w-7 ${isPopping ? "gsa-bee-pop" : ""}`}
              />
              <span className="tabular-nums text-[10px] font-medium text-[#64748B]">
                {n > 0 ? n : ""}
              </span>
            </button>
          );
        })}
      </div>

      {/* Row 2: Uniform Click-to-Open Comments & Inline Honey Trigger Bar */}
      <button
        type="button"
        onClick={openCommentsDialog}
        className="taste-btn flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 text-left transition-colors hover:border-[#CBD5E1] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
      >
        <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#0F172A]">
          <MessageCircle
            className="h-4 w-4 shrink-0 text-[#1A73E8] stroke-[1.9]"
            aria-hidden="true"
          />
          <span className="thai-safe truncate">
            {comments.length > 0
              ? isTh
                ? `ดูคอมเมนต์และรีวิว (${comments.length})`
                : `Read comments & reviews (${comments.length})`
              : isTh
                ? "คอมเมนต์ให้กำลังใจเพื่อน"
                : "Write a peer comment"}
          </span>
        </span>

        {canAwardAnyHoney && unrewardedPeerCount > 0 ? (
          <span className="tabular-nums inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A4A00] ring-1 ring-[#FBBC04]/50">
            <HoneyIcon className="h-3 w-3" />
            <span>
              {isTh
                ? `ให้ Honey (${unrewardedPeerCount})`
                : `Award (${unrewardedPeerCount})`}
            </span>
          </span>
        ) : (
          <span className="tabular-nums shrink-0 text-[11px] font-medium text-[#64748B]">
            {comments.length > 0
              ? isTh
                ? "เปิดอ่าน"
                : "Open"
              : isTh
                ? "เขียนเม้นแรก"
                : "Add"}
          </span>
        )}
      </button>

      {/* Native Top-Layer Modal <dialog closedby="any"> for Comments + Direct Honey Awarding */}
      {dialogOpen ? (
        <dialog
          ref={dialogRef}
          closedby="any"
          aria-labelledby={dialogTitleId}
          className="gsa-dialog"
        >
          <div className="flex max-h-[84dvh] flex-col overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-[0_24px_60px_-16px_rgba(15,23,42,0.28)]">
            {/* Dialog Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#F1F5F9] px-5 py-4">
              <div className="min-w-0">
                <h3
                  id={dialogTitleId}
                  className="thai-safe truncate text-base font-bold text-[#0F172A]"
                >
                  {isTh ? "คอมเมนต์จากเพื่อน" : "Peer Comments"}
                  {clipLabel ? (
                    <span className="ml-1.5 font-medium text-[#64748B]">
                      · {clipLabel}
                    </span>
                  ) : null}
                </h3>
                {isOwnClip ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="thai-safe text-[#64748B]">
                      {isTh ? "งบให้ Honey คลิปนี้:" : "Clip Honey budget:"}
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-2 py-0.5 font-semibold text-[#9A4A00]">
                      <Crown className="h-3 w-3 stroke-[2]" aria-hidden="true" />
                      <span>
                        +3 {isTh ? "เหลือ" : "left"} {bestBudget}/1
                      </span>
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2 py-0.5 font-semibold text-[#137333]">
                      <Lightbulb
                        className="h-3 w-3 stroke-[2]"
                        aria-hidden="true"
                      />
                      <span>
                        +1 {isTh ? "เหลือ" : "left"} {tipBudget}/2
                      </span>
                    </span>
                  </div>
                ) : (
                  <p className="thai-safe mt-0.5 text-xs text-[#64748B]">
                    {isTh
                      ? `${comments.length} คอมเมนต์ · ร่วมแสดงความคิดเห็นหรือให้กำลังใจเจ้าของคลิปได้ทันที`
                      : `${comments.length} comments · Share constructive feedback with the creator`}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={requestCloseDialog}
                aria-label={isTh ? "ปิดหน้าต่างคอมเมนต์" : "Close comments"}
                className="taste-btn inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A73E8]"
              >
                <X className="h-4 w-4 stroke-[2]" aria-hidden="true" />
              </button>
            </div>

            {/* Comments Scroll Area */}
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
              {comments.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-6 py-10 text-center">
                  <MessageCircle
                    className="h-6 w-6 text-[#94A3B8] stroke-[1.75]"
                    aria-hidden="true"
                  />
                  <p className="thai-safe text-sm font-semibold text-[#0F172A]">
                    {isTh ? "ยังไม่มีคอมเมนต์บนคลิปนี้" : "No comments yet"}
                  </p>
                  <p className="thai-safe max-w-xs text-xs text-[#64748B]">
                    {isTh
                      ? "เป็นคนแรกที่พิมพ์คอมเมนต์หรือข้อเสนอแนะดีๆ ด้านล่างได้เลย"
                      : "Be the first to leave helpful feedback below."}
                  </p>
                </div>
              ) : (
                comments.map((c) => {
                  const commentFrame =
                    c.supporter_uid === profile.uid
                      ? equippedFrame
                      : ((
                          c as SupportKudosItem & { supporter_frame?: string }
                        ).supporter_frame as AvatarFrameId | undefined) ??
                        "none";
                  const localAward = localHoneyMap[c.support_id];
                  const serverReward =
                    c.reward_type && c.reward_type !== "NONE"
                      ? c.reward_type
                      : null;
                  const resolvedReward =
                    serverReward ?? localAward?.tier ?? null;
                  const resolvedHoney =
                    c.honey_awarded ?? localAward?.honey_awarded ?? 0;
                  const canAwardThis =
                    isOwnClip &&
                    c.supporter_uid !== profile.uid &&
                    !resolvedReward;
                  const isAwardingThis = awardingId === c.support_id;
                  const isFresh = freshAwardId === c.support_id;

                  return (
                    <div
                      key={c.support_id}
                      className="flex items-start gap-2.5"
                    >
                      <UserAvatar
                        src={c.supporter_avatar_url}
                        name={c.supporter_name}
                        size="sm"
                        frame={commentFrame}
                      />
                      <div className="min-w-0 flex-1 rounded-2xl border border-[#F1F5F9] bg-[#F8FAFC] px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <p className="truncate text-xs font-semibold text-[#0F172A]">
                            {c.supporter_name}
                            <span className="ml-1.5 font-normal text-[#94A3B8]">
                              {formatRelativeBangkok(c.created_at, locale)}
                            </span>
                          </p>

                          {resolvedReward ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                isFresh ? "gsa-honey-spark" : ""
                              } ${
                                resolvedReward === "BEST_FEEDBACK"
                                  ? "bg-[#FEF7E0] text-[#9A4A00] ring-1 ring-[#FBBC04]/50"
                                  : "bg-[#E6F4EA] text-[#137333]"
                              }`}
                            >
                              {resolvedReward === "BEST_FEEDBACK" ? (
                                <Crown
                                  className="h-3 w-3 stroke-[2]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CheckCircle2
                                  className="h-3 w-3 stroke-[2]"
                                  aria-hidden="true"
                                />
                              )}
                              <span>
                                {resolvedReward === "BEST_FEEDBACK"
                                  ? isTh
                                    ? `+${resolvedHoney || 3} Honey · ดีเยี่ยม`
                                    : `+${resolvedHoney || 3} Best Feedback`
                                  : resolvedReward === "HELPFUL_TIP"
                                    ? isTh
                                      ? `+${resolvedHoney || 1} Honey · ช่วยได้`
                                      : `+${resolvedHoney || 1} Helpful Tip`
                                    : isTh
                                      ? "ขอบคุณแล้ว"
                                      : "Thanked"}
                              </span>
                            </span>
                          ) : null}
                        </div>

                        <p className="thai-safe mt-1 break-words text-[13px] leading-relaxed text-[#334155]">
                          {c.kudos_message}
                        </p>

                        {/* Direct Inline Honey & Quality Rating (Only for Clip Owner on Peer Comments) */}
                        {canAwardThis ? (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#E2E8F0]/70 pt-2">
                            <button
                              type="button"
                              disabled={bestBudget <= 0 || isAwardingThis}
                              onClick={() =>
                                void handleAwardInlineHoney(c, "BEST_FEEDBACK")
                              }
                              className="taste-btn thai-safe inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-[#FBBC04]/70 bg-[#FEF7E0] px-2.5 text-[11px] font-semibold text-[#9A4A00] hover:bg-[#FDE68A]/70 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Crown
                                className="h-3 w-3 stroke-[2]"
                                aria-hidden="true"
                              />
                              <span>
                                {isTh
                                  ? "+3 Honey · คอมเมนต์ดีเยี่ยม"
                                  : "+3 Honey · Best"}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={tipBudget <= 0 || isAwardingThis}
                              onClick={() =>
                                void handleAwardInlineHoney(c, "HELPFUL_TIP")
                              }
                              className="taste-btn thai-safe inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-full border border-[#34A853]/40 bg-[#E6F4EA] px-2.5 text-[11px] font-semibold text-[#137333] hover:bg-[#CEEAD6] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Lightbulb
                                className="h-3 w-3 stroke-[2]"
                                aria-hidden="true"
                              />
                              <span>
                                {isTh
                                  ? "+1 Honey · ไอเดียช่วยได้"
                                  : "+1 Honey · Helpful"}
                              </span>
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Quick Comment Input (IME-Safe Enter Submit) */}
            <form
              ref={formRef}
              onSubmit={(e) => void handleSendQuickComment(e)}
              className="flex items-center gap-2 border-t border-[#F1F5F9] bg-[#F8FAFC] px-4 py-3"
            >
              <label htmlFor={commentInputId} className="visually-hidden">
                {isTh
                  ? "เขียนคอมเมนต์ให้กำลังใจเพื่อน"
                  : "Write a peer comment"}
              </label>
              <input
                id={commentInputId}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleCommentKeyDown}
                maxLength={280}
                placeholder={
                  isTh
                    ? "พิมพ์คอมเมนต์หรือคำแนะนำสั้นๆ..."
                    : "Write a constructive peer comment..."
                }
                className="thai-safe min-h-[42px] min-w-0 flex-1 rounded-full border border-[#CBD5E1] bg-white px-4 text-xs text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#1A73E8] focus:outline-none"
              />
              <button
                type="submit"
                disabled={draft.trim().length < 2 || sendingComment}
                aria-label={isTh ? "ส่งคอมเมนต์" : "Send comment"}
                className="taste-btn inline-flex h-[42px] w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#0F172A] text-white transition-colors hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5 stroke-[2]" aria-hidden="true" />
              </button>
            </form>
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
