// A floor of the keep's own map for the minimap (world/placeMap.ts): its rooms off its plan (data/castlePlans.ts), the
// engine's picture of them from above laid in between the walls once it's taken, and the walls, the doorways, the corners'
// arches and the winding stairs in the turrets drawn over it, so they read however dark a room is.
import { FRONT, FRONT_FOOT, KEEP } from '../../../data/castlePlan';
import { archOf, CUT, signsOf, TURRETS, type TurretDoor } from '../../../data/castleStairs';
import { DOORWAY, INSIDE } from '../../../data/castleKeep';
import type { FloorPlan, InnerWall } from '../../../data/castlePlans';
import type { RoomId } from '../../../data/houses';
import type { MapFloor, MapPainting, MapWay } from '../../placeMap';
import { tone } from '../../../ui/minimapPropKit';
import { mulberry, TAU } from '../../../util';
import { boxed, circle, INK, lined, outlined, standing, steps, stonesOf, type Ctx, type Metre } from './ink';

/** the circle round a floor, its turrets' stairs well inside it, and what's past the keep's walls */
export const FLOOR_ROUND = { x: 0, z: 0, r: 23.6 };
export const PAST_WALLS = '#12100e';
/** what a floor of the keep stands in, so one is told from another: the earth round the cellars, the court's ground round the
 *  hall, that ground a storey down round the galleries, the air round what's over them */
export type Around = 'earth' | 'court' | 'below' | 'air';
const AROUND: Readonly<Record<Around, { ground: string; blots: readonly string[] }>> = {
  earth: { ground: '#33261a', blots: ['#3d2e1f', '#291d13', '#46372a'] },
  court: { ground: '#474a35', blots: ['#51523a', '#3d4430', '#565038'] },
  below: { ground: '#2c3c3a', blots: ['#334541', '#263431', '#3a4a42'] },
  air: { ground: '#141a22', blots: [] },
};
const LOOK = { mass: '#6f675a', floor: '#6b4e31', flags: '#7d7362', wall: '#cbbfa5', arch: '#a8987a', ink: 'rgba(10,8,6,.92)', steps: '#c2b28c', post: '#ddd2b6', way: '#837047', front: '#9c937f' };
/** where a floor is cut, over it (m): over what's stood on it, under the lintels */
export const CUT_AT = 2;
/** the way out through the south wall: how wide each way of its middle, and how far past the wall (m) */
export const DOOR = { half: 1.35, out: 0.1 };
/** the box round its rooms, their walls' faces with them (m) */
const ROOMS_WITHIN = [[-INSIDE.x - 0.3, -INSIDE.z - 0.3], [INSIDE.x + 0.3, INSIDE.z + 0.3]] as const;

/** A stretch of an inner wall between its doorways. */
function stretches({ from, to, doors }: InnerWall): [number, number][] {
  const runs: [number, number][] = [];
  let at = from;
  for (const door of [...doors].sort((one, other) => one - other)) {
    runs.push([at, door - DOORWAY.half]);
    at = door + DOORWAY.half;
  }
  runs.push([at, to]);
  return runs;
}

/** The posts of a wall's doorways along it: of two doorways either side of a wall that meets it, one between them. */
function postsOf(doors: readonly number[]): [number, number][] {
  const middles = doors.flatMap((door) => [-1, 1].map((side) => door + side * (DOORWAY.half + 0.16))).sort((one, other) => one - other);
  const posts: [number, number][] = [];
  for (const middle of middles) {
    const last = posts.at(-1);
    if (last && middle - 0.24 - last[1] < 0.6) last[1] = middle + 0.24;
    else posts.push([middle - 0.24, middle + 0.24]);
  }
  return posts;
}

