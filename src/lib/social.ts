import type { SocialLinkItem, SocialPlatform } from "@/types/buzz";

export interface SocialPlatformMeta {
  id: SocialPlatform;
  label: string;
  placeholder: string;
  baseUrl: string;
}

export const SOCIAL_PLATFORMS: readonly SocialPlatformMeta[] = [
  {
    id: "tiktok",
    label: "TikTok",
    placeholder: "@handle หรือ https://tiktok.com/@...",
    baseUrl: "https://www.tiktok.com/@",
  },
  {
    id: "instagram",
    label: "Instagram",
    placeholder: "@handle หรือ https://instagram.com/...",
    baseUrl: "https://www.instagram.com/",
  },
  {
    id: "youtube",
    label: "YouTube",
    placeholder: "@channel หรือ https://youtube.com/@...",
    baseUrl: "https://www.youtube.com/@",
  },
  {
    id: "facebook",
    label: "Facebook",
    placeholder: "username หรือ https://facebook.com/...",
    baseUrl: "https://www.facebook.com/",
  },
  {
    id: "x",
    label: "X",
    placeholder: "@handle หรือ https://x.com/...",
    baseUrl: "https://x.com/",
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    placeholder: "slug หรือ https://linkedin.com/in/...",
    baseUrl: "https://www.linkedin.com/in/",
  },
  {
    id: "other",
    label: "Link",
    placeholder: "https://...",
    baseUrl: "",
  },
] as const;

export function getSocialPlatformLabel(platform: SocialPlatform): string {
  return SOCIAL_PLATFORMS.find((p) => p.id === platform)?.label ?? "Link";
}

export function detectSocialPlatformFromUrl(rawUrl: string): SocialPlatform {
  try {
    const host = new URL(rawUrl.trim()).hostname.toLowerCase();
    if (host.includes("tiktok.com")) return "tiktok";
    if (host.includes("instagram.com")) return "instagram";
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "youtube";
    if (host.includes("facebook.com") || host.includes("fb.com")) return "facebook";
    if (host === "x.com" || host.endsWith(".x.com") || host.includes("twitter.com")) return "x";
    if (host.includes("linkedin.com")) return "linkedin";
    return "other";
  } catch {
    return "other";
  }
}

export function normalizeSocialLink(
  platform: SocialPlatform,
  rawInput: string,
): SocialLinkItem | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Full URL input
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
      const detected = platform === "other" ? detectSocialPlatformFromUrl(trimmed) : platform;
      const pathParts = parsed.pathname.split("/").filter(Boolean);
      const lastSegment = pathParts[pathParts.length - 1] ?? parsed.hostname;
      const cleanHandle = lastSegment.startsWith("@")
        ? lastSegment
        : detected === "tiktok" || detected === "youtube" || detected === "x"
          ? `@${lastSegment}`
          : lastSegment;
      return {
        platform: detected,
        handle: cleanHandle,
        url: parsed.toString(),
      };
    } catch {
      return null;
    }
  }

  // Domain without scheme (e.g. "instagram.com/arm.gsa")
  if (/^[a-z0-9.-]+\.[a-z]{2,}\//i.test(trimmed)) {
    return normalizeSocialLink(platform, `https://${trimmed}`);
  }

  // Handle input (e.g. "@arm.gsa" or "arm.gsa")
  const handleBody = trimmed.replace(/^@+/, "");
  if (!handleBody) return null;

  if (platform === "other") {
    return null;
  }

  const meta = SOCIAL_PLATFORMS.find((p) => p.id === platform);
  if (!meta) return null;

  return {
    platform,
    handle: `@${handleBody}`,
    url: `${meta.baseUrl}${encodeURIComponent(handleBody)}`,
  };
}

export function sanitizeSocialLinks(
  links: unknown,
  legacyHandle?: string | null,
): SocialLinkItem[] {
  const out: SocialLinkItem[] = [];
  const seen = new Set<string>();

  if (Array.isArray(links)) {
    for (const raw of links) {
      if (!raw || typeof raw !== "object") continue;
      if (String((raw as Record<string, unknown>).platform ?? "") === "_gsa_meta") {
        continue;
      }
      const rec = raw as Partial<SocialLinkItem>;
      if ((rec as { platform?: unknown }).platform === "_gsa_meta") continue;
      const plat = (rec.platform ?? "other") as SocialPlatform;
      const candidate = rec.url?.trim() || rec.handle?.trim() || "";
      const normalized = normalizeSocialLink(plat, candidate);
      if (!normalized) continue;
      const key = `${normalized.platform}:${normalized.url.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(normalized);
      if (out.length >= 6) break;
    }
  }

  if (out.length === 0 && legacyHandle && legacyHandle.trim()) {
    const legacy = normalizeSocialLink("tiktok", legacyHandle);
    if (legacy) out.push(legacy);
  }

  return out;
}
