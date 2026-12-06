"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Camera, Frame as FrameIcon, Hand, Image as ImageIcon, Palette } from "lucide-react";
import type { BoothSettings, TriggerMode, ViewfinderStyle } from "@/lib/booth/types";
import type { SegStatus } from "@/lib/canvas/pipeline";
import { cn } from "@/lib/utils";
import { BackdropPanel, CameraPanel, FilterPanel, FramePanel, type PanelId } from "./Panels";

interface DockProps {
  panel: PanelId | null;
  onPanel: (p: PanelId | null) => void;
  settings: BoothSettings;
  onSettings: (p: Partial<BoothSettings>) => void;
  solo: boolean;
  soloMode: "single" | "mirror" | "sequential";
  onSoloMode: (mode: "single" | "mirror" | "sequential") => void;
  duo: boolean;
  segStatus: SegStatus;
  vfStyle: ViewfinderStyle;
  onVfStyle: (s: ViewfinderStyle) => void;
  mirror: boolean;
  onMirror: (v: boolean) => void;
  grid: boolean;
  onGrid: (v: boolean) => void;
  trigger: TriggerMode;
  onTrigger: (t: TriggerMode) => void;
  heartStatus: "idle" | "loading" | "ready" | "failed";
  active: boolean;
  disabled: boolean;
  shutterHint: string;
  onShutter: () => void;
}

const TABS: Array<{ id: PanelId; label: string; icon: typeof Camera }> = [
  { id: "frame", label: "Photo", icon: FrameIcon },
  { id: "backdrop", label: "Backdrop", icon: ImageIcon },
  { id: "filter", label: "Filter", icon: Palette },
  { id: "camera", label: "Camera", icon: Camera },
];

export function Dock(p: DockProps) {
  const locked = p.active;
  const gestureOn = p.trigger === "gesture";

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-3 pb-[max(env(safe-area-inset-bottom),14px)]">
      <AnimatePresence>
        {p.panel && !locked && (
          <motion.div
            key={p.panel}
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}
            className="glass pointer-events-auto max-h-[min(48dvh,480px)] w-full max-w-[1000px] overflow-y-auto rounded-[24px] p-3 text-white sm:p-4"
          >
            {p.panel === "backdrop" && (
              <BackdropPanel settings={p.settings} duo={p.duo} segStatus={p.segStatus} onChange={p.onSettings} />
            )}
            {p.panel === "frame" && <FramePanel settings={p.settings} onChange={p.onSettings} solo={p.solo} soloMode={p.soloMode} onSoloMode={p.onSoloMode} />}
            {p.panel === "filter" && <FilterPanel settings={p.settings} onChange={p.onSettings} />}
            {p.panel === "camera" && (
              <CameraPanel
                settings={p.settings} onChange={p.onSettings}
                vfStyle={p.vfStyle} onVfStyle={p.onVfStyle}
                mirror={p.mirror} onMirror={p.onMirror} grid={p.grid} onGrid={p.onGrid}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={cn(
          "glass pointer-events-auto flex w-full max-w-[1000px] items-center justify-between gap-1.5 rounded-[26px] p-1.5 sm:gap-2 sm:rounded-[30px] sm:p-2",
          locked && "[&_[data-lock]]:pointer-events-none [&_[data-lock]]:opacity-40",
        )}
      >
        <div data-lock className="flex items-center gap-1" role="tablist" aria-label="Booth controls">
          {TABS.map(({ id, label, icon: Icon }) => {
            const open = p.panel === id;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={open}
                onClick={() => p.onPanel(open ? null : id)}
                className={cn(
                  "focus-ring relative flex min-h-11 items-center gap-2 rounded-full px-3 py-2.5 text-[13px] font-medium transition-colors sm:px-3.5",
                  open ? "text-charcoal" : "text-white/75 hover:text-white",
                )}
              >
                {open && (
                  <motion.span
                    layoutId="dock-tab"
                    className="absolute inset-0 rounded-full bg-white"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <Icon className="relative h-[18px] w-[18px]" aria-hidden />
                <span className="relative hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            data-lock
            aria-pressed={gestureOn}
            onClick={() => p.onTrigger(gestureOn ? "manual" : "gesture")}
            title="Shoot automatically when you make a heart"
            className={cn(
              "focus-ring flex items-center gap-1.5 rounded-full px-3.5 py-2.5 text-[13px] font-medium transition-colors",
              gestureOn ? "bg-white text-charcoal" : "bg-black/25 text-white/75",
            )}
          >
            <Hand className="h-[18px] w-[18px]" aria-hidden />
            <span className="hidden sm:inline">
              {gestureOn && p.heartStatus === "loading" ? "Loading…" : "Heart hands"}
            </span>
          </button>

          <motion.button
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            disabled={p.disabled && !p.active}
            onClick={p.onShutter}
            aria-label={p.active ? "Stop" : "Take photos"}
            title={p.active ? "Stop (Esc)" : p.shutterHint}
            className="focus-ring relative grid h-[64px] w-[64px] shrink-0 place-items-center rounded-full border-[3px] border-white/90 disabled:opacity-40 sm:h-[68px] sm:w-[68px]"
          >
            <motion.span
              className="block h-[48px] w-[48px] bg-shutter sm:h-[52px] sm:w-[52px]"
              animate={{ borderRadius: p.active ? 12 : 26, scale: p.active ? 0.58 : 1 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
            />
          </motion.button>
        </div>
      </div>
    </div>
  );
}
