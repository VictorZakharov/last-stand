// What grows on the Sporecaller and what he carries (m): shelf fungi on his mantle, small mushrooms on his robe's hem, a
// twisted rope with seed pods of light, and his staff, a twisted root whose prongs cage a pod.
import { mergeGeometries, Vec3, type Geometry, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import type { Tone } from '../../form/bodyForm';
import { shelf, toned } from '../../form/fungi';
import { placed, stood, tinted } from '../../form/pieces';
import { mixed, type Lie } from '../../form/robes';
import { lathe, taperTube } from '../../shapes';
import { TIP } from './rig';
import { GILL, ROOT, ROPE, SHELF } from './tones';

const TURN = Math.PI * 2;
const flat = (geometry: Geometry): Geometry => (geometry.index ? geometry.toNonIndexed() : geometry);
const joined = (parts: Geometry[]): Geometry => mergeGeometries(parts.map(flat))!;
/** Where each grows on the mantle: its turn (0 ahead), how far down, its radius. */
const SHELVES: [number, number, number][] = [
  [0.27, 0.42, 0.07], [0.22, 0.6, 0.058], [0.3, 0.66, 0.052], [0.25, 0.8, 0.046], [0.35, 0.5, 0.05], [0.2, 0.36, 0.042],
  [0.73, 0.42, 0.066], [0.78, 0.6, 0.056], [0.69, 0.64, 0.054], [0.75, 0.8, 0.044], [0.65, 0.48, 0.05], [0.81, 0.38, 0.04],
  [0.44, 0.52, 0.046], [0.57, 0.64, 0.052],
];
export function shelves(on: Lie): Geometry {
  const at = new Vec3();
  return joined(SHELVES.map(([u, v, r], i) => {
    on(u, v, at);
    const out = new Vec3(Math.sin(u * TURN), 0, Math.cos(u * TURN)).multiplyScalar(r * 0.2);
    const tilt = 0.16 * ((i % 3) - 1);
    return placed(shelf(r), [at.x + out.x, at.y + r * 0.12, at.z + out.z], [out.z * 6 + tilt, i, -out.x * 6 + tilt]);
  }));
}

/** A little mushroom `h` high, leaning `way`. */
function mushroom(h: number, at: Vec3Tuple, way: Vec3Tuple): Geometry {
  const cap = toned(lathe([[0.1 * h, 0.72 * h], [0.4 * h, 0.7 * h], [0.42 * h, 0.76 * h], [0.32 * h, 0.94 * h], [0.15 * h, 1.05 * h], [0.001, 1.08 * h]], 8),
    ({ y }) => (y < 0.74 * h ? GILL : mixed([0.62, 0.4, 0.2], [0.42, 0.2, 0.08], (y / h - 0.76) * 3)));
  const stalk = tinted(taperTube([new Vec3(0, -0.1 * h, 0), new Vec3(0.05 * h, 0.4 * h, 0), new Vec3(0, 0.76 * h, 0)], (t) => h * (0.1 - 0.03 * t), 3, 5), GILL);
  return stood(joined([cap, stalk]), at, way);
}

/** Clusters of them on the robe's lower part (`on`: its surface): the turn and depth of each, and its height. */
const CLUSTERS: [number, number, number][] = [
  [0.13, 0.74, 0.066], [0.155, 0.8, 0.052], [0.115, 0.83, 0.045], [0.85, 0.72, 0.06], [0.875, 0.79, 0.07], [0.83, 0.82, 0.05],
  [0.36, 0.78, 0.062], [0.385, 0.84, 0.048], [0.62, 0.76, 0.064], [0.645, 0.83, 0.05],
];
export function hemMushrooms(on: Lie): Geometry {
  const at = new Vec3();
  return joined(CLUSTERS.map(([u, v, h]) => {
    on(u, v, at);
    const out: Vec3Tuple = [Math.sin(u * TURN) * 0.4, 1, Math.cos(u * TURN) * 0.4];
    return mushroom(h, at.toArray(), out);
  }));
}

/** The seed pods' places round the rope: their turn and how far they hang. */
export const PODS: [number, number][] = [[0.3, 0.075], [0.62, 0.06], [-0.34, 0.066], [-0.68, 0.078]];
/** The rope round his waist (his hips' space), its middle a little ahead: he leans over it, and lay before it in front. */
export const ROPE_AT = { wide: 0.19, deep: 0.205, y: 0.088, ahead: 0.028 };
const podAt = ([turn, drop]: [number, number]): Vec3Tuple => (
  [Math.sin(turn) * (ROPE_AT.wide + 0.026), ROPE_AT.y - drop, Math.cos(turn) * (ROPE_AT.deep + 0.024) + ROPE_AT.ahead]
);
const POD = lathe.bind(null, [[0.001, -0.042], [0.013, -0.038], [0.0225, -0.022], [0.0245, -0.006], [0.019, 0.016], [0.011, 0.034], [0.007, 0.042]]);
export const pods = (): Geometry => joined(PODS.map((pod) => placed(POD(12), podAt(pod))));

/** Their strings and caps, and two mushrooms on the knot. */
export function podStrings(): Geometry {
  return joined([
    ...PODS.flatMap((pod) => {
      const [x, y, z] = podAt(pod);
      return [
        tinted(taperTube([new Vec3(x, y + 0.036, z), new Vec3(x * 0.97, ROPE_AT.y, z * 0.96)], () => 0.0036, 2, 5), ROPE),
        placed(tinted(lathe([[0.0125, 0], [0.0135, 0.008], [0.007, 0.018], [0.001, 0.019]], 8), SHELF), [x, y + 0.03, z]),
      ];
    }),
    mushroom(0.06, [0.115, 0.105, 0.12], [0.15, 1, 0.1]), mushroom(0.045, [0.135, 0.1, 0.1], [0.4, 1, 0.1]),
  ]);
}

/** The staff's line through his fist, `GRIP` beside the hand's joint (its fingers close round it there). */
export const GRIP = 0.024;
const TOP = 0.93;

/** Two roots twisted round each other, four prongs caging the pod, knots and a stub. */
export function staff(): Geometry {
  const wood = (points: Vec3[], r: (t: number) => number, segments: number, sides: number, light = 1): Geometry => (
    toned(taperTube(points, r, segments, sides), ({ y }) => ROOT.map((c) => c * light * (0.85 + 0.35 * Math.sin(y * 31 + light * 9) ** 2)) as Tone)
  );
  const lean = (t: number): number => GRIP + Math.sin(t * 9) * 0.012 * Math.min(1, Math.abs(t) * 4);
  const twisted = [0, 1, 2].map((k) => {
    const steps = 22;
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const y = -0.5 + (TOP + 0.5) * (i / steps);
      const turn = y * 11 + (k / 3) * TURN;
      return new Vec3(lean(y) + Math.cos(turn) * 0.0105, y, Math.sin(turn) * 0.0105);
    });
    return wood(points, (t) => 0.0135 + 0.003 * t, steps, 6, 0.8 + k * 0.22);
  });
  const prongs = Array.from({ length: 4 }, (_, k) => {
    const turn = (k / 4) * TURN + 0.4;
    const out = (r: number, y: number, round = 0): Vec3 => (
      new Vec3(GRIP * (1 - (y - TOP) / (TIP - TOP)) + Math.cos(turn + round) * r, y, Math.sin(turn + round) * r)
    );
    return wood([out(0.012, TOP - 0.08), out(0.03, TOP + 0.01), out(0.094, TIP - 0.07, 0.15), out(0.108, TIP + 0.02, 0.3), out(0.07, TIP + 0.115, 0.5), out(0.016, TIP + 0.135, 1.1)],
      (t) => 0.0165 * (1 - t * 0.55), 14, 6, 0.85 + (k % 2) * 0.3);
  });
  const stub = wood([new Vec3(lean(0.55), 0.55, 0), new Vec3(0.055, 0.6, 0.02), new Vec3(0.075, 0.655, 0.025)], (t) => 0.012 * (1 - t * 0.75), 4, 5);
  return joined([...twisted, ...prongs, stub]);
}
export const stavePod = (): Geometry => shapes.sphere(0.064, 16, 12).scale(1, 1.32, 1);
