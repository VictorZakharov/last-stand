// A floor of the castle that's a place of its own (its second floor, highRooms.ts; its cellars, cellarRooms.ts), built
// off its plan (data/castlePlans.ts): its floors, its walls within and without, the turrets' arches at its corners, its
// ceilings, a lantern a room, and what the rooms' own modules furnish it with. The keep's two lower floors, open to each
// other round the great hall, are keepRoom.ts'.
import { viewMode } from '../../core/renderer';
import type { Hand } from '../../data/castle';
import { INSIDE } from '../../data/castleKeep';
import type { FloorPlan, PlanRoom } from '../../data/castlePlans';
import type { TurretDoor } from '../../data/castleStairs';
import type { RoomId } from '../../data/houses';
import { Color, LitMaterial, Node, Vec3, type PointLight } from '../../engine/api/index.ts';
import { G } from '../../state';
import type { Obstacle } from '../../types';
import type { PlaceMap } from '../placeMap';
import type { Updater } from '../propKit';
import type { BiomeLook } from '../props';
import { RoomLadder } from '../roomLadder';
import type { Room } from '../rooms';
import { FloorWall } from './floorWall';
import { stoneAhead } from './ahead';
import { cellarDelivery } from './cellarDelivery';
import { Company } from './company';
import { cage } from './fittings';
import { leadedGlass } from './glass';
import { InnerCut } from './innerCut';
import { innerWalls, type InnerNodes } from './innerWalls';
import type { FloorShell } from './keep';
import { block, light, onlyLargeCast, pole, type LightSpec, type Yard } from './kit';
import { castleMats, type CastleMats } from './mats';
import { overheadIn } from './overhead';
import { outerWalls, SIDES, type Side, type WindowAt } from './outerWalls';
import { gatherPlaces, tallPieces } from './roomed';
import { cullRooms } from './roomSight';
import { dressRoom, type Dress, type Dressed } from './roomWalls';
import { byTheHour, meetWalls, sidesPast } from './shellShown';

/** One of the ten lights a place has: where, and hung in a lantern from the ceiling there or a fire's own (its `y`). Two
 *  of the ten cast their still shadows, and those never move. */
export interface FloorLamp extends LightSpec { at: readonly [x: number, z: number]; y?: number; casts?: true }

/** What a floor is built from. */
export interface FloorBuild<Id extends string> {
  id: RoomId;
  plan: FloorPlan<Id>;
  /** its ceilings' height (m) */
  high: number;
  arches: readonly TurretDoor[];
  /** each room's walls dressed: one not named is bare stone, its doorways' cases alone on it */
  dress: Readonly<Partial<Record<Id, Dress>>>;
  windows(mats: CastleMats): readonly WindowAt[];
  /** what each room is floored with */
  floorOf(room: Id, mats: CastleMats): LitMaterial;
  ceiling(node: Node, mats: CastleMats): void;
  /** what its walls are of: dressed stone unless said */
  stone?(mats: CastleMats): LitMaterial;
  lamps: readonly FloorLamp[];
  /** the light that comes in with the sky, by night and by day */
  sky: { night: number; day: number };
  /** Its rooms furnished, a room a step; `lights` are `lamps`', in turn. */
  furnish(yard: Yard, shell: FloorShell, lights: readonly PointLight[]): Generator<void, void, undefined>;
  hands: readonly Hand[];
  /** its map on the minimap */
  map(drawn: Pick<PlaceMap, 'drawnWhole'>): PlaceMap;
}

/** how high a lantern hangs over the floor, and its light under it (m) */
const LANTERN = { hangs: 2.95, light: 2.2 };

/** A room's floor, or its ceiling's boards, to the middle of the walls round it: under a doorway two rooms' meet. */
export function outTo<Id extends string>({ walls }: FloorPlan<Id>, { west, east, north, south }: PlanRoom<Id>): { x0: number; x1: number; z0: number; z1: number } {
  const past = (along: 'x' | 'z', face: number): number => {
    const wall = walls.find((one) => one.along === along && Math.abs(Math.abs(face - one.at) - one.thick / 2) < 0.01);
    return wall ? wall.at : face;
  };
  return { x0: past('z', west), x1: past('z', east), z0: past('x', north), z1: past('x', south) };
}

/** The shell: floors, walls, corners, ceilings. */
function* shellOf<Id extends string>(group: Node, mats: CastleMats, build: FloorBuild<Id>): Generator<void, FloorShell> {
  const { plan, high, arches, dress } = build;
  const nodeOf = (name: string, parent = group): Node => {
    const node = new Node();
    node.name = `keep ${name}`;
    node.userData.mergeApart = true;
    parent.add(node);
    return node;
  };
  for (const room of plan.rooms) {
    const { x0, x1, z0, z1 } = outTo(plan, room);
    block(group, x1 - x0, 0.2, z1 - z0, (x0 + x1) / 2, -0.2, (z0 + z1) / 2, build.floorOf(room.id, mats)).castShadow = false;
  }
  const solids: FloorShell['solids'] = [];
  const pane = { material: leadedGlass(), day: new Color(0xfff4e1) };
  const stone = build.stone?.(mats) ?? mats.plaster;
  const { sides, corners } = yield* outerWalls({
    group, mats, stone, solids, glass: pane.material, windows: build.windows(mats),
    bands: [{ low: 0, high, floor: 0, arches, under: group }],
  });
  const inner: InnerNodes = { west: nodeOf('west walls'), east: nodeOf('east walls'), between: nodeOf('between') };
  yield* innerWalls(plan, false, { nodes: inner, stump: group, floor: 0, high, stone, solids });
  for (const side of SIDES) sides[side].userData.mergeApart = true;
  const ceiling = nodeOf('ceiling');
  build.ceiling(ceiling, mats);
  const dressed: Dressed = { plan, up: false, sides, inner, stump: group, floor: 0, high, arches };
  for (const { id } of plan.rooms) dressRoom(dressed, mats, id, dress[id] ?? {});
  return { sides, inner, corners, ceiling, glass: [pane], solids };
}

