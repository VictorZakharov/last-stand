// The land past the walls on the castle's large map (sheetPaint.ts): the trees that stand nearest and the gorse, heather and
// bracken in their drifts, each where the pass has it (../pass/). Without them the sheet past the ditch was bare green.
import { disc, tone } from '../../../ui/minimapPropKit';
import { mulberry, TAU } from '../../../util';
import { scrubAt } from '../pass/cover';
import { noiseAt } from '../pass/noise';
import { nearTrees } from '../pass/planted';
import type { SheetView } from '../../../ui/mapSheetArt';
import { standing, type Ctx, type Metre } from './ink';
import { treesOf } from './wardBuilt';

/** how far apart the scrub is dealt (m) */
const APART = 1.9;
/** each sort of scrub (../pass/scrub.ts): gorse, thorny and in yellow flower; heather, a low mat; bracken, all fronds */
const GORSE = { leaf: '#48592a', flower: 'rgba(222,190,84,.9)' }, HEATHER = { leaf: '#5d5247', flower: 'rgba(158,122,150,.85)' }, BRACKEN = '#6f6036';
const FIR = '#3f5a3a', OAK = '#6c8038';

interface Bush { x: number; z: number; r: number; lit: number; seed: number }

/** A bush's outline: round, its edge in small leafy bites. */
function leafy({ x, z, r, seed }: Bush, by: number, offX = 0, offZ = 0): Path2D {
  const path = new Path2D(), bites = 9 + (seed % 4), rng = mulberry(seed);
  for (let k = 0; k <= bites; k++) {
    const [way, half] = [(k / bites) * TAU, ((k - 0.5) / bites) * TAU], out = r * by * (0.86 + (k % bites ? rng() : 0.5) * 0.24);
    const [toX, toZ] = [x + offX + Math.cos(way) * out, z + offZ + Math.sin(way) * out];
    if (k) path.quadraticCurveTo(x + offX + Math.cos(half) * out * 1.3, z + offZ + Math.sin(half) * out * 1.3, toX, toZ);
    else path.moveTo(toX, toZ);
  }
  path.closePath();
  return path;
}
/** Bushes of a sort from above, laid as one thicket: all their shade, all their leaf, their lit crowns, and a few flowers a
 *  hand across over those. Each lobe with a flower of its own size, they were flowers and no bush. */
function bushes(c: Ctx, metre: Metre, all: readonly Bush[], { leaf, flower }: { leaf: string; flower: string }, flowers: number): void {
  c.fillStyle = 'rgba(0,0,0,.3)';
  for (const bush of all) c.fill(leafy(bush, 1.06, 0.16, 0.2));
  c.lineWidth = Math.max(0.09, 0.9 / metre);
  c.strokeStyle = tone(leaf, 0.5);
  for (const bush of all) {
    const whole = leafy(bush, 1);
    c.stroke(whole);
    c.fillStyle = tone(leaf, bush.lit * 0.86);
    c.fill(whole);
  }
  for (const bush of all) {
    c.fillStyle = tone(leaf, bush.lit * 1.16);
    c.fill(leafy(bush, 0.68, -bush.r * 0.14, -bush.r * 0.17));
    c.fillStyle = tone(leaf, bush.lit * 1.48);
    c.fill(leafy(bush, 0.32, -bush.r * 0.26, -bush.r * 0.3));
  }
  for (const { x, z, r, seed } of flowers ? all : []) {
    const rng = mulberry(seed + 1);
    for (let k = Math.round(flowers * r * r); k > 0; k--) {
      const [way, out] = [rng() * TAU, Math.sqrt(rng()) * r * 0.85];
      disc(c, x - r * 0.08 + Math.cos(way) * out, z - r * 0.1 + Math.sin(way) * out, 0.055 + rng() * 0.04, flower);
    }
  }
}
/** Bracken: low clumps gone to rust, their fronds told by a few strokes on them. */
function bracken(c: Ctx, metre: Metre, all: readonly Bush[]): void {
  bushes(c, metre, all, { leaf: BRACKEN, flower: '' }, 0);
  const fronds = new Path2D();
  for (const { x, z, r, seed } of all) {
    const rng = mulberry(seed), count = 6 + (seed % 3);
    for (let k = 0; k < count; k++) {
      const way = ((k + rng() * 0.7) / count) * TAU, [dx, dz] = [Math.cos(way) * r, Math.sin(way) * r];
      fronds.moveTo(x + dx * 0.2, z + dz * 0.2);
      fronds.quadraticCurveTo(x + dx * 0.6 - dz * 0.12, z + dz * 0.6 + dx * 0.12, x + dx * 0.92, z + dz * 0.92);
    }
  }
  c.lineWidth = Math.max(0.09, 0.8 / metre);
  c.strokeStyle = tone(BRACKEN, 1.55);
  c.stroke(fronds);
}

