// `lab tavernloft --parts seats,labels`: every bed, stool and window seat of the Ember & Oak's upper floor sat or lain
// on as a player does it, and nothing of one floor named or used from the other (from Kenneth's list of 24 Dec 2026:
// "Allow to lay down, just like the furnature animation", "Allow to sit on chairs/ stools (upstairs not currently
// working)", "should not be able to see bertam label from upstairs").
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { SIT } from '../../../src/entities/sitting';
import { setAloft } from '../../../src/world/ground';
import type { Gear } from '../../../src/types';
import type { Seat } from '../../../src/world/seatKit';
import { seatSpot, seatTopAt } from '../../../src/world/seats';
import { TAVERN_LOFT } from '../../../src/data/houses/tavern';
// (as a namespace: an A/B's older side has no `objectsNamed`, and a missing name would stop the page loading there)
import * as village from '../../../src/game/village';
import { HOUSE_OBJECTS, HOUSES } from '../../../src/data/houses';
import { stand, viewAs } from './houses';
import { lainOnBed } from './lainOnBed';
import { builtRoom } from './roomFrame';
import { satWhole } from './sit';
import { shot } from './decorShots';

/** What one part found. */
export interface Found { lines: string[]; problems: string[]; moments: Pictured[] }

const { top } = TAVERN_LOFT;
/** how far off a seat he's stood to begin (m, the nearest that's clear), and the frames he's given to sit */
const OFF = [0.95, 1.15, 1.4, 1.7];
// Give him time to turn and put away his gear before he sits, as in coopLodgers (the Warrior's 699 at the most).
const SAT_BY = 900;
/** how long he stands idle before he sits by himself here (s; the game's own 6 s are most of `SAT_BY`) */
const IDLE = 0.2;
/** his head with nothing on it, as it's said, and the frames each thing he puts on is given to hang */
const BARE = 'bareheaded';
const WORN = 12;
/** the frames he's given to lie back on a bed once he sits on it */
const LAIN_BY = 240;
/** how far over the upper floor a body sat or lain there may be (m) */
const LEVEL = 0.12;
/** where he stands to point at the hall's things: in the corridor, and on the hall's open floor */
const ABOVE: [number, number] = [0.6, 0.3];
const BELOW: [number, number] = [0.9, 1.6];
/** where the beds' headboards stand, from the corridor's middle line (m) */
const HEADBOARD = 5.28;
/** a bed west of this has its west side against a wall (x, m) */
const HEAD_VIEW = { west: -4 };
/** the least seats upstairs: six beds, the two tables' stools and the desk's, the window seat */
const LEAST = 10;

/** A name for `seat` by what it is and where. */
export function nameOf(seat: Seat): string {
  const kind = seat.bed ? 'bed' : seat.ax !== seat.bx || seat.az !== seat.bz ? 'window seat' : 'stool';
  return `${kind} at ${((seat.ax + seat.bx) / 2).toFixed(2)}, ${((seat.az + seat.bz) / 2).toFixed(2)}`;
}

/** Whether a hero stands at (x, z) of the upper floor clear of its walls and props. */
export function clearAloft(x: number, z: number): boolean {
  const { radius } = G.player;
  if (G.arena.wall.roomOut(x, z, radius) < 0.01) return false;
  return G.arena.obstacles.every((o) => o.aloft === false || Math.hypot(x - o.x, z - o.z) > o.r + radius);
}

/** Clear floor near `seat`, in its own room, he can sit down from, and the way to face it; none when there is none. */
export function besides(seat: Seat): { at: [number, number]; facing: number } | null {
  const x = (seat.ax + seat.bx) / 2, z = (seat.az + seat.bz) / 2;
  for (const off of OFF) {
    for (let turn = 0; turn < 24; turn++) {
      const way = (turn / 24) * Math.PI * 2, at: [number, number] = [x + Math.sin(way) * off, z + Math.cos(way) * off];
      // (an A/B's older side knows no walls between rooms)
      if (G.arena.wall.divided?.(...at, x, z)) continue;
      if (clearAloft(...at) && seatSpot(seat, at[0], at[1], G.player.radius)) return { at, facing: way + Math.PI };
    }
  }
  return null;
}

/** What stops a body sitting on `seat`: no top found on it, or what stands before it. */
function whyNot(seat: Seat): string {
  const x = (seat.ax + seat.bx) / 2, z = (seat.az + seat.bz) / 2;
  if (!seat.bed && seatTopAt(seat, x, z) < top) return 'no top of it found on its floor';
  const near = G.arena.obstacles.filter((o) => o.aloft !== false && !seat.circles.includes(o)
    && Math.hypot(x - o.x, z - o.z) < o.r + 0.75);
  const stood = near.map((o) => `${o.x.toFixed(2)}, ${o.z.toFixed(2)} (r ${o.r.toFixed(2)}, ${o.h.toFixed(2)} m high)`);
  return `near it, ${stood.join('; ') || 'nothing but the walls'}`;
}