/** The rooms' floors, each corner cut across where its turret's arch is. */
function floorShape(arches: readonly TurretDoor[]): Path2D {
  const { x, z } = INSIDE, path = new Path2D();
  const cut = (corner: string): number => (arches.some((one) => one.corner === corner) ? CUT : 0);
  const [nw, ne, se, sw] = ['northwest', 'northeast', 'southeast', 'southwest'].map(cut);
  const spots: [number, number][] = [[-x + nw, -z], [x - ne, -z], [x, -z + ne], [x, z - se], [x - se, z], [-x + sw, z], [-x, z - sw], [-x, -z + nw]];
  spots.forEach(([left, top], k) => (k ? path.lineTo(left, top) : path.moveTo(left, top)));
  path.closePath();
  return path;
}

/** A winding stair in its turret, seen down its well. A privy is its shut door alone: its room drawn, with no badge on it, was
 *  a hole. */
function turret(c: Ctx, metre: Metre, { corner, way }: TurretDoor): void {
  const { sx, sz } = signsOf(corner), [x, z] = [sx * TURRETS.x, sz * TURRETS.z];
  c.save();
  c.translate(x, z);
  if (way !== 'privy') {
    c.fillStyle = LOOK.steps;
    c.fill(circle(TURRETS.room));
    outlined(c, metre, circle(TURRETS.room), 0.16, LOOK.ink);
    const treads = 14;
    for (let k = 0; k < treads; k++) {
      const wedge = new Path2D();
      wedge.moveTo(0, 0);
      wedge.arc(0, 0, TURRETS.room, (k / treads) * TAU, ((k + 1) / treads) * TAU);
      wedge.closePath();
      c.fillStyle = tone(LOOK.steps, way === 'up' ? 0.58 + (0.5 * k) / treads : 1.02 - (0.68 * k) / treads);
      c.fill(wedge);
      outlined(c, metre, wedge, 0.05, 'rgba(30,24,16,.6)');
    }
    standing(c, metre, circle(0.26), INK.cream, 0.5);
  }
  c.restore();
  // (its arch across the room's corner, and the way through the wall behind it)
  const arch = archOf(corner);
  c.save();
  c.translate(arch.x, arch.z);
  c.rotate(-arch.turn);
  const half = (CUT * Math.SQRT2) / 2 + 0.1;
  if (way !== 'privy') {
    const through = boxed(-0.72, -1.75, 0.72, 0.34);
    c.fillStyle = LOOK.steps;
    c.fill(through);
    for (const side of [-0.78, 0.78]) lined(c, [[side, -1.7], [side, 0.2]], 0.16, LOOK.ink);
    for (const tread of [-1.3, -0.85, -0.4]) lined(c, [[-0.7, tread], [0.7, tread]], 0.07, 'rgba(50,38,22,.55)');
  }
  for (const side of [-1, 1]) {
    const pier = boxed(side < 0 ? -half : 0.68, -0.3, side < 0 ? -0.68 : half, 0.3);
    standing(c, metre, pier, LOOK.post, 0.8, 0.12);
  }
  if (way === 'privy') standing(c, metre, boxed(-0.68, -0.14, 0.68, 0.14), INK.oak, 0.4);
  c.restore();
}

/** What a floor of the keep is: its plan and which storey of it, its corners' arches, its doors out, and what's its own to
 *  paint between its rooms' picture and its walls. */
export interface KeepFloor<Id extends string> {
  plan: FloorPlan<Id>;
  up?: boolean;
  arches: readonly TurretDoor[];
  /** how high its floor is over its place's own (m) */
  high?: number;
  /** a way out through the south wall, at its middle */
  door?: boolean;
  /** a door in its west wall that's kept barred: where (z), and half its width (m) */
  barred?: { at: number; half: number };
  /** what's round it, past the keep's walls */
  around: Around;
  /** what holds its vaults or galleries up, and how thick (m) */
  columns?: { at: readonly (readonly [x: number, z: number])[]; r: number };
  /** what's its own to draw over the picture: the stair the picture cuts, the floor below seen over its edge */
  open?(c: Ctx, metre: Metre): void;
  /** its rooms' floors till the picture is taken: paved, not boarded */
  paved?: readonly Id[];
  /** where the stairs in its corners go, by corner, and its other ways */
  to: Partial<Record<TurretDoor['corner'], readonly (RoomId | 'else')[]>>;
  ways?: readonly MapWay[];
}

