"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Aperture } from "lucide-react";
import { useCamera } from "@/hooks/useCamera";
import { GRADE_LIST } from "@/lib/canvas/grades";
import { SOLO_ROOM } from "@/lib/booth/config";
import { generateRoomId, parseRoomInput } from "@/lib/booth/room";
import type { GradeId } from "@/lib/booth/types";
import { LocalPipeline } from "@/lib/canvas/pipeline";
import { Brackets } from "./Brackets";
import { CameraGate } from "./CameraGate";
import { Viewfinder } from "./Viewfinder";

function useTimecode() {
  const [t, setT] = useState("");
  useEffect(() => {
    const fmt = () =>
      new Date().toLocaleTimeString("en-GB", { hour12: false });
    setT(fmt());
    const id = setInterval(() => setT(fmt()), 1000);
    return () => clearInterval(id);
  }, []);
  return t;
}

export function LandingHero() {
  const router = useRouter();
  const { video, status, error, start } = useCamera({ autoStart: "if-granted" });
  const [grade, setGrade] = useState<GradeId>("clean-studio");
  const timecode = useTimecode();
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState(false);

  const join = () => {
    const id = parseRoomInput(code);
    if (!id) return setCodeError(true);
    router.push(`/booth/${id}`);
  };

  // Mirrored selfie preview through the same pipeline the booth uses.
  useEffect(() => {
    if (!video) return;
    const p = new LocalPipeline();
    p.start(video, { duo: false, slot: 0, layout: "split", backdrop: "camera", mirror: true });
    setPreviewCanvas(p.canvas);
    return () => {
      p.stop();
      setPreviewCanvas(null);
    };
  }, [video]);

  // Show off the film stocks while the camera is live.
  useEffect(() => {
    if (status !== "ready") return;
    let i = 0;
    const id = setInterval(() => {
      i = (i + 1) % GRADE_LIST.length;
      setGrade(GRADE_LIST[i].id);
    }, 2800);
    return () => clearInterval(id);
  }, [status]);

  const gradeLabel = GRADE_LIST.find((g) => g.id === grade)?.label;

  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-6xl flex-col px-5 pb-8 pt-[max(env(safe-area-inset-top),20px)] sm:px-8 lg:px-10">
      <header className="flex items-center gap-2 py-2">
        <Aperture className="h-5 w-5" aria-hidden />
        <span className="text-[15px] font-semibold tracking-tight">Duo Booth</span>
      </header>

      <div className="grid flex-1 items-center gap-8 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16">
        <div className="order-2 flex flex-col items-start gap-6 lg:order-1">
          <h1 className="max-w-[14ch] text-[clamp(2.4rem,6.2vw,4.6rem)] font-semibold leading-[1.02] tracking-[-0.035em]">
            Two places, one photo booth.
          </h1>
          <p className="max-w-[44ch] text-[17px] leading-relaxed text-ink/60">
            Take a four-frame photo strip with someone far away, each from your
            own home. No account, no app to install. Send a link and step inside.
          </p>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <button
              onClick={() => router.push(`/booth/${generateRoomId()}`)}
              className="rounded-full bg-ink px-7 py-3.5 text-[15px] font-semibold text-surface outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ink/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:scale-[0.98]"
            >
              Open a Booth
            </button>
            <button
              onClick={() => router.push(`/booth/${SOLO_ROOM}`)}
              className="rounded-full border border-ink/15 px-7 py-3.5 text-[15px] font-semibold outline-none transition-colors hover:bg-ink/5 focus-visible:ring-2 focus-visible:ring-ink/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:scale-[0.98]"
            >
              Solo / Test Mode
            </button>
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); join(); }}
            className="flex w-full max-w-md flex-col gap-1.5"
          >
            <div className="flex items-center gap-2 rounded-full border border-ink/15 py-1.5 pl-5 pr-1.5 focus-within:border-ink/40">
              <input
                value={code}
                onChange={(e) => { setCode(e.target.value); setCodeError(false); }}
                placeholder="Paste an invite link or code"
                aria-label="Invite link or code"
                aria-invalid={codeError}
                className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink/35"
              />
              <button
                type="submit"
                disabled={!code.trim()}
                className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-surface transition-opacity disabled:opacity-30"
              >
                Join
              </button>
            </div>
            {codeError && (
              <p role="alert" className="pl-5 text-xs text-[#d70015]">
                That doesn&apos;t look like a booth link or a code like k9x-2m4.
              </p>
            )}
          </form>

          <p className="text-sm text-ink/45">
            Your camera stays on your device until you invite someone. Solo works too.
          </p>
        </div>

        <div className="order-1 lg:order-2">
          <Viewfinder
            left={previewCanvas}
            grade={grade}
            layout="single"
            className="mx-auto w-full max-w-[640px] rounded-[28px] shadow-viewfinder"
            style={{ aspectRatio: "4 / 3" }}
          >
            <Brackets />
            <CameraGate status={status} error={error} onStart={start} compact />
            {status === "ready" && (
              <>
                <div className="pointer-events-none absolute left-6 top-6 z-10 flex items-center gap-2 font-mono text-[11px] tracking-wider text-white/85">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-shutter" aria-hidden />
                  Live
                </div>
                <div className="pointer-events-none absolute right-6 top-6 z-10 font-mono text-[11px] tabular-nums tracking-wider text-white/85">
                  {timecode}
                </div>
                <div className="pointer-events-none absolute bottom-6 left-6 z-10 rounded-full bg-black/35 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-md">
                  {gradeLabel}
                </div>
              </>
            )}
          </Viewfinder>
        </div>
      </div>
    </main>
  );
}
