// Thatch: straw combed down a roof in one coat, its courses only just told apart by their ragged tails, streaked and
// weathered, moss at its head, a fringe of loose ends along its eave, and a ridge coat pegged down with hazel.
import { valueNoise3 } from '../../core/patterns';
import { floats, Node, Vec3 } from '../../engine/api/index.ts';
import { mulberry } from '../../util';
import { Laid } from './eased';
import { fine } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** how thick thatch lies; how long a course of it shows; how wide a hank of it is, and how long a stretch of one is laid (m) */
const REED = { thick: 0.17, shows: 0.62, hank: 0.115, stretch: 0.155 };
/** the straw's own tone in the weather, its ridge's sedge, and moss */
const TONES = { straw: [0.5, 0.45, 0.375], sedge: [0.37, 0.3, 0.215], moss: [0.27, 0.36, 0.17], rot: [0.31, 0.29, 0.25],
  fresh: [0.66, 0.57, 0.38] } as const;
type Tone = readonly [number, number, number];

/** A surface laid with a tone a corner. */
class Combed {
  private readonly laid = new Laid();
  private readonly tones: number[] = [];

  corner(at: Vec3, tone: Tone, shade: number, u: number, v: number): number {
    this.tones.push(tone[0] * shade, tone[1] * shade, tone[2] * shade);
    return this.laid.corner(at, V(0, 1, 0), u, v);
  }

  quad(a: number, b: number, c: number, d: number, out: Vec3): void { this.laid.quad(a, b, c, d, out); }
  triangle(a: number, b: number, c: number, out: Vec3): void { this.laid.triangle(a, b, c, out); }

  build(node: Node, mats: CastleMats, casts = true): void {
    const made = this.laid.geometry();
    made.computeVertexNormals();
    made.setAttribute('color', floats(this.tones, 3));
    const mesh = add(node, made, mats.thatch);
    if (!casts) fine(mesh);
  }
}

const blend = (from: Tone, to: Tone, share: number): Tone => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * share) as unknown as Tone;

/** Thatch over a roof `wide` by `long`, its head at z = 0 and its eave at `long`, laid on y = 0. */
export function thatch(node: Node, mats: CastleMats, wide: number, long: number, seed = 8): void {
  const rng = mulberry(seed);
  const [columns, rows] = [Math.round(wide / REED.hank), Math.round(long / REED.stretch)];
  const hanks = Array.from({ length: columns + 1 }, () => ({ rag: (rng() - 0.5) * 0.26, tone: 0.8 + rng() * 0.36, high: (rng() - 0.5) * 0.022 }));
  const coat = new Combed();
  /** the coat's top a share of the way across and `down` it, and how light it is there */
  const top = (k: number, down: number): { high: number; shade: number } => {
    const { rag, tone, high } = hanks[k];
    const along = (down + rag) / REED.shows, within = along - Math.floor(along);
    const swell = Math.sin(k * 0.21 + down * 1.3) * 0.012 + Math.sin(k * 0.057 - down * 0.7) * 0.02;
    return { high: REED.thick + high + swell + 0.05 * within ** 1.6, shade: tone * (within < 0.24 ? 0.5 + within * 2.1 : 1) };
  };
  let before: number[] = [];
  for (let k = 0; k <= columns; k++) {
    const x = (k / columns - 0.5) * wide;
    const line: number[] = [];
    for (let row = 0; row <= rows; row++) {
      const down = (row / rows) * (long - 0.05);
      const { high, shade } = top(k, down);
      const patch = valueNoise3(x * 0.55, 3.1, down * 0.5, seed) * 2.2 - 1.05 - (down / long) * 0.5;
      // (where rain has run down it and rotted it grey, and where a stretch has been laid new)
      const run = valueNoise3(x * 2.3, 7.7, down * 0.28, seed + 1), fresh = valueNoise3(x * 0.42, 1.4, down * 0.8, seed + 2);
      const worn = blend(blend(TONES.straw, TONES.rot, Math.min(0.85, Math.max(0, (run - 0.5) * 3.2))), TONES.fresh, Math.min(0.9, Math.max(0, (fresh - 0.6) * 5)));
      const tone = blend(worn, TONES.moss, Math.min(0.75, Math.max(0, patch * 1.1)));
      // (the straw's picture bent as it goes, so it doesn't come round again every metre)
      const [aside, along] = [valueNoise3(x * 0.7, 5.5, down * 0.6, seed + 3), valueNoise3(x * 0.9, 6.5, down * 0.4, seed + 4)];
      line.push(coat.corner(V(x, high, down), tone, shade * (0.93 + rng() * 0.14), x * 0.9 + aside * 0.9, down * 0.55 + along * 0.8));
    }
    // (the eave, cut thick: rounded over, then back in under, darker as it goes)
    const lip = top(k, long).high;
    for (const [y, z, shade, v] of [[lip - 0.03, long + 0.01, 0.9, 0.05], [lip * 0.4, long + 0.02, 0.72, 0.16], [-0.12, long - 0.05, 0.42, 0.32]]) {
      line.push(coat.corner(V(x, y, z + (rng() - 0.5) * 0.02), TONES.straw, hanks[k].tone * shade, x * 0.9, long * 0.55 + v));
    }
    for (let step = 1; k && step < line.length; step++) {
      coat.quad(before[step - 1], line[step - 1], line[step], before[step], step > rows ? V(0, 0.1, 1) : V(0, 1, 0));
    }
    before = line;
  }
  coat.build(node, mats);
  // (its two ends, cut)
  for (const side of [-1, 1]) {
    const end = new Combed();
    for (let row = 0; row < rows; row++) {
      const [down, next] = [(row / rows) * long, ((row + 1) / rows) * long];
      const x = side * (wide / 2 - 0.004);
      const [a, b] = [top(side < 0 ? 0 : columns, down).high, top(side < 0 ? 0 : columns, next).high];
      const tone = 0.62 + rng() * 0.2;
      const round = [[a, down, tone], [b, next, tone], [-0.07, next, tone * 0.55], [-0.07, down, tone * 0.55]] as const;
      const [p, q, r, s] = round.map(([y, z, shade]) => end.corner(V(x, y, z), TONES.straw, shade, y * 0.9, z * 0.55));
      end.quad(p, q, r, s, V(side, 0, 0));
    }
    end.build(node, mats, false);
  }
  fringe(node, mats, wide, long, rng);
  ridge(node, mats, wide);
}

