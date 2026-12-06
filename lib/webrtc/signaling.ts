import type { PeerInfo, SignalMessage } from "./protocol";

export interface SignalingHandlers {
  onPeers(peers: PeerInfo[]): void;
  onSignal(msg: SignalMessage): void;
}

export interface Signaling {
  /** `supabase` works across devices; `local` only across tabs of one browser. */
  readonly kind: "supabase" | "local";
  join(h: SignalingHandlers): Promise<void>;
  send(msg: SignalMessage): void;
  leave(): void;
}

const sortPeers = (p: PeerInfo[]) =>
  [...p].sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));

class SupabaseSignaling implements Signaling {
  readonly kind = "supabase" as const;
  private channel: import("@supabase/supabase-js").RealtimeChannel | null = null;
  private client: import("@supabase/supabase-js").SupabaseClient | null = null;
  private joinedAt = Date.now();

  constructor(private roomId: string, private selfId: string, private url: string, private key: string) {}

  async join(h: SignalingHandlers) {
    const { createClient } = await import("@supabase/supabase-js");
    this.client = createClient(this.url, this.key, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { params: { eventsPerSecond: 40 } },
    });
    const channel = this.client.channel(`duo-booth:${this.roomId}`, {
      config: { broadcast: { self: false, ack: false }, presence: { key: this.selfId } },
    });
    this.channel = channel;

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState() as Record<string, Array<{ joinedAt?: number }>>;
      h.onPeers(
        sortPeers(
          Object.entries(state).map(([id, metas]) => ({ id, joinedAt: metas[0]?.joinedAt ?? 0 })),
        ),
      );
    });
    channel.on("broadcast", { event: "signal" }, ({ payload }) => {
      const msg = payload as SignalMessage;
      if (!msg.to || msg.to === this.selfId) h.onSignal(msg);
    });

    await new Promise<void>((resolve, reject) => {
      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ joinedAt: this.joinedAt });
          resolve();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          reject(new Error(`Realtime ${status}`));
        }
      });
    });
  }

  send(msg: SignalMessage) {
    void this.channel?.send({ type: "broadcast", event: "signal", payload: msg });
  }

  leave() {
    void this.channel?.untrack();
    if (this.channel) void this.client?.removeChannel(this.channel);
    this.channel = null;
  }
}

/** Same-browser fallback so the whole flow can be tried in two tabs without any backend. */
class LocalSignaling implements Signaling {
  readonly kind = "local" as const;
  private bc: BroadcastChannel | null = null;
  private peers = new Map<string, PeerInfo & { seen: number }>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private joinedAt = Date.now();
  private h: SignalingHandlers | null = null;
  private lastKey = "";

  constructor(private roomId: string, private selfId: string) {}

  private emit() {
    const now = Date.now();
    for (const [id, p] of this.peers) if (id !== this.selfId && now - p.seen > 4500) this.peers.delete(id);
    const list = sortPeers([...this.peers.values()].map(({ id, joinedAt }) => ({ id, joinedAt })));
    const key = list.map((p) => p.id).join(",");
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.h?.onPeers(list);
    }
  }

  private announce() {
    this.bc?.postMessage({ type: "presence", id: this.selfId, joinedAt: this.joinedAt });
  }

  async join(h: SignalingHandlers) {
    this.h = h;
    this.bc = new BroadcastChannel(`duo-booth:${this.roomId}`);
    this.peers.set(this.selfId, { id: this.selfId, joinedAt: this.joinedAt, seen: Date.now() });
    this.bc.onmessage = (e: MessageEvent) => {
      const m = e.data;
      if (m.type === "presence") {
        const known = this.peers.has(m.id);
        this.peers.set(m.id, { id: m.id, joinedAt: m.joinedAt, seen: Date.now() });
        if (!known) this.announce();
        this.emit();
      } else if (m.type === "bye") {
        this.peers.delete(m.id);
        this.emit();
      } else if (m.type === "signal") {
        const msg = m.msg as SignalMessage;
        if (!msg.to || msg.to === this.selfId) h.onSignal(msg);
      }
    };
    this.announce();
    this.emit();
    this.timer = setInterval(() => {
      this.peers.get(this.selfId)!.seen = Date.now();
      this.announce();
      this.emit();
    }, 1500);
  }

  send(msg: SignalMessage) {
    this.bc?.postMessage({ type: "signal", msg });
  }

  leave() {
    this.bc?.postMessage({ type: "bye", id: this.selfId });
    if (this.timer) clearInterval(this.timer);
    this.bc?.close();
    this.bc = null;
  }
}

export function createSignaling(roomId: string, selfId: string): Signaling {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key
    ? new SupabaseSignaling(roomId, selfId, url, key)
    : new LocalSignaling(roomId, selfId);
}
