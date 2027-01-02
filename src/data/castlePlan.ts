// Highwarden's plan (world/castle/ builds it): a ring of walls with a walk all the way round it, a tower at each corner and
// a deep gatehouse; inside, a lower ward by the gate and an upper court over it, where the keep stands free of the walls;
// the ways up to the walk; and the height of both floors anywhere (world/castle/wardFloors.ts lays them as relief).
// (From the owner, of the square ward it was, the keep in its north wall: "its not realistic", "keep needs to be completely
// inside the walls", "walls player can climb via spiral stairs, ladders", "walls with guards, towers with archers".)
//
// x east, z south, y up from the lower ward's ground.

/** a point of the floor (x, z) */
export type Spot = readonly [number, number];
/** Where something stands: its middle and its turn about y (rad: its own +z to the ward's south at 0). */
export interface Frame { x: number; z: number; turn: number }

/** A point (x, z) of what stands in `frame`, in the ward. */
export function inFrame({ x, z, turn }: Frame, left: number, out: number): [number, number] {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return [x + left * cos + out * sin, z - left * sin + out * cos];
}
/** A point of the ward as what stands in `frame` has it. */
export function fromFrame({ x, z, turn }: Frame, atX: number, atZ: number): [number, number] {
  const [cos, sin, dx, dz] = [Math.cos(turn), Math.sin(turn), atX - x, atZ - z];
  return [dx * cos - dz * sin, dx * sin + dz * cos];
}
/** `frame` moved `left` and `out` its own way, and turned on by `turn`. */
export function within(frame: Frame, left: number, out: number, turn = 0): Frame {
  const [x, z] = inFrame(frame, left, out);
  return { x, z, turn: frame.turn + turn };
}

// --- heights ---
/** how high the upper court lies over the lower ward (m) */
export const COURT = 1.2;
/** The walls: their thickness, their walk's height, and how high the open towers' and the gatehouse's floors are (m). */
export const WALLS = { thick: 2.4, walk: 5.4, top: 7.8 };
/** a step of any of the stairs: how much it rises, and how far it goes on along the walk's */
export const STEP = { rise: 0.2, going: 0.27 };

// --- the ring ---
/** The walls' middle line, from the north-west tower round by the west, the gate (`GATE_AT`) and the east. */
export const RING: readonly Spot[] = [[-24, -54.5], [-35, -38], [-33, -6], [-25, 18], [7, 25.5], [26.5, 17.5], [32.5, -5], [34, -33], [27, -52.5],
  [4, -56.5]];
const next = (nth: number): Spot => RING[(nth + 1) % RING.length];
/** how long each stretch of the walls is, from one corner's middle to the next's */
export const STRETCHES: readonly number[] = RING.map(([x, z], nth) => Math.hypot(next(nth)[0] - x, next(nth)[1] - z));

/** A place by the `nth` stretch of the walls, `along` it from its first corner and `off` its middle line to the inside: turned
 *  to face the inside, so its own +x goes back along the stretch. */
export function byWall(nth: number, along: number, off = 0): Frame {
  const [fromX, fromZ] = RING[nth];
  const [toX, toZ] = next(nth);
  const long = STRETCHES[nth];
  const [dx, dz] = [(toX - fromX) / long, (toZ - fromZ) / long];
  return { x: fromX + dx * along + dz * off, z: fromZ + dz * along - dx * off, turn: Math.atan2(dz, -dx) };
}
/** each stretch's way along, unit long: asked of for every spot of the ground, so worked out once */
const RUNS = STRETCHES.map((long, nth) => ({ dx: (next(nth)[0] - RING[nth][0]) / long, dz: (next(nth)[1] - RING[nth][1]) / long }));
/** How far (x, z) is along the `nth` stretch, and off its middle line to the inside. */
function onStretch(nth: number, x: number, z: number): [along: number, off: number] {
  const { dx, dz } = RUNS[nth];
  const [fromX, fromZ] = [x - RING[nth][0], z - RING[nth][1]];
  return [fromX * dx + fromZ * dz, fromX * dz - fromZ * dx];
}
/** Whether (x, z) is inside the ring's middle line, `by` m in from it at least. */
export function insideRing(x: number, z: number, by = 0): boolean {
  // (the ring is convex)
  for (let nth = 0; nth < RUNS.length; nth++) if (offset(nth, x, z) < by) return false;
  return true;
}
/** How far inside the walls' inner faces (x, z) is (m); less than 0 in the wall and outside it. */
export function fromWalls(x: number, z: number): number {
  let nearest = Infinity;
  for (let nth = 0; nth < RUNS.length; nth++) nearest = Math.min(nearest, offset(nth, x, z));
  return nearest - WALLS.thick / 2;
}

