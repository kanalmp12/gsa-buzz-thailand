import type { PlatformType } from "@/types/buzz";

export interface VideoEmbedMeta {
  platform: PlatformType;
  videoId: string | null;
  embedUrl: string | null;
  thumbnailUrl: string | null;
}

/**
 * Extracts embeddable iframe URLs and thumbnail previews from TikTok, YouTube Shorts/Watch, and Instagram Reels URLs.
 */
export function getVideoEmbedMeta(
  rawUrl: string | null | undefined,
  fallbackPlatform?: PlatformType,
): VideoEmbedMeta {
  const url = (rawUrl ?? "").trim();
  const defaultMeta: VideoEmbedMeta = {
    platform: fallbackPlatform ?? "OTHER",
    videoId: null,
    embedUrl: null,
    thumbnailUrl: null,
  };

  if (!url) return defaultMeta;

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname;

    // 1. YouTube Shorts / YouTube Watch / youtu.be
    if (host.includes("youtube.com") || host.includes("youtu.be")) {
      let ytId: string | null = null;

      if (host.includes("youtu.be")) {
        const seg = path.split("/").filter(Boolean)[0];
        if (seg && /^[A-Za-z0-9_-]{6,15}$/.test(seg)) ytId = seg;
      } else if (path.startsWith("/shorts/")) {
        const seg = path.replace("/shorts/", "").split("/")[0];
        if (seg && /^[A-Za-z0-9_-]{6,15}$/.test(seg)) ytId = seg;
      } else if (path === "/watch") {
        const v = parsed.searchParams.get("v");
        if (v && /^[A-Za-z0-9_-]{6,15}$/.test(v)) ytId = v;
      }

      if (ytId) {
        return {
          platform: "SHORTS",
          videoId: ytId,
          embedUrl: `https://www.youtube.com/embed/${ytId}?rel=0&modestbranding=1&playsinline=1`,
          thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        };
      }
      return { ...defaultMeta, platform: "SHORTS" };
    }

    // 2. TikTok (/video/1234567890)
    if (host.includes("tiktok.com")) {
      const match = path.match(/\/video\/(\d{10,25})/);
      if (match?.[1]) {
        const videoId = match[1];
        return {
          platform: "TIKTOK",
          videoId,
          embedUrl: `https://www.tiktok.com/embed/v2/${videoId}`,
          thumbnailUrl: null,
        };
      }
      return { ...defaultMeta, platform: "TIKTOK" };
    }

    // 3. Instagram Reels (/reel/CODE or /p/CODE)
    if (host.includes("instagram.com")) {
      const match = path.match(/\/(reel|reels|p)\/([A-Za-z0-9_-]+)/);
      if (match?.[2]) {
        const code = match[2];
        return {
          platform: "REELS",
          videoId: code,
          embedUrl: `https://www.instagram.com/reel/${code}/embed`,
          thumbnailUrl: null,
        };
      }
      return { ...defaultMeta, platform: "REELS" };
    }
  } catch {
    // Ignore malformed URLs
  }

  return defaultMeta;
}
