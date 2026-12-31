// What `lab tavern --parts broomback` reads of the keeper's rounds with his broom (Kenneth's round 9: "when he walks
// back with the broom, he stumbles on a chair. When he comes back have him go around the other way, go different ways
// (counter clockwise and clockwise, not always same)"; then "go round the table"). He sweeps `TRIPS` times; each
// round, from the broom taken up to its corner again, is read every frame: the least room between his body or his
// broom's head and any stool or bench, his way never between a stool and its table (or the bar), and his middle never
// pushed off a stool by his steering (`STOOL_BODY`). Each walk back must go round the small table the other way
// from the last, seen from above. Pictured: a plan of the room a pair of rounds, each
// its colour, arrowheads the way he went, its walk back
// thicker, every seat outlined; and him at a player's distance where he came nearest a seat walking back and sweeping.
import { Mesh, Node, shapes, UnlitMaterial, Vec3, boundsOf, type Material } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import type { Keeper } from '../../../src/entities/models/keeper';
import { STOOL_BODY, type TavernKeeper } from '../../../src/world/tavernKeeper';
import { G } from '../../../src/state';
import { BAR, PLACES, TABLES } from '../../../src/data/tavern';
import { HOUSES } from '../../../src/data/houses';
import { furnitureOf, PARTS, type Stool } from './keeperFurniture';
import { benchesOf, outsideBox, outsideStool, type Bench } from './keeperPickups';

/** the sweeps he's sent to, each a round with the broom */
const TRIPS = 4;
/** the least room between him (balls round his joints, `PARTS`) or his broom's head and any seat, all the round (m) */
export const BACK_CLEAR_LEAST = 0.05;
/** his middle this much nearer a stool's middle than `STOOL_BODY` or more reads as pushed off it (m) */
const SHOVED_WITHIN = 0.005;
/** a stool this near a round table's middle is that table's (m: they stand 0.75 round it); any other the bar's */
const AT_TABLE = 1.2;
/** the frames given him to take the broom up, a round to reach the broom's corner again, and him to put it back */
const FETCH_IN = 1200, ROUND_IN = 7200, PUT_IN = 600;
/** the trips' colours in the plan, in turn, and their names (deep: the frame's grade washed full ones to white) */
const COLOURS = [0xb00c00, 0x0058c0] as const;
const COLOUR_NAMES = ['red', 'blue'] as const;
/** the seats' outlines in the plan: their colour, and the line's radius (m) */
const SEAT_COLOUR = 0x9a9a9a, SEAT_LINE = 0.015;
/** the plan's line: its radius, the walk back's, and how high over the floor it's drawn (m) */
const LINE_RADIUS = 0.025, BACK_RADIUS = 0.05, LINE_HIGH = 0.05;
/** an arrowhead along each round every this many frames, its radius and length (m): which way he went */
const ARROW_EVERY = 45, ARROW_RADIUS = 0.08, ARROW_LONG = 0.24;
/** the plan's camera: straight down over the room's middle, from as high as shows the whole room with this much
 *  over (times its half size), at the lab's close-up field of view (degrees, `CLOSE_UP_FOV` in lab.ts) */
const PLAN_MARGIN = 1.04, PLAN_FOV = 30;
/** the player's view of him passing a seat: from this far, framed at this height (m) */
const SEEN_FROM = 4.5, SEEN_AT = 0.7;
/** pictured passing the nearest seat once the room to it has grown this much again (m) */
const PAST_NEAREST = 0.005;
/** the least his walk back turns round the small table's middle to count as going round it one way (rad) */
const TURNED_LEAST = 0.5;
/** the frames a mug in his hand is given to be put away before the first round */
const PUT_AWAY_IN = 3600;
/** a walk's goal this near the broom's corner is his walk back (m) */
const BROOM_NEAR = 0.3;

/** The day's watch of the furniture, read a round at a time (`page/keeperFurniture.ts`: sweeping, 30 cm from every
 *  stool). */
export interface RoundWatch { forget(): void; said(): string; problems(): string[] }

/** What it gives `lab tavern`. */
export interface BroomBack { lines: string[]; problems: string[]; moments: Pictured[] }

/** This frame's least room to the seats: how much, what of him and which seat, and the seat's middle (room m). */
interface RoomNow { room: number; at: string; seat: Vec3 }

/** A stool and what it belongs to: the point its table's middle or the bar's face is at, beside it (room m). */
interface StoolHome { stool: Stool; home: { x: number; z: number }; name: string }

/** The nearest a stretch of a round came to the seats, pictured once he's past it (a frame on, the room again
 *  growing). */
