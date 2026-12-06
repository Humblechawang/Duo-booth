import { MEDIAPIPE } from "@/lib/booth/config";
import { coverCrop } from "@/lib/canvas/film-renderer";

type Segmenter = import("@mediapipe/tasks-vision").ImageSegmenter;

export interface PersonMask {
  data: Uint8Array;
  width: number;
  height: number;
}

function centerBorderScore(a: Float32Array, w: number, h: number) {
  let c = 0, cn = 0, b = 0, bn = 0;
  for (let y = 0; y < h; y += 4) {
    for (let x = 0; x < w; x += 4) {
      const v = a[y * w + x];
      const inCenter = x > w * 0.3 && x < w * 0.7 && y > h * 0.25 && y < h * 0.8;
      const inBorder = x < w * 0.1 || x > w * 0.9 || y < h * 0.08;
      if (inCenter) { c += v; cn++; }
      else if (inBorder) { b += v; bn++; }
    }
  }
  return c / Math.max(cn, 1) - b / Math.max(bn, 1);
}

/**
 * Person segmentation on a small crop of the camera. Feeding MediaPipe only
 * the (mirrored) crop that ends up on screen keeps masks tiny and perfectly
 * aligned with the output picture.
 */
export class PersonSegmenter {
  private input = document.createElement("canvas");
  private lastTs = 0;
  private prev: Uint8Array | null = null;
  private votes: number[] = [];
  private maskIndex = 0;
  private invert = false;
  private calibrated = false;
  lastMs = 0;

  private constructor(private seg: Segmenter) {}

  static async create(): Promise<PersonSegmenter> {
    const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE.wasm);
    const make = (delegate: "GPU" | "CPU") =>
      ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MEDIAPIPE.segmenter, delegate },
        runningMode: "VIDEO",
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
    try {
      return new PersonSegmenter(await make("GPU"));
    } catch {
      return new PersonSegmenter(await make("CPU"));
    }
  }

  /**
   * @param aspect  output picture aspect (w / h)
   * @param flip    mirror horizontally, matching the output picture
   * @param smooth  blend with the previous mask to reduce flicker
   */
  segment(video: HTMLVideoElement, aspect: number, flip: boolean, smooth = true): PersonMask | null {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return null;

    const W = aspect >= 1 ? 256 : 192;
    const H = Math.round(W / aspect);
    if (this.input.width !== W || this.input.height !== H) {
      this.input.width = W;
      this.input.height = H;
      this.prev = null;
    }
    const crop = coverCrop(vw, vh, aspect);
    const ctx = this.input.getContext("2d", { willReadFrequently: false })!;
    ctx.save();
    if (flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, crop.ox * vw, crop.oy * vh, crop.sx * vw, crop.sy * vh, 0, 0, W, H);
    ctx.restore();

    const ts = Math.max(performance.now(), this.lastTs + 1);
    this.lastTs = ts;
    const t0 = performance.now();
    let out: PersonMask | null = null;

    this.seg.segmentForVideo(this.input, ts, (result) => {
      const masks = result.confidenceMasks;
      if (!masks?.length) return;

      if (!this.calibrated) {
        // The model may expose background and/or person; pick whichever
        // behaves like "a person near the middle of the frame".
        const scores = masks.map((m) => centerBorderScore(m.getAsFloat32Array(), m.width, m.height));
        let best = 0;
        scores.forEach((s, i) => { if (Math.abs(s) > Math.abs(scores[best])) best = i; });
        this.votes.push(best * (scores[best] < 0 ? -1 : 1) + (scores[best] < 0 ? -0.5 : 0.5));
        if (this.votes.length >= 10) {
          const tally = new Map<number, number>();
          this.votes.forEach((v) => tally.set(v, (tally.get(v) ?? 0) + 1));
          const [winner] = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
          this.invert = winner < 0;
          this.maskIndex = Math.floor(Math.abs(winner));
          this.calibrated = true;
        }
      }

      const mask = masks[Math.min(this.maskIndex, masks.length - 1)];
      const f = mask.getAsFloat32Array();
      const data = new Uint8Array(f.length);
      const prev = smooth && this.prev && this.prev.length === f.length ? this.prev : null;
      for (let i = 0; i < f.length; i++) {
        const v = this.invert ? 1 - f[i] : f[i];
        const cur = v < 0 ? 0 : v > 1 ? 255 : v * 255;
        data[i] = prev ? (prev[i] * 0.4 + cur * 0.6) | 0 : cur | 0;
      }
      this.prev = data;
      out = { data, width: mask.width, height: mask.height };
    });

    this.lastMs = performance.now() - t0;
    return out;
  }

  dispose() {
    this.seg.close();
  }
}
