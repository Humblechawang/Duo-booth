import type { Rect } from "./effects";
import type { FrameId, PhotoLayout } from "@/lib/booth/types";
export type { FrameId } from "@/lib/booth/types";

export type Format = "strip" | "grid" | "scrapbook";

export interface Layout {
  width: number;
  height: number;
  rects: Rect[];
  footer: Rect;
}

export const CELL = { w: 1440, h: 1080 } as const;
const PAD = 90;
const GAP = 36;

export function layoutFor(format: Format, n: number, photoLayout: PhotoLayout = "side-by-side"): Layout {
  const cell = photoLayout === "stacked" ? { w: 720, h: 2160 } : CELL;
  const pad = photoLayout === "stacked" ? 54 : PAD;
  const gap = photoLayout === "stacked" ? 24 : GAP;
  if (format === "grid") {
    const cols = 2, rows = Math.ceil(n / cols), footerH = 300;
    const width = pad * 2 + cell.w * cols + gap * (cols - 1);
    const rects = Array.from({ length: n }, (_, i) => ({
      x: pad + (i % cols) * (cell.w + gap),
      y: pad + Math.floor(i / cols) * (cell.h + gap),
      w: cell.w,
      h: cell.h,
    }));
    const bodyH = rows * cell.h + (rows - 1) * gap;
    return { width, height: pad + bodyH + footerH, rects, footer: { x: 0, y: pad + bodyH, w: width, h: footerH } };
  }
  if (format === "scrapbook") {
    const rects: Rect[] = [];
    const width = pad * 2 + cell.w * 3 + gap * 2;
    if (n >= 3) {
      rects.push({ x: pad, y: pad, w: cell.w * 2 + gap, h: cell.h * 2 + gap });
      rects.push({ x: pad + cell.w * 2 + gap * 2, y: pad, w: cell.w, h: cell.h });
      rects.push({ x: pad + cell.w * 2 + gap * 2, y: pad + cell.h + gap, w: cell.w, h: cell.h });
      for (let i = 3; i < n; i++) {
        const j = i - 3;
        rects.push({ x: pad + j * (cell.w + gap), y: pad + cell.h * 2 + gap * 2, w: cell.w, h: cell.h });
      }
      const bodyH = cell.h * 3 + gap * 2;
      const footerH = photoLayout === "stacked" ? 240 : 300;
      return { width, height: pad + bodyH + footerH, rects, footer: { x: 0, y: pad + bodyH, w: width, h: footerH } };
    }
    for (let i = 0; i < n; i++) rects.push({ x: pad + i * (cell.w + gap), y: pad, w: cell.w, h: cell.h });
    const bodyH = n ? cell.h : 0;
    const footerH = photoLayout === "stacked" ? 240 : 300;
    const compactWidth = pad * 2 + n * cell.w + Math.max(0, n - 1) * gap;
    return { width: compactWidth, height: pad + bodyH + footerH, rects, footer: { x: 0, y: pad + bodyH, w: compactWidth, h: footerH } };
  }
  const footerH = photoLayout === "stacked" ? 288 : 360;
  const rects = Array.from({ length: n }, (_, i) => ({
    x: pad, y: pad + i * (cell.h + gap), w: cell.w, h: cell.h,
  }));
  const bodyH = n * cell.h + (n - 1) * gap;
  const width = cell.w + pad * 2;
  return { width, height: pad + bodyH + footerH, rects, footer: { x: 0, y: pad + bodyH, w: width, h: footerH } };
}

