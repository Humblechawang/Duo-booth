export type TextFont = "script" | "serif" | "sans" | "mono";

export interface Sticker {
  uid: string;
  kind: "art" | "emoji" | "text" | "drawing";
  /** art id, emoji character, or the text itself */
  ref: string;
  /** center, in layout units */
  x: number;
  y: number;
  /** width in layout units (text: font size) */
  w: number;
  rot: number;
  flip?: boolean;
  color?: string;
  font?: TextFont;
  aspect?: number;
  points?: Array<{ x: number; y: number }>;
}

export interface StickerDef {
  id: string;
  label: string;
  aspect: number; // w / h
  svg: string;
}

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const SHADOW = `<filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#000" flood-opacity=".28"/></filter>`;

const heart = (a: string, b: string, c: string) => `<svg viewBox="0 0 200 200" ${NS}><defs>${SHADOW}
<radialGradient id="g" cx="35%" cy="28%" r="85%"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient></defs>
<path filter="url(#sh)" fill="url(#g)" d="M100 178C38 132 14 100 14 66 14 39 35 20 60 20c18 0 32 10 40 27 8-17 22-27 40-27 25 0 46 19 46 46 0 34-24 66-86 112z"/>
<ellipse cx="62" cy="52" rx="23" ry="12" transform="rotate(-35 62 52)" fill="#fff" opacity=".5"/></svg>`;

const star5 = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 88 : 38;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(100 + r * Math.cos(a)).toFixed(1)},${(104 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `<svg viewBox="0 0 200 200" ${NS}><defs>${SHADOW}<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".5" stop-color="#f5bf3a"/><stop offset="1" stop-color="#c78612"/></linearGradient></defs>
<polygon filter="url(#sh)" points="${pts.join(" ")}" fill="url(#g)" stroke="#e8a826" stroke-width="3" stroke-linejoin="round"/>
<polygon points="${pts.slice(0, 3).join(" ")} 100,104" fill="#fff" opacity=".35"/></svg>`;
})();

const daisy = (() => {
  let petals = "";
  for (let i = 0; i < 12; i++) petals += `<ellipse cx="100" cy="46" rx="15" ry="38" fill="url(#p)" transform="rotate(${i * 30} 100 100)"/>`;
  return `<svg viewBox="0 0 200 200" ${NS}><defs>${SHADOW}<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e9e4f0"/></linearGradient>
<radialGradient id="c" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#e29a14"/></radialGradient></defs>
<g filter="url(#sh)">${petals}</g><circle cx="100" cy="100" r="25" fill="url(#c)"/></svg>`;
})();

const tape = (base: string, stripe: string, id: string) => ({
  id, label: "Washi tape", aspect: 3.4,
  svg: `<svg viewBox="0 0 340 100" ${NS}><defs><filter id="sh" x="-5%" y="-20%" width="110%" height="150%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity=".22"/></filter>
<pattern id="s" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="26" height="26" fill="${base}"/><rect width="10" height="26" fill="${stripe}"/></pattern></defs>
<path filter="url(#sh)" fill="url(#s)" opacity=".88" d="M6 8 L14 14 L6 20 L14 26 L6 32 L14 38 L6 44 L14 50 L6 56 L14 62 L6 68 L14 74 L6 80 L14 86 L6 92 L330 92 L322 86 L330 80 L322 74 L330 68 L322 62 L330 56 L322 50 L330 44 L322 38 L330 32 L322 26 L330 20 L322 14 L330 8 Z"/></svg>`,
});

