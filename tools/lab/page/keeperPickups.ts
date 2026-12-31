// What `lab tavern --parts pickups` reads of the keeper taking up the dirty mugs left on the tables (Kenneth's round 9:
// "he still goes through the bench to pick up the dirty cup"; "He can lean on his hand to pick it up, or approach from
// the side, just he has to make sure he does not go through the bench"). A mug is left at each spot round every table
// in turn, along the long table's sides by its benches, at its ends and round the round tables by their stools; each
// is collected, washed and shelved before the next is left. Every frame of each round his body (hips to ankles, both
// hands) is read against every bench and stool as it's drawn, each bench by its parts' box in its own frame, and the
// deepest is said by spot. Each take-up is pictured from his sides at a player's distance, his planted hand said.
import { Box3, Mat4, Mesh, Node, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { TABLE_TOPS, type TableTop } from '../../../src/world/tavernTables';
import { HOUSES } from '../../../src/data/houses';
import { G } from '../../../src/state';
import { furnitureOf, PARTS, type Stool } from './keeperFurniture';

/** the most any part of him may go into a bench or a stool (m) */
export const INTO_SEAT_MOST = 0;
/** leaning on a hand, the most his planted hand may be off where it's laid on the table, and the least his two hands
 *  may be apart as he takes the mug up (m: a fist a forearm's width beside the reaching hand read as both going to
 *  the mug together, from review of round 9's pictures) */
export const PLANTED_OFF_MOST = 0.035, HANDS_APART_LEAST = 0.45;
/** laid this far from his middle or more (m: beyond a bench's middle, where the table's edge is 0.7 m off him), the
 *  most his planted hand may be off where it's laid: at his deepest lean his arm comes 6 to 7 cm short there, and from
 *  where the player stands it reads as leaning on the table (PC Manager's review of round 9's pictures, 06 and 09) */
export const PLANTED_FAR = 0.8, PLANTED_OFF_FAR = 0.08;
/** how far in from a top's edge a mug is left (m: a hand's width, as a hero puts one down) */
const IN_FROM_EDGE = 0.1;
/** where along the long table's sides a mug is left (m from its middle) */
const ALONG_SIDES = [-0.7, 0, 0.7];
/** the ways round a round table a mug is left at (rad, from the room's +x) */
const ROUND_WAYS = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
/** the frames given each mug to be collected, and to be washed and shelved after */
const COLLECT_IN = 2400, SHELVED_IN = 3600;
/** the take-up's picture from above: from his side 45 degrees down, as far off as the room lets it (m, across the
 *  floor and as high again: under the tavern's 3.2 m ceiling), framed this far before his middle at this height (his
 *  feet, the bench before them and the table's edge) */
const HIGH_FARTHEST = 2.4, HIGH_AHEAD = 0.35, HIGH_AT = 0.35;
/** the take-up's pictures: from his sides, as far off as the room lets a camera stand, between these (m: a player's
 *  view of him across the room, his feet, the bench and the table's top in the frame; at 3.2 his knees were cut off),
 *  kept this far inside its walls, framed at this height */
const SEEN_NEAREST = 2.4, SEEN_FARTHEST = 5, SEEN_IN = 0.3, SEEN_AT = 0.8;

/** What it gives `lab tavern`. */
export interface Pickups { lines: string[]; problems: string[]; moments: Pictured[] }

/** A drawn bench: the room's frame into its own, and its parts' box there. */
export interface Bench { at: string; toLocal: Mat4; box: Box3 }

/** A spot a mug is left at, on a table: `id` what `--scenarios` names it by. */
interface MugSpot { top: TableTop; x: number; z: number; name: string; id: string }

/** a side spot's place along its side, by `ALONG_SIDES`, as `--scenarios` names it */
const ALONG_NAMES = ['north', 'middle', 'south'];


/** the spots round each table a mug is left at */
function mugSpots(): MugSpot[] {
  const spots: MugSpot[] = [];
  for (const top of TABLE_TOPS) {
    if (top.hx !== undefined && top.hz !== undefined) {
      for (const side of [-1, 1]) {
        for (const [i, along] of ALONG_SIDES.entries()) {
          const x = top.x + side * (top.hx - IN_FROM_EDGE), z = top.z + along, way = side < 0 ? 'west' : 'east';
          const name = `its ${way} side, ${along.toFixed(1)} m along`;
          spots.push({ top, x, z, name, id: `${top.name}-${way}-${ALONG_NAMES[i]}` });
        }
      }
      for (const end of [-1, 1]) {
        const way = end < 0 ? 'north' : 'south';
        spots.push({
          top,
          x: top.x,
          z: top.z + end * (top.hz - IN_FROM_EDGE),
          name: `its ${way} end`,
          id: `${top.name}-${way}`,
        });
      }
    } else {
      const reach = top.r! - IN_FROM_EDGE - 0.02;
      for (const way of ROUND_WAYS) {
        const deg = Math.round(way * 180 / Math.PI);
        const x = top.x + Math.cos(way) * reach, z = top.z + Math.sin(way) * reach;
        spots.push({ top, x, z, name: `${deg} deg round`, id: `${top.name}-${deg}` });
      }
    }
  }
  return spots;
}

/** every bench in the room as it's drawn: its parts' box in its own frame */
export function benchesOf(room: Node): Bench[] {
  room.updateMatrixWorld(true);
  const benches: Bench[] = [];
  room.traverse((o) => {
    if (o.name !== 'bench') return;
    const fromWorld = o.matrixWorld.clone().invert(), box = new Box3();
    o.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.geometry.computeBoundingBox();
      const own = part.geometry.boundingBox!.clone().applyMatrix4(fromWorld.clone().multiply(part.matrixWorld));
      box.union(own);
    });
    const middle = room.worldToLocal(o.getWorldPosition(new Vec3()));
    benches.push({
      at: `${middle.x.toFixed(2)}, ${middle.z.toFixed(2)}`,
      toLocal: fromWorld.multiply(room.matrixWorld),
      box,
    });
  });
  return benches;
}