/** A stretch of ground: its least and greatest corner. */
export interface Ground { min: { x: number; z: number }; max: { x: number; z: number } }

/** How many times as far from `eye` the ground in `box` is as the walls' outer faces are where the ways there leave them (over
 *  1 outside them): no spot of it less than `least`, none more than `most`. The eye may be out past a wall itself (the camera
 *  behind him on its walk): both Infinity where some way never comes in. */
export function beyondRing(eye: { x: number; z: number }, { min, max }: Ground): { least: number; most: number } {
  const [x, z, wide, deep] = [(min.x + max.x) / 2, (min.z + max.z) / 2, (max.x - min.x) / 2, (max.z - min.z) / 2];
  let [least, most, comesIn] = [0, 0, Infinity];
  for (let nth = 0; nth < RUNS.length; nth++) {
    const here = offset(nth, eye.x, eye.z) + WALLS.thick / 2, there = offset(nth, x, z) + WALLS.thick / 2;
    const reach = Math.abs(RUNS[nth].dz) * wide + Math.abs(RUNS[nth].dx) * deep;
    if (here > 0) {
      least = Math.max(least, 1 - (there + reach) / here);
      most = Math.max(most, 1 - (there - reach) / here);
    } else if (there - reach <= 0) return NEVER_IN;
    else comesIn = Math.min(comesIn, 1 - (there - reach) / here);
  }
  return most < comesIn ? { least, most } : NEVER_IN;
}
const NEVER_IN = { least: Infinity, most: Infinity };

/** The perpendicular component alone, without allocating a pair for every wall at each sample. */
function offset(nth: number, x: number, z: number): number {
  const { dx, dz } = RUNS[nth];
  return (x - RING[nth][0]) * dz - (z - RING[nth][1]) * dx;
}

/** the corner the gatehouse stands at */
export const GATE_AT = 4;
/** the corners whose towers are roofed: the walk goes by them, where it goes over the others' tops */
export const ROOFED: ReadonlySet<number> = new Set([1, 7, 9]);
/** The towers: their radius (m), how far their floors go out over it on their corbels, and the roofed ones' upper storey: its own, and how far out from the tower's middle it's set. */
export const TOWER = { r: 3.2, over: 0.34, upper: 2, set: 1.2 };
/** The way out of the ring at the `nth` corner (rad: a turn about y, +z that way). */
export function outwardAt(nth: number): number {
  const before = byWall((nth + RING.length - 1) % RING.length, 0).turn;
  const after = byWall(nth, 0).turn;
  return Math.atan2(-Math.sin(before) - Math.sin(after), -Math.cos(before) - Math.cos(after));
}
/** The gatehouse: its middle, its half width and half depth, its two drums outside. */
export const GATE = { x: 7, z: 26, half: 5.8, deep: 4, drum: { apart: 5, z: 29.2, r: 2.4 } };
/** The stream beneath the bridge. Same cut for the crag, the water and the map. */
export const DITCH = {
  line: [[-33, 23], [-16, 31.6], [-2, 38], [7, 39.6], [16, 38], [27, 31], [38, 14], [50, 6], [61, 2.6], [74, -10]] as readonly Spot[],
  half: 5.2, deep: 3.4,
};

