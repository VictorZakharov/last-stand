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

/** how thick thatch lies; how long a course of it shows, and how far its tail stands off the next; how wide a hank of it is (m) */
const REED = { thick: 0.17, shows: 0.62, lip: 0.085, hank: 0.115 };
/** where down a course its corners are: two close by its tail, so it ends in a lip with its shade under it. Spaced evenly, every
 *  course rounded off into the next, and across the yard the roof was a quilt */
const DOWN = [0.03, 0.3, 0.68, 0.97] as const;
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
  // (the eave's tuck and the cut ends draw from a stream of their own, or every loose straw moves for them, two onto one plane)
  const rng = mulberry(seed), more = mulberry(seed + 9);
  const columns = Math.round(wide / REED.hank), rows = Math.ceil((long + 0.1) / REED.shows) * DOWN.length;
  /** how far down the coat a hank's corner is, its own tails ragged by `rag`; none past either end, nor two in one place */
  const downAt = (row: number, rag: number): number => {
    if (row === rows) return long - 0.05;
    const along = (Math.floor(row / DOWN.length) + DOWN[row % DOWN.length]) * REED.shows - rag;
    return Math.min(long - 0.05 - (rows - row) * 0.003, Math.max(row * 0.003, along));
  };
  const hanks = Array.from({ length: columns + 1 }, () => ({ rag: (rng() - 0.5) * 0.15, tone: 0.72 + rng() * 0.5, high: (rng() - 0.5) * 0.022 }));
  const coat = new Combed();
  /** the coat's top a share of the way across and `down` it, and how light it is there */
  const top = (k: number, down: number): { high: number; shade: number } => {
    const { rag, tone, high } = hanks[k];
    const along = (down + rag) / REED.shows, within = along - Math.floor(along);
    const swell = Math.sin(k * 0.21 + down * 1.3) * 0.012 + Math.sin(k * 0.057 - down * 0.7) * 0.02;
    return { high: REED.thick + high + swell + REED.lip * within ** 1.4, shade: tone * (within < 0.3 ? 0.3 + within * 2.35 : 1.02 + (within - 0.3) * 0.14) };
  };
  let before: number[] = [];
  /** each hank's own line, from the head over the eave to its lowest straw */
  const lines: Vec3[][] = [];
  for (let k = 0; k <= columns; k++) {
    const x = (k / columns - 0.5) * wide;
    const line: number[] = [];
    const spots: Vec3[] = [];
    for (let row = 0; row <= rows; row++) {
      const down = downAt(row, hanks[k].rag);
      const { high, shade } = top(k, down);
      const patch = valueNoise3(x * 0.55, 3.1, down * 0.5, seed) * 2.2 - 1.05 - (down / long) * 0.5;
      // (where rain has run down it and rotted it grey, and where a stretch has been laid new)
      const run = valueNoise3(x * 2.3, 7.7, down * 0.28, seed + 1), fresh = valueNoise3(x * 0.42, 1.4, down * 0.8, seed + 2);
      const worn = blend(blend(TONES.straw, TONES.rot, Math.min(0.85, Math.max(0, (run - 0.5) * 3.2))), TONES.fresh, Math.min(0.9, Math.max(0, (fresh - 0.6) * 5)));
      const tone = blend(worn, TONES.moss, Math.min(0.75, Math.max(0, patch * 1.1)));
      // (the straw's picture bent as it goes, so it doesn't come round again every metre)
      const [aside, along] = [valueNoise3(x * 0.7, 5.5, down * 0.6, seed + 3), valueNoise3(x * 0.9, 6.5, down * 0.4, seed + 4)];
      spots.push(V(x, high, down));
      line.push(coat.corner(spots[row], tone, shade * (0.93 + rng() * 0.14), x * 1.5 + aside * 0.9, down * 0.8 + along * 0.8));
    }
    // (the eave, cut thick: rounded over, back in under, darker as it goes, and tucked up to the boards. Its picture runs on
    // from the coat's: begun anew, all of it was pressed into the edge, a pale smear the roof's length)
    const lip = top(k, long).high;
    const [aside, runsOn] = [valueNoise3(x * 0.7, 5.5, spots[rows].z * 0.6, seed + 3) * 0.9, spots[rows].z * 0.8 + valueNoise3(x * 0.9, 6.5, spots[rows].z * 0.4, seed + 4) * 0.8];
    for (const [y, z, shade, v, draw] of [[lip - 0.03, long + 0.01, 0.9, 0.05, rng()], [lip * 0.4, long + 0.02, 0.72, 0.16, rng()],
      [-0.12, long - 0.05, 0.42, 0.32, rng()], [-0.07, long - 0.18, 0.3, 0.46, more()]]) {
      const spot = V(x, y, z + (draw - 0.5) * 0.02);
      spots.push(spot);
      line.push(coat.corner(spot, TONES.straw, hanks[k].tone * shade, x * 1.5 + aside, runsOn + v));
    }
    for (let step = 1; k && step < line.length; step++) {
      const out = step === line.length - 1 ? V(0, -1, 0) : step > rows ? V(0, 0.1, 1) : V(0, 1, 0);
      coat.quad(before[step - 1], line[step - 1], line[step], before[step], out);
    }
    lines.push(spots.slice(0, -1));
    before = line;
  }
  coat.build(node, mats);
  for (const side of [-1, 1]) cutEnd(node, mats, side, lines[side < 0 ? 0 : columns], more);
  for (let k = 0; k < rows * 2; k++) rng();
  fringe(node, mats, wide, long, rng);
  ridge(node, mats, wide);
}

