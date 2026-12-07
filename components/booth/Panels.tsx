"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { BACKDROPS, type BackdropDef } from "@/lib/canvas/backdrops";
import { FRAMES } from "@/lib/canvas/frames";
import { GRADE_LIST } from "@/lib/canvas/grades";
import { SHOT_COUNT_OPTIONS, TIMER_OPTIONS } from "@/lib/booth/config";
import type { BoothSettings, LayoutMode, ViewfinderStyle } from "@/lib/booth/types";
import type { SegStatus } from "@/lib/canvas/pipeline";
import { cn } from "@/lib/utils";

export type PanelId = "frame" | "backdrop" | "filter" | "camera";

const row = "no-scrollbar -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-medium text-white/55">{title}</h3>
      {children}
    </section>
  );
}

function Seg<T extends string | number>({
  value, options, onChange, label,
}: {
  value: T;
  options: Array<{ id: T; label: string; disabled?: boolean }>;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-black/25 p-1">
      {options.map((o) => (
        <button
          key={String(o.id)}
          role="radio"
          aria-checked={o.id === value}
          disabled={o.disabled}
          onClick={() => onChange(o.id)}
          className={cn(
            "focus-ring relative flex-1 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors",
            o.id === value ? "text-charcoal" : "text-white/70",
            o.disabled && "opacity-40",
          )}
        >
          {o.id === value && (
            <motion.span
              layoutId={`seg-${label}`}
              className="absolute inset-0 rounded-full bg-white"
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
            />
          )}
          <span className="relative whitespace-nowrap">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

function Tile({
  selected, onClick, swatch, label,
}: { selected: boolean; onClick: () => void; swatch: string; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className="focus-ring group flex w-[78px] shrink-0 flex-col items-center gap-2"
    >
      <span
        className={cn(
          "relative h-[68px] w-full overflow-hidden rounded-[18px] border border-white/15 shadow-[0_5px_14px_rgba(0,0,0,.18)] transition-all group-hover:-translate-y-0.5",
          selected ? "ring-2 ring-white ring-offset-2 ring-offset-[#111113]" : "group-hover:border-white/40",
        )}
        style={{ background: swatch }}
      >
        <span aria-hidden className="absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-black/25" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/30 to-transparent" />
        {selected && <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-white text-charcoal shadow"><Check className="h-3 w-3" aria-hidden /></span>}
      </span>
      <span className={cn("w-full truncate text-center text-[11px] font-medium", selected ? "text-white" : "text-white/65")}>
        {label}
      </span>
    </button>
  );
}

function tiles(list: BackdropDef[], value: string, onPick: (id: string) => void) {
  return list.map((b) => (
    <Tile key={b.id} selected={b.id === value} onClick={() => onPick(b.id)} swatch={b.swatch} label={b.label} />
  ));
}

export function BackdropPanel({
  settings, duo, segStatus, onChange,
}: {
  settings: BoothSettings;
  duo: boolean;
  segStatus: SegStatus;
  onChange: (p: Partial<BoothSettings>) => void;
}) {
  const [collection, setCollection] = useState<"room" | "colors" | "scenes">("room");
  const room = BACKDROPS.filter((b) => b.kind === "camera" || b.kind === "blur");
  const colors = BACKDROPS.filter((b) => b.kind === "color");
  const scenes = BACKDROPS.filter((b) => b.kind === "scene");
  const pick = (id: string) => onChange({ backdrop: id });

  return (
    <div className="flex flex-col gap-4">
      {duo && (
        <Section title="Layout">
          <Seg<LayoutMode>
            label="layout"
            value={settings.layout}
            onChange={(layout) => onChange({ layout })}
            options={[
              { id: "split", label: "Split screen" },
              { id: "same", label: "Same booth" },
            ]}
          />
          <p className="text-xs leading-relaxed text-white/45">
            {settings.layout === "same"
              ? "You both stand in one scene. Pick a scene below; it continues across both halves."
              : "Each of you keeps your own half. Keep your room or pick a background."}
          </p>
        </Section>
      )}

      <div role="tablist" aria-label="Backdrop collections" className="grid grid-cols-3 rounded-2xl border border-white/10 bg-black/20 p-1">
        {([ ["room", "My space"], ["colors", "Colors"], ["scenes", "Scenes"] ] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={collection === id} onClick={() => setCollection(id)} className={cn("focus-ring min-h-11 rounded-xl px-2 text-[12px] font-medium transition-colors", collection === id ? "bg-white text-charcoal shadow-sm" : "text-white/60 hover:text-white")}>{label}</button>
        ))}
      </div>
      {collection === "room" && <Section title="Camera and room"><div className={row}>{tiles(room, settings.backdrop, pick)}</div></Section>}
      {collection === "colors" && <Section title="Studio colors"><div className={row}>{tiles(colors, settings.backdrop, pick)}</div></Section>}
      {collection === "scenes" && <Section title="Photo booth scenes"><div className={row}>{tiles(scenes, settings.backdrop, pick)}</div></Section>}

      {segStatus === "loading" && (
        <p className="flex items-center gap-2 text-xs text-white/55">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Loading the cutout model, your room stays visible until it&apos;s ready.
        </p>
      )}
      {segStatus === "failed" && (
        <p className="text-xs text-amber-200/90">
          Background cutout isn&apos;t available on this device or connection, so your own room is shown.
        </p>
      )}
    </div>
  );
}

export function FilterPanel({
  settings, onChange,
}: { settings: BoothSettings; onChange: (p: Partial<BoothSettings>) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <Section title="Film look">
        <div className={row}>
          {GRADE_LIST.map((g) => (
            <Tile
              key={g.id}
              selected={g.id === settings.grade}
              onClick={() => onChange({ grade: g.id })}
              swatch={g.swatch}
              label={g.label}
            />
          ))}
        </div>
      </Section>
      <Section title={`Strength ${Math.round(settings.strength * 100)}%`}>
        <input
          type="range" min={0} max={100} value={Math.round(settings.strength * 100)}
          onChange={(e) => onChange({ strength: Number(e.target.value) / 100 })}
          aria-label="Filter strength"
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/20 accent-white"
        />
      </Section>
    </div>
  );
}

export function FramePanel({
  settings, onChange, solo, soloMode, onSoloMode,
}: {
  settings: BoothSettings;
  onChange: (p: Partial<BoothSettings>) => void;
  solo: boolean;
  soloMode: "single" | "mirror" | "sequential";
  onSoloMode: (mode: "single" | "mirror" | "sequential") => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {solo && (
        <Section title="Solo capture style">
          <div className="grid grid-cols-3 gap-2">
            {([
              ["single", "One portrait", "One camera take per moment"],
              ["mirror", "Twin print", "Repeat your pose on both sides"],
              ["sequential", "Two takes", "Pose once on each side"],
            ] as const).map(([id, title, detail]) => (
              <button key={id} onClick={() => onSoloMode(id)} aria-pressed={soloMode === id} className={`focus-ring rounded-xl border px-3 py-2.5 text-left transition ${soloMode === id ? "border-white/60 bg-white/15" : "border-white/10 bg-white/[0.04] hover:bg-white/10"}`}>
                <span className="block text-[12px] font-semibold text-white">{title}</span>
                <span className="mt-1 block text-[10px] leading-snug text-white/50">{detail}</span>
              </button>
            ))}
          </div>
          {soloMode === "sequential" && <p className="text-[11px] text-[#f3c49b]">The first set counts down on side one, then automatically starts the next set on side two.</p>}
        </Section>
      )}
      <Section title={`Moments per side · ${settings.shotCount}`}>
        <div className={row} role="radiogroup" aria-label="Number of moments">
          {SHOT_COUNT_OPTIONS.map((count) => (
            <button key={count} role="radio" aria-checked={settings.shotCount === count} onClick={() => onChange({ shotCount: count })} className={`focus-ring grid h-10 min-w-10 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${settings.shotCount === count ? "bg-white text-charcoal" : "bg-black/20 text-white/70 hover:bg-white/10"}`}>{count}</button>
          ))}
        </div>
        {solo && soloMode === "sequential" && <p className="text-[11px] text-white/45">You&apos;ll take {settings.shotCount * 2} photos total, with time to move between sides.</p>}
      </Section>
      <Section title="People in the finished frame">
        <div className="grid grid-cols-2 gap-2">
          {([ ["side-by-side", "Side by side"], ["stacked", "Top and bottom"] ] as const).map(([id, label]) => (
            <button key={id} onClick={() => onChange({ photoLayout: id })} aria-pressed={settings.photoLayout === id} className={`focus-ring rounded-full px-3.5 py-2 text-[12px] font-medium transition ${settings.photoLayout === id ? "bg-white text-charcoal" : "bg-black/20 text-white/70 hover:bg-white/10"}`}>{label}</button>
          ))}
        </div>
      </Section>
      <Section title="Print layout for these photos">
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Print layout">
          {([["strip", "Film roll"], ["grid", "Contact grid"], ["scrapbook", "Poster"]] as const).map(([id, label]) => (
            <button key={id} role="radio" aria-checked={settings.printFormat === id} onClick={() => onChange({ printFormat: id })} className={`focus-ring min-h-11 rounded-xl px-2 py-2 text-[11px] font-medium transition ${settings.printFormat === id ? "bg-white text-charcoal" : "bg-black/20 text-white/70 hover:bg-white/10"}`}>
              {label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="Choose your print before the countdown">
        <div className={row}>
          {FRAMES.map((frame) => (
            <button key={frame.id} onClick={() => onChange({ frame: frame.id })} aria-pressed={settings.frame === frame.id} className="focus-ring group flex w-[72px] shrink-0 flex-col items-center gap-2">
              <span className={`relative block h-[70px] w-[54px] overflow-hidden rounded-[5px] p-[5px] shadow-lg ring-2 ring-offset-2 ring-offset-transparent transition ${settings.frame === frame.id ? "ring-white" : "ring-white/15 group-hover:ring-white/50"}`} style={{ background: frame.swatch }}>
                <span className="relative block h-[50px] overflow-hidden rounded-[2px] bg-[radial-gradient(ellipse_at_50%_35%,#f0c39e,#a56551_48%,#25232b)]">
                  <span className="absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-black/40" />
                  <span className="absolute bottom-0 left-1/2 h-full w-px bg-white/25" />
                </span>
                <span className="absolute bottom-[5px] left-0 right-0 text-center font-serif text-[6px] italic" style={{ color: frame.ink }}>our moment</span>
                {frame.id === "film" && <span className="absolute inset-y-1 left-1 flex flex-col justify-around">{[0, 1, 2].map((i) => <i key={i} className="h-1 w-1 rounded-[1px] bg-[#f3e4c6]" />)}</span>}
              </span>
              <span className="max-w-full truncate text-[11px] text-white/75">{frame.label}</span>
            </button>
          ))}
        </div>
      </Section>
      <p className="text-xs leading-relaxed text-white/45">The selected frame is shown around your live preview and applied to the finished photo strip.</p>
    </div>
  );
}

const VF_STYLES: Array<{ id: ViewfinderStyle; label: string }> = [
  { id: "clean", label: "Clean" },
  { id: "camcorder", label: "Camcorder" },
  { id: "film", label: "35mm" },
  { id: "polaroid", label: "Instant" },
];

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch" aria-checked={on} onClick={() => onChange(!on)}
      className="focus-ring flex items-center justify-between gap-4 rounded-xl bg-black/20 px-3.5 py-2.5 text-left text-[13px] font-medium"
    >
      {label}
      <span className={cn("relative h-6 w-10 rounded-full transition-colors", on ? "bg-[#34C759]" : "bg-white/20")}>
        <motion.span
          className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow"
          animate={{ x: on ? 16 : 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 32 }}
        />
      </span>
    </button>
  );
}

export function CameraPanel({
  settings, onChange, vfStyle, onVfStyle, mirror, onMirror, grid, onGrid,
}: {
  settings: BoothSettings;
  onChange: (p: Partial<BoothSettings>) => void;
  vfStyle: ViewfinderStyle;
  onVfStyle: (s: ViewfinderStyle) => void;
  mirror: boolean;
  onMirror: (v: boolean) => void;
  grid: boolean;
  onGrid: (v: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Section title="Viewfinder style">
        <Seg<ViewfinderStyle> label="viewfinder" value={vfStyle} onChange={onVfStyle} options={VF_STYLES} />
      </Section>
      <Section title="Countdown">
        <Seg<number>
          label="timer" value={settings.timer} onChange={(timer) => onChange({ timer })}
          options={TIMER_OPTIONS.map((t) => ({ id: t, label: `${t} seconds` }))}
        />
      </Section>
      <div className="grid gap-2 sm:grid-cols-2">
        <Toggle on={mirror} onChange={onMirror} label="Mirror my camera" />
        <Toggle on={grid} onChange={onGrid} label="Grid lines" />
      </div>
    </div>
  );
}
