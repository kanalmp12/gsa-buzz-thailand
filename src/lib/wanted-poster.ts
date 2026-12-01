/**
 * Renders a crisp, high-DPI 4:5 (1080x1350) shareable Wanted Mystery Card PNG
 * right in the browser canvas so ambassadors can drop an eye-catching visual
 * directly into LINE OpenChat or IG Story to hunt a specific GSATHB code.
 */
export interface WantedPosterOptions {
  targetGsaId: string;
  isDailyWanted: boolean;
  rewardPoints: number;
  scoutNickname: string;
  scoutGsaId: string;
  scoutUniversity: string;
  unlockedCount: number;
  totalCount: number;
  locale: "th" | "en";
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderWantedPosterBlob(
  opts: WantedPosterOptions,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      const width = 1080;
      const height = 1350;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(null);
        return;
      }

      const isTh = opts.locale === "th";
      const sansFont =
        '"Plus Jakarta Sans", "Noto Sans Thai", system-ui, -apple-system, sans-serif';
      const monoFont =
        'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

      // Clean warm archival canvas background
      ctx.fillStyle = "#0F1218";
      ctx.fillRect(0, 0, width, height);

      // Subtle architectural frame border
      drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 36);
      ctx.fillStyle = "#151922";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = opts.isDailyWanted
        ? "rgba(251, 188, 4, 0.48)"
        : "rgba(255, 255, 255, 0.12)";
      ctx.stroke();

      // Top metadata row
      ctx.fillStyle = opts.isDailyWanted ? "#FBBC04" : "#60A5FA";
      ctx.beginPath();
      ctx.arc(108, 126, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = `600 26px ${sansFont}`;
      ctx.fillStyle = "#CBD5E1";
      ctx.textAlign = "left";
      ctx.fillText("GSA BUZZ THAILAND · BATCH 2", 132, 135);

      // Right top cohort progress counter
      ctx.font = `600 26px ${monoFont}`;
      ctx.fillStyle = "#94A3B8";
      ctx.textAlign = "right";
      ctx.fillText(
        `${opts.unlockedCount}/${opts.totalCount}`,
        width - 104,
        135,
      );

      // Divider hairline
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(100, 174);
      ctx.lineTo(width - 100, 174);
      ctx.stroke();

      // Headline prompt
      ctx.textAlign = "center";
      ctx.font = `600 44px ${sansFont}`;
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(
        isTh ? "ตามหาเจ้าของรหัสนี้ในรุ่น Batch 2" : "Locating Batch 2 Ambassador",
        width / 2,
        262,
      );

      ctx.font = `400 28px ${sansFont}`;
      ctx.fillStyle = "#94A3B8";
      ctx.fillText(
        isTh
          ? "ช่องของคุณในสมุดรุ่นยังปิดผนึกอยู่ ใครคือเจ้าของรหัสนี้?"
          : "This seat in the Thailand cohort album is still sealed.",
        width / 2,
        314,
      );

      // Center collectible card silhouette stage
      const cardX = 148;
      const cardY = 374;
      const cardW = width - 296;
      const cardH = 528;

      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
      ctx.fillStyle = "#0B0E14";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = opts.isDailyWanted
        ? "#FBBC04"
        : "rgba(96, 165, 250, 0.45)";
      ctx.stroke();

      // Corner precision ticks inside card
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 2;
      const tick = 24;
      const pad = 28;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(cardX + pad, cardY + pad + tick);
      ctx.lineTo(cardX + pad, cardY + pad);
      ctx.lineTo(cardX + pad + tick, cardY + pad);
      // Top-right
      ctx.moveTo(cardX + cardW - pad - tick, cardY + pad);
      ctx.lineTo(cardX + cardW - pad, cardY + pad);
      ctx.lineTo(cardX + cardW - pad, cardY + pad + tick);
      // Bottom-left
      ctx.moveTo(cardX + pad, cardY + cardH - pad - tick);
      ctx.lineTo(cardX + pad, cardY + cardH - pad);
      ctx.lineTo(cardX + pad + tick, cardY + cardH - pad);
      // Bottom-right
      ctx.moveTo(cardX + cardW - pad - tick, cardY + cardH - pad);
      ctx.lineTo(cardX + cardW - pad, cardY + cardH - pad);
      ctx.lineTo(cardX + cardW - pad, cardY + cardH - pad - tick);
      ctx.stroke();

      // Sealed emblem circle
      const cx = width / 2;
      const cy = cardY + 188;
      ctx.save();
      ctx.setLineDash([10, 10]);
      ctx.strokeStyle = opts.isDailyWanted
        ? "rgba(251, 188, 4, 0.72)"
        : "rgba(148, 163, 184, 0.55)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 94, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
      ctx.fill();

      // Clean person silhouette inside emblem
      ctx.fillStyle = opts.isDailyWanted ? "#FBBC04" : "#94A3B8";
      ctx.beginPath();
      ctx.arc(cx, cy - 18, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy + 48, 42, Math.PI * 1.15, Math.PI * 1.85);
      ctx.fill();

      // Big monospaced GSATHB serial code
      ctx.textAlign = "center";
      ctx.font = `700 84px ${monoFont}`;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(opts.targetGsaId, cx, cardY + 382);

      // Reward pill inside card
      const pillText = opts.isDailyWanted
        ? isTh
          ? `เป้ารายวัน · +${opts.rewardPoints} แต้ม`
          : `Daily Wanted · +${opts.rewardPoints} pts`
        : isTh
          ? `เปิดช่องรับ +30 แต้มทันที`
          : `Claim seat for +30 pts`;
      ctx.font = `600 28px ${sansFont}`;
      const pillW = Math.max(320, ctx.measureText(pillText).width + 72);
      const pillX = cx - pillW / 2;
      const pillY = cardY + 422;
      drawRoundedRect(ctx, pillX, pillY, pillW, 58, 29);
      ctx.fillStyle = opts.isDailyWanted ? "#FBBC04" : "#1A73E8";
      ctx.fill();
      ctx.fillStyle = opts.isDailyWanted ? "#1F1604" : "#FFFFFF";
      ctx.fillText(pillText, cx, pillY + 39);

      // Bottom scout attribution box
      drawRoundedRect(ctx, 100, 956, width - 200, 176, 24);
      ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = `500 24px ${sansFont}`;
      ctx.fillStyle = "#94A3B8";
      ctx.fillText(
        isTh ? "ประกาศตามหาโดยเพื่อนร่วมรุ่น" : "Searched by Batch 2 peer",
        140,
        1014,
      );

      ctx.font = `600 34px ${sansFont}`;
      ctx.fillStyle = "#F8FAFC";
      const scoutLine = `${opts.scoutNickname}${
        opts.scoutGsaId ? ` (${opts.scoutGsaId})` : ""
      }`;
      ctx.fillText(scoutLine.slice(0, 34), 140, 1064);

      ctx.font = `400 24px ${sansFont}`;
      ctx.fillStyle = "#94A3B8";
      ctx.fillText(
        (opts.scoutUniversity || "Google Student Ambassador Thailand").slice(0, 46),
        140,
        1104,
      );

      // Footer domain & CTA instruction
      ctx.textAlign = "center";
      ctx.font = `600 28px ${sansFont}`;
      ctx.fillStyle = "#E2E8F0";
      ctx.fillText(
        isTh
          ? "ทักเจ้าของโพสต์ขอลิงก์ หรือเข้า gsa-buzz-thailand.vercel.app"
          : "Ask for the invite link or visit gsa-buzz-thailand.vercel.app",
        width / 2,
        1208,
      );

      ctx.font = `500 22px ${monoFont}`;
      ctx.fillStyle = "#64748B";
      ctx.fillText(
        isTh
          ? `เหลืออีก ${Math.max(0, opts.totalCount - opts.unlockedCount)} ที่นั่งในรุ่น Batch 2`
          : `${Math.max(0, opts.totalCount - opts.unlockedCount)} Batch 2 seats left`,
        width / 2,
        1256,
      );

      canvas.toBlob((blob) => resolve(blob), "image/png", 0.95);
    } catch {
      resolve(null);
    }
  });
}
