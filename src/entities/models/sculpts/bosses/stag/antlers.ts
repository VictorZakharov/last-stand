// The Stag of Ash's antlers (m, its head's space): two great beams of burnt branch swept out and up, seven tines on each,
// a flame at every tine; and the stakes they break into as it sheds them.
import { floats, Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { together } from '../../../form/forged';
import { tongues } from '../../../form/flames';
import { DEAD } from '../../../form/staves';
import { taperTube } from '../../../shapes';
import { LIMBS, mirrored, PEDICLE, TIPS, type Limb } from './tines';
import { CHAR, DRIED, NOSE } from './tones';

const [X, Y, Z] = PEDICLE;
/** how deep its furrows are at its root (m) */
const FLUTE = 0.017;

/** A limb of burnt branch: its bark ridged along it, knotted a little, dried pale towards its end. */
function limb({ path, from, to, segments, sides }: Limb, side: 1 | -1, seed: number): Geometry {
  const points = path.map((at) => new Vec3(...mirrored(side)(at)));
  const geometry = taperTube(points, (t) => {
    const knot = 1 + 0.07 * Math.sin(t * segments * 0.9 + seed) + 0.05 * Math.sin(t * segments * 2.1 + seed * 2);
    return (from + (to - from) * t ** 0.8) * knot * (t > 0.985 ? 0.8 : 1);
  }, segments, sides);
  return barked(fluted(geometry, path.length, seed), sides, seed);
}

/** Ridges and furrows run its length, winding a little: dead wood's, and a deer's antler's. */
function fluted(geometry: Geometry, winds: number, seed: number): Geometry {
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [round, t] = [uv.getX(i) * Math.PI * 2, uv.getY(i)];
    const flute = 0.6 * Math.sin(round * 4 + t * winds * 0.7 + seed) + 0.4 * Math.sin(round * 3 - t * winds * 1.3 + seed * 3);
    const by = FLUTE * flute * (1 - t);
    position.setXYZ(i, position.getX(i) + normal.getX(i) * by, position.getY(i) + normal.getY(i) * by, position.getZ(i) + normal.getZ(i) * by);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Its colours round it and along it, and its cracks' heat: glowing at its root and faintly at its tip. */
function barked(geometry: Geometry, sides: number, seed: number): Geometry {
  const { position, uv } = geometry.attributes;
  const colours: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const [round, t] = [uv.getX(i), uv.getY(i)];
    const ridge = 0.8 + 0.34 * Math.abs(Math.sin(round * Math.PI * 4 + seed + t * 3));
    const dried = Math.max(0, (t - 0.55) / 0.45) * 0.55;
    colours.push(...CHAR.map((c, k) => (c + (DRIED[k] - c) * dried) * ridge));
    uv.setXY(i, -0.95 + 0.95 * Math.max(0, 1 - t * 9) + 0.75 * Math.max(0, (t - 0.86) / 0.14), 0);
  }
  geometry.setAttribute('color', floats(colours, 3));
  return geometry;
}

export const antlers = (): Geometry => together(
  ([1, -1] as const).flatMap((side) => LIMBS.map((one, i) => limb(one, side, i * 1.7 + (side > 0 ? 0 : 0.8)))),
);

/** A flame on each of `tips`, its foot round the wood's end. */
const flamesOn = (tips: Vec3Tuple[], high: number): Geometry => together(tips.map(([x, y, z], i) => (
  tongues(
    high * (0.9 + 0.35 * ((i * 0.618) % 1)), [x, y - high * 0.06, z],
    [0.07 * Math.sin(i * 2.4), 0.07 * Math.cos(i * 1.7)], i * 2.1,
  )
)));

export const antlerFlames = (): Geometry => flamesOn(TIPS, 0.36);

/** What stays on its brow once they're shed: each pedicle's stump, broken, its heart alight. */
export const stumps = (): Geometry => together(([1, -1] as const).map((side) => (
  barked(taperTube([new Vec3(X * side, Y, Z), new Vec3((X + 0.03) * side, Y + 0.15, Z - 0.02)], (t) => 0.128 - 0.012 * t, 2, 9), 9, side)
)));

/** A stake's tines: [how far up it, which side, how far out and up it goes]. */
const STAKE_TINES: [number, 1 | -1, number, number][] = [[0.48, 1, 0.42, 0.62], [0.68, -1, 0.36, 0.52]];

function stakeLimbs(long: number, i: number): { limbs: Limb[]; tips: Vec3Tuple[] } {
  const lean = i % 2 ? 1 : -1;
  const at = (t: number): number => 0.06 * lean * Math.sin(t * 5);
  const beam: Limb = {
    path: [[0, 0, 0], [at(0.35), long * 0.35, 0.04], [at(0.7), long * 0.7, 0], [0.02, long, 0.05]], from: 0.135, to: 0.03, segments: 13, sides: 8,
  };
  const tines = STAKE_TINES.map(([t, side, out, up]): Limb => ({
    path: [[at(t), long * t, 0.02], [at(t) + side * out * 0.6, long * t + up * 0.35, 0.05], [at(t) + side * out, long * t + up, 0.03]],
    from: 0.066, to: 0.022, segments: 7, sides: 6,
  }));
  const limbs = [beam, ...tines];
  return { limbs, tips: limbs.map(({ path }) => path[path.length - 1]) };
}

/** One stake of its shed antlers on its own joint, its butt at the joint, `long` m tall, two tines off it. */
export const stake = (long: number, i: number): Geometry => (
  together(stakeLimbs(long, i).limbs.map((one, k) => limb(one, 1, i * 2.1 + k)))
);
export const stakeFlames = (long: number, i: number): Geometry => flamesOn(stakeLimbs(long, i).tips, 0.32);

/** A hoof on its joint: two toes of smooth black horn, their front long, a cleft between them. */
export function hoof(): Geometry {
  const toes = [1, -1].map((side) => {
    const rings: [number, number, number, number][] = [
      // (height, half its width, its back, its front)
      [0.1, 0.055, -0.07, 0.13], [0.02, 0.068, -0.1, 0.19], [-0.12, 0.078, -0.12, 0.26], [-0.2, 0.08, -0.12, 0.29], [-0.21, 0.066, -0.1, 0.27],
    ];
    return toe(rings, side as 1 | -1);
  });
  return together(toes);
}

function toe(rings: [number, number, number, number][], side: 1 | -1): Geometry {
  const around = 10;
  const points = rings.map(([y, half, back, front]) => Array.from({ length: around }, (_, k) => {
    const turn = (k / around) * Math.PI * 2;
    const ahead = Math.cos(turn);
    const z = (front + back) / 2 + ((front - back) / 2) * ahead;
    // (narrower to its front, its inner face flat against the other's)
    const across = Math.sin(turn) * half * (1 - 0.25 * Math.max(0, ahead));
    return new Vec3(side * (half + 0.012) + (across * side > 0 ? across : across * 0.86), y, z);
  }));
  const geometry = taperTube([new Vec3(0, 0, 0), new Vec3(0, -1, 0)], () => 1, rings.length - 1, around);
  const { position, uv } = geometry.attributes;
  const foot = points[rings.length - 1];
  const under = foot.reduce((sum, at) => sum.add(at), new Vec3()).multiplyScalar(1 / around);
  const last = position.count - 1;
  // (which way round a tube down -y runs: read off its first ring)
  const turnOf = (k: number): number => Math.round((Math.atan2(position.getX(k), position.getZ(k)) / (Math.PI * 2)) * around);
  const round = Array.from({ length: around + 1 }, (_, k) => ((turnOf(k) % around) + around) % around);
  const colours: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const row = Math.floor(i / (around + 1));
    const at = i === last ? under : points[row][round[i % (around + 1)]];
    position.setXYZ(i, at.x, at.y, at.z);
    uv.setXY(i, 0.3, DEAD);
    const worn = 0.55 + 0.35 * (row / rings.length);
    colours.push(...NOSE.map((c) => c * worn * 1.5));
  }
  geometry.setAttribute('color', floats(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}
