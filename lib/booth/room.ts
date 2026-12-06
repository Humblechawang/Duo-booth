import { SOLO_ROOM } from "./config";

// No 0/o/1/i/l: easy to read out loud over a call.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const ROOM_RE = /^[a-z0-9]{3}-[a-z0-9]{3}$/;

export function generateRoomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const c = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]);
  return `${c.slice(0, 3).join("")}-${c.slice(3).join("")}`;
}

export function normalizeRoomId(raw: string): string | null {
  let id = decodeURIComponent(raw).trim().toLowerCase();
  if (id === SOLO_ROOM) return SOLO_ROOM;
  if (/^[a-z0-9]{6}$/.test(id)) id = `${id.slice(0, 3)}-${id.slice(3)}`;
  return ROOM_RE.test(id) ? id : null;
}

/** Accepts a full invite link, `/booth/k9x-2m4`, `k9x-2m4` or `k9x2m4`. */
export function parseRoomInput(input: string): string | null {
  const text = input.trim().toLowerCase();
  const fromUrl = text.match(/booth\/([a-z0-9]{3}-?[a-z0-9]{3})/);
  return normalizeRoomId(fromUrl ? fromUrl[1] : text.replace(/\s+/g, ""));
}
