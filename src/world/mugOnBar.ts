// Where a mug may stand on the tavern's bar, and the way it slides over it (tavernKeeper.ts): clear of the keg and the
// house's cups that stand there, round them where they lie in its way. Slid straight to a hero at the tap, every ale
// went through the keg from end to end, too fast to see, and an empty set down there stood inside it (#1689). It's
// shoved off from rest by the keeper's hand, then run down by the wood: it once began at its top speed, 7 m/s to a
// hero at the bar's other end (`lab keeperday --parts slides`).
import { BAR, BAR_CUPS, PLACES } from '../data/tavern';
import { Vec3 } from '../engine/api';
import { lerp } from '../util';

/** the keg lying across the bar at the tap (room m: its middle, its radius, its length) */
export const KEG = { x: BAR.x + BAR.half - 0.38, z: PLACES.tap.z + 0.34, r: 0.15, long: 0.4 };
/** what stands on the bar, seen from above (room m: a cup with its handle, toward the keeper) */
interface Thing { x0: number; x1: number; z0: number; z1: number }
const THINGS: readonly Thing[] = [
  { x0: KEG.x - KEG.long / 2, x1: KEG.x + KEG.long / 2, z0: KEG.z - KEG.r, z1: KEG.z + KEG.r },
  ...BAR_CUPS.map(({ x, z }) => ({ x0: x - 0.05, x1: x + 0.09, z0: z - 0.05, z1: z + 0.05 })),
];
/** A mug's half width with a finger's room (m), and the room his hand takes beside one he draws in. */
const MUG_HALF = 0.055, HAND_ROOM = 0.09;

/** its top speed at the most (m/s), and the share of its time it's shoved for before it runs down */
const SLID = { most: 3.2, shoved: 0.18 };
/** how a way is chosen: where along the bar it may head and come in from, `past` its two ends and tried `apart` (m),
 *  what a metre into something costs against a metre longer, and the points it's read at: `samples` to try a bend,
 *  `fine` before it's taken. (At 24 a bent way's last points are 24 cm apart, and it was taken as clear stepping over
 *  the ale already stood before its hero, 19 cm across) */
const WAY = { apart: 0.1, past: 0.7, into: 600, samples: 24, fine: 120 };

/** the lab's canaries: at its top speed from the first frame; straight through whatever stands in its way; its bends
 *  read at a few points alone */
export const MUG_SLIDES = { flung: false, through: false, coarse: false };

/** a mug's place on the bar (room m) */
export interface Stands { x: number; z: number }

/** How near a mug at (x, z) stands to anything on the bar (m; below 0 in it), `mugs` the others there. */
export function clearOnBar(x: number, z: number, mugs: readonly Stands[] = []): number {
  let least = Infinity;
  for (const thing of THINGS) least = Math.min(least, offBox(x, z, thing.x0, thing.x1, thing.z0, thing.z1));
  for (const mug of mugs) least = Math.min(least, offBox(x, z, mug.x - 0.04, mug.x + 0.04, mug.z - 0.04, mug.z + 0.04));
  return least - MUG_HALF;
}
/** How far (x, z) is off a box seen from above (m: below 0 in it). */
function offBox(x: number, z: number, x0: number, x1: number, z0: number, z1: number): number {
  const dx = Math.max(x0 - x, x - x1), dz = Math.max(z0 - z, z - z1);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
}

/** Whether the keeper's hand comes at a mug at (x, z) from his side of the bar, nothing between. */
export function reachedOnBar(x: number, z: number): boolean {
  if (MUG_SLIDES.through) return true;
  return THINGS.every(({ x1, z0, z1 }) => x > x1 || z < z0 - HAND_ROOM || z > z1 + HAND_ROOM);
}

/** The spot nearest `z` along the bar, `x` across it, where a mug stands clear of what's there, `mugs` among it, and
 *  the keeper reaches it: an ale is slid to there, and an empty one set down there. */
export function standsOnBar(x: number, z: number, mugs: readonly Stands[] = []): number {
  if (MUG_SLIDES.through) return z;
  for (let off = 0; off < 1; off += 0.02) {
    for (const at of [z - off, z + off]) {
      if (at > BAR.from + 0.1 && at < BAR.to - 0.1 && reachedOnBar(x, at) && clearOnBar(x, at, mugs) >= 0) return at;
    }
  }
  return z;
}

