// Victor's review of #1062, as the player sees it and measured (`lab tavern --looks --moments carry`): a mug
// left dirty on the long table's side, as a hero's put down by its bench, collected by the keeper ("Lets fix this": he
// bent right over the table from beyond its bench, his free arm hanging out palm up) and carried to the tub, read every
// frame by the carry's measure (`carrySeen.ts`: his hands' turns back), pictured at the
// angle of Victor's own picture and in strips from before and beside him as he walks.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { TABLES } from '../../../src/data/tavern';
import { KEEPER_PICKUP, type TavernKeeper } from '../../../src/world/tavernKeeper';
import { PICK_REACH_MOST } from './keeperPickReach';
import { benchesOf, fromAbove, fromHisSides, INTO_SEAT_MOST, SeatWatch } from './keeperPickups';

/** collecting from a table, his free hand on it: within this over its top (m) */
export const BRACE_OVER_MOST = 0.08;
import type { Keeper } from '../../../src/entities/models/keeper';
import { CarryWatch } from './carrySeen';

/** the mug's place on the long table: in from its east side by the bench, a third of the way along it (room m) */
export const MUG_AT = { x: TABLES.longTable.x + 0.22, z: TABLES.longTable.z - 0.35, y: TABLES.longTable.top };
/** how long he's given to come for it, and how long his walk with it is watched (frames) */
const COLLECT_IN = 3000, CARRY_FOR = 900;
/** the walk's strip: a frame every `EVERY`, `MOST` of them */
const EVERY = 8, MOST = 12;
const RATE = 60;

/** What it gives `lab tavern`. */
export interface Carried { lines: string[]; problems: string[]; moments: Pictured[] }

/** The mug collected from the long table and carried off, pictured and measured; then collected again where he stood
 *  before Victor's review (the canary's: `KEEPER_PICKUP.pickBentOver`), which must read too far. */
export async function carryLooks(lab: Lab, tv: TavernKeeper, keeper: Keeper): Promise<Carried> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const id = tv.mugs.mugs.find((m) => m.place.at === 'shelf')?.id;
  if (id === undefined) return { lines, problems: ['pick reach: no mug to leave on the long table'], moments };
  const room = keeper.root.parent!;
  const seats = new SeatWatch(benchesOf(room), []);
  const { reach, braced, seconds } = await collected(lab, tv, keeper, id, seats);
  if (reach < 0) {
    problems.push(
      `pick reach: he never came to collect the mug from the long table (${tv.doing().job}: ${tv.doing().step})`
    );
    return { lines, problems, moments };
  }
  lines.push(
    `pick reach: the long table's mug by its bench collected from ${(reach * 100).toFixed(0)} cm away, his free hand ${
      braced.said
    }`
  );
  lines.push(`pick reach: ${seconds.toFixed(2)} s from the start of the reach to the grip`);
  // Allow half a second to settle after his one-second lean. Waiting for the back of his
  // fist to touch the mug held him still until the 2.5 s timeout.
  if (seconds > 1.5) problems.push(`pick reach: he took ${seconds.toFixed(2)} s to close his hand on the mug`);
  if (reach > PICK_REACH_MOST)
    problems.push(
      `pick reach: he bent over the table collecting a mug: it was ${(reach * 100).toFixed(0)} cm from him`
    );
  if (!braced.on) problems.push(`pick reach: his free hand hung collecting a mug from a table: ${braced.said}`);
  moments.push({
    label: '53-bench',
    tiles: [...fromAbove(lab, keeper), ...fromHisSides(lab, keeper)],
    notes: ['His stance, knees and bracing hand as he takes the mug'],
  });
  // (at Victor's angle: from over his left shoulder and above, looking down onto the table; and from his sides)
  moments.push(
    shot(
      lab,
      keeper,
      '53-collect',
      ['back', 'left', 'right'],
      'collecting the mug from the long table by its bench, ' +
        "from behind him and his sides (Victor's picture was from behind his left shoulder)",
      'chest',
      2.6
    )
  );
  // (his walk with it, read and pictured)
  const watch = new CarryWatch();
  const front: Tile[] = [], side: Tile[] = [];
  let carried = 0;
  for (let f = 0; f < CARRY_FOR; f++) {
    await lab.step(1);
    const now = `${tv.doing().job}: ${tv.doing().step}`;
    if (tv.doing().step === 'collect') seats.read(keeper, room, now);
    watch.read(tv, keeper, now);
    const walking = tv.doing().walking && tv.doing().speed > 0.3 && tv.mugs.get(id).place.at === 'keeper';
    if (!walking) continue;
    if (carried++ % EVERY || front.length >= MOST) continue;
    const when = `${(carried / RATE).toFixed(2)} s`;
    front.push(...frame(lab, keeper, ['front'], when));
    side.push(...frame(lab, keeper, ['left'], when));
  }
  moments.push({
    label: '54-carry-front',
    tiles: front,
    notes: [
      `walking with the mug, from before him: his apron over his ` +
        `legs and his free hand, a frame every ${(EVERY / RATE).toFixed(2)} s`,
    ],
  });
  moments.push({ label: '54-carry-side', tiles: side, notes: ['the same, from his left'] });
  if (!Number.isFinite(seats.deepest)) problems.push('pick reach: no bench clearance measured');
  else if (seats.deepest > INTO_SEAT_MOST) problems.push(`pick reach: ${seats.at}`);
  else lines.push(`pick reach: closest to a bench over the pickup, ${seats.at}`);
  lines.push(watch.said());
  problems.push(...watch.problems());
  // (the canary: collected from where he stood before, beyond the bench, it must read too far)
  await settleWith(lab, tv, id);
  KEEPER_PICKUP.pickBentOver = true;
  const planted = await collected(lab, tv, keeper, id).finally(() => {
    KEEPER_PICKUP.pickBentOver = false;
  });
  lines.push(
    `pick reach (canary): collected as before, ${(planted.reach * 100).toFixed(0)} cm away, his free hand ` +
    `${planted.braced.said}`
  );
  if (!(planted.reach > PICK_REACH_MOST))
    problems.push('canary: expected to see him take the mug from too far away');
  if (planted.braced.on) problems.push('canary: his hanging free hand went unseen');
  await settleWith(lab, tv, id);
  return { lines, problems, moments };
}