/** One as the keep's maps have it: `rooms` the shape of them all, its corners cut across; `outs` the ways through its outer walls,
 *  a little past them. */
export interface KeptFloor extends MapFloor { rooms(): Path2D; outs(): Path2D }

/** The ways through a floor's outer walls: its front door's, and a barred door's. */
function waysOut({ door, barred }: Pick<KeepFloor<string>, 'door' | 'barred'>): Path2D {
  const { half, deep } = KEEP, ways = new Path2D();
  if (door) ways.addPath(boxed(-DOOR.half, INSIDE.z - 0.24, DOOR.half, deep + DOOR.out));
  if (barred) ways.addPath(boxed(-half - DOOR.out, barred.at - barred.half, -INSIDE.x + 0.24, barred.at + barred.half));
  return ways;
}

export function keepFloor<Id extends string>(floor: KeepFloor<Id>): KeptFloor {
  const { arches, to } = floor;
  return {
    outs: () => waysOut(floor),
    rooms: () => floorShape(arches),
    high: floor.high,
    cut: (floor.high ?? 0) + CUT_AT,
    within: ROOMS_WITHIN,
    paint: (c, painting) => paintFloor(c, painting, floor),
    ways: [
      ...arches.flatMap(({ corner, way }): MapWay[] => {
        const { sx, sz } = signsOf(corner);
        return way === 'privy' ? [] : [{ at: [sx * TURRETS.x, sz * TURRETS.z], kind: way, to: to[corner] }];
      }),
      ...(floor.ways ?? []),
    ],
  };
}

/** What the keep stands in on a floor. */
function* surround(c: Ctx, metre: Metre, around: Around, reach: number): Generator<void> {
  const { ground, blots } = AROUND[around], { x, z } = FLOOR_ROUND, rng = mulberry(17);
  c.fillStyle = ground;
  c.fillRect(x - reach, z - reach, reach * 2, reach * 2);
  for (const [nth, ink] of blots.entries()) {
    const spots = new Path2D();
    for (let k = 0; k < 260; k++) {
      const [left, top, r] = [x + (rng() * 2 - 1) * reach, z + (rng() * 2 - 1) * reach, (0.12 + rng() * 0.5) * (nth ? 0.7 : 1.5)];
      spots.moveTo(left + r, top);
      spots.ellipse(left, top, r, r * 0.7, rng() * 3, 0, TAU);
    }
    c.fillStyle = ink;
    c.fill(spots);
    yield;
  }
  if (around === 'court') {
    // (the way up to its door as the ward's map has it, its cobbles, steps and landing, in the shade of the keep's own)
    const [edge, foot] = [FRONT.edge - KEEP.z, FRONT_FOOT - KEEP.z];
    const way = boxed(-2.6, foot, 2.6, z + reach), landing = boxed(-FRONT.half, KEEP.deep, FRONT.half, edge);
    c.fillStyle = stonesOf(c, metre, LOOK.way, 0.34, { spread: 0.2, seed: 21, joint: 'rgba(54,40,20,.5)', long: [0.9, 1.5] });
    c.fill(way);
    outlined(c, metre, way, 0.14, LOOK.ink);
    steps(c, metre, -FRONT.half, edge, FRONT.half, foot, 'z', FRONT.going, LOOK.front);
    c.fillStyle = LOOK.front;
    c.fill(landing);
    outlined(c, metre, landing, 0.1, LOOK.ink);
  }
}