class Nearest {
  room = Infinity;
  at = '';
  readonly seat = new Vec3();
  seen: Tile[] = [];
  private pictured = false;

  see(lab: Lab, keeper: Keeper, now: RoomNow): void {
    if (now.room < this.room) {
      this.room = now.room;
      this.at = now.at;
      this.seat.copy(now.seat);
      this.pictured = false;
    } else if (!this.pictured && now.room > this.room + PAST_NEAREST) {
      this.seen = passing(lab, keeper, this.seat);
      this.pictured = true;
    }
  }

  /** pictured now if it never was (he was nearest at the stretch's end) */
  finish(lab: Lab, keeper: Keeper): void {
    if (!this.pictured && this.room < Infinity) this.seen = passing(lab, keeper, this.seat);
  }
}

/** A round with the broom, read every frame. */
interface Trip {
  /** his place frame by frame (room m), and where his walk back begins among them */
  points: Vec3[];
  backFrom: number;
  /** his walk back round the small table: 1 clockwise seen from above, -1 counter-clockwise, and how far (rad) */
  turn: number;
  turned: number;
  /** the nearest a seat walking out to his first stroke, sweeping, and walking back */
  out: Nearest;
  sweeping: Nearest;
  back: Nearest;
  /** where his way first went between a stool and what it belongs to, and where he was first pushed off a stool */
  threaded: string;
  shoved: string;
}

const cm = (m: number) => `${(m * 100).toFixed(1)} cm`;
const turnName = (turn: number) => (turn > 0 ? 'clockwise' : turn < 0 ? 'counter-clockwise' : 'straight');
/** a place on the floor said (room m) */
const said2 = (p: { x: number; z: number }) => `${p.x.toFixed(2)}, ${p.z.toFixed(2)}`;

/** The least room between him or his broom's head and the seats this frame, which and where. */
function roomNow(keeper: Keeper, room: Node, benches: Bench[], stools: Stool[]): RoomNow {
  let least = Infinity, at = '';
  const seat = new Vec3();
  const local = new Vec3();
  const see = (clear: number, what: string, x: number, z: number, name: string) => {
    if (clear >= least) return;
    least = clear;
    at = `his ${what} ${cm(clear)} from the ${name} at ${x.toFixed(2)}, ${z.toFixed(2)}`;
    seat.set(x, 0, z);
  };
  const things: { what: string; at: Vec3; r: number }[] = PARTS.map((part) => ({
    what: part.joint, at: room.worldToLocal(keeper.joints[part.joint].getWorldPosition(new Vec3())), r: part.r,
  }));
  const straw = room.getObjectByName('broom straw');
  if (straw) {
    const box = boundsOf(straw),
      size = box.getSize(new Vec3());
    things.push({
      what: "broom's head",
      at: room.worldToLocal(box.getCenter(new Vec3())),
      r: Math.max(size.x, size.z) / 2,
    });
  }
  for (const thing of things) {
    for (const stool of stools) see(outsideStool(thing.at, stool) - thing.r, thing.what, stool.x, stool.z, 'stool');
    for (const bench of benches) {
      const middle = new Vec3().setFromMatrixPosition(bench.toLocal.clone().invert());
      see(
        outsideBox(local.copy(thing.at).applyMatrix4(bench.toLocal), bench.box) - thing.r,
        thing.what,
        middle.x,
        middle.z,
        'bench'
      );
    }
  }
  return { room: least, at, seat };
}

/** Each stool and what it belongs to: the round table it stands by, or the bar's face beside it. */
function stoolHomes(stools: Stool[]): StoolHome[] {
  const tables = [TABLES.smallTable, TABLES.partyTable];
  return stools.map((stool) => {
    const table = tables.find((t) => Math.hypot(t.x - stool.x, t.z - stool.z) < AT_TABLE);
    if (table) return { stool, home: { x: table.x, z: table.z }, name: `its table at ${said2(table)}` };
    return { stool, home: { x: BAR.x - BAR.half, z: stool.z }, name: 'the bar' };
  });
}

