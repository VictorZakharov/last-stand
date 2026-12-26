// Highwarden's walls (data/castlePlan.ts: its plan) raised: the ring's ten stretches (curtain.ts), a tower at each corner
// (towers.ts), the gatehouse and the garden's gate tower (gate.ts), the ways up to the walk (climbs.ts), the terrace between
// its courts (terrace.ts), the watch's quarters (barracks.ts) and the keep standing free inside (keepOutside.ts), on the
// ground (groundwork.ts). Each part is a node of its own, so the one that hides him is left out alone (cutaway.ts).
import { LEANT } from '../../data/castle';
import { GATE, GATE_AT, RING, STRETCHES, WALLS, type Frame } from '../../data/castlePlan';
import type { LitMaterial, Node, Vec3 } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import type { Updater } from '../propKit';
import { barracks } from './barracks';
import { buildClimbs, type Winding } from './climbs';
import { bareAt, stretch } from './curtain';
import { gatehouse, posternTower, slide } from './gate';
import { leadedGlass } from './glazing';
import { Planting, type GreenMats } from './greenery';
import { ground } from './groundwork';
import { framed } from './joinery';
import { keepOutside } from './keepOutside';
import type { CastleMats } from './mats';
import { kept, type Cut, type Raising, type Solid } from './raising';
import { terrace } from './terrace';
import { cornerTower } from './towers';
import { ivy } from './verges';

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
  /** the keep's leaded windows, lit by the hour */
  glass: LitMaterial;
}

/** A spot on the `nth` stretch's inner face, bare, the nearest to `share` of the way along it: x in its frame. */
export const bareX = (nth: number, share: number): number => (
  STRETCHES[nth] / 2 - bareAt(nth, share, LEANT.filter(([on]) => on === nth).map(([, from, to]) => [from, to])));

/** Highwarden's walls and ground built under `group`. */
export function* buildWard(group: Node, mats: CastleMats, obstacles: Obstacle[], updaters: Updater[], reached: (share: number) => void): Generator<void, Ward, undefined> {
  yield* ground(group, mats);
  reached(0.2);
  yield;
  const raising: Raising = { group, mats, cuts: [], solids: [], perches: [] };
  const glass = leadedGlass();
  glass.emissive.set(GLASS_LIT);
  const stretches: Ward['stretches'][number][] = [];
  for (let nth = 0; nth < RING.length; nth++) stretches.push(yield* stretch(raising, nth));
  for (let nth = 0; nth < RING.length; nth++) {
    if (nth !== GATE_AT) cornerTower(raising, nth);
    yield;
  }
  reached(0.27);
  gatehouse(raising);
  yield;
  slide(framed(kept(raising, 'castle slide', { x: GATE.x, z: GATE.z + GATE.deep - 1.7, turn: Math.PI }), 0, 0, 0), mats);
  posternTower(raising);
  yield;
  const windings = yield* buildClimbs(raising, obstacles);
  terrace(raising);
  yield;
  barracks(raising);
  yield;
  const keep = yield* keepOutside(raising, glass, updaters);
  return { cuts: raising.cuts, solids: raising.solids, perches: raising.perches, stretches, windings, keep, glass };
}

/** Ivy on the walls' inner faces, each growth on its own stretch's node so it goes with it. */
export function climbing({ stretches }: Ward, green: GreenMats): void {
  const growths: readonly (readonly [nth: number, share: number, high: number, wide: number])[] = [
    [0, 0.5, 4.4, 1.4], [1, 0.2, 3.9, 1.3], [2, 0.86, 3.4, 1.1], [3, 0.9, 3.6, 1.1], [5, 0.2, 4.0, 1.3], [6, 0.85, 4.6, 1.5], [7, 0.5, 4.2, 1.4], [8, 0.4, 3.4, 1.2],
    [9, 0.8, 4.5, 1.3],
  ];
  for (const [nth, share, high, wide] of growths) {
    const planting = new Planting(nth * 17 + 3);
    ivy(planting, bareX(nth, share), Math.min(high, WALLS.walk - 0.9), wide, 900 + nth * 7, () => 0.02);
    planting.build(stretches[nth].node, green);
  }
}
