// What `lab tavern` and `lab keeperday` read of the keeper's hands against
// the bar, the back counter, the tables and the
// chimney's stone:
// each wrist, each knuckle and each fingertip as posed, and how far any went into one. His trunk and his elbows were
// read against them alone (`BodyClear`), and on his way off the bar's top his fingers went down through its edge three
// times a wipe, seen only by a reviewer in `lab tavern --film sidle` (#1689).
//
// A hand at work (reaching, wiping, holding: it has a goal) and one hanging free are judged alike, each said apart. The
// free ones hung up to 20 cm in the back counter as he walked the aisle
// behind the bar, 55 cm wide then, and were said and not
// judged until a hand given work there set off from inside it.
import { Node, Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { Worst } from './keeperKit';
import { BACK, MUG_ROW, SHELF_SLOTS, TUB } from '../../../src/data/tavern';
import { longTableware } from './keeperTableware';
import { depthInto, SOLIDS, STONE, type Solid } from './keeperWatch';

const MET = [...SOLIDS, ...STONE];
const BACK_MIDDLE = (BACK.front + BACK.wall) / 2, ROW_AT = BACK_MIDDLE - MUG_ROW.before;
/** the wash tub, whole: his hands go into it as he washes a mug alone (`WASHING`). Not read, his hand went through its
 *  rim as he walked by it, seen only by a reviewer */
const WASH_TUB: Solid = {
  name: 'the wash tub',
  x0: BACK_MIDDLE - TUB.r,
  x1: BACK_MIDDLE + TUB.r,
  z0: TUB.z - TUB.r,
  z1: TUB.z + TUB.r,
  r: TUB.r,
  top: BACK.top + TUB.high,
};
/** his row of clean mugs, which an empty hand carried by them keeps out of */
const CLEAN_MUGS: Solid = {
  name: 'his clean mugs',
  x0: ROW_AT - MUG_ROW.r,
  x1: ROW_AT + MUG_ROW.r,
  bottom: BACK.top,
  top: BACK.top + MUG_ROW.high,
  z0: Math.min(...SHELF_SLOTS) - MUG_ROW.r,
  z1: Math.max(...SHELF_SLOTS) + MUG_ROW.r,
};
const WASHING = ['wash', 'dry'];
/** the frames a hand may take to come out of the tub or the mugs once its work there is done: his fingers are still in
 *  the water, or round the mug he has set down, as his next step begins */
const COMES_OUT = 24;

/** how far into a top any part of a hand may go (m: a palm pressed flat on it, a finger's own thickness) */
export const HAND_INTO_MOST = 0.02;
/** and into a tankard or the plate on the table he wipes (m): the give of a fingertip */
const INTO_WARE_MOST = 0.004;
/** a wrist's thickness (m, its radius): a finger's is its own */
const WRIST_R = 0.022;

/** a place, said */
const placed = (at: Vec3) => at.toArray().map((n) => n.toFixed(2)).join(', ');

/** His hands' depth into the tops, frame by frame. */
export class HandsClear {
  /** the worst of each step of his, and where: his hands at work, and hanging free */
  private readonly working = new Map<string, Worst>();
  private readonly hanging = new Map<string, Worst>();
  /** the furthest any part of a hand went into what stands on the long table as he wipes it, and what stands there */
  private readonly intoWare = new Worst();
  private ware: Solid[] | null = null;
  private readonly at = new Vec3();
  private readonly goalAt = new Vec3();
  /** where each hand is sent this frame (room m), and where he stands: said with a fault */
  private goals: (Vec3 | null)[] = [null, null];
  private stands = '';
  /** what this hand is read against this frame */
  private met: readonly Solid[] = MET;
  /** the frames each hand has left to come out of what it worked in, by its side and what that is */
  private readonly comingOut = new Map<string, number>();

  read(tv: TavernKeeper, keeper: Keeper, doing: string): void {
    const room = keeper.root.parent!,
      step = tv.doing().step || 'between',
      body = tv.body();
    this.goals = [body.left, body.right].map(goal =>
      goal && !goal.carried ? room.worldToLocal(this.goalAt.copy(goal.at)).clone() : null
    );
    this.stands = `he at ${placed(keeper.root.position)} facing ${keeper.root.rotation.y.toFixed(2)}`;
    keeper.handBones.forEach((hand, side) => {
      const name = side === 0 ? 'left' : 'right', wrist = side === 0 ? keeper.joints.handL : keeper.joints.handR;
      const steps = (side === 0 ? body.left : body.right) ? this.working : this.hanging;
      const goal = this.goals[side],
        empty = !(side === 0 ? body.left : body.right);
      this.met = [
        ...MET,
        ...this.outOf(WASH_TUB, WASHING.includes(step), hand, room, name),
        ...this.outOf(CLEAN_MUGS, !empty, hand, room, name),
      ];
      const where = () => `${doing}, ${this.stands}${goal ? `, sent to ${placed(goal)}` : ''}`;
      if (step === 'wipe table') this.byWare(room, hand, () => `his ${name} hand, ${where()}`);
      this.point(steps, room, wrist, 0, WRIST_R, step, () => `his ${name} wrist, ${where()}`);
      hand.f.forEach((finger, n) => {
        const last = finger.j.length - 1;
        this.point(steps, room, finger.j[0], 0, finger.r, step, () => `his ${name} knuckle ${n + 1}, ${where()}`);
        this.point(
          steps,
          room,
          finger.j[last],
          finger.len[last],
          finger.r,
          step,
          () => `his ${name} fingertip ${n + 1}, ${where()}`
        );
      });
    });
  }

  /** Every joint of a hand on the table he wipes, against the tankards and the plate there. */
  private byWare(room: Node, hand: Keeper['handBones'][number], said: () => string): void {
    this.ware ??= longTableware();
    for (const finger of hand.f) {
      finger.j.forEach((joint, n) => {
        for (const along of [0, finger.len[n]]) {
          room.worldToLocal(joint.localToWorld(this.at.set(0, -along, 0)));
          for (const thing of this.ware!)
            this.intoWare.see(depthInto(this.at, finger.r, thing), () => `${said()}, into ${thing.name}`);
        }
      });
    }
  }

  /** `solid`, if this hand is to be out of it: not while it works in it, nor as it comes out of it after. */
  private outOf(solid: Solid, works: boolean, hand: Keeper['handBones'][number], room: Node, side: string): Solid[] {
    const key = `${side} ${solid.name}`;
    if (works) this.comingOut.set(key, COMES_OUT);
    const left = this.comingOut.get(key) ?? 0;
    if (works || !left) return works ? [] : [solid];
    const inside = hand.f.some(finger =>
      finger.j.some(
        joint => depthInto(room.worldToLocal(joint.localToWorld(this.at.set(0, 0, 0))), finger.r, solid) > 0
      )
    );
    this.comingOut.set(key, inside ? left - 1 : 0);
    return inside ? [] : [solid];
  }

  /** A point `along` a joint's bone, a ball of radius `r` about it, against every top. */
  private point(
    steps: Map<string, Worst>,
    room: Node,
    joint: Node,
    along: number,
    r: number,
    step: string,
    said: () => string
  ): void {
    room.worldToLocal(joint.localToWorld(this.at.set(0, -along, 0)));
    let worst = steps.get(step);
    if (!worst) steps.set(step, worst = new Worst());
    for (const solid of this.met) {
      worst.see(depthInto(this.at, r, solid), () => `${said()}, into ${solid.name} at ${placed(this.at)}`);
    }
  }

  problems(): string[] {
    const past = (steps: Map<string, Worst>, which: string) =>
      [...steps]
        .filter(([, worst]) => worst.value > HAND_INTO_MOST)
        .map(
          ([step, worst]) =>
            `his ${which} went ${(worst.value * 100).toFixed(1)} cm into a top at ${step}: ${worst.at}`
        );
    const ware =
      this.intoWare.value > INTO_WARE_MOST
        ? [
            `his hand went ${(this.intoWare.value * 100).toFixed(1)} cm into what stands on the table: ` +
            `${this.intoWare.at}`,
          ]
        : [];
    return [...past(this.working, 'hand'), ...past(this.hanging, 'free hand'), ...ware];
  }

  said(): string {
    const said = (steps: Map<string, Worst>) =>
      [...steps]
        .filter(([, worst]) => worst.value > 0)
        .sort((a, b) => b[1].value - a[1].value)
        .map(([step, worst]) => `${step} ${(worst.value * 100).toFixed(1)}`)
        .join(', ') || '-';
    return (
      `his hands into the bar and the tables (cm): at work ${said(this.working)}; hanging free ${
        said(this.hanging)
      }; ` +
      `into the tankards and the plate ${this.ware ? (this.intoWare.value * 100).toFixed(1) : '-'}`
    );
  }
}
