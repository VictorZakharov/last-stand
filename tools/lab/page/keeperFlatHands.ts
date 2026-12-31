// What `lab tavern` and `lab keeperday` read of the keeper's hand laid flat
// on a top (his palm on his rag as he wipes, the
// other he leans on): how far over the top its palm and its fingertips are, by their skin. The other
// readings hold his hands out of the tops alone, and both his hands hung 4
// cm over the long table he wiped and leant on,
// his cloth lying under neither, seen only by a reviewer (#1750).
import { Vec3, type Node } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { Worst } from './keeperKit';
import { SOLIDS } from './keeperWatch';

/** how far over a top a hand laid on it may be (m, his cloth under it 5 to 8 mm thick): its palm, and its nearest
 *  fingertip */
export const FLAT_OFF_MOST = { palm: 0.013, tips: 0.014 };
/** a hand lies on its top: its goal no more than this over it, it no further than this from its goal (m), for this
 *  many frames */
const LANDS = { low: 0.03, near: 0.05, frames: 24 };
/** the frames on end past a limit that are a fault */
const LASTS = 10;
/** the palm's middle on its skin, in the hand's own frame (its units), as `keeper.ts` lays it */
const PALM = new Vec3(0, -0.05, -0.025);

/** the top at `at` (room m), of those within a hand's reach under it: -Infinity off all of them */
function topAt(at: Vec3): number {
  const under = SOLIDS.filter((solid) => at.x > solid.x0 && at.x < solid.x1 && at.z > solid.z0 && at.z < solid.z1);
  return Math.max(-Infinity, ...under.map((solid) => solid.top).filter((top) => at.y > top - 0.1));
}

/** One of his hands, as long as it lies flat. */
class Lying {
  frames = 0;
  past = 0;

  /** counts this frame, `off` past a limit or not, and says whether it has lasted */
  lasted(off: boolean): boolean {
    this.past = off ? this.past + 1 : 0;
    return this.past > LASTS;
  }
}

/** His flat hands over the tops they lie on, frame by frame. */
export class FlatHands {
  private readonly lying = [new Lying(), new Lying()];
  private readonly palms = new Map<string, Worst>();
  private readonly tips = new Map<string, Worst>();
  private readonly faults = new Map<string, string>();
  private readonly at = new Vec3();
  private frames = 0;

  read(tv: TavernKeeper, keeper: Keeper, doing: string): void {
    const body = tv.body(), room = keeper.root.parent!;
    keeper.handBones.forEach((hand, side) => {
      const goal = side === 0 ? body.left : body.right, lies = this.lying[side];
      const palm = hand.vis.localToWorld(this.at.copy(PALM));
      const landed = !!goal?.flat && palm.distanceTo(goal.at) < LANDS.near && this.lowGoal(room, goal.at);
      lies.frames = landed ? lies.frames + 1 : 0;
      if (!landed) lies.past = 0;
      if (lies.frames < LANDS.frames) return;
      this.frames++;
      this.readLying(room, hand, side === 0 ? 'left' : 'right', lies, doing);
    });
  }

  /** whether a goal lies on a top, not over it (a hand on its way down to one, or up from it) */
  private lowGoal(room: Node, goal: Vec3): boolean {
    const at = room.worldToLocal(this.at.copy(goal));
    return at.y - topAt(at) < LANDS.low;
  }

  private readLying(room: Node, hand: Keeper['handBones'][number], name: string, lies: Lying, doing: string): void {
    const tips = hand.f.map(finger =>
      this.over(room, finger.j[finger.j.length - 1], finger.len[finger.j.length - 1], finger.r)
    );
    room.worldToLocal(hand.vis.localToWorld(this.at.copy(PALM)));
    const palm = this.at.y - topAt(this.at);
    // (a finger past the top's edge has nothing under it)
    if (![...tips, palm].every(Number.isFinite)) return;
    const nearest = Math.min(...tips), where = `${name} hand, ${doing}`;
    const said = () => `${where}: its palm ${(palm * 100).toFixed(1)} cm over it, its fingertips `
      + tips.map((off) => (off * 100).toFixed(1)).join(', ');
    this.keep(this.palms, where, palm, said);
    this.keep(this.tips, where, nearest, said);
    if (lies.lasted(palm > FLAT_OFF_MOST.palm || nearest > FLAT_OFF_MOST.tips)) this.faults.set(where, said());
  }

  /** how far the skin round a point `along` a joint's bone, `r` thick, is over what lies under it (m) */
  private over(room: Node, joint: Node, along: number, r: number): number {
    room.worldToLocal(joint.localToWorld(this.at.set(0, -along, 0)));
    return this.at.y - r - topAt(this.at);
  }

  private keep(worsts: Map<string, Worst>, where: string, value: number, said: () => string): void {
    if (!worsts.has(where)) worsts.set(where, new Worst());
    worsts.get(where)!.see(value, said);
  }

  problems(): string[] {
    return [...this.faults.values()].map((said) => `his hand laid flat hangs over the top: ${said}`);
  }

  said(): string {
    const worst = (worsts: Map<string, Worst>) => [...worsts.values()].sort((a, b) => b.value - a.value)[0];
    const palm = worst(this.palms), tips = worst(this.tips);
    if (!palm || !tips) return 'his hands laid flat: none';
    return (
      `his hands laid flat (${this.frames} frames): the palm at most ${
        (palm.value * 100).toFixed(1)
      } cm over the top (${
        palm.at
      }); ` +
      `the nearest fingertip ${(tips.value * 100).toFixed(1)} cm (${tips.at})`
    );
  }
}
