"use client";

import { useEffect, useState } from "react";
import type { ViewfinderStyle } from "@/lib/booth/types";
import { Brackets } from "./Brackets";

function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const shadow = "drop-shadow-[0_1px_3px_rgba(0,0,0,.6)]";

/** Cosmetic viewfinder skins. Live view only; they are never baked into photos. */
export function ViewfinderOverlay({
  style, grid, busy,
}: { style: ViewfinderStyle; grid: boolean; busy: boolean }) {
  const now = useNow();

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[6]">
      {grid && (
        <div className="absolute inset-0">
          {[33.3, 66.6].map((p) => (
            <span key={`v${p}`} className="absolute inset-y-0 w-px bg-white/25" style={{ left: `${p}%` }} />
          ))}
          {[33.3, 66.6].map((p) => (
            <span key={`h${p}`} className="absolute inset-x-0 h-px bg-white/25" style={{ top: `${p}%` }} />
          ))}
        </div>
      )}

      {style === "clean" && <Brackets />}

      {style === "camcorder" && (
        <div className={`absolute inset-0 p-4 font-mono text-[11px] tracking-wider text-white sm:p-6 sm:text-sm ${shadow}`}>
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full bg-[#ff3b30] ${busy ? "animate-pulse" : "opacity-40"}`} />
              <span>{busy ? "REC" : "STBY"}</span>
              <span className="text-white/70">SP</span>
            </div>
            <svg width="34" height="16" viewBox="0 0 34 16" fill="none" stroke="white" strokeWidth="1.6">
              <rect x="1" y="2" width="27" height="12" rx="3" />
              <rect x="30" y="5.5" width="3" height="5" rx="1" fill="white" stroke="none" />
              <rect x="4" y="5" width="6" height="6" rx="1" fill="white" stroke="none" />
              <rect x="12" y="5" width="6" height="6" rx="1" fill="white" stroke="none" />
            </svg>
          </div>
          <div className="absolute inset-x-4 bottom-4 flex items-end justify-between sm:inset-x-6 sm:bottom-6">
            <span>
              {now?.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }).toUpperCase()}
            </span>
            <span className="tabular-nums">{now?.toLocaleTimeString("en-GB", { hour12: false })}</span>
          </div>
          <div className="absolute inset-4 rounded-sm border border-white/30 sm:inset-6" />
        </div>
      )}

      {style === "film" && (
        <div className={`absolute inset-0 font-mono text-[10px] tracking-wider text-white sm:text-xs ${shadow}`}>
          <div className="absolute left-1/2 top-1/2 h-[22%] w-[13%] -translate-x-1/2 -translate-y-1/2">
            <Brackets className="inset-0" />
          </div>
          <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-4 sm:bottom-5 sm:gap-6">
            <span>1/125</span>
            <span>f/1.8</span>
            <span className="flex items-end gap-[3px]">
              {Array.from({ length: 9 }, (_, i) => (
                <span key={i} className="w-px bg-white/80" style={{ height: i === 4 ? 12 : 7 }} />
              ))}
            </span>
            <span>ISO 200</span>
          </div>
          <div className="absolute inset-x-0 top-0 h-px bg-white/30" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-white/30" />
        </div>
      )}

      {style === "polaroid" && (
        <>
          <div className="absolute inset-0 rounded-[inherit] border-[clamp(8px,2.2vw,22px)] border-b-[clamp(34px,9vw,92px)] border-[#faf7f0]" />
          <div className="absolute inset-x-0 bottom-[clamp(6px,1.6vw,18px)] text-center font-[family-name:var(--font-script)] text-[clamp(14px,3.4vw,34px)] font-bold text-[#4a3d31]">
            {now?.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
          </div>
        </>
      )}
    </div>
  );
}