/** The scrub in its drifts within `view`. */
function* scrub(c: Ctx, metre: Metre, { x0, x1, z0, z1 }: SheetView): Generator<void> {
  const rng = mulberry(7127), [gorse, heather, ferns]: Bush[][] = [[], [], []];
  let asked = 0;
  for (let z = z0; z < z1; z += APART) {
    for (let x = x0; x < x1; x += APART) {
      const [dx, dz, size, chance, pick, shade] = [rng(), rng(), rng(), rng(), rng(), rng()];
      const [at, down] = [x + dx * APART, z + dz * APART];
      if (chance > scrubAt(at, down)) continue;
      const sort = noiseAt(at * 0.035, down * 0.035, 87) + (pick - 0.5) * 0.45;
      const kind = sort > 0.12 ? gorse : sort > -0.16 ? heather : ferns;
      kind.push({ x: at, z: down, r: 0.65 + size * 0.65, lit: 0.88 + shade * 0.24, seed: 1 + asked++ * 7 });
    }
    yield;
  }
  bracken(c, metre, ferns);
  yield;
  bushes(c, metre, heather, HEATHER, 16);
  yield;
  bushes(c, metre, gorse, GORSE, 9);
  yield;
}

/** a fir's boughs a tier, and how near the sheet's edge one is left out: in its fade it was a pale disc */
const BOUGHS = 9, FADED = 7;
/** A tier of a fir's boughs from above: a ragged star. */
function tier(x: number, z: number, r: number, turned: number): Path2D {
  const path = new Path2D();
  for (let k = 0; k < BOUGHS * 2; k++) {
    const way = turned + (k / (BOUGHS * 2)) * TAU, out = k % 2 ? r * 0.68 : r;
    path.lineTo(x + Math.cos(way) * out, z + Math.sin(way) * out);
  }
  path.closePath();
  return path;
}
/** A fir from above: its tiers one on another. */
function fir(c: Ctx, metre: Metre, x: number, z: number, r: number): void {
  standing(c, metre, tier(x, z, r, x), tone(FIR, 0.75), 2.4);
  for (const [share, light] of [[0.76, 0.98], [0.5, 1.25], [0.24, 1.6]] as const) {
    c.fillStyle = tone(FIR, light);
    c.fill(tier(x - r * 0.06, z - r * 0.08, r * share, x + share * 5));
  }
}

/** All of it within `view`. */
export function* paintWilds(c: Ctx, metre: Metre, view: SheetView): Generator<void> {
  yield* scrub(c, metre, view);
  const trees = (yield* nearTrees()).filter(({ x, z }) => x > view.x0 && x < view.x1 && z > view.z0 && z < view.z1);
  const oaks = trees.filter((tree) => !tree.fir);
  treesOf(c, metre, oaks.map(({ x, z }) => [x, z]), 2.6, OAK, GORSE);
  const inside = ({ x, z }: { x: number; z: number }): boolean =>
    Math.min(x - view.x0, view.x1 - x, z - view.z0, view.z1 - z) > FADED;
  for (const tree of trees) if (tree.fir && inside(tree)) fir(c, metre, tree.x, tree.z, 0.9 + tree.high * 0.13);
  yield;
}
