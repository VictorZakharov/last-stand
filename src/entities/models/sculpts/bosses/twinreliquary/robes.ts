// Reliquary's clothes, all of one dark wool (m, a man's measures, the root's space at rest unless said): a long robe
// open ahead from the throat to the ground, a pointed cloth hung before it, a cape over the shoulders and ragged tiers
// under it down the back to points, wide sleeves, a deep hood that hangs behind the skull. A corded band stitched with
// blue runs along the edges. Everything over the back is rounded out into its stoop.
import { Vec3, type Geometry } from '../../../../../engine/api/index.ts';
import type { Tone } from '../../../form/bodyForm';
import { smooth, still, woven, type Sheet } from '../../../form/cloth';
import { alongLine, asWoven, drapeLie, tongues, trimmed, type Trim } from '../../../form/drapes';
import { mixed, NO_HOLES, sleeveLie, type Arm, type Lie, type Sleeve } from '../../../form/robes';
import { stitched, type Stitches } from '../../../form/stitches';
import { together } from '../../../form/forged';
import { noise3 } from '../../../shapes';
import * as tones from './tones';

const TURN = Math.PI * 2;
/** the chest's joint and the shoulders' over the ground (m), and the arm's joints */
export const CHEST_Y = 0.9167;
const ARM: Arm = { x: 0.19, shoulder: 1.55, elbow: 1.1, wrist: 0.6833 };
const WAIST_Y = 0.886;

const stains = noise3(141);
/** the wool worn darker in patches, its torn edge bared to the yarn (`past`: 1 its last thread) */
function worn(u: number, v: number, past: number, light = 1): Tone {
  const patch = smooth(0.38, 0.8, stains(Math.cos(u * TURN) * 3 + 9, Math.sin(u * TURN) * 3 + 9, v * 6));
  const tone = mixed(mixed(tones.CLOTH, tones.CLOTH_DEEP, patch * 0.7), tones.YARN, smooth(0.94, 1, past) * 0.55);
  return tone.map((share) => share * light) as Tone;
}

/** `lie` rounded out behind into the stoop between its shoulders. */
const stooped = (lie: Lie, by = 0.05): Lie => (u, v, out) => {
  lie(u, v, out);
  out.z -= by * Math.exp(-(((out.y - 1.44) / 0.19) ** 2)) * smooth(0.1, -0.16, out.z);
};

const BAND = { ground: tones.TRIM, cord: tones.YARN, thread: tones.THREAD, waves: 0 };
/** a corded band's width (m) and how far off its cloth it lies */
const WIDE = 0.034;
const LIFT = 0.0035;
type Edge = Pick<Trim, 'along' | 'inward' | 'steps' | 'hung' | 'middle'> & {
  marks: number; wide?: number; lift?: number
};
/** A band along an edge, and the row of stitches down its middle: each its own piece, in its own material. */
const band = (
  lie: Lie, { marks: _, wide = WIDE, lift = LIFT, ...edge }: Edge
): Geometry => trimmed(lie, { ...BAND, ...edge, wide, lift });
function row(lie: Lie, { marks, wide = WIDE, lift = LIFT, along, inward, hung, middle }: Edge): Geometry {
  // (the band's middle: between its edge and the point inwards of it, by how far apart those are)
  const [edge, inner] = [new Vec3(), new Vec3()];
  const between = (t: number): [number, number] => {
    const [[u, v], [toU, toV]] = [along(t), inward(t)];
    lie(u, v, edge);
    lie(toU, toV, inner);
    const share = Math.min(1, (wide * 0.5) / Math.max(0.01, edge.distanceTo(inner)));
    return [u + (toU - u) * share, v + (toV - v) * share];
  };
  const look: Stitches = {
    along: between, inward, high: wide * 0.6, lift: lift + 0.0022, thread: 0.0014, count: marks, tone: tones.THREAD,
    hung, middle,
  };
  return stitched(lie, look);
}

/** How a point at the height `y`, `x` across, hangs on [the body, the chest, the left thigh, the right]. */
const robeHung = (x: number, y: number): [number, number][] => {
  const chest = smooth(0.95, 1.2, y);
  const leg = smooth(0.78, 0.2, y) * smooth(0.03, 0.14, Math.abs(x)) * 0.5;
  return [[0, 1 - chest - leg], [1, chest], [x > 0 ? 2 : 3, leg]];
};

