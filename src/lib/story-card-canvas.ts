"use client";

import type { StoryCardPayload } from "@/types/buzz";

export type StoryCardTheme = "paper" | "ink" | "campus";

const WIDTH = 1080;
const HEIGHT = 1920;

const DEFAULT_FONT_STACK =
  '"Plus Jakarta Sans", "Noto Sans Thai", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

interface StoryThemePalette {
  surface: string;
  tonalShape: string;
  tonalShapeAlt: string;
  identityCard: string;
  secondaryContainer: string;
  heroFill: string;
  heroWatermark: string;
  heroInk: string;
  primaryInk: string;
  secondaryInk: string;
  eyebrowBg: string;
  eyebrowInk: string;
  avatarBadge: string;
  avatarFallbackBg: string;
  avatarFallbackInk: string;
  streakBg: string;
  streakInk: string;
  streakFlame: string;
  badgePillBg: string;
  badgePillInk: string;
  badgeDotColors: readonly string[];
  urlPillBg: string;
  urlPillInk: string;
}

const THEME_PALETTES: Record<StoryCardTheme, StoryThemePalette> = {
  paper: {
    surface: "#FAF8F3",
    tonalShape: "#F0EBE0",
    tonalShapeAlt: "#EBE3D2",
    identityCard: "#FFFFFF",
    secondaryContainer: "#F3EFE6",
    heroFill: "#FBBC04",
    heroWatermark: "#EAA900",
    heroInk: "#2B1D00",
    primaryInk: "#1F1B13",
    secondaryInk: "#4D4638",
    eyebrowBg: "#FEF3C7",
    eyebrowInk: "#4A2E00",
    avatarBadge: "#FBBC04",
    avatarFallbackBg: "#F3EFE6",
    avatarFallbackInk: "#2B1D00",
    streakBg: "#1F1B13",
    streakInk: "#FAF8F3",
    streakFlame: "#FBBC04",
    badgePillBg: "#FFFFFF",
    badgePillInk: "#1F1B13",
    badgeDotColors: ["#4285F4", "#34A853", "#FBBC04"],
    urlPillBg: "#1F1B13",
    urlPillInk: "#FAF8F3",
  },
  ink: {
    surface: "#14120C",
    tonalShape: "#1D1911",
    tonalShapeAlt: "#231E14",
    identityCard: "#1F1B13",
    secondaryContainer: "#282317",
    heroFill: "#FBBC04",
    heroWatermark: "#E8A700",
    heroInk: "#2B1D00",
    primaryInk: "#F5F0E5",
    secondaryInk: "#C8C0AE",
    eyebrowBg: "#2E2616",
    eyebrowInk: "#FFE082",
    avatarBadge: "#FBBC04",
    avatarFallbackBg: "#282317",
    avatarFallbackInk: "#FBBC04",
    streakBg: "#FBBC04",
    streakInk: "#2B1D00",
    streakFlame: "#2B1D00",
    badgePillBg: "#1F1B13",
    badgePillInk: "#F5F0E5",
    badgeDotColors: ["#FBBC04", "#4ADE80", "#60A5FA"],
    urlPillBg: "#FBBC04",
    urlPillInk: "#2B1D00",
  },
  campus: {
    surface: "#EEF4FF",
    tonalShape: "#DCE8FF",
    tonalShapeAlt: "#D4EEDF",
    identityCard: "#FFFFFF",
    secondaryContainer: "#DCE8FF",
    heroFill: "#1A73E8",
    heroWatermark: "#1563CA",
    heroInk: "#FFFFFF",
    primaryInk: "#0F172A",
    secondaryInk: "#334155",
    eyebrowBg: "#DCE8FF",
    eyebrowInk: "#0F3D8A",
    avatarBadge: "#1A73E8",
    avatarFallbackBg: "#DCE8FF",
    avatarFallbackInk: "#0F3D8A",
    streakBg: "#0F172A",
    streakInk: "#FFFFFF",
    streakFlame: "#FBBC04",
    badgePillBg: "#FFFFFF",
    badgePillInk: "#0F172A",
    badgeDotColors: ["#1A73E8", "#34A853", "#FBBC04"],
    urlPillBg: "#0F172A",
    urlPillInk: "#FFFFFF",
  },
};

function resolveFontStack(): string {
  if (typeof window !== "undefined" && document.body) {
    const bodyFont = window.getComputedStyle(document.body).fontFamily;
    if (bodyFont) return `${bodyFont}, ${DEFAULT_FONT_STACK}`;
  }
  return DEFAULT_FONT_STACK;
}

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

function loadSameOriginImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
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

/**
 * Smooth M3E scalloped cookie path (e.g., 12-sided-cookie) via high-resolution radial sinusoid.
 */
function drawScallopedCookie(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  lobes = 12,
) {
  const midR = (outerR + innerR) / 2;
  const amp = (outerR - innerR) / 2;
  const steps = lobes * 18;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const theta = (i / steps) * Math.PI * 2;
    const radius = midR + amp * Math.cos(lobes * theta);
    const px = cx + radius * Math.cos(theta);
    const py = cy + radius * Math.sin(theta);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Smooth M3E 4-leaf-clover path with plump rounded diagonal petals.
 */
function drawFourLeafClover(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
) {
  const steps = 144;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const theta = (i / steps) * Math.PI * 2;
    const lobeWave = 0.5 + 0.5 * Math.cos(4 * (theta - Math.PI / 4));
    const radius = r * (0.64 + 0.36 * Math.pow(lobeWave, 0.72));
    const px = cx + radius * Math.cos(theta);
    const py = cy + radius * Math.sin(theta);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Crisp vector flame glyph (replaces raw emoji across headless & platform renderers).
 */
function drawFlameIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 24;
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.bezierCurveTo(2.4, -7.2, 6.2, -5.6, 7.6, -1.6);
  ctx.bezierCurveTo(8.8, 1.8, 8.2, 6.2, 5.4, 8.8);
  ctx.bezierCurveTo(3.6, 10.4, 1.8, 11, 0, 11);
  ctx.bezierCurveTo(-4.6, 11, -8, 7.6, -8, 3);
  ctx.bezierCurveTo(-8, -0.4, -6.2, -3.2, -4.4, -5.2);
  ctx.bezierCurveTo(-3.9, -3.4, -3.1, -2.4, -2.1, -2.1);
  ctx.bezierCurveTo(-2.4, -5.4, -1.4, -8.5, 0, -11);
  ctx.closePath();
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

function fitSingleLineText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  const clean = text.trim();
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let truncated = clean;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated.trimEnd()}…`;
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
      // Fallback font
    }
  }

  const fontStack = resolveFontStack();
  const p = THEME_PALETTES[theme];
  const marginX = 64;
  const cardW = WIDTH - marginX * 2;

  // 1. Solid M3E Canvas Surface + Cropped Oversized Tonal Shape Silhouettes
  ctx.fillStyle = p.surface;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.save();
  drawScallopedCookie(ctx, WIDTH - 54, 150, 290, 252, 12);
  ctx.fillStyle = p.tonalShape;
  ctx.fill();

  drawFourLeafClover(ctx, 88, HEIGHT - 130, 275);
  ctx.fillStyle = p.tonalShapeAlt;
  ctx.fill();
  ctx.restore();

  const logoSrc =
    theme === "ink"
      ? "/brand/gsa-buzz-horizontal-white.png"
      : "/brand/gsa-buzz-lockup.png";
  const [logoImg, avatarImg] = await Promise.all([
    loadSameOriginImage(logoSrc),
    payload.avatarUrl ? loadProxiedImage(payload.avatarUrl) : Promise.resolve(null),
  ]);

  // 2. Top Masthead: Horizontal Brand Lockup + "BATCH 2 · 2026" pill
  const mastheadY = 122;
  if (logoImg && logoImg.width > 0 && logoImg.height > 0) {
    const logoH = 66;
    const logoW = Math.round(logoH * (logoImg.width / logoImg.height));
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(logoImg, marginX, mastheadY - logoH / 2, logoW, logoH);
    ctx.restore();
  } else {
    ctx.fillStyle = p.primaryInk;
    ctx.font = `800 36px ${fontStack}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText("GSA Buzz", marginX, mastheadY);
  }

  const batchLabel = "BATCH 2 · 2026";
  ctx.font = `700 22px ${fontStack}`;
  const batchW = ctx.measureText(batchLabel).width + 44;
  const batchX = WIDTH - marginX - batchW;
  drawRoundedRect(ctx, batchX, mastheadY - 26, batchW, 52, 26);
  ctx.fillStyle = p.secondaryContainer;
  ctx.fill();
  ctx.fillStyle = p.secondaryInk;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(batchLabel, batchX + batchW / 2, mastheadY + 1);

  // 3. Card 1 — Identity Bento Block (rounded-[56px])
  const card1Y = 204;
  const card1H = 620;
  drawRoundedRect(ctx, marginX, card1Y, cardW, card1H, 56);
  ctx.fillStyle = p.identityCard;
  ctx.fill();

  // Eyebrow tonal pill
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const eyebrowText = fitSingleLineText(
    ctx,
    payload.eyebrow.trim().toUpperCase(),
    cardW - 140,
  );
  ctx.font = `800 22px ${fontStack}`;
  const eyebrowW = Math.max(240, ctx.measureText(eyebrowText).width + 64);
  const eyebrowY = card1Y + 46;
  drawRoundedRect(ctx, (WIDTH - eyebrowW) / 2, eyebrowY, eyebrowW, 52, 26);
  ctx.fillStyle = p.eyebrowBg;
  ctx.fill();
  ctx.fillStyle = p.eyebrowInk;
  ctx.fillText(eyebrowText, WIDTH / 2, eyebrowY + 27);

  // Scalloped 12-sided-cookie Avatar
  const avatarCx = WIDTH / 2;
  const avatarCy = card1Y + 252;
  const outerCookieR = 148;
  const innerCookieR = 130;

  drawScallopedCookie(ctx, avatarCx, avatarCy, outerCookieR, innerCookieR, 12);
  ctx.fillStyle = p.avatarBadge;
  ctx.fill();

  ctx.save();
  drawScallopedCookie(ctx, avatarCx, avatarCy, 132, 116, 12);
  ctx.clip();

  if (avatarImg) {
    const scale = Math.max(
      (132 * 2) / avatarImg.width,
      (132 * 2) / avatarImg.height,
    );
    const drawW = avatarImg.width * scale;
    const drawH = avatarImg.height * scale;
    ctx.drawImage(
      avatarImg,
      avatarCx - drawW / 2,
      avatarCy - drawH / 2,
      drawW,
      drawH,
    );
  } else {
    ctx.fillStyle = p.avatarFallbackBg;
    ctx.fillRect(avatarCx - 140, avatarCy - 140, 280, 280);
    ctx.fillStyle = p.avatarFallbackInk;
    ctx.font = `800 82px ${fontStack}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(getInitials(payload.name), avatarCx, avatarCy + 4);
  }
  ctx.restore();

  // Vector Flame Streak Pill overlapping avatar base
  if (payload.streakCount && payload.streakCount > 0) {
    const streakText = `${payload.streakCount} DAY STREAK`;
    ctx.font = `800 22px ${fontStack}`;
    const textW = ctx.measureText(streakText).width;
    const iconGap = 28;
    const pillW = textW + iconGap + 56;
    const pillH = 50;
    const pillX = avatarCx - pillW / 2;
    const pillY = avatarCy + 114;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 25);
    ctx.fillStyle = p.streakBg;
    ctx.fill();

    const contentStartX = pillX + 28;
    drawFlameIcon(ctx, contentStartX + 10, pillY + pillH / 2, 24, p.streakFlame);

    ctx.fillStyle = p.streakInk;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(streakText, contentStartX + iconGap, pillY + pillH / 2 + 1);
  }

  // Ambassador Name (52px responsive, Thai-safe)
  const nameY = card1Y + 462;
  let nameFontSize = 52;
  ctx.font = `800 ${nameFontSize}px ${fontStack}`;
  while (
    nameFontSize > 38 &&
    ctx.measureText(payload.name.trim()).width > cardW - 112
  ) {
    nameFontSize -= 2;
    ctx.font = `800 ${nameFontSize}px ${fontStack}`;
  }
  ctx.fillStyle = p.primaryInk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    fitSingleLineText(ctx, payload.name, cardW - 112),
    WIDTH / 2,
    nameY,
  );

  // University & GSA ID tonal pills
  const metaParts = [payload.university.trim(), payload.gsaId?.trim()].filter(
    Boolean,
  ) as string[];
  const metaY = card1Y + 522;
  if (metaParts.length > 0) {
    ctx.font = `700 24px ${fontStack}`;
    const maxRowW = cardW - 96;
    const gap = 14;
    const measured = metaParts.map((text) => ({
      text,
      width: ctx.measureText(text).width + 48,
    }));
    const totalMetaW =
      measured.reduce((sum, item) => sum + item.width, 0) +
      gap * (measured.length - 1);

    if (totalMetaW <= maxRowW) {
      let curX = (WIDTH - totalMetaW) / 2;
      measured.forEach((item) => {
        drawRoundedRect(ctx, curX, metaY, item.width, 52, 26);
        ctx.fillStyle = p.secondaryContainer;
        ctx.fill();
        ctx.fillStyle = p.secondaryInk;
        ctx.textAlign = "center";
        ctx.fillText(item.text, curX + item.width / 2, metaY + 27);
        curX += item.width + gap;
      });
    } else {
      const combined = fitSingleLineText(
        ctx,
        metaParts.join(" · "),
        maxRowW - 48,
      );
      const pillW = Math.min(maxRowW, ctx.measureText(combined).width + 48);
      drawRoundedRect(ctx, (WIDTH - pillW) / 2, metaY, pillW, 52, 26);
      ctx.fillStyle = p.secondaryContainer;
      ctx.fill();
      ctx.fillStyle = p.secondaryInk;
      ctx.textAlign = "center";
      ctx.fillText(combined, WIDTH / 2, metaY + 27);
    }
  }

  // 4. Card 2 — Color-Blocked Hero Stat Poster (rounded-[56px])
  const statY = card1Y + card1H + 28;
  const statH = 440;
  ctx.save();
  drawRoundedRect(ctx, marginX, statY, cardW, statH, 56);
  ctx.fillStyle = p.heroFill;
  ctx.fill();
  ctx.clip();

  // Cropped tonal corner watermark inside Hero Stat Block
  drawScallopedCookie(
    ctx,
    marginX + cardW - 58,
    statY + statH - 18,
    210,
    182,
    12,
  );
  ctx.fillStyle = p.heroWatermark;
  ctx.fill();
  ctx.restore();

  // Oversized emphasized headline (86px-116px responsive)
  const headlineText = payload.headline.trim();
  let headlineSize =
    headlineText.length <= 8 ? 116 : headlineText.length <= 13 ? 100 : 86;
  ctx.font = `800 ${headlineSize}px ${fontStack}`;
  while (
    headlineSize > 62 &&
    ctx.measureText(headlineText).width > cardW - 104
  ) {
    headlineSize -= 4;
    ctx.font = `800 ${headlineSize}px ${fontStack}`;
  }

  ctx.fillStyle = p.heroInk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fittedHeadline = fitSingleLineText(ctx, headlineText, cardW - 96);
  ctx.fillText(fittedHeadline, WIDTH / 2, statY + 162);

  // Crisp subline (32px, wrapped cleanly up to 2 lines with generous Thai line height)
  ctx.font = `600 32px ${fontStack}`;
  const subLines = wrapTextLines(ctx, payload.subline, cardW - 128, 2);
  const subStartY = subLines.length > 1 ? statY + 292 : statY + 312;
  ctx.fillStyle = p.heroInk;
  subLines.forEach((line, idx) => {
    ctx.fillText(line, WIDTH / 2, subStartY + idx * 48);
  });

  // 5. Card 3 — Badges / Secondary Metric Strip (rounded-[44px])
  const stripY = statY + statH + 28;
  const stripH = 276;
  drawRoundedRect(ctx, marginX, stripY, cardW, stripH, 44);
  ctx.fillStyle = p.secondaryContainer;
  ctx.fill();

  const badges = (payload.badges ?? []).slice(0, 3);
  const pillAreaY = stripY + 54;
  const maxStripRowW = cardW - 72;

  if (badges.length > 0) {
    const gap = 14;
    let badgeFontSize = 24;
    let pillHeight = 60;

    const computeBadgeMetrics = (fontSize: number) => {
      ctx.font = `700 ${fontSize}px ${fontStack}`;
      return badges.map((label) => {
        const clean = label.trim().slice(0, 24);
        const textW = ctx.measureText(clean).width;
        return {
          label: clean,
          width: textW + 64,
        };
      });
    };

    let items = computeBadgeMetrics(badgeFontSize);
    let totalW =
      items.reduce((acc, it) => acc + it.width, 0) + gap * (items.length - 1);

    if (totalW > maxStripRowW) {
      badgeFontSize = 21;
      pillHeight = 56;
      items = computeBadgeMetrics(badgeFontSize);
      totalW =
        items.reduce((acc, it) => acc + it.width, 0) + gap * (items.length - 1);
    }

    if (totalW <= maxStripRowW) {
      let curX = (WIDTH - totalW) / 2;
      items.forEach((item, idx) => {
        drawRoundedRect(ctx, curX, pillAreaY, item.width, pillHeight, pillHeight / 2);
        ctx.fillStyle = p.badgePillBg;
        ctx.fill();

        drawFourLeafClover(
          ctx,
          curX + 24,
          pillAreaY + pillHeight / 2,
          8.5,
        );
        ctx.fillStyle = p.badgeDotColors[idx % p.badgeDotColors.length];
        ctx.fill();

        ctx.fillStyle = p.badgePillInk;
        ctx.font = `700 ${badgeFontSize}px ${fontStack}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(item.label, curX + 42, pillAreaY + pillHeight / 2 + 1);
        curX += item.width + gap;
      });
    } else {
      // Safe 2-row centered wrap if 3 long Thai+EN badges exceed row width
      const row1 = items.slice(0, 2);
      const row2 = items.slice(2);
      const drawBadgeRow = (
        rowItems: typeof items,
        rowY: number,
        offsetIdx: number,
      ) => {
        const rowW =
          rowItems.reduce((acc, it) => acc + Math.min(it.width, maxStripRowW), 0) +
          gap * Math.max(0, rowItems.length - 1);
        let rx = (WIDTH - rowW) / 2;
        rowItems.forEach((item, idx) => {
          const pw = Math.min(item.width, maxStripRowW);
          drawRoundedRect(ctx, rx, rowY, pw, 52, 26);
          ctx.fillStyle = p.badgePillBg;
          ctx.fill();

          drawFourLeafClover(ctx, rx + 22, rowY + 26, 8);
          ctx.fillStyle =
            p.badgeDotColors[(offsetIdx + idx) % p.badgeDotColors.length];
          ctx.fill();

          ctx.fillStyle = p.badgePillInk;
          ctx.font = `700 ${badgeFontSize}px ${fontStack}`;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(
            fitSingleLineText(ctx, item.label, pw - 56),
            rx + 38,
            rowY + 27,
          );
          rx += pw + gap;
        });
      };
      drawBadgeRow(row1, stripY + 34, 0);
      drawBadgeRow(row2, stripY + 98, 2);
    }
  } else if (payload.secondaryMetric) {
    ctx.font = `700 26px ${fontStack}`;
    const metricText = fitSingleLineText(
      ctx,
      payload.secondaryMetric,
      maxStripRowW - 72,
    );
    const mw = ctx.measureText(metricText).width + 72;
    drawRoundedRect(ctx, (WIDTH - mw) / 2, pillAreaY, mw, 62, 31);
    ctx.fillStyle = p.badgePillBg;
    ctx.fill();
    ctx.fillStyle = p.badgePillInk;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(metricText, WIDTH / 2, pillAreaY + 32);
  } else {
    const fallbackBadge = "TEAM GOOGLE THAILAND · CAMPUS BUZZ";
    ctx.font = `700 24px ${fontStack}`;
    const mw = ctx.measureText(fallbackBadge).width + 64;
    drawRoundedRect(ctx, (WIDTH - mw) / 2, pillAreaY, mw, 60, 30);
    ctx.fillStyle = p.badgePillBg;
    ctx.fill();
    ctx.fillStyle = p.badgePillInk;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fallbackBadge, WIDTH / 2, pillAreaY + 31);
  }

  ctx.fillStyle = p.secondaryInk;
  ctx.font = `600 25px ${fontStack}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    "Google Student Ambassador · #TeamGoogle Thailand",
    WIDTH / 2,
    stripY + stripH - 54,
  );

  // 6. Footer: Crisp callout tagline + solid URL pill badge
  const footerTaglineY = 1682;
  ctx.fillStyle = p.primaryInk;
  ctx.font = `700 30px ${fontStack}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    "มาร่วมดันฟีด & รดน้ำ Buzz Tree 10,000 ไปด้วยกัน",
    WIDTH / 2,
    footerTaglineY,
  );

  const shareUrlText = fitSingleLineText(
    ctx,
    payload.shareUrl || "gsa-buzz-thailand.vercel.app",
    cardW - 80,
  );
  ctx.font = `700 26px ${fontStack}`;
  const urlW = ctx.measureText(shareUrlText).width + 76;
  const urlY = footerTaglineY + 52;
  drawRoundedRect(ctx, (WIDTH - urlW) / 2, urlY, urlW, 66, 33);
  ctx.fillStyle = p.urlPillBg;
  ctx.fill();
  ctx.fillStyle = p.urlPillInk;
  ctx.fillText(shareUrlText, WIDTH / 2, urlY + 34);

  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/png");
  });

  return { dataUrl, blob };
}
