// Highwarden's walls (data/castlePlan.ts: its plan) raised: the ring's ten stretches (curtain.ts), a tower at each corner
// (towers.ts), the gatehouse and the garden's gate tower (gate.ts), the ways up to the walk (climbs.ts), the terrace between
// its courts (terrace.ts), the watch's quarters (barracks.ts) and the keep standing free inside (keepOutside.ts), on the
// ground (groundwork.ts). Each part is a node of its own, so the one that hides him is left out alone (cutaway.ts).
import { LEANT } from '../../data/castle';
import { COURT, GATE_AT, KEEP, RING, SPIRALS, STRETCHES, WALLS, type Frame } from '../../data/castlePlan';
import { type LitMaterial, Node, type Vec3 } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import type { Updater } from '../propKit';
import { buildClimbs, type Winding } from './climbs';
import { bareAt, stretch } from './curtain';
import { Planting, type GreenMats } from './greenery';
import { ground } from './groundwork';
import { framed } from './joinery';
import { hangEntrance, keepOutside } from './keepOutside';
import type { CastleMats } from './mats';
import type { Cut, Raising, Solid } from './raising';
import type { Scenery } from './scenery';
import { cornerTower } from './towers';
import { ivy } from './verges';
import { wardStone } from './wardStone';

/** the lamps behind the keep's windows */
const GLASS_LIT = 0xffb060;

/** The ward as built. */
export interface Ward {
  /** what's left out while it hides him */
  cuts: Cut[];
  /** what a body, an arrow and the camera meet */
  solids: Solid[];
  /** the ring's stretches, each by its inner face's middle (+z inside, +x back along it) */
  stretches: readonly { node: Node; frame: Frame }[];
  windings: readonly Winding[];
  perches: readonly Vec3[];
  keep: Node;
  swing(open: number): void;
  /** the keep's leaded windows, lit by the hour */
  glass: LitMaterial;
}

/** A spot on the `nth` stretch's inner face, bare, the nearest to `share` of the way along it: x in its frame. */
export const bareX = (nth: number, share: number): number => (
  STRETCHES[nth] / 2 - bareAt(nth, share, LEANT.filter(([on]) => on === nth).map(([, from, to]) => [from, to])));

/** Highwarden's walls and ground built under `group`. */
export function* buildWard(group: Node, mats: CastleMats, green: GreenMats, obstacles: Obstacle[], updaters: Updater[], reached: (share: number) => void,
  furnish: (parent: Node) => Generator<void | PromiseLike<unknown>>, scenery?: Scenery): Generator<void | PromiseLike<unknown>, Ward, undefined> {
  if (!scenery || !(yield* scenery('terrain', group, mats))) yield* ground(group, mats);
  reached(0.2);
  yield;
  const raising: Raising = { group, mats, cuts: [], solids: [], perches: [] };
  const glass = mats.leaded;
  glass.emissive.set(GLASS_LIT);
  // Build the interior while the ring is in flight. Append in the original order so
  // cutaways, sentry perches and equal-distance collision ties stay deterministic.
  const inner: Raising = { group: new Node(), mats, cuts: [], solids: [], perches: [] };
  function* join(part: 'gates' | 'quarters') {
    const pieces = scenery && (yield* scenery(part, inner.group, mats, green));
    if (!pieces) {
      yield* wardStone(part, inner);
      return undefined;
    }
    inner.cuts.push(...pieces.cuts);
    inner.solids.push(...pieces.solids);
    inner.perches.push(...pieces.perches);
    obstacles.push(...pieces.obstacles);
    yield;
    return pieces;
  }
  const stairs = (yield* join('gates'))?.stairs;
  const windings = stairs ? stairs.map((nodes, i) => ({ ...nodes, spiral: SPIRALS[i], open: false }))
    : yield* buildClimbs(inner, obstacles);
  yield;
  const quarters = yield* join('quarters');
  const keep = quarters?.keep ?? (yield* keepOutside(inner, glass, obstacles));
  if (!quarters?.keep) yield* keepIvy(keep, green);
  yield;
  const swing = yield* hangEntrance(keep, mats, updaters);
  reached(0.27);
  yield;
  yield* furnish(inner.group);
  reached(0.33);
  const stretches: Ward['stretches'][number][] = [];
  for (const part of ['walls', 'towers'] as const) {
    const pieces = scenery && (yield* scenery(part, group, mats, green));
    if (pieces) {
      raising.cuts.push(...pieces.cuts);
      raising.solids.push(...pieces.solids);
      raising.perches.push(...pieces.perches);
      stretches.push(...pieces.stretches);
    } else if (part === 'walls') {
      for (let nth = 0; nth < RING.length; nth++) stretches.push(yield* stretch(raising, nth));
      yield* wallIvy(stretches, green);
    } else {
      for (let nth = 0; nth < RING.length; nth++) {
        if (nth !== GATE_AT) cornerTower(raising, nth);
        yield;
      }
    }
  }
  for (const child of [...inner.group.children]) group.add(child);
  raising.cuts.push(...inner.cuts);
  raising.solids.push(...inner.solids);
  raising.perches.push(...inner.perches);
  return { cuts: raising.cuts, solids: raising.solids, perches: raising.perches, stretches, windings, keep, swing, glass };
}

