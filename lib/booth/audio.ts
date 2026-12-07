let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Call from a user gesture so later sounds are allowed to play. */
export function unlockAudio() {
  audio();
}

/** Soft tick for each countdown number. */
export function playTick(final = false) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(final ? 1320 : 880, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.12, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + 0.16);
}

/** Quiet, compact camera click with a short body tap. */
export function playShutter() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;

  const len = Math.floor(a.sampleRate * 0.045);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  const noise = a.createBufferSource();
  noise.buffer = buf;
  const band = a.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 3200;
  band.Q.value = 1.1;
  const ng = a.createGain();
  ng.gain.setValueAtTime(0.0001, t);
  ng.gain.exponentialRampToValueAtTime(0.16, t + 0.003);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  noise.connect(band).connect(ng).connect(a.destination);
  noise.start(t);

  const thunk = a.createOscillator();
  const tg = a.createGain();
  thunk.type = "sine";
  thunk.frequency.setValueAtTime(210, t);
  thunk.frequency.exponentialRampToValueAtTime(105, t + 0.055);
  tg.gain.setValueAtTime(0.0001, t);
  tg.gain.exponentialRampToValueAtTime(0.12, t + 0.004);
  tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  thunk.connect(tg).connect(a.destination);
  thunk.start(t);
  thunk.stop(t + 0.08);
}
