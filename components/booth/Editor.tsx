"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Download, Frame as FrameIcon, Loader2, Palette, Pencil, RotateCcw, Share2, Smile, Sparkles, Trash2, Type, X,
} from "lucide-react";
import type { GradeId, PhotoLayout, Shot } from "@/lib/booth/types";
import { NO_EFFECTS, type EffectsState } from "@/lib/canvas/effects";
import { FRAMES, type Format, type FrameId } from "@/lib/canvas/frames";
import { GRADE_LIST } from "@/lib/canvas/grades";
import {
  EMOJIS, STICKERS, drawSticker, preloadStickers, stickerSize,
  type FontSet, type Sticker, type TextFont,
} from "@/lib/canvas/stickers";
import { canvasToBlob, composeStrip, layoutOf, loadFonts, type StripStamp } from "@/lib/canvas/strip";
import { CITY_NAMES, distanceBetween } from "@/lib/geo/cities";
import { cn } from "@/lib/utils";

interface EditorProps {
  shots: Shot[];
  initialFrame: FrameId;
  initialPhotoLayout: PhotoLayout;
  initialFormat: Format;
  initialGrade: GradeId;
  initialStrength: number;
  onClose: () => void;
  onRetake: () => void;
}

type Tab = "frame" | "filter" | "effects" | "stickers" | "text" | "draw";

const SCALE = 0.4;
const TABS: Array<{ id: Tab; label: string; icon: typeof Palette }> = [
  { id: "frame", label: "Frame", icon: FrameIcon },
  { id: "filter", label: "Filter", icon: Palette },
  { id: "effects", label: "Effects", icon: Sparkles },
  { id: "stickers", label: "Stickers", icon: Smile },
  { id: "text", label: "Text", icon: Type },
  { id: "draw", label: "Draw", icon: Pencil },
];

const inputCls =
  "focus-ring w-full rounded-xl border border-white/10 bg-white/[0.07] px-3.5 py-2.5 text-[15px] text-white placeholder:text-white/35";

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex justify-between text-[13px] font-medium text-white/80">
        {label}
        <span className="font-mono text-xs text-white/45">{Math.round(value * 100)}</span>
      </span>
      <input
        type="range" min={0} max={100} value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/20 accent-white"
      />
    </label>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <span className="text-[13px] font-medium text-white/80">{label}</span>
      <button
        role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className={cn("focus-ring relative h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-[#34C759]" : "bg-white/20")}
      >
        <motion.span
          className="absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow"
          animate={{ x: checked ? 20 : 0 }} transition={{ type: "spring", stiffness: 520, damping: 32 }}
        />
      </button>
    </div>
  );
}

function Swatch({ selected, swatch, label, onClick }: { selected: boolean; swatch: string; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-pressed={selected} className="focus-ring group flex flex-col items-center gap-1.5">
      <span
        className={cn("h-14 w-14 rounded-2xl ring-2 ring-offset-2 ring-offset-transparent transition-all", selected ? "ring-white" : "ring-white/15 group-hover:ring-white/40")}
        style={{ background: swatch }}
      />
      <span className={cn("max-w-[64px] truncate text-[11px]", selected ? "text-white" : "text-white/60")}>{label}</span>
    </button>
  );
}

