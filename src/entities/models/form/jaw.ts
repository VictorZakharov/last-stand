// A jaw cut from a creature's own head: one skull laid twice, on the head and on the jaw's joint, and parted along the
// line of its mouth and a seam running down and back from the mouth's corners. Shut, the two halves are the one shape
// again, a lip's shadow between them; open, the jaw turns on its hinge and the mouth's dark shows.
import type { Vec3Tuple } from '../../../engine/api/index.ts';
import type { Shape } from '../sdf';

export interface Mouth {
  /** the mouth's line: how high it is across the face (m on the head's joint) */
  line: (x: number) => number;
  /** its corner: how high and how far ahead, and how far back the seam runs a metre down */
  corner: { y: number; z: number };
  back: number;
  /** how far from the mouth's middle the parting reaches (m): the head's own size, and nothing of the body */
  reach: number;
}

/** how far each half reaches past the seam behind the mouth's corner (m): some three of a face's cells, so each one's
 *  edge ends under the other's whole skin (at 3 mm, less than a cell, both edges showed: a crack down the cheek) */
const LAP = 0.012;
/** how far ahead of its corner a mouth is shut whole (m) */
const CLOSED = 0.009;

const wide = (distance: Shape['distance']): Shape => ({ distance, centre: [0, 0, 0] as Vec3Tuple, radius: 2 });

/** What a head and its jaw are cut by: `room` out of the head, `rest` out of the jaw (each `gap` / 2 short of the
 *  line), and `lips`, `deep` m of the jaw's side of the cut, to darken. */
export function parted({ line, corner, back, reach }: Mouth, gap: number, deep: number): { room: Shape; rest: Shape; lips: Shape; roof: Shape } {
  const slope = Math.hypot(1, back);
  const under = (x: number, y: number, z: number): number => (
    Math.max(y - line(x), (corner.z - back * (corner.y - y) - z) / slope, Math.hypot(x, y - corner.y, z - corner.z) - reach)
  );
  // (the mouth's dark ends at its corners: along the seam behind them it drew a line down the cheek)
  const ahead = (z: number): number => corner.z + CLOSED - z;
  // (and there the halves lap over each other already: a gap round the corner and down the cheek read as a crack)
  const apart = (z: number): number => gap / 2 + (LAP + gap / 2) * Math.min(0, Math.max(-1, (z - corner.z - CLOSED) / CLOSED));
  return {
    room: wide((x, y, z) => under(x, y, z) - apart(z)),
    rest: wide((x, y, z) => -under(x, y, z) - apart(z)),
    lips: wide((x, y, z) => Math.max(-under(x, y, z) - gap / 2 - deep, ahead(z))),
    roof: wide((x, y, z) => Math.max(under(x, y, z) - gap / 2 - deep, ahead(z))),
  };
}
