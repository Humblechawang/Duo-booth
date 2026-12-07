"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import { Check, ChevronLeft, Film, Link2, Loader2, Mic, MicOff, Volume2, VolumeX } from "lucide-react";
import { useCamera } from "@/hooks/useCamera";
import { useCopy } from "@/hooks/useCopy";
import { useDuoSession } from "@/hooks/useDuoSession";
import { useHeartTrigger } from "@/hooks/useHeartTrigger";
import { useShotSequence } from "@/hooks/useShotSequence";
import { playShutter, playTick, unlockAudio } from "@/lib/booth/audio";
import { DEFAULT_SETTINGS, PAUSE_MS, SOLO_ROOM } from "@/lib/booth/config";
import type { BoothSettings, PhotoLayout, Shot, TriggerMode, ViewfinderStyle } from "@/lib/booth/types";
import { LocalPipeline, type SegStatus } from "@/lib/canvas/pipeline";
import { canvasToBlob } from "@/lib/canvas/strip";
import type { CtlMsg } from "@/lib/webrtc/protocol";
import { localClock } from "@/lib/webrtc/clock";
import { CameraGate } from "./CameraGate";
import { CountdownOverlay } from "./CountdownOverlay";
import { Dock } from "./Dock";
import { Editor } from "./Editor";
import { InviteCard } from "./InviteCard";
import { LinkBadge } from "./LinkBadge";
import type { PanelId } from "./Panels";
import { ShotTray } from "./ShotTray";
import { Viewfinder } from "./Viewfinder";
import { ViewfinderOverlay } from "./ViewfinderOverlay";

async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  bmp.close();
  return c;
}

