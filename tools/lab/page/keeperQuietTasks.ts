// What `lab tavern` reads of the keeper's quiet tasks (Kenneth's notes on him): the bottles tidied with one hand (his
// hands never crossed before him, his other at his side: "not both hands... his hands are crossed, and they are doing
// some weird motions"), his rag at a real bottle's side as he wipes (#960: wiped at set points along the shelf, they
// moved with where he stood, not with the bottles); and his quiet tasks each seen in
// his day (the bottles looked over, the mugs counted, the
// counter's shelf checked, the plates studied). And their moments as the player sees them (`quietTaskLooks`, `lab
// tavern --looks --moments quiet`).
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Keeper } from '../../../src/entities/models/keeper';
import { TASK } from '../../../src/data/tavern';
import { stand, viewAs } from './houses';
import { Worst } from './keeperKit';

/** the quiet tasks' steps, each of which his day must show (task: its step) */
export const QUIET: Readonly<Record<string, string>> = {
  lookBottles: 'look over bottles', count: 'count mugs', checkStock: 'check stock', plates: 'study plates',
};
/** tidying the bottles: his left hand at least this far to his left of his right (m across him: crossed, it was to the
 *  right of it), and no higher over his hips than this (m: at his side, it hangs about at them) */
export const BOTTLE_HANDS_APART = 0.08, BOTTLE_FREE_HAND_MOST = 0.15;
/** tidying the bottles, his rag's place in his fist off a front-row bottle's glass (m: from its axis across, less its
 *  widest radius; wiped, 2.3 cm out), the nearest and furthest it counts as at its side, and the least share of his
 *  frames it must be there (going from one bottle to the next it's off the shelf a while); and the furthest into any
 *  bottle's glass it may go (m) */
export const BOTTLE_RAG_NEAREST = -0.02,
  BOTTLE_RAG_FURTHEST = 0.05,
  BOTTLE_RAG_SHARE = 0.5,
  BOTTLE_RAG_INTO_MOST = 0.02;
/** how far over a bottle's top his fist may be to wipe it still (m: its bunch hangs 13 to 16 cm under his fist) */
const OVER_TOP = 0.06;
/** how long a hand eases from one hold to the next (s: keeper.ts `ARM_BLEND`) */
const HOLD_BLEND = 0.7;
const RATE = 60;
/** the frames of tidying the bottles that make one seen out */
const TIDIED = TASK.bottles * RATE * 0.9;

/** What every frame of his day must keep of his quiet tasks: the bottles tidied with one hand, each task seen. */
export class QuietTasksWatch {
  private readonly hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  private readonly v = new Vec3();
  private stepWas = '';
  private stepFor = 0;
  /** frames read tidying the bottles (after each hold's blend), the least his hands were apart across him, his free
   *  hand's most over his hips */
  bottleFrames = 0;
  readonly crossed = new Worst();
  readonly freeHand = new Worst();
  /** frames read tidying the bottles with his rag at a front-row bottle's
   * side, and the most it went into one's glass */
  ragAtBottle = 0;
  readonly ragInto = new Worst();
  private shelf: ReturnType<TavernKeeper['shelfBottles']> | null = null;
  private readonly rag = new Vec3();
  /** frames seen of each quiet task's step */
  readonly quiet = new Map<string, number>();

  read(tv: TavernKeeper, keeper: Keeper, doing: string): void {
    const step = tv.doing().step;
    this.stepFor = step === this.stepWas ? this.stepFor + 1 / RATE : 0;
    this.stepWas = step;
    for (const name of Object.values(QUIET)) if (step === name) this.quiet.set(name, (this.quiet.get(name) ?? 0) + 1);
    if (step !== 'tidy bottles' || this.stepFor <= HOLD_BLEND) return;
    this.bottleFrames++;
    keeper.hands(this.hands);
    // (across him: his left as `ahead` has it, +cos, -sin of his facing)
    const yaw = keeper.root.rotation.y;
    const across = (p: Vec3) => p.x * Math.cos(yaw) - p.z * Math.sin(yaw);
    const apart = across(this.hands[0]) - across(this.hands[1]);
    this.crossed.see(-apart, () => `his hands ${(apart * 100).toFixed(1)} cm apart across him, ${doing}`);
    const up = this.hands[0].y - keeper.joints.hips.getWorldPosition(this.v).y;
    this.freeHand.see(up, () => `his free hand ${(up * 100).toFixed(0)} cm over his hips, ${doing}`);
    // (his rag against the bottles as the dressing placed them: the nearest front-row bottle's glass across, and the
    // furthest into any bottle's, each where his fist is between its foot and over its top)
    this.shelf ??= tv.shelfBottles();
    keeper.rag.getWorldPosition(this.rag);
    let nearest = Infinity, into = -Infinity, intoSaid = '';
    for (const one of this.shelf) {
      if (this.rag.y < one.at.y || this.rag.y > one.at.y + one.high + OVER_TOP) continue;
      const off = Math.hypot(this.rag.x - one.at.x, this.rag.z - one.at.z) - one.radius;
      if (!one.back && one.shelf === 0) nearest = Math.min(nearest, off);
      if (this.rag.y <= one.at.y + one.high && -off > into) {
        into = -off;
        intoSaid = `${one.back ? 'back' : 'front'}-row bottle of shelf ${one.shelf} at ${one.at.z.toFixed(2)}`;
      }
    }
    if (nearest >= BOTTLE_RAG_NEAREST && nearest <= BOTTLE_RAG_FURTHEST) this.ragAtBottle++;
    if (intoSaid) this.ragInto.see(into, () => `his rag ${(into * 100).toFixed(1)} cm into a ${intoSaid}, ${doing}`);
  }

