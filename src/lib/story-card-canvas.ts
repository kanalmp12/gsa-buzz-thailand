"use client";

import type { StoryCardPayload } from "@/types/buzz";

export type StoryCardTheme = "paper" | "ink" | "campus";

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

function drawHexagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + r * Math.cos(angle);
    const py = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawSubtleGrain(ctx: CanvasRenderingContext2D, isDark: boolean) {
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
    data[i + 3] = isDark ? 8 : 6;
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

  ctx.fillStyle = inkColor;
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.ellipse(-12, -14, 14, 9, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(12, -14, 14, 9, 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.ellipse(0, 4, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();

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
      // Fallback font
    }
  }

  const isDark = theme === "ink";
  const isCampus = theme === "campus";

  // Palette per theme
  const bgTop = isDark ? "#0A0F1E" : isCampus ? "#F4F8FF" : "#FBF8F1";
  const bgBottom = isDark ? "#111827" : isCampus ? "#FFFFFF" : "#F5EFE2";
  const cardBg = isDark
    ? "rgba(255, 255, 255, 0.05)"
    : isCampus
      ? "#FFFFFF"
      : "#FFFFFF";
  const cardBorder = isDark
    ? "rgba(251, 188, 4, 0.25)"
    : isCampus
      ? "rgba(26, 115, 232, 0.14)"
      : "rgba(180, 83, 9, 0.14)";
  const ink = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#475569";
  const accent = isDark ? "#FBBC04" : isCampus ? "#1A73E8" : "#B45309";
  const accentPillBg = isDark
    ? "rgba(251, 188, 4, 0.16)"
    : isCampus
      ? "rgba(26, 115, 232, 0.10)"
      : "rgba(251, 188, 4, 0.18)";
  const hairline = isDark
    ? "rgba(255,255,255,0.12)"
    : isCampus
      ? "rgba(15,23,42,0.08)"
      : "rgba(120,53,15,0.12)";

  // 1. Rich Editorial Gradient Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  bgGrad.addColorStop(0, bgTop);
  bgGrad.addColorStop(1, bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Soft Ambient Radial Light Blooms (refined, non-slop)
  const topAura = ctx.createRadialGradient(WIDTH * 0.5, 420, 40, WIDTH * 0.5, 420, 620);
  if (isDark) {
    topAura.addColorStop(0, "rgba(251, 188, 4, 0.18)");
    topAura.addColorStop(0.55, "rgba(26, 115, 232, 0.10)");
    topAura.addColorStop(1, "rgba(0,0,0,0)");
  } else if (isCampus) {
    topAura.addColorStop(0, "rgba(26, 115, 232, 0.12)");
    topAura.addColorStop(0.6, "rgba(52, 168, 83, 0.06)");
    topAura.addColorStop(1, "rgba(255,255,255,0)");
  } else {
    topAura.addColorStop(0, "rgba(251, 188, 4, 0.22)");
    topAura.addColorStop(0.6, "rgba(245, 158, 11, 0.06)");
    topAura.addColorStop(1, "rgba(251,248,241,0)");
  }
  ctx.fillStyle = topAura;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle Geometric Honeycomb Watermark (top-right & bottom-left)
  ctx.save();
  ctx.strokeStyle = isDark ? "rgba(251,188,4,0.07)" : "rgba(180,83,9,0.07)";
  ctx.lineWidth = 2;
  const hexPositions = [
    [890, 290, 64],
    [975, 340, 64],
    [890, 390, 64],
    [130, 1510, 68],
    [215, 1560, 68],
  ];
  for (const [hx, hy, hr] of hexPositions) {
    drawHexagon(ctx, hx, hy, hr);
    ctx.stroke();
  }
  ctx.restore();

  drawSubtleGrain(ctx, isDark);

  // Signature Google 4-Color Editorial Accent Bar at Very Top (for Campus & Midnight)
  const barColors = ["#4285F4", "#EA4335", "#FBBC04", "#34A853"];
  const segW = WIDTH / 4;
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = barColors[i];
    ctx.fillRect(i * segW, 0, segW, isCampus ? 14 : 10);
  }

  // Outer Editorial Frame Line
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 56, 56, WIDTH - 112, HEIGHT - 112, 48);
  ctx.stroke();

  // 2. Top Magazine Masthead
  drawEditorialBeeMark(ctx, 134, 148, 0.96, ink, "#FBBC04");

  ctx.fillStyle = ink;
  ctx.font = `800 30px ${FONT_STACK}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("GSA BUZZ THAILAND", 184, 148);

  ctx.fillStyle = muted;
  ctx.font = `600 22px ${FONT_STACK}`;
  ctx.textAlign = "right";
  ctx.fillText("BATCH 2 · 2026", WIDTH - 108, 148);

  ctx.strokeStyle = hairline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(108, 210);
  ctx.lineTo(WIDTH - 108, 210);
  ctx.stroke();

  // =========================================================================
  // VIRAL TOP 10 LEADERBOARD + TOP 3 PODIUM POSTER MODE
  // =========================================================================
  if (payload.leaderboardRows && payload.leaderboardRows.length >= 2) {
    const rows = payload.leaderboardRows.slice(0, 10);
    const top3 = rows.slice(0, 3);
    const restRows = rows.slice(3, 10);

    const top3Images = await Promise.all(
      top3.map((r) =>
        r.avatarUrl ? loadProxiedImage(r.avatarUrl) : Promise.resolve(null),
      ),
    );

    const eyText = payload.eyebrow.toUpperCase();
    ctx.font = `700 22px ${FONT_STACK}`;
    const eyW = Math.min(WIDTH - 220, ctx.measureText(eyText).width + 52);
    ctx.fillStyle = accentPillBg;
    drawRoundedRect(ctx, (WIDTH - eyW) / 2, 232, eyW, 46, 23);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(eyText, WIDTH / 2, 256);

    ctx.fillStyle = ink;
    ctx.font = `800 42px ${FONT_STACK}`;
    const titleLines = wrapTextLines(ctx, payload.headline, WIDTH - 180, 2);
    titleLines.forEach((line, i) => {
      ctx.fillText(line, WIDTH / 2, 322 + i * 50);
    });

    ctx.fillStyle = muted;
    ctx.font = `500 24px ${FONT_STACK}`;
    ctx.fillText(
      payload.subline.slice(0, 62),
      WIDTH / 2,
      titleLines.length > 1 ? 416 : 372,
    );

    // 3-Step Podium | #2 | #1 | #3 |
    const podiumBaseY = 796;
    const slots = [
      {
        idx: 1,
        x: 112,
        w: 266,
        h: 196,
        medalBg: isDark ? "#334155" : "#E2E8F0",
        medalInk: isDark ? "#F8FAFC" : "#0F172A",
        pedBg: isDark ? "rgba(255,255,255,0.06)" : "#F8FAFC",
        pedBorder: isDark ? "rgba(148,163,184,0.3)" : "#CBD5E1",
      },
      {
        idx: 0,
        x: 398,
        w: 284,
        h: 254,
        medalBg: "#FBBC04",
        medalInk: "#451A03",
        pedBg: isDark ? "rgba(251,188,4,0.16)" : "#FFFDF2",
        pedBorder: "#F59E0B",
      },
      {
        idx: 2,
        x: 702,
        w: 266,
        h: 162,
        medalBg: isDark ? "#9A3412" : "#FED7AA",
        medalInk: isDark ? "#FFEDD5" : "#7C2D12",
        pedBg: isDark ? "rgba(217,119,6,0.10)" : "#FFF7ED",
        pedBorder: isDark ? "rgba(217,119,6,0.4)" : "#FDBA74",
      },
    ];

    for (const s of slots) {
      const entry = top3[s.idx];
      if (!entry) continue;
      const cx = s.x + s.w / 2;
      const topY = podiumBaseY - s.h;

      ctx.fillStyle = s.pedBg;
      drawRoundedRect(ctx, s.x, topY, s.w, s.h, 28);
      ctx.fill();
      ctx.strokeStyle = entry.isHighlight ? "#1A73E8" : s.pedBorder;
      ctx.lineWidth = entry.isHighlight ? 4 : s.idx === 0 ? 3 : 2;
      ctx.stroke();

      const avR = s.idx === 0 ? 52 : 42;
      const avY = topY - avR - 14;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, avY, avR + 5, 0, Math.PI * 2);
      ctx.fillStyle = s.idx === 0 ? "#FBBC04" : s.pedBorder;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, avY, avR, 0, Math.PI * 2);
      ctx.clip();
      const img = top3Images[s.idx];
      if (img) {
        const aspect = img.width / Math.max(1, img.height);
        const dw = aspect > 1 ? avR * 2 * aspect : avR * 2;
        const dh = aspect > 1 ? avR * 2 : (avR * 2) / Math.max(0.1, aspect);
        ctx.drawImage(img, cx - dw / 2, avY - dh / 2, dw, dh);
      } else {
        ctx.fillStyle = s.medalBg;
        ctx.fillRect(cx - avR, avY - avR, avR * 2, avR * 2);
        ctx.fillStyle = s.medalInk;
        ctx.font = `800 ${s.idx === 0 ? 30 : 24}px ${FONT_STACK}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(getInitials(entry.name), cx, avY + 2);
      }
      ctx.restore();

      ctx.fillStyle = s.medalBg;
      drawRoundedRect(ctx, cx - 34, topY + 18, 68, 34, 17);
      ctx.fill();
      ctx.fillStyle = s.medalInk;
      ctx.font = `800 20px ${FONT_STACK}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`#${entry.rank}`, cx, topY + 36);

      ctx.fillStyle = ink;
      ctx.font = `700 ${s.idx === 0 ? 24 : 21}px ${FONT_STACK}`;
      const nameText =
        entry.name.length > 15 ? `${entry.name.slice(0, 14)}…` : entry.name;
      ctx.fillText(nameText, cx, topY + 86);

      if (entry.subtitle) {
        ctx.fillStyle = muted;
        ctx.font = `500 17px ${FONT_STACK}`;
        const subText =
          entry.subtitle.length > 18
            ? `${entry.subtitle.slice(0, 17)}…`
            : entry.subtitle;
        ctx.fillText(subText, cx, topY + 116);
      }

      ctx.fillStyle = s.idx === 0 ? accent : ink;
      ctx.font = `800 ${s.idx === 0 ? 32 : 26}px ${FONT_STACK}`;
      ctx.fillText(
        `${entry.score.toLocaleString()} PTS`,
        cx,
        podiumBaseY - 26,
      );
    }

    const listTopY = 828;
    const rowH = 98;
    const listX = 108;
    const listW = WIDTH - 216;

    restRows.forEach((entry, idx) => {
      const y = listTopY + idx * (rowH + 10);
      const isMe = Boolean(entry.isHighlight);

      ctx.fillStyle = isMe
        ? isDark
          ? "rgba(26, 115, 232, 0.25)"
          : "#EFF6FF"
        : cardBg;
      drawRoundedRect(ctx, listX, y, listW, rowH, 24);
      ctx.fill();
      ctx.strokeStyle = isMe ? "#1A73E8" : cardBorder;
      ctx.lineWidth = isMe ? 3 : 2;
      ctx.stroke();

      ctx.fillStyle = isMe ? "#1A73E8" : muted;
      ctx.font = `800 28px ${FONT_STACK}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`#${entry.rank}`, listX + 28, y + rowH / 2);

      ctx.fillStyle = ink;
      ctx.font = `700 26px ${FONT_STACK}`;
      const cleanName =
        entry.name.length > 24 ? `${entry.name.slice(0, 23)}…` : entry.name;
      ctx.fillText(
        cleanName,
        listX + 108,
        entry.subtitle ? y + 36 : y + rowH / 2,
      );

      if (entry.subtitle) {
        ctx.fillStyle = muted;
        ctx.font = `500 19px ${FONT_STACK}`;
        const cleanSub =
          entry.subtitle.length > 30
            ? `${entry.subtitle.slice(0, 29)}…`
            : entry.subtitle;
        ctx.fillText(cleanSub, listX + 108, y + 68);
      }

      if (isMe) {
        ctx.fillStyle = "#1A73E8";
        drawRoundedRect(ctx, listX + listW - 268, y + 31, 84, 36, 18);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `800 17px ${FONT_STACK}`;
        ctx.textAlign = "center";
        ctx.fillText("YOU", listX + listW - 226, y + 50);
      }

      ctx.fillStyle = isMe ? "#1A73E8" : ink;
      ctx.font = `800 28px ${FONT_STACK}`;
      ctx.textAlign = "right";
      ctx.fillText(
        `${entry.score.toLocaleString()}`,
        listX + listW - 28,
        y + rowH / 2,
      );
    });

    const footerY = 1660;
    ctx.fillStyle = accentPillBg;
    drawRoundedRect(ctx, 108, footerY, WIDTH - 216, 114, 30);
    ctx.fill();

    const members = payload.communityMembersCount ?? rows.length;
    const campuses = payload.communityCampusesCount ?? 0;
    const socialProofLine =
      campuses > 0
        ? `GSA THAILAND LIVE · เล่นอยู่จริง ${members} คน จาก ${campuses} สถาบัน`
        : `GSA THAILAND LIVE · มีเพื่อนร่วมแข่งขัน ${members} คน`;

    ctx.fillStyle = ink;
    ctx.font = `800 24px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(socialProofLine, WIDTH / 2, footerY + 40);

    ctx.fillStyle = accent;
    ctx.font = `700 22px ${FONT_STACK}`;
    ctx.fillText(
      payload.shareUrl || "gsa-buzz-thailand.vercel.app",
      WIDTH / 2,
      footerY + 80,
    );

    const dataUrl = canvas.toDataURL("image/png");
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png"),
    );
    return { dataUrl, blob };
  }

  // 3. Eyebrow Category Pill
  ctx.textAlign = "center";
  const eyebrowText = payload.eyebrow.toUpperCase();
  ctx.font = `700 24px ${FONT_STACK}`;
  const eyebrowWidth = Math.max(280, ctx.measureText(eyebrowText).width + 76);
  drawRoundedRect(ctx, (WIDTH - eyebrowWidth) / 2, 268, eyebrowWidth, 62, 31);
  ctx.fillStyle = accentPillBg;
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillText(eyebrowText, WIDTH / 2, 300);

  // 4. Elevated Central Hero Poster Card
  const cardX = 96;
  const cardY = 382;
  const cardW = WIDTH - 192;
  const cardH = 1090;

  ctx.save();
  if (!isDark) {
    ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
    ctx.shadowBlur = 48;
    ctx.shadowOffsetY = 20;
  }
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 5. Glowing Circular Google Avatar with Metallic Double Halo Ring
  const avatarCx = WIDTH / 2;
  const avatarCy = cardY + 215;
  const avatarR = 122;

  // Outer golden/blue halo ring
  const ringGrad = ctx.createLinearGradient(
    avatarCx - avatarR,
    avatarCy - avatarR,
    avatarCx + avatarR,
    avatarCy + avatarR,
  );
  if (isCampus) {
    ringGrad.addColorStop(0, "#1A73E8");
    ringGrad.addColorStop(0.5, "#FBBC04");
    ringGrad.addColorStop(1, "#34A853");
  } else {
    ringGrad.addColorStop(0, "#FBBC04");
    ringGrad.addColorStop(0.5, "#F97316");
    ringGrad.addColorStop(1, "#FDE68A");
  }
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 14, 0, Math.PI * 2);
  ctx.stroke();

  const avatarImg = payload.avatarUrl
    ? await loadProxiedImage(payload.avatarUrl)
    : null;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (avatarImg) {
    const scale = Math.max(
      (avatarR * 2) / avatarImg.width,
      (avatarR * 2) / avatarImg.height,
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
    ctx.fillStyle = isDark ? "#1E293B" : "#E8F0FE";
    ctx.fillRect(avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
    ctx.fillStyle = isDark ? "#FBBC04" : "#174EA6";
    ctx.font = `800 76px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(getInitials(payload.name), avatarCx, avatarCy + 4);
  }
  ctx.restore();

  // Streak / Crown Mini Pill overlapping bottom of avatar
  if (payload.streakCount && payload.streakCount > 0) {
    const streakLabel = `🔥 ${payload.streakCount} DAY STREAK`;
    ctx.font = `700 22px ${FONT_STACK}`;
    const sw = ctx.measureText(streakLabel).width + 44;
    drawRoundedRect(ctx, avatarCx - sw / 2, avatarCy + avatarR - 14, sw, 46, 23);
    ctx.fillStyle = "#0F172A";
    ctx.fill();
    ctx.strokeStyle = "#FBBC04";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#FBBC04";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(streakLabel, avatarCx, avatarCy + avatarR + 10);
  }

  // 6. Ambassador Name & Campus Line
  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.font = `800 46px ${FONT_STACK}`;
  ctx.fillText(payload.name.slice(0, 26), WIDTH / 2, cardY + 418);

  const uniLine = [payload.university, payload.gsaId]
    .filter(Boolean)
    .join(" · ");
  ctx.fillStyle = muted;
  ctx.font = `500 28px ${FONT_STACK}`;
  const uniLines = wrapTextLines(ctx, uniLine, cardW - 120, 2);
  uniLines.forEach((line, idx) => {
    ctx.fillText(line, WIDTH / 2, cardY + 474 + idx * 38);
  });

  // 7. Highlighted Hero Stat Banner inside Card
  const statBoxY = cardY + 572;
  const statBoxH = 264;
  drawRoundedRect(ctx, cardX + 56, statBoxY, cardW - 112, statBoxH, 36);
  if (isCampus) {
    const campGrad = ctx.createLinearGradient(cardX + 56, statBoxY, cardX + cardW - 56, statBoxY + statBoxH);
    campGrad.addColorStop(0, "#1A73E8");
    campGrad.addColorStop(1, "#174EA6");
    ctx.fillStyle = campGrad;
  } else if (isDark) {
    const darkGrad = ctx.createLinearGradient(cardX + 56, statBoxY, cardX + cardW - 56, statBoxY + statBoxH);
    darkGrad.addColorStop(0, "rgba(251, 188, 4, 0.16)");
    darkGrad.addColorStop(1, "rgba(245, 158, 11, 0.06)");
    ctx.fillStyle = darkGrad;
  } else {
    const warmGrad = ctx.createLinearGradient(cardX + 56, statBoxY, cardX + cardW - 56, statBoxY + statBoxH);
    warmGrad.addColorStop(0, "#FFFBEB");
    warmGrad.addColorStop(1, "#FEF3C7");
    ctx.fillStyle = warmGrad;
  }
  ctx.fill();

  const headlineText = payload.headline.trim();
  const headlineSize =
    headlineText.length > 18 ? 58 : headlineText.length > 12 ? 74 : 92;
  ctx.fillStyle = isCampus ? "#FFFFFF" : isDark ? "#FBBC04" : "#0F172A";
  ctx.font = `800 ${headlineSize}px ${FONT_STACK}`;
  ctx.fillText(headlineText, WIDTH / 2, statBoxY + 114);

  const subLines = wrapTextLines(ctx, payload.subline, cardW - 180, 2);
  ctx.fillStyle = isCampus ? "rgba(255,255,255,0.9)" : muted;
  ctx.font = `600 28px ${FONT_STACK}`;
  subLines.forEach((line, idx) => {
    ctx.fillText(line, WIDTH / 2, statBoxY + 190 + idx * 38);
  });

  // 8. Secondary Metric or Badges Row
  const badges = (payload.badges ?? []).slice(0, 3);
  if (badges.length > 0) {
    ctx.font = `600 22px ${FONT_STACK}`;
    const pillWidths = badges.map((b) => Math.min(260, ctx.measureText(b).width + 44));
    const totalRowW = pillWidths.reduce((a, b) => a + b, 0) + (badges.length - 1) * 16;
    let curX = (WIDTH - totalRowW) / 2;
    const pillY = statBoxY + statBoxH + 56;
    badges.forEach((b, i) => {
      const pw = pillWidths[i];
      drawRoundedRect(ctx, curX, pillY, pw, 52, 26);
      ctx.fillStyle = accentPillBg;
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillText(b.slice(0, 22), curX + pw / 2, pillY + 27);
      curX += pw + 16;
    });
  } else if (payload.secondaryMetric) {
    ctx.font = `700 26px ${FONT_STACK}`;
    const mw = ctx.measureText(payload.secondaryMetric).width + 64;
    const pillY = statBoxY + statBoxH + 56;
    drawRoundedRect(ctx, (WIDTH - mw) / 2, pillY, mw, 56, 28);
    ctx.fillStyle = accentPillBg;
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillText(payload.secondaryMetric, WIDTH / 2, pillY + 29);
  }

  // Subtle Inspirational Tagline Inside Card Bottom
  ctx.fillStyle = muted;
  ctx.font = `500 24px ${FONT_STACK}`;
  ctx.fillText(
    "Google Student Ambassador · #TeamGoogle Thailand",
    WIDTH / 2,
    cardY + cardH - 54,
  );

  // 9. Clean Editorial Footer Callout (Outside Card)
  const footerY = 1612;
  ctx.fillStyle = ink;
  ctx.font = `700 32px ${FONT_STACK}`;
  ctx.fillText("มาร่วมดันฟีด & รดน้ำ Buzz Tree 10,000 ไปด้วยกัน", WIDTH / 2, footerY);

  const shareUrlText = payload.shareUrl || "gsa-buzz-thailand.vercel.app";
  ctx.font = `600 26px ${FONT_STACK}`;
  const urlW = ctx.measureText(shareUrlText).width + 72;
  drawRoundedRect(ctx, (WIDTH - urlW) / 2, footerY + 52, urlW, 60, 30);
  ctx.fillStyle = isDark ? "rgba(255,255,255,0.08)" : "#0F172A";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(shareUrlText, WIDTH / 2, footerY + 83);

  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/png");
  });

  return { dataUrl, blob };
}
