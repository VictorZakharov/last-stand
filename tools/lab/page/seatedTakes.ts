// What `lab keeperday --parts takes` reads of a hero sat at the tavern's round table: his mug taken up and put down
// again and again, held for longer and shorter and taken again sooner and
// later. For one frame the arm's solver gave his
// wrist quite another turn about the mug, 94 degrees off, and in 6 takes of 56 it was as his fingers passed the table's
// top, 5 cm through it (#1689): `lab wordwatch --service`, two takes a run, saw it in one run and not in the next.
import { TABLES } from '../../../src/data/tavern';
import { Quat, Vec3 } from '../../../src/engine/api';
import type { Player } from '../../../src/entities/player';
import { SEATED_TAKE } from '../../../src/entities/models/flask';
import { handCapsules } from '../../../src/entities/models/hands';
import type { CupState } from '../../../src/world/tableService';
import type { Room } from '../../../src/world/rooms';
import { seatSpot } from '../../../src/world/seats';
import { fillStools, tableSeat } from '../../../src/world/wordwatchSeats';

/** how long he holds the mug before he puts it down, and how long he waits before he takes it again (frames) */
const HOLDS = [20, 24, 27, 30, 34, 40, 50, 60], WAITS = [1, 6, 12, 14, 17, 22, 30];
/** the frames he's given to sit, to be served, to have his mug back on the table, and to have it collected */
const SITS_IN = 600, SERVED_IN = 6000, DOWN_IN = 900, COLLECTED_IN = 3600;
/** how far through the top a finger may be (m), and how far his drinking hand may turn in a frame (degrees) */
const THROUGH = 0.003, TURNS = 15;
const DEGREES = 180 / Math.PI;

type Frames = (most: number, done?: () => boolean) => Promise<number>;

/** The hero's drinking hand read a frame at a time: its lowest finger over
 * the table's top, and its turn since the last. */
class DrinkingHand {
  lowest = Infinity;
  turned = 0;
  private readonly parts;
  private readonly bone;
  private readonly from = new Vec3();
  private readonly to = new Vec3();
  private readonly at = new Vec3();
  private readonly was = new Quat();
  private readonly now = new Quat();
  private seen = false;

  constructor(hero: Player, private readonly middle: Vec3, private readonly radius: number) {
    const right = hero.cls.id === 'ranger', { hands, joints } = hero.model;
    this.parts = handCapsules(right ? hands!.R : hands!.L);
    this.bone = right ? joints!.handR : joints!.handL;
  }

  /** a take begun: the turn from the last one's end isn't one of its frames */
  begins(): void {
    this.seen = false;
  }

  read(): void {
    for (const [[fromJoint, fromAt], [toJoint, toAt], thick] of this.parts) {
      const thickness = thick * fromJoint.getWorldScale(this.at).x;
      fromJoint.localToWorld(this.from.copy(fromAt));
      toJoint.localToWorld(this.to.copy(toAt));
      for (const along of [0, 0.5, 1]) {
        this.at.lerpVectors(this.from, this.to, along).sub(this.middle);
        const pastRim = Math.hypot(this.at.x, this.at.z) - this.radius;
        this.lowest = Math.min(this.lowest, Math.max(pastRim, this.at.y) - thickness);
      }
    }
    this.bone.getWorldQuaternion(this.now);
    if (this.seen) this.turned = Math.max(this.turned, this.now.angleTo(this.was) * DEGREES);
    this.was.copy(this.now);
    this.seen = true;
  }
}

/** The hero sat at the round table and served, and his mug taken up and put down through every hold and wait. */
export async function seatedTakes(hero: Player, room: Room, frames: Frames, canary: boolean) {
  const tv = room.tavern!(), { x, z, top, r } = TABLES.partyTable;
  const problems: string[] = [], eased = SEATED_TAKE.eases;
  const cupIs = (state: CupState) => () => tv.cupState() === state;
  const until = async (most: number, done: () => boolean, said: string) => {
    if ((await frames(most, done)) < 0)
      problems.push(`takes: ${said} (${tv.cupState() ?? 'no cup'}, he ${tv.doing().step})`);
  };
  fillStools([{ chair: 0, id: 'solo' }]);
  const spot = seatSpot(tableSeat(0)!, x, z, hero.radius)!;
  hero.place(new Vec3(spot.x, 0, spot.z), 0);
  hero.sitting.takeSeat(hero, spot);
  await until(SITS_IN, () => hero.sitting.sat, 'the hero never sat down');
  tv.orderAtSeat('cider');
  await until(SERVED_IN, cupIs('Served'), 'his cider never came');
  const hand = new DrinkingHand(hero, room.group.localToWorld(new Vec3(x, top, z)), r);
  let takes = 0, through = 0;
  if (canary) SEATED_TAKE.eases = 1;
  for (const held of HOLDS) {
    for (const wait of WAITS) {
      await frames(wait);
      const before = hand.lowest;
      hand.lowest = Infinity;
      hand.begins();
      tv.cupAction('grab');
      await frames(held, () => {
        if (tv.cupState() === 'Holding') hand.read();
        return false;
      });
      takes++;
      if (hand.lowest < -THROUGH) through++;
      hand.lowest = Math.min(hand.lowest, before);
      tv.cupAction('down');
      await until(DOWN_IN, cupIs('Served'), 'he never put his mug down');
    }
  }
  SEATED_TAKE.eases = eased;
  const mug = tv.mugs.mugs.find((one) => one.place.at === 'table' && one.full > 0.9);
  if (mug) tv.mugs.move(mug.id, mug.place, { full: 0.03, dirty: true });
  await until(COLLECTED_IN, () => !tv.cupState(), 'his empty mug was never collected');
  hero.sitting.stand();
  fillStools([]);
  const lowest = `${(hand.lowest * 1000).toFixed(0)} mm`, turned = `${hand.turned.toFixed(0)} degrees`;
  const jumped = hand.turned > TURNS;
  if (canary) {
    if (!jumped) problems.push('takes canary: his wrist given another turn about the mug for a frame went unseen');
  } else {
    if (jumped) problems.push(`takes: his drinking hand turned ${turned} in a frame, over ${TURNS}`);
    if (through)
      problems.push(
        `takes: his fingers went through the table's top in ${through} of ${takes} takes, to ${lowest}`
      );
  }
  const line = `a mug taken up sat, ${takes} times: his fingers at least ${lowest} over the top, `
    + `his hand's turn at most ${turned} in a frame`;
  return { lines: [line], problems };
}
