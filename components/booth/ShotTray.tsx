"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

function Thumb({ source }: { source: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = 96;
    c.height = 72;
    c.getContext("2d")?.drawImage(source, 0, 0, 96, 72);
  }, [source]);
  return <canvas ref={ref} className="h-full w-full object-cover" />;
}

/** Slots that fill with thumbnails of your side as the strip is shot. */
export function ShotTray({ shots, total }: { shots: Array<HTMLCanvasElement | undefined>; total: number }) {
  const done = shots.filter(Boolean).length;
  return (
    <div className="glass flex items-center gap-1.5 rounded-2xl p-1.5" role="status" aria-label={`${done} of ${total} photos taken`}>
      {Array.from({ length: total }, (_, i) => {
        const shot = shots[i];
        return (
          <div key={i} className={cn("relative h-9 w-12 overflow-hidden rounded-md", shot ? "ring-1 ring-white/40" : "bg-white/10")}>
            <AnimatePresence>
              {shot && (
                <motion.div
                  key="t" className="absolute inset-0"
                  initial={{ scale: 1.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 380, damping: 26 }}
                >
                  <Thumb source={shot} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