export const STICKERS: StickerDef[] = [
  { id: "heart-red", label: "Red heart", aspect: 1, svg: heart("#ff8a98", "#e0243f", "#8f0f26") },
  { id: "heart-pink", label: "Pink heart", aspect: 1, svg: heart("#ffc2da", "#f2619a", "#b3295f") },
  { id: "heart-gold", label: "Gold heart", aspect: 1, svg: heart("#fff0a8", "#f1b53a", "#a76a0e") },
  {
    id: "sparkle", label: "Sparkle", aspect: 1,
    svg: `<svg viewBox="0 0 200 200" ${NS}><defs>${SHADOW}<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#f7c948"/><stop offset="1" stop-color="#d99012"/></linearGradient></defs>
<path filter="url(#sh)" fill="url(#g)" d="M100 8C106 72 128 94 192 100 128 106 106 128 100 192 94 128 72 106 8 100 72 94 94 72 100 8Z"/>
<circle cx="100" cy="100" r="9" fill="#fff" opacity=".85"/></svg>`,
  },
  { id: "star", label: "Gold star", aspect: 1, svg: star5 },
  { id: "daisy", label: "Daisy", aspect: 1, svg: daisy },
  {
    id: "plane", label: "Paper plane", aspect: 1,
    svg: `<svg viewBox="0 0 200 200" ${NS}><defs>${SHADOW}</defs><g filter="url(#sh)">
<path d="M10 98 L192 14 L122 188 L98 124Z" fill="#fff"/><path d="M98 124 L192 14 L68 112Z" fill="#d9e0ec"/><path d="M98 124 L122 188 L120 140Z" fill="#bcc6d6"/>
<path d="M10 98 L68 112 L192 14Z" fill="#f1f4f9"/></g></svg>`,
  },
  {
    id: "pin", label: "Location pin", aspect: 0.8,
    svg: `<svg viewBox="0 0 160 200" ${NS}><defs>${SHADOW}<radialGradient id="g" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#ff8f86"/><stop offset=".6" stop-color="#e5332a"/><stop offset="1" stop-color="#9c1710"/></radialGradient></defs>
<path filter="url(#sh)" fill="url(#g)" d="M80 192C42 134 20 108 20 74a60 60 0 0 1 120 0c0 34-22 60-60 118z"/><circle cx="80" cy="74" r="24" fill="#fff"/><ellipse cx="52" cy="46" rx="14" ry="7" transform="rotate(-40 52 46)" fill="#fff" opacity=".4"/></svg>`,
  },
  {
    id: "globe", label: "Globe", aspect: 1,
    svg: `<svg viewBox="0 0 200 200" ${NS}><defs>${SHADOW}<radialGradient id="o" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#8fd0ff"/><stop offset=".6" stop-color="#2f86d6"/><stop offset="1" stop-color="#17487f"/></radialGradient><clipPath id="c"><circle cx="100" cy="100" r="80"/></clipPath></defs>
<circle filter="url(#sh)" cx="100" cy="100" r="80" fill="url(#o)"/><g clip-path="url(#c)" fill="#5fb36a"><path d="M40 70c20-20 50-14 62 4 8 14-6 26-18 30-14 4-14 22-30 18S24 90 40 70Z"/><path d="M120 110c16-8 40 0 40 20s-20 30-34 22-20-34-6-42Z"/><path d="M110 38c12-6 30 0 28 12s-22 10-30 4-2-12 2-16Z"/></g>
<ellipse cx="72" cy="62" rx="24" ry="12" transform="rotate(-35 72 62)" fill="#fff" opacity=".35"/></svg>`,
  },
  {
    id: "camera", label: "Retro camera", aspect: 1.2,
    svg: `<svg viewBox="0 0 240 200" ${NS}><defs>${SHADOW}<radialGradient id="l" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#7aa0ff"/><stop offset=".35" stop-color="#26324f"/><stop offset="1" stop-color="#0a0d18"/></radialGradient>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e3d6"/><stop offset="1" stop-color="#c9c1b0"/></linearGradient></defs><g filter="url(#sh)">
<rect x="14" y="50" width="212" height="132" rx="20" fill="#2a2a2e"/><rect x="14" y="50" width="212" height="52" rx="20" fill="url(#b)"/><rect x="14" y="82" width="212" height="20" fill="url(#b)"/>
<rect x="30" y="34" width="46" height="24" rx="6" fill="#2a2a2e"/><circle cx="120" cy="124" r="44" fill="#16161a"/><circle cx="120" cy="124" r="36" fill="url(#l)"/><circle cx="108" cy="112" r="8" fill="#fff" opacity=".45"/>
<circle cx="196" cy="72" r="9" fill="#e5332a"/><rect x="156" y="62" width="28" height="18" rx="4" fill="#fff8e1"/></g></svg>`,
  },
  {
    id: "bow", label: "Satin bow", aspect: 1.4,
    svg: `<svg viewBox="0 0 280 200" ${NS}><defs>${SHADOW}<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc3d6"/><stop offset=".5" stop-color="#f26a9b"/><stop offset="1" stop-color="#b92f68"/></linearGradient></defs><g filter="url(#sh)">
<path d="M140 100C100 40 30 20 20 70s50 90 120 30Z" fill="url(#g)"/><path d="M140 100c40-60 110-80 120-30s-50 90-120 30Z" fill="url(#g)"/>
<path d="M130 112 L96 188 L124 170 L140 196 L148 120Z" fill="#d94a82"/><path d="M150 112 L184 188 L156 170 L140 196 L132 120Z" fill="#e65c93"/>
<rect x="122" y="80" width="36" height="42" rx="14" fill="#ff86ae"/><path d="M60 62c20-10 44 0 62 24" stroke="#fff" stroke-opacity=".45" stroke-width="5" fill="none" stroke-linecap="round"/></g></svg>`,
  },
  {
    id: "crown", label: "Crown", aspect: 1.2,
    svg: `<svg viewBox="0 0 240 200" ${NS}><defs>${SHADOW}<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".5" stop-color="#f1b53a"/><stop offset="1" stop-color="#b8780f"/></linearGradient></defs><g filter="url(#sh)">
<path d="M26 160 L18 62 L70 108 L120 36 L170 108 L222 62 L214 160Z" fill="url(#g)" stroke="#d99a1e" stroke-width="3" stroke-linejoin="round"/>
<rect x="26" y="150" width="188" height="20" rx="6" fill="#e1a021"/><circle cx="120" cy="120" r="12" fill="#e5332a"/><circle cx="72" cy="136" r="8" fill="#2f86d6"/><circle cx="168" cy="136" r="8" fill="#2fa86a"/></g></svg>`,
  },
  {
    id: "moon", label: "Moon", aspect: 1,
    svg: `<svg viewBox="0 0 200 200" ${NS}><defs>${SHADOW}<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8d0"/><stop offset="1" stop-color="#f1c85a"/></linearGradient></defs>
<path filter="url(#sh)" fill="url(#g)" d="M128 18A82 82 0 1 0 184 146 66 66 0 0 1 128 18Z"/><path d="M168 36l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#fff6c0"/><circle cx="182" cy="86" r="4" fill="#fff6c0"/></svg>`,
  },
  {
    id: "cloud", label: "Cloud", aspect: 1.6,
    svg: `<svg viewBox="0 0 320 200" ${NS}><defs>${SHADOW}<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dfe8f5"/></linearGradient></defs>
<g filter="url(#sh)" fill="url(#g)"><circle cx="100" cy="116" r="52"/><circle cx="168" cy="82" r="62"/><circle cx="232" cy="120" r="48"/><rect x="60" y="116" width="220" height="52" rx="26"/></g></svg>`,
  },
  {
    id: "letter", label: "Love letter", aspect: 1.4,
    svg: `<svg viewBox="0 0 280 200" ${NS}><defs>${SHADOW}<radialGradient id="h" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#ff8a98"/><stop offset="1" stop-color="#b3122e"/></radialGradient></defs><g filter="url(#sh)">
<rect x="20" y="36" width="240" height="140" rx="12" fill="#fbf5e6"/><path d="M20 48 L140 128 L260 48" fill="none" stroke="#e1d6bb" stroke-width="3"/><path d="M20 168 L108 100 M260 168 L172 100" stroke="#e8dec4" stroke-width="3"/>
<path d="M140 150c-22-16-30-26-30-38a16 16 0 0 1 30-8 16 16 0 0 1 30 8c0 12-8 22-30 38z" fill="url(#h)"/></g></svg>`,
  },
  {
    id: "butterfly", label: "Butterfly", aspect: 1.2,
    svg: `<svg viewBox="0 0 240 200" ${NS}><defs>${SHADOW}<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb3d9"/><stop offset=".55" stop-color="#b57bf0"/><stop offset="1" stop-color="#5a46c2"/></linearGradient></defs><g filter="url(#sh)">
<path d="M118 100C80 20 14 24 18 82c2 36 50 40 100 18Z" fill="url(#g)"/><path d="M122 100c38-80 104-76 100-18-2 36-50 40-100 18Z" fill="url(#g)"/>
<path d="M118 104C70 118 40 150 70 176s48-30 48-72Z" fill="#9a6be8"/><path d="M122 104c48 14 78 46 48 72s-48-30-48-72Z" fill="#a97cf0"/>
<rect x="114" y="62" width="12" height="104" rx="6" fill="#2a1f45"/><circle cx="50" cy="70" r="9" fill="#fff" opacity=".5"/><circle cx="190" cy="70" r="9" fill="#fff" opacity=".5"/></g></svg>`,
  },
  {
    id: "polaroid", label: "Mini polaroid", aspect: 0.86,
    svg: `<svg viewBox="0 0 172 200" ${NS}><defs>${SHADOW}<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd1b8"/><stop offset="1" stop-color="#e89aa8"/></linearGradient></defs><g filter="url(#sh)">
<rect x="12" y="10" width="148" height="180" rx="6" fill="#fffdf8"/><rect x="26" y="24" width="120" height="116" fill="url(#g)"/><circle cx="86" cy="76" r="22" fill="#fff" opacity=".6"/><path d="M26 140V108l34-26 38 34 20-14 28 22v16Z" fill="#fff" opacity=".35"/></g></svg>`,
  },
  {
    id: "banner-miss", label: "Miss you", aspect: 2.6,
    svg: `<svg viewBox="0 0 312 120" ${NS}><defs>${SHADOW}<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8fb0"/><stop offset="1" stop-color="#e0507e"/></linearGradient></defs><g filter="url(#sh)">
<path d="M4 30 L40 30 L28 62 L40 94 L4 94 L16 62Z" fill="#c23c68"/><path d="M308 30 L272 30 L284 62 L272 94 L308 94 L296 62Z" fill="#c23c68"/><rect x="30" y="22" width="252" height="80" rx="6" fill="url(#g)"/></g>
<text x="156" y="76" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="42" fill="#fff">miss you</text></svg>`,
  },
  {
    id: "banner-love", label: "Love you", aspect: 2.6,
    svg: `<svg viewBox="0 0 312 120" ${NS}><defs>${SHADOW}<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6dc"/><stop offset="1" stop-color="#ecd9a8"/></linearGradient></defs><g filter="url(#sh)">
<path d="M4 30 L40 30 L28 62 L40 94 L4 94 L16 62Z" fill="#c9ab6a"/><path d="M308 30 L272 30 L284 62 L272 94 L308 94 L296 62Z" fill="#c9ab6a"/><rect x="30" y="22" width="252" height="80" rx="6" fill="url(#g)"/></g>
<text x="156" y="76" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="42" fill="#7a2f45">love you</text></svg>`,
  },
  tape("#f7c6d4", "#fde9ef", "tape-pink"),
  tape("#bfe3d2", "#e6f6ee", "tape-mint"),
  tape("#ead7a6", "#f7edcf", "tape-butter"),
];

