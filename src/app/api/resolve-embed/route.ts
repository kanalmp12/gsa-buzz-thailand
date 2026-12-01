import { NextResponse } from "next/server";
import { getVideoEmbedMeta, type VideoEmbedMeta } from "@/lib/video-embed";

const ALLOWED_HOST_SUFFIXES = [
  "tiktok.com",
  "youtube.com",
  "youtu.be",
  "instagram.com",
];

function isAllowedMediaHost(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`),
    );
  } catch {
    return false;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 4500,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = (searchParams.get("url") ?? "").trim();

  if (!rawUrl || !isAllowedMediaHost(rawUrl)) {
    return NextResponse.json({
      ok: false,
      embed: getVideoEmbedMeta(rawUrl),
    });
  }

  // Fast path: already extractable directly (e.g. full TikTok /video/ID, YouTube Shorts, IG Reels)
  const direct = getVideoEmbedMeta(rawUrl);
  if (direct.embedUrl) {
    return NextResponse.json(
      { ok: true, embed: direct, resolvedUrl: rawUrl },
      {
        headers: {
          "Cache-Control": "public, max-age=3600, s-maxage=3600",
        },
      },
    );
  }

  // Resolve shortened TikTok links (vt.tiktok.com, vm.tiktok.com, tiktok.com/t/...)
  let resolvedUrl = rawUrl;
  let embed: VideoEmbedMeta = direct;

  try {
    // Step 1: Try TikTok public oEmbed API directly first (fast & returns thumbnail + embed_product_id)
    if (rawUrl.toLowerCase().includes("tiktok.com")) {
      try {
        const oembedRes = await fetchWithTimeout(
          `https://www.tiktok.com/oembed?url=${encodeURIComponent(rawUrl)}`,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
              "User-Agent": "Mozilla/5.0 (compatible; GSABuzz/1.0)",
            },
          },
          4000,
        );
        if (oembedRes.ok) {
          const data = (await oembedRes.json()) as {
            embed_product_id?: string;
            thumbnail_url?: string;
            html?: string;
          };
          const htmlMatch = data.html?.match(/data-video-id="(\d{10,25})"/);
          const videoId = data.embed_product_id || htmlMatch?.[1] || null;
          if (videoId) {
            embed = {
              platform: "TIKTOK",
              videoId,
              embedUrl: `https://www.tiktok.com/player/v1/${videoId}?autoplay=1&muted=1&rel=0&loop=1`,
              thumbnailUrl:
                typeof data.thumbnail_url === "string"
                  ? data.thumbnail_url
                  : null,
            };
            return NextResponse.json(
              { ok: true, embed, resolvedUrl },
              {
                headers: {
                  "Cache-Control": "public, max-age=3600, s-maxage=3600",
                },
              },
            );
          }
        }
      } catch {
        // Proceed to redirect follow fallback
      }
    }

    // Step 2: Follow HTTP redirects to reveal the canonical URL (/video/ID or /reel/CODE)
    const redirectRes = await fetchWithTimeout(
      rawUrl,
      {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        },
      },
      4500,
    );

    if (redirectRes.url && isAllowedMediaHost(redirectRes.url)) {
      resolvedUrl = redirectRes.url;
      embed = getVideoEmbedMeta(resolvedUrl, direct.platform);

      // Step 3: If we resolved the canonical TikTok URL, also fetch oEmbed thumbnail
      if (embed.videoId && embed.platform === "TIKTOK" && !embed.thumbnailUrl) {
        try {
          const oembedRes = await fetchWithTimeout(
            `https://www.tiktok.com/oembed?url=${encodeURIComponent(resolvedUrl)}`,
            { method: "GET" },
            3000,
          );
          if (oembedRes.ok) {
            const oembedJson = (await oembedRes.json()) as {
              thumbnail_url?: string;
            };
            if (typeof oembedJson.thumbnail_url === "string") {
              embed = { ...embed, thumbnailUrl: oembedJson.thumbnail_url };
            }
          }
        } catch {
          // Thumbnail is optional
        }
      }
    }
  } catch {
    // Graceful fallback — never throw 500
  }

  return NextResponse.json(
    { ok: Boolean(embed.embedUrl), embed, resolvedUrl },
    {
      headers: {
        "Cache-Control": "public, max-age=1800, s-maxage=1800",
      },
    },
  );
}
