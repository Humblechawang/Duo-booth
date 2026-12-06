"use client";

import { AnimatePresence, motion } from "framer-motion";

interface CountdownOverlayProps {
  count: number | null;
  /** Increments on every shutter release. */
  flashKey: number;
  /** "Shot 2 of 4" chip, shown only while a sequence is running. */
  progress: { index: number; total: number } | null;
}

export function CountdownOverlay({ count, flashKey, progress }: CountdownOverlayProps) {
  return (
    <>
      {progress && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-black/40 px-3 py-1 font-mono text-xs tabular-nums text-white/90 backdrop-blur-md">
          {progress.index + 1} / {progress.total}
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center">
        <AnimatePresence mode="popLayout">
          {count !== null && (
            <motion.span
              key={count}
              initial={{ scale: 1.7, opacity: 0, filter: "blur(14px)" }}
              animate={{ scale: 1, opacity: 1, filter: "blur(0px)" }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className="select-none font-mono text-[min(30vw,24dvh)] font-medium leading-none text-white drop-shadow-[0_6px_36px_rgba(0,0,0,0.5)]"
            >
              {count}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {flashKey > 0 && (
        <motion.div
          key={flashKey}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-30 bg-white"
          initial={{ opacity: 0.96 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
        />
      )}
    </>
  );
}