/** The barred way to the Marshal's garden, under a tower of its own in the east wall (`along` its stretch): half how wide the
 *  tower is and how deep, its floor's height, and the passage's half width and the height of its arch's spring. */
export const POSTERN = { nth: 6, along: 15.03, half: 2.8, deep: 3, top: 6.6, way: 1.2, spring: 1.75 };
export const POSTERN_AT = byWall(POSTERN.nth, POSTERN.along);

// --- the ways up ---
/** A spiral stair in a turret against the inside of the wall: a turn and a half, in by a door on the yard's side and out by one
 *  over it on the wall's. */
export interface Spiral { nth: number; along: number; at: Frame; foot: number }
/** the turrets: their radius over all and inside, their newel's, and half the angle of a door and its landing (rad) */
export const TURRET = { r: 1.8, room: 1.5, newel: 0.16, landing: 0.46, off: 2.6 };
export const SPIRALS: readonly Spiral[] = [{ nth: 3, along: 21, foot: 0 }, { nth: 1, along: 21, foot: COURT }]
  .map(({ nth, along, foot }) => ({ nth, along, foot, at: byWall(nth, along, TURRET.off) }));
/** how far round the stair goes from one landing's middle to the other's (rad), and how far in from either a body stands, clear
 *  of what shuts the other turn off */
const ROUND = Math.PI * 3;
const CLEAR = 0.3;

/** A steep flight of timber steps up the inside of the wall, rising on along the stretch from `along`. */
export interface Flight { nth: number; along: number; foot: number; risers: number }
/** the flights: half their width, how far each step goes on, how far their middle is off the wall's, and how long the landing at
 *  their head is */
// (the landing's a body's room to turn in: 1.2 m long, he was stopped by its end rail as he turned down the steps)
export const FLIGHT = { half: 0.75, going: 0.225, off: 2.02, landing: 1.72 };
export const FLIGHTS: readonly Flight[] = [{ nth: 6, along: 4.6 }, { nth: 9, along: 10.5 }]
  .map((flight) => ({ ...flight, foot: COURT, risers: Math.round((WALLS.walk - COURT) / STEP.rise) }));
/** how long a flight is, from its first riser to its last */
export const flightLong = ({ risers }: Flight): number => (risers - 1) * FLIGHT.going;

/** Steps on the walk itself, up from it to a tower's or the gatehouse's floor: from `foot` to `head` along the stretch. */
export interface Rise {
  nth: number;
  foot: number;
  head: number;
  top: number;
  /** how far a corner of its head is from what it comes up to, where the wall meets that aslant (the gatehouse; m) */
  slant: number;
}
const riseLong = (top: number): number => (Math.round((top - WALLS.walk) / STEP.rise) - 1) * STEP.going;
export const RISES: readonly Rise[] = RING.flatMap((_, nth): Rise[] => {
  const long = STRETCHES[nth];
  const rises: Rise[] = [];
  const up = (head: number, way: number, top: number, off = 0): void => {
    rises.push({ nth, head, foot: head + way * riseLong(top), top, slant: off });
  };
  // (where the stretch leaves its first corner's tower or the gatehouse, and where it comes to its last's)
  const [dx, dz] = [(next(nth)[0] - RING[nth][0]) / long, (next(nth)[1] - RING[nth][1]) / long];
  const slant = (Math.abs(dz / dx) * WALLS.thick) / 2;
  const cornerEdge = TOWER.r + 0.12;
  if (nth === GATE_AT) up((GATE.x + GATE.half - RING[nth][0]) / dx, 1, WALLS.top, slant);
  else if (!ROOFED.has(nth)) up(cornerEdge, 1, WALLS.top);
  const last = (nth + 1) % RING.length;
  if (last === GATE_AT) up((GATE.x - GATE.half - RING[nth][0]) / dx, -1, WALLS.top, slant);
  else if (!ROOFED.has(last)) up(long - cornerEdge, -1, WALLS.top);
  if (nth === POSTERN.nth) for (const way of [-1, 1]) up(POSTERN.along + way * POSTERN.half, way, POSTERN.top);
  return rises;
});

