/** Time source for the shutter, in epoch milliseconds on a shared timeline. */
export interface ShutterClock {
  now(): number;
}

const localNow = () => performance.timeOrigin + performance.now();

export const localClock: ShutterClock = { now: localNow };

/**
 * NTP-style clock. The host (slot 0) is the reference; the guest estimates the
 * host's offset from a few ping/pong rounds and keeps the one with the lowest
 * round trip (the least asymmetric sample).
 */
export class SyncedClock implements ShutterClock {
  private offset = 0;
  private bestRtt = Infinity;
  synced = false;

  now() {
    return localNow() + this.offset;
  }

  /** t0 we sent, t1 peer received, t2 peer replied, t3 we received. */
  addSample(t0: number, t1: number, t2: number, t3: number) {
    const rtt = t3 - t0 - (t2 - t1);
    if (rtt < 0 || rtt > this.bestRtt * 1.5 + 20) return;
    const off = (t1 - t0 + (t2 - t3)) / 2;
    if (rtt <= this.bestRtt) {
      this.bestRtt = rtt;
      this.offset = off;
    } else {
      this.offset = this.offset * 0.8 + off * 0.2;
    }
    this.synced = true;
  }

  /** Allow a fresh estimate (e.g. every 20 s, as clocks drift). */
  relax() {
    this.bestRtt = this.bestRtt * 1.5 + 5;
  }

  reset() {
    this.offset = 0;
    this.bestRtt = Infinity;
    this.synced = false;
  }
}