export interface FrameDef {
  id: FrameId;
  label: string;
  swatch: string;
  ink: string;
  mute: string;
  edge: string;
  radius: number;
  /** White (or colored) border around each photo. */
  border?: { w: number; color: string };
  shadow: boolean;
  paper(ctx: CanvasRenderingContext2D, w: number, h: number): void;
  decorate?(ctx: CanvasRenderingContext2D, layout: Layout, format: Format, mono: string): void;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Paper fibres: thousands of faint short strokes plus speckle. */
function fibres(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, dark: string, light: string, count: number) {
  const r = rng(seed);
  ctx.save();
  ctx.lineWidth = 1;
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h, a = r() * Math.PI, l = 6 + r() * 18;
    ctx.strokeStyle = r() > 0.5 ? dark : light;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  ctx.restore();
}

function sheen(ctx: CanvasRenderingContext2D, w: number, h: number, a: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, `rgba(0,0,0,${a})`);
  g.addColorStop(0.5, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
export { rrect };

export const FRAMES: FrameDef[] = [
  {
    id: "classic", label: "Classic", swatch: "#FAF9F6", ink: "#111113", mute: "rgba(17,17,19,.5)",
    edge: "rgba(17,17,19,.14)", radius: 0, shadow: false,
    paper(ctx, w, h) {
      ctx.fillStyle = "#FAF9F6";
      ctx.fillRect(0, 0, w, h);
      fibres(ctx, w, h, 1, "rgba(120,100,70,.05)", "rgba(255,255,255,.5)", 9000);
      sheen(ctx, w, h, 0.035);
    },
  },
  {
    id: "noir", label: "Noir", swatch: "#141416", ink: "#FAF9F6", mute: "rgba(250,249,246,.5)",
    edge: "rgba(250,249,246,.16)", radius: 0, shadow: false,
    paper(ctx, w, h) {
      ctx.fillStyle = "#121214";
      ctx.fillRect(0, 0, w, h);
      fibres(ctx, w, h, 2, "rgba(0,0,0,.35)", "rgba(255,255,255,.04)", 7000);
      sheen(ctx, w, h, 0.18);
    },
  },
  {
    id: "film", label: "35mm film", swatch: "linear-gradient(90deg,#17110b 0 18%,#2a1d12 18% 82%,#17110b 82%)",
    ink: "#f3e4c6", mute: "rgba(255,170,70,.75)", edge: "rgba(255,170,70,.25)", radius: 0, shadow: false,
    paper(ctx, w, h) {
      ctx.fillStyle = "#15100b";
      ctx.fillRect(0, 0, w, h);
      fibres(ctx, w, h, 3, "rgba(0,0,0,.4)", "rgba(255,200,120,.03)", 6000);
      sheen(ctx, w, h, 0.25);
    },
    decorate(ctx, layout, format, mono) {
      if (format !== "strip") return;
      const holeW = 34, holeH = 48, step = 84;
      ctx.fillStyle = "#efe6d2";
      for (let y = 40; y < layout.footer.y; y += step) {
        for (const cx of [45, layout.width - 45]) {
          rrect(ctx, cx - holeW / 2, y, holeW, holeH, 9);
          ctx.fill();
        }
      }
      ctx.fillStyle = "rgba(255,170,70,.8)";
      ctx.font = `500 22px ${mono}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      layout.rects.forEach((r, i) => {
        ctx.fillText(`${i + 1}`, r.x + 6, r.y + r.h + 18);
        ctx.fillText(`${i + 1}A`, r.x + r.w - 54, r.y + r.h + 18);
      });
      ctx.save();
      ctx.translate(18, layout.footer.y / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillText("DUO BOOTH 400  \u25B8  SAFETY FILM", 0, 0);
      ctx.restore();
    },
  },
  {
    id: "kraft", label: "Kraft", swatch: "linear-gradient(135deg,#d3b087,#b88f63)", ink: "#2b2118",
    mute: "rgba(43,33,24,.55)", edge: "rgba(0,0,0,.18)", radius: 4, border: { w: 14, color: "#fbf8f1" }, shadow: true,
    paper(ctx, w, h) {
      ctx.fillStyle = "#c9a57b";
      ctx.fillRect(0, 0, w, h);
      fibres(ctx, w, h, 4, "rgba(90,60,30,.18)", "rgba(255,235,200,.22)", 16000);
      sheen(ctx, w, h, 0.08);
    },
    decorate(ctx, layout) {
      const tape = (x: number, y: number, rot: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = "rgba(245,236,214,.82)";
        ctx.shadowColor = "rgba(0,0,0,.2)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        ctx.fillRect(-90, -26, 180, 52);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(160,120,70,.18)";
        for (let i = -80; i < 80; i += 14) ctx.fillRect(i, -26, 5, 52);
        ctx.restore();
      };
      tape(layout.rects[0].x + 20, layout.rects[0].y + 6, -0.5);
      tape(layout.rects[0].x + layout.rects[0].w - 20, layout.rects[0].y + 6, 0.5);
    },
  },
  {
    id: "blush", label: "Blush", swatch: "linear-gradient(135deg,#fbe3e8,#f1b9c4)", ink: "#4a2230",
    mute: "rgba(74,34,48,.5)", edge: "rgba(74,34,48,.12)", radius: 30, border: { w: 12, color: "#fffafb" }, shadow: true,
    paper(ctx, w, h) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#f9e0e5");
      g.addColorStop(1, "#f3c3cd");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const r = rng(5);
      ctx.fillStyle = "rgba(255,255,255,.35)";
      for (let i = 0; i < 160; i++) {
        ctx.beginPath();
        ctx.arc(r() * w, r() * h, 3 + r() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      fibres(ctx, w, h, 6, "rgba(160,70,90,.05)", "rgba(255,255,255,.4)", 6000);
    },
  },
  {
    id: "midnight", label: "Midnight", swatch: "linear-gradient(135deg,#1d2a55,#0d1330)", ink: "#f4ead2",
    mute: "rgba(217,184,115,.8)", edge: "rgba(217,184,115,.7)", radius: 6, shadow: false,
    paper(ctx, w, h) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#1f2d5c");
      g.addColorStop(1, "#0b1128");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const r = rng(8);
      for (let i = 0; i < 520; i++) {
        ctx.fillStyle = `rgba(255,244,214,${0.15 + r() * 0.7})`;
        const s = r() > 0.97 ? 3.2 : 1.2 + r() * 1.2;
        ctx.fillRect(r() * w, r() * h, s, s);
      }
    },
    decorate(ctx, layout) {
      ctx.strokeStyle = "rgba(217,184,115,.85)";
      ctx.lineWidth = 3;
      layout.rects.forEach((r) => ctx.strokeRect(r.x - 10, r.y - 10, r.w + 20, r.h + 20));
    },
  },
];

export const FRAME_MAP = Object.fromEntries(FRAMES.map((f) => [f.id, f])) as Record<FrameId, FrameDef>;