  /** the share of his frames tidying the bottles that his rag was at a bottle's side, said */
  private ragAtShare(): string {
    return this.bottleFrames ? `${(this.ragAtBottle / this.bottleFrames * 100).toFixed(0)}%` : '-';
  }

  problems(): string[] {
    const out: string[] = [];
    if (!this.bottleFrames) out.push('quiet tasks: his bottles were never read tidied');
    if (-this.crossed.value < BOTTLE_HANDS_APART)
      out.push(`quiet tasks: his hands crossed tidying the bottles: ${this.crossed.at}`);
    if (this.freeHand.value > BOTTLE_FREE_HAND_MOST)
      out.push(`quiet tasks: both his hands on the bottles: ${this.freeHand.at}`);
    // (of a tidying seen out: broken off as it began, his rag had been at a bottle for few of its frames)
    if (this.bottleFrames >= TIDIED && this.ragAtBottle / this.bottleFrames < BOTTLE_RAG_SHARE) {
      out.push(
        `quiet tasks: his rag at a bottle's side ${this.ragAtShare()} of his ${
          this.bottleFrames
        } frames tidying them (at least ` +
          `${(BOTTLE_RAG_SHARE * 100).toFixed(0)}%)`
      );
    }
    if (this.ragInto.value > BOTTLE_RAG_INTO_MOST)
      out.push(`quiet tasks: his rag went into a bottle: ${this.ragInto.at}`);
    // (each quiet task's own frames are judged in `quietTaskLooks`, where each is set: a day the lab watches ends
    // before the last of them comes round)
    return out;
  }

  said(): string {
    const cm = (w: Worst, sign = 1) => (w.value === -Infinity ? '-' : `${(sign * w.value * 100).toFixed(0)} cm`);
    return (
      `quiet tasks: tidying the bottles (${this.bottleFrames} frames) his hands at least ${
        cm(this.crossed, -1)
      } apart ` +
      `across him, his free hand at most ${cm(this.freeHand)} over his hips, his rag at a bottle's side ` +
      `${this.ragAtShare()} of them and at most ${cm(this.ragInto)} into one; his quiet tasks seen ` +
      Object.values(QUIET)
        .map(name => `${name} ${((this.quiet.get(name) ?? 0) / RATE).toFixed(1)} s`)
        .join(', ')
    );
  }
}

/** a strip's frames: one every `EVERY` frames, `MOST` of them */
const EVERY = 30, MOST = 10;

/** The quiet tasks' moments as the player sees them: a strip of each quiet task and of the bottles tidied, close in the
 *  room's light from beside and behind him, the hero by the door. */
export async function quietTaskLooks(
  lab: Lab,
  tv: TavernKeeper,
  keeper: Keeper
): Promise<{ moments: Pictured[]; problems: string[] }> {
  const moments: Pictured[] = [],
    problems: string[] = [];
  const tasks: [string, string, string][] = [
    ['bottles', 'tidy bottles', 'tidying the bottles: one hand, his rag down a bottle\'s side, then the next'],
    ['lookBottles', QUIET.lookBottles, 'looking over the bottles, one straightened on the way'],
    ['count', QUIET.count, 'counting the clean mugs by eye, a nod for each'],
    ['checkStock', QUIET.checkStock, 'checking the shelf under the back counter for what\'s missing'],
    ['plates', QUIET.plates, 'studying the plates on their shelf'],
  ];
  await stand(lab, [0.3, 2.9], Math.PI / 2);
  await viewAs(lab, 'top');
  for (const [task, step, note] of tasks) {
    tv.setTask(task);
    let on = 0;
    for (let f = 0; f < 3000 && on < 1; f++) {
      await lab.step(1);
      if (tv.doing().step === step) on++;
    }
    if (!on) {
      problems.push(`quiet tasks: ${step} never came (${tv.doing().job}: ${tv.doing().step})`);
      continue;
    }
    const tiles: Tile[] = [];
    for (let f = 0; f < EVERY * MOST && tiles.length < MOST * 2; f++) {
      if (tv.doing().step !== step) break;
      if (f % EVERY === 0) tiles.push(...frameOf(lab, keeper, `${(f / RATE).toFixed(1)} s`));
      await lab.step(1);
    }
    moments.push({
      label: `52-${task}`,
      tiles,
      notes: [
        `${note}: a frame every ${(EVERY / RATE).toFixed(1)} s, from behind his ` +
          "right shoulder and from his left, in the room's light",
      ],
    });
  }
  return { moments, problems };
}

/** a strip's frame of him: from behind his right shoulder and from his left, his whole upper body, the hero hidden */
function frameOf(lab: Lab, keeper: Keeper, when: string): Tile[] {
  const at = keeper.joints.chest.getWorldPosition(new Vec3());
  const facing = G.player.facing;
  G.player.facing = keeper.root.rotation.y;
  lab.model.root.visible = false;
  const tiles = lab
    .capture(['back', 'left'], { at, distance: 2.2 })
    .map(tile => ({ ...tile, view: `${when} ${tile.view}` }));
  lab.model.root.visible = true;
  G.player.facing = facing;
  return tiles;
}
