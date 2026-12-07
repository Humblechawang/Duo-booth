"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowRight, Camera, Heart, Link2, Sparkles } from "lucide-react";
import { useCamera } from "@/hooks/useCamera";
import { GRADE_LIST } from "@/lib/canvas/grades";
import { SOLO_ROOM } from "@/lib/booth/config";
import { generateRoomId, parseRoomInput } from "@/lib/booth/room";
import type { GradeId } from "@/lib/booth/types";
import { LocalPipeline } from "@/lib/canvas/pipeline";
import { Brackets } from "./Brackets";
import { CameraGate } from "./CameraGate";
import { Viewfinder } from "./Viewfinder";

const photos = [
  { src: "/images/look/photo-booth.jpg", title: "Two poses, one strip", note: "Black and white · 2 frames", alt: "A real black and white photo booth strip of two friends posing together" },
  { src: "/images/look/hayden-friends.jpg", title: "Pink room energy", note: "Friends · playful poses", alt: "Three friends posing in a pink photo booth" },
  { src: "/images/look/hayden-lee-friends.jpg", title: "Keep it candid", note: "Friends · warm matte frame", alt: "Photo booth portraits of three friends in a soft pink print layout" },
  { src: "/images/look/vintage-couple-strip.jpg", title: "The classic strip", note: "Couple · 6 moments", alt: "A couple in six vintage black and white photo booth frames" },
  { src: "/images/look/studio-couple-grid.jpg", title: "A little silly", note: "Couple · 2 by 3 grid", alt: "A couple making playful faces in a six-photo booth grid" },
  { src: "/images/look/couple-booth-strip.jpg", title: "Date-night booth", note: "Couple · decorated strip", alt: "A couple in a decorated red photo booth strip" },
  { src: "/images/look/studio-couple-grid-alt.jpg", title: "One more take", note: "Couple · studio contact sheet", alt: "An alternate studio photo booth grid of a couple" },
];

const tickerLines = [
  "FOUR FRAMES, ONE GOOD MEMORY",
  "MILES APART, SIDE BY SIDE",
  "YOUR PEOPLE, IN YOUR PICTURE",
  "POSE, LAUGH, KEEP THE MOMENT",
  "ONE LINK, TWO CAMERAS",
  "MADE FOR THE TWO OF YOU",
];

function Photo({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    // User-provided, locally stored photo booth photography.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} />
  );
}

function useTimecode() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const update = () => setTime(new Date().toLocaleTimeString("en-GB", { hour12: false }));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

