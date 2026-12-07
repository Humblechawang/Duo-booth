"use client";

import { useEffect, useRef, useState } from "react";
import { DuoPeer, type LinkState, type LinkStats } from "@/lib/webrtc/peer";
import type { CtlMsg } from "@/lib/webrtc/protocol";

interface Handlers {
  onCtl(msg: CtlMsg): void;
  onStill(idx: number, blob: Blob): void;
}

function createRemoteVideo(): HTMLVideoElement {
  const v = document.createElement("video");
  v.playsInline = true;
  v.muted = true;
  v.autoplay = true;
  v.setAttribute("playsinline", "");
  Object.assign(v.style, {
    position: "fixed", top: "0", left: "0", width: "2px", height: "2px",
    opacity: "0.01", pointerEvents: "none", zIndex: "-1",
  });
  document.body.appendChild(v);
  return v;
}

/**
 * Joins the room, builds the peer link once our own outgoing stream exists,
 * and exposes the partner's picture as a <video> the renderer can sample.
 */
export function useDuoSession(
  roomId: string,
  enabled: boolean,
  localStream: MediaStream | null,
  handlers: Handlers,
) {
  const [link, setLink] = useState<LinkState>("joining");
  const [slot, setSlot] = useState<0 | 1>(0);
  const [stats, setStats] = useState<LinkStats | null>(null);
  const [remoteVideo, setRemoteVideo] = useState<HTMLVideoElement | null>(null);
  const [peer, setPeer] = useState<DuoPeer | null>(null);
  const [signalKind, setSignalKind] = useState<"supabase" | "local" | null>(null);
  // A camera/audio stream can be rebuilt during the same page visit. Keep one
  // signaling identity so overlapping channel cleanup cannot look like a third person.
  const selfId = useRef<string | null>(null);

  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!enabled || !localStream) return;
    let videoEl: HTMLVideoElement | null = null;

    const participantId = selfId.current ?? (selfId.current = crypto.randomUUID().slice(0, 12));
    const p = new DuoPeer(roomId, {
      onState: setLink,
      onSlot: setSlot,
      onStats: setStats,
      onCtl: (m) => handlersRef.current.onCtl(m),
      onStill: (i, b) => handlersRef.current.onStill(i, b),
      onRemoteStream: (stream) => {
        if (!stream) {
          videoEl?.remove();
          videoEl = null;
          setRemoteVideo(null);
          setStats(null);
          return;
        }
        videoEl ??= createRemoteVideo();
        const el = videoEl;
        el.srcObject = stream;
        const ready = () => setRemoteVideo(el);
        el.addEventListener("loadeddata", ready, { once: true });
        void el.play().catch(() => undefined);
      },
    }, participantId);
    setPeer(p);
    setSignalKind(p.signaling.kind);
    void p.start(localStream);

    return () => {
      p.close();
      videoEl?.remove();
      setPeer(null);
      setRemoteVideo(null);
      setStats(null);
    };
  }, [roomId, enabled, localStream]);

  return { link, slot, stats, remoteVideo, peer, signalKind };
}
