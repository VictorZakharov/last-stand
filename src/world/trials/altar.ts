// The altar the Waking Stone floats over (world/trials/stone.ts puts it under the stone): an ancient carved round of
// stone in three tiers, each stepping in from the one under it, cut in the order's mouldings (`orderStone.ts`: a base
// with a hollow and a roll, a band of runes sunk round the middle tier, a cornice under its top), its arrises chipped;
// eight piers standing against it, the order's mark on each; the rune circle sunk into its top, the swirl of light
// lying in it; moss in its foot's joints and on the rubble lying round it, where it meets the floor. From Kenneth's
// round 5 (k11): "Circular rock on which the rock is floating on top of, needs work as well". Box-mapped in metres on
// every face, so the granite's grain is never stretched; its colour its vertices'.
import { floats, Geometry } from '../../engine/api/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { mulberry, TAU } from '../../util';
import { boulderGeo, boxUVs } from '../rockGeo';
import { baseLines, capitalLines, emblem, joinStone, type Moulding, moulded, turnedStone } from './orderStone';
import { carvedRune } from './runes';

/** its tiers, the lowest first: each its radius, its foot's and top's height (m) */
const TIERS: readonly (readonly [number, number, number])[] = [[2.35, 0, 0.28], [2.05, 0.28, 0.65], [1.75, 0.65, 0.95]];
/** the sides round a tier */
const SIDES = 72;
/** each tier's moulding, out of its radius (m) */
const LINES: readonly Moulding[] = [
  [[0, -0.02, 0.5], [0, 0.1, 0.95], [-0.012, 0.115, 1.08], [-0.05, 0.13, 0.42], [-0.035, 0.155, 0.75], [-0.015, 0.2, 1.05], [-0.03, 0.245, 1],
    [-0.075, 0.28, 1.1]],
  [[0.02, 0.26, 0.4], [0.02, 0.33, 0.9], [0, 0.355, 1.08], [0, 0.38, 0.95], [-0.05, 0.387, 0.4], [-0.05, 0.553, 0.62], [0, 0.56, 0.9], [0.0, 0.6, 1.05],
    [-0.045, 0.65, 1.12]],
  [[-0.12, 0.63, 0.4], [-0.12, 0.7, 0.85], [-0.105, 0.72, 1.05], [-0.11, 0.735, 0.45], [-0.06, 0.79, 0.72], [-0.01, 0.82, 0.92], [-0.02, 0.832, 0.5],
    [0, 0.845, 1], [0, 0.915, 1.05], [-0.035, 0.95, 1.14]],
];
/** the runes round the middle tier's sunk band: how many, how tall, how high their middle and how far in it's cut (m) */
const RUNES = { count: 30, tall: 0.125, up: 0.47, deep: 0.05 } as const;
/** the piers against it: how many, how far out their middles stand, their width and depth, and their height (m) */
const PIERS = { count: 8, out: 2.1, wide: 0.32, deep: 0.36, high: 0.6 } as const;
/** the rune circle sunk in its top: its radius and how deep (m) */
export const SUNK = { round: 1.25, deep: 0.03 };
/** how far out it reaches at its foot (m): what a body is kept off */
export const ALTAR_ROUND = TIERS[0][0];
/** the stone's greys (linear): the faces, the sunk circle's step */
const GREY = 0.27, RECESS = 0.15;

/** A colour for the stone at `p` facing up by `up` (`base` its grey before the stone's own blotches and moss). */
function stoneShade(x: number, y: number, z: number, up: number, base: number): [number, number, number] {
  const blotch = 0.82 + 0.3 * valueNoise3(x * 1.4, y * 1.4, z * 1.4, 611);
  // (moss in its foot, on what faces up low down, in patches)
  const low = Math.max(0, 1 - y / 0.45), patch = Math.max(0, valueNoise3(x * 2.2, y * 2, z * 2.2, 612) - 0.45) * 2.2;
  const moss = Math.min(1, low * patch * (0.6 + 0.6 * Math.max(0, up)));
  const k = base * blotch;
  return [k * (1 - 0.45 * moss), k * (1 + 0.35 * moss), k * (0.95 - 0.4 * moss)];
}