// --- the upper court ---
/** The low wall along the court's edge over the lower ward, west to east (its ends are in the ring's walls). */
export const TERRACE: readonly Spot[] = [[-31.4, -1.2], [-22, -0.4], [-12, 0.6], [-5, 1.2], [4, 1.2], [14, 0.6], [24, -0.6], [31.4, -1.6]];
export const TERRACE_WALL = { thick: 0.9, over: 0.85 };
/** where the terrace's line is at `x` */
export function terraceAt(x: number): number {
  const k = Math.max(1, TERRACE.findIndex(([at]) => at >= x));
  const [[fromX, fromZ], [toX, toZ]] = x > TERRACE[TERRACE.length - 1][0] ? TERRACE.slice(-2) : [TERRACE[k - 1], TERRACE[k]];
  return fromZ + ((toZ - fromZ) * (x - fromX)) / (toX - fromX);
}
/** The broad steps up to it, under the inner gate: their middle, half width, and where they run from and to (z). */
export const STEPS = { x: -5, half: 2.55, head: 0.75, going: 0.48, risers: Math.round(COURT / STEP.rise) };
export const STEPS_FOOT = STEPS.head + (STEPS.risers - 1) * STEPS.going;
/** The carts' ramp up to the kitchen's side, by its middle line, and half its width: level again from `level` m along it. */
export const RAMP = { half: 1.5, level: 13.4, line: [[-10.4, 3.05], [-20.4, 2.3], [-23.2, 0.9], [-24.2, -1.4]] as readonly Spot[] };
/** the gate at the ramp's head */
export const RAMP_GATE = { x: -24.1, z: -0.7, half: 1.7 };

/** How far along a line its nearest point to (x, z) is, and how far off that is. */
export function alongLine(line: readonly Spot[], x: number, z: number): { along: number; off: number } {
  let [least, at, gone] = [Infinity, 0, 0];
  for (let k = 1; k < line.length; k++) {
    const [[fromX, fromZ], [toX, toZ]] = [line[k - 1], line[k]];
    const [dx, dz] = [toX - fromX, toZ - fromZ];
    const long = Math.hypot(dx, dz);
    const share = Math.min(1, Math.max(0, ((x - fromX) * dx + (z - fromZ) * dz) / long ** 2));
    const off = Math.hypot(x - fromX - dx * share, z - fromZ - dz * share);
    if (off < least) [least, at] = [off, gone + share * long];
    gone += long;
  }
  return { along: at, off: least };
}

// --- the keep ---
/** The keep, free of the walls on every side: its middle, its half width and half depth, how high its ground floor is over the
 *  court, its roof's walk over that, and its corner turrets (from its middle). */
export const KEEP = { x: 0, z: -30, half: 18, deep: 14, floor: 1.6, roof: 13.4, turret: { x: 17.4, z: 13.4, r: 2.8 } };
/** how high its ground floor and its roof's walk are over the lower ward */
export const KEEP_FLOOR = COURT + KEEP.floor, KEEP_ROOF = KEEP_FLOOR + KEEP.roof;
/** Its great door's landing and the steps down from it (z), and half their width. */
export const FRONT = { half: 3.3, wall: KEEP.z + KEEP.deep, edge: KEEP.z + KEEP.deep + 2.3, going: 0.4,
  passage: { half: 1.34, depth: 2.6, height: 3.65 } };
const KEEP_RISERS = Math.round(KEEP.floor / STEP.rise);
export const FRONT_FOOT = FRONT.edge + (KEEP_RISERS - 1) * FRONT.going;
/** Its kitchen's door in the west side, a landing before it and steps down along the wall to the north. */
export const BACK = { z: -20.8, half: 1, wall: KEEP.x - KEEP.half, out: 1.7, going: 0.36 };
export const BACK_FOOT = BACK.z - BACK.half - (KEEP_RISERS - 1) * BACK.going;

