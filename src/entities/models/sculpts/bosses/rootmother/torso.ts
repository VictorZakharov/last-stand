// The Rootmother's trunk from the stump up (m, the root's space): roots grown into a mother's shape. A belly of roots
// wound across one another, a chest of two broad knots of them, two great roots crossing it from her shoulders, and a
// neck of cords drawn up under her jaw; dark old wood behind them all. (As bark with a face in it she was a post.)
import { Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { Tone } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { cordsOf, grooveOf, skinnedBy, type Cord, type CordLook, type Weigh } from '../../../form/cords';
import { litAt } from '../../../form/eyes';
import { tinted } from '../../../form/pieces';
import { mixed } from '../../../form/robes';
import { noise3, taperTube } from '../../../shapes';
import { joined } from '../../barkhulk/growth';
import { grid } from './grid';
import type { RootmotherRig } from './rig';
import { MOSS, SAP, WOOD, WOOD_DARK, WOOD_PALE, WOOD_WARM } from './tones';

/** the joints her trunk's skin moves with, in the order `weighed` numbers them */
export const trunkJoints = ({ waist, chest, neck, head }: RootmotherRig): Node[] => [waist, chest, neck, head];
/** where one joint of it hands over to the next (its middle, and half the band, m up) */
const BANDS: [at: number, half: number][] = [[3.72, 0.32], [4.86, 0.16], [5.2, 0.1]];
/** The joints that move a point of her trunk, by its height. */
export const weighed: Weigh = (_x, y) => {
  const past = BANDS.map(([at, half]) => smooth(at - half, at + half, y));
  const says = [1 - past[0], past[0] * (1 - past[1]), past[1] * (1 - past[2]), past[2]];
  return says.flatMap((share, bone): [number, number][] => (share > 0.001 ? [[bone, share]] : []));
};

/** her trunk's half sizes at a height, to the middles of the roots it's made of: across, ahead */
const TRUNK: [y: number, across: number, ahead: number][] = [
  [2.4, 0.52, 0.46], [2.85, 0.47, 0.41], [3.2, 0.365, 0.315], [3.5, 0.315, 0.275], [3.85, 0.36, 0.305], [4.2, 0.5, 0.37],
  [4.45, 0.57, 0.36], [4.65, 0.5, 0.29], [4.8, 0.32, 0.225], [4.95, 0.215, 0.2], [5.15, 0.19, 0.185], [5.35, 0.19, 0.175],
];
function trunkAt(y: number): [across: number, ahead: number] {
  const next = Math.max(1, TRUNK.findIndex(([high]) => high >= y));
  const [from, to] = [TRUNK[next - 1], TRUNK[next]];
  const t = smooth(from[0], to[0], y);
  return [from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
}
/** A point on her trunk, `turn` round it from her front to her left, `y` up, `off` of its half sizes out. */
function on(turn: number, y: number, off = 1): Vec3Tuple {
  const [across, ahead] = trunkAt(y);
  return [Math.sin(turn) * across * off, y, Math.cos(turn) * ahead * off];
}

/** A root winding up her trunk: round from `turn` by `winds` between two heights. */
interface Winding { turn: number; winds: number; from: number; to: number; r: number; off: number; tone: Tone; strands?: number }
function wound({ turn, winds, from, to, r, off, tone, strands = 3 }: Winding, i: number): Cord {
  const steps = Math.max(5, Math.round((to - from) / 0.24));
  const shares = Array.from({ length: steps + 1 }, (_, k) => k / steps);
  return {
    points: shares.map((t) => on(turn + winds * t + 0.05 * Math.sin(t * 8 + i * 2.3), from + (to - from) * t, off)),
    // (each thins away into the wood where it ends)
    radii: shares.map((t) => r * (1 + 0.12 * Math.sin(t * 9 + i * 1.7)) * (1 - 0.55 * smooth(0.72, 1, t))),
    tone, strands, twist: 0.35 + 0.2 * Math.sin(i * 1.9), rings: 2,
  };
}

const TURN = Math.PI * 2;
/** her belly: roots one way round her, and those of the other way showing between them */
const BELLY: Winding[] = [
  ...Array.from({ length: 9 }, (_, k): Winding => (
    { turn: 0.2 + (k / 9) * TURN, winds: 1.15, from: 2.42, to: 4.2, r: 0.088 + 0.018 * ((k * 5) % 3), off: 1.0,
      tone: k % 3 === 1 ? WOOD_WARM : WOOD, strands: 3 })),
  ...Array.from({ length: 8 }, (_, k): Winding => (
    { turn: 0.55 + (k / 8) * TURN, winds: -0.9, from: 2.42, to: 4.1, r: 0.075, off: 0.9, tone: WOOD_WARM, strands: 3 })),
];
/** up her back, under her hair, and up her sides out to her shoulders */
const BACK: Winding[] = [1.75, 2.2, 2.8, -2.8, -2.2, -1.75].map((turn, k): Winding => (
  { turn, winds: -0.12 * Math.sign(turn), from: 3.5, to: 4.78, r: 0.15, off: 0.93, tone: k % 2 ? WOOD : WOOD_WARM, strands: 3 }));

/** how much broader her chest is than its roots are laid out here */
const BROAD = 1.08;
/** What each side of her chest has (her left's; `side` -1 mirrors it). */
function chestOf(side: 1 | -1): Cord[] {
  const at = (points: Vec3Tuple[]): Vec3Tuple[] => points.map(([x, y, z]) => [x * side * BROAD, y, z]);
  const cord = (points: Vec3Tuple[], radii: number[], tone: Tone, more: Partial<Cord> = {}): Cord => (
    { points: at(points), radii, tone, strands: 5, twist: 0.12 * side, rings: 3, sides: 3, ...more });
  return [
    // her breast: a broad knot of root from her breastbone round and up into her shoulder, and one over it
    cord([[0.03, 3.98, 0.29], [0.13, 4.02, 0.335], [0.3, 4.1, 0.335], [0.45, 4.27, 0.24], [0.56, 4.5, 0.09]],
      [0.045, 0.125, 0.165, 0.15, 0.09], WOOD),
    cord([[0.03, 4.34, 0.31], [0.16, 4.33, 0.33], [0.34, 4.42, 0.28], [0.5, 4.56, 0.15], [0.6, 4.62, 0.02]],
      [0.05, 0.115, 0.135, 0.12, 0.08], WOOD_PALE),
    // under it, her ribs: roots from her side round to her front
    cord([[0.4, 3.98, -0.06], [0.37, 3.86, 0.13], [0.24, 3.78, 0.265], [0.07, 3.7, 0.31]], [0.09, 0.085, 0.075, 0.04],
      WOOD_WARM, { strands: 3, rings: 3 }),
    cord([[0.36, 3.78, -0.1], [0.34, 3.64, 0.1], [0.23, 3.54, 0.225], [0.08, 3.45, 0.275]], [0.085, 0.08, 0.07, 0.035], WOOD,
      { strands: 3, rings: 3 }),
    // her side, from her hip out to under her arm
    cord([[0.34, 3.1, 0.12], [0.34, 3.45, 0.06], [0.41, 3.85, 0.02], [0.52, 4.2, 0.0], [0.56, 4.45, -0.04]],
      [0.09, 0.095, 0.12, 0.14, 0.1], WOOD_WARM, { rings: 3 }),
    // from her neck out over her shoulder
    cord([[0.09, 5.12, -0.1], [0.15, 4.93, -0.1], [0.32, 4.79, -0.06], [0.5, 4.71, -0.03], [0.64, 4.58, -0.02]],
      [0.055, 0.075, 0.105, 0.115, 0.08], WOOD, { strands: 4 }),
    cord([[0.12, 5.14, 0.0], [0.17, 4.96, 0.03], [0.3, 4.8, 0.09], [0.48, 4.7, 0.1], [0.62, 4.56, 0.08]],
      [0.05, 0.065, 0.08, 0.09, 0.06], WOOD_PALE, { strands: 4 }),
    cord([[0.07, 5.1, -0.14], [0.13, 4.88, -0.19], [0.28, 4.72, -0.2], [0.48, 4.58, -0.17]], [0.06, 0.09, 0.12, 0.09], WOOD_WARM),
  ];
}

/** her neck: cords up from her collar under her jaw, the two that stand out from behind each ear to her breastbone */
const NECK: Cord[] = [
  ...Array.from({ length: 11 }, (_, k): Cord => {
    const turn = ((k + 0.5) / 11) * TURN - Math.PI;
    const front = Math.cos(turn);
    return {
      points: [on(turn * 0.9, 4.56, 0.62), on(turn, 4.76, 0.86), on(turn + 0.06, 4.94, 0.98), on(turn + 0.1, 5.12, 1.0),
        on(turn + 0.12, 5.32, 1.0)],
      radii: [0.045, 0.058, 0.055, 0.052, 0.056], tone: front > 0.4 ? WOOD_WARM : WOOD, strands: 3, twist: 0.3, rings: 3,
    };
  }),
  ...[1, -1].map((side): Cord => ({
    points: ([[0.21, 5.3, -0.02], [0.21, 5.12, 0.05], [0.17, 4.95, 0.145], [0.1, 4.79, 0.225], [0.045, 4.64, 0.3]] as Vec3Tuple[])
      .map(([x, y, z]) => [x * side, y, z]),
    radii: [0.05, 0.056, 0.058, 0.052, 0.036], tone: WOOD_PALE, strands: 3, twist: 0.4 * side, rings: 4,
  })),
];

/** The great roots across her chest: one from behind her left shoulder over her heart and down round her right side, a
 *  second beside it, and one from her right that goes under them. */
const CROSSING: Cord[] = [
  { points: [[0.44, 4.72, -0.2], [0.42, 4.86, -0.03], [0.27, 4.8, 0.2], [0.06, 4.6, 0.39], [-0.17, 4.33, 0.485], [-0.33, 4.0, 0.44],
    [-0.36, 3.66, 0.34], [-0.29, 3.32, 0.35], [-0.18, 2.98, 0.4], [-0.1, 2.62, 0.42]],
  radii: [0.08, 0.1, 0.106, 0.105, 0.106, 0.108, 0.1, 0.095, 0.1, 0.1], tone: WOOD_PALE, strands: 5, twist: 0.42, rings: 3, sides: 3 },
  { points: [[0.52, 4.7, -0.1], [0.5, 4.8, 0.05], [0.37, 4.68, 0.24], [0.17, 4.46, 0.42], [-0.05, 4.18, 0.48], [-0.19, 3.84, 0.42],
    [-0.16, 3.48, 0.36], [-0.02, 3.14, 0.37], [0.1, 2.8, 0.42], [0.14, 2.6, 0.42]],
  radii: [0.06, 0.08, 0.088, 0.086, 0.088, 0.086, 0.08, 0.08, 0.085, 0.08], tone: WOOD, strands: 4, twist: 0.5, rings: 3, sides: 3 },
  { points: [[-0.1, 4.86, 0.18], [-0.13, 4.7, 0.29], [-0.17, 4.5, 0.34], [-0.2, 4.28, 0.36], [-0.2, 4.08, 0.33]],
    radii: [0.05, 0.085, 0.1, 0.095, 0.05], tone: WOOD_WARM, strands: 4, twist: 0.3, rings: 3, sides: 3 },
  { points: [[-0.46, 4.7, -0.16], [-0.42, 4.83, 0.02], [-0.26, 4.76, 0.22], [-0.06, 4.6, 0.33], [0.14, 4.4, 0.36]],
    radii: [0.08, 0.1, 0.1, 0.09, 0.06], tone: WOOD, strands: 5, twist: -0.4, rings: 3, sides: 3 },
];

const CORDS: Cord[] = [
  ...CROSSING, ...chestOf(1), ...chestOf(-1), ...NECK, ...BELLY.map(wound), ...BACK.map((spec, i) => wound(spec, i + 20)),
];

const WORN = noise3(41);
const TAKEN = noise3(43);
/** How her wood is coloured where it's worn, and where moss has taken in its creases. */
export const weathered: NonNullable<CordLook['tint']> = (at, tone, crease, up) => {
  const worn = WORN(at.x * 4.5 + 3, at.y * 3.5, at.z * 4.5);
  tone.multiplyScalar(0.72 + 0.56 * worn);
  const moss = smooth(0.5, 0.7, TAKEN(at.x * 2.2 + 8, at.y * 2.2, at.z * 2.2) + 0.16 * up) * smooth(0.2, 0.75, crease);
  if (moss > 0) tone.lerp(_moss.set(...MOSS).multiplyScalar(0.5 + 0.7 * worn), moss * 0.8);
};
const _moss = new Vec3();

export const trunkWood = (): Geometry => cordsOf(CORDS, { weigh: weighed, tile: 0.62, shade: 0.1, dark: 0.93, tint: weathered });

/** The old dark wood behind the roots of her trunk, from her hips to her throat. */
export function heartwood(): Geometry {
  const [around, rows] = [22, 22];
  const sheet = grid(around, rows, (col, row) => {
    const y = 2.5 + (row / rows) * 2.75;
    // (close behind them where her collar's roots part over it: further in, a hole showed there)
    const [x, , z] = on((col / around) * TURN, y, 0.84 + 0.1 * smooth(4.1, 4.35, y) * smooth(4.8, 4.6, y));
    return { at: new Vec3(x, y, z), tone: mixed(WOOD_DARK, WOOD_WARM, 0.1 + 0.25 * WORN(x * 7, y * 5, z * 7)) };
  });
  return skinnedBy(sheet, weighed);
}

/** where her sap runs in the furrows of her roots: which cord, which of its furrows, from where to where along it */
const SAP_RUNS: [cord: number, groove: number, from: number, to: number, r: number][] = [
  [0, 1, 0.55, 0.85, 0.0104], [4, 2, 0.1, 0.62, 0.0104], [12, 2, 0.12, 0.6, 0.0104], [7, 1, 0.1, 0.9, 0.0086],
  [15, 1, 0.1, 0.9, 0.0086], [33, 1, 0.42, 0.95, 0.0098], [34, 1, 0.4, 0.9, 0.0092], [41, 1, 0.4, 0.92, 0.0092],
  [1, 2, 0.3, 0.8, 0.0098], [36, 1, 0.45, 0.95, 0.0092], [38, 2, 0.4, 0.9, 0.0092],
];
/** The sap in some of her cords' furrows, threads of light. */
export function sapIn(cords: Cord[], runs: typeof SAP_RUNS, weigh: Weigh): Geometry {
  const threads = runs.map(([cord, groove, from, to, r]) => {
    const line = grooveOf(cords[cord], groove, from, to);
    return taperTube(line, (t) => r * (0.35 + 0.9 * Math.sin(Math.PI * (0.12 + 0.76 * t))), line.length, 4);
  });
  const all = tinted(joined(threads), SAP);
  const { uv } = all.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, litAt(0.5));
  return skinnedBy(all, weigh);
}
export const trunkSap = (): Geometry => sapIn(CORDS, SAP_RUNS, weighed);
