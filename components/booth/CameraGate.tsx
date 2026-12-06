"use client";

import { Camera, CameraOff, Loader2 } from "lucide-react";
import type { CameraStatus } from "@/hooks/useCamera";

interface CameraGateProps {
  status: CameraStatus;
  error: string | null;
  onStart: () => void;
  /** Smaller copy for the landing preview. */
  compact?: boolean;
}

/** Everything the viewfinder shows when there is no live picture yet. */
export function CameraGate({ status, error, onStart, compact }: CameraGateProps) {
  if (status === "ready") return null;

  const blocked = status === "denied" || status === "unavailable" || status === "error";

  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-gradient-to-b from-[#1b1b1f] to-[#0c0c0e] p-4 text-center">
      <div className="flex max-w-[22rem] flex-col items-center gap-3 text-white">
        {status === "requesting" ? (
          <>
            <Loader2 className="h-6 w-6 animate-spin text-white/70" aria-hidden />
            <p className="text-sm text-white/70">Starting your camera…</p>
          </>
        ) : blocked ? (
          <>
            <CameraOff className="h-6 w-6 text-white/70" aria-hidden />
            <p className="text-sm font-medium">{error ?? "The camera isn't available."}</p>
            {status === "denied" && !compact && (
              <p className="text-xs leading-relaxed text-white/55">
                Allow camera access from the lock icon in your address bar, then
                try again.
              </p>
            )}
            {status !== "unavailable" && (
              <button
                onClick={onStart}
                className="focus-ring mt-1 rounded-full bg-white px-4 py-2 text-sm font-medium text-charcoal transition-transform active:scale-95"
              >
                Try again
              </button>
            )}
          </>
        ) : (
          <>
            <Camera className="h-6 w-6 text-white/70" aria-hidden />
            <p className="text-sm font-medium">Turn on your camera</p>
            {!compact && (
              <p className="text-xs leading-relaxed text-white/55">
                Video stays on your device until you invite someone in.
              </p>
            )}
            <button
              onClick={onStart}
              className="focus-ring mt-1 rounded-full bg-white px-4 py-2 text-sm font-medium text-charcoal transition-transform active:scale-95"
            >
              Turn on camera
            </button>
          </>
        )}
      </div>
    </div>
  );
}