function FrameSwatch({ selected, label, kind, onClick }: { selected: boolean; label: string; kind: string; onClick: () => void }) {
  const looks: Record<string, string> = {
    classic: "bg-[#f8f6ef]", noir: "bg-[#171719]", film: "bg-[#382719]",
    kraft: "bg-[#c7a17a]", blush: "bg-[#f3cbd2]", midnight: "bg-[#14203b]",
  };
  return (
    <button onClick={onClick} aria-pressed={selected} className="focus-ring group flex flex-col items-center gap-2">
      <span className={cn("relative block h-[76px] w-[58px] overflow-hidden rounded-[7px] p-[5px] shadow-[0_8px_20px_rgba(0,0,0,.22)] ring-2 ring-offset-2 ring-offset-[#0b0b0d] transition-all", looks[kind] ?? "bg-[#f8f6ef]", selected ? "ring-white" : "ring-white/15 group-hover:ring-white/45")}>
        <span className={cn("relative block h-[53px] overflow-hidden", kind === "blush" ? "rounded-[5px]" : "rounded-[2px]", kind === "noir" ? "bg-[#c7bfb2]" : kind === "midnight" ? "bg-[#6a7895]" : "bg-[#b78567]")}>
          <span className="absolute inset-0 bg-[radial-gradient(ellipse_at_55%_34%,rgba(255,222,177,.7),transparent_26%),linear-gradient(145deg,rgba(247,188,144,.35),rgba(38,32,41,.3))]" />
          <span className="absolute bottom-0 left-1/2 h-full w-px bg-white/25" />
        </span>
        {kind === "film" && <span className="absolute inset-y-1 left-1 flex flex-col justify-around">{[0, 1, 2].map((x) => <i key={x} className="h-1 w-1 rounded-[1px] bg-[#eee0c6]" />)}</span>}
        <span className={cn("absolute bottom-[5px] left-0 right-0 text-center font-serif text-[6px] italic", ["noir", "film", "midnight"].includes(kind) ? "text-white/75" : "text-[#453832]/75")}>the good days</span>
      </span>
      <span className={cn("max-w-[72px] truncate text-[11px]", selected ? "text-white" : "text-white/60")}>{label}</span>
    </button>
  );
}

const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** Corner positions of a (rotated) sticker box, in layout units. */
function corners(s: Sticker, fonts: FontSet) {
  const { w, h } = stickerSize(s, fonts);
  const c = Math.cos(s.rot), n = Math.sin(s.rot);
  const at = (dx: number, dy: number) => ({ x: s.x + dx * c - dy * n, y: s.y + dx * n + dy * c });
  return { w, h, tl: at(-w / 2, -h / 2), tr: at(w / 2, -h / 2), br: at(w / 2, h / 2), bl: at(-w / 2, h / 2) };
}

function inside(s: Sticker, fonts: FontSet, px: number, py: number) {
  const { w, h } = stickerSize(s, fonts);
  const dx = px - s.x, dy = py - s.y, c = Math.cos(s.rot), n = Math.sin(s.rot);
  const lx = dx * c + dy * n, ly = -dx * n + dy * c;
  return Math.abs(lx) <= w / 2 + 8 && Math.abs(ly) <= h / 2 + 8;
}

