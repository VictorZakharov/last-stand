// What is drawn on a creature's face rather than sculpted in it: an eye's dark rim, a nose's outline, a brow, a crack, each
// a strip, a patch or a thread laid on the face's surface before its eyes and mouth are cut. A face's net is some 5 mm a
// cell: a nose or an eyelid cut into it came out a smudge, and drawn on it has a clean edge at a few triangles.
import { floats, Geometry, Vec3 } from '../../../engine/api/index.ts';
import type { Node } from '../../../engine/api/index.ts';
import type { Joints } from '../rig';
import { taperTube } from '../shapes';
import type { BodyForm, Tone } from './bodyForm';
import { smoothed } from './strand';
import { atRest, tinted } from './pieces';

/** The front of a form at a place across and up, in the space of the joint it was asked for. */
export type OnFace = (x: number, y: number) => Vec3;
/** A place on a face: across, up (m). */
export type Spot = [number, number];

/** how far off the form what's drawn lies (m): the simplified net stands up to 1.5 mm off it */
const OFF = 0.002;

/** The front of `form` in `on`'s space, looked for from `from` m ahead. */
export function frontOf(form: BodyForm, j: Joints, on: Node = j.head, from = 0.2): OnFace {
  const field = form.field();
  const [at] = atRest(j.root, on);
  return (x, y) => {
    let z = from;
    while (z > -from && field(at.x + x, at.y + y, at.z + z) > 0) z -= 0.0008;
    return new Vec3(x, y, z);
  };
}

/** A strip between two lines round an opening (each pair its inner point and its outer, from the front turning left). */
export function ring(pairs: [Vec3, Vec3][], tone: Tone, side: 1 | -1 = 1): Geometry {
  return flat(pairs.flatMap(([inner, outer], i) => {
    const [nextIn, nextOut] = pairs[(i + 1) % pairs.length];
    return [inner, nextIn, outer, outer, nextIn, nextOut];
  }), tone, side);
}

/** A patch laid on the face within `edge`, round its `middle`. */
export function patch(onFace: OnFace, edge: Spot[], middle: Spot, tone: Tone): Geometry {
  // (in rings from the middle out, each on the surface: one fan sank into the bulge it lay over)
  const at = (i: number, share: number): Vec3 => {
    const [x, y] = edge[i % edge.length];
    return onFace(middle[0] + (x - middle[0]) * share, middle[1] + (y - middle[1]) * share).add(new Vec3(0, 0, OFF * 1.5));
  };
  const rings = [0, 0.4, 0.75, 1];
  return flat(edge.flatMap((_, i) => rings.slice(1).flatMap((outer, k) => {
    const inner = rings[k];
    const [a, b, c, d] = [at(i, inner), at(i + 1, inner), at(i, outer), at(i + 1, outer)];
    return k ? [a, b, c, c, b, d] : [a, d, c];
  })), tone, 1);
}

/** `edge`'s left half, from its top down, with its mirror image. */
export const mirrored = (edge: Spot[]): Spot[] => [...edge, ...edge.slice(1, -1).reverse().map(([x, y]): Spot => [-x, y])];

/** Triangles facing ahead, of one tone: `side` -1 turns round what a mirror turned. */
export function flat(points: Vec3[], tone: Tone, side: 1 | -1): Geometry {
  const wound = side > 0 ? points : points.flatMap((_, i) => (i % 3 ? [] : [points[i], points[i + 2], points[i + 1]]));
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(wound.flatMap((point) => point.toArray()), 3));
  geometry.computeVertexNormals();
  geometry.setAttribute('uv', floats(new Float32Array(wound.length * 2), 2));
  return tinted(geometry, tone);
}

/** A thread lying on the face through `points`, `r` m thick times `thick` of how far along it is. */
export function thread(onFace: OnFace, points: Spot[], r: number, thick: (t: number) => number, tone: Tone): Geometry {
  const curve = smoothed(points.map(([x, y]) => [x, y, 0]), 4).map(([x, y]) => onFace(x, y).add(new Vec3(0, 0, r * 0.5)));
  return tinted(taperTube(curve, (t) => r * thick(t), curve.length - 1, 4), tone);
}

/** The rim of an eye: a strip on the face round `lids` (the opening's edge, from its inner corner over the top), `wide` m
 *  outside it at each of its points, `flick` carrying its outer end out and up to a point (m, how far at each). */
export interface EyeRim {
  lids: Spot[];
  middle: Spot;
  wide: (x: number, y: number) => number;
  flick?: (x: number, y: number) => Spot;
  /** how far inside the opening's edge it begins (m) */
  inside: number;
}

export function eyeRim(onFace: OnFace, { lids, middle, wide, flick = () => [0, 0], inside }: EyeRim, tone: Tone, side: 1 | -1): Geometry {
  const round = smoothed([...lids, lids[0]].map(([x, y]) => [x, y, 0]), 3).slice(0, -1);
  return ring(round.map(([x, y]) => {
    const far = Math.hypot(x - middle[0], y - middle[1]);
    const [awayX, awayY] = [(x - middle[0]) / far, (y - middle[1]) / far];
    const point = (by: number, [outX, outY]: Spot): Vec3 => (
      onFace((x + awayX * by + outX) * side, y + awayY * by + outY).add(new Vec3(awayX * side * OFF * 0.4, awayY * OFF * 0.4, OFF))
    );
    return [point(-inside, [0, 0]), point(wide(x, y), flick(x, y))];
  }), tone, side);
}
