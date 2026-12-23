// What stands of the order's building over the sunken stair (world/places/ruins.ts): a wall in tight courses of
// limestone on a moulded plinth, its top broken off in one falling line, a round-headed window left in it with its
// ring of voussoirs, ivy hanging down it. The coursed stubs before it were near-black blocks stacked at random
// heights; laid as cells that meet edge to edge (`masonry.ts`), a stone is cut to the window's line, never left out.
// Built along x from 0 to its length, its face toward +z at half its thickness, its foot at 0.
import { type Geometry, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { corners, knocked } from './broken';
import { valueNoise3 } from '../../core/patterns';
import { dressedBlock } from './dressed';
import { laidStone, type FacePoint, type Sides } from './masonry';
import { aged, baseLines, ivy, joinStone, moulded } from './orderStone';

/** a course's height, a stone's length (m), the joint between two (m), the plinth's height and how far it stands out */
const COURSE = 0.34, BLOCK = 0.72, JOINT = 0.012, PLINTH = { high: 0.34, out: 0.07 } as const;
/** a row of a stone's faces every so many metres: at the chamber's own 0.11 the three walls were 42,000 triangles, each a
 *  few pixels from the court */
const SPACING = 0.2;
/** how far a stone has crept out of its wall's face at the most, and how often one has (m) */
const CREPT = { out: 0.05, share: 0.45 } as const;
/** a broken top: how ragged its break is (m, either way), how fine its stones are cut to follow it (m), and how far a
 *  stone there is tipped at the most (rad); how often a stone has come out of the wall's face altogether; the least
 *  of a stone's height a break leaves (a share) */
const BROKE = { ragged: 0.2, spacing: 0.13, tipped: 0.13, out: 0.055, least: 0.58 } as const;
/** a crack through every course: its gap at its foot (m), and how the wall past it has sunk and leans (rad) */
const CRACK = { gap: 0.02, sunk: 0.02, leans: 0.034 } as const;
/** the window's ring: how deep its voussoirs are and how far they stand out of the face (m) */
const RING = { deep: 0.24, proud: 0.03 } as const;
/** a mortar's shade, and how far it's set back from both faces (m) */
const MORTAR = { shade: 0.3, back: 0.13 } as const;

/** A window in a wall: its middle along it, half its width, its sill's height and its springing's (m). */
export interface WindowAt { x: number; half: number; sill: number; spring: number }

/** A wall `long` m long and `thick` m thick, broken off at `top(x)` m, weathered from `seed`; its window, and how many
 *  runners of ivy hang on each face. */
export interface RuinWallPlan {
  long: number; thick: number; top: (x: number) => number; seed: number; window?: WindowAt; ivy?: number; tone?: number;
  /** where a crack runs up through all its courses (m along it, clear of its window), the wall past it leaning */
  crack?: number;
  /** ivy on its front alone: its back stands against the palisade, where nobody goes */
  ivyFront?: boolean;
  /** its stones cut to a line over it (a gable's rake): the line's height along it (m) */
  cutTo?: (x: number) => number;
}

/** How far the window's opening reaches from its middle at height `y`, its ring with it (0 clear of it). */
function openingAt(w: WindowAt, y: number, ring: number): number {
  if (y < w.sill || y > w.spring + w.half + ring) return 0;
  if (y <= w.spring) return w.half + ring;
  return Math.sqrt(Math.max(0, (w.half + ring) ** 2 - (y - w.spring) ** 2));
}

/** The wall. */
export function ruinWall(plan: RuinWallPlan): Geometry {
  const { long, thick, top, window: w } = plan, rng = mulberry(plan.seed * 13 + 1), parts: Geometry[] = [];
  const tone = plan.tone ?? 1, face = thick / 2;
  let seed = plan.seed * 100;
  // (what's broken rolls numbers of its own, so every course lies as it did)
  const creep = mulberry(plan.seed * 17 + 3);
  /** the break's own height at `x` along the wall and `z` through it */
  const breakAt = (x: number, z: number): number => Math.min(plan.cutTo?.(x) ?? Infinity,
    top(x) + BROKE.ragged * (valueNoise3(x * 2.6 + plan.seed, z * 2.8, plan.seed, 971) * 2 - 1) + 0.08 * (valueNoise3(x * 8, z * 8, plan.seed, 972) - 0.5));
  /** the crack's place along the wall at height `y`: stepping a little from course to course */
  const crackAt = (y: number): number => plan.crack! + 0.16 * Math.sin(y * 3.1 + plan.seed) + 0.09 * Math.sin(y * 7.7);
  /** what stands past the crack, sunk away from it and leaning out of the wall's plane, by how high it stands */
  const past = (g: Geometry): Geometry => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), up = Math.max(0, p.getY(i) - PLINTH.high);
      p.setXYZ(i, x + up * CRACK.sunk, p.getY(i) - Math.min(up, 0.4) * (x - plan.crack!) * CRACK.sunk * 1.4, p.getZ(i) + up * CRACK.leans);
    }
    return g;
  };
  const isPast = (x: number): boolean => plan.crack !== undefined && x > plan.crack;
  const stone = (sides: Sides, wear: number): void => {
    const [x0, y0] = sides.a[0], [x1, y1] = sides.b[sides.b.length - 1], straight = sides.a.length === 2 && sides.b.length === 2;
    // (cracked through: laid in two, the crack between them)
    if (plan.crack !== undefined && straight) {
      const [low, high] = [crackAt(y0), crackAt(y1)], half = CRACK.gap / 2;
      if (Math.min(low, high) > x0 + 0.07 && Math.max(low, high) < x1 - 0.07) {
        cut({ a: sides.a, b: [[low - half, y0], [high - half, y1]] }, wear, false);
        cut({ a: [[low + half, y0], [high + half, y1]], b: sides.b }, wear, true);
        return;
      }
    }
    cut(sides, wear, isPast((x0 + x1) / 2));
  };
  const cut = (sides: Sides, wear: number, leans: boolean): void => {
    const [x0, y0] = sides.a[0], [x1, y1] = sides.b[sides.b.length - 1];
    // (at the wall's broken edge: cut to the break, finer, and tipped a little on what's under it)
    const broken = [x0, (x0 + x1) / 2, x1].some((x) => breakAt(x, 0) < y1 + 0.04 || breakAt(x, face) < y1 + 0.04);
    const proud = creep() < CREPT.share ? creep() * CREPT.out : 0;
    const g = laidStone(sides, { seed: ++seed, deep: thick, wear, tint: 1, round: 0.022, spacing: broken ? BROKE.spacing : SPACING, proud }, face, -1);
    g.deleteAttribute('color');
    const p = g.attributes.position;
    if (plan.cutTo) for (let i = 0; i < p.count; i++) p.setY(i, Math.min(p.getY(i), plan.cutTo(p.getX(i))));
    const old = aged(g, { seed, tone: tone * (0.86 + rng() * 0.26), moss: 0.5, foot: 0.8 });
    if (broken) {
      // (one plane across it, as stone breaks, from the break's height at its one end to that at its other, never so low
      // that a slip of it is left; then the whole tipped on what's under it)
      const least = y0 + COURSE * BROKE.least, h0 = Math.max(least, breakAt(x0, 0)), h1 = Math.max(least, breakAt(x1, 0)), wide = Math.max(0.05, x1 - x0);
      const out = new Vec3(-(h1 - h0) / wide, 1, (creep() - 0.5) * 1.1).normalize();
      knocked(old, [{ at: new Vec3((x0 + x1) / 2, (h0 + h1) / 2, 0), out }], seed);
      const tip = (creep() - 0.5) * BROKE.tipped, turn = (creep() - 0.5) * BROKE.tipped, mid = (x0 + x1) / 2;
      old.translate(-mid, -y0, 0).rotateY(turn).rotateZ(tip).translate(mid, y0 - (Math.abs(tip) * wide) / 3, 0);
    }
    if (creep() < (broken ? 0.5 : 0.2)) {
      const bits = corners(creep, x1 - x0, y1 - y0, thick, broken ? 2 : 1, 0.04, broken ? 0.14 : 0.09, 0);
      for (const { at } of bits) at.set(at.x + (x0 + x1) / 2, at.y + (y0 + y1) / 2, at.z);
      knocked(old, bits, seed);
    }
    parts.push(leans ? past(old) : old);
  };
  // (what each course holds, for the one laid on it: from the plinth, whole)
  const tops: [number, number, number][] = [];
  let under: [number, number][] = [[0, long]];
  const courses = 24;
  for (let k = 0; k < courses; k++) {
    const y0 = PLINTH.high + k * COURSE, y1 = y0 + COURSE;
    let x = 0, first = true;
    const held: [number, number][] = [];
    while (x < long - 0.02) {
      let end = Math.min(long, x + BLOCK * (first && k % 2 ? 0.5 : 0.82 + rng() * 0.36));
      if (long - end < 0.24) end = long;
      first = false;
      const mid = (x + end) / 2, from = x;
      x = end;
      // (fallen where the wall's broken line passes under its middle, or where too little is left under it to lie on)
      const lies = under.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, end) - Math.max(a, from)), 0);
      const fallen = y0 + COURSE * (0.45 + 0.25 * rng()) > top(mid);
      // (over a window, held by its ring: only while the ring stands whole)
      const arched = w && top(w.x + w.half) > w.spring + w.half + RING.deep;
      const bridged = w && arched && Math.abs(mid - w.x) < w.half + RING.deep + BLOCK && y0 > w.spring;
      if (fallen || (lies < (end - from) * 0.58 && !bridged)) continue;
      held.push([from, end]);
      const gaps = w ? [y0 + 0.01, (y0 + y1) / 2, y1 - 0.01].map((y) => openingAt(w, y, RING.deep)) : [0];
      const wide = Math.max(...gaps), last = y1 > top(mid) - COURSE;
      if (!w || !wide || end <= w.x - wide || from >= w.x + wide) {
        const h = JOINT / 2;
        // (one come out of the wall altogether, the dark of its core behind it: never one the break has reached)
        if (creep() < BROKE.out && k > 0 && from > 0.1 && end < long - 0.1 && Math.min(top(from - 0.1), top(mid), top(end + 0.1)) > y1 + COURSE * 1.6) continue;
        stone({ a: [[from + h, y0 + h], [from + h, y1 - h]], b: [[end - h, y0 + h], [end - h, y1 - h]] }, last ? 1.5 : 0.75);
        continue;
      }
      // (beside the window: what's left of it either side, its end cut along the ring)
      for (const side of [-1, 1]) {
        const ys = Array.from({ length: 6 }, (_, i) => y0 + JOINT / 2 + ((COURSE - JOINT) * i) / 5);
        const cut = ys.map((y): FacePoint => [w.x + side * (openingAt(w, y, RING.deep) + JOINT / 2), y]);
        const far = side < 0 ? Math.min(from, w.x) : Math.max(end, w.x);
        const least = Math.min(...cut.map(([cx]) => (cx - far) * -side));
        if (least < 0.05) continue;
        const plain = ys.map((y): FacePoint => [far + (side < 0 ? JOINT / 2 : -JOINT / 2), y]);
        stone(side < 0 ? { a: plain, b: cut } : { a: cut, b: plain }, 0.3);
      }
    }
    for (const [a, b] of held) tops.push([a, b, y1]);
    under = held;
  }
  // (mortar behind the joints: a dark core as high as the stones over it, in strips along the wall)
  for (let x = 0.05; x < long - 0.05; x += 0.15) {
    const x1 = Math.min(long - 0.05, x + 0.15), mid = (x + x1) / 2;
    const highest = (at: number): number => tops.reduce((h, [a, b, y]) => (at > a && at < b ? Math.max(h, y) : h), PLINTH.high as number);
    const high = Math.min(highest(x), highest(x1), breakAt(x, 0) - 0.08, breakAt(x1, 0) - 0.08, breakAt(mid, face) - 0.04, breakAt(mid, -face) - 0.04) - 0.06;
    const spans: [number, number][] = [];
    const wide = w && Math.abs(mid - w.x) < w.half + RING.deep;
    if (!wide) spans.push([0, high]);
    else spans.push([0, Math.min(high, w!.sill - 0.02)], [w!.spring + Math.sqrt((w!.half + RING.deep) ** 2 - (mid - w!.x) ** 2), high]);
    for (const [a, b] of spans) {
      if (b - a < 0.05) continue;
      const g = shapes.box(x1 - x + 0.01, b - a, thick - MORTAR.back * 2).translate(mid, (a + b) / 2, 0).toNonIndexed();
      const core = aged(g, { seed: 3, tone: tone * MORTAR.shade, moss: 0.2 });
      parts.push(isPast(mid) ? past(core) : core);
    }
  }
  // (its plinth, moulded, all along both faces)
  parts.push(moulded(long + 0.02, thick, baseLines(PLINTH.high, PLINTH.out), { seed: plan.seed + 5, tone: tone * 0.94, moss: 0.9 })
    .translate(long / 2, 0, 0));
  if (w) parts.push(...windowRing(w, thick, plan.seed, tone, top));
  if (plan.ivy) {
    /** how high the wall's stones stand at `x` as laid */
    const stands = (x: number): number => Math.min(top(x) + 0.1, tops.reduce((h, [a, b, y]) => (x > a && x < b ? Math.max(h, y) : h), PLINTH.high as number));
    for (const turn of plan.ivyFront ? [0] : [0, Math.PI]) {
      const over = (x: number): number => (turn ? long - x : x);
      parts.push(ivy(plan.seed + (turn ? 9 : 4), plan.ivy, (_k, r) => {
        // (thickest at its tall end, hanging from the broken top)
        const x = r() * r() * long, at = turn ? long - x : x;
        return [at, Math.max(0.3, stands(over(at)) - 0.2 - r() * 0.2)];
      }, 1.7, -1, (x, y) => {
        const wx = over(x);
        if (wx < 0.03 || wx > long - 0.03 || y > stands(wx) - 0.08) return null;
        if (w && Math.abs(wx - w.x) < openingAt(w, y, 0) + 0.02) return null;
        const ring = w && Math.abs(wx - w.x) < openingAt(w, y, RING.deep) ? RING.proud : 0;
        return face + Math.max(ring, y < PLINTH.high ? PLINTH.out : 0) + 0.004;
      }).rotateY(turn).translate(turn ? long : 0, 0, 0));
    }
  }
  return joinStone(parts);
}

