"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PAUSE_MS, SHOT_COUNT } from "@/lib/booth/config";
import { isAbortError, sleepUntil } from "@/lib/booth/timing";
import type { SequenceState } from "@/lib/booth/types";
import type { ShutterClock } from "@/lib/webrtc/clock";

interface Options {
  /** Shared timeline. Solo uses the local clock, duo the synced one. */
  clock: ShutterClock;
  /** Take shot `i` right now. Return false if the camera isn't ready. */
  onShot: (i: number) => boolean;
  onTick?: (n: number) => void;
  onShutter?: () => void;
  onComplete: () => void;
  shotCount?: number;
  pauseAfterShot?: (index: number, total: number) => number;
}

const IDLE: SequenceState = { status: "idle", shotIndex: 0, count: null };

export interface StartArgs {
  /** When the first countdown begins, on `clock`. Both people pass the same value. */
  startAt: number;
  timerMs: number;
  shotCount?: number;
}

/**
 * Each capture follows the shared countdown clock. A caller may lengthen a
 * pause (for example, to let a solo user move to the other side of the frame).
 */
export function useShotSequence(options: Options) {
  const [state, setState] = useState<SequenceState>(IDLE);
  const optsRef = useRef(options);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    optsRef.current = options;
  });

  const cancel = useCallback(() => abortRef.current?.abort(), []);
  const reset = useCallback(() => {
    abortRef.current?.abort();
    setState(IDLE);
  }, []);

  const start = useCallback(async ({ startAt, timerMs, shotCount: requestedCount }: StartArgs) => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    const { clock, shotCount = SHOT_COUNT } = optsRef.current;
    const shotTotal = requestedCount ?? shotCount;
    const ticks = Math.ceil(timerMs / 1000);
    let captureAt = startAt + timerMs;

    try {
      for (let i = 0; i < shotTotal; i++) {
        for (let n = ticks; n >= 1; n--) {
          await sleepUntil(captureAt - n * 1000, clock, ac.signal);
          setState({ status: "counting", shotIndex: i, count: n });
          optsRef.current.onTick?.(n);
        }
        await sleepUntil(captureAt, clock, ac.signal);

        setState({ status: "flash", shotIndex: i, count: null });
        optsRef.current.onShutter?.();
        if (!optsRef.current.onShot(i)) throw new Error("capture-failed");

        if (i < shotTotal - 1) {
          setState({ status: "pause", shotIndex: i, count: null });
          const pauseMs = optsRef.current.pauseAfterShot?.(i, shotTotal) ?? PAUSE_MS;
          captureAt += pauseMs + timerMs;
          await sleepUntil(captureAt - timerMs, clock, ac.signal);
        }
      }
      setState({ status: "done", shotIndex: shotTotal - 1, count: null });
      optsRef.current.onComplete();
    } catch (e) {
      if (!isAbortError(e)) console.error(e);
      if (abortRef.current === ac) setState(IDLE);
    } finally {
      if (abortRef.current === ac) abortRef.current = null;
    }
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  const active = state.status === "counting" || state.status === "flash" || state.status === "pause";
  return { state, active, start, cancel, reset };
}