/** A way over the bar: where it is at each share of its length (0 to 1), and how long it is (m). */
export interface BarWay { at: (share: number) => Vec3; long: number }

/** The shortest way for a mug from `from` to `to` clear of what stands on the bar, `mugs` among it: straight, or bent. */
export function wayOnBar(from: Vec3, to: Vec3, mugs: readonly Stands[]): BarWay {
  const straight = curve(from, null, to);
  if (MUG_SLIDES.through) return measured(straight);
  const fine = MUG_SLIDES.coarse ? WAY.samples : WAY.fine;
  let best = straight, least = cost(from, null, to, mugs, Infinity, fine);
  // (clear as it is: nothing to go round)
  if (least < from.distanceTo(to) + 0.001) return measured(straight);
  // (either end's anywhere along the whole way: held near its own end, a long slide found no bend clear of the cups)
  const low = Math.min(from.z, to.z) - WAY.past, high = Math.max(from.z, to.z) + WAY.past;
  for (let first = low; first <= high; first += WAY.apart) {
    for (let last = low; last <= high; last += WAY.apart) {
      const bend: Bend = [first, last];
      if (cost(from, bend, to, mugs, least, WAY.samples) >= least) continue;
      const costs = cost(from, bend, to, mugs, least, fine);
      if (costs < least) [best, least] = [curve(from, bend, to), costs];
    }
  }
  return measured(best);
}

/** where along the bar a way heads as it leaves, and where it comes in from (null: straight) */
type Bend = readonly [number, number] | null;
/** How much of each end a bent way is at `k`, along the bar and across it. */
const across = (from: Vec3, to: Vec3, bend: Bend, k: number) => lerp(from.x, to.x, bend ? k * k * (3 - 2 * k) : k);
function along(from: Vec3, to: Vec3, bend: Bend, k: number): number {
  if (!bend) return lerp(from.z, to.z, k);
  const left = 1 - k;
  return from.z * left ** 3 + 3 * bend[0] * left * left * k + 3 * bend[1] * left * k * k + to.z * k ** 3;
}
const curve = (from: Vec3, bend: Bend, to: Vec3) => (k: number): Vec3 =>
  new Vec3(across(from, to, bend, k), from.y, along(from, to, bend, k));

/** What a way costs, read at `samples` points: its length, and dearly how far into anything it goes; given up once
 *  past `least`. */
function cost(from: Vec3, bend: Bend, to: Vec3, mugs: readonly Stands[], least: number, samples: number): number {
  let costs = 0, wasX = from.x, wasZ = from.z;
  for (let i = 1; i <= samples && costs < least; i++) {
    const x = across(from, to, bend, i / samples), z = along(from, to, bend, i / samples);
    costs += Math.hypot(x - wasX, z - wasZ) + Math.max(0, -clearOnBar(x, z, mugs)) * (WAY.into / samples);
    wasX = x;
    wasZ = z;
  }
  return costs;
}

/** A curve read by its length, so what goes along it keeps its pace round the bends. */
function measured(way: (k: number) => Vec3): BarWay {
  const steps = 40, gone = [0];
  for (let i = 1; i <= steps; i++) gone.push(gone[i - 1] + way(i / steps).distanceTo(way((i - 1) / steps)));
  const long = gone[steps];
  const at = (share: number) => {
    const reached = share * long;
    let i = 1;
    while (i < steps && gone[i] < reached) i++;
    const step = gone[i] - gone[i - 1];
    return way((i - 1 + (step > 0 ? Math.min(1, (reached - gone[i - 1]) / step) : 1)) / steps);
  };
  return { at, long };
}

/** How long a mug slides over `distance` m, `least` s at the least (its mean speed is half its top one). */
export function slideTime(distance: number, least: number): number {
  return MUG_SLIDES.flung ? least : Math.max(least, (2 * distance) / SLID.most);
}

/** How much of its way it has gone at `k` of its time (0 to 1). */
export function slidShare(k: number): number {
  const shoved = MUG_SLIDES.flung ? 0 : SLID.shoved;
  return k < shoved ? k ** 2 / shoved : 1 - (1 - k) ** 2 / (1 - shoved);
}
