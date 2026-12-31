// `lab dressing`'s table candles (Kenneth's round 10: "the candles on the tavern's tables stand bare on the wood"):
// each in its pewter chamberstick (`heldCandle` in world/rooms.ts), read from its parts' boxes as the room's merge
// kept them (`partBoxes`): the stick's body flat on its table, neither sunk into the top nor standing off it, and
// level; the taper's foot on its socket's floor and inside its bore; wax run into its dish. Pictured close up from
// either side and from above, and from where a player stands at each table.
import { Box3, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { partBoxes, stand } from './houses';
import type { Node } from './sceneApi.ts';
import { TOP_THINGS } from '../../../src/world/tavernTables';

/** the stick's height to its socket's rim and its socket's floor, its bore, and its dish's widest (m:
 *  `CHAMBERSTICK` in world/candleKit.ts), spelt here so an A/B's older side still loads this */
const STICK = { rim: 0.0485, floor: 0.008, bore: 0.0222, dish: 0.066 };
/** the height of the tavern's table tops (m: `TOP` in world/houses/tavern.ts) */
const TOP = 0.76;
/** how far a stick's foot may stand off its table's top, and its socket's floor off the taper's foot (m) */
const FLAT = 0.0005;
const SEATED = 0.001;
/** how much taller than its rim a stick's box may be before it's read as tipped (m) */
const LEVEL = 0.001;
/** the fewest pieces of wax in a stick's dish (a lump on the rim, a run and a pool, twice) */
const WAX_LEAST = 3;
/** how far a part's middle may stand off the candle's to be read as the stick or the taper (m) */
const ON_AXIS = 0.006;
/** the canary's plants (m): a stick lifted off its table, a taper lifted out of its socket */
const LIFT = 0.01;
const PULLED = 0.03;
/** how far from a candle a player stands to see it, and the close-ups' distance (m) */
const PLAYER_AT = 1.9;
const CLOSE = 0.6;
/** a candle further back than this (room z, m) is the party table's, by the hearth */
const BY_THE_HEARTH = -1.5;

/** A table candle as its parts' boxes have it. */
interface Held {
  at: { x: number; z: number };
  table: Box3;
  stick: Box3;
  taper: Box3;
  wax: Box3[];
}

/** A box's size. */
function sizeOf(box: Box3): Vec3 {
  return box.getSize(new Vec3());
}

/** How far a box's middle stands off (x, z) across the floor. */
function offAxis(box: Box3, x: number, z: number): number {
  const middle = box.getCenter(new Vec3());
  return Math.hypot(middle.x - x, middle.z - z);
}

/** Whether a box lies over (x, z). */
function over(box: Box3, x: number, z: number): boolean {
  return x > box.min.x && x < box.max.x && z > box.min.z && z < box.max.z;
}

/** The table candles: the things on the tables' tops given a room of their own (a chamberstick's). */
export function candleSpots(): { x: number; z: number }[] {
  // HELD_CANDLE_ROOM on both sides of an A/B. The board and captured pieces reserve different radii.
  return TOP_THINGS.filter((thing) => thing.room === 0.16);
}

/** Each table candle's parts: the top under it, its stick (as wide as the dish, under its rim's height), its taper
 *  (taller than a stick) and the wax in its dish (what else stands in the dish, the loop aside). */
export function heldCandles(room: Node): Held[] {
  const parts = partBoxes(room);
  return candleSpots().map((at) => {
    // The smallest tabletop is 0.8 m across. The rotated board's bounding box also covers the candle.
    const tops = parts.filter((box) => over(box, at.x, at.z) && Math.abs(box.max.y - TOP) < 0.02
      && Math.min(sizeOf(box).x, sizeOf(box).z) > 0.75);
    const near = parts.filter((box) => box.min.y > TOP - 0.02 && box.min.y < TOP + 0.05);
    const sticks = near.filter((box) => offAxis(box, at.x, at.z) < ON_AXIS
      && Math.abs(Math.max(sizeOf(box).x, sizeOf(box).z) - STICK.dish * 2) < 0.006 && sizeOf(box).y < 0.06);
    const tapers = near.filter((box) => offAxis(box, at.x, at.z) < ON_AXIS && sizeOf(box).y > 0.1);
    const where = `(${at.x.toFixed(2)}, ${at.z.toFixed(2)})`;
    if (!tops.length) throw new Error(`lab: dressing: no table top under the candle at ${where}`);
    if (sticks.length !== 1 || tapers.length !== 1) {
      throw new Error(`lab: dressing: the candle at ${where} has ${sticks.length} sticks and ${tapers.length} tapers`);
    }
    const [stick, taper] = [sticks[0], tapers[0]];
    const wax = near.filter((box) => box !== stick && box !== taper && offAxis(box, at.x, at.z) < STICK.dish
      && box.max.y <= stick.max.y + 0.006 && Math.max(sizeOf(box).x, sizeOf(box).z) < 0.03);
    const table = tops.reduce((best, box) => (box.max.y > best.max.y ? box : best));
    return { at, table, stick, taper, wax };
  });
}

/** Each candle read: its stick flat and level on its table, its taper seated in the socket, wax in its dish. */
export function readHeld(held: readonly Held[], lines: string[], problems: string[]): void {
  if (!held.length) throw new Error('lab: dressing: no table candles in chambersticks to read');
  for (const { at, table, stick, taper, wax } of held) {
    const where = `the candle at (${at.x.toFixed(2)}, ${at.z.toFixed(2)})`;
    const off = stick.min.y - table.max.y;
    const tipped = sizeOf(stick).y - STICK.rim;
    const seat = taper.min.y - (stick.min.y + STICK.floor);
    const loose =
      STICK.bore - (Math.max(sizeOf(taper).x, sizeOf(taper).z) / 2 + offAxis(taper, ...centreOf(stick)));
    lines.push(
      `${where}: its stick ${(off * 1000).toFixed(1)} mm off the table's top, ${(tipped * 1000).toFixed(1)} mm ` +
        `over its height; its taper ${(seat * 1000).toFixed(1)} mm off the socket's floor, ` +
        `${(loose * 1000).toFixed(1)} mm inside the bore; ${wax.length} pieces of wax in its dish`
    );
    if (Math.abs(off) > FLAT) {
      problems.push(`${where}: its stick stands ${(Math.abs(off) * 100).toFixed(1)} cm ${off > 0 ? 'over' : 'into'} `
        + 'the table');
    }
    if (tipped > LEVEL) problems.push(`${where}: its stick is tipped (${(tipped * 1000).toFixed(1)} mm too tall)`);
    if (Math.abs(seat) > SEATED || taper.min.y > stick.max.y) {
      problems.push(`${where}: its taper is not seated in its socket (${(seat * 100).toFixed(1)} cm off its floor)`);
    }
    if (loose < 0) problems.push(`${where}: its taper is ${(-loose * 1000).toFixed(1)} mm through its socket's side`);
    if (wax.length < WAX_LEAST) problems.push(`${where}: ${wax.length} pieces of wax in its dish, under ${WAX_LEAST}`);
  }
}

/** A box's middle across the floor. */
function centreOf(box: Box3): [number, number] {
  const middle = box.getCenter(new Vec3());
  return [middle.x, middle.z];
}

/** The canary: a stick lifted off its table and another's taper lifted out of its socket, each of which must be
 *  found. */
export function plantHeld(held: Held[], lines: string[], problems: string[]): void {
  const planted: string[] = [];
  const lifted = held.map((candle) => ({ ...candle, stick: candle.stick.clone(), taper: candle.taper.clone() }));
  lifted[0].stick.translate(new Vec3(0, LIFT, 0));
  lifted[0].taper.translate(new Vec3(0, LIFT, 0));
  lifted[lifted.length - 1].taper.translate(new Vec3(0, PULLED, 0));
  readHeld(lifted, [], planted);
  const found = (words: string): boolean => planted.some((problem) => problem.includes(words));
  const caught = { lifted: found('over the table'), pulled: found('not seated') };
  lines.push(`canary: a stick lifted ${LIFT * 100} cm ${caught.lifted ? 'found' : 'unseen'}; a taper pulled `
    + `${PULLED * 100} cm out of its socket ${caught.pulled ? 'found' : 'unseen'}`);
  if (!caught.lifted || !caught.pulled) problems.push('canary: a planted fault in the chambersticks went unseen');
}

/** Each table candle pictured close up (from either side and from above), then from where a player stands
 *  at its table, turned to it from the room's middle. */
export async function pictureHeld(lab: Lab): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  await stand(lab, [0, -1], Math.PI);
  for (const [i, at] of candleSpots().entries()) {
    // (the party table's from the front: from its left the camera stood behind the room's west wall's dressing)
    const side = at.z < BY_THE_HEARTH ? 'front' : 'left';
    moments.push(lab.picture(`candle-holder-${i + 1}-close`, [side, 'above', 'right'], [], {
      at: new Vec3(at.x, TOP + 0.08, at.z), distance: CLOSE,
    }));
  }
  for (const [i, at] of candleSpots().entries()) {
    // (from the room's middle side of it, facing it)
    const away = Math.atan2(-at.x, 1 - at.z);
    const [x, z] = [at.x + Math.sin(away) * PLAYER_AT, at.z + Math.cos(away) * PLAYER_AT];
    await stand(lab, [x, z], Math.atan2(at.x - x, at.z - z));
    moments.push(await lab.screen(`candle-holder-${i + 1}-player`));
  }
  return moments;
}
