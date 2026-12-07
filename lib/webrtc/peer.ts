import { CHUNK, type CtlMsg, type PeerInfo, type SignalMessage, type StillHeader } from "./protocol";
import { SyncedClock } from "./clock";
import { createSignaling, type Signaling } from "./signaling";

export type LinkState = "joining" | "waiting" | "connecting" | "connected" | "reconnecting" | "full" | "error";

export interface LinkStats {
  /** Round-trip time in milliseconds (ICE stats, falling back to ping/pong). */
  rttMs: number | null;
  relay: boolean;
  kbps: number | null;
  fps: number | null;
}

export interface DuoPeerEvents {
  onState(s: LinkState): void;
  onSlot(slot: 0 | 1): void;
  onRemoteStream(stream: MediaStream | null): void;
  onCtl(msg: CtlMsg): void;
  onStill(idx: number, blob: Blob): void;
  onStats(s: LinkStats): void;
}

const ICE: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  ...(process.env.NEXT_PUBLIC_TURN_URL
    ? [{
        urls: process.env.NEXT_PUBLIC_TURN_URL,
        username: process.env.NEXT_PUBLIC_TURN_USERNAME,
        credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
      } as RTCIceServer]
    : []),
];

/**
 * One booth link between exactly two people: Supabase (or same-browser)
 * signaling for the handshake, then everything else peer-to-peer:
 * live video, a control DataChannel and a bulk DataChannel for the
 * full-resolution stills.
 */
export class DuoPeer {
  readonly id: string;
  readonly clock = new SyncedClock();
  readonly signaling: Signaling;
  slot: 0 | 1 = 0;
  rttMs: number | null = null;

