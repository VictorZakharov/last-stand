// The stone chamber's shape (world/houses/trials.ts builds it; data/houses/trials.ts its size and the stone's place):
// an island of rock standing in a great cavern, its edge broken into crevices and dropping sheer to dark water far
// below, the cavern's walls far off and broken, its roof lost high in the dark. Only the front of the island meets the
// cavern's rock, where the way up comes down. Pure numbers and the functions that read them, so the cavern, the floor,
// the guard round the edge and the lab read one shape. Angles are about y in the chamber's frame: 0 faces +z (the way
// up), π/2 +x.
import { valueNoise3 } from '../../core/patterns';
import { HOUSES } from '../../data/houses';
import { STONE } from '../../data/houses/trials';

/** the island's half reach along z (its front, the way up's foot, at +z) */
export let FRONT_Z = HOUSES.trials.half[1];
/** how far the island reaches round its back and sides (m), and at its front where it runs under the cavern's rock;
 *  how far round the front the rock meets it (rad either side of +z) and over how much more it eases out */
export const ISLAND = { far: 14.6, front: 17.6, frontHalf: 0.55, ease: 0.32 };
/** how far down the water lies (m under the floor), how high the roof stands over the middle (m), and how far up the
 *  cavern's walls rise before they lean in to it */
export const DROP = 58;
export let ROOF = 46, WALLS_TO = 31;
/** the cleft in the roof over the stone that the shaft of light comes down through: how far round it opens (m) and
 *  how far up into the rock it runs over the roof (m), the light's crack at its head */
export const OPENING = { round: 3.4, rise: 12 };
/** the cavern's rock: how far it stands at the front (the way up's face) and round the rest (m, before its lumps) */
export const CAVERN = { front: 16.7, far: 47 };
/** the way up's mouth in the front's rock: the hole cut through the rock for the tunnel (its half width across x and its
 *  height, m), the tunnel's own walls standing in it */
export const MOUTH = { half: 2.3, high: 4.3, open: true };
/**
 * The tunnel the crack brings him down into (Kenneth's round 5: "Should spawn you in the tunnel, that kinda twists out,
 * so you don't see everything at the moment you teleport"): from the mouth it runs straight back into the rock (+z),
 * climbing by carved steps, then bends west (-x) to where the crack came down, blocked by fallen rock. Its legs' half
 * width as walked (m: their walls stand a little further out), its height over its floor (m), where its walls start in
 * the mouth (z), the west leg's sides (z), its blocked end (x, the rubble's face), how high its upper floor stands
 * (m), and its steps (where they begin and end along z, how many).
 */
export const TUNNEL = {
  half: 1.4, high: 3.5, mouth: 16.2, north: [20.6, 23.4] as const, end: -6.6, rise: 1.6,
  stairs: [16.6, 20.0] as const, steps: 8,
};
/** the old stair up at the west leg's end: where its first riser stands (x), its steps, each one's rise and tread,
 *  its half width between its walls (m), and how many of its steps a body climbs before the mist (Kenneth: "Allow to
 *  go up stairs a bit more"; the body stopped at its foot) */
export const UP_STAIR = { from: TUNNEL.end - 0.05, steps: 11, rise: 0.19, tread: 0.4, half: 1.2, climbed: 4 } as const;
/** the west leg's middle (z): the bend's middle and radius out from the stairs' head */
const WEST_Z = TUNNEL.stairs[1] + 2;
/** how far a body's middle stops short of the bounds (m: its radius; read climbing the stair up in `lab trials`) */
export const BODY_SHORT = 0.45;
/** the angles round the middle the tunnel's legs lie in (rad): the guard's band opened over them, the tunnel's own
 *  walls (`tunnelBounds`) keeping a body in it, out to the stair up's steps he climbs (at -0.345 the band met him 3
 *  steps up, x -7.6: Kenneth's round 17, "Allow to go up stairs a bit more") */
// The east end must also clear the full jamb, not just the centre of the passage.
const OPEN = { from: -0.4, to: 0.2, reach: 27 };
// The pillar's face starts at the foot of the stairs. The plinth stands proud of the carved blocks.
// The island guard opens over both jambs so only the actual stone stops a body there.
export const PORTAL_FACE = { z: 15.85, open: 1.75, out: 3.3, deep: 1, proud: 0.08 } as const;
const PLINTH_Z = PORTAL_FACE.z - PORTAL_FACE.proud;
/** the crevices cut into the island's edge: each its way (rad), its half width there (rad) and how far in it cuts (m) */
let CREVICES: readonly (readonly [number, number, number])[] = [
  [1.95, 0.075, 4.6], [-2.35, 0.09, 5.2], [3.02, 0.06, 3.6], [-1.25, 0.05, 2.8], [1.05, 0.045, 2.4],
];
/** Keep the paving and large props clear of the jagged lip. Only the collision band follows every notch. */
const PAVING_IN = 0.8;
const LIP = 0.22;
/** the nearest the front's guard lets him come to the way up's face (m short of `FRONT_Z`) */
const FRONT_KEEP = 0.35;

