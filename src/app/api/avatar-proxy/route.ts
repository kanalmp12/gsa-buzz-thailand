import { NextResponse } from "next/server";

const ALLOWED_HOST_SUFFIXES = [
  "googleusercontent.com",
  "ggpht.com",
];

function isAllowedAvatarUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    const allowed = ALLOWED_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`),
    );
    if (!allowed) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawUrl = searchParams.get("url")?.trim() ?? "";
    const parsed = isAllowedAvatarUrl(rawUrl);

    if (!parsed) {
      return NextResponse.json(
        { error: "Invalid avatar URL" },
        { status: 400 },
      );
    }

    const upstream = await fetch(parsed.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GSABuzz/1.0)",
        Accept: "image/avif,image/webp,image/png,image/jpeg,*/*",
      },
      next: { revalidate: 86400 },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Avatar fetch failed" },
        { status: 404 },
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return NextResponse.json(
        { error: "Unsupported media type" },
        { status: 415 },
      );
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch {
    return NextResponse.json({ error: "Avatar unavailable" }, { status: 404 });
  }
}