/** The Marshal's garden's floor lies level with the upper court: everything past this (x) outside the east wall. */
const GARDEN_FROM = 28;

/** a stair's height `gone` m from its head's edge, each step `going` long, down from `top` */
const down = (gone: number, going: number, top: number): number => (gone <= 0 ? top : top - STEP.rise * Math.ceil(gone / going + 1e-6));

/** The height of a spiral's steps `round` rad on from its foot's door. */
export function spiralHeight({ foot }: Spiral, round: number): number {
  const steps = Math.round((WALLS.walk - foot) / STEP.rise);
  const share = (round - TURRET.landing) / (ROUND - TURRET.landing * 2);
  return foot + STEP.rise * Math.min(steps, Math.max(0, Math.ceil(share * (steps - 1) + 1e-6)));
}
/** how far round from a spiral's foot's door its lower floor goes, and where its upper one begins (rad) */
export const SPIRAL_LOW = [-TURRET.landing, Math.PI * 2 - TURRET.landing] as const;
export const SPIRAL_HIGH = [Math.PI + TURRET.landing, ROUND + TURRET.landing] as const;

/** The height of a spiral's floor at (x, z), its upper turn's (`up`) or its lower's; null outside it. */
function spiralAt(spiral: Spiral, x: number, z: number, up: boolean): number | null {
  if (Math.abs(x - spiral.at.x) > TURRET.r || Math.abs(z - spiral.at.z) > TURRET.r) return null;
  const [left, out] = fromFrame(spiral.at, x, z);
  if (Math.hypot(left, out) > TURRET.r) return null;
  const turn = Math.atan2(left, out);
  const [first] = up ? SPIRAL_HIGH : SPIRAL_LOW;
  let round = turn;
  while (round < first) round += Math.PI * 2;
  return spiralHeight(spiral, round);
}
/** The height of a timber flight at (x, z), null off it. */
function flightAt(flight: Flight, x: number, z: number): number | null {
  const [along, off] = onStretch(flight.nth, x, z);
  const gone = along - flight.along;
  if (Math.abs(off - FLIGHT.off) > FLIGHT.half || gone < 0 || gone > flightLong(flight) + FLIGHT.landing) return null;
  return Math.min(WALLS.walk, flight.foot + STEP.rise * Math.ceil(gone / FLIGHT.going + 1e-6));
}
const climbAt = (x: number, z: number, up: boolean): number | null => {
  for (const spiral of SPIRALS) {
    const at = spiralAt(spiral, x, z, up);
    if (at !== null) return at;
  }
  for (const flight of FLIGHTS) {
    const at = flightAt(flight, x, z);
    if (at !== null) return at;
  }
  return null;
};

/** The ground's height at (x, z) with no stair on it: the lower ward's, the ramp's, the court's. */
export function earthAt(x: number, z: number): number {
  if (x > GARDEN_FROM && !insideRing(x, z)) return z < 24 ? COURT : 0;
  const { along, off } = alongLine(RAMP.line, x, z);
  if (z >= terraceAt(x)) return off <= RAMP.half + 0.3 ? COURT * Math.min(1, along / RAMP.level) : 0;
  return COURT;
}

/** The height of the lower floor at (x, z): the ground, its steps, the keep's landings and the stairs up to the walls. */
export function groundAt(x: number, z: number): number {
  const climb = climbAt(x, z, false);
  if (climb !== null) return climb;
  if (Math.abs(x - STEPS.x) <= STEPS.half + 0.3 && z > STEPS.head - 1 && z < STEPS_FOOT) return down(z - STEPS.head, STEPS.going, COURT);
  if (Math.abs(x - KEEP.x) <= FRONT.half && z >= FRONT.wall && z < FRONT_FOOT) return down(z - FRONT.edge, FRONT.going, KEEP_FLOOR);
  if (Math.abs(x - KEEP.x) <= FRONT.passage.half && z >= FRONT.wall - FRONT.passage.depth && z < FRONT.wall) return KEEP_FLOOR;
  if (x <= BACK.wall && x >= BACK.wall - BACK.out && z <= BACK.z + BACK.half && z > BACK_FOOT) {
    return down(BACK.z - BACK.half - z, BACK.going, KEEP_FLOOR);
  }
  return earthAt(x, z);
}

