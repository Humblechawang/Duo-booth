import type { ShutterClock } from "@/lib/webrtc/clock";

function abortError() {
  return new DOMException("Aborted", "AbortError");
}

export function isAbortError(e: unknown): boolean {
  return e instanceof DOMException && e.name === "AbortError";
}

/**
 * Resolve when `clock.now() >= target` (epoch ms on the given clock).
 * Coarse setTimeout first, then a tight 1ms re-check for sub-frame accuracy.
 * Uses timers (not rAF) so it keeps working in a throttled background tab.
 */
export function sleepUntil(
  target: number,
  clock: ShutterClock,
  signal: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError());
    let timer: ReturnType<typeof setTimeout>;

    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });

    const tick = () => {
      const remaining = target - clock.now();
      if (remaining <= 0) {
        signal.removeEventListener("abort", onAbort);
        resolve();
      } else {
        timer = setTimeout(tick, remaining > 24 ? remaining - 16 : 1);
      }
    };
    tick();
  });
}
