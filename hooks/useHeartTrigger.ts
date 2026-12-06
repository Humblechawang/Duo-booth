"use client";

import { useEffect, useState } from "react";
import { HeartDetector, type HeartKind } from "@/lib/mediapipe/hands";

/** Watches the camera for a heart gesture (~8 checks per second). */
export function useHeartTrigger(enabled: boolean, video: HTMLVideoElement | null) {
  const [kind, setKind] = useState<HeartKind>("none");
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "failed">("idle");

  useEffect(() => {
    if (!enabled || !video) {
      setKind("none");
      return;
    }
    let cancelled = false;
    let detector: HeartDetector | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    setStatus("loading");

    HeartDetector.create()
      .then((d) => {
        if (cancelled) return d.dispose();
        detector = d;
        setStatus("ready");
        timer = setInterval(() => {
          try {
            setKind(d.detect(video));
          } catch {
            /* a dropped frame is fine */
          }
        }, 125);
      })
      .catch((e) => {
        console.error("Hand detection unavailable", e);
        if (!cancelled) setStatus("failed");
      });

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      detector?.dispose();
      setKind("none");
    };
  }, [enabled, video]);

  return { kind, status };
}