/** The loose ends along the eave and up both ends: a straw each, thin to its tip. */
function fringe(node: Node, mats: CastleMats, wide: number, long: number, rng: () => number): void {
  const ends = new Combed();
  const straw = (root: Vec3, tip: Vec3, across: Vec3, out: Vec3): void => {
    const shade = 0.7 + rng() * 0.75;
    const corners = [root.clone().add(across), root.clone().sub(across), tip].map((at, k) => ends.corner(at, TONES.straw, shade * (k < 2 ? 0.85 : 1.1),
      k * 0.01 + at.x, k * 0.08));
    ends.triangle(corners[0], corners[1], corners[2], out);
  };
  for (let k = 0; k < wide / 0.028; k++) {
    const x = (rng() - 0.5) * wide;
    const high = rng() * REED.thick * 1.05, far = 0.05 + rng() ** 2 * 0.13;
    straw(V(x, high, long - 0.02), V(x + (rng() - 0.5) * 0.06, high - 0.03 - far * 0.75, long + far), V(0.006 + rng() * 0.006, 0, 0), V(0, 0.3, 1));
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < long / 0.05; k++) {
      const z = rng() * long, high = REED.thick * (0.35 + rng() * 0.75), far = 0.03 + rng() ** 2 * 0.09;
      straw(V((side * wide) / 2 - side * 0.02, high, z), V((side * wide) / 2 + side * far, high - far * 0.5, z + 0.05 + rng() * 0.07), V(0, 0, 0.008), V(side, 0.4, 0));
    }
  }
  ends.build(node, mats, false);
}

/** The ridge: a second coat along its head, of darker sedge, its foot cut in scallops and points, held by hazel rods pegged across it. */
function ridge(node: Node, mats: CastleMats, wide: number): void {
  const rng = mulberry(31);
  const coat = new Combed();
  const [scallop, columns] = [0.56, Math.round(wide / 0.07)];
  const over = REED.thick + 0.03;
  let before: number[] = [];
  for (let k = 0; k <= columns; k++) {
    const x = (k / columns - 0.5) * wide;
    const tail = 0.72 + 0.15 * Math.abs(Math.sin((Math.PI * x) / scallop)) ** 0.7;
    const tone = 0.84 + rng() * 0.32;
    const line = ([[0, over + 0.02, 0, 0.9], [0.4, over + 0.05, 0.4, 1], [tail - 0.03, over + 0.055, 0.85, 1], [tail, over + 0.034, 0.9, 0.8],
      [tail - 0.012, over - 0.045, 1, 0.4]] as const)
      .map(([z, y, share, shade]) => coat.corner(V(x, y, z), TONES.sedge, tone * shade, x * 0.9, share * 0.5 + 0.31));
    if (before.length) for (let step = 1; step < line.length; step++) coat.quad(before[step - 1], line[step - 1], line[step], before[step],
      step === line.length - 1 ? V(0, 0.2, 1) : V(0, 1, 0));
    before = line;
  }
  coat.build(node, mats);
  const top = over + 0.06;
  const [near, far] = [0.2, 0.62];
  for (const z of [near, far]) fine(pole(node, V(-wide / 2, top, z), V(wide / 2, top, z), 0.015, mats.planks, 5));
  const crossings = Math.round(wide / 0.42);
  for (let k = 0; k < crossings; k++) {
    const [left, right] = [(k / crossings - 0.5) * wide, ((k + 1) / crossings - 0.5) * wide];
    fine(pole(node, V(left, top + 0.008, near), V(right, top + 0.008, far), 0.012, mats.planks, 5));
    fine(pole(node, V(left, top + 0.012, far), V(right, top + 0.012, near), 0.012, mats.planks, 5));
  }
}
