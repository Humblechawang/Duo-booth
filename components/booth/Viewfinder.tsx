"use client";

import { useEffect, useRef, useState } from "react";
import { FilmRenderer, type FrameSource } from "@/lib/canvas/film-renderer";
import type { GradeId } from "@/lib/booth/types";
import { cn } from "@/lib/utils";

interface ViewfinderProps {
  /** Picture for the left half (or the whole frame in `single`). */
  left: FrameSource | null;
  /** Picture for the right half. Null mirrors the left one. */
  right?: FrameSource | null;
  grade: GradeId;
  strength?: number;
  layout: "single" | "split" | "stacked";
  /** Optional compact-screen arrangement while preserving the chosen print layout. */
  mobileLayout?: "single" | "split" | "stacked";
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

const MAX_PREVIEW_WIDTH = 1440;

function ready(src: FrameSource | null | undefined): src is FrameSource {
  if (!src) return false;
  return src instanceof HTMLVideoElement
    ? src.readyState >= 2 && src.videoWidth > 0
    : src.width > 0;
}

/**
 * Live, graded view. Both halves are sampled by one WebGL pass, so the film
 * look is identical for you and your partner. The preview fits its responsive container.
 */
export function Viewfinder({
  left, right = null, grade, strength = 1, layout, mobileLayout, className, style, children,
}: ViewfinderProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef({ left, right, grade, strength, layout, mobileLayout });
  const [gpuError, setGpuError] = useState(false);

  useEffect(() => {
    live.current = { left, right, grade, strength, layout, mobileLayout };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    let renderer: FilmRenderer;
    try {
      renderer = new FilmRenderer(canvas);
    } catch (e) {
      console.error(e);
      setGpuError(true);
      return;
    }

    const fit = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(2, Math.min(Math.round(rect.width * dpr), MAX_PREVIEW_WIDTH) & ~1);
      const h = Math.max(2, Math.round(w * rect.height / rect.width));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);

    let raf = 0;
    let lastRender = 0;
    const compactViewport = window.matchMedia("(max-width: 767px)");
    const loop = (t: number) => {
      if (t - lastRender >= 1000 / 30) {
        lastRender = t;
        const s = live.current;
        if (ready(s.left)) {
          renderer.render(s.left, {
            layout: compactViewport.matches && s.mobileLayout ? s.mobileLayout : s.layout,
            grade: s.grade,
            strength: s.strength,
            flipLeft: false,
            right: ready(s.right) ? s.right : null,
            time: t / 1000,
          });
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
    };
  }, []);

  return (
    <div ref={wrapRef} style={style} className={cn("booth-viewfinder relative overflow-hidden bg-black", className)}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label="Live camera preview" />
      {layout === "split" && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-[3px] -translate-x-1/2 bg-black/60 md:block" />
      )}
      {layout === "stacked" && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-black/60" />
      )}
      {mobileLayout === "stacked" && layout !== "stacked" && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-black/60 md:hidden" />
      )}
      {gpuError && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-charcoal p-6 text-center text-sm text-white/80">
          <p className="max-w-xs">
            Duo Booth needs WebGL 2 for its film look. Try a recent version of Chrome, Safari or Firefox.
          </p>
        </div>
      )}
      {children}
    </div>
  );
}
