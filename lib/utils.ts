export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

/** Round down to an even integer (some encoders dislike odd dimensions). */
export const even = (v: number) => Math.max(2, Math.floor(v / 2) * 2);
