import type { BoothSettings } from "@/lib/booth/types";

/** Small JSON messages on the ordered control DataChannel. */
export type CtlMsg =
  | { t: "ping"; n: number; t0: number }
  | { t: "pong"; n: number; t0: number; t1: number; t2: number }
  | { t: "settings"; rev: number; s: BoothSettings }
  | { t: "shoot"; id: string; startAt: number; timer: number; count: number; from: 0 | 1 }
  | { t: "cancel"; id: string }
  | { t: "heart"; on: boolean }
  | { t: "bye" };

export interface StillHeader {
  t: "still";
  idx: number;
  size: number;
  mime: string;
}

export const CHUNK = 16 * 1024;

export interface PeerInfo {
  id: string;
  joinedAt: number;
}

export interface SignalMessage {
  from: string;
  to?: string;
  kind: "offer" | "answer" | "ice";
  data: unknown;
}
