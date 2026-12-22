// One logical packet can span several ordered SDK sends. Both directions use the same format.
// Keep fragments out of room.memory: a restart in the middle must never replay part of a command.
/** the room's fight servers, a portal group's fight to each: more would pass its share of the CPU and the memory */
export const FIGHTS = ['$fight', '$fight2'];
export const BATCH = 15_000;
export const MAX_PACKET = 120_000;
export const MAX_WAIT = 5000;
const PART = 7400; // Even if every byte needs JSON escaping again, the header and array still fit.
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
export const bytes = (text: string) => encoder.encode(text).byteLength;
let serial = 0;

interface Piece { piece: string; id: number; index: number; count: number }

export function split(text: string): Piece[] {
  const raw = encoder.encode(text);
  if (raw.length > MAX_PACKET) throw Error('Patch message is too large');
  const parts: string[] = [];
  for (let start = 0; start < raw.length;) {
    let end = Math.min(raw.length, start + PART);
    // A continuation byte belongs to the character before this boundary.
    while (end < raw.length && (raw[end] & 192) === 128) end--;
    parts.push(decoder.decode(raw.subarray(start, end)));
    start = end;
  }
  const id = ++serial;
  return parts.map((piece, index) => ({ piece, id, index, count: parts.length }));
}

/** One unfinished packet per ordered sender. Only complete JSON returns to normal routing. */
export class Assembly {
  private parts: string[] = [];
  private size = 0;
  private id = 0;
  private count = 0;

  append(packet: unknown): object | undefined {
    const { piece, id, index, count } = packet as Piece;
    if (!this.parts.length) {
      this.id = id;
      this.count = count;
    }
    if (typeof piece !== 'string' || !Number.isSafeInteger(id) || id !== this.id ||
        !Number.isInteger(count) || count < 2 || count > Math.ceil(MAX_PACKET / (PART - 3)) ||
        count !== this.count || index !== this.parts.length || index >= count) throw Error('Invalid Patch sequence');
    const length = bytes(piece);
    this.size += length;
    if (!length || length > PART || this.size > MAX_PACKET || (index + 1 < count && length < PART - 3)) {
      throw Error('Invalid Patch piece size');
    }
    this.parts.push(piece);
    if (this.parts.length === count) {
      const value = JSON.parse(this.parts.join(''));
      if (!value || typeof value !== 'object' || Array.isArray(value) || 'piece' in value) throw Error('Invalid Patch packet');
      return value;
    }
  }
}