/** Mug `id` left on the long table, waited for till he takes it: his body's distance to it then (m, across the floor,
 *  -1 where he never came), and whether his free hand is on the table then (within `BRACE_OVER_MOST` over its top and
 *  over it), said. */
async function collected(lab: Lab, tv: TavernKeeper, keeper: Keeper, id: number, seats?: SeatWatch):
  Promise<{ reach: number; seconds: number; braced: { on: boolean; said: string } }> {
  let reaching = 0;
  tv.mugs.move(id, { at: 'table', ...MUG_AT }, { full: 0.03, dirty: true });
  for (let f = 0; f < COLLECT_IN; f++) {
    await lab.step(1);
    if (tv.doing().step === 'collect') {
      reaching++;
      seats?.read(keeper, keeper.root.parent!, 'collect');
    }
    if (tv.mugs.get(id).place.at !== 'keeper') continue;
    const room = keeper.root.parent!;
    const me = room.worldToLocal(keeper.joints.hips.getWorldPosition(new Vec3()));
    const stance = room.worldToLocal(keeper.root.getWorldPosition(new Vec3()));
    const feetAway = Math.hypot(MUG_AT.x - stance.x, MUG_AT.z - stance.z);
    const hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
    keeper.hands(hands);
    const hand = room.worldToLocal(hands[1]),
      over = hand.y - TABLES.longTable.top;
    const past = Math.max(
      Math.abs(hand.x - TABLES.longTable.x) - TABLES.longTable.hx,
      Math.abs(hand.z - TABLES.longTable.z) - TABLES.longTable.hz
    );
    const on = over > -0.02 && over < BRACE_OVER_MOST && past < 0.02;
    return {
      reach: Math.hypot(MUG_AT.x - me.x, MUG_AT.z - me.z),
      seconds: reaching / RATE,
      braced: {
        on,
        said:
          `${(over * 100).toFixed(0)} cm over the table's top and ${(past * 100).toFixed(0)} cm past its edge` +
          `${on ? ', on it' : ''}, stance ${(feetAway * 100).toFixed(0)} cm from the mug`,
      },
    };
  }
  return { reach: -1, seconds: 0, braced: { on: false, said: 'never read' } };
}

/** Mug `id` back on its shelf, clean, and him at his work again (his walk with it let go) */
async function settleWith(lab: Lab, tv: TavernKeeper, id: number): Promise<void> {
  for (let f = 0; f < SETTLE_IN && tv.mugs.get(id).place.at !== 'shelf'; f++) await lab.step(1);
  if (tv.mugs.get(id).place.at !== 'shelf')
    tv.mugs.move(id, { at: 'shelf', slot: id }, { full: 0, dirty: false, held: false });
}

/** how long a mug collected is given to be washed and shelved before the next (frames) */
const SETTLE_IN = 2400;


/** `views` of him now, framed on his `joint`, the hero hidden */
function shot(lab: Lab, keeper: Keeper, label: string, views: ('back' | 'left' | 'right' | 'front')[], note: string,
  joint: 'chest' | 'hips', distance: number): Pictured {
  const at = keeper.joints[joint].getWorldPosition(new Vec3());
  const facing = G.player.facing;
  G.player.facing = keeper.root.rotation.y;
  lab.model.root.visible = false;
  const pictured = lab.picture(label, views, [note], { at, distance });
  lab.model.root.visible = true;
  G.player.facing = facing;
  return pictured;
}

/** a strip's frame of him walking, framed on his hips from `views`, named by `when` */
function frame(lab: Lab, keeper: Keeper, views: ('front' | 'left')[], when: string): Tile[] {
  return shot(lab, keeper, '', views, '', 'hips', 2.0).tiles.map((tile) => ({ ...tile, view: `${when} ${tile.view}` }));
}