/** All he can have on his head, and nothing: each look a hat of his has, by its base or its rarity. */
function headwear(): { called: string; worn: Gear }[] {
  const { gear, cls } = G.player;
  type Rank = Gear['rarity']['head'];
  const by = (called: string, base?: string, rarity: Rank = 'common'): { called: string; worn: Gear } => ({
    called,
    worn: { ...gear, helm: true, bases: { ...gear.bases, head: base }, rarity: { ...gear.rarity, head: rarity } },
  });
  const bare = { called: BARE, worn: { ...gear, helm: false } };
  if (cls.id === 'mage') {
    return [bare, ...['Hood', 'Circlet', 'Cowl', 'Crown', 'Mask'].map((base) => by(`in a ${base}`, base))];
  }
  if (cls.id === 'ranger') {
    const ranks = ['common', 'rare', 'legendary', 'ultimate'] as const;
    return [bare, ...ranks.map((rank) => by(`in a ${rank} hat`, undefined, rank))];
  }
  return [bare, by('in a helm', 'Helm')];
}

/** Where he is, and how far on with sitting. */
function whereNow(): string {
  const { pos, sitting } = G.player, { pose } = sitting;
  return `at ${pos.x.toFixed(2)}, ${pos.z.toFixed(2)}, `
    + `${pose ? `down ${pose.w.toFixed(2)}, hands ${pose.after.toFixed(2)}` : 'standing'}`;
}

/** Whether he comes to sit on `seat` from beside it, his body then on its floor. */
async function sitsOn(lab: Lab, seat: Seat, found: Found): Promise<boolean> {
  const name = nameOf(seat), { player } = G, from = besides(seat);
  if (!from) {
    found.problems.push(`tavernloft: no way to sit on the ${name}: ${whyNot(seat)}`);
    return false;
  }
  await stand(lab, from.at, from.facing);
  SIT.auto = !seat.bed;
  SIT.after = IDLE;
  player.sitting.only = seat;
  player.sits = true;
  if (seat.bed && !player.sitting.useAt(player, seat)) found.problems.push(`tavernloft: the ${name} takes no click`);
  let frames = 0;
  while (frames < SAT_BY && !satWhole(player.sitting.pose)) {
    await lab.step(1);
    frames++;
  }
  if (!satWhole(player.sitting.pose)) {
    found.problems.push(`tavernloft: he never sat on the ${name},`
      + ` from ${from.at.map((v) => v.toFixed(2))}: ${whereNow()}`);
    return false;
  }
  // (on a bed he sits first and lies back after, his head to one side of him or the other)
  const lain = (): number => Math.abs(player.sitting.pose?.recline ?? 0);
  for (let frame = 0; seat.bed && frame < LAIN_BY && lain() < 0.99; frame++) await lab.step(1);
  const { x, y, z } = player.obj.position, off = Math.hypot(x - (seat.ax + seat.bx) / 2, z - (seat.az + seat.bz) / 2);
  found.lines.push(`${name}: on it after ${frames} frames, ${off.toFixed(2)} m from its middle,`
    + ` his floor ${y.toFixed(2)} m`);
  if (Math.abs(y - top) > LEVEL) found.problems.push(`tavernloft: on the ${name} he is ${y.toFixed(2)} m up`);
  if (seat.bed && lain() < 0.99) found.problems.push(`tavernloft: on the ${name} he sits and doesn't lie down`);
  if (seat.bed && lain() >= 0.99) {
    await lab.step(30);
    const { model } = player, tightest = { worn: player.gear, near: Infinity };
    for (const { called, worn } of headwear()) {
      model.setGear?.(worn);
      await lab.step(WORN);
      const room = builtRoom('tavern').group, wall = HOUSES.tavern.half[1];
      const { line, problems, near } = lainOnBed(seat, room, wall, called !== BARE);
      found.lines.push(`  ${called}: ${line}`);
      if (near < tightest.near) Object.assign(tightest, { worn, near });
      found.problems.push(...problems.map((problem) => `tavernloft: on the ${name}, ${called}, ${problem}`));
    }
    // (pictured in what brings his head nearest the headboard)
    model.setGear?.(tightest.worn);
  }
  return true;
}

