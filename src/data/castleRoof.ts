// The keep's roof as it's walked on (world/castle/keepRoof.ts builds it, roofWalk.ts what stands on it): a walk all round a
// slated roof, come out onto by the steep stair from the watch room (data/castleHigh.ts `ROOF_STAIR`), and two of the corner
// turrets open at their tops, up a few steps along the parapet, for the archers. (From the owner: "towers with archers".)
//
// Its heights are part of the ward's upper floor (world/castle/wardFloors.ts), as the walls' walk is: no stair of the ward's
// joins them. The keep's frame is the floors' inside it: x, z from its middle.
import { KEEP, KEEP_ROOF, STEP, TOWER, walkAt, type Frame, type Spot } from './castlePlan.ts';
import type { VillageObject } from './village';

/** The slated roof: half its length and half its depth, how high its eaves are and its ridge over them, where its middle is
 *  (z), and how far its eaves reach past its walls (m). */
export const SLATED = { half: 12.7, deep: 8.2, eaves: 0.9, rise: 6.4, z: 2.2, over: 0.36 };
/** how far a merlon's inner face stands in from the walls' outside (m, less than 0: past it) */
const PARAPET = 0.05;

/** A turret open at its top: which side of the keep's middle it's on, and how many steps go up to it. */
export interface OpenTop { sx: -1 | 1; sz: -1 | 1; risers: number }
export const OPEN_TOPS: readonly OpenTop[] = [{ sx: -1, sz: 1, risers: 6 }, { sx: 1, sz: -1, risers: 9 }];
/** the steps up to one, along the parapet: half their width, and how far from the turret's middle their head is (m) */
export const TOP_STEPS = { half: 0.76, head: 3.1 };
/** how high an open turret's floor is over the walk (m) */
export const topOver = ({ risers }: OpenTop): number => risers * STEP.rise;
/** the steps' middle (x), and where their head and their foot are (z), in the keep's frame */
export function topSteps({ sx, sz, risers }: OpenTop): { x: number; head: number; foot: number } {
  const head = sz * (KEEP.turret.z - TOP_STEPS.head);
  return { x: sx * (KEEP.half - PARAPET - TOP_STEPS.half), head, foot: head - sz * (risers - 1) * STEP.going };
}

/** The gap in its parapet the steps come in by: how far aside of the turret's middle its own middle is, and the piers either side
 *  of it, from the turret's middle. */
export function topGap(top: OpenTop): { aside: number; piers: readonly Spot[] } {
  const aside = topSteps(top).x - top.sx * KEEP.turret.x;
  const crown = KEEP.turret.r + 0.13;
  return { aside, piers: [-1, 1].map((side): Spot => {
    const x = aside + side * (TOP_STEPS.half + 0.25);
    return [x, -top.sz * Math.sqrt(crown ** 2 - x ** 2)];
  }) };
}

/** Whether (x, z) of the ward `floor` m high is up on the keep's roof, which no stair of the ward's own leads to. */
export const isOnRoof = (x: number, z: number, floor: number): boolean => floor > KEEP_ROOF - 1 && roofAt(x, z) !== null;

/** The height of the roof's walk at (x, z) of the ward, of its turrets' floors and the steps to them; null off the keep. */
export function roofAt(x: number, z: number): number | null {
  const [left, out] = [x - KEEP.x, z - KEEP.z];
  if (Math.abs(left) > KEEP.turret.x + KEEP.turret.r + 1 || Math.abs(out) > KEEP.turret.z + KEEP.turret.r + 1) return null;
  for (const top of OPEN_TOPS) {
    if (Math.hypot(left - top.sx * KEEP.turret.x, out - top.sz * KEEP.turret.z) <= KEEP.turret.r + TOWER.over) return KEEP_ROOF + topOver(top);
    const steps = topSteps(top);
    const gone = (steps.head - out) * top.sz;
    if (Math.abs(left - steps.x) > TOP_STEPS.half + 0.1 || gone > (top.risers - 1) * STEP.going) continue;
    if (gone > -0.5) return KEEP_ROOF + topOver(top) - (gone > 0 ? STEP.rise * Math.ceil(gone / STEP.going + 1e-6) : 0);
  }
  return Math.abs(left) <= KEEP.half + 0.3 && Math.abs(out) <= KEEP.deep + 0.3 ? KEEP_ROOF : null;
}

