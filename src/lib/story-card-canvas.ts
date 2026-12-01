"use client";

import type { StoryCardPayload } from "@/types/buzz";

export type StoryCardTheme = "paper" | "ink";

const WIDTH = 1080;
const HEIGHT = 1920;

const FONT_STACK =
  '"Plus Jakarta Sans", "Noto Sans Thai", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

function loadProxiedImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!url || !url.startsWith("http")) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = `/api/avatar-proxy?url=${encodeURIComponent(url)}`;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawSubtleGrain(
  ctx: CanvasRenderingContext2D,
  isDark: boolean,
) {
  const grainCanvas = document.createElement("canvas");
  grainCanvas.width = 128;
  grainCanvas.height = 128;
  const gCtx = grainCanvas.getContext("2d");
  if (!gCtx) return;

  const imgData = gCtx.createImageData(128, 128);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.floor(Math.random() * 255);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = isDark ? 9 : 7;
  }
  gCtx.putImageData(imgData, 0, 0);

  const pattern = ctx.createPattern(grainCanvas, "repeat");
  if (pattern) {
    ctx.save();
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }
}

/**
 * Draws a crisp minimal geometric flat-vector Bee emblem.
 */
function drawEditorialBeeMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  inkColor: string,
  accentColor: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Subtle wings
  ctx.fillStyle = inkColor;
  ctx.globalAlpha = 0.14;
  ctx.beginPath();
  ctx.ellipse(-12, -14, 14, 9, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(12, -14, 14, 9, 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Body capsule
  ctx.globalAlpha = 1;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.ellipse(0, 4, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Two crisp editorial stripes
  ctx.fillStyle = inkColor;
  drawRoundedRect(ctx, -9, -11, 6, 30, 3);
  ctx.fill();
  drawRoundedRect(ctx, 3, -11, 6, 30, 3);
  ctx.fill();

  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        // Long Thai string without spaces — split by character
        let chunk = "";
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            lines.push(chunk);
            chunk = ch;
            if (lines.length >= maxLines) break;
          }
        }
        current = chunk;
      }
      if (lines.length >= maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "GS";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export async function renderEditorialStoryCard(
  payload: StoryCardPayload,
  theme: StoryCardTheme,
): Promise<{ dataUrl: string; blob: Blob | null }> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return { dataUrl: "", blob: null };
  }

  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback font
    }
  }

  const isDark = theme === "ink";
  const bg = isDark ? "#111315" : "#FAF9F6";
  const surface = isDark ? "#1A1D21" : "#FFFFFF";
  const ink = isDark ? "#FAF9F6" : "#111315";
  const muted = isDark ? "#9CA3AF" : "#5B6472";
  const hairline = isDark ? "rgba(255,255,255,0.10)" : "rgba(17,19,21,0.08)";
  const accent = isDark ? "#F59E0B" : "#D97706";
  const accentSoftBg = isDark
    ? "rgba(245, 158, 11, 0.14)"
    : "rgba(217, 119, 6, 0.09)";

  // 1. Editorial Base Canvas + Subtle Paper Grain
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawSubtleGrain(ctx, isDark);

  // Subtle architectural corner framing lines (quiet, ultra-refined)
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 52, 52, WIDTH - 104, HEIGHT - 104, 44);
  ctx.stroke();

  // 2. Top Editorial Masthead
  drawEditorialBeeMark(ctx, 130, 148, 0.92, ink, accent);

  ctx.fillStyle = ink;
  ctx.font = `700 28px ${FONT_STACK}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("GSA BUZZ THAILAND", 178, 148);

  ctx.fillStyle = muted;
  ctx.font = `500 24px ${FONT_STACK}`;
  ctx.textAlign = "right";
  ctx.fillText("SEASON 2026", WIDTH - 104, 148);

  // Thin horizontal divider
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(104, 212);
  ctx.lineTo(WIDTH - 104, 212);
  ctx.stroke();

  // 3. Eyebrow Category Pill (centered)
  ctx.textAlign = "center";
  const eyebrowText = payload.eyebrow.toUpperCase();
  ctx.font = `700 24px ${FONT_STACK}`;
  const eyebrowWidth = Math.max(240, ctx.measureText(eyebrowText).width + 68);
  drawRoundedRect(
    ctx,
    (WIDTH - eyebrowWidth) / 2,
    290,
    eyebrowWidth,
    60,
    30,
  );
  ctx.fillStyle = accentSoftBg;
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillText(eyebrowText, WIDTH / 2, 321);

  // 4. Circular Google Avatar (or crisp editorial monogram)
  const avatarSize = 236;
  const avatarX = WIDTH / 2;
  const avatarY = 516;
  const avatarRadius = avatarSize / 2;

  const avatarImg = payload.avatarUrl
    ? await loadProxiedImage(payload.avatarUrl)
    : null;

  // Soft outer ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarX, avatarY, avatarRadius + 10, 0, Math.PI * 2);
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  if (avatarImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, avatarRadius, 0, Math.PI * 2);
    ctx.clip();
    const minSide = Math.min(avatarImg.width, avatarImg.height);
    const sx = (avatarImg.width - minSide) / 2;
    const sy = (avatarImg.height - minSide) / 2;
    ctx.drawImage(
      avatarImg,
      sx,
      sy,
      minSide,
      minSide,
      avatarX - avatarRadius,
      avatarY - avatarRadius,
      avatarSize,
      avatarSize,
    );
    ctx.restore();
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, avatarRadius, 0, Math.PI * 2);
    ctx.fillStyle = surface;
    ctx.fill();
    ctx.strokeStyle = hairline;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = `700 76px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(getInitials(payload.name), avatarX, avatarY + 4);
    ctx.restore();
  }

  // 5. Ambassador Identity Block (Name + University)
  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.font = `700 44px ${FONT_STACK}`;
  const nameLine = payload.name.slice(0, 28);
  ctx.fillText(nameLine, WIDTH / 2, 706);

  ctx.fillStyle = muted;
  ctx.font = `500 28px ${FONT_STACK}`;
  const uniMeta = [payload.university, payload.gsaId]
    .filter(Boolean)
    .join("  ·  ");
  ctx.fillText(uniMeta.slice(0, 48), WIDTH / 2, 764);

  // 6. Central Editorial Hero Stat Card (High-contrast typography, generous breathing room)
  const cardX = 96;
  const cardY = 854;
  const cardW = WIDTH - 192;
  const cardH = 510;

  ctx.save();
  ctx.shadowColor = isDark
    ? "rgba(0,0,0,0.45)"
    : "rgba(17,19,21,0.06)";
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Headline (auto-fitted bold editorial display stat)
  const headlineText = payload.headline.trim();
  let headlineFontSize = headlineText.length > 16 ? 78 : headlineText.length > 10 ? 96 : 114;
  ctx.font = `800 ${headlineFontSize}px ${FONT_STACK}`;
  let headlineLines = wrapTextLines(ctx, headlineText, cardW - 96, 2);
  if (headlineLines.length > 1 && headlineFontSize > 82) {
    headlineFontSize = 76;
    ctx.font = `800 ${headlineFontSize}px ${FONT_STACK}`;
    headlineLines = wrapTextLines(ctx, headlineText, cardW - 96, 2);
  }

  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lineGap = headlineFontSize * 1.16;
  const blockStartY =
    headlineLines.length === 1
      ? cardY + 205
      : cardY + 178;

  headlineLines.forEach((line, idx) => {
    ctx.fillText(line, WIDTH / 2, blockStartY + idx * lineGap);
  });

  // Subline directly below hero stat
  ctx.fillStyle = muted;
  ctx.font = `500 32px ${FONT_STACK}`;
  const sublineY =
    headlineLines.length === 1 ? cardY + 324 : cardY + 362;
  const subLines = wrapTextLines(ctx, payload.subline, cardW - 110, 2);
  subLines.forEach((line, idx) => {
    ctx.fillText(line, WIDTH / 2, sublineY + idx * 44);
  });

  // Optional secondary metric pill inside card footer
  if (payload.secondaryMetric) {
    ctx.font = `600 24px ${FONT_STACK}`;
    const mW = Math.min(cardW - 80, ctx.measureText(payload.secondaryMetric).width + 64);
    drawRoundedRect(ctx, (WIDTH - mW) / 2, cardY + cardH - 92, mW, 52, 26);
    ctx.fillStyle = isDark ? "rgba(255,255,255,0.06)" : "#F4F3EE";
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.fillText(payload.secondaryMetric, WIDTH / 2, cardY + cardH - 65);
  }

  // 7. Pinned Achievements / Streak Pills (max 3 clean editorial tags)
  const pills: string[] = [];
  if (payload.streakCount && payload.streakCount > 0) {
    pills.push(`${payload.streakCount}-DAY STREAK`);
  }
  for (const b of payload.badges ?? []) {
    if (pills.length < 3 && b.trim()) {
      pills.push(b.trim());
    }
  }

  if (pills.length > 0) {
    ctx.font = `600 24px ${FONT_STACK}`;
    const pillPadX = 34;
    const pillH = 58;
    const gap = 16;
    const widths = pills.map((p) => Math.min(280, ctx.measureText(p).width + pillPadX * 2));
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (pills.length - 1);
    let cursorX = (WIDTH - totalW) / 2;
    const pillY = 1446;

    pills.forEach((label, i) => {
      const w = widths[i];
      drawRoundedRect(ctx, cursorX, pillY, w, pillH, 29);
      ctx.fillStyle = surface;
      ctx.fill();
      ctx.strokeStyle = hairline;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label.slice(0, 22), cursorX + w / 2, pillY + pillH / 2 + 1);
      cursorX += w + gap;
    });
  }

  // 8. Bottom Minimal Editorial Watermark Pill
  const footerText =
    payload.shareUrl?.replace(/^https?:\/\//, "") ||
    "gsa-buzz-thailand.vercel.app";
  ctx.font = `600 26px ${FONT_STACK}`;
  const footerW = Math.max(460, ctx.measureText(footerText).width + 92);
  const footerY = HEIGHT - 208;

  drawRoundedRect(ctx, (WIDTH - footerW) / 2, footerY, footerW, 74, 37);
  ctx.fillStyle = isDark ? "#FAF9F6" : "#111315";
  ctx.fill();

  ctx.fillStyle = isDark ? "#111315" : "#FAF9F6";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(footerText, WIDTH / 2, footerY + 38);

  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png", 1),
  );

  return { dataUrl, blob };
}
