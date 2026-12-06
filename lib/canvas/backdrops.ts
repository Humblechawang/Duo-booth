import type { BackdropId } from "@/lib/booth/types";

export type BackdropKind = "camera" | "blur" | "color" | "scene";

export interface BackdropDef {
  id: BackdropId;
  kind: BackdropKind;
  label: string;
  /** CSS background for the picker thumbnail. */
  swatch: string;
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

/** Scenes are painted at this size; one canvas serves both preview and stills. */
export const SCENE_W = 1440;
export const SCENE_H = 1080;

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

function vignette(ctx: CanvasRenderingContext2D, w: number, h: number, a: number) {
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.95);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, a: number, seed = 7) {
  const r = rng(seed);
  ctx.save();
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    ctx.fillRect(r() * w, r() * h, 1.5, 1.5);
  }
  ctx.restore();
}

function bokeh(
  ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[],
  count: number, seed: number, minR: number, maxR: number, alpha: number,
) {
  const r = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h, rad = minR + r() * (maxR - minR);
    const col = colors[Math.floor(r() * colors.length)];
    const g = ctx.createRadialGradient(x, y, rad * 0.55, x, y, rad);
    g.addColorStop(0, col.replace("A", String(alpha * 0.55)));
    g.addColorStop(0.88, col.replace("A", String(alpha)));
    g.addColorStop(1, col.replace("A", "0"));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function plain(base: string, light = 0.07) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(255,255,255,${light})`);
    g.addColorStop(0.6, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(0,0,0,0.12)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    vignette(ctx, w, h, 0.16);
    grain(ctx, w, h, 0.035);
  };
}

const COLORS: Array<[string, string, string]> = [
  ["ivory", "Ivory", "#F1ECE3"],
  ["blush", "Blush", "#F1C6CD"],
  ["sage", "Sage", "#B7C8AE"],
  ["sky", "Sky", "#B9D4EC"],
  ["butter", "Butter", "#F5E2A0"],
  ["lavender", "Lavender", "#D2C7E9"],
  ["terracotta", "Terracotta", "#C8765A"],
  ["charcoal", "Charcoal", "#2B2B30"],
];

function velvet(ctx: CanvasRenderingContext2D, w: number, h: number) {
  for (let x = 0; x < w; x += 2) {
    const f = 0.5 + 0.5 * Math.sin(x * 0.024 + Math.sin(x * 0.0045) * 3.2);
    const k = Math.pow(f, 1.6);
    const r = 40 + k * 110, g = 6 + k * 18, b = 16 + k * 30;
    ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    ctx.fillRect(x, 0, 2, h);
  }
  const top = ctx.createLinearGradient(0, 0, 0, h * 0.28);
  top.addColorStop(0, "rgba(0,0,0,0.65)");
  top.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, h);
  const spot = ctx.createRadialGradient(w / 2, h * 0.1, 10, w / 2, h * 0.45, h * 0.9);
  spot.addColorStop(0, "rgba(255,220,200,0.28)");
  spot.addColorStop(1, "rgba(255,220,200,0)");
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);
  const floor = ctx.createLinearGradient(0, h * 0.82, 0, h);
  floor.addColorStop(0, "rgba(0,0,0,0)");
  floor.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);
  vignette(ctx, w, h, 0.35);
  grain(ctx, w, h, 0.03, 3);
}

function studio(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#d9d5ce");
  g.addColorStop(0.62, "#ece9e3");
  g.addColorStop(0.74, "#d6d1c9");
  g.addColorStop(1, "#bdb7ad");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const l = ctx.createRadialGradient(w / 2, h * 0.38, 20, w / 2, h * 0.4, h * 0.75);
  l.addColorStop(0, "rgba(255,255,255,0.65)");
  l.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = l;
  ctx.fillRect(0, 0, w, h);
  vignette(ctx, w, h, 0.18);
  grain(ctx, w, h, 0.03, 5);
}

function sunset(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#2f3f78");
  g.addColorStop(0.3, "#8a5a8f");
  g.addColorStop(0.5, "#e0707a");
  g.addColorStop(0.64, "#f7a85e");
  g.addColorStop(0.76, "#ffd9a0");
  g.addColorStop(1, "#3a2438");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const sun = ctx.createRadialGradient(w / 2, h * 0.68, 4, w / 2, h * 0.68, h * 0.5);
  sun.addColorStop(0, "rgba(255,248,215,1)");
  sun.addColorStop(0.12, "rgba(255,226,160,0.9)");
  sun.addColorStop(1, "rgba(255,170,90,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);
  const r = rng(11);
  for (let i = 0; i < 9; i++) {
    const cx = r() * w, cy = h * (0.22 + r() * 0.34), rx = 120 + r() * 220, ry = 14 + r() * 24;
    const c = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    c.addColorStop(0, "rgba(255,196,170,0.5)");
    c.addColorStop(1, "rgba(255,196,170,0)");
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#26172b";
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 20) {
    ctx.lineTo(x, h * 0.8 + Math.sin(x * 0.006) * 34 + Math.sin(x * 0.017 + 2) * 14);
  }
  ctx.lineTo(w, h);
  ctx.fill();
  vignette(ctx, w, h, 0.25);
  grain(ctx, w, h, 0.03, 9);
}

function cityNight(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#060a1c");
  g.addColorStop(1, "#1b2650");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  bokeh(ctx, w, h, ["rgba(255,196,120,A)", "rgba(255,150,90,A)", "rgba(130,175,255,A)", "rgba(255,230,190,A)"], 70, 21, 18, 92, 0.55);
  vignette(ctx, w, h, 0.4);
  grain(ctx, w, h, 0.03, 4);
}

function pastelSky(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#a9d3f5");
  g.addColorStop(0.7, "#e6f0fb");
  g.addColorStop(1, "#fbeef3");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rng(31);
  for (let i = 0; i < 16; i++) {
    const cx = r() * w, cy = h * (0.1 + r() * 0.7), rad = 90 + r() * 200;
    const c = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    c.addColorStop(0, "rgba(255,255,255,0.75)");
    c.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rad, rad * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  vignette(ctx, w, h, 0.08);
  grain(ctx, w, h, 0.025, 2);
}

function blossom(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#f9d9e1");
  g.addColorStop(1, "#efaebf");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  bokeh(ctx, w, h, ["rgba(255,255,255,A)", "rgba(255,196,214,A)", "rgba(255,160,190,A)"], 55, 77, 20, 100, 0.5);
  const r = rng(5);
  for (let i = 0; i < 26; i++) {
    ctx.save();
    ctx.translate(r() * w, r() * h);
    ctx.rotate(r() * Math.PI);
    ctx.fillStyle = `rgba(255,${190 + r() * 40 | 0},${205 + r() * 30 | 0},0.85)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 + r() * 10, 7 + r() * 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  vignette(ctx, w, h, 0.15);
  grain(ctx, w, h, 0.03, 6);
}