/** How far outside a box a point is (m, less than 0 inside). */
export function outsideBox(p: Vec3, box: Box3): number {
  const dx = Math.max(box.min.x - p.x, p.x - box.max.x), dy = Math.max(box.min.y - p.y, p.y - box.max.y);
  const dz = Math.max(box.min.z - p.z, p.z - box.max.z);
  if (dx <= 0 && dy <= 0 && dz <= 0) return Math.max(dx, dy, dz);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
}

/** How far outside a stool a point is (m): round its legs below its top, round its seat's edge over it. */
export function outsideStool(p: Vec3, stool: Stool): number {
  const across = Math.hypot(p.x - stool.x, p.z - stool.z) - stool.r, over = p.y - stool.top;
  if (over <= 0) return across;
  return across <= 0 ? over : Math.hypot(across, over);
}

const cm = (m: number) => `${(m * 100).toFixed(1)} cm`;
/** how deep into a seat, or how far from it */
const depth = (into: number) => (into > 0 ? `${cm(into)} into` : `${cm(-into)} from`);

/** His body against the seats over one mug's round: the deepest any part went into one, and where. */
export class SeatWatch {
  deepest = -Infinity;
  at = '';
  frames = 0;
  private readonly point = new Vec3();
  private readonly local = new Vec3();

  constructor(private readonly benches: Bench[], private readonly stools: Stool[]) {}

  read(keeper: Keeper, room: Node, doing: string): void {
    this.frames++;
    for (const part of PARTS) {
      room.worldToLocal(keeper.joints[part.joint].getWorldPosition(this.point));
      for (const bench of this.benches) {
        const into = part.r - outsideBox(this.local.copy(this.point).applyMatrix4(bench.toLocal), bench.box);
        this.see(into, () => `his ${part.joint} ${depth(into)} the bench at ${bench.at}, ${doing}`);
      }
      for (const stool of this.stools) {
        const into = part.r - outsideStool(this.point, stool);
        this.see(
          into,
          () =>
            `his ${part.joint} ${depth(into)} the stool at ${stool.x.toFixed(2)}, ${stool.z.toFixed(2)}, ${doing}`
        );
      }
    }
  }