/** whether segment a-b crosses segment c-d (on the floor) */
function crosses(a: Vec3, b: Vec3, c: { x: number; z: number }, d: { x: number; z: number }): boolean {
  const side = (p: { x: number; z: number }, q: { x: number; z: number }, r: { x: number; z: number }) =>
    Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** How far a walk turned round the small table's middle (rad: seen from above, north up, positive clockwise; the
 *  room's x right and z down the picture). His whole round's loop said nothing: his way out and his way back cross,
 *  and down the table's east side the round made a figure of eight, its two loops each way. */
function roundTable(points: Vec3[]): number {
  const { x, z } = TABLES.smallTable;
  let turned = 0;
  for (let i = 1; i < points.length; i++) {
    const was = Math.atan2(points[i - 1].z - z, points[i - 1].x - x),
      now = Math.atan2(points[i].z - z, points[i].x - x);
    turned += Math.atan2(Math.sin(now - was), Math.cos(now - was));
  }
  return turned;
}

/** whether a walk's goal is the broom's corner (his walks between strokes are walks too, a step long) */
function toBroom(goal: [number, number] | null): boolean {
  return !!goal && Math.hypot(goal[0] - PLACES.broom.x, goal[1] - PLACES.broom.z) < BROOM_NEAR;
}

/** which side of the small table his walk back went (its points west of the table's middle or not) */
function sideOf(trip: Trip): string {
  const west = trip.points.slice(trip.backFrom).some((p) => p.x < TABLES.smallTable.x);
  return west ? 'round the small table\'s west side' : 'down its east side';
}

/** He sweeps `TRIPS` times, each round read; `step` steps a frame (the day's, its watch reading it), and `watch` is
 *  the day's furniture watch, said for each round. */
export async function broomBack(lab: Lab, tv: TavernKeeper, keeper: Keeper, step: () => Promise<void>,
  watch: RoundWatch): Promise<BroomBack> {
  const lines: string[] = [], problems: string[] = [], trips: Trip[] = [], moments: Pictured[] = [];
  const room = keeper.root.parent!;
  const benches = benchesOf(room), { stools } = furnitureOf(room);
  if (!benches.length || !stools.length) {
    return {
      lines,
      problems: [`broom back: the seats weren't found (${benches.length} benches, ${stools.length} stools)`],
      moments,
    };
  }
  const homes = stoolHomes(stools);
  const at = () => `${tv.doing().job}: ${tv.doing().step}`;
  // (a mug left in his hand by a part before, `pickups`, washed, dried and shelved first: asked over it, the sweep
  // waited behind it past `FETCH_IN` and read as never taken up)
  for (let f = 0; f < PUT_AWAY_IN && tv.doing().job === 'clear'; f++) await step();
  for (let n = 0; n < TRIPS; n++) {
    // (after a round he may begin a sweep of his own, his idle tasks among them: taken as the next round, as asked over
    // it, it was called off and the broom put back, and counted a round done)
    const own = tv.doing().job === 'sweep' && (tv.doing().step === 'fetch broom' || toBroom(tv.doing().goal));
    if (!own) tv.setTask('sweep');
    watch.forget();
    let fetched = false;
    for (let f = 0; f < FETCH_IN && !fetched; f++) {
      await step();
      fetched = tv.doing().step === 'fetch broom';
    }
    for (let f = 0; f < FETCH_IN && tv.doing().step === 'fetch broom'; f++) await step();
    if (!fetched) {
      problems.push(`broom back: sweep ${n + 1}: he never took the broom up (${at()})`);
      break;
    }
    const trip = await round(lab, tv, keeper, step, room, benches, stools, homes);
    if (!trip) {
      problems.push(`broom back: sweep ${n + 1}: he never came back to put the broom away (${at()})`);
      break;
    }
    trips.push(trip);
    const name = `round ${n + 1} (${COLOUR_NAMES[n % COLOUR_NAMES.length]}, ${own ? 'begun on his own' : 'asked'})`;
    const deg = Math.round((Math.abs(trip.turned) * 180) / Math.PI);
    lines.push(
      `broom back: ${name}: walking back ${sideOf(trip)} from ${said2(trip.points[trip.backFrom])}, ` +
      `${turnName(trip.turn)} round it (${deg} degrees)`,
      `  nearest a seat walking out ${trip.out.at}`,
      `  sweeping ${trip.sweeping.at}`,
      `  walking back ${trip.back.at}`,
      `  ${trip.threaded || 'never between a stool and its table or the bar'}; ` +
      `${trip.shoved || 'never pushed off a stool'}`,
      `  ${watch.said()}`
    );
    for (const [stretch, nearest] of [
      ['walking out', trip.out],
      ['sweeping', trip.sweeping],
      ['walking back', trip.back],
    ] as const) {
      if (nearest.room < BACK_CLEAR_LEAST)
        problems.push(`broom back: ${name}, ${stretch}: ${nearest.at} (at least ${cm(BACK_CLEAR_LEAST)})`);
    }
    if (trip.threaded) problems.push(`broom back: ${name}: ${trip.threaded}`);
    if (trip.shoved) problems.push(`broom back: ${name}: ${trip.shoved}`);
    problems.push(...watch.problems().map(problem => `${name}: ${problem}`));
    moments.push({
      label: `broomback-${n + 1}-back`,
      tiles: trip.back.seen,
      notes: [`${name}, walking back ${sideOf(trip)}: ${trip.back.at}`],
    });
    moments.push({
      label: `broomback-${n + 1}-sweeping`,
      tiles: trip.sweeping.seen,
      notes: [`${name}, sweeping: ${trip.sweeping.at}`],
    });
    // (till his next step's begun: his job's name stays the sweep's till then)
    for (let f = 0; f < PUT_IN && ['put back broom', ''].includes(tv.doing().step); f++) await step();
  }
  for (let n = 1; n < trips.length; n++) {
    if (trips[n].turn === trips[n - 1].turn) {
      problems.push(
        `broom back: walks back ${n} and ${n + 1} with the broom both went ${
          turnName(trips[n].turn)
        } round the small table`
      );
    }
  }
  // (a plan a pair of rounds, one each way: four drawn in one, each walked back over the others)
  const plans: Pictured[] = [];
  for (let n = 0; n < trips.length; n += 2)
    plans.push(plan(lab, room, trips, n, Math.min(n + 2, trips.length), benches, stools));
  moments.unshift(...plans);
  return { lines, problems, moments };
}

/** One round, from the broom taken up till he's at its corner to put it back, read every frame; none if he never
 *  came back. */
async function round(lab: Lab, tv: TavernKeeper, keeper: Keeper, step: () => Promise<void>, room: Node,
  benches: Bench[], stools: Stool[], homes: StoolHome[]): Promise<Trip | null> {
  const trip: Trip = {
    points: [],
    backFrom: -1,
    turn: 0,
    turned: 0,
    out: new Nearest(),
    sweeping: new Nearest(),
    back: new Nearest(),
    threaded: '',
    shoved: '',
  };
  let swept = false;
  for (let f = 0; f < ROUND_IN && tv.doing().step !== 'put back broom'; f++) {
    const doing = tv.doing(), here = keeper.root.position.clone();
    trip.points.push(here);
    if (doing.step === 'sweep' || doing.step === 'ready broom') swept = true;
    const back = swept && doing.step === 'walk' && toBroom(doing.goal);
    if (back && trip.backFrom < 0) trip.backFrom = trip.points.length - 1;
    const now = roomNow(keeper, room, benches, stools);
    now.at += ` (at ${said2(here)}, ${doing.step})`;
    (back ? trip.back : swept ? trip.sweeping : trip.out).see(lab, keeper, now);
    const was = trip.points[trip.points.length - 2];
    for (const { stool, home, name } of homes) {
      if (!trip.threaded && was && crosses(was, here, stool, home)) {
        trip.threaded = `between the stool at ${said2(stool)} and ${name}, at ${said2(here)} (${doing.step})`;
      }
      const off = Math.hypot(here.x - stool.x, here.z - stool.z);
      if (!trip.shoved && off < STOOL_BODY + SHOVED_WITHIN) {
        trip.shoved = `pushed off the stool at ${said2(stool)}, his middle ${cm(off)} from its middle (${doing.step})`;
      }
    }
    await step();
  }
  if (tv.doing().step !== 'put back broom' || trip.backFrom < 0) return null;
  for (const stretch of [trip.out, trip.sweeping, trip.back]) stretch.finish(lab, keeper);
  trip.turned = roundTable(trip.points.slice(trip.backFrom));
  trip.turn = Math.abs(trip.turned) < TURNED_LEAST ? 0 : Math.sign(trip.turned);
  return trip;
}

/** Him from a player's distance as he passes `seat` (room m), from the side of his way the seat is on, the hero hidden
 *  (the views go by the hero's facing). */
function passing(lab: Lab, keeper: Keeper, seat: Vec3): Tile[] {
  const room = keeper.root.parent!, mine = keeper.root.position, facing = G.player.facing;
  const at = room.localToWorld(new Vec3((mine.x + seat.x) / 2, SEEN_AT, (mine.z + seat.z) / 2));
  // (looking across his way at the seat, from beyond it: the camera turned to face from the seat's side)
  G.player.facing = Math.atan2(seat.x - mine.x, seat.z - mine.z) + room.rotation.y;
  lab.model.root.visible = false;
  const tiles = lab.capture(['front', 'left'], { at, distance: SEEN_FROM });
  lab.model.root.visible = true;
  G.player.facing = facing;
  return tiles;
}

/** The room from straight over rounds `from` to `to` (not including it), each drawn in its colour, arrowheads along
 *  it, its walk back thicker; every stool and bench outlined; the hero hidden. */
function plan(
  lab: Lab,
  room: Node,
  trips: Trip[],
  from: number,
  to: number,
  benches: Bench[],
  stools: Stool[]
): Pictured {
  const drawn = new Node();
  const grey = new UnlitMaterial({ color: SEAT_COLOUR, depthTest: false });
  for (const stool of stools) drawn.add(stoolRing(room, stool, grey));
  for (const bench of benches) {
    const corners = benchCorners(room, bench);
    corners.forEach((corner, i) => drawn.add(segment(corner, corners[(i + 1) % 4], grey, SEAT_LINE)));
  }
  const arrow = shapes.cone(ARROW_RADIUS, ARROW_LONG, 12);
  for (let n = from; n < to; n++) {
    const trip = trips[n];
    const material = new UnlitMaterial({ color: COLOURS[n % COLOURS.length], depthTest: false });
    const world = trip.points.map((p) => room.localToWorld(new Vec3(p.x, LINE_HIGH, p.z)));
    for (let i = 1; i < world.length; i++) {
      drawn.add(segment(world[i - 1], world[i], material, i > trip.backFrom ? BACK_RADIUS : LINE_RADIUS));
    }
    for (let i = ARROW_EVERY; i + 1 < world.length; i += ARROW_EVERY) {
      const way = new Vec3().subVectors(world[i + 1], world[i - 1]);
      if (way.lengthSq() < 1e-8) continue;
      const head = new Mesh(arrow, material);
      head.position.copy(world[i]);
      head.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), way.normalize());
      drawn.add(head);
    }
  }
  drawn.traverse((o) => {
    o.renderOrder = 999;
  });
  G.scene.add(drawn);
  lab.model.root.visible = false;
  try {
    const notes: string[] = [];
    for (let n = from; n < to; n++) {
      const trip = trips[n],
        least = Math.min(trip.out.room, trip.sweeping.room, trip.back.room);
      notes.push(
        `${COLOUR_NAMES[n % COLOUR_NAMES.length]}: round ${n + 1}, walking back ${sideOf(trip)}, ` +
        `${turnName(trip.turn)} round it; ` +
          `nearest a seat ${cm(least)} (walking back ${cm(trip.back.room)})`
      );
    }
    const how =
      "north up; from the broom's corner (east, by the bar's end) out to sweep and back, the walk back thicker; " +
      'arrowheads point the way he went; stools and benches outlined in grey';
    return lab.picture(`broomback-plan-${from + 1}-${to}`, ['plan'], [how, ...notes], {
      at: room.localToWorld(new Vec3()),
      distance: planFrom(),
    });
  } finally {
    lab.model.root.visible = true;
    G.scene.remove(drawn);
    drawn.traverse((o) => {
      const mesh = o as Mesh;
      mesh.geometry?.dispose();
      (mesh.material as Material | undefined)?.dispose();
    });
  }
}

