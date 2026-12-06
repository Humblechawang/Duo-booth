"use client";

import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { BACKDROPS, type BackdropDef } from "@/lib/canvas/backdrops";
import { GRADE_LIST } from "@/lib/canvas/grades";
import { TIMER_OPTIONS } from "@/lib/booth/config";
import type { BoothSettings, LayoutMode, ViewfinderStyle } from "@/lib/booth/types";
import type { SegStatus } from "@/lib/canvas/pipeline";
import { cn } from "@/lib/utils";

export type PanelId = "backdrop" | "filter" | "camera";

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
      className="focus-ring group flex w-[68px] shrink-0 flex-col items-center gap-1.5"
    >
      <span
        className={cn(
          "h-[60px] w-[60px] rounded-2xl ring-2 ring-offset-2 ring-offset-transparent transition-all",
          selected ? "ring-white" : "ring-white/15 group-hover:ring-white/40",
        )}
        style={{ background: swatch }}
      />
      <span className={cn("w-full truncate text-center text-[11px]", selected ? "text-white" : "text-white/60")}>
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

      <Section title="Your space">
        <div className={row}>{tiles(room, settings.backdrop, pick)}</div>
      </Section>
      <Section title="Plain colors">
        <div className={row}>{tiles(colors, settings.backdrop, pick)}</div>
      </Section>
      <Section title="Scenes">
        <div className={row}>{tiles(scenes, settings.backdrop, pick)}</div>
      </Section>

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
