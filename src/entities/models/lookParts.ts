// A geometry's looks as the page sends them to the simplifying worker (`shadowDetail.ts`, `simplify.worker.ts`): its
// normals, colours and map coordinates each a copy of its own array, laid side by side into a rung's `Looks` where the
// simplifying is done. Laid side by side on the page, float by float, a partner's piece first seen at Hailfletch's
// first cast held that frame 6.5 ms (the 4080), where the copies are a few hundred microseconds.
import { LOOK_FLOATS, type Looks } from './simplifyIndex.ts';

/** One of a geometry's attributes as numbers: `size` a vertex. */
export interface LookPart {
  array: Float32Array;
  size: number;
}

/** What a rung keeps of a geometry's vertices besides their places: none of a colour or a map is white or 0. */
export interface LookParts {
  count: number;
  normal: LookPart;
  colour: LookPart | null;
  uv: LookPart | null;
}

/** The buffers `parts` holds, to hand over with a message. */
export function lookBuffers(parts: LookParts): ArrayBuffer[] {
  const buffers = [parts.normal.array.buffer as ArrayBuffer];
  if (parts.colour) buffers.push(parts.colour.array.buffer as ArrayBuffer);
  if (parts.uv) buffers.push(parts.uv.array.buffer as ArrayBuffer);
  return buffers;
}

/** `parts` laid side by side, `LOOK_FLOATS` a vertex: its normal, its colour, its map's place. */
export function looksFrom(parts: LookParts): Looks {
  const looks = new Float32Array(parts.count * LOOK_FLOATS);
  lay(looks, parts.count, 0, 3, parts.normal, 0);
  lay(looks, parts.count, 3, 3, parts.colour, 1);
  lay(looks, parts.count, 6, 2, parts.uv, 0);
  return looks;
}

/** `part`'s first `width` numbers of each vertex written into `looks` from each vertex's float `from`, or `none`. */
function lay(looks: Looks, count: number, from: number, width: number, part: LookPart | null, none: number): void {
  for (let i = 0; i < count; i++) {
    const at = i * LOOK_FLOATS + from;
    const read = part ? i * part.size : 0;
    for (let k = 0; k < width; k++) looks[at + k] = part ? part.array[read + k] : none;
  }
}