/**
 * An island as built: the chamber's, or the Trial's battleground's (world/houses/trialsDeep.ts: Kenneth's round 15,
 * "should be happning somehwere else, but similar spot with island, but much larger"). The pieces read the numbers
 * above as they're built, so a room built under `shapedAs` gets its own island from the same code: the chamber's are
 * the numbers as they stand.
 */
export interface IslandShape {
  frontZ: number; island: typeof ISLAND; crevices: readonly (readonly [number, number, number])[];
  roof: number; wallsTo: number; cavern: typeof CAVERN; mouth: typeof MOUTH; open: typeof OPEN;
}
/** the chamber's island, as the numbers above have it */
const CHAMBER_SHAPE: IslandShape = {
  frontZ: FRONT_Z, island: { ...ISLAND }, crevices: CREVICES, roof: ROOF, wallsTo: WALLS_TO, cavern: { ...CAVERN },
  mouth: { ...MOUTH }, open: { ...OPEN },
};

/** The numbers above set to `shape`'s. */
function useShape(shape: IslandShape): void {
  FRONT_Z = shape.frontZ;
  CREVICES = shape.crevices;
  ROOF = shape.roof;
  WALLS_TO = shape.wallsTo;
  Object.assign(ISLAND, shape.island);
  Object.assign(CAVERN, shape.cavern);
  Object.assign(MOUTH, shape.mouth);
  Object.assign(OPEN, shape.open);
}

/** `build` run with the island shaped as `shape` says, the chamber's put back after (whatever it threw). */
export function shapedAs<T>(shape: IslandShape, build: () => T): T {
  useShape(shape);
  try {
    return build();
  } finally {
    useShape(CHAMBER_SHAPE);
  }
}

