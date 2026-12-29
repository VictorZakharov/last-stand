// Lunaveil's joints. Each wing bends at a second joint half way out, so its tip lags behind the beat, and the
// hindwing's streamer hangs on two more. The two breast plates part over the heart.
import { Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { joint } from '../../../rig';

/** how high she hovers (m) */
export const HOVER = 2.1;
/** where each wing's shoulder lies on her body, the left's */
const SHOULDER = { fore: [0.19, 0.21, -0.17], hind: [0.18, 0.01, -0.25] } as const;
/** where each wing bends, and the streamer's two joints, from the wing's shoulder (the left's) */
export const BENDS = {
  fore: [1.32, 0.3, 0.12], hind: [0.72, -0.62, -0.5], trail: [0.74, -1.1, -1.0], end: [0.98, -1.62, -1.5],
} as const;

const mirrored = ([x, y, z]: readonly [number, number, number], s: number): Vec3Tuple => [x * s, y, z];
const between = (from: readonly number[], to: readonly number[]): Vec3Tuple =>
  [to[0] - from[0], to[1] - from[1], to[2] - from[2]];

function wings(body: Node, s: number) {
  const upper = joint(body, ...mirrored(SHOULDER.fore, s));
  const lower = joint(body, ...mirrored(SHOULDER.hind, s));
  const lowerTip = joint(lower, ...mirrored(BENDS.hind, s));
  const trail = joint(lowerTip, ...mirrored(between(BENDS.hind, BENDS.trail), s));
  return {
    upper, upperTip: joint(upper, ...mirrored(BENDS.fore, s)),
    lower, lowerTip, trail, trailEnd: joint(trail, ...mirrored(between(BENDS.trail, BENDS.end), s)),
  };
}

export function mothRig() {
  const root = new Node(), body = joint(root, 0, HOVER), head = joint(body, 0, 0.36, 0.27);
  const heart = joint(body, 0, -0.2, 0.41), tail = joint(body, 0, -0.42, -0.1);
  const tailEnd = joint(tail, 0, -0.52, -0.24);
  const sides = [1, -1].map(s => ({
    s, ...wings(body, s),
    feeler: joint(head, s * 0.13, 0.25, 0.08), plate: joint(body, s * 0.31, -0.1, 0.33),
    claws: joint(body, s * 0.25, -0.06, 0.24), legs: joint(body, s * 0.23, -0.3, 0.06),
  }));
  // The dedicated fight keeps the central mass for aim tests, without any of the display geometry.
  const stand = () => [
    { on: body, geometry: shapes.sphere(1, 12, 8).scale(0.54, 0.73, 0.53) },
    { on: head, geometry: shapes.sphere(0.4, 12, 8) },
    { on: tail, geometry: shapes.sphere(1, 12, 8).scale(0.33, 0.52, 0.33).translate(0, -0.4, -0.2) },
  ];
  return { root, body, head, heart, tail, tailEnd, sides, stand };
}
export type MothRig = ReturnType<typeof mothRig>;