const ROBE_LINE: [number, number][] = [
  [0.03, 0.238], [0.3, 0.21], [0.6, 0.186], [0.8, 0.174], [WAIST_Y, 0.156], [0.98, 0.172], [1.1, 0.184], [1.3, 0.19], [1.45, 0.202],
  [1.55, 0.214], [1.6, 0.16], [1.635, 0.078],
];
const [ROBE_FOOT, ROBE_TOP] = [0.03, 1.635];
const robeLie = stooped(drapeLie({
  line: ROBE_LINE, round: 0.84, folds: 13, deep: (y) => 0.007 + 0.034 * smooth(0.95, 0.25, y), lean: 0.4, seed: 105,
  open: (y) => 0.24 + 0.39 * smooth(WAIST_Y + 0.04, 1.32, y) - 0.22 * smooth(1.5, 1.63, y) + 0.29 * smooth(0.8, 0.2, y),
}));
const robeTears = tongues(111, 19, 0.085, 0.025);
const robeHem = (u: number): number => Math.max(robeTears(u), 0.985 * smooth(0.055, 0.025, Math.min(u, 1 - u)));
const robeAt = (u: number, v: number): [number, number][] => {
  const y = ROBE_TOP + (ROBE_FOOT - ROBE_TOP) * v;
  return robeHung(Math.sin(u * TURN) * alongLine(ROBE_LINE, y), y);
};
const robeEdge = (side: 0 | 1): Edge => ({
  along: (t) => [side, 0.06 + t * 0.915], inward: (t) => [side ? 0.965 : 0.035, 0.06 + t * 0.915], steps: 30, marks: 42,
  hung: robeAt,
});
const ROBE = { cols: 76, rows: 14, hem: robeHem };
/** The robe as its cloth is woven, which its trims lie on. */
const robeLaid = asWoven(robeLie, ROBE);
export const robe = (): Geometry => woven({
  ...ROBE, at: robeLie, hole: NO_HOLES, size: [1.3, 1.5], hung: robeAt,
  tone: (u, v) => worn(u, v, v / robeHem(u)),
});
export const robeBands = (): Geometry => together([0, 1].map((side) => band(robeLaid, robeEdge(side as 0 | 1))));
export const robeRows = (): Geometry => together([0, 1].map((side) => row(robeLaid, robeEdge(side as 0 | 1))));

/** The cloth hung before it from the belt, to a torn point between its knees: on [the body, its thighs]. */
export function apron(): Geometry {
  const torn = tongues(119, 5, 0.12, 0.05);
  const long = 0.46;
  const hem = (u: number): number => (0.5 + 0.5 * Math.max(0, 1 - Math.abs(u - 0.54) * 2) ** 0.8) * torn(u);
  return woven({
    cols: 14, rows: 9, hem, hole: NO_HOLES, size: [0.2, long],
    at: (u, v, out) => {
      const across = u - 0.5;
      const wide = 0.15 + 0.05 * v;
      const fold = Math.sin(across * 21 + Math.sin(v * 3)) * 0.008 * smooth(0, 0.4, v);
      out.set(across * wide, WAIST_Y - v * long, 0.122 - across * across * 0.13 + 0.016 * v + fold);
    },
    tone: (u, v) => worn(u, v + 3, v / hem(u), 0.85),
    hung: (u, v) => {
      const leg = 0.35 * smooth(0.2, 0.9, v) * smooth(0, 0.3, Math.abs(u - 0.5));
      return [[0, 1 - leg], [u > 0.5 ? 1 : 2, leg]];
    },
  });
}

/** A sheet fixed to the chest's joint, laid in the root's space at rest. */
const onChest = (geometry: Geometry): Geometry => geometry.translate(0, -CHEST_Y, 0);
type Look = Pick<Sheet, 'cols' | 'rows' | 'hem'>;
const fixed = (lie: Lie, { cols, rows, hem }: Look, light = 1): Geometry => still({
  cols, rows, hem, at: lie, hole: NO_HOLES, size: [1, 0.5], tone: (u, v) => worn(u, v, v / hem(u), light),
});