export function Editor({ shots, initialFrame, initialPhotoLayout, initialFormat, initialGrade, initialStrength, onClose, onRetake }: EditorProps) {
  const [tab, setTab] = useState<Tab>("frame");
  const [format, setFormat] = useState<Format>(initialFormat);
  const [photoLayout, setPhotoLayout] = useState<PhotoLayout>(initialPhotoLayout);
  const [frame, setFrame] = useState<FrameId>(initialFrame);
  const [grade, setGrade] = useState<GradeId>(initialGrade);
  const [strength, setStrength] = useState(initialStrength);
  const [fx, setFx] = useState<EffectsState>({ ...NO_EFFECTS });
  const [date] = useState(() => new Date());
  const [note, setNote] = useState("");
  const [showDate, setShowDate] = useState(true);
  const [badgeOn, setBadgeOn] = useState(false);
  const [cityA, setCityA] = useState("");
  const [cityB, setCityB] = useState("");
  const [kmManual, setKmManual] = useState("");
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [fonts, setFonts] = useState<FontSet | null>(null);
  const [textValue, setTextValue] = useState("");
  const [textFont, setTextFont] = useState<TextFont>("script");
  const [textColor, setTextColor] = useState("#ffffff");
  const [drawColor, setDrawColor] = useState("#ffffff");
  const [drawMode, setDrawMode] = useState(false);
  const [draftPoints, setDraftPoints] = useState<Array<{ x: number; y: number }>>([]);
  const drawing = useRef(false);
  const [busy, setBusy] = useState<"download" | "share" | null>(null);
  const [baseVersion, setBaseVersion] = useState(0);
  const [canShare, setCanShare] = useState(false);

  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<null | {
    mode: "move" | "handle" | "pinch"; uid: string; sx: number; sy: number; orig: Sticker; d0: number; a0: number;
  }>(null);

  const autoKm = useMemo(() => distanceBetween(cityA, cityB), [cityA, cityB]);
  const manual = Number(kmManual.replace(/[^\d]/g, ""));
  const km = autoKm ?? (manual > 0 ? manual : null);
  const stamp: StripStamp = useMemo(
    () => ({ showDate, date, note, badge: { enabled: badgeOn, cityA, cityB, km } }),
    [showDate, date, note, badgeOn, cityA, cityB, km],
  );
  const layout = useMemo(() => layoutOf(format, shots.length, photoLayout), [format, shots.length, photoLayout]);
  const ratio = layout.width / layout.height;
  const draftTextSticker = useMemo<Sticker | null>(() => {
    const text = textValue.trim();
    if (!text) return null;
    const firstPhoto = layout.rects[0];
    return {
      uid: "draft-text-preview",
      kind: "text",
      ref: text,
      x: firstPhoto.x + firstPhoto.w / 2,
      y: firstPhoto.y + firstPhoto.h * 0.68,
      w: 120,
      rot: 0,
      font: textFont,
      color: textColor,
    };
  }, [textValue, layout, textFont, textColor]);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && "share" in navigator);
    void loadFonts().then(setFonts);
    void preloadStickers().then(() => setBaseVersion((v) => v + 1));
  }, []);

  // Base composition (photos, grade, frame, effects, stamp) at preview scale.
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      const c = await composeStrip({ shots, format, photoLayout, frame, grade, strength, effects: fx, stamp, scale: SCALE });
      if (cancelled) return;
      baseRef.current = c;
      setBaseVersion((v) => v + 1);
    }, baseRef.current ? 90 : 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [shots, format, photoLayout, frame, grade, strength, fx, stamp]);

  const ready = baseVersion > 0 && !!baseRef.current;

  // Overlay: stickers + selection on top of the cached base.
  useEffect(() => {
    const base = baseRef.current, cv = canvasRef.current;
    if (!base || !cv || !fonts) return;
    if (cv.width !== base.width || cv.height !== base.height) {
      cv.width = base.width;
      cv.height = base.height;
    }
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(base, 0, 0);
    ctx.save();
    ctx.scale(SCALE, SCALE);
    for (const s of stickers) drawSticker(ctx, s, fonts);
    if (draftTextSticker) drawSticker(ctx, draftTextSticker, fonts);
    if (draftPoints.length > 1) {
      ctx.beginPath();
      ctx.moveTo(draftPoints[0].x, draftPoints[0].y);
      for (const point of draftPoints.slice(1)) ctx.lineTo(point.x, point.y);
      ctx.strokeStyle = drawColor;
      ctx.lineWidth = 22;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    const sel = stickers.find((s) => s.uid === selected);
    if (sel) {
      const c = corners(sel, fonts);
      const u = 1 / SCALE;
      ctx.strokeStyle = "#ffffff";
      ctx.shadowColor = "rgba(0,0,0,.5)";
      ctx.shadowBlur = 6 * u;
      ctx.lineWidth = 2.5 * u;
      ctx.setLineDash([8 * u, 6 * u]);
      ctx.beginPath();
      ctx.moveTo(c.tl.x, c.tl.y);
      ctx.lineTo(c.tr.x, c.tr.y);
      ctx.lineTo(c.br.x, c.br.y);
      ctx.lineTo(c.bl.x, c.bl.y);
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
      for (const [p, color] of [[c.br, "#ffffff"], [c.tl, "#ff453a"]] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 11 * u, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.2 * u;
      ctx.beginPath();
      ctx.moveTo(c.tl.x - 4.5 * u, c.tl.y - 4.5 * u);
      ctx.lineTo(c.tl.x + 4.5 * u, c.tl.y + 4.5 * u);
      ctx.moveTo(c.tl.x + 4.5 * u, c.tl.y - 4.5 * u);
      ctx.lineTo(c.tl.x - 4.5 * u, c.tl.y + 4.5 * u);
      ctx.stroke();
    }
    ctx.restore();
  }, [baseVersion, stickers, draftTextSticker, selected, fonts, ready, draftPoints, drawColor]);

  const addSticker = useCallback(
    (partial: Omit<Sticker, "uid" | "x" | "y" | "rot">) => {
      const uid = crypto.randomUUID().slice(0, 8);
      const st: Sticker = {
        uid, x: layout.width / 2 + (Math.random() - 0.5) * 220,
        y: layout.height * 0.32 + (Math.random() - 0.5) * 260, rot: (Math.random() - 0.5) * 0.3, ...partial,
      };
      setStickers((p) => [...p, st]);
      setSelected(uid);
    },
    [layout],
  );

  const removeSelected = useCallback(() => {
    setStickers((p) => p.filter((s) => s.uid !== selected));
    setSelected(null);
  }, [selected]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === "Escape") onClose();
      if ((e.key === "Delete" || e.key === "Backspace") && selected && tag !== "INPUT" && tag !== "TEXTAREA") removeSelected();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, selected, removeSelected]);

  // ---- sticker pointer interaction -----------------------------------
  const toLayout = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * layout.width, y: ((e.clientY - r.top) / r.height) * layout.height, k: layout.width / r.width };
  };
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!fonts) return;
    canvasRef.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = toLayout(e);
    if (drawMode) {
      e.preventDefault();
      drawing.current = true;
      setSelected(null);
      setDraftPoints([{ x: p.x, y: p.y }]);
      return;
    }
    const sel = stickers.find((s) => s.uid === selected);

    if (pointers.current.size === 2 && sel) {
      const [a, b] = [...pointers.current.values()];
      drag.current = {
        mode: "pinch", uid: sel.uid, sx: 0, sy: 0, orig: { ...sel },
        d0: Math.hypot(a.x - b.x, a.y - b.y), a0: Math.atan2(b.y - a.y, b.x - a.x),
      };
      return;
    }
    if (sel) {
      const c = corners(sel, fonts);
      const r = 20 * p.k;
      if (dist(p, c.tl) < r) return removeSelected();
      if (dist(p, c.br) < r) {
        drag.current = {
          mode: "handle", uid: sel.uid, sx: p.x, sy: p.y, orig: { ...sel },
          d0: dist(p, sel), a0: Math.atan2(p.y - sel.y, p.x - sel.x),
        };
        return;
      }
    }
    for (let i = stickers.length - 1; i >= 0; i--) {
      const s = stickers[i];
      if (inside(s, fonts, p.x, p.y)) {
        setSelected(s.uid);
        setStickers((prev) => [...prev.filter((x) => x.uid !== s.uid), s]);
        drag.current = { mode: "move", uid: s.uid, sx: p.x, sy: p.y, orig: { ...s }, d0: 0, a0: 0 };
        return;
      }
    }
    setSelected(null);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drawing.current) {
      const p = toLayout(e);
      setDraftPoints((points) => [...points, { x: p.x, y: p.y }]);
      return;
    }
    const d = drag.current;
    if (!d) return;
    const p = toLayout(e);
    let patch: Partial<Sticker> = {};
    if (d.mode === "move") {
      patch = { x: d.orig.x + (p.x - d.sx), y: d.orig.y + (p.y - d.sy) };
    } else if (d.mode === "handle") {
      const scale = dist(p, d.orig) / Math.max(d.d0, 1);
      patch = { w: Math.min(2400, Math.max(40, d.orig.w * scale)), rot: d.orig.rot + (Math.atan2(p.y - d.orig.y, p.x - d.orig.x) - d.a0) };
    } else if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      patch = {
        w: Math.min(2400, Math.max(40, d.orig.w * (Math.hypot(a.x - b.x, a.y - b.y) / Math.max(d.d0, 1)))),
        rot: d.orig.rot + (Math.atan2(b.y - a.y, b.x - a.x) - d.a0),
      };
    }
    setStickers((prev) => prev.map((s) => (s.uid === d.uid ? { ...s, ...patch } : s)));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (drawing.current) {
      drawing.current = false;
      const points = draftPoints;
      setDraftPoints([]);
      if (points.length > 1) {
        const minX = Math.min(...points.map((point) => point.x));
        const maxX = Math.max(...points.map((point) => point.x));
        const minY = Math.min(...points.map((point) => point.y));
        const maxY = Math.max(...points.map((point) => point.y));
        const boxW = Math.max(40, maxX - minX, (maxY - minY) * 1.2);
        const boxH = Math.max(40, maxY - minY, (maxX - minX) / 4);
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        const uid = crypto.randomUUID().slice(0, 8);
        const stroke: Sticker = {
          uid, kind: "drawing", ref: "", x: centerX, y: centerY, w: boxW,
          aspect: boxW / boxH, rot: 0, color: drawColor,
          points: points.map((point) => ({ x: (point.x - centerX) / boxW, y: (point.y - centerY) / boxH })),
        };
        setStickers((current) => [...current, stroke]);
        setSelected(uid);
      }
      return;
    }
    if (pointers.current.size < 2 || drag.current?.mode !== "pinch") drag.current = null;
  };

  // ---- export ---------------------------------------------------------
  const fileName = () => {
    const p = (n: number) => String(n).padStart(2, "0");
    return `duo-booth-${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}.png`;
  };
  const renderFull = () => {
    const maxDimension = Math.max(layout.width, layout.height);
    const exportScale = Math.min(1, 4096 / maxDimension);
    const exportStickers = draftTextSticker ? [...stickers, draftTextSticker] : stickers;
    return composeStrip({ shots, format, photoLayout, frame, grade, strength, effects: fx, stamp, stickers: exportStickers, scale: exportScale }).then((c) => canvasToBlob(c));
  };

  const download = async () => {
    setBusy("download");
    try {
      const blob = await renderFull();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    setBusy("share");
    try {
      const blob = await renderFull();
      const file = new File([blob], fileName(), { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Duo Booth", text: note.trim() || "Our Duo Booth photos" });
      } else {
        await download();
      }
    } catch (e) {
      if ((e as { name?: string }).name !== "AbortError") console.error(e);
    } finally {
      setBusy(null);
    }
  };

  const setFxKey = <K extends keyof EffectsState>(k: K, v: EffectsState[K]) => setFx((p) => ({ ...p, [k]: v }));
  const selectedSticker = stickers.find((s) => s.uid === selected);

  return (
    <motion.div
      role="dialog" aria-modal="true" aria-label="Edit your photos"
      className="fixed inset-0 z-50 h-dvh overflow-hidden bg-[#0b0b0d]"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
    >
      <button
        onClick={onClose} aria-label="Close"
        className="glass-chip focus-ring fixed right-4 top-[max(env(safe-area-inset-top),16px)] z-30 grid h-10 w-10 place-items-center"
      >
        <X className="h-5 w-5" aria-hidden />
      </button>

      <div className="mx-auto grid h-full min-h-0 max-w-6xl grid-rows-[38dvh_minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_400px] md:grid-rows-1">
        {/* Preview, coming out of the booth slot */}
        <div className="relative z-20 flex min-h-0 items-center justify-center overflow-hidden bg-[#0b0b0d]/90 px-4 pb-2 pt-10 backdrop-blur-xl md:px-8 md:py-10">
          <div
            className="relative overflow-hidden [--pv-h:32dvh] md:[--pv-h:min(80dvh,900px)]"
            style={{ aspectRatio: `${layout.width} / ${layout.height}`, width: `min(100%, calc(var(--pv-h) * ${ratio}))` }}
          >
            {ready && (
              <motion.canvas
                ref={canvasRef}
                className={cn("absolute inset-0 h-full w-full touch-none select-none rounded-[3px] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.9)]", drawMode && "cursor-crosshair")}
                initial={{ y: "-101%" }} animate={{ y: 0 }}
                transition={{ duration: 2.4, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
                onPointerDown={onPointerDown} onPointerMove={onPointerMove}
                onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
              />
            )}
            {!ready && <div className="absolute inset-0 grid place-items-center"><Loader2 className="h-6 w-6 animate-spin text-white/50" aria-hidden /></div>}
            <div aria-hidden className="pointer-events-none absolute inset-x-[-6px] top-0 z-10 h-2.5 rounded-b-full bg-black shadow-[0_6px_14px_rgba(0,0,0,0.6)]" />
          </div>
        </div>

        {/* Controls */}
        <div className="flex min-h-0 flex-col gap-3 overflow-hidden px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 text-white md:gap-5 md:px-0 md:py-10 md:pr-8">
          <div className="shrink-0 border-b border-white/10 pb-3 pr-12 md:pb-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f39b78]">The finishing room</p>
            <h1 className="mt-1.5 text-[22px] font-semibold tracking-[-0.04em]">Make it feel like yours</h1>
            <p className="mt-1 text-[12px] text-white/45">Every change previews on your photo. Nothing is saved until you download.</p>
          </div>
          <div role="tablist" aria-label="Editor sections" className="no-scrollbar -mx-1 flex shrink-0 gap-1 overflow-x-auto overscroll-x-contain px-1 md:mx-0 md:grid md:grid-cols-3 md:gap-2 md:overflow-visible md:px-0">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); if (id !== "draw") setDrawMode(false); }}
                className={cn(
                  "focus-ring relative flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors md:justify-center md:px-2",
                  tab === id ? "text-charcoal" : "text-white/70 hover:text-white",
                )}
              >
                {tab === id && <motion.span layoutId="ed-tab" className="absolute inset-0 rounded-full bg-white" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <Icon className="relative h-4 w-4" aria-hidden />
                <span className="relative">{label}</span>
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
            {tab === "frame" && (
              <div className="flex flex-col gap-5">
                <section className="flex flex-col gap-2">
                  <h3 className="text-xs font-medium text-white/55">How the two sides meet</h3>
                  <div role="radiogroup" aria-label="Photo composition" className="grid grid-cols-2 gap-2">
                    {([["side-by-side", "Side by side"], ["stacked", "Top and bottom"]] as const).map(([id, label]) => (
                      <button key={id} role="radio" aria-checked={photoLayout === id} onClick={() => setPhotoLayout(id)} className={cn("focus-ring min-h-11 rounded-xl px-2 py-2 text-[12px] font-medium transition-colors", photoLayout === id ? "bg-white text-charcoal" : "bg-white/10 text-white/70 hover:bg-white/15")}>{label}</button>
                    ))}
                  </div>
                </section>
                <div role="radiogroup" aria-label="Print layout" className="grid grid-cols-3 gap-2">
                  {([["strip", "Photo strip"], ["grid", "Contact grid"], ["scrapbook", "Scrapbook"]] as const).map(([id, label]) => (
                    <button
                      key={id} role="radio" aria-checked={format === id} onClick={() => setFormat(id)}
                      className={cn("focus-ring min-h-11 rounded-xl px-2 py-2 text-[11px] font-medium leading-tight transition-colors", format === id ? "bg-white text-charcoal" : "bg-white/10 text-white/70 hover:bg-white/15")}
                    >
                      {id === "strip" ? "Film roll" : id === "scrapbook" ? "Poster" : label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-y-4">
                  {FRAMES.map((f) => (
                    <FrameSwatch key={f.id} selected={frame === f.id} kind={f.id} label={f.label} onClick={() => setFrame(f.id)} />
                  ))}
                </div>
                <p className="text-[11px] leading-relaxed text-white/45">Tap a print to try it. Your photo stays sharp while the frame updates.</p>
              </div>
            )}

            {tab === "filter" && (
              <div className="flex flex-col gap-5">
                <div className="grid grid-cols-4 gap-y-4">
                  {GRADE_LIST.map((g) => (
                    <Swatch key={g.id} selected={grade === g.id} swatch={g.swatch} label={g.label} onClick={() => setGrade(g.id)} />
                  ))}
                </div>
                <Slider label="Strength" value={strength} onChange={setStrength} />
              </div>
            )}

            {tab === "effects" && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-medium text-white/55">Quick looks</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { name: "Soft flash", value: { leak: 0.12, glow: 0.28, grain: 0.08, dust: 0, vignette: 0.1, date: false } },
                      { name: "Golden hour", value: { leak: 0.42, glow: 0.22, grain: 0.16, dust: 0.03, vignette: 0.14, date: false } },
                      { name: "Keepsake", value: { leak: 0.08, glow: 0.08, grain: 0.12, dust: 0.08, vignette: 0.2, date: true } },
                    ] as const).map((preset) => (
                      <button key={preset.name} onClick={() => setFx({ ...preset.value })} className="focus-ring rounded-xl border border-white/10 bg-gradient-to-br from-[#eac6a4]/20 via-white/[0.04] to-[#42354b]/30 px-2.5 py-3 text-left text-[11px] font-medium transition hover:border-white/30 hover:bg-white/10">{preset.name}</button>
                    ))}
                  </div>
                </div>
                <Slider label="Light leak" value={fx.leak} onChange={(v) => setFxKey("leak", v)} />
                <Slider label="Soft glow" value={fx.glow} onChange={(v) => setFxKey("glow", v)} />
                <Slider label="Film grain" value={fx.grain} onChange={(v) => setFxKey("grain", v)} />
                <Slider label="Dust and scratches" value={fx.dust} onChange={(v) => setFxKey("dust", v)} />
                <Slider label="Vignette" value={fx.vignette} onChange={(v) => setFxKey("vignette", v)} />
                <Switch checked={fx.date} onChange={(v) => setFxKey("date", v)} label="Film date stamp" />
              </div>
            )}

            {tab === "stickers" && (
              <div className="flex flex-col gap-5">
                <div className="grid grid-cols-4 gap-2.5">
                  {STICKERS.map((s) => (
                    <button
                      key={s.id} title={s.label}
                      onClick={() => addSticker({ kind: "art", ref: s.id, w: s.aspect > 2 ? 560 : 330 })}
                      className="focus-ring grid aspect-square place-items-center rounded-2xl bg-white/[0.07] p-2 transition-colors hover:bg-white/[0.14]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={svgUrl(s.svg)} alt={s.label} className="max-h-full max-w-full object-contain" draggable={false} />
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {EMOJIS.map((e) => (
                    <button
                      key={e} aria-label={`Add ${e}`} onClick={() => addSticker({ kind: "emoji", ref: e, w: 200 })}
                      className="focus-ring grid aspect-square place-items-center rounded-xl bg-white/[0.07] text-2xl transition-colors hover:bg-white/[0.14]"
                    >
                      {e}
                    </button>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-white/45">
                  Add as many stickers as you like. Drag to move. Pull the corner handle to resize and rotate, or pinch with two fingers.
                </p>
                {selectedSticker && (
                  <div className="flex gap-2">
                    <button onClick={() => setStickers((p) => p.map((s) => (s.uid === selected ? { ...s, flip: !s.flip } : s)))} className="glass-chip focus-ring flex-1 px-3 py-2 text-[13px] font-medium">
                      Flip
                    </button>
                    <button onClick={removeSelected} className="glass-chip focus-ring flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-medium">
                      <Trash2 className="h-4 w-4" aria-hidden /> Remove
                    </button>
                  </div>
                )}
              </div>
            )}

            {tab === "text" && (
              <div className="flex flex-col gap-5">
                <section className="flex flex-col gap-3">
                  <h3 className="text-xs font-medium text-white/55">Footer</h3>
                  <input value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} placeholder="Until next time" aria-label="Note" className={inputCls} />
                  <Switch checked={showDate} onChange={setShowDate} label="Date and time" />
                  <Switch checked={badgeOn} onChange={setBadgeOn} label="Distance badge" />
                  {badgeOn && (
                    <div className="flex flex-col gap-2.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <input list="duo-cities" value={cityA} onChange={(e) => setCityA(e.target.value)} placeholder="Your city" aria-label="Your city" className={inputCls} />
                        <input list="duo-cities" value={cityB} onChange={(e) => setCityB(e.target.value)} placeholder="Their city" aria-label="Their city" className={inputCls} />
                        <datalist id="duo-cities">{CITY_NAMES.map((c) => <option key={c} value={c} />)}</datalist>
                      </div>
                      {autoKm ? (
                        <p className="font-mono text-xs text-white/55">{autoKm.toLocaleString("en-US")} km apart, worked out for you</p>
                      ) : (
                        <input inputMode="numeric" value={kmManual} onChange={(e) => setKmManual(e.target.value)} placeholder="Distance in km (optional)" aria-label="Distance in kilometres" className={inputCls} />
                      )}
                    </div>
                  )}
                </section>

                <section className="flex flex-col gap-3">
                  <h3 className="text-xs font-medium text-white/55">Text on the photos</h3>
                  <textarea value={textValue} maxLength={240} rows={3} onChange={(e) => setTextValue(e.target.value)} placeholder="Write a note, inside joke, or message..." aria-label="Photo text" className={cn(inputCls, "resize-y leading-relaxed")} />
                  <p className="text-[11px] text-white/40">Up to 240 characters. The preview updates as you type; line breaks are kept on the print.</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {(["script", "serif", "sans", "mono"] as const).map((f) => (
                      <button
                        key={f} onClick={() => setTextFont(f)} aria-pressed={textFont === f}
                        className={cn("focus-ring rounded-full px-3.5 py-1.5 text-[13px] capitalize transition-colors", textFont === f ? "bg-white text-charcoal" : "bg-white/10 text-white/75")}
                      >
                        {f}
                      </button>
                    ))}
                    {["#ffffff", "#111113", "#ff5f8a", "#ffd166"].map((c) => (
                      <button
                        key={c} aria-label={`Text color ${c}`} onClick={() => setTextColor(c)}
                        className={cn("focus-ring h-7 w-7 rounded-full ring-2 ring-offset-2 ring-offset-[#0b0b0d]", textColor === c ? "ring-white" : "ring-white/20")}
                        style={{ background: c }}
                      />
                    ))}
                    <label className="flex items-center gap-2 text-[11px] text-white/55">Custom <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} aria-label="Custom text color" className="h-7 w-8 cursor-pointer rounded-md border border-white/10 bg-transparent p-0.5" /></label>
                  </div>
                  <button
                    disabled={!textValue.trim()}
                    onClick={() => {
                      if (!draftTextSticker) return;
                      const uid = crypto.randomUUID().slice(0, 8);
                      setStickers((current) => [...current, { ...draftTextSticker, uid }]);
                      setSelected(uid);
                      setTextValue("");
                    }}
                    className="focus-ring rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-charcoal disabled:opacity-40"
                  >
                    Add to photos
                  </button>
                </section>
              </div>
            )}

            {tab === "draw" && (
              <div className="flex flex-col gap-5">
                <section className="flex flex-col gap-3">
                  <h3 className="text-xs font-medium text-white/55">Draw on your print</h3>
                  <p className="text-[12px] leading-relaxed text-white/55">Sketch a heart, add an underline, or leave a handwritten note. Your strokes become part of the downloaded image.</p>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-xs text-white/70">Ink <input type="color" value={drawColor} onChange={(e) => setDrawColor(e.target.value)} className="h-9 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent p-1" /></label>
                    <button onClick={() => { setDrawMode((mode) => !mode); setSelected(null); }} aria-pressed={drawMode} className={cn("focus-ring rounded-full px-4 py-2.5 text-[13px] font-semibold transition", drawMode ? "bg-[#f39b78] text-charcoal" : "bg-white text-charcoal")}>{drawMode ? "Done drawing" : "Start drawing"}</button>
                    {stickers.some((sticker) => sticker.kind === "drawing") && <button onClick={() => setStickers((current) => current.filter((sticker) => sticker.kind !== "drawing"))} className="glass-chip focus-ring rounded-full px-4 py-2.5 text-[13px]">Clear drawings</button>}
                  </div>
                  {drawMode && <p role="status" className="rounded-xl bg-white/10 px-3 py-2 text-xs text-white/70">Draw directly on the photo preview. Turn drawing off to move and resize your marks.</p>}
                </section>
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-t border-white/10 pt-3 md:gap-2.5 md:pt-5">
            <button
              onClick={download} disabled={!!busy || !ready}
              className="focus-ring flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3.5 text-[15px] font-semibold text-charcoal transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              {busy === "download" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
              Download PNG
            </button>
            <p className="text-center font-mono text-[10px] tracking-wide text-white/40">
              PNG · {layout.width.toLocaleString()} × {layout.height.toLocaleString()} px · detail depends on your camera
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {canShare && (
                <button onClick={share} disabled={!!busy || !ready} className="glass-chip focus-ring flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium disabled:opacity-60">
                  {busy === "share" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Share2 className="h-4 w-4" aria-hidden />}
                  Share
                </button>
              )}
              <button onClick={onRetake} className={cn("glass-chip focus-ring flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium", !canShare && "col-span-2")}>
                <RotateCcw className="h-4 w-4" aria-hidden /> Retake
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
