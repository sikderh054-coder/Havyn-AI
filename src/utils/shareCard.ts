import { BRAND } from "../types/havyn";

function stripMarkdownForCard(md: string): string {
  return md
    .replace(/```(\w+)?\n([\s\S]*?)```/g, (_m, _lang, code) => `\n${String(code).trim()}\n`)
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const paragraphs = text.split("\n");
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (lines.length >= maxLines) break;
    if (para.trim() === "") {
      if (lines.length > 0 && lines[lines.length - 1] !== "") {
        lines.push("");
      }
      continue;
    }

    const words = para.split(" ");
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
        if (lines.length >= maxLines) break;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
  }

  if (lines.length === maxLines) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*$/, "") + "…";
  }
  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderSolutionCardDataUrl(question: string, answer: string): Promise<string> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const width = 1080;
  const paddingX = 76;
  const contentWidth = width - paddingX * 2;
  const measureCanvas = document.createElement("canvas");
  const mCtx = measureCanvas.getContext("2d")!;

  const cleanQ = question.trim() ? stripMarkdownForCard(question) : "";
  const cleanA = stripMarkdownForCard(answer);

  mCtx.font = '600 32px "Inter", "Hind Siliguri", sans-serif';
  const qLines = cleanQ ? wrapTextLines(mCtx, cleanQ, contentWidth - 40, 4) : [];

  mCtx.font = '400 26px "Inter", "Hind Siliguri", sans-serif';
  const aLines = wrapTextLines(mCtx, cleanA, contentWidth - 64, 28);

  const headerH = 140;
  const qBlockH = qLines.length > 0 ? qLines.length * 46 + 70 : 0;
  const aBlockH = Math.max(220, aLines.length * 40 + 88);
  const footerH = 128;
  const height = Math.max(760, Math.min(2000, headerH + qBlockH + aBlockH + footerH + 64));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  // Deep obsidian background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#090A0F");
  bg.addColorStop(0.52, "#0E111A");
  bg.addColorStop(1, "#08090E");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient radial glows (cool silver + soft slate sapphire)
  const glow1 = ctx.createRadialGradient(width * 0.16, height * 0.14, 10, width * 0.16, height * 0.14, 520);
  glow1.addColorStop(0, "rgba(186, 208, 255, 0.14)");
  glow1.addColorStop(1, "rgba(186, 208, 255, 0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(width * 0.88, height * 0.84, 10, width * 0.88, height * 0.84, 500);
  glow2.addColorStop(0, "rgba(226, 232, 240, 0.10)");
  glow2.addColorStop(1, "rgba(226, 232, 240, 0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Outer liquid glass frame
  roundRect(ctx, 36, 36, width - 72, height - 72, 40);
  ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
  ctx.stroke();

  // Top Header: 'H' monogram badge + Brand
  roundRect(ctx, paddingX, 76, 56, 56, 16);
  const logoGrad = ctx.createLinearGradient(paddingX, 76, paddingX + 56, 132);
  logoGrad.addColorStop(0, "rgba(255, 255, 255, 0.24)");
  logoGrad.addColorStop(1, "rgba(255, 255, 255, 0.07)");
  ctx.fillStyle = logoGrad;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.26)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 30px "Inter", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("H", paddingX + 28, 105);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '600 30px "Inter", "Hind Siliguri", sans-serif';
  ctx.fillText("Havyn AI", paddingX + 76, 102);

  ctx.fillStyle = "rgba(148, 163, 184, 0.9)";
  ctx.font = '400 18px "Inter", "Hind Siliguri", sans-serif';
  ctx.fillText("Solution Card  ·  Havyn Ecosystem", paddingX + 76, 128);

  const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(203, 213, 225, 0.72)";
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(dateStr, width - paddingX, 110);
  ctx.textAlign = "left";

  // Hairline divider
  ctx.beginPath();
  ctx.moveTo(paddingX, 164);
  ctx.lineTo(width - paddingX, 164);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
  ctx.lineWidth = 1;
  ctx.stroke();

  let cursorY = 198;

  // Question block
  if (qLines.length > 0) {
    ctx.fillStyle = "rgba(148, 163, 184, 0.85)";
    ctx.font = '500 18px "Inter", "Hind Siliguri", sans-serif';
    ctx.fillText("Question", paddingX, cursorY + 12);
    cursorY += 34;

    ctx.fillStyle = "#FFFFFF";
    ctx.font = '600 32px "Inter", "Hind Siliguri", sans-serif';
    for (const line of qLines) {
      ctx.fillText(line, paddingX, cursorY + 26);
      cursorY += 46;
    }
    cursorY += 28;
  }

  // Answer frosted container
  const ansHeight = aLines.length * 40 + 72;
  roundRect(ctx, paddingX, cursorY, contentWidth, ansHeight, 26);
  ctx.fillStyle = "rgba(255, 255, 255, 0.055)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 1.25;
  ctx.stroke();

  let textY = cursorY + 48;
  ctx.fillStyle = "rgba(241, 245, 249, 0.96)";
  ctx.font = '400 26px "Inter", "Hind Siliguri", sans-serif';
  for (const line of aLines) {
    if (line === "") {
      textY += 22;
      continue;
    }
    ctx.fillText(line, paddingX + 32, textY);
    textY += 40;
  }

  // Footer attribution
  const footerLineY = height - 122;
  ctx.beginPath();
  ctx.moveTo(paddingX, footerLineY);
  ctx.lineTo(width - paddingX, footerLineY);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#F8FAFC";
  ctx.font = '600 21px "Inter", "Hind Siliguri", sans-serif';
  ctx.fillText(`Engineered by ${BRAND.creatorEn}`, paddingX, height - 76);

  ctx.fillStyle = "rgba(148, 163, 184, 0.88)";
  ctx.font = '400 18px "JetBrains Mono", monospace';
  ctx.textAlign = "right";
  ctx.fillText(`IG ${BRAND.instagramHandle}`, width - paddingX, height - 76);
  ctx.textAlign = "left";

  return canvas.toDataURL("image/png");
}
