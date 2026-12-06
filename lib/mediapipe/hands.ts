import { MEDIAPIPE } from "@/lib/booth/config";

type Landmarker = import("@mediapipe/tasks-vision").HandLandmarker;
type Pt = { x: number; y: number };

export type HeartKind = "none" | "finger" | "both";

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

function isFingerHeart(h: Pt[]): boolean {
  const size = dist(h[0], h[9]);
  if (size < 0.02) return false;
  if (dist(h[4], h[8]) > size * 0.5) return false; // thumb and index meet
  const curled = [[12, 10], [16, 14], [20, 18]].filter(
    ([tip, pip]) => dist(h[tip], h[0]) < dist(h[pip], h[0]) * 1.02,
  ).length;
  return curled >= 2;
}

function isTwoHandHeart(a: Pt[], b: Pt[]): boolean {
  const size = (dist(a[0], a[9]) + dist(b[0], b[9])) / 2;
  if (size < 0.03) return false;
  const topsMeet = dist(a[8], b[8]) < size * 1.1;
  const thumbsMeet = dist(a[4], b[4]) < size * 1.1;
  // Index fingers form the top bumps, thumbs the point at the bottom.
  const shape = a[4].y > a[8].y && b[4].y > b[8].y;
  return topsMeet && thumbsMeet && shape;
}

export function classifyHeart(hands: Pt[][]): HeartKind {
  if (hands.length >= 2 && isTwoHandHeart(hands[0], hands[1])) return "both";
  if (hands.some(isFingerHeart)) return "finger";
  return "none";
}

export class HeartDetector {
  private lastTs = 0;
  private constructor(private lm: Landmarker) {}

  static async create(): Promise<HeartDetector> {
    const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE.wasm);
    const make = (delegate: "GPU" | "CPU") =>
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MEDIAPIPE.hands, delegate },
        runningMode: "VIDEO",
        numHands: 2,
      });
    try {
      return new HeartDetector(await make("GPU"));
    } catch {
      return new HeartDetector(await make("CPU"));
    }
  }

  detect(video: HTMLVideoElement): HeartKind {
    if (!video.videoWidth) return "none";
    const ts = Math.max(performance.now(), this.lastTs + 1);
    this.lastTs = ts;
    const res = this.lm.detectForVideo(video, ts);
    return classifyHeart(res.landmarks ?? []);
  }

  dispose() {
    this.lm.close();
  }
}
