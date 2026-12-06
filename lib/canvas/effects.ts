export interface EffectsState {
  leak: number; // light leak 0..1
  dust: number; // dust & scratches
  glow: number; // soft bloom
  grain: number; // extra grain
  vignette: number;
  date: boolean; // orange film date stamp
}

export const NO_EFFECTS: EffectsState = {
  leak: 0, dust: 0, glow: 0, grain: 0, vignette: 0, date: false,
};

export interface Rect { x: number; y: number; w: number; h: number }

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

let grainTile: HTMLCanvasElement | null = null;
function getGrainTile() {
  if (grainTile) return grainTile;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const img = g.createImageData(256, 256);
  const r = rng(99);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() - 0.5) * 150;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return (grainTile = c);
}

/**
 * Photo-level effects, drawn over one frame (ctx is already scaled to layout
 * units; `scale` maps layout units to canvas pixels for reading back pixels).
 */
export function applyEffects(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  fx: EffectsState,
  index: number,
  scale: number,
  dateText: string,
  monoFont: string,
) {
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const r = rng(1000 + index * 77);

  if (fx.glow > 0) {
    const tw = Math.max(8, Math.round(w / 9)), th = Math.max(8, Math.round(h / 9));
    const t = document.createElement("canvas");
    t.width = tw;
    t.height = th;
    const tg = t.getContext("2d")!;
    tg.imageSmoothingQuality = "high";
    tg.drawImage(ctx.canvas, x * scale, y * scale, w * scale, h * scale, 0, 0, tw, th);
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.6 * fx.glow;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(t, x, y, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  if (fx.leak > 0) {
    ctx.globalCompositeOperation = "screen";
    const side = index % 2 === 0 ? 0 : 1;
    const cx = side ? x + w : x;
    const cy = y + h * (0.25 + r() * 0.5);
    const g1 = ctx.createRadialGradient(cx, cy, 0, cx, cy, h * 0.85);
    g1.addColorStop(0, `rgba(255,110,40,${0.75 * fx.leak})`);
    g1.addColorStop(0.45, `rgba(255,60,90,${0.32 * fx.leak})`);
    g1.addColorStop(1, "rgba(255,60,90,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(x, y, w, h);
    const g2 = ctx.createLinearGradient(side ? x + w : x, y, side ? x + w * 0.8 : x + w * 0.2, y);
    g2.addColorStop(0, `rgba(255,220,150,${0.35 * fx.leak})`);
    g2.addColorStop(1, "rgba(255,220,150,0)");
    ctx.fillStyle = g2;
    ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = "source-over";
  }

  if (fx.grain > 0) {
    const pat = ctx.createPattern(getGrainTile(), "repeat");
    if (pat) {
      ctx.globalCompositeOperation = "overlay";
      ctx.globalAlpha = 0.55 * fx.grain;
      ctx.fillStyle = pat;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }

  if (fx.dust > 0) {
    const n = Math.round(90 * fx.dust);
    for (let i = 0; i < n; i++) {
      const px = x + r() * w, py = y + r() * h;
      const light = r() > 0.35;
      ctx.fillStyle = light ? `rgba(255,255,255,${0.35 + r() * 0.4})` : `rgba(20,16,12,${0.25 + r() * 0.3})`;
      ctx.beginPath();
      ctx.arc(px, py, 0.8 + r() * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 1.2;
    for (let i = 0; i < Math.round(6 * fx.dust); i++) {
      const px = x + r() * w, py = y + r() * h * 0.9;
      ctx.strokeStyle = `rgba(255,255,255,${0.18 + r() * 0.25})`;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + (r() - 0.5) * 12, py + h * 0.1, px + (r() - 0.5) * 8, py + h * (0.12 + r() * 0.2));
      ctx.stroke();
    }
    for (let i = 0; i < Math.round(3 * fx.dust); i++) {
      const px = x + r() * w, py = y + r() * h;
      ctx.strokeStyle = "rgba(30,24,18,0.4)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.bezierCurveTo(px + 14, py + 6, px + 6, py + 18, px + 22, py + 22);
      ctx.stroke();
    }
  }

  if (fx.vignette > 0) {
    const g = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.3, x + w / 2, y + h / 2, h * 0.85);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(0,0,0,${0.7 * fx.vignette})`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }

  if (fx.date) {
    ctx.font = `500 ${Math.round(h * 0.036)}px ${monoFont}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(255,120,0,0.85)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#ff9a2e";
    ctx.fillText(dateText, x + w - h * 0.04, y + h - h * 0.045);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}