  private see(into: number, at: () => string): void {
    if (into <= this.deepest) return;
    this.deepest = into;
    this.at = at();
  }
}

/** Each mug spot in turn (those `only` names, every one by default): left dirty, collected, washed and shelved, his
 *  body read against the seats all the while. `step` steps a frame (the day's, its watch reading it), `forget` has the
 *  day's watch forget the lab's move of a mug. */
export async function pickups(lab: Lab, tv: TavernKeeper, keeper: Keeper, step: () => Promise<void>,
  forget: () => void, only?: readonly string[]): Promise<Pickups> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const room = keeper.root.parent!;
  const benches = benchesOf(room), { stools } = furnitureOf(room);
  if (!benches.length || !stools.length) {
    return {
      lines,
      problems: [
        `pickups: the seats weren't found to read him against (${benches.length} benches, ${stools.length} stools)`,
      ],
      moments,
    };
  }
  let worst = -Infinity, worstAt = '', braced = 0;
  const spots = mugSpots().filter((spot) => !only || only.includes(spot.id));
  for (const spot of spots) {
    const where = `the ${spot.top.name} at ${spot.x.toFixed(2)}, ${spot.z.toFixed(2)} (${spot.name})`;
    const id = tv.mugs.mugs.find(m => m.place.at === 'shelf')?.id;
    if (id === undefined) {
      problems.push('pickups: no clean mug on the shelf to leave on a table');
      break;
    }
    tv.mugs.move(id, { at: 'table', x: spot.x, z: spot.z, y: spot.top.top }, { full: 0.03, dirty: true });
    forget();
    const watch = new SeatWatch(benches, stools);
    const doing = () => `${tv.doing().job}: ${tv.doing().step}, ${tv.doing().where}`;
    let took = -1, hand = 'no hand planted';
    const hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
    for (let f = 0; f < COLLECT_IN && took < 0; f++) {
      await step();
      watch.read(keeper, room, doing());
      if (tv.mugs.get(id).place.at !== 'keeper') continue;
      took = f;
      const right = tv.body().right;
      keeper.hands(hands);
      const apart = hands[0].distanceTo(hands[1]);
      // (a hand planted, not one only held clear of the table's edge as he leans past it)
      if (right?.at && !right.cup) {
        braced++;
        // (where his right hand is against where it's laid, how high over
        // it, and how far out from his middle it's laid,
        // in the room)
        const laid = room.worldToLocal(right.at.clone()),
          middle = keeper.root.position;
        const off = hands[1].distanceTo(right.at),
          over = room.worldToLocal(hands[1].clone()).y - laid.y;
        const out = Math.hypot(laid.x - middle.x, laid.z - middle.z),
          most = out >= PLANTED_FAR ? PLANTED_OFF_FAR : PLANTED_OFF_MOST;
        hand =
          `his right hand planted ${right.flat ? 'flat' : 'as a fist'} on the table ${cm(out)} out, ${cm(off)} off ` +
          `where it's laid (of ${cm(most)}), ${cm(over)} over it, his hands ${cm(apart)} apart`;
        if (!right.flat)
          problems.push(`pickups: leaning on the table at ${where}, his planted hand isn't laid flat`);
        if (off > most)
          problems.push(
            `pickups: leaning on the table at ${where}, his planted hand is ${cm(off)} off where it's laid`
          );
        if (apart < HANDS_APART_LEAST)
          problems.push(
            `pickups: leaning on the table at ${where}, his hands are ${cm(apart)} apart, going to the mug together`
          );
      } else hand = `no hand planted, his hands ${cm(apart)} apart`;
      moments.push({
        label: `pickup-${spot.top.name}-${moments.length + 1}`,
        tiles: [...fromAbove(lab, keeper), ...fromHisSides(lab, keeper)],
        notes: [`taking up a mug at ${where}, ${hand}`],
      });
    }
    for (let f = 0; f < SHELVED_IN && tv.mugs.get(id).place.at !== 'shelf'; f++) {
      await step();
      watch.read(keeper, room, doing());
    }
    const deepest =
      watch.deepest > 0
        ? `${cm(watch.deepest)} into a seat (${watch.at})`
        : `clear of every seat by ${cm(-watch.deepest)}`;
    lines.push(
      `pickups: a mug at ${where}: ` +
      `${took < 0 ? 'NEVER collected' : `collected in ${(took / 60).toFixed(1)} s, ${hand}`}; his body ${deepest}`
    );
    if (took < 0) problems.push(`pickups: a mug at ${where} was never collected (${doing()})`);
    if (tv.mugs.get(id).place.at !== 'shelf')
      problems.push(`pickups: the mug from ${where} was never shelved (${doing()})`);
    if (watch.deepest > INTO_SEAT_MOST) problems.push(`pickups: collecting a mug at ${where}, ${watch.at}`);
    if (watch.deepest > worst) {
      worst = watch.deepest;
      worstAt = `${where}: ${watch.at}`;
    }
  }
  lines.push(`pickups: ${spots.length} pickups, his right hand planted at ${braced}; his body at its deepest `
    + `${worst > 0 ? `${cm(worst)} into a seat` : `${cm(-worst)} clear of every seat`} (${worstAt})`);
  return { lines, problems, moments };
}