export function LandingHero() {
  const router = useRouter();
  const { video, status, error, start } = useCamera({ autoStart: "if-granted" });
  const [grade, setGrade] = useState<GradeId>("clean-studio");
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState(false);
  const timecode = useTimecode();

  const join = () => {
    const id = parseRoomInput(code);
    if (!id) return setCodeError(true);
    router.push(`/booth/${id}`);
  };

  useEffect(() => {
    if (!video) return;
    const pipeline = new LocalPipeline();
    pipeline.start(video, { duo: false, slot: 0, layout: "split", backdrop: "camera", mirror: true });
    setPreviewCanvas(pipeline.canvas);
    return () => {
      pipeline.stop();
      setPreviewCanvas(null);
    };
  }, [video]);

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
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://duo-booth.vercel.app";
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Duo-booth",
    url: siteUrl,
    description: "A free online photo booth for couples and friends in different places, with live audio, photo layouts, frames, filters, stickers and downloads.",
    applicationCategory: "PhotographyApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    featureList: ["Live audio chat", "Solo and two-person photo booth", "Photo strips, grids and scrapbook layouts", "Frames, filters, stickers, text and drawing", "PNG photo downloads"],
  };

  return (
    <main className="overflow-hidden bg-[#f6f2e9] text-[#1e211b]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <header className="relative z-20 mx-auto flex max-w-[1440px] items-center justify-between px-5 py-5 sm:px-9 lg:px-14">
        <a href="#top" className="flex items-center gap-2.5" aria-label="Duo Booth home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/duo-booth-mark.svg" alt="" aria-hidden="true" className="h-10 w-[60px] object-contain" />
          <span className="flex flex-col leading-none"><span className="font-serif text-[18px] font-bold tracking-[0.04em]">DUO</span><span className="mt-1 text-[9px] font-bold tracking-[0.28em]">BOOTH</span></span>
        </a>
        <nav className="hidden items-center gap-8 text-[13px] font-medium text-[#5c6058] md:flex" aria-label="Main navigation">
          <a className="transition-colors hover:text-[#ed563b]" href="#how-it-works">How it works</a>
          <a className="transition-colors hover:text-[#ed563b]" href="#the-look">The look</a>
          <a className="transition-colors hover:text-[#ed563b]" href="#privacy">Privacy</a>
        </nav>
        <button onClick={() => router.push(`/booth/${generateRoomId()}`)} className="group flex items-center gap-2 rounded-full bg-[#1e211b] px-5 py-3 text-[13px] font-semibold text-white transition hover:bg-[#ed563b]">
          Open a booth <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </header>

      <section id="top" className="relative mx-auto grid max-w-[1440px] items-center gap-8 px-5 pb-14 pt-7 sm:px-9 sm:pb-20 lg:min-h-[690px] lg:grid-cols-[0.94fr_1.06fr] lg:gap-4 lg:px-14 lg:pb-24 lg:pt-10">
        <div className="relative z-10 max-w-[640px]">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#1e211b]/10 bg-white/55 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#66695f]">
            <span className="h-2 w-2 rounded-full bg-[#ed563b]" /> A little closer, wherever you are
          </div>
          <h1 className="max-w-[720px] text-[clamp(3.7rem,8.1vw,7.6rem)] font-semibold leading-[0.88] tracking-[-0.085em]">
            Good times.<br /><span className="font-serif font-medium italic tracking-[-0.075em] text-[#ed563b]">Same frame.</span>
          </h1>
          <p className="mt-7 max-w-[480px] text-[17px] leading-[1.65] text-[#60635c] sm:text-[19px]">
            A real-time photo booth for the people you miss. Talk while you get in frame, choose your photo layout and number of poses, then leave with a keepsake that feels like you.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button onClick={() => router.push(`/booth/${generateRoomId()}`)} className="group flex items-center justify-center gap-3 rounded-full bg-[#ed563b] px-7 py-4 text-[15px] font-semibold text-white shadow-[0_12px_30px_rgba(237,86,59,.2)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#d94730] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed563b] focus-visible:ring-offset-2">
              <Camera className="h-[18px] w-[18px]" /> Make a booth <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
            <button onClick={() => router.push(`/booth/${SOLO_ROOM}`)} className="group inline-flex items-center justify-center gap-2 rounded-full border border-[#1e211b]/15 bg-white/55 px-6 py-4 text-[14px] font-semibold text-[#454840] transition duration-200 hover:border-[#1e211b] hover:bg-[#1e211b] hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed563b] focus-visible:ring-offset-2">Try it solo <span aria-hidden className="transition-transform group-hover:translate-x-0.5">↗</span></button>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); join(); }} className="mt-6 flex w-full max-w-[450px] flex-col gap-1.5">
            <div className="flex items-center gap-2 rounded-full border border-[#1e211b]/15 bg-white/65 py-1.5 pl-4 pr-1.5 shadow-sm focus-within:border-[#ed563b]/60">
              <Link2 className="h-4 w-4 shrink-0 text-[#82847c]" />
              <input value={code} onChange={(e) => { setCode(e.target.value); setCodeError(false); }} placeholder="Paste a booth link or code" aria-label="Invite link or code" aria-invalid={codeError} className="min-w-0 flex-1 bg-transparent py-2 text-[14px] outline-none placeholder:text-[#979990]" />
              <button type="submit" disabled={!code.trim()} className="rounded-full bg-[#1e211b] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#ed563b] disabled:opacity-35">Join</button>
            </div>
            {codeError && <p role="alert" className="pl-5 text-xs text-[#d94730]">Paste a booth link or a code like k9x-2m4.</p>}
          </form>
          <p className="mt-5 flex items-center gap-2 text-[12px] text-[#777a71]"><Heart className="h-3.5 w-3.5 fill-[#ed563b] text-[#ed563b]" /> Free to use · no account · your photos stay yours</p>
        </div>

        <div className="relative mx-auto h-[490px] w-full max-w-[650px] sm:h-[600px] lg:h-[640px]">
          <div className="absolute left-[2%] top-[10%] h-[68%] w-[63%] -rotate-[7deg] overflow-hidden rounded-[5px] bg-white p-2.5 pb-12 shadow-[0_28px_70px_rgba(32,29,21,.19)] sm:p-3 sm:pb-14">
            <Photo src={photos[1].src} alt={photos[1].alt} className="h-full w-full object-cover" />
            <span className="absolute bottom-3 left-0 right-0 text-center font-serif text-[15px] italic text-[#54544d] sm:bottom-4 sm:text-[18px]">that one perfect night</span>
          </div>
          <div className="absolute right-[1%] top-[4%] h-[41%] w-[37%] rotate-[7deg] overflow-hidden rounded-[5px] border-[7px] border-white shadow-[0_22px_50px_rgba(32,29,21,.18)] sm:border-[9px]">
            <Photo src={photos[5].src} alt={photos[5].alt} className="h-full w-full object-cover" />
          </div>
          <div className="absolute bottom-[6%] right-[2%] h-[42%] w-[47%] rotate-[5deg] overflow-hidden rounded-[5px] bg-white p-2.5 pb-11 shadow-[0_24px_60px_rgba(32,29,21,.2)] sm:p-3 sm:pb-12">
            <Photo src={photos[0].src} alt={photos[0].alt} className="h-full w-full object-cover" />
            <span className="absolute bottom-3 left-0 right-0 text-center font-mono text-[9px] tracking-[0.16em] text-[#74756d] sm:bottom-3.5 sm:text-[10px]">BEST NIGHT / 04</span>
          </div>
          <div className="absolute bottom-[9%] left-[5%] z-10 w-[43%] -rotate-[3deg] overflow-hidden rounded-[12px] border-[5px] border-[#f8f5ee] bg-[#111] shadow-[0_25px_60px_rgba(22,25,20,.32)] sm:border-[7px]">
            <Viewfinder left={previewCanvas} grade={grade} layout="single" className="aspect-[4/3] w-full">
              <Brackets />
              <CameraGate status={status} error={error} onStart={start} compact />
              {status === "ready" && <span className="absolute bottom-2 left-2 z-10 rounded-full bg-black/50 px-2 py-1 font-mono text-[8px] text-white">LIVE · {timecode} · {gradeLabel}</span>}
            </Viewfinder>
            <div className="flex items-center justify-between px-2.5 py-2 text-[8px] font-semibold uppercase tracking-[0.14em] text-[#e9e5da] sm:px-3 sm:text-[9px]"><span>your camera preview</span><Sparkles className="h-3 w-3 text-[#ff9877]" /></div>
          </div>
          <div className="absolute left-[4%] top-[1%] z-10 flex -rotate-6 items-center gap-2 rounded-full bg-[#e5a94b] px-3.5 py-2 text-[10px] font-bold uppercase tracking-[0.1em] text-[#342817] shadow-lg sm:px-4 sm:py-2.5 sm:text-xs"><Sparkles className="h-3.5 w-3.5" /> made for your people</div>
          <div className="absolute right-[2%] bottom-[2%] z-20 rounded-full border border-[#1e211b]/10 bg-[#f7f3e9] px-4 py-2 text-[10px] font-medium text-[#676a62] shadow-md sm:text-xs">Real moments. No AI photos.</div>
        </div>
        <a href="#how-it-works" className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#85877f] lg:flex">Scroll to explore <ArrowDown className="h-3.5 w-3.5" /></a>
      </section>

      <div className="overflow-hidden border-y border-[#1e211b]/10 bg-[#ed563b] py-3.5 text-white">
        <div className="ticker-track flex w-max items-center text-[11px] font-semibold uppercase tracking-[0.2em] sm:text-xs" aria-label="Duo Booth: four frames, one good memory; miles apart, side by side.">
          {Array.from({ length: 2 }, (_, group) => (
            <div key={group} aria-hidden={group === 1} className="flex shrink-0 items-center gap-7 px-3 sm:gap-10 sm:px-5">
              {tickerLines.map((line) => <span key={line} className="flex shrink-0 items-center gap-7 whitespace-nowrap sm:gap-10">{line}<span className="text-[#ffd49b]" aria-hidden="true">✳</span></span>)}
            </div>
          ))}
        </div>
      </div>

      <section id="how-it-works" className="mx-auto grid max-w-[1440px] gap-12 px-5 py-20 sm:px-9 sm:py-28 lg:grid-cols-[.75fr_1.25fr] lg:gap-20 lg:px-14">
        <div className="max-w-md">
          <p className="text-[11px] font-bold uppercase tracking-[0.19em] text-[#ed563b]">The whole point is being together</p>
          <h2 className="mt-5 text-[clamp(2.7rem,5vw,4.7rem)] font-semibold leading-[.94] tracking-[-.075em]">Your people,<br /><span className="font-serif font-medium italic text-[#ed563b]">right here.</span></h2>
          <p className="mt-6 text-[16px] leading-7 text-[#6c6e65]">Duo Booth brings two cameras into one shared frame. No accounts or installs. Just a link, a countdown, and a set of photos that feels like a night out.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { no: "01", title: "Open a booth", copy: "Start a room and send your person the invite link.", image: photos[5].src, alt: photos[5].alt, icon: Link2 },
            { no: "02", title: "Get in the frame", copy: "Talk together, see each other live, and choose a backdrop before the countdown.", image: photos[0].src, alt: photos[0].alt, icon: Camera },
            { no: "03", title: "Make it yours", copy: "Pick a photo layout and number of moments, then add a film look and your favorite stickers.", image: photos[4].src, alt: photos[4].alt, icon: Sparkles },
          ].map(({ no, title, copy, image, alt, icon: Icon }) => <article key={no} className="group overflow-hidden rounded-[24px] border border-[#1e211b]/10 bg-white/60 transition hover:-translate-y-1 hover:bg-white">
            <div className="relative h-[190px] overflow-hidden sm:h-[220px]"><Photo src={image} alt={alt} className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" /><span className="absolute left-3 top-3 rounded-full bg-[#f8f5ed]/90 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.12em] text-[#ed563b]">STEP {no}</span><span className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-[#f8f5ed]/90 text-[#ed563b]"><Icon className="h-4 w-4" /></span></div>
            <div className="p-5 sm:p-6"><h3 className="text-[20px] font-semibold tracking-[-0.04em]">{title}</h3><p className="mt-2 text-[13px] leading-5 text-[#73756d]">{copy}</p></div>
          </article>)}
        </div>
      </section>

      <section id="the-look" className="bg-[#e8dfcf] px-5 py-20 sm:px-9 sm:py-24 lg:px-14">
        <div className="mx-auto max-w-[1312px]">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div><p className="text-[11px] font-bold uppercase tracking-[0.19em] text-[#ed563b]">Made to keep, not just post</p><h2 className="mt-4 max-w-[620px] text-[clamp(2.5rem,5vw,4.5rem)] font-semibold leading-[.94] tracking-[-.075em]">A little film magic.<br /><span className="font-serif font-medium italic">Still unmistakably you.</span></h2></div>
            <p className="max-w-[340px] text-[14px] leading-6 text-[#65675f]">Warm film grades, tactile print frames, delicate light leaks, and illustrated keepsakes. Every edit is a live preview you can fine-tune before saving.</p>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[
            ...photos,
          ].map((card, i) => <article key={`${card.src}-${i}`} className="group overflow-hidden rounded-[22px] bg-[#f8f5ed] p-2.5 shadow-[0_12px_35px_rgba(47,39,26,.07)]">
              <div className="relative grid h-[300px] place-items-center overflow-hidden rounded-[15px] bg-[#e8dfcf] p-2">
                <Photo src={card.src} alt={card.alt} className="max-h-full max-w-full object-contain transition duration-500 group-hover:scale-[1.025]" />
              </div>
              <div className="flex items-end justify-between gap-3 px-3 pb-3 pt-4"><div><p className="text-[9px] font-bold tracking-[0.18em] text-[#ed563b]">LOOK {String(i + 1).padStart(2, "0")}</p><h3 className="mt-1.5 text-[19px] font-semibold tracking-[-0.04em]">{card.title}</h3><p className="mt-1 text-[12px] text-[#797b73]">{card.note}</p></div><span className="pb-1 font-mono text-[10px] text-[#989990]">0{i + 1}</span></div>
            </article>)}
          </div>
        </div>
      </section>

      <section id="privacy" className="mx-auto grid max-w-[1440px] items-center gap-8 px-5 py-20 sm:px-9 sm:py-24 lg:grid-cols-2 lg:px-14">
        <div className="order-2 overflow-hidden rounded-[28px] bg-[#1e211b] p-3 shadow-xl lg:order-1">
          <Photo src={photos[2].src} alt={photos[2].alt} className="aspect-[1.5] w-full rounded-[19px] object-cover opacity-90" />
          <div className="flex items-center justify-between px-3 pb-2 pt-4 text-white"><span className="text-[12px] font-medium">A memory between you two.</span><span className="font-mono text-[9px] tracking-widest text-white/50">NO FEED · NO ACCOUNT</span></div>
        </div>
        <div className="order-1 max-w-[560px] lg:order-2 lg:pl-10"><p className="text-[11px] font-bold uppercase tracking-[0.19em] text-[#ed563b]">Made for the two of you</p><h2 className="mt-5 text-[clamp(2.8rem,5vw,4.8rem)] font-semibold leading-[.93] tracking-[-.075em]">Your room.<br />Your moment.<br /><span className="font-serif font-medium italic text-[#ed563b]">Your photos.</span></h2><p className="mt-6 text-[15px] leading-7 text-[#686b62]">The live camera is just for your booth. Photos are composed on your device, and you choose when to download or share them. No public gallery, no profile to make.</p><div className="mt-7 flex flex-wrap gap-2"><span className="rounded-full border border-[#1e211b]/10 bg-white/55 px-3.5 py-2 text-[11px] font-medium">No signup</span><span className="rounded-full border border-[#1e211b]/10 bg-white/55 px-3.5 py-2 text-[11px] font-medium">No AI-generated photos</span><span className="rounded-full border border-[#1e211b]/10 bg-white/55 px-3.5 py-2 text-[11px] font-medium">Download as PNG</span></div></div>
      </section>

      <footer className="bg-[#1e211b] px-5 py-14 text-[#f6f2e9] sm:px-9 lg:px-14">
        <div className="mx-auto flex max-w-[1312px] flex-col justify-between gap-7 sm:flex-row sm:items-end"><div><a href="#top" className="flex items-center gap-2.5" aria-label="Duo Booth home"><img src="/duo-booth-mark.svg" alt="" aria-hidden="true" className="h-10 w-[60px] object-contain" /><span className="flex flex-col leading-none"><span className="font-serif text-[17px] font-bold tracking-[0.04em]">DUO</span><span className="mt-1 text-[8px] font-bold tracking-[0.28em]">BOOTH</span></span></a><p className="mt-4 max-w-[360px] text-[13px] leading-5 text-white/55">A small photo booth for big feelings, long distance, and people who should be in the same picture.</p></div><button onClick={() => router.push(`/booth/${generateRoomId()}`)} className="group flex items-center justify-center gap-3 self-start rounded-full bg-[#f6f2e9] px-6 py-3.5 text-[14px] font-semibold text-[#1e211b] transition hover:bg-[#ed563b] hover:text-white sm:self-auto">Bring your people in <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></button></div>
        <div className="mx-auto mt-12 flex max-w-[1312px] flex-col justify-between gap-2 border-t border-white/10 pt-5 text-[10px] text-white/40 sm:flex-row"><span>© Duo Booth · Made for good memories</span><span>Photography: supplied photo booth references</span></div>
      </footer>
    </main>
  );
}