function* paintFloor<Id extends string>(c: Ctx, { metre, reach, pictured, lay }: MapPainting, floor: KeepFloor<Id>): Generator<void> {
  const { plan, up = false, arches } = floor;
  const { half, deep, turret: tower } = KEEP;
  yield* surround(c, metre, floor.around, reach);
  // --- the keep's own stone: its outer walls and its turrets ---
  const stone = stonesOf(c, metre, LOOK.mass, 0.7, { seed: 91, spread: 0.08 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) standing(c, metre, circle(tower.r, sx * tower.x, sz * tower.z), stone, 3, 0.14);
  standing(c, metre, boxed(-half, -deep, half, deep), stone, 3, 0.14);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { c.fillStyle = stone; c.fill(circle(tower.r - 0.07, sx * tower.x, sz * tower.z)); }
  yield;
  // --- the rooms ---
  const rooms = floorShape(arches);
  const [boards, flags] = [stonesOf(c, metre, LOOK.floor, 0.34, { seed: 92, long: [5, 9], joint: 'rgba(24,14,6,.6)' }), stonesOf(c, metre, LOOK.flags, 0.8, { seed: 93 })];
  c.save();
  c.clip(rooms);
  c.fillStyle = LOOK.floor;
  c.fill(rooms);
  for (const room of plan.rooms) {
    if (room.up !== up && room.id !== plan.through) continue;
    c.fillStyle = floor.paved?.includes(room.id) ? flags : boards;
    c.fillRect(room.west - 0.3, room.north - 0.3, room.east - room.west + 0.6, room.south - room.north + 0.6);
  }
  c.restore();
  yield;
  if (pictured) lay(rooms);
  yield;
  floor.open?.(c, metre);
  // --- what's between them ---
  outlined(c, metre, rooms, 0.42, LOOK.ink);
  outlined(c, metre, rooms, 0.24, LOOK.wall);
  if (floor.door || floor.barred) {
    c.fillStyle = stonesOf(c, metre, INK.paleFlag, 0.6, { seed: 94 });
    c.fill(waysOut(floor));
  }
  if (floor.door) for (const side of [-DOOR.half, DOOR.half]) lined(c, [[side, INSIDE.z - 0.2], [side, deep]], 0.2, LOOK.ink);
  if (floor.barred) {
    const { at, half: wide } = floor.barred;
    for (const side of [at - wide, at + wide]) lined(c, [[-half, side], [-INSIDE.x + 0.2, side]], 0.16, LOOK.ink);
    standing(c, metre, boxed(-INSIDE.x - 0.34, at - wide, -INSIDE.x + 0.02, at + wide), INK.oak, 0.4);
  }
  const drawn = plan.walls.filter((wall) => wall.up === up);
  const runs = new Path2D();
  for (const wall of drawn) for (const [from, to] of stretches(wall)) {
    const deepest = wall.thick / 2 + 0.04;
    if (wall.along === 'x') runs.rect(from, wall.at - deepest, to - from, deepest * 2);
    else runs.rect(wall.at - deepest, from, deepest * 2, to - from);
  }
  standing(c, metre, runs, LOOK.wall, 1.6, 0.16);
  c.fillStyle = LOOK.wall;
  c.fill(runs);
  // (a post either side of each doorway, over the frame of it that the picture has)
  const posts = new Path2D();
  for (const { along, at, thick, doors } of drawn) for (const [from, to] of postsOf(doors)) {
    const deepest = thick / 2 + 0.2;
    if (along === 'x') posts.rect(from, at - deepest, to - from, deepest * 2);
    else posts.rect(at - deepest, from, deepest * 2, to - from);
  }
  standing(c, metre, posts, LOOK.post, 0.9, 0.12);
  if (floor.columns) for (const [x, z] of floor.columns.at) standing(c, metre, circle(floor.columns.r, x, z), LOOK.post, 1.6, 0.12);
  for (const arch of arches) turret(c, metre, arch);
  yield;
}