/** how far a camera may stand from (x, z) along (dx, dz) inside the tavern's walls (room m) */
function roomAlong(x: number, z: number, dx: number, dz: number): number {
  const [hx, hz] = HOUSES.tavern.half;
  const reach = (from: number, way: number, half: number) =>
    Math.abs(way) < 1e-6 ? Infinity : ((way > 0 ? half : -half) - from) / way;
  return Math.min(reach(x, dx, hx - SEEN_IN), reach(z, dz, hz - SEEN_IN));
}

/** him from whichever side has the more room, 45 degrees down, his feet, the bench and the table's edge in the frame,
 *  the hero hidden */
export function fromAbove(lab: Lab, keeper: Keeper): Tile[] {
  const turn = keeper.root.rotation.y,
    mine = keeper.root.position,
    facing = G.player.facing;
  const left = { x: Math.cos(turn), z: -Math.sin(turn) },
    ahead = { x: Math.sin(turn), z: Math.cos(turn) };
  const toLeft = roomAlong(mine.x, mine.z, left.x, left.z),
    toRight = roomAlong(mine.x, mine.z, -left.x, -left.z);
  const view = toLeft >= toRight ? 'leftHigh' : 'rightHigh',
    distance = Math.min(HIGH_FARTHEST, Math.max(toLeft, toRight));
  const room = keeper.root.parent!;
  const at = room.localToWorld(new Vec3(mine.x + ahead.x * HIGH_AHEAD, HIGH_AT, mine.z + ahead.z * HIGH_AHEAD));
  G.player.facing = turn;
  lab.model.root.visible = false;
  const tiles = lab
    .capture([view], { at, distance })
    .map(tile => ({ ...tile, view: `${view}, 45 degrees down, ${distance.toFixed(1)} m` }));
  lab.model.root.visible = true;
  G.player.facing = facing;
  return tiles;
}

/** him from his left and right at a player's distance, each as far off as the room lets it stand, the hero hidden
 *  (the views go by the hero's facing) */
export function fromHisSides(lab: Lab, keeper: Keeper): Tile[] {
  const at = keeper.root.getWorldPosition(new Vec3()).setY(SEEN_AT), facing = G.player.facing;
  const turn = keeper.root.rotation.y, mine = keeper.root.position;
  G.player.facing = turn;
  lab.model.root.visible = false;
  // (his left on the floor, as the keeper reckons it: `left` in tavernKeeper.ts)
  const left = { x: Math.cos(turn), z: -Math.sin(turn) };
  const tiles: Tile[] = [];
  for (const [view, side] of [['left', 1], ['right', -1]] as const) {
    const room = roomAlong(mine.x, mine.z, left.x * side, left.z * side);
    const distance = Math.max(SEEN_NEAREST, Math.min(SEEN_FARTHEST, room));
    tiles.push(
      ...lab.capture([view], { at, distance }).map(tile => ({ ...tile, view: `${view}, ${distance.toFixed(1)} m` }))
    );
  }
  lab.model.root.visible = true;
  G.player.facing = facing;
  return tiles;
}