const capeLie = stooped(drapeLie({
  line: [[1.24, 0.304], [1.38, 0.304], [1.49, 0.296], [1.562, 0.272], [1.609, 0.214], [1.634, 0.132], [1.646, 0.082]],
  round: 0.78,
  folds: 9, deep: (y) => 0.006 + 0.036 * smooth(1.62, 1.34, y), lean: 0.35, seed: 121,
  open: (y) => 0.42 + 0.62 * smooth(1.62, 1.3, y),
}));
const capeTears = tongues(127, 12, 0.12, 0.04);
/** its foot: short over the arms, long behind, its front corners whole */
const capeHem = (u: number): number => {
  const edge = Math.min(u, 1 - u);
  const long = 0.78 + 0.1 * smooth(0.16, 0.02, edge) + 0.3 * smooth(0.3, 0.5, edge);
  return long - (1 - capeTears(u)) * smooth(0.02, 0.1, edge);
};
const capeEdge = (side: 0 | 1): Edge => ({
  along: (t) => [side, 0.04 + t * 0.83], inward: (t) => [side ? 0.96 : 0.04, 0.04 + t * 0.83], steps: 16, marks: 13,
});
const CAPE: Look = { cols: 60, rows: 10, hem: capeHem };
const capeLaid = asWoven(capeLie, CAPE);
export const cape = (): Geometry => onChest(fixed(capeLie, CAPE));
export const capeBands = (): Geometry => onChest(
  together([0, 1].map((side) => band(capeLaid, capeEdge(side as 0 | 1))))
);
export const capeRows = (): Geometry => onChest(together([0, 1].map((side) => row(capeLaid, capeEdge(side as 0 | 1)))));

/** A tier of rags down its back: its line, how far round from ahead it begins (rad), its seed, how pointed it is
 *  behind. Its top is drawn in through the robe's own cloth, under the layer over it (the cape, the belt's rope, the tier
 *  above): standing off the robe there, it was a strip begun in the air, and over the rope, it cut the rope short. */
interface Tier { line: [number, number][]; from: number; seed: number; point: number; count: number }
const TIERS: Tier[] = [
  {
    line: [[0.93, 0.232], [1.2, 0.24], [1.34, 0.226], [1.43, 0.19], [1.49, 0.165]], from: 1.42, seed: 131, point: 0.38,
    count: 9,
  },
  {
    line: [[0.46, 0.244], [0.66, 0.222], [0.8, 0.194], [0.865, 0.166], [0.905, 0.138]], from: 1.0, seed: 133, point: 0.3,
    count: 10,
  },
  { line: [[0.17, 0.258], [0.45, 0.236], [0.6, 0.204], [0.7, 0.162]], from: 0.86, seed: 137, point: 0.05, count: 11 },
];
function tier({ line, from, seed, point, count }: Tier): Geometry {
  const torn = tongues(seed, count, 0.3, 0.05);
  const top = line[line.length - 1][0];
  const lie = stooped(drapeLie({
    line, round: 0.86, folds: 12, deep: (y) => 0.003 + 0.032 * smooth(top - 0.04, line[0][0], y), lean: 0.4, seed,
    open: () => from,
  }));
  const hem = (u: number): number => (1 - point * (Math.abs(u - 0.5) * 2) ** 1.2) * torn(u);
  return fixed(lie, { cols: 40, rows: 8, hem }, 1.08);
}
export const upperTier = (): Geometry => onChest(tier(TIERS[0]));
export const lowerTiers = (): Geometry => together(TIERS.slice(1).map(tier));

const CUT: Sleeve = { upper: 0.066, fore: 0.058, bell: 0.062, hang: 0.24, round: 1.0 };
/** The left sleeve's rule, and its right one's mirrored. */
const sleeveOf = (side: 1 | -1): Lie => {
  const lie = sleeveLie(ARM, CUT);
  return (u, v, out) => {
    lie(side > 0 ? u : 1 - u, v * 0.9, out);
    // (heavy folds across the bag, where it hangs from the forearm)
    const down = Math.max(0, -Math.cos(u * TURN)) * smooth(0.45, 0.9, v);
    // (room for the elbow's point, which the bend presses out behind)
    out.z -= 0.078 * Math.exp(-(((out.y - ARM.elbow) / 0.1) ** 2)) * Math.max(0, -Math.cos(u * TURN));
    out.x += Math.sin(out.y * 34 + Math.sin(out.y * 11) * 1.4) * 0.011 * down;
    out.x *= side;
  };
};
const sleeveHung = (_: number, v: number): [number, number][] => {
  const top = ARM.shoulder + 0.052;
  const y = top + (ARM.wrist + 0.012 - top) * v * 0.9;
  const bent = smooth(ARM.elbow + 0.07, ARM.elbow - 0.06, y);
  return [[0, 1 - bent], [1, bent]];
};
const SLEEVE = { cols: 28, rows: 14, hem: () => 1 };
const sleeveLaid = (side: 1 | -1): Lie => asWoven(sleeveOf(side), SLEEVE);
const mouth = (side: 1 | -1): Edge => ({
  along: (t) => [t, 1], inward: (t) => [t, 0.93], steps: 56, marks: 26, hung: sleeveHung,
  middle: [side * ARM.x, -0.06],
});
/** A sleeve on [the shoulder, the elbow] of its side, open at its mouth and hanging from the forearm: its mouth whole,
 *  under its band (torn, it ended short of the band, the world seen between). */