/** One of its ends, cut along `rim`, the outermost hank's line from the head over the eave: a face down to its foot, which
 *  drops to the eave's own lowest straw at the corner, and an underside in to the roof's edge. A flat face that stopped at
 *  the eave left the corner open under its curl, the sky through it. */
function cutEnd(node: Node, mats: CastleMats, side: number, rim: readonly Vec3[], rng: () => number): void {
  const end = new Combed();
  const lowest = rim[rim.length - 1];
  const footOf = ({ x, z }: Vec3): Vec3 => {
    const nearEave = Math.min(1, Math.max(0, (z - lowest.z + 0.22) / 0.22));
    return V(x, -0.07 + (lowest.y + 0.07) * nearEave, Math.min(z, lowest.z));
  };
  for (let step = 1; step < rim.length; step++) {
    const [from, to] = [rim[step - 1], rim[step]];
    const [fromFoot, toFoot] = [footOf(from), footOf(to)];
    const tone = 0.62 + rng() * 0.2;
    const at = (spot: Vec3, shade: number): number => end.corner(spot, TONES.straw, shade, spot.y * 0.9, spot.z * 0.55);
    end.quad(at(from, tone), at(to, tone), at(toFoot, tone * 0.55), at(fromFoot, tone * 0.55), V(side, 0, 0));
    // (as light as the face's own foot: darker, it read as a slit along the board it lies on)
    const inward = (foot: Vec3): Vec3 => V(foot.x - side * 0.06, foot.y + 0.012, foot.z);
    end.quad(at(fromFoot, tone * 0.62), at(toFoot, tone * 0.62), at(inward(toFoot), tone * 0.56), at(inward(fromFoot), tone * 0.56), V(0, -1, 0));
  }
  end.build(node, mats, false);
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
  // (each no wider than a reed: at two centimetres they were shards stuck in the eave)
  for (let k = 0; k < wide / 0.018; k++) {
    const x = (rng() - 0.5) * wide;
    const high = rng() * REED.thick * 1.05, far = 0.03 + rng() ** 2 * 0.1;
    straw(V(x, high, long - 0.02), V(x + (rng() - 0.5) * 0.06, high - 0.03 - far * 0.75, long + far), V(0.0022 + rng() * 0.0022, 0, 0), V(0, 0.3, 1));
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < long / 0.05; k++) {
      const z = rng() * long, high = REED.thick * (0.35 + rng() * 0.75), far = 0.03 + rng() ** 2 * 0.09;
      straw(V((side * wide) / 2 - side * 0.02, high, z), V((side * wide) / 2 + side * far, high - far * 0.5, z + 0.05 + rng() * 0.07), V(0, 0, 0.0035), V(side, 0.4, 0));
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
