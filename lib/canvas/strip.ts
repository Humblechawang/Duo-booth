import type { GradeId, PhotoLayout, Shot } from "@/lib/booth/types";
import { gradeCanvas } from "./grade-cache";
import { applyEffects, type EffectsState } from "./effects";
import { FRAME_MAP, layoutFor, rrect, type Format, type FrameId, type Layout } from "./frames";
import { drawSticker, type FontSet, type Sticker } from "./stickers";

export interface StripStamp {
  showDate: boolean;
  date: Date;
  note: string;
  badge: { enabled: boolean; cityA: string; cityB: string; km: number | null };
}

export interface ComposeOptions {
  shots: Shot[];
  format: Format;
  photoLayout?: PhotoLayout;
  frame: FrameId;
  grade: GradeId;
  strength: number;
  effects: EffectsState;
  stamp: StripStamp;
  stickers?: Sticker[];
  /** 1 = full export resolution; ~0.4 for live editor previews. */
  scale?: number;
}

function cssVar(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

let fontsPromise: Promise<FontSet> | null = null;
export function loadFonts(): Promise<FontSet> {
  fontsPromise ??= (async () => {
    const f: FontSet = {
      sans: cssVar("--font-inter", "system-ui, sans-serif"),
      mono: cssVar("--font-mono", "ui-monospace, monospace"),
      script: cssVar("--font-script", "cursive"),
      serif: cssVar("--font-serif", "Georgia, serif"),
    };
    try {
      await Promise.all([
        document.fonts.load(`600 48px ${f.sans}`),
        document.fonts.load(`700 48px ${f.sans}`),
        document.fonts.load(`500 24px ${f.mono}`),
        document.fonts.load(`700 48px ${f.script}`),
        document.fonts.load(`600 48px ${f.serif}`),
      ]);
    } catch { /* use whatever resolved */ }
    return f;
  })();
  return fontsPromise;
}

function drawCover(
  ctx: CanvasRenderingContext2D, img: HTMLCanvasElement,
  x: number, y: number, w: number, h: number, flip: boolean,
) {
  const ia = img.width / img.height, ta = w / h;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (ia > ta) { sw = img.height * ta; sx = (img.width - sw) / 2; }
  else { sh = img.width / ta; sy = (img.height - sh) / 2; }
  ctx.save();
  if (flip) {
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  } else {
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }
  ctx.restore();
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  if ("letterSpacing" in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${px}px`;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxW || !line) line = next;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].replace(/\s*\S*$/, "") + "…";
    return kept;
  }
  return lines;
}

export function formatBadge(b: StripStamp["badge"]): string | null {
  const a = b.cityA.trim(), c = b.cityB.trim();
  if (!b.enabled || !a || !c) return null;
  return `${a} ↔ ${c}${b.km ? ` • ${b.km.toLocaleString("en-US")} km` : ""}`;
}

export function layoutOf(format: Format, shots: number, photoLayout: PhotoLayout = "side-by-side"): Layout {
  return layoutFor(format, shots, photoLayout);
}

export function drawStickers(ctx: CanvasRenderingContext2D, stickers: Sticker[], fonts: FontSet) {
  for (const s of stickers) drawSticker(ctx, s, fonts);
}

/** Compose the finished strip / grid, with grade, frame, effects, stamp and stickers. */
export async function composeStrip(o: ComposeOptions): Promise<HTMLCanvasElement> {
  const fonts = await loadFonts();
  const scale = o.scale ?? 1;
  const frame = FRAME_MAP[o.frame];
  const photoLayout = o.photoLayout ?? "side-by-side";
  const layout = layoutFor(o.format, o.shots.length, photoLayout);
  const { width, height } = layout;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  frame.paper(ctx, width, height);
  frame.decorate?.(ctx, layout, o.format, fonts.mono);

  const dateText = `'${String(o.stamp.date.getFullYear()).slice(2)} ${String(o.stamp.date.getMonth() + 1).padStart(2, "0")} ${String(o.stamp.date.getDate()).padStart(2, "0")}`;

  o.shots.forEach((shot, i) => {
    const r = layout.rects[i];
    const border = frame.border?.w ?? 0;
    const inner = { x: r.x + border, y: r.y + border, w: r.w - border * 2, h: r.h - border * 2 };

    if (frame.shadow || border) {
      ctx.save();
      if (frame.shadow) {
        ctx.shadowColor = "rgba(0,0,0,.28)";
        ctx.shadowBlur = 34;
        ctx.shadowOffsetY = 10;
      }
      ctx.fillStyle = frame.border?.color ?? "#000";
      rrect(ctx, r.x, r.y, r.w, r.h, frame.radius + border * 0.5);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    rrect(ctx, inner.x, inner.y, inner.w, inner.h, frame.radius);
    ctx.clip();
    const a = gradeCanvas(shot.a, o.grade, o.strength, i * 2 + 1);
    if (shot.b) {
      const b = gradeCanvas(shot.b, o.grade, o.strength, i * 2 + 2);
      ctx.fillStyle = border ? (frame.border?.color ?? "#000") : frame.id === "classic" ? "#FAF9F6" : "#000";
      if (photoLayout === "stacked") {
        const half = inner.h / 2;
        drawCoverRegion(ctx, a, inner.x, inner.y, inner.w, half);
        drawCoverRegion(ctx, b, inner.x, inner.y + half, inner.w, inner.h - half);
        ctx.fillRect(inner.x, inner.y + half - 3, inner.w, 6);
      } else {
        const half = inner.w / 2;
        drawCoverRegion(ctx, a, inner.x, inner.y, half, inner.h);
        drawCoverRegion(ctx, b, inner.x + half, inner.y, inner.w - half, inner.h);
        ctx.fillRect(inner.x + half - 3, inner.y, 6, inner.h);
      }
    } else {
      drawCoverRegion(ctx, a, inner.x, inner.y, inner.w, inner.h);
    }
    ctx.restore();

    applyEffects(ctx, inner, o.effects, i, scale, dateText, fonts.mono);

    if (!border) {
      ctx.strokeStyle = frame.edge;
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    }
  });

  drawFooter(ctx, layout, frame, o.stamp, fonts);
  if (o.stickers?.length) drawStickers(ctx, o.stickers, fonts);
  return canvas;
}

function drawCoverRegion(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  drawCover(ctx, img, x, y, w, h, false);
}

function drawFooter(
  ctx: CanvasRenderingContext2D, layout: Layout,
  frame: (typeof FRAME_MAP)[FrameId], stamp: StripStamp, fonts: FontSet,
) {
  const { footer, width } = layout;
  const padX = 90;
  const note = stamp.note.trim();
  const badgeText = formatBadge(stamp.badge);

  ctx.font = `600 64px ${fonts.sans}`;
  setSpacing(ctx, -0.5);
  const noteLines = note ? wrapLines(ctx, note, width - padX * 2 - 80, 2) : [];
  setSpacing(ctx, 0);

  const headerH = 34, lineH = 78, badgeH = 76, gap = 40;
  const blocks = [headerH];
  if (noteLines.length) blocks.push(noteLines.length * lineH);
  if (badgeText) blocks.push(badgeH);
  const total = blocks.reduce((a, b) => a + b, 0) + gap * (blocks.length - 1);
  let cursor = footer.y + (footer.h - total) / 2 + 6;

  ctx.textBaseline = "middle";
  ctx.fillStyle = frame.mute;
  ctx.font = `500 28px ${fonts.mono}`;
  setSpacing(ctx, 5);
  const dateStr = stamp.showDate
    ? `${stamp.date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase()}  ${stamp.date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
    : "";
  if (dateStr) {
    ctx.textAlign = "left";
    ctx.fillText("DUO BOOTH", padX, cursor + headerH / 2);
    ctx.textAlign = "right";
    ctx.fillText(dateStr, width - padX, cursor + headerH / 2);
  } else {
    ctx.textAlign = "center";
    ctx.fillText("DUO BOOTH", width / 2, cursor + headerH / 2);
  }
  setSpacing(ctx, 0);
  cursor += headerH + gap;

  if (noteLines.length) {
    ctx.fillStyle = frame.ink;
    ctx.textAlign = "center";
    ctx.font = `600 64px ${fonts.sans}`;
    setSpacing(ctx, -0.5);
    noteLines.forEach((l, i) => ctx.fillText(l, width / 2, cursor + i * lineH + lineH / 2));
    setSpacing(ctx, 0);
    cursor += noteLines.length * lineH + gap;
  }

  if (badgeText) {
    ctx.font = `500 30px ${fonts.mono}`;
    const tw = ctx.measureText(badgeText).width;
    const w = Math.min(tw + 76, width - padX * 2);
    rrect(ctx, width / 2 - w / 2, cursor, w, badgeH, badgeH / 2);
    ctx.strokeStyle = frame.mute;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = frame.ink;
    ctx.textAlign = "center";
    ctx.fillText(badgeText, width / 2, cursor + badgeH / 2 + 1);
  }
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = "image/png", q?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode image"))), type, q),
  );
}
