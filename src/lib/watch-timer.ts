export interface StoredWatchState {
  started: boolean;
  accumulatedMs: number;
  awaySince: number | null;
  lastOpenClickAt: number | null;
  serverSessionId?: string | null;
  serverSessionStartedAt?: number | null;
}

export interface BuzzWatchSession {
  sessionId: string;
  startedAt: number;
}

const STORAGE_PREFIX = "gsa_buzz_watch_v1:";

/**
 * Cap a single un-flushed away interval (e.g. if a user opened IG and came back
 * hours later on a mobile Safari tab restore) so clocks stay bounded.
 */
export const MAX_SINGLE_AWAY_MS = 15 * 60 * 1000;

export function readWatchState(clipId: string): StoredWatchState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${clipId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredWatchState>;
    if (typeof parsed !== "object" || parsed === null) return null;
    return {
      started: Boolean(parsed.started),
      accumulatedMs:
        typeof parsed.accumulatedMs === "number" &&
        Number.isFinite(parsed.accumulatedMs)
          ? Math.max(0, parsed.accumulatedMs)
          : 0,
      awaySince:
        typeof parsed.awaySince === "number" &&
        Number.isFinite(parsed.awaySince)
          ? parsed.awaySince
          : null,
      lastOpenClickAt:
        typeof parsed.lastOpenClickAt === "number" &&
        Number.isFinite(parsed.lastOpenClickAt)
          ? parsed.lastOpenClickAt
          : null,
      serverSessionId:
        typeof parsed.serverSessionId === "string" &&
        /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(parsed.serverSessionId)
          ? parsed.serverSessionId
          : null,
      serverSessionStartedAt:
        typeof parsed.serverSessionStartedAt === "number" &&
        Number.isFinite(parsed.serverSessionStartedAt)
          ? parsed.serverSessionStartedAt
          : null,
    };
  } catch {
    return null;
  }
}

export function writeWatchState(clipId: string, state: StoredWatchState): void {
  if (typeof window === "undefined") return;
  try {
    const existing = readWatchState(clipId);
    window.sessionStorage.setItem(
      `${STORAGE_PREFIX}${clipId}`,
      JSON.stringify({
        ...state,
        serverSessionId:
          state.serverSessionId !== undefined
            ? state.serverSessionId
            : existing?.serverSessionId ?? null,
        serverSessionStartedAt:
          state.serverSessionStartedAt !== undefined
            ? state.serverSessionStartedAt
            : existing?.serverSessionStartedAt ?? null,
      }),
    );
  } catch {
    // Ignore storage quota or private-mode restriction errors.
  }
}

export function clearWatchState(clipId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(`${STORAGE_PREFIX}${clipId}`);
  } catch {
    // Ignore storage errors.
  }
}

/** Starts or resumes the server-owned timer used to authorize a Buzz. */
export async function requestBuzzWatchSession(
  clipId: string,
  source: "QUEUE" | "DIRECTORY",
): Promise<BuzzWatchSession> {
  const response = await fetch("/api/buzz/watch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ clip_id: clipId, source }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || typeof data.session_id !== "string" || typeof data.started_at !== "string") {
    throw new Error(typeof data.error === "string" ? data.error : "Watch session unavailable");
  }
  const startedAt = Date.parse(data.started_at);
  if (!Number.isFinite(startedAt)) throw new Error("Watch session unavailable");
  return { sessionId: data.session_id, startedAt };
}

/**
 * True when the user has switched away to another browser tab, another window,
 * split-screen app, or native mobile app.
 * Note: Clicking inside a cross-origin <iframe> while staying on GSA Buzz keeps
 * `document.hidden === false` AND `document.hasFocus() === true`.
 */
export function isPageTrulyAway(): boolean {
  if (typeof document === "undefined") return false;
  if (document.hidden) return true;
  try {
    return !document.hasFocus();
  } catch {
    return false;
  }
}