/** The ten lights, each lantern hung on its pole. */
function lit(yard: Yard, ceiling: Node, lamps: readonly FloorLamp[], high: number): PointLight[] {
  return lamps.map(({ at: [x, z], y, casts, ...spec }) => {
    if (y === undefined) {
      cage(ceiling, yard.mats, x, LANTERN.hangs, z);
      pole(ceiling, new Vec3(x, LANTERN.hangs + 0.3, z), new Vec3(x, high, z), 0.012, yard.mats.iron, 5);
    }
    return light(yard, spec, x, y ?? LANTERN.light, z, casts);
  });
}

/** A floor built into `group`, a piece a step. */
export function* buildFloor<Id extends string>(group: Node, build: FloorBuild<Id>): Generator<void | PromiseLike<unknown>, Room, undefined> {
  yield stoneAhead();
  const { id, plan, high, hands } = build;
  const mats = castleMats(true);
  yield;
  const obstacles: Obstacle[] = [], updaters: Updater[] = [];
  const seats: Room['seats'] = [];
  const shell = yield* shellOf(group, mats, build);
  yield;
  const yard: Yard = { group, mats, obstacles, updaters, seats };
  yield* build.furnish(yard, shell, lit(yard, shell.ceiling, build.lamps, high));
  onlyLargeCast(group);
  const overhead = overheadIn(group);
  const tall = tallPieces(plan, group);
  const gathered = [...tall, ...gatherPlaces(plan, group)];
  yield;
  const wall = new FloorWall(Math.hypot(INSIDE.x + 1, INSIDE.z + 1), INSIDE.x + 0.5);
  meetWalls(wall, shell.solids);
  wall.seal();
  yield;
  const company = new Company({ group, mats, obstacles, storey: group });
  const walls = yield* InnerCut.build(plan, [shell.inner], tall, shell.corners);
  const shown: Record<Side, boolean> = { north: true, south: true, west: true, east: true };
  let roofed = true;
  cullRooms(plan, group, gathered, () => roofed, () => walls.opened());
  const showSide = (side: Side, on: boolean): void => {
    shown[side] = on;
    shell.sides[side].visible = on;
  };
  const showRoof = (on: boolean): void => {
    roofed = on;
    shell.ceiling.visible = on;
    for (const part of overhead) part.visible = on;
  };
  const ladder = new RoomLadder(group);
  /** the floor drawn from above for the minimap: no ceiling, every wall whole, nobody in it */
  const drawnWhole = (_floor: number, draw: () => void): void => {
    const [seen, roof] = [{ ...shown }, roofed];
    for (const side of SIDES) showSide(side, true);
    walls.held(() => {
      showRoof(false);
      walls.show(true, true, shown);
      try { company.leftOut(draw); }
      finally {
        for (const side of SIDES) showSide(side, seen[side]);
        showRoof(roof);
      }
    });
    walls.show(roofed, roofed, shown);
  };
  return {
    id, group, wall, obstacles, seats,
    map: build.map({ drawnWhole }),
    get look(): BiomeLook { return byTheHour(shell.glass, build.sky); },
    byHour: 'windows',
    relief: { half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false },
    update(dt, t) {
      for (const update of updaters) update(dt, t);
      company.update(dt, t);
      walls.step(dt);
      ladder.step();
    },
    cutAway(eye: Vec3, close?: boolean) {
      const outside = sidesPast(eye);
      for (const side of SIDES) if (shown[side] === outside[side]) showSide(side, !outside[side]);
      const roof = !!close && eye.y < high;
      const him = G.player?.obj?.position;
      if (roof && him && viewMode() !== 'first') walls.look(eye, him, false);
      else walls.whole();
      if (roof !== roofed) showRoof(roof);
      walls.show(roof, roof, shown);
    },
    cutNow: () => [...SIDES.filter((side) => !shown[side]), ...(roofed ? [] : ['ceiling']), ...walls.now()],
    ghostNow: () => [],
    showSide() {},
    showAll() {
      for (const side of SIDES) showSide(side, true);
      walls.whole();
      showRoof(true);
      walls.show(true, true, shown);
    },
    *seatFolk() {
      yield* company.seating(hands, []);
      if (id === 'castleCellars') updaters.push(yield* cellarDelivery(group, mats, obstacles));
      yield* ladder.find();
    },
  };
}