export const EMOJIS = [
  "❤️", "🩷", "💕", "💖", "💞", "😍", "🥰", "😘", "✨", "🌸", "🌹", "🦋",
  "🌙", "⭐", "☁️", "🕊️", "✈️", "📍", "🎀", "🍓", "🍒", "🧸", "💌", "🥂",
];

const rasterCache = new Map<string, HTMLCanvasElement>();
let preloading: Promise<void> | null = null;

/** Rasterize every SVG sticker once (512 px wide) so drawing is instant. */
export function preloadStickers(): Promise<void> {
  preloading ??= Promise.all(
    STICKERS.map(
      (s) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement("canvas");
            c.width = 512;
            c.height = Math.round(512 / s.aspect);
            c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
            rasterCache.set(s.id, c);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.svg)}`;
        }),
    ),
  ).then(() => undefined);
  return preloading;
}

export const STICKER_MAP = Object.fromEntries(STICKERS.map((s) => [s.id, s]));
export const getStickerCanvas = (id: string) => rasterCache.get(id) ?? null;

export interface FontSet { sans: string; mono: string; script: string; serif: string }

function textStyle(st: Sticker, fonts: FontSet) {
  const family = fonts[st.font ?? "script"];
  const weight = st.font === "sans" ? 700 : st.font === "mono" ? 500 : st.font === "serif" ? 600 : 700;
  return `${weight} ${st.w}px ${family}`;
}

let measureCtx: CanvasRenderingContext2D | null = null;

/** Unrotated width/height of a sticker in layout units. */
export function stickerSize(st: Sticker, fonts: FontSet): { w: number; h: number } {
  if (st.kind === "art") {
    const def = STICKER_MAP[st.ref];
    return { w: st.w, h: st.w / (def?.aspect ?? 1) };
  }
  if (st.kind === "emoji") return { w: st.w * 1.15, h: st.w * 1.15 };
  if (st.kind === "drawing") return { w: st.w, h: st.w / (st.aspect ?? 1) };
  measureCtx ??= document.createElement("canvas").getContext("2d")!;
  measureCtx.font = textStyle(st, fonts);
  const maxLineWidth = st.w * 7;
  const lines: string[] = [];
  for (const paragraph of st.ref.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && measureCtx.measureText(next).width > maxLineWidth) { lines.push(line); line = word; }
      else line = next;
    }
    lines.push(line);
  }
  return { w: Math.min(maxLineWidth, Math.max(...lines.map((line) => measureCtx!.measureText(line).width), 1)) + st.w * 0.3, h: Math.max(1, lines.length) * st.w * 1.25 };
}

export function drawSticker(ctx: CanvasRenderingContext2D, st: Sticker, fonts: FontSet) {
  const { w, h } = stickerSize(st, fonts);
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.rot);
  if (st.flip) ctx.scale(-1, 1);
  if (st.kind === "art") {
    const img = getStickerCanvas(st.ref);
    if (img) {
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    }
  } else if (st.kind === "emoji") {
    ctx.font = `${st.w}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,.25)";
    ctx.shadowBlur = st.w * 0.08;
    ctx.shadowOffsetY = st.w * 0.04;
    ctx.fillText(st.ref, 0, st.w * 0.04);
  } else if (st.kind === "drawing") {
    const points = st.points ?? [];
    if (points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(points[0].x * w, points[0].y * h);
      for (const point of points.slice(1)) ctx.lineTo(point.x * w, point.y * h);
      ctx.strokeStyle = st.color ?? "#ffffff";
      ctx.lineWidth = Math.max(8, Math.min(w, h) * 0.07);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(0,0,0,.28)";
      ctx.shadowBlur = ctx.lineWidth * 0.35;
      ctx.stroke();
    }
  } else {
    ctx.font = textStyle(st, fonts);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(0,0,0,.28)";
    ctx.shadowBlur = st.w * 0.1;
    ctx.shadowOffsetY = st.w * 0.04;
    ctx.fillStyle = st.color ?? "#ffffff";
    const maxLineWidth = st.w * 7;
    const lines: string[] = [];
    for (const paragraph of st.ref.split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > maxLineWidth) { lines.push(line); line = word; }
        else line = next;
      }
      lines.push(line);
    }
    const lineHeight = st.w * 1.25;
    const rgb = /^#([\da-f]{6})$/i.exec(st.color ?? "#ffffff")?.[1] ?? "ffffff";
    const luminance = (Number.parseInt(rgb.slice(0, 2), 16) * 299 + Number.parseInt(rgb.slice(2, 4), 16) * 587 + Number.parseInt(rgb.slice(4, 6), 16) * 114) / 1000;
    ctx.strokeStyle = luminance > 140 ? "rgba(0,0,0,.78)" : "rgba(255,255,255,.82)";
    ctx.lineWidth = Math.max(4, st.w * 0.055);
    ctx.lineJoin = "round";
    lines.forEach((line, i) => {
      const y = (i - (lines.length - 1) / 2) * lineHeight;
      ctx.strokeText(line, 0, y, maxLineWidth);
      ctx.fillText(line, 0, y, maxLineWidth);
    });
  }
  ctx.restore();
}
