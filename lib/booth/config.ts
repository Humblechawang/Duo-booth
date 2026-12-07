import type { BoothSettings } from "./types";

export const SHOT_COUNT = 4;
export const SHOT_COUNT_OPTIONS = [1, 2, 3, 4, 5, 6] as const;
export const PAUSE_MS = 1100;
export const TIMER_OPTIONS = [3, 5, 10] as const;

export const FRAME_ASPECT = 4 / 3;
/** Each partner owns one half of a duo frame: 2:3 portrait. */
export const HALF_ASPECT = FRAME_ASPECT / 2;

/** Live (streamed) picture sizes, kept small so the link stays fast. */
export const LIVE_DUO = { width: 600, height: 900 } as const;
export const LIVE_SOLO = { width: 960, height: 720 } as const;
export const MAX_STILL_HEIGHT = 1620;

export const SOLO_ROOM = "solo";

export const DEFAULT_SETTINGS: BoothSettings = {
  frame: "classic",
  shotCount: SHOT_COUNT,
  photoLayout: "side-by-side",
  printFormat: "grid",
  layout: "split",
  backdrop: "camera",
  // Start with the raw camera image; a film look is opt-in.
  grade: "clean-studio",
  strength: 1,
  timer: 3,
};

/** Hosted MediaPipe assets (pinned to the installed package version). */
export const MEDIAPIPE = {
  wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm",
  segmenter:
    "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite",
  hands:
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
} as const;