export function BoothClient({ roomId }: { roomId: string }) {
  const isSolo = roomId === SOLO_ROOM;

  const { video, status, error, start, audioTrack, audioStatus, startAudio } = useCamera({ autoStart: "always", withAudio: !isSolo });
  const [settings, setSettings] = useState<BoothSettings>(DEFAULT_SETTINGS);
  const [soloMode, setSoloMode] = useState<"single" | "mirror" | "sequential">("single");
  const [micMuted, setMicMuted] = useState(false);
  const [remoteAudioOn, setRemoteAudioOn] = useState(true);
  const settingsRev = useRef(0);
  const [mirror, setMirror] = useState(true);
  const [vfStyle, setVfStyle] = useState<ViewfinderStyle>("clean");
  const [grid, setGrid] = useState(false);
  const [trigger, setTrigger] = useState<TriggerMode>("manual");
  const [soundOn, setSoundOn] = useState(true);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [developing, setDeveloping] = useState(false);
  const [segStatus, setSegStatus] = useState<SegStatus>("idle");
  const [liveCanvas, setLiveCanvas] = useState<HTMLCanvasElement | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [roomUrl, setRoomUrl] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [remoteHeart, setRemoteHeart] = useState(false);
  const [stillsVersion, setStillsVersion] = useState(0);
  const { copied, copy } = useCopy();
  const sequenceCount = settings.shotCount * (isSolo && soloMode === "sequential" ? 2 : 1);

  const pipelineRef = useRef<LocalPipeline | null>(null);
  const localStills = useRef<Array<HTMLCanvasElement | undefined>>([]);
  const remoteStills = useRef<Array<HTMLCanvasElement | undefined>>([]);
  const initiatedByMe = useRef(false);
  const lastHeartTrigger = useRef(0);
  const bump = () => setStillsVersion((v) => v + 1);

  const say = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 4200);
  }, []);

  useEffect(() => {
    setRoomUrl(`${window.location.origin}/booth/${roomId}`);
  }, [roomId]);

  useEffect(() => {
    if (!audioTrack) return;
    setMicMuted(!audioTrack.enabled);
  }, [audioTrack]);

  const toggleMicrophone = () => {
    if (!audioTrack) {
      void startAudio();
      return;
    }
    audioTrack.enabled = !audioTrack.enabled;
    setMicMuted(!audioTrack.enabled);
  };

  // ---- local picture pipeline -----------------------------------------
  useEffect(() => {
    if (!video) return;
    const p = new LocalPipeline();
    p.onSegStatus = setSegStatus;
    pipelineRef.current = p;
    const splitSolo = isSolo && soloMode !== "single";
    p.start(video, { duo: !isSolo || splitSolo, slot: 0, layout: "split", backdrop: "camera", mirror: true });
    setLiveCanvas(p.canvas);
    const outgoing = isSolo ? null : p.captureStream();
    if (outgoing && audioTrack) outgoing.addTrack(audioTrack);
    setStream(outgoing);
    return () => {
      p.stop();
      pipelineRef.current = null;
      setLiveCanvas(null);
      setStream(null);
    };
  }, [video, isSolo, soloMode, audioTrack]);

  // ---- shared settings & partner link ---------------------------------
  const sessionRef = useRef<ReturnType<typeof useDuoSession> | null>(null);

  const session = useDuoSession(roomId, !isSolo && audioStatus !== "requesting", stream, {
    onCtl: (msg: CtlMsg) => {
      if (msg.t === "settings") {
        if (msg.rev > settingsRev.current) {
          settingsRev.current = msg.rev;
          setSettings(msg.s);
        }
      } else if (msg.t === "shoot") {
        // If both pressed at once, the host's schedule wins.
        if (initiatedByMe.current && sessionRef.current?.slot === 0) return;
        initiatedByMe.current = false;
        beginShoot(msg.startAt, msg.timer, msg.count);
      } else if (msg.t === "cancel") {
        seq.cancel();
      } else if (msg.t === "heart") {
        setRemoteHeart(msg.on);
      }
    },
    onStill: (idx, blob) => {
      blobToCanvas(blob)
        .then((c) => {
          remoteStills.current[idx] = c;
          bump();
        })
        .catch(console.error);
    },
  });
  sessionRef.current = session;
  const { link, slot, stats, remoteVideo, peer, signalKind } = session;

  useEffect(() => {
    if (!remoteVideo) return;
    remoteVideo.muted = !remoteAudioOn;
    if (remoteAudioOn) void remoteVideo.play().catch(() => setRemoteAudioOn(false));
  }, [remoteVideo, remoteAudioOn]);

  const enableRemoteAudio = () => {
    const next = !remoteAudioOn;
    setRemoteAudioOn(next);
    if (remoteVideo && next) {
      remoteVideo.muted = false;
      void remoteVideo.play().catch(() => say("Tap the speaker again to allow audio playback."));
    }
  };
  const connected = !isSolo && link === "connected";

  useEffect(() => {
    const splitSolo = isSolo && soloMode !== "single";
    pipelineRef.current?.update({
      duo: !isSolo || splitSolo, slot, layout: settings.layout, backdrop: settings.backdrop, mirror,
    });
  }, [isSolo, soloMode, slot, settings.layout, settings.backdrop, mirror]);

  const changeSettings = useCallback(
    (patch: Partial<BoothSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        const rev = Math.max(Date.now(), settingsRev.current + 1);
        settingsRev.current = rev;
        peer?.sendCtl({ t: "settings", rev, s: next });
        return next;
      });
    },
    [peer],
  );

  // The host's look wins when a partner (re)connects.
  useEffect(() => {
    if (connected && slot === 0) {
      const rev = Math.max(Date.now(), settingsRev.current + 1);
      settingsRev.current = rev;
      peer?.sendCtl({ t: "settings", rev, s: settings });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, slot, peer]);

  useEffect(() => {
    if (segStatus === "failed") say("Background cutout isn't available here, so your own room is shown.");
  }, [segStatus, say]);

  // ---- the shoot sequence ---------------------------------------------
  const clock = !isSolo && peer ? peer.clock : localClock;

  const seq = useShotSequence({
    clock,
    shotCount: sequenceCount,
    pauseAfterShot: (index) => isSolo && soloMode === "sequential" && index === settings.shotCount - 1 ? 6000 : PAUSE_MS,
    onTick: (n) => soundOn && playTick(n === 1),
    onShutter: () => {
      setFlashKey((k) => k + 1);
      if (soundOn) playShutter();
      navigator.vibrate?.(10);
    },
    onShot: (i) => {
      const still = pipelineRef.current?.capture();
      if (!still) return false;
      localStills.current[i] = still;
      bump();
      if (isSolo && soloMode === "sequential" && i === settings.shotCount - 1) {
        say("First side done â€” move to the other side for the next countdown.");
      }
      if (!isSolo && peer) {
        canvasToBlob(still, "image/jpeg", 0.92)
          .then((b) => peer.sendStill(i, b))
          .catch((e) => {
            console.error(e);
            say("A photo didn't reach your partner. Try again.");
          });
      }
      return true;
    },
    onComplete: () => setDeveloping(true),
  });

  function beginShoot(startAt: number, timerSec: number, count = sequenceCount) {
    localStills.current = [];
    remoteStills.current = [];
    setDeveloping(false);
    setEditorOpen(false);
    setPanel(null);
    bump();
    void seq.start({ startAt, timerMs: timerSec * 1000, shotCount: count });
  }

  const startShoot = useCallback(() => {
    unlockAudio();
    if (isSolo || !peer) {
      beginShoot(localClock.now() + 150, settings.timer, sequenceCount);
      return;
    }
    const lead = Math.max(350, Math.round((peer.rttMs ?? 80) * 1.5) + 250);
    const startAt = peer.clock.now() + lead;
    initiatedByMe.current = true;
    peer.sendCtl({ t: "shoot", id: crypto.randomUUID().slice(0, 6), startAt, timer: settings.timer, count: sequenceCount, from: slot });
    beginShoot(startAt, settings.timer, sequenceCount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSolo, peer, settings.timer, sequenceCount, slot]);

  const cancelShoot = useCallback(() => {
    seq.cancel();
    peer?.sendCtl({ t: "cancel", id: "x" });
  }, [seq, peer]);

  useEffect(() => {
    if (!seq.active) initiatedByMe.current = false;
  }, [seq.active]);

  // If the partner drops mid-countdown, stop cleanly.
  useEffect(() => {
    if (!isSolo && seq.active && link !== "connected") {
      seq.cancel();
      say("Your partner disconnected, so the photos were stopped.");
    }
  }, [isSolo, seq, link, say]);

  // ---- assemble finished shots ----------------------------------------
  const shots: Shot[] | null = useMemo(() => {
    void stillsVersion;
    const mine = localStills.current;
    const theirs = remoteStills.current;
    const have = (a: Array<HTMLCanvasElement | undefined>, count: number) => Array.from({ length: count }).every((_, i) => a[i]);
    if (!have(mine, sequenceCount)) return null;
    if (isSolo && soloMode === "sequential") return Array.from({ length: settings.shotCount }, (_, i) => ({ a: mine[i]!, b: mine[i + settings.shotCount]! }));
    if (isSolo && soloMode === "mirror") return mine.slice(0, settings.shotCount).map((a) => ({ a: a!, b: a! }));
    if (isSolo) return mine.slice(0, settings.shotCount).map((a) => ({ a: a!, b: null }));
    if (!have(theirs, sequenceCount)) return null;
    return mine.map((m, i) => (slot === 0 ? { a: m!, b: theirs[i]! } : { a: theirs[i]!, b: m! }));
  }, [stillsVersion, isSolo, soloMode, settings.shotCount, sequenceCount, slot]);

  useEffect(() => {
    if (developing && shots) {
      setDeveloping(false);
      setEditorOpen(true);
    }
  }, [developing, shots]);

  useEffect(() => {
    if (!developing) return;
    const t = setTimeout(() => {
      setDeveloping(false);
      say("Your partner's photos didn't arrive. Please try again.");
    }, 15000);
    return () => clearTimeout(t);
  }, [developing, say]);

  // ---- heart gesture --------------------------------------------------
  const heart = useHeartTrigger(trigger === "gesture" && !seq.active && !editorOpen, video);
  const localHeart = heart.kind !== "none";

  useEffect(() => {
    if (!isSolo) peer?.sendCtl({ t: "heart", on: localHeart });
  }, [localHeart, isSolo, peer]);

  useEffect(() => {
    if (trigger !== "gesture" || seq.active || editorOpen) return;
    const ok = isSolo ? localHeart : connected && (heart.kind === "both" || (localHeart && remoteHeart));
    if (!ok) return;
    const t = setTimeout(() => {
      if (Date.now() - lastHeartTrigger.current < 5000) return;
      lastHeartTrigger.current = Date.now();
      startShoot();
    }, 700);
    return () => clearTimeout(t);
  }, [trigger, seq.active, editorOpen, isSolo, localHeart, heart.kind, remoteHeart, connected, startShoot]);

  // ---- shutter & keys -------------------------------------------------
  const guestUnsynced = !isSolo && slot === 1 && !peer?.clock.synced;
  const shutterDisabled =
    status === "requesting" || (status === "ready" && !isSolo && (!connected || guestUnsynced)) || developing;

  const onShutter = useCallback(() => {
    if (seq.active) return cancelShoot();
    if (status !== "ready") return void start();
    if (!isSolo && !connected) return say("Invite your partner first. The shutter unlocks when you're both here.");
    if (shutterDisabled) return;
    startShoot();
  }, [seq.active, cancelShoot, status, start, isSolo, connected, shutterDisabled, startShoot, say]);

  const shutterRef = useRef(onShutter);
  useEffect(() => {
    shutterRef.current = onShutter;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editorOpen) return;
      if (e.key === "Escape") return cancelShoot();
      if (e.code === "Space") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(tag)) return;
        e.preventDefault();
        shutterRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cancelShoot, editorOpen]);

  // ---- what to draw ---------------------------------------------------
  const duoLive = !isSolo && !!remoteVideo && connected;
  const left = isSolo ? liveCanvas : duoLive ? (slot === 0 ? liveCanvas : remoteVideo) : liveCanvas;
  const right = isSolo ? (soloMode !== "single" ? liveCanvas : null) : !duoLive ? null : slot === 0 ? remoteVideo : liveCanvas;
  const viewfinderLayout: "single" | "split" | "stacked" = isSolo && soloMode === "single" ? "single" : settings.photoLayout === "stacked" ? "stacked" : "split";
  const viewfinderAspect = viewfinderLayout === "stacked" ? 1 / 3 : 4 / 3;
  const sequentialSide = soloMode === "sequential" && seq.active ? (seq.state.shotIndex < settings.shotCount ? "LEFT SIDE ? first takes" : "RIGHT SIDE ? next takes") : null;

  const counting = seq.state.status === "counting" ? seq.state.count : null;
  const thumbs = localStills.current;

  if (!isSolo && link === "full") {
    return (
      <main className="grid h-[100dvh] place-items-center bg-charcoal p-6 text-center text-white">
        <div className="flex max-w-sm flex-col items-center gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">This booth already has two people</h1>
          <p className="text-sm text-white/60">Start a booth of your own and send them the new link.</p>
          <Link href="/" className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-charcoal">Back to start</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-charcoal text-white">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)] sm:px-5">
        <Link href="/" className="glass-chip focus-ring pointer-events-auto flex items-center gap-1 py-2 pl-2.5 pr-3.5 text-sm font-medium">
          <ChevronLeft className="h-4 w-4" aria-hidden />
          <img src="/duo-booth-mark.svg" alt="Duo Booth" className="h-7 w-9 object-contain" />
        </Link>

        <div className="pointer-events-auto flex items-center gap-2">
          {seq.active ? (
            <ShotTray shots={thumbs} total={sequenceCount} />
          ) : (
            <>
              <div className="glass-chip px-3.5 py-2 font-mono text-xs tracking-wide">{isSolo ? "Solo" : roomId}</div>
              {isSolo && (
                <div className="glass-chip hidden items-center gap-1 p-1 sm:flex" aria-label="Solo capture mode">
                  {([["single", "Single"], ["mirror", "Twin"], ["sequential", "Two takes"]] as const).map(([mode, label]) => (
                    <button key={mode} onClick={() => setSoloMode(mode)} disabled={seq.active} aria-pressed={soloMode === mode} className={`focus-ring rounded-full px-2.5 py-1.5 text-[10px] font-medium transition ${soloMode === mode ? "bg-white text-charcoal" : "text-white/70 hover:text-white"}`}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {!isSolo && <LinkBadge link={link} stats={stats} />}
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {!isSolo && (
            <>
              <button onClick={toggleMicrophone} disabled={audioStatus === "requesting"} title={audioStatus === "error" ? "Microphone unavailable â€” click to retry" : micMuted ? "Unmute microphone" : "Mute microphone"} aria-label={audioStatus === "error" ? "Retry microphone access" : micMuted ? "Unmute microphone" : "Mute microphone"} className="glass-chip focus-ring grid h-9 w-9 place-items-center disabled:opacity-50">
                {micMuted || audioStatus === "error" ? <MicOff className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
              </button>
              <button onClick={enableRemoteAudio} title={remoteAudioOn ? "Mute your partner" : "Hear your partner"} aria-label={remoteAudioOn ? "Mute your partner" : "Hear your partner"} className="glass-chip focus-ring grid h-9 w-9 place-items-center">
                {remoteAudioOn ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
              </button>
            </>
          )}
          {shots && !seq.active && !editorOpen && (
            <button onClick={() => setEditorOpen(true)} className="glass-chip focus-ring flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium">
              <Film className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Edit photos</span>
            </button>
          )}
          {!isSolo && roomUrl && (
            <button onClick={() => copy(roomUrl)} className="glass-chip focus-ring flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium" aria-label="Copy invite link">
              {copied ? <Check className="h-4 w-4" aria-hidden /> : <Link2 className="h-4 w-4" aria-hidden />}
              <span className="hidden sm:inline">{copied ? "Copied" : "Invite"}</span>
            </button>
          )}
          <button
            onClick={() => setSoundOn((s) => !s)} aria-label={soundOn ? "Mute sounds" : "Unmute sounds"} aria-pressed={!soundOn}
            className="glass-chip focus-ring grid h-9 w-9 place-items-center"
          >
            {soundOn ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </header>

      <div className="absolute inset-0 grid place-items-center pb-[124px] pt-12 md:pb-[108px] md:pt-14" onClick={() => panel && setPanel(null)}>
        <Viewfinder
          left={left}
          right={right}
          grade={settings.grade}
          strength={settings.strength}
          layout={viewfinderLayout}
          mobileLayout={isSolo ? "single" : "stacked"}
          className="rounded-[28px] shadow-viewfinder"
          style={{ "--booth-aspect": viewfinderAspect } as React.CSSProperties}
        >
          <div aria-hidden className={`pointer-events-none absolute inset-1.5 z-[5] border-[5px] ${settings.frame === "noir" ? "border-[#171719]" : settings.frame === "film" ? "border-[#382719]" : settings.frame === "kraft" ? "border-[#c7a17a]" : settings.frame === "blush" ? "border-[#f3cbd2]" : settings.frame === "midnight" ? "border-[#d6ba77]" : "border-[#f8f6ef]"}`} />
          <ViewfinderOverlay style={vfStyle} grid={grid} busy={seq.active} />
          {sequentialSide && <div role="status" className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full bg-black/55 px-4 py-2 text-xs font-semibold tracking-wide text-white backdrop-blur-md">{sequentialSide}</div>}
          <CameraGate status={status} error={error} onStart={start} />
          {status === "ready" && !isSolo && !duoLive && !seq.active && roomUrl && (
              <InviteCard
                roomId={roomId}
                roomUrl={roomUrl}
                localOnly={signalKind === "local"}
                connectionError={link === "error"}
              />
          )}
          {trigger === "gesture" && status === "ready" && !seq.active && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[14%] z-10 flex justify-center">
              <div className="rounded-full bg-black/45 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md">
                {heart.status === "failed"
                  ? "Heart detection isn't available here"
                  : heart.status === "loading"
                    ? "Loading heart detectionâ€¦"
                    : localHeart
                      ? "Hold itâ€¦"
                      : isSolo
                        ? "Make a heart with your hands"
                        : "Make a heart together"}
              </div>
            </div>
          )}
          <CountdownOverlay
            count={counting}
            flashKey={flashKey}
            progress={seq.active ? { index: seq.state.shotIndex, total: sequenceCount } : null}
          />
          {developing && (
            <div className="absolute inset-0 z-30 grid place-items-center bg-black/50 backdrop-blur-sm">
              <div className="glass flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-medium">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Developing your photosâ€¦
              </div>
            </div>
          )}
        </Viewfinder>
      </div>

      {toast && (
        <div role="status" className="pointer-events-none absolute inset-x-0 top-16 z-40 flex justify-center px-4">
          <div className="glass rounded-full px-4 py-2 text-center text-sm">{toast}</div>
        </div>
      )}

      <Dock
        panel={panel} onPanel={setPanel}
        settings={settings} onSettings={changeSettings}
        solo={isSolo} soloMode={soloMode} onSoloMode={setSoloMode}
        duo={!isSolo} segStatus={segStatus}
        vfStyle={vfStyle} onVfStyle={setVfStyle}
        mirror={mirror} onMirror={setMirror} grid={grid} onGrid={setGrid}
        trigger={trigger} onTrigger={setTrigger} heartStatus={heart.status}
        active={seq.active} disabled={shutterDisabled}
        shutterHint={!isSolo && !connected ? "Waiting for your partner" : `Take ${sequenceCount} ${sequenceCount === 1 ? "photo" : "photos"} (Space)`}
        onShutter={onShutter}
      />

      <AnimatePresence>
        {editorOpen && shots && (
          <Editor
            key="editor"
            shots={shots}
            initialFrame={settings.frame}
            initialPhotoLayout={settings.photoLayout}
            initialFormat={settings.printFormat}
            initialGrade={settings.grade}
            initialStrength={settings.strength}
            onClose={() => setEditorOpen(false)}
            onRetake={() => {
              setEditorOpen(false);
              localStills.current = [];
              remoteStills.current = [];
              seq.reset();
              bump();
            }}
          />
        )}
      </AnimatePresence>
    </main>
  );
}