/** a stool's outline on the floor: a ring round its legs and seat (world) */
function stoolRing(room: Node, stool: Stool, material: Material): Mesh {
  const ring = new Mesh(shapes.torus(stool.r, SEAT_LINE, 6, 32), material);
  ring.position.copy(room.localToWorld(new Vec3(stool.x, LINE_HIGH, stool.z)));
  ring.rotation.x = Math.PI / 2;
  return ring;
}

/** a bench's footprint's corners, from its parts' box in its own frame (world) */
function benchCorners(room: Node, bench: Bench): Vec3[] {
  const toRoom = bench.toLocal.clone().invert(), { min, max } = bench.box;
  return [[min.x, min.z], [max.x, min.z], [max.x, max.z], [min.x, max.z]].map(([x, z]) => {
    const inRoom = new Vec3(x, min.y, z).applyMatrix4(toRoom).setY(LINE_HIGH);
    return room.localToWorld(inRoom);
  });
}

/** how high over the floor the plan's camera stands to show the whole room (m) */
function planFrom(): number {
  const half = Math.max(...HOUSES.tavern.half) * PLAN_MARGIN;
  return half / Math.tan((PLAN_FOV / 2) * Math.PI / 180);
}

/** A cylinder `radius` round from `from` to `to`. */
function segment(from: Vec3, to: Vec3, material: Material, radius: number): Mesh {
  const length = from.distanceTo(to);
  const piece = new Mesh(shapes.cylinder(radius, radius, Math.max(length, 1e-4), 6), material);
  piece.position.lerpVectors(from, to, 0.5);
  if (length > 1e-6)
    piece.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), new Vec3().subVectors(to, from).normalize());
  return piece;
}
