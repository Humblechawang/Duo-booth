import type { GradeId } from "@/lib/booth/types";
import { FilmRenderer } from "./film-renderer";

let glCanvas: HTMLCanvasElement | null = null;
let renderer: FilmRenderer | null = null;
const cache = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();

/**
 * Applies a film grade to a raw shot (cached per image + grade + strength),
 * so the grade can be swapped in the editor without re-shooting.
 */
export function gradeCanvas(
  src: HTMLCanvasElement,
  grade: GradeId,
  strength: number,
  seed = 1,
): HTMLCanvasElement {
  if (strength <= 0.001) return src;
  const key = `${grade}:${strength.toFixed(2)}:${seed}`;
  let per = cache.get(src);
  if (!per) cache.set(src, (per = new Map()));
  const hit = per.get(key);
  if (hit) return hit;

  glCanvas ??= document.createElement("canvas");
  glCanvas.width = src.width;
  glCanvas.height = src.height;
  renderer ??= new FilmRenderer(glCanvas, { preserveDrawingBuffer: true });
  renderer.render(src, {
    layout: "single",
    grade,
    flipLeft: false,
    strength,
    time: seed * 1.713,
  });

  const out = document.createElement("canvas");
  out.width = src.width;
  out.height = src.height;
  out.getContext("2d")!.drawImage(glCanvas, 0, 0);
  per.set(key, out);
  return out;
}
