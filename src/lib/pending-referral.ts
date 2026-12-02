const PENDING_REF_STORAGE_KEY = "gsa_buzz_pending_ref";

/** Keeps an invite code until sign-in; the server still validates every claim. */
export function setPendingReferralCode(code: string): void {
  if (typeof window === "undefined") return;
  const clean = code.trim().toUpperCase();
  if (!/^GSATHB\d{4}$/.test(clean)) return;
  try {
    window.localStorage.setItem(PENDING_REF_STORAGE_KEY, clean);
  } catch {
    // Referral attribution is best-effort until the account is signed in.
  }
}

export function getPendingReferralCode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(PENDING_REF_STORAGE_KEY);
    return value && /^GSATHB\d{4}$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function clearPendingReferralCode(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_REF_STORAGE_KEY);
  } catch {
    // The reward is already recorded on the server.
  }
}

const PENDING_RALLY_UNI_KEY = "gsa_buzz_pending_rally_uni";

export function savePendingRallyUni(uni: string): void {
  if (typeof window === "undefined") return;
  const clean = uni.trim().slice(0, 120);
  if (!clean) return;
  try {
    window.localStorage.setItem(PENDING_RALLY_UNI_KEY, clean);
  } catch {
    // Best-effort prefill before Google OAuth redirect.
  }
}

export function getPendingRallyUni(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(PENDING_RALLY_UNI_KEY);
    return value && value.trim().length > 0 ? value.trim() : null;
  } catch {
    return null;
  }
}

export function clearPendingRallyUni(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_RALLY_UNI_KEY);
  } catch {
    // Ignore storage cleanup errors.
  }
}
