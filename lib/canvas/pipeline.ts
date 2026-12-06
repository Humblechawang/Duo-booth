import type { BackdropId, LayoutMode } from "@/lib/booth/types";
import { LIVE_DUO, LIVE_SOLO, MAX_STILL_HEIGHT, HALF_ASPECT, FRAME_ASPECT } from "@/lib/booth/config";
import { even } from "@/lib/utils";
import { backdropKind } from "./backdrops";
import { HalfCompositor, type CompositeParams } from "./half-compositor";
import { PersonSegmenter, type PersonMask } from "@/lib/mediapipe/segmenter";

export interface PipelineConfig {
  duo: boolean;
  slot: 0 | 1;
  layout: LayoutMode;
  backdrop: BackdropId;
  mirror: boolean;
}

export type SegStatus = "idle" | "loading" | "ready" | "failed";

/**
 * Owns this person's outgoing picture: camera -> (segmentation) -> composited
 * opaque canvas. The live canvas is what the partner receives (captureStream)
 * and what we show for our own half. `capture()` renders the same picture at
 * full camera resolution for the final photo.
 */
export class LocalPipeline {
  private live: HalfCompositor | null = null;
  private still: HalfCompositor | null = null;
  private segmenter: PersonSegmenter | null = null;
  private segLoad: Promise<void> | null = null;
  private mask: PersonMask | null = null;
  private video: HTMLVideoElement | null = null;
  private raf = 0;
  private frame = 0;
  private lastVideoTime = -1;
  private renderConfigChanged = true;
  private cfg: PipelineConfig = {
    duo: false, slot: 0, layout: "split", backdrop: "camera", mirror: true,
  };
  segStatus: SegStatus = "idle";
  onSegStatus?: (s: SegStatus) => void;

  get canvas(): HTMLCanvasElement | null {
    return this.live?.canvas ?? null;
  }

  /** 30 fps opaque stream for the partner. */
  captureStream(): MediaStream | null {
    return this.live ? this.live.canvas.captureStream(30) : null;
  }

  private size() {
    return this.cfg.duo ? LIVE_DUO : LIVE_SOLO;
  }

  start(video: HTMLVideoElement, cfg: PipelineConfig) {
    this.video = video;
    this.cfg = cfg;
    const { width, height } = this.size();
    this.live ??= new HalfCompositor(width, height);
    this.live.resize(width, height);
    this.ensureSegmenter();
    cancelAnimationFrame(this.raf);
    const loop = () => {
      this.tick();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  update(cfg: Partial<PipelineConfig>) {
    this.renderConfigChanged = true;
    const wasDuo = this.cfg.duo;
    this.cfg = { ...this.cfg, ...cfg };
    if (wasDuo !== this.cfg.duo && this.live) {
      const { width, height } = this.size();
      this.live.resize(width, height);
      this.mask = null;
    }
    this.ensureSegmenter();
  }

  private needsMask() {
    return backdropKind(this.cfg.backdrop) !== "camera";
  }

  private setStatus(s: SegStatus) {
    this.segStatus = s;
    this.onSegStatus?.(s);
  }

  private ensureSegmenter() {
    if (!this.needsMask() || this.segmenter || this.segLoad) return;
    this.setStatus("loading");
    this.segLoad = PersonSegmenter.create()
      .then((s) => {
        this.segmenter = s;
        this.setStatus("ready");
      })
      .catch((e) => {
        console.error("Segmentation unavailable", e);
        this.setStatus("failed");
      });
  }

  private params(): CompositeParams {
    const { duo, slot, layout, backdrop, mirror } = this.cfg;
    let bgRect: CompositeParams["bgRect"] = [0, 0, 1, 1];
    if (duo) bgRect = layout === "same" ? [slot * 0.5, 0, 0.5, 1] : [0.25, 0, 0.5, 1];
    return { flip: mirror, backdrop, bgRect };
  }

  private aspect() {
    return this.cfg.duo ? HALF_ASPECT : FRAME_ASPECT;
  }

  private tick() {
    const video = this.video;
    const live = this.live;
    if (!video || !live || video.readyState < 2) return;
    if (video.currentTime === this.lastVideoTime && !this.renderConfigChanged) return;
    this.lastVideoTime = video.currentTime;
    this.renderConfigChanged = false;
    this.frame++;

    if (this.needsMask() && this.segmenter) {
      // Back off when the model is slow so the video never stutters.
      const skip = this.segmenter.lastMs > 24 ? 2 : 1;
      if (this.frame % skip === 0) {
        const m = this.segmenter.segment(video, this.aspect(), this.cfg.mirror);
        if (m) {
          this.mask = m;
          live.setMask(m.data, m.width, m.height);
        }
      }
    } else if (!this.needsMask() && this.mask) {
      this.mask = null;
      live.setMask(null);
    }
    live.render(video, this.params());
  }

  /** Full-resolution, ungraded picture of this person right now. */
  capture(): HTMLCanvasElement | null {
    const video = this.video;
    if (!video?.videoWidth) return null;
    const aspect = this.aspect();

    let w = video.videoWidth, h = video.videoHeight;
    if (w / h > aspect) w = h * aspect;
    else h = w / aspect;
    const cap = MAX_STILL_HEIGHT / h;
    if (cap < 1) { w *= cap; h *= cap; }
    const W = even(w), H = even(h);

    this.still ??= new HalfCompositor(W, H);
    this.still.resize(W, H);
    const useMask = this.needsMask() && this.mask;
    if (useMask) this.still.setMask(this.mask!.data, this.mask!.width, this.mask!.height);
    else this.still.setMask(null);
    this.still.render(video, this.params());
    return this.still.snapshot();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.live?.dispose();
    this.still?.dispose();
    this.segmenter?.dispose();
    this.live = this.still = null;
    this.segmenter = null;
    this.segLoad = null;
    this.lastVideoTime = -1;
    this.renderConfigChanged = true;
  }
}