/** The height of the walls' walk at (x, z), and of the towers' floors, their steps and the stairs' upper ends; null where
 *  none of it is. (A little past its edges, which its parapets and rails keep a body from.) */
export function walkAt(x: number, z: number): number | null {
  if (insideRing(x, z, 6) || !insideRing(x, z, -8)) return null;
  const climb = climbAt(x, z, true);
  if (climb !== null) return climb;
  if (Math.abs(x - GATE.x) <= GATE.half && Math.abs(z - GATE.z) <= GATE.deep) return WALLS.top;
  for (const side of [-1, 1]) if (Math.hypot(x - GATE.x - side * GATE.drum.apart, z - GATE.drum.z) <= GATE.drum.r) return WALLS.top;
  const corner = RING.findIndex(([atX, atZ], nth) => nth !== GATE_AT && Math.hypot(x - atX, z - atZ) <= TOWER.r + TOWER.over);
  if (corner >= 0) return ROOFED.has(corner) ? WALLS.walk : WALLS.top;
  for (let nth = 0; nth < RING.length; nth++) {
    const [along, off] = onStretch(nth, x, z);
    if (along < 0 || along > STRETCHES[nth]) continue;
    if (nth === POSTERN.nth && Math.abs(along - POSTERN.along) <= POSTERN.half && Math.abs(off) <= POSTERN.deep) return POSTERN.top;
    if (off < -WALLS.thick / 2 - 0.5 || off > WALLS.thick / 2 + 0.3) continue;
    return riseAt(nth, along);
  }
  return null;
}
/** The walk's height `along` the `nth` stretch, its steps up to the towers' floors with it. */
export function riseAt(nth: number, along: number): number {
  for (const { nth: on, foot, head, top, slant } of RISES) {
    const gone = (along - head) * Math.sign(foot - head);
    if (on === nth && gone >= -slant - 0.1 && gone <= Math.abs(foot - head)) return down(gone, STEP.going, top);
  }
  return WALLS.walk;
}

/** The ways up to the walk, each by points to head for in turn, from before its foot to past its head on the walk. */
export const WAYS_UP: readonly (readonly Spot[])[] = [
  ...SPIRALS.map(({ at }): Spot[] => {
    const middle = (TURRET.room + TURRET.newel) / 2;
    const steps = 14;
    const round = Array.from({ length: steps + 1 }, (_, k): Spot => {
      const angle = CLEAR + ((ROUND - CLEAR * 2) * k) / steps;
      return inFrame(at, Math.sin(angle) * middle, Math.cos(angle) * middle);
    });
    // (each end far enough off its door that he's turned to it by then: nearer, at a run, he met the far jamb)
    return [inFrame(at, 0, TURRET.r + 1.3), ...round, inFrame(at, 0, -TURRET.off - 0.2)];
  }),
  ...FLIGHTS.map((flight): Spot[] => {
    const spot = (along: number, off: number): Spot => {
      const { x, z } = byWall(flight.nth, along, off);
      return [x, z];
    };
    const head = flight.along + flightLong(flight) + FLIGHT.landing / 2;
    return [spot(flight.along - 0.9, FLIGHT.off), spot(head, FLIGHT.off), spot(head, 0.2)];
  }),
];

/** how high a body's feet are when it's on the walls' floor and not the ward's (m): over the keep's landing, and between two
 *  steps of a stair */
export const ALOFT_FROM = 3.1;

/** Where someone stands on the walk by the `nth` stretch, `along` it, by its parapet and looking out over it. */
export function onWatch(nth: number, along: number): Frame {
  return { ...byWall(nth, along, -0.5), turn: byWall(nth, along).turn + Math.PI };
}
