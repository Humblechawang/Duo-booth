"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type CameraStatus =
  | "idle"
  | "requesting"
  | "ready"
  | "denied"
  | "unavailable"
  | "error";

export type CameraAutoStart = "always" | "if-granted" | "never";

function createHiddenVideo(): HTMLVideoElement {
  const v = document.createElement("video");
  v.playsInline = true;
  v.muted = true;
  v.autoplay = true;
  v.setAttribute("playsinline", "");
  v.setAttribute("aria-hidden", "true");
  // iOS Safari only reliably decodes video that is attached to the DOM.
  Object.assign(v.style, {
    position: "fixed",
    top: "0",
    left: "0",
    width: "2px",
    height: "2px",
    opacity: "0.01",
    pointerEvents: "none",
    zIndex: "-1",
  });
  document.body.appendChild(v);
  return v;
}

async function openStream(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 1920 },
        // 4:3 uses more of a phone's sensor than a 16:9 stream, reducing
        // the tight center crop used for portrait booth frames.
        height: { ideal: 1440 },
        aspectRatio: { ideal: 4 / 3 },
        frameRate: { ideal: 30 },
      },
    });
  } catch (e) {
    if ((e as { name?: string }).name === "OverconstrainedError") {
      return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    }
    throw e;
  }
}

/**
 * Owns the camera stream and a hidden <video> that feeds the WebGL renderer.
 * Safe under React Strict Mode (start/stop/start) via a start token.
 */
export function useCamera({
  autoStart = "always",
  withAudio = false,
}: { autoStart?: CameraAutoStart; withAudio?: boolean } = {}) {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [audioTrack, setAudioTrack] = useState<MediaStreamTrack | null>(null);
  const [audioStatus, setAudioStatus] = useState<"idle" | "requesting" | "ready" | "error">(withAudio ? "requesting" : "idle");

  const streamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioRequesting = useRef(false);
  const audioToken = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const token = useRef(0);

  const stop = useCallback(() => {
    token.current++;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioStreamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioStreamRef.current = null;
    audioToken.current++;
    audioRequesting.current = false;
    setAudioTrack(null);
    setAudioStatus("idle");
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus("idle");
  }, []);

  const startAudio = useCallback(async () => {
    if (audioRequesting.current || audioTrack?.readyState === "live") return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setAudioStatus("error");
      return;
    }
    audioRequesting.current = true;
    const requestToken = ++audioToken.current;
    setAudioStatus("requesting");
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: { ideal: 48000 },
          channelCount: { ideal: 1 },
          echoCancellation: { ideal: true },
          noiseSuppression: { ideal: true },
          autoGainControl: { ideal: true },
        },
        video: false,
      });
      if (requestToken !== audioToken.current) {
        audioStream.getTracks().forEach((track) => track.stop());
        return;
      }
      const track = audioStream.getAudioTracks()[0];
      if (!track) throw new Error("No microphone track was created");
      audioStreamRef.current?.getTracks().forEach((oldTrack) => oldTrack.stop());
      audioStreamRef.current = audioStream;
      setAudioTrack(track);
      setAudioStatus("ready");
    } catch {
      if (requestToken === audioToken.current) setAudioStatus("error");
    } finally {
      if (requestToken === audioToken.current) audioRequesting.current = false;
    }
  }, [audioTrack]);

  const start = useCallback(async () => {
    const mine = ++token.current;

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("unavailable");
      setError(
        window.isSecureContext
          ? "This browser can't access a camera."
          : "Camera access needs a secure (https) connection.",
      );
      return;
    }

    setStatus("requesting");
    setError(null);

    try {
      const stream = await openStream();
      if (mine !== token.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = stream;

      const el = videoRef.current ?? (videoRef.current = createHiddenVideo());
      el.srcObject = stream;
      await new Promise<void>((resolve) => {
        if (el.readyState >= 1) return resolve();
        el.onloadedmetadata = () => resolve();
      });
      try {
        await el.play();
      } catch {
        /* autoplay races are harmless; the stream is already attached */
      }
      if (mine !== token.current) return;

      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (mine !== token.current) return;
        setStatus("error");
        setError("The camera was disconnected.");
      });

      setVideo(el);
      setStatus("ready");
      if (withAudio) void startAudio();
    } catch (e) {
      if (mine !== token.current) return;
      const name = (e as { name?: string }).name;
      if (name === "NotAllowedError" || name === "SecurityError") {
        setStatus("denied");
        setError("Camera access is blocked for this site.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setStatus("unavailable");
        setError("No camera was found on this device.");
      } else if (name === "NotReadableError") {
        setStatus("error");
        setError("Another app is using the camera. Close it and try again.");
      } else {
        setStatus("error");
        setError("The camera couldn't start.");
      }
      if (withAudio) setAudioStatus("error");
    }
  }, [startAudio, withAudio]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (autoStart === "always") {
        await start();
      } else if (autoStart === "if-granted") {
        try {
          const p = await navigator.permissions.query({
            name: "camera" as PermissionName,
          });
          if (!cancelled && p.state === "granted") await start();
        } catch {
          /* Permissions API unavailable: wait for a tap. */
        }
      }
    })();
    return () => {
      cancelled = true;
      stop();
      videoRef.current?.remove();
      videoRef.current = null;
      setVideo(null);
    };
    // Mount-only: start/stop are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { video, status, error, start, stop, audioTrack, audioStatus, startAudio };
}