export const sleeve = (side: 1 | -1): Geometry => woven({
  ...SLEEVE, at: sleeveOf(side), hole: NO_HOLES, hung: sleeveHung, size: [0.5, 0.8], closed: true,
  tone: (u, v) => worn(u, v + 1, 0),
});
export const sleeveBand = (side: 1 | -1): Geometry => band(sleeveLaid(side), mouth(side));
export const sleeveRow = (side: 1 | -1): Geometry => row(sleeveLaid(side), mouth(side));

/** The hood's section by height on the skull's joint: half its width, how far ahead its rim stands, how far behind it
 *  goes (m). Its foot lies round the neck, which reaches ahead out of the shoulders. */
const HOOD: { wide: [number, number][]; ahead: [number, number][]; behind: [number, number][] } = {
  wide: [
    [-0.24, 0.088], [-0.185, 0.07], [-0.13, 0.09], [-0.07, 0.122], [0.0, 0.14], [0.06, 0.136], [0.12, 0.12],
    [0.165, 0.094], [0.195, 0.066], [0.213, 0.04], [0.222, 0],
  ],
  ahead: [[-0.24, 0.0], [-0.17, -0.035], [-0.08, 0.004], [0.04, 0.05], [0.14, 0.074], [0.222, 0.088]],
  behind: [[-0.24, 0.15], [-0.14, 0.192], [-0.06, 0.205], [0.04, 0.19], [0.12, 0.158], [0.18, 0.115], [0.222, 0.07]],
};
const [HOOD_FOOT, HOOD_TOP] = [-0.24, 0.222];
const hoodWander = noise3(171);
const hoodLie: Lie = (u, v, out) => {
  // (its rows closest at the crown, where it rounds over)
  const y = HOOD_TOP + (HOOD_FOOT - HOOD_TOP) * v ** 1.45;
  const [wide, ahead, behind] = [HOOD.wide, HOOD.ahead, HOOD.behind].map((line) => alongLine(line, y));
  const turn = u * Math.PI;
  const back = Math.sin(turn);
  // (its folds: slack swags behind, sinking to the nape)
  const fold = Math.sin(
    y * 62 + 2.6 * Math.cos(turn) ** 2 + 4 * hoodWander(u * 3, y * 7, 2)
  ) * 0.011 * smooth(0.25, 0.8, back) * smooth(0.21, 0.1, y);
  const x = Math.sign(Math.cos(turn)) * Math.abs(Math.cos(turn)) ** 0.72 * (
    wide + fold * 0.6 + 0.004 * Math.sin(y * 40 + 3)
  );
  out.set(x, y - 0.05 * smooth(0.1, 0.222, y) * back ** 1.5, ahead - (ahead + behind + fold) * back ** 0.86);
};
const hoodEdge = (side: 0 | 1): Edge => ({
  along: (t) => [side, 0.012 + t * 0.9], inward: (t) => [side ? 0.93 : 0.07, 0.012 + t * 0.9], steps: 30, marks: 22,
  middle: [0, -0.1], wide: 0.036,
});
const HOOD_CLOTH: Look = { cols: 36, rows: 20, hem: () => 1 };
const hoodLaid = asWoven(hoodLie, HOOD_CLOTH);
export const hood = (): Geometry => still({
  ...HOOD_CLOTH, at: hoodLie, hole: NO_HOLES, size: [0.6, 0.5],
  tone: (u, v) => worn(u * 0.5, v + 2, 0),
});
/** The dark inside of the hood, a hair within it. */
export const lining = (): Geometry => still({
  cols: 20, rows: 11, hem: () => 1, hole: NO_HOLES, size: [0.6, 0.5],
  tone: () => tones.CLOTH_DEEP.map((share) => share * 0.45) as Tone,
  at: (u, v, out) => {
    hoodLie(u, 0.03 + v * 0.94, out);
    out.set(out.x * 0.95, out.y - 0.005, out.z * 0.95 + 0.004);
  },
});
export const hoodBands = (): Geometry => together([0, 1].map((side) => band(hoodLaid, hoodEdge(side as 0 | 1))));
export const hoodRows = (): Geometry => together([0, 1].map((side) => row(hoodLaid, hoodEdge(side as 0 | 1))));