  private pc: RTCPeerConnection | null = null;
  private ctl: RTCDataChannel | null = null;
  private bulk: RTCDataChannel | null = null;
  private remoteId: string | null = null;
  private peers: PeerInfo[] = [];
  private pendingIce: RTCIceCandidateInit[] = [];
  private localStream: MediaStream | null = null;
  private timers: ReturnType<typeof setInterval>[] = [];
  private pingN = 0;
  private pingRtt: number | null = null;
  private rx: { header: StillHeader; chunks: ArrayBuffer[]; got: number } | null = null;
  private lastBytes = 0;
  private lastBytesAt = 0;
  private closed = false;
  private connectedOnce = false;
  private fullTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private roomId: string, private ev: DuoPeerEvents, id = crypto.randomUUID().slice(0, 12)) {
    this.id = id;
    this.signaling = createSignaling(roomId, this.id);
  }

  async start(localStream: MediaStream | null) {
    this.localStream = localStream;
    this.ev.onState("joining");
    try {
      await this.signaling.join({
        onPeers: (p) => this.handlePeers(p),
        onSignal: (m) => void this.handleSignal(m),
      });
      if (!this.remoteId) this.ev.onState("waiting");
    } catch (e) {
      console.error(e);
      this.ev.onState("error");
    }
  }

  private handlePeers(list: PeerInfo[]) {
    this.peers = list;
    const idx = list.findIndex((p) => p.id === this.id);
    if (idx < 0) return;
    if (idx >= 2) {
      // Realtime presence may briefly include an old channel while a camera
      // stream is being replaced. Only report full after the list settles.
      if (!this.fullTimer) {
        this.fullTimer = setTimeout(() => {
          this.fullTimer = null;
          if (this.peers.findIndex((p) => p.id === this.id) >= 2) this.ev.onState("full");
        }, 1800);
      }
      return;
    }
    if (this.fullTimer) {
      clearTimeout(this.fullTimer);
      this.fullTimer = null;
    }

    const newSlot = (idx === 0 ? 0 : 1) as 0 | 1;
    if (newSlot !== this.slot) {
      this.slot = newSlot;
      this.ev.onSlot(newSlot);
    }
    const other = list.slice(0, 2).find((p) => p.id !== this.id) ?? null;

    if (!other) {
      if (this.remoteId) this.teardown();
      this.ev.onState("waiting");
      return;
    }
    if (other.id !== this.remoteId) {
      this.teardown();
      this.remoteId = other.id;
      this.ev.onState(this.connectedOnce ? "reconnecting" : "connecting");
      // The earlier arrival makes the offer.
      if (idx === 0) void this.negotiate();
    }
  }

  private makePc() {
    const pc = new RTCPeerConnection({
      iceServers: ICE,
      bundlePolicy: "max-bundle",
      iceCandidatePoolSize: 2,
    });
    this.pc = pc;
    this.pendingIce = [];

    pc.onicecandidate = (e) => {
      if (e.candidate && this.remoteId) {
        this.signaling.send({ from: this.id, to: this.remoteId, kind: "ice", data: e.candidate.toJSON() });
      }
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === "connected") {
        this.connectedOnce = true;
        this.ev.onState("connected");
      } else if (s === "failed") {
        this.ev.onState("reconnecting");
        if (this.slot === 0 && !this.closed) void this.negotiate(true);
      } else if (s === "disconnected") {
        this.ev.onState("reconnecting");
      }
    };
    pc.ontrack = (e) => {
      this.tuneReceiver(e.receiver);
      this.ev.onRemoteStream(e.streams[0] ?? new MediaStream([e.track]));
    };

    // Negotiated channels: both sides open the same ids, no ondatachannel race.
    this.ctl = pc.createDataChannel("ctl", { negotiated: true, id: 0, ordered: true });
    this.bulk = pc.createDataChannel("bulk", { negotiated: true, id: 1, ordered: true });
    this.bulk.binaryType = "arraybuffer";
    this.bulk.bufferedAmountLowThreshold = 256 * 1024;
    this.ctl.onopen = () => this.onCtlOpen();
    this.ctl.onmessage = (e) => this.onCtlMessage(e.data as string);
    this.bulk.onmessage = (e) => this.onBulk(e.data);

    const track = this.localStream?.getVideoTracks()[0];
    if (track) {
      track.contentHint = "motion";
      const sender = pc.addTrack(track, this.localStream!);
      void this.tuneSender(sender);
    }
    const audioTrack = this.localStream?.getAudioTracks()[0];
    if (audioTrack) {
      const sender = pc.addTrack(audioTrack, this.localStream!);
      void this.tuneSender(sender, true);
    }
    return pc;
  }

  /** Favor low delay over resolution: 30 fps, capped bitrate, no downscale stalls. */
  private async tuneSender(sender: RTCRtpSender, audio = false) {
    try {
      const p = sender.getParameters();
      p.encodings = p.encodings?.length ? p.encodings : [{}];
      p.encodings[0].maxBitrate = audio ? 64_000 : 2_500_000;
      if (!audio) p.encodings[0].maxFramerate = 30;
      p.encodings[0].networkPriority = "high";
      if (!audio) (p as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference = "maintain-framerate";
      await sender.setParameters(p);
    } catch {
      /* not supported everywhere */
    }
  }

  private tuneReceiver(r: RTCRtpReceiver) {
    const rr = r as RTCRtpReceiver & { jitterBufferTarget?: number | null; playoutDelayHint?: number };
    try { rr.jitterBufferTarget = 0; } catch { /* optional */ }
    try { rr.playoutDelayHint = 0; } catch { /* optional */ }
  }

  private async negotiate(iceRestart = false) {
    if (!this.remoteId) return;
    const pc = this.pc && !iceRestart ? this.pc : this.pc ?? this.makePc();
    const offer = await pc.createOffer({ iceRestart });
    await pc.setLocalDescription(offer);
    this.signaling.send({ from: this.id, to: this.remoteId, kind: "offer", data: pc.localDescription });
  }

  private async handleSignal(m: SignalMessage) {
    if (this.closed || m.from === this.id) return;
    if (this.remoteId && m.from !== this.remoteId) return;
    try {
      if (m.kind === "offer") {
        this.remoteId = m.from;
        const pc = this.pc ?? this.makePc();
        await pc.setRemoteDescription(m.data as RTCSessionDescriptionInit);
        await this.flushIce();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.signaling.send({ from: this.id, to: m.from, kind: "answer", data: pc.localDescription });
      } else if (m.kind === "answer") {
        await this.pc?.setRemoteDescription(m.data as RTCSessionDescriptionInit);
        await this.flushIce();
      } else if (m.kind === "ice") {
        if (this.pc?.remoteDescription) await this.pc.addIceCandidate(m.data as RTCIceCandidateInit);
        else this.pendingIce.push(m.data as RTCIceCandidateInit);
      }
    } catch (e) {
      console.error("signal error", e);
    }
  }

  private async flushIce() {
    const list = this.pendingIce.splice(0);
    for (const c of list) await this.pc?.addIceCandidate(c).catch(() => undefined);
  }

  // ---- control channel -------------------------------------------------

  private onCtlOpen() {
    this.timers.push(setInterval(() => this.ping(), 2000));
    this.timers.push(setInterval(() => void this.collectStats(), 1000));
    // The guest syncs its clock to the host in a quick burst, then re-checks.
    if (this.slot === 1) {
      for (let i = 0; i < 8; i++) setTimeout(() => this.ping(), i * 90);
      this.timers.push(setInterval(() => { this.clock.relax(); for (let i = 0; i < 4; i++) setTimeout(() => this.ping(), i * 90); }, 20000));
    }
  }

  private ping() {
    this.sendCtl({ t: "ping", n: ++this.pingN, t0: performance.timeOrigin + performance.now() });
  }

  private onCtlMessage(raw: string) {
    let msg: CtlMsg;
    try { msg = JSON.parse(raw) as CtlMsg; } catch { return; }
    const nowMs = () => performance.timeOrigin + performance.now();
    if (msg.t === "ping") {
      const t1 = nowMs();
      this.sendCtl({ t: "pong", n: msg.n, t0: msg.t0, t1, t2: nowMs() });
    } else if (msg.t === "pong") {
      const t3 = nowMs();
      this.pingRtt = t3 - msg.t0 - (msg.t2 - msg.t1);
      if (this.slot === 1) this.clock.addSample(msg.t0, msg.t1, msg.t2, t3);
    } else {
      this.ev.onCtl(msg);
    }
  }

  sendCtl(msg: CtlMsg) {
    if (this.ctl?.readyState === "open") this.ctl.send(JSON.stringify(msg));
  }

  // ---- stills ----------------------------------------------------------

  async sendStill(idx: number, blob: Blob) {
    const ch = this.bulk;
    if (!ch || ch.readyState !== "open") throw new Error("link not open");
    const buf = await blob.arrayBuffer();
    const header: StillHeader = { t: "still", idx, size: buf.byteLength, mime: blob.type };
    ch.send(JSON.stringify(header));
    for (let off = 0; off < buf.byteLength; off += CHUNK) {
      if (ch.bufferedAmount > 1024 * 1024) {
        await new Promise<void>((res) => {
          const done = () => { ch.removeEventListener("bufferedamountlow", done); res(); };
          ch.addEventListener("bufferedamountlow", done);
        });
      }
      ch.send(buf.slice(off, off + CHUNK));
    }
  }

  private onBulk(data: string | ArrayBuffer) {
    if (typeof data === "string") {
      this.rx = { header: JSON.parse(data) as StillHeader, chunks: [], got: 0 };
      return;
    }
    const rx = this.rx;
    if (!rx) return;
    rx.chunks.push(data);
    rx.got += data.byteLength;
    if (rx.got >= rx.header.size) {
      this.rx = null;
      this.ev.onStill(rx.header.idx, new Blob(rx.chunks, { type: rx.header.mime }));
    }
  }

  // ---- stats -----------------------------------------------------------

  private async collectStats() {
    const pc = this.pc;
    if (!pc) return;
    const report = await pc.getStats();
    let rtt: number | null = null, relay = false, kbps: number | null = null, fps: number | null = null;
    const byId = new Map<string, RTCStats & Record<string, unknown>>();
    report.forEach((s) => byId.set(s.id, s as RTCStats & Record<string, unknown>));
    report.forEach((s) => {
      const r = s as RTCStats & Record<string, unknown>;
      if (r.type === "candidate-pair" && (r.nominated || r.state === "succeeded") && typeof r.currentRoundTripTime === "number") {
        rtt = (r.currentRoundTripTime as number) * 1000;
        const local = byId.get(r.localCandidateId as string);
        const remote = byId.get(r.remoteCandidateId as string);
        relay = local?.candidateType === "relay" || remote?.candidateType === "relay";
      }
      if (r.type === "inbound-rtp" && r.kind === "video") {
        if (typeof r.framesPerSecond === "number") fps = r.framesPerSecond as number;
        const bytes = r.bytesReceived as number;
        const at = r.timestamp as number;
        if (this.lastBytesAt && at > this.lastBytesAt) kbps = ((bytes - this.lastBytes) * 8) / (at - this.lastBytesAt);
        this.lastBytes = bytes;
        this.lastBytesAt = at;
      }
    });
    this.rttMs = rtt ?? this.pingRtt;
    this.ev.onStats({ rttMs: this.rttMs, relay, kbps, fps });
  }

  // ---- teardown --------------------------------------------------------

  private teardown() {
    this.timers.forEach(clearInterval);
    this.timers = [];
    this.ctl?.close();
    this.bulk?.close();
    this.pc?.close();
    this.pc = this.ctl = this.bulk = null;
    this.remoteId = null;
    this.rx = null;
    this.lastBytesAt = 0;
    this.clock.reset();
    this.ev.onRemoteStream(null);
  }

  close() {
    this.closed = true;
    if (this.fullTimer) clearTimeout(this.fullTimer);
    this.sendCtl({ t: "bye" });
    this.teardown();
    this.signaling.leave();
  }
}