/** The ward's upper floor at (x, z): the keep's roof, or the walls' walk; null where there's neither. */
export const upperAt = (x: number, z: number): number | null => roofAt(x, z) ?? walkAt(x, z);

/** The heights its floors stand at, highest first. */
export const ROOF_LEVELS: readonly number[] = [...OPEN_TOPS.map((top) => KEEP_ROOF + topOver(top)), KEEP_ROOF].sort((one, other) => other - one);

// --- the way up onto it ---
/** the hatch at the roof's end of the watch's stair (the keep's frame), half how wide and how deep it is (m): as long as its
 *  flight is gentler than the look down at it, or each step hides the next */
export const HATCH = { x: -7.4, z: -10.7, half: 0.5, deep: 1.2 };
/** the stair's foot as it stands in the watch room, which is a place of its own: the hatch needn't be over it to the hand */
const IN_WATCH = { x: -7.4, z: -11.3 };
const EAST = Math.PI / 2, SOUTH = 0;
/** where he comes out by it, at the head of its flight, and stands to go down: looking along the walk to the beacon */
export const ON_ROOF = { x: KEEP.x + HATCH.x, z: KEEP.z + HATCH.z - HATCH.deep - 0.6, facing: EAST, up: true, high: KEEP_ROOF } as const;
const CALLED = "The watch's stair";
/** The stair's two ends as they're used: up from the watch room (that place's frame), and down from the roof (the ward's). */
export const ROOF_DOORS: { readonly up: Omit<VillageObject, 'room'>; readonly down: Omit<VillageObject, 'room'> } = {
  up: { id: 'castleRoofStair', use: 'enter', into: 'castle', comes: { ...ON_ROOF }, at: [IN_WATCH.x, IN_WATCH.z + 0.1], stand: [IN_WATCH.x, IN_WATCH.z + 1.1],
    reach: 1.5, label: 2.4, tall: 2.6, name: CALLED, verb: 'Up to the roof' },
  down: { id: 'castleRoofHatch', use: 'enter', into: 'castleHigh', comes: { x: IN_WATCH.x, z: IN_WATCH.z + 1.4, facing: SOUTH },
    // (used at the flight's head, or where he comes out by it he's past its reach)
    at: [KEEP.x + HATCH.x, KEEP.z + HATCH.z - HATCH.deep + 0.5], stand: [ON_ROOF.x, ON_ROOF.z], reach: 1.7, label: 1.5, tall: 1.2, floor: KEEP_ROOF,
    name: CALLED, verb: 'Down to the watch room' },
};

// --- who keeps it, and what light there is ---
/** a post on it: `left` and `out` of the keep's middle, looking out the way `turn` faces */
const onRoof = (left: number, out: number, turn: number): Frame => ({ x: KEEP.x + left, z: KEEP.z + out, turn });
/** An archer on each open turret, out by its merlons and looking out over the corner, and how high he stands. */
export const ROOF_ARCHERS: readonly { at: Frame; up: number }[] = OPEN_TOPS.map((top) => {
  const turn = Math.atan2(top.sx, top.sz);
  const reach = 1.55;
  return { at: onRoof(top.sx * KEEP.turret.x + Math.sin(turn) * reach, top.sz * KEEP.turret.z + Math.cos(turn) * reach, turn), up: KEEP_ROOF + topOver(top) };
});
/** the watch on the walk: over the ward, and by the beacon to the north */
export const ROOF_WATCH: readonly Frame[] = [onRoof(9.6, 13.15, SOUTH), onRoof(-3.2, -13.15, Math.PI)];
/** the lanterns on it, on posts by the parapet: by the hatch, by each flight of steps, and over the great
 *  door (each clear of what stands by it, or it burns a pale patch on it) */
export const ROOF_LANTERNS: readonly Spot[] = ([[-10.6, -13.2], [13.4, -7.6], [-13.9, 11.9], [6.2, 12.6]] as const)
  .map(([left, out]) => [KEEP.x + left, KEEP.z + out]);