/** `a` brought into (-π, π] */
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** 0 below `from`, 1 above `to`, eased between */
export const ease = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How much of the front the way `a` is (1 where the cavern's rock meets the island, 0 round its open sides). */
export function frontOf(a: number): number {
  const d = Math.abs(wrap(a));
  return 1 - ease(ISLAND.frontHalf, ISLAND.frontHalf + ISLAND.ease, d);
}

/** How far the island's floor reaches the way `a` (m): its broken rim, the crevices cut into it. */
export function islandReach(a: number): number {
  const c = Math.cos(a), s = Math.sin(a);
  const lumps = valueNoise3(c * 1.7, s * 1.7, 0.3, 211) - 0.5, chips = valueNoise3(c * 6, s * 6, 1.7, 212) - 0.5;
  let r = ISLAND.far * (1 + 0.16 * lumps) + 0.7 * chips;
  for (const [at, half, deep] of CREVICES) {
    const d = Math.abs(wrap(a - at));
    if (d < half) r -= deep * (1 - (d / half) ** 2) ** 1.4;
  }
  const front = frontOf(a);
  return r * (1 - front) + ISLAND.front * front;
}

/** Safe reach for the paving, rocks and lamps, whose footprints extend to either side of this bearing. */
export function guardReach(a: number): number {
  let near = Infinity;
  for (let k = -3; k <= 3; k++) near = Math.min(near, islandReach(a + k * 0.03));
  const rim = near - PAVING_IN, c = Math.cos(a);
  return c > 0.05 ? Math.min(rim, (FRONT_Z - FRONT_KEEP) / c) : rim;
}

/** How far out the guard's band stands the way `a` (m): the guard, but over the tunnel's legs, out past them, where
 *  the tunnel's own walls bound the floor. */
export function bandReach(a: number): number {
  const w = wrap(a);
  if (w > OPEN.from && w < OPEN.to) return OPEN.reach;
  // The wall already offsets by the body radius. A minimum over neighbouring angles
  // blocked metres of solid floor on both sides of a narrow crevice.
  // Behind the low kerb the floor slopes away. Stop at the inner edge of its
  // footing, so a hero cannot be wedged between two end stones and the drop.
  const footing = MOUTH.open && frontOf(a) <= 0.3 ? 0.61 : LIP;
  const rim = islandReach(a) - footing, c = Math.cos(a);
  // At the entrance the cliff and the six individual boulders bound the floor.
  // The rectangular paving limit cut across both piles, leaving empty space in front.
  if (MOUTH.open) return Math.min(rim, cavernReach(a) - LIP);
  return c > 0.05 ? Math.min(rim, (FRONT_Z - FRONT_KEEP) / c) : rim;
}

/** The tunnel's floor's height at (x, z) (m): 0 at its mouth, its steps, then its upper floor; 0 off it. */
export function tunnelFloor(x: number, z: number): number {
  const [from, to] = TUNNEL.stairs;
  if (z < from || x < TUNNEL.end - 3 || x > TUNNEL.half + 1.5) return 0;
  if (z >= to) return TUNNEL.rise;
  const step = Math.min(TUNNEL.steps - 1, Math.floor((z - from) / ((to - from) / TUNNEL.steps)));
  return (step + 1) * (TUNNEL.rise / TUNNEL.steps);
}

/** The floor's height at (x, z) as drawn (m): the tunnel's steps down and the old stair up's, the chamber's floor 0.
 *  For the rock cut away over them from above (`RoomSight.floorAt`, the houses' rule's floors map). */
export function floorDrawn(x: number, z: number): number {
  const drawn = tunnelFloor(x, z);
  if (drawn < TUNNEL.rise || x >= UP_STAIR.from) return drawn;
  const up = Math.floor((UP_STAIR.from - x) / UP_STAIR.tread) + 1;
  return TUNNEL.rise + UP_STAIR.rise * Math.min(UP_STAIR.steps, up);
}

/** The height a body walks at over the tunnel's floor (m): over the stairs a slope through their treads' middles, so a
 *  body eased to the floor's height follows them smoothly (stepped, it lagged a step behind, 0.25 m off the treads);
 *  the floor as drawn elsewhere (`tunnelFloor`). */
export function tunnelWalk(x: number, z: number): number {
  const [from, to] = TUNNEL.stairs, drawn = tunnelFloor(x, z);
  if (z >= to && drawn > 0 && x < UP_STAIR.from + UP_STAIR.tread / 2) return upWalk(x);
  if (z < from || z >= to || drawn === 0) return drawn;
  const half = TUNNEL.rise / TUNNEL.steps / 2;
  return Math.min(TUNNEL.rise, half + (TUNNEL.rise * (z - from)) / (to - from));
}

/** The height a body walks at up the stair up (m): a slope through its treads' middles from its foot. */
function upWalk(x: number): number {
  const up = (UP_STAIR.from + UP_STAIR.tread / 2 - x) / UP_STAIR.tread;
  return TUNNEL.rise + UP_STAIR.rise * Math.max(0, Math.min(UP_STAIR.steps, up));
}

/** the bend's inner corner: the middle the passage turns round (m), and how far from it a body may come (the walk's
 *  half width in from the bend's radius of 2) */
const INNER = { x: -2, z: TUNNEL.stairs[1], r: 2 - TUNNEL.half };
/** The boxes that bound the tunnel's floor (x0, z0, x1, z1, m), each its walls' rock as a body meets it: the rock
 *  beside its legs, behind its bend (one turned square to the bend, its middle and half side), and the rubble in the
 *  crack at its end; and the bend's inner corner, a post as round as its wall is drawn (`inner`), so a body cuts the
 *  corner close along the wall (Kenneth's round 16: "unable to cut corner in tunnel... allow player to go right up to
 *  wall"; the boxes met there in a square corner 0.45 m off the rock as drawn). */
export const TUNNEL_BOUNDS = {
  boxes: [
    // Only the carved plinths are flat. The flanking heaps use the drawn rocks in portal.ts.
    [-PORTAL_FACE.out, PLINTH_Z, -PORTAL_FACE.open, TUNNEL.mouth],
    [PORTAL_FACE.open, PLINTH_Z, PORTAL_FACE.out, TUNNEL.mouth],
    [-11, TUNNEL.mouth, -TUNNEL.half, INNER.z], [-11, TUNNEL.mouth, INNER.x, TUNNEL.north[0]],
    [TUNNEL.half, TUNNEL.mouth, 9, 26],
    [-11, TUNNEL.north[1], 9, 27],
    // (the stair up's walls, either side of its treads)
    [-11, 19, UP_STAIR.from, WEST_Z - UP_STAIR.half],
    [-11, WEST_Z + UP_STAIR.half, UP_STAIR.from, 27],
    // (the mist past the steps he climbs: the last box, which the lab's checks read as the passage's end, not rock)
    [-11, 19, UP_STAIR.from - UP_STAIR.tread * UP_STAIR.climbed - BODY_SHORT, 27],
  ] as const,
  corner: { x: TUNNEL.half, z: TUNNEL.north[1], half: 1.2 },
  inner: INNER,
};

/** How far the cavern's rock stands the way `a` at its foot (m), before its lumps. */
export function cavernReach(a: number): number {
  const d = Math.abs(wrap(a)), open = ease(0.42, 1.3, d);
  return CAVERN.front + (CAVERN.far - CAVERN.front) * open;
}

/** Whether (x, z) is where the island keeps its floor clear: the stone's pedestal and the way in from the way up. */
export function keptClear(x: number, z: number, room: number): boolean {
  return Math.hypot(x - STONE.x, z - STONE.z) < 3.2 + room || (z > STONE.z + 2 && Math.abs(x) < 2.6 + room);
}
