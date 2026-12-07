export type GradeId =
  | "clean-studio" | "kodak-gold" | "portra-soft" | "fuji-pro" | "bw-noir"
  | "dreamy-halation" | "vintage-fade" | "cinematic" | "golden-hour"
  | "cool-blue" | "rose-tint" | "disposable" | "polaroid" | "sepia" | "pastel";

/** Duo layouts. `same` puts both people on one shared backdrop. */
export type LayoutMode = "split" | "same";

/** `camera` keeps your own room; everything else needs person segmentation. */
export type BackdropId = string;

export type TriggerMode = "manual" | "gesture";

export type ViewfinderStyle = "clean" | "camcorder" | "film" | "polaroid";
export type FrameId = "classic" | "noir" | "film" | "kraft" | "blush" | "midnight";
export type PhotoLayout = "side-by-side" | "stacked";
export type PrintFormat = "strip" | "grid" | "scrapbook";

/** Settings both people share (either can change them, last write wins). */
export interface BoothSettings {
  frame: FrameId;
  shotCount: number;
  photoLayout: PhotoLayout;
  printFormat: PrintFormat;
  layout: LayoutMode;
  backdrop: BackdropId;
  grade: GradeId;
  /** 0..1 blend between the original image and the film grade. */
  strength: number;
  /** Countdown seconds before each shot. */
  timer: number;
}

/**
 * One captured frame. Images are RAW (no film grade) and already mirrored /
 * backdropped, so the grade, frame and effects can still be changed later.
 * `a` is slot 0 (the host); `b` is slot 1. Solo shots have `b === null` and
 * are a single 4:3 picture.
 */
export interface Shot {
  a: HTMLCanvasElement;
  b: HTMLCanvasElement | null;
}

export type SequenceStatus = "idle" | "counting" | "flash" | "pause" | "done";

export interface SequenceState {
  status: SequenceStatus;
  shotIndex: number;
  count: number | null;
}