/** where ivy has got up the keep: the face it's on (a turn about y, how far out), its root along that, how high it's grown
 *  and how wide (m); kept off its windows */
const ON_KEEP: readonly (readonly [turn: number, out: number, x: number, high: number, wide: number])[] = [
  [0, KEEP.deep, -13.7, 5.6, 1.5], [0, KEEP.deep, -5.3, 4.1, 1.0], [0, KEEP.deep, 13.6, 4.8, 1.3], [Math.PI / 2, KEEP.half, 3.4, 5.0, 1.6], [Math.PI / 2, KEEP.half, -9.6, 4.6, 1.2],
  [Math.PI, KEEP.deep, -10.6, 5.2, 1.5], [Math.PI, KEEP.deep, 11.0, 4.4, 1.3], [-Math.PI / 2, KEEP.half, -9.6, 4.8, 1.3],
];

/** Ivy on the keep, made with the stone so the page only attaches the finished stretches. */
export function* keepIvy(keep: Node, green: GreenMats): Generator<void> {
  for (const [k, [turn, out, x, high, wide]] of ON_KEEP.entries()) {
    const planting = new Planting(k * 13 + 71);
    // (rooted before the plinth, laid back over its top onto the wall; its older growth low and broad, and one shoot aside)
    const face = (_: number, y: number): number => 0.38 - 0.36 * Math.min(1, Math.max(0, (y - KEEP.floor + 0.05) / 0.3));
    ivy(planting, x, high, wide, 700 + k * 11, face);
    ivy(planting, x + 0.3, high * 0.62, wide * 1.35, 703 + k * 11, face);
    ivy(planting, x - 0.5, high * 0.8, wide * 0.7, 707 + k * 11, face);
    yield* planting.steps(framed(keep, Math.sin(turn) * out, COURT, Math.cos(turn) * out, turn), green);
    yield;
  }
}

/** Each growth belongs to its own wall, so it goes with it in cutaway views. */
export function* wallIvy(stretches: Ward['stretches'], green: GreenMats): Generator<void> {
  const growths: readonly (readonly [nth: number, share: number, high: number, wide: number])[] = [
    [0, 0.5, 4.4, 1.4], [1, 0.2, 3.9, 1.3], [2, 0.86, 3.4, 1.1], [3, 0.9, 3.6, 1.1], [5, 0.2, 4.0, 1.3], [6, 0.85, 4.6, 1.5], [7, 0.5, 4.2, 1.4], [8, 0.4, 3.4, 1.2],
    [9, 0.8, 4.5, 1.3],
  ];
  for (const [nth, share, high, wide] of growths) {
    const planting = new Planting(nth * 17 + 3);
    ivy(planting, bareX(nth, share), Math.min(high, WALLS.walk - 0.9), wide, 900 + nth * 7, () => 0.02);
    yield* planting.steps(stretches[nth].node, green);
    yield;
  }
}