/** The top's sunk circle: its step down at its edge and its floor, where the swirl of runes lies. */
function sunk(top: number): Geometry {
  const pos: number[] = [], colour: number[] = [];
  const at = (i: number, r: number, y: number): [number, number, number] => {
    const a = (i % SIDES) / SIDES * TAU;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  const floor = top - SUNK.deep;
  for (let i = 0; i < SIDES; i++) {
    const quads: [[number, number, number], [number, number, number], [number, number, number], [number, number, number], number][] = [
      [at(i, SUNK.round, top), at(i + 1, SUNK.round, top), at(i, SUNK.round - 0.01, floor), at(i + 1, SUNK.round - 0.01, floor), RECESS],
    ];
    for (const [a, b, c, d, k] of quads) {
      for (const q of [a, c, b, b, c, d]) {
        pos.push(...q);
        colour.push(k, k, k * 0.95);
      }
    }
    for (const q of [at(i, SUNK.round - 0.01, floor), [0, floor, 0] as [number, number, number], at(i + 1, SUNK.round - 0.01, floor)]) {
      pos.push(...q);
      colour.push(...stoneShade(q[0], q[1], q[2], 1, GREY * 0.7));
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  return g;
}

/** The runes cut round the middle tier's band, each its own. */
function runes(): Geometry[] {
  const inner = TIERS[1][0] - RUNES.deep + 0.004;
  return Array.from({ length: RUNES.count }, (_, n) => {
    const g = carvedRune(n * 7 + 3, RUNES.tall, 0, RUNES.up, -inner, 0, GREY * 3.4).cut;
    return g.rotateY(((n + 0.5) / RUNES.count) * TAU);
  });
}

/** The piers standing against it, the order's mark on each one's face. */
function piers(): Geometry[] {
  const { wide, deep, high, out } = PIERS;
  return Array.from({ length: PIERS.count }, (_, n) => {
    const look = { seed: 640 + n, tone: GREY * 1.06, moss: 0.7 };
    return joinStone([
      moulded(wide, deep, baseLines(0.17, 0.05), look),
      moulded(wide, deep, [[0, 0.16, 0.8], [0, 0.32], [0, high - 0.12, 0.8]], { ...look, moss: 0.2 }),
      moulded(wide, deep, capitalLines(0.13, 0.05), { ...look, foot: 0.01 }).translate(0, high - 0.13, 0),
      emblem(0.062, GREY * 2.4).translate(0, 0.32, deep / 2 - 0.003),
    ]).translate(0, 0, out).rotateY(((n + 0.5) / PIERS.count) * TAU);
  });
}

/** Rubble lying round its foot, broken from it, moss on it. */
function rubble(rng: () => number): Geometry {
  const parts: Geometry[] = [];
  for (let k = 0; k < 22; k++) {
    const a = rng() * TAU, r = ALTAR_ROUND + 0.05 + rng() * rng() * 0.7, size = 0.05 + rng() * rng() * 0.22;
    const g = boulderGeo(620 + k, 1, 1).toNonIndexed();
    g.scale(size * 1.3, size * 0.7, size).rotateY(rng() * TAU).translate(Math.sin(a) * r, size * 0.25 + 0.03, Math.cos(a) * r);
    parts.push(g);
  }
  const g = joinStone(parts);
  const p = g.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const [r, gr, b] = stoneShade(p.getX(i), 0.05, p.getZ(i), 1, GREY * 0.85);
    colour.set([r, gr, b], i * 3);
  }
  g.setAttribute('color', floats(colour, 3));
  return g;
}

/** The altar, one geometry: its tiers, the sunk circle, the runes, the piers and the rubble round its foot. */
export function altar(): Geometry {
  const rng = mulberry(6127);
  const parts = TIERS.map(([r], i) => turnedStone(r, LINES[i], { seed: 601 + i, tone: GREY, moss: i ? 0.25 : 0.8, foot: 0.25 }, 0.7,
    SIDES, i + 1 < TIERS.length ? TIERS[i + 1][0] - 0.15 : SUNK.round));
  const plain = [sunk(TIERS[2][2]), rubble(rng)];
  for (const g of plain) if (!g.attributes.uv) g.setAttribute('uv', floats(new Float32Array(g.attributes.position.count * 2), 2));
  return joinStone([...parts.map((g) => boxed(g)), ...plain.map((g) => boxed(g)), ...runes(), ...piers().map((g) => boxed(g))]);
}

/** `g` mapped a metre to the picture's tile, as the chamber's rock is. */
function boxed(g: Geometry): Geometry {
  boxUVs(g);
  return g;
}
