// Pure HTML5 Canvas share-poster generator (1080x1350 PNG for WhatsApp & Status).
// Zero external libraries, zero network assets, 100% original Neon Mohalla styling.

import { GAME_URL, UI_TEXT, getMorningStatus } from "../data/text.js";

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function renderReportPosterCanvas(report, { gameUrl = GAME_URL } = {}) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // 1. Sunset Neon Mohalla background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#140928");
  bg.addColorStop(0.45, "#38155a");
  bg.addColorStop(0.82, "#731e5b");
  bg.addColorStop(1, "#1e0b31");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle retro sun glow
  const sun = ctx.createRadialGradient(W / 2, 230, 30, W / 2, 230, 410);
  sun.addColorStop(0, "rgba(255, 168, 76, 0.34)");
  sun.addColorStop(0.6, "rgba(255, 79, 163, 0.14)");
  sun.addColorStop(1, "rgba(20, 9, 40, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, 680);

  // Outer neon border frame
  drawRoundedRect(ctx, 34, 34, W - 68, H - 68, 36);
  ctx.strokeStyle = "rgba(255, 140, 59, 0.65)";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Header Badge
  drawRoundedRect(ctx, W / 2 - 205, 68, 410, 46, 23);
  ctx.fillStyle = "rgba(20, 11, 41, 0.85)";
  ctx.fill();
  ctx.strokeStyle = "#ffd95a";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#ffd95a";
  ctx.font = "800 22px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  const medalBadge = report.medal?.id && report.medal.id !== "none" ? `  •  ${report.medal.icon} ${report.medal.label}` : "";
  ctx.fillText(`MORNING REPORT  •  ${report.dayName.toUpperCase()}${medalBadge}`, W / 2, 99);

  // Brand Logo
  const logoGrad = ctx.createLinearGradient(0, 130, 0, 225);
  logoGrad.addColorStop(0, "#fff8b8");
  logoGrad.addColorStop(0.5, "#ff9933");
  logoGrad.addColorStop(1, "#ff4fa3");
  ctx.fillStyle = logoGrad;
  ctx.font = "900 76px 'Trebuchet MS', system-ui, sans-serif";
  ctx.fillText("SNOOZE CRIMINAL", W / 2, 200);

  ctx.fillStyle = "#2dd4bf";
  ctx.font = "700 26px system-ui, sans-serif";
  ctx.fillText("Who is ruining your mornings?", W / 2, 240);

  // Tilted Stamp Badge
  const stampText = UI_TEXT.reportStamps[report.stampKey] || UI_TEXT.reportStamps.reached;
  const stampColor =
    report.stampKey === "busted"
      ? "#ff5c7c"
      : report.stampKey === "legend" || report.stampKey === "gateShut"
        ? "#ffd95a"
        : "#34d399";

  ctx.save();
  ctx.translate(W / 2, 326);
  ctx.rotate(-0.07);
  drawRoundedRect(ctx, -270, -42, 540, 84, 18);
  ctx.fillStyle = "rgba(18, 9, 36, 0.85)";
  ctx.fill();
  ctx.strokeStyle = stampColor;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = stampColor;
  ctx.font = "900 44px 'Trebuchet MS', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(stampText, 0, 15);
  ctx.restore();

  // Status Quote Card (for WhatsApp Status)
  const statusLine = getMorningStatus(report);
  drawRoundedRect(ctx, 72, 412, W - 144, 148, 24);
  ctx.fillStyle = "rgba(19, 9, 38, 0.86)";
  ctx.fill();
  ctx.strokeStyle = "rgba(45, 212, 191, 0.55)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#2dd4bf";
  ctx.font = "800 20px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("TODAY'S STATUS", W / 2, 448);

  ctx.fillStyle = "#fff6ea";
  ctx.font = "700 30px system-ui, sans-serif";
  const statusLines = wrapText(ctx, `"${statusLine}"`, W - 210);
  statusLines.slice(0, 2).forEach((ln, idx) => {
    ctx.fillText(ln, W / 2, 492 + idx * 38);
  });

  // 2x2 Structured Report Grid
  const tiles = [
    { label: "TITLE EARNED", value: report.title.name, color: "#ffd95a" },
    { label: "REAL ARRIVAL", value: report.arrivalLabel, color: "#fff6ea" },
    { label: "GUESSED TIME", value: report.guessLabel, color: "#2dd4bf" },
    { label: "SCORE  •  COINS", value: `${report.score}  •  +₹${report.coinsEarned}`, color: "#ff9933" },
  ];

  const colW = (W - 144 - 24) / 2;
  tiles.forEach((t, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const tx = 72 + col * (colW + 24);
    const ty = 586 + row * 126;

    drawRoundedRect(ctx, tx, ty, colW, 108, 20);
    ctx.fillStyle = "rgba(22, 11, 44, 0.84)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#d7c4ec";
    ctx.font = "800 18px system-ui, sans-serif";
    ctx.fillText(t.label, tx + 24, ty + 38);

    ctx.fillStyle = t.color;
    ctx.font = "900 34px 'Trebuchet MS', system-ui, sans-serif";
    ctx.fillText(t.value, tx + 24, ty + 82);
  });

  // Time Breakdown Card
  drawRoundedRect(ctx, 72, 848, W - 144, 270, 24);
  ctx.fillStyle = "rgba(22, 11, 44, 0.86)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 140, 59, 0.45)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd95a";
  ctx.font = "800 20px system-ui, sans-serif";
  ctx.fillText(`BIGGEST TIME WASTER: ${report.biggestTimeWaster.label} (${report.biggestTimeWaster.minutes}m)`, 100, 890);

  ctx.fillStyle = "#d7c4ec";
  ctx.font = "700 20px system-ui, sans-serif";
  const attText = report.attendanceAfter !== undefined ? `   •   Att: ${report.attendanceAfter}%` : "";
  ctx.fillText(`Clues: ${report.cluesFoundTotal}/${report.totalClues}   •   Flow: x${report.maxComboStreak ?? 0}${attText}`, 100, 922);

  const bars = (report.timeBreakdown || []).slice(0, 4);
  bars.forEach((b, idx) => {
    const by = 954 + idx * 38;
    ctx.fillStyle = "#fff6ea";
    ctx.font = "700 20px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(b.label, 100, by + 16);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd95a";
    ctx.fillText(`${b.minutes}m (${b.pct}%)`, W - 100, by + 16);

    const trackX = 100;
    const trackY = by + 24;
    const trackW = W - 200;
    drawRoundedRect(ctx, trackX, trackY, trackW, 9, 4.5);
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fill();

    const fillW = Math.max(12, Math.round((trackW * Math.min(100, b.pct)) / 100));
    const barGrad = ctx.createLinearGradient(trackX, 0, trackX + fillW, 0);
    barGrad.addColorStop(0, "#2dd4bf");
    barGrad.addColorStop(0.55, "#ff8c3b");
    barGrad.addColorStop(1, "#ff4fa3");
    drawRoundedRect(ctx, trackX, trackY, fillW, 9, 4.5);
    ctx.fillStyle = barGrad;
    ctx.fill();
  });

  // Bonus Pill
  if (report.bonusObjective) {
    drawRoundedRect(ctx, 72, 1138, W - 144, 62, 18);
    ctx.fillStyle = report.bonusObjective.achieved ? "rgba(16, 185, 129, 0.22)" : "rgba(255, 255, 255, 0.08)";
    ctx.fill();
    ctx.strokeStyle = report.bonusObjective.achieved ? "#34d399" : "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = report.bonusObjective.achieved ? "#a7f3d0" : "#d7c4ec";
    ctx.font = "800 22px system-ui, sans-serif";
    ctx.fillText(
      report.bonusObjective.achieved
        ? `✓ DAILY BONUS COMPLETE (+₹${report.bonusObjective.rewardCoins})`
        : `BONUS: ${report.bonusObjective.label}`,
      W / 2,
      1177
    );
  }

  // Footer Viral CTA
  ctx.textAlign = "center";
  if (report.emojiStrip) {
    ctx.fillStyle = "#fff6ea";
    ctx.font = "700 28px system-ui, sans-serif";
    ctx.fillText(report.emojiStrip, W / 2, 1236);
  }
  ctx.fillStyle = "#fff6ea";
  ctx.font = "800 24px system-ui, sans-serif";
  ctx.fillText(`Beat my ${report.arrivalLabel}! Try it free 👇`, W / 2, 1272);
  ctx.fillStyle = "#2dd4bf";
  ctx.font = "700 19px system-ui, sans-serif";
  ctx.fillText(gameUrl.replace(/^https?:\/\//, "").slice(0, 62), W / 2, 1300);

  return canvas;
}

export async function generateReportPosterBlob(report, options = {}) {
  const canvas = renderReportPosterCanvas(report, options);
  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  return { blob, dataUrl, filename: `snooze-criminal-${report.dayId}.png` };
}

export function triggerDownload(dataUrl, filename) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