/** The window's jambs, sill and ring of voussoirs, what the broken top leaves of them. */
function windowRing(w: WindowAt, thick: number, seed: number, tone: number, top: (x: number) => number): Geometry[] {
  const parts: Geometry[] = [], deep = thick + RING.proud * 2, rng = mulberry(seed + 91);
  const put = (g: Geometry, k: number): void => {
    g.deleteAttribute('color');
    parts.push(aged(g, { seed: seed * 7 + k, tone: tone * (1 + rng() * 0.16), moss: 0.25 }));
  };
  const rise = w.spring - w.sill, stones = Math.max(2, Math.round(rise / 0.42)), high = rise / stones;
  for (const side of [-1, 1]) {
    for (let k = 0; k < stones; k++) {
      if (w.sill + (k + 1) * high > top(w.x + side * w.half) + 0.1) continue;
      put(dressedBlock(seed * 50 + k + (side > 0 ? 20 : 0), RING.deep - 0.004, high - JOINT, deep, 0.35, 1, undefined, 0.016)
        .translate(w.x + side * (w.half + RING.deep / 2), w.sill + (k + 0.5) * high, 0), k + (side > 0 ? 10 : 0));
    }
  }
  const count = 9, r = w.half + RING.deep / 2;
  for (let v = 0; v < count; v++) {
    const a = ((v + 0.5) / count) * Math.PI, key = v === (count - 1) / 2;
    if (w.spring + Math.sin(a) * r > top(w.x + Math.cos(a) * r) + 0.12) continue;
    put(dressedBlock(seed * 50 + 40 + v, (Math.PI * r) / count - 0.006, RING.deep + (key ? 0.08 : 0), deep + (key ? 0.05 : 0), 0.35, 1,
      (p) => p.setX((p.x * (r + p.y)) / r), 0.016).translate(0, r + (key ? 0.04 : 0), 0).rotateZ(a - Math.PI / 2)
      .translate(w.x, w.spring, 0), 30 + v);
  }
  parts.push(moulded(w.half * 2 + RING.deep * 2 + 0.12, thick + 0.06, [[-0.02, 0, 0.5], [0.05, 0.03, 0.8], [0.05, 0.1, 1.05], [0, 0.14, 1.1]],
    { seed: seed + 3, tone, moss: 0.8, foot: 0.01 }).translate(w.x, w.sill - 0.13, 0));
  return parts;
}

/** A broken top through `knots` (each its place along the wall and the height the wall stands to there, m): straight
 *  between them, so what's left is stumps and gaps, not one flight of steps. */
export const brokenThrough = (knots: readonly (readonly [x: number, y: number])[]) => (x: number): number => {
  const i = knots.findIndex(([at]) => at >= x);
  if (i <= 0) return i ? knots[knots.length - 1][1] : knots[0][1];
  const [x0, y0] = knots[i - 1], [x1, y1] = knots[i];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
};

/** A broken top falling from `from` m at the wall's start to `to` m at its end, in steps a stone long, ragged. */
export const brokenTop = (from: number, to: number, long: number, seed: number, fall = 1.2) => (x: number): number => {
  const t = Math.max(0, Math.min(1, x / long));
  return to + (from - to) * (1 - t) ** fall + 0.34 * (valueNoise3(Math.floor(x / 0.36) * 0.9 + seed, 0.5, 0.5, seed) - 0.5) * 2;
};