function blinds(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#c9a67f");
  g.addColorStop(1, "#8d6a4b");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(-0.32);
  for (let y = -h; y < h; y += 96) {
    const b = ctx.createLinearGradient(0, y, 0, y + 52);
    b.addColorStop(0, "rgba(255,238,200,0)");
    b.addColorStop(0.5, "rgba(255,238,200,0.42)");
    b.addColorStop(1, "rgba(255,238,200,0)");
    ctx.fillStyle = b;
    ctx.fillRect(-w, y, w * 2, 52);
  }
  ctx.restore();
  vignette(ctx, w, h, 0.4);
  grain(ctx, w, h, 0.035, 8);
}

function neon(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#0a0615";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "screen";
  const a = ctx.createRadialGradient(w * 0.15, h * 0.4, 10, w * 0.15, h * 0.4, h * 0.9);
  a.addColorStop(0, "rgba(255,47,160,0.85)");
  a.addColorStop(1, "rgba(255,47,160,0)");
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, w, h);
  const b = ctx.createRadialGradient(w * 0.88, h * 0.55, 10, w * 0.88, h * 0.55, h * 0.9);
  b.addColorStop(0, "rgba(24,216,255,0.8)");
  b.addColorStop(1, "rgba(24,216,255,0)");
  ctx.fillStyle = b;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
  vignette(ctx, w, h, 0.35);
  grain(ctx, w, h, 0.03, 12);
}

const SCENES: Array<[string, string, string, BackdropDef["draw"]]> = [
  ["velvet", "Velvet curtain", "linear-gradient(90deg,#3a0a14,#8a1c30 25%,#35080f 50%,#8a1c30 75%,#3a0a14)", velvet],
  ["studio", "Studio", "linear-gradient(#d9d5ce,#ece9e3 60%,#bdb7ad)", studio],
  ["sunset", "Sunset", "linear-gradient(#2f3f78,#e0707a 50%,#ffd9a0 75%,#3a2438)", sunset],
  ["city", "City night", "radial-gradient(circle at 30% 40%,#ffb870 0,#1b2650 45%,#060a1c)", cityNight],
  ["sky", "Soft sky", "linear-gradient(#a9d3f5,#fbeef3)", pastelSky],
  ["blossom", "Blossom", "radial-gradient(circle at 60% 40%,#fff 0,#f4b6c6 55%,#e79db1)", blossom],
  ["blinds", "Golden hour", "linear-gradient(135deg,#c9a67f,#fff0c8 40%,#8d6a4b)", blinds],
  ["neon", "Neon", "linear-gradient(90deg,#ff2fa0,#0a0615 50%,#18d8ff)", neon],
];

export const BACKDROPS: BackdropDef[] = [
  { id: "camera", kind: "camera", label: "My room", swatch: "linear-gradient(135deg,#6b7280,#d1d5db)" },
  { id: "blur", kind: "blur", label: "Blur", swatch: "radial-gradient(circle at 50% 40%,#e5e7eb,#6b7280)" },
  ...COLORS.map(([id, label, hex]): BackdropDef => ({
    id: `c-${id}`, kind: "color", label, swatch: hex, draw: plain(hex, id === "charcoal" ? 0.05 : 0.07),
  })),
  ...SCENES.map(([id, label, swatch, draw]): BackdropDef => ({
    id: `s-${id}`, kind: "scene", label, swatch, draw,
  })),
];

export const BACKDROP_MAP = Object.fromEntries(BACKDROPS.map((b) => [b.id, b]));

export function backdropKind(id: BackdropId): BackdropKind {
  return BACKDROP_MAP[id]?.kind ?? "camera";
}

const cache = new Map<string, { canvas: HTMLCanvasElement; tint: [number, number, number] }>();

/** Painted backdrop plus its average color (used to tint the person to match). */
export function renderBackdrop(id: BackdropId) {
  const hit = cache.get(id);
  if (hit) return hit;
  const def = BACKDROP_MAP[id];
  if (!def?.draw) return null;
  const canvas = document.createElement("canvas");
  canvas.width = SCENE_W;
  canvas.height = SCENE_H;
  def.draw(canvas.getContext("2d")!, SCENE_W, SCENE_H);

  const px = document.createElement("canvas");
  px.width = px.height = 1;
  const pc = px.getContext("2d")!;
  pc.drawImage(canvas, 0, 0, 1, 1);
  const d = pc.getImageData(0, 0, 1, 1).data;
  const entry = { canvas, tint: [d[0] / 255, d[1] / 255, d[2] / 255] as [number, number, number] };
  cache.set(id, entry);
  return entry;
}
