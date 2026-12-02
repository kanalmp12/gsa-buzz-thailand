/**
 * Renders a crisp 4:5 (1080x1350) shareable Province / Campus Rally Poster PNG
 * in the browser canvas so ambassadors and supporters can drop a live territory
 * call-to-arms directly into IG Story, LINE OpenChat, or University Facebook groups.
 */
export interface TerritoryPosterOptions {
  territoryNameTh: string;
  territoryNameEn: string;
  isOutpost: boolean;
  ownerUniName: string | null;
  ownerAbbr: string | null;
  ownerColorHex: string;
  ownerPower: number;
  runnerUpAbbr: string | null;
  gapToFlip: number;
  gsaCount: number;
  supporterCount: number;
  claimedProvincesCount: number;
  locale: "th" | "en";
}

function drawRoundRect(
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

export function renderTerritoryPosterBlob(
  opts: TerritoryPosterOptions,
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
        "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
      const accent = opts.ownerColorHex || "#1A73E8";

      // Deep editorial cartography canvas
      ctx.fillStyle = "#0B101B";
      ctx.fillRect(0, 0, width, height);

      // Subtle architectural grid lines
      ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
      ctx.lineWidth = 1;
      for (let gx = 90; gx < width; gx += 90) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 90; gy < height; gy += 90) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // Main poster frame
      drawRoundRect(ctx, 48, 48, width - 96, height - 96, 36);
      ctx.fillStyle = "#111827";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
      ctx.stroke();

      // Top color accent bar
      drawRoundRect(ctx, 96, 96, width - 192, 10, 5);
      ctx.fillStyle = accent;
      ctx.fill();

      // Header metadata
      ctx.font = `600 24px ${monoFont}`;
      ctx.fillStyle = "#94A3B8";
      ctx.textAlign = "left";
      ctx.fillText("GSA BUZZ THAILAND · LIVE TERRITORY MAP", 96, 152);

      ctx.textAlign = "right";
      ctx.fillStyle = "#FBBC04";
      ctx.fillText(`${opts.claimedProvincesCount}/77 PROVINCES`, width - 96, 152);

      // Territory Title
      ctx.textAlign = "center";
      ctx.font = `600 28px ${sansFont}`;
      ctx.fillStyle = "#94A3B8";
      ctx.fillText(
        opts.isOutpost
          ? isTh
            ? "ฐานทัพต่างแดน · กู้ศักดิ์ศรีสถาบัน"
            : "GLOBAL OUTPOST · CAMPUS RALLY"
          : isTh
            ? "ศึกชิงพื้นที่จังหวัด · กู้ศักดิ์ศรีมหาลัย"
            : "PROVINCE TURF BATTLE · CAMPUS RALLY",
        width / 2,
        252,
      );

      ctx.font = `700 76px ${sansFont}`;
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(
        (isTh ? opts.territoryNameTh : opts.territoryNameEn).slice(0, 22),
        width / 2,
        346,
      );

      // Central Territory Crest Card
      const cardX = 112;
      const cardY = 414;
      const cardW = width - 224;
      const cardH = 490;

      drawRoundRect(ctx, cardX, cardY, cardW, cardH, 32);
      ctx.fillStyle = "#0B101B";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = accent;
      ctx.stroke();

      // Hex emblem in top half of card
      const cx = width / 2;
      const cy = cardY + 146;
      const r = 74;
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const angle = (Math.PI / 180) * (60 * i - 30);
        const hx = cx + r * Math.cos(angle);
        const hy = cy + r * Math.sin(angle);
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();

      ctx.font = `700 36px ${monoFont}`;
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.fillText(
        (opts.ownerAbbr || "OPEN").slice(0, 7),
        cx,
        cy + 13,
      );

      // Ruling campus info
      ctx.font = `600 26px ${sansFont}`;
      ctx.fillStyle = "#94A3B8";
      ctx.fillText(
        opts.ownerUniName
          ? isTh
            ? "เจ้าเมืองปัจจุบัน"
            : "CURRENT RULING CAMPUS"
          : isTh
            ? "พื้นที่นี้ยังว่างอยู่!"
            : "TERRITORY UNCLAIMED!",
        cx,
        cardY + 276,
      );

      ctx.font = `700 40px ${sansFont}`;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(
        (
          opts.ownerUniName ||
          (isTh ? "รอสถาบันแรกมาปักธง!" : "Waiting for first campus!")
        ).slice(0, 32),
        cx,
        cardY + 334,
      );

      // Power pill
      const powerText = opts.ownerUniName
        ? isTh
          ? `${opts.ownerPower.toLocaleString()} พลังพื้นที่ · GSA ${opts.gsaCount} · กองเชียร์ ${opts.supporterCount}`
          : `${opts.ownerPower.toLocaleString()} pts · ${opts.gsaCount} GSA · ${opts.supporterCount} Supporters`
        : isTh
          ? "ช่วยปั๊มใจแค่ 1 คลิป ปักธงครองพื้นที่ทันที!"
          : "Buzz just 1 clip to claim this territory!";
      ctx.font = `600 26px ${sansFont}`;
      const pillW = Math.min(cardW - 64, Math.max(460, ctx.measureText(powerText).width + 64));
      drawRoundRect(ctx, cx - pillW / 2, cardY + 378, pillW, 60, 30);
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      ctx.fill();
      ctx.fillStyle = "#FBBC04";
      ctx.fillText(powerText, cx, cardY + 417);

      // Call-to-action urgency strip
      drawRoundRect(ctx, 112, 954, width - 224, 152, 24);
      ctx.fillStyle = "rgba(251, 188, 4, 0.12)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(251, 188, 4, 0.45)";
      ctx.stroke();

      ctx.font = `700 32px ${sansFont}`;
      ctx.fillStyle = "#FBBC04";
      ctx.fillText(
        opts.runnerUpAbbr
          ? isTh
            ? `${opts.runnerUpAbbr} ตามอยู่แค่ ${opts.gapToFlip.toLocaleString()} แต้ม!`
            : `${opts.runnerUpAbbr} trails by only ${opts.gapToFlip.toLocaleString()} pts!`
          : isTh
            ? "คนนอก / เพื่อนในคณะ เข้ามาช่วยปั๊มใจได้!"
            : "Students & friends — join as Campus Supporter!",
        cx,
        1018,
      );

      ctx.font = `500 25px ${sansFont}`;
      ctx.fillStyle = "#E2E8F0";
      ctx.fillText(
        isTh
          ? "ไม่ต้องเป็น GSA ก็เข้ามากดช่วยคลิป + เก็บแต้มดันจังหวัดตัวเองได้เลย"
          : "No GSA ID needed — watch & Buzz clips to defend your campus",
        cx,
        1068,
      );

      // Footer domain
      ctx.font = `600 26px ${monoFont}`;
      ctx.fillStyle = "#94A3B8";
      ctx.fillText("gsa-buzz-thailand.vercel.app/map", cx, 1216);

      canvas.toBlob((blob) => resolve(blob), "image/png", 0.95);
    } catch {
      resolve(null);
    }
  });
}