/** Up from what he sat on. */
async function up(lab: Lab): Promise<void> {
  SIT.auto = false;
  G.player.sits = false;
  G.player.sitting.only = null;
  for (let frame = 0; frame < SAT_BY && G.player.sitting.pose; frame++) await lab.step(1, () => ({ keys: ['s'] }));
}

/** Every seat of the upper floor whose name begins with `only` used in turn, one of each kind pictured. */
export async function seatsUp(lab: Lab, only = ''): Promise<Found> {
  const found: Found = { lines: [], problems: [], moments: [] };
  const { after } = SIT;
  const seats = G.arena.seats.filter((seat) => (seat.floor ?? 0) >= top);
  if (seats.length < LEAST) found.problems.push(`tavernloft: ${seats.length} seats upstairs, ${LEAST} looked for`);
  const shown = new Set<string>();
  for (const seat of seats.filter((each) => nameOf(each).startsWith(only))) {
    setAloft(true);
    const sat = await sitsOn(lab, seat, found), kind = nameOf(seat).split(' at')[0];
    if (sat && (seat.bed || !shown.has(kind))) {
      shown.add(kind);
      await lab.step(50);
      const at = new Vec3((seat.ax + seat.bx) / 2, top + 0.7, (seat.az + seat.bz) / 2);
      const out = seat.faces ?? { x: 0, z: 1 }, along = new Vec3(out.x * 0.8, 0.5, at.z < -2 ? 0.5 : -0.5);
      const aims: Parameters<typeof shot>[3] = { near: { at, from: along, distance: 2.0, fov: 66 } };
      if (seat.bed) {
        // (his head and the headboard, from the bed's side away from the nearest wall)
        const way = Math.sign(at.z), open = at.x < HEAD_VIEW.west ? 1 : -1;
        aims.head = { at: new Vec3(at.x, top + 0.75, at.z + way * 0.75), from: new Vec3(open, 0.35, -way * 0.15),
          distance: 1.05, fov: 60 };
        // (and his crown against it, from right over the board, which hides what of him is in it)
        aims.crown = { at: new Vec3(at.x, top + 0.82, way * HEADBOARD), from: new Vec3(open * 0.1, 1, -way * 0.12),
          distance: 0.8, fov: 50 };
      }
      found.moments.push(shot(lab, `tavernloft on a ${seat.bed ? nameOf(seat) : kind}`, [], aims, true));
    }
    await up(lab);
    G.player.model.setGear?.(G.player.gear);
  }
  SIT.after = after;
  return found;
}

/** Where a point of the room is on the page (css px), or null where it's off the screen. */
function onPage(x: number, y: number, z: number): { x: number; y: number } | null {
  const seen = new Vec3(x, y, z).project(G.camera);
  if (seen.z > 1 || Math.abs(seen.x) > 0.95 || Math.abs(seen.y) > 0.95) return null;
  return { x: ((seen.x + 1) / 2) * innerWidth, y: ((1 - seen.y) / 2) * innerHeight };
}

/** What the game names while the pointer rests where `at` is (a point of the page). */
async function namedUnder(lab: Lab, at: { x: number; y: number }): Promise<string[]> {
  await lab.mouseTo(at);
  await lab.step(4);
  const under = [village.objectPointedNow(), village.objectNear(), ...(village.objectsNamed?.() ?? [])];
  return [...new Set(under.flatMap((o) => (o ? [o.id] : [])))];
}

/** Each thing of the hall pointed at through the boards from upstairs, from above: none named, none offered. The same
 *  things pointed at from the hall must be named, or the pointer reached nothing and the reading says nothing. */
export async function labelsApart(lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [], moments: [] };
  const things = HOUSE_OBJECTS.filter((o) => o.room === 'tavern' && (o.floor ?? 0) < 1);
  await viewAs(lab, 'top');
  const read = async (up: boolean): Promise<string[]> => {
    setAloft(up);
    await stand(lab, up ? ABOVE : BELOW, 0);
    await lab.step(40);
    const named: string[] = [];
    for (const o of things) {
      const at = onPage(o.at[0], (o.floor ?? 0) + o.tall * 0.6, o.at[1]);
      if (at && (await namedUnder(lab, at)).includes(o.id)) named.push(o.id);
    }
    return named;
  };
  const above = await read(true), below = await read(false);
  found.lines.push(`${things.length} things of the hall pointed at:`
    + ` ${below.length} named from the hall, ${above.length} from upstairs`);
  for (const id of above)
    found.problems.push(`tavernloft: pointed at from upstairs, the hall's ${id} is named through the floor`);
  if (below.length < 3)
    found.problems.push(`tavernloft: only ${below.length} of the hall's things were named`
      + ` from the hall itself: nothing read`);
  return found;
}
