// What led up to the keeper's worst moment, for `lab tavern`: the work he was at over the last seconds, each with how
// long ago it began, and his hands over the last frames, each with its goal, that goal's kind and whether his rag was
// in his hand. A jump said by its place alone was staged headless again and again with another way into it, and never
// came (#1689).
import type { Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';

/** how many of his last jobs' steps are kept, and how many frames of his hands */
const STEPS_KEPT = 14, FRAMES_KEPT = 24;
/** how much of a fault's words name it */
const NAMED = 90;

/** A place in centimetres, in the room */
const cmOf = (keeper: Keeper, at: Vec3) => keeper.root.parent!.worldToLocal(at.clone()).toArray()
  .map((v) => (v * 100).toFixed(0)).join(',');

/** The last of his work and his hands, frame by frame. */
export class KeeperTrail {
  private readonly steps: { name: string; from: number; at: string }[] = [];
  private readonly frames: string[] = [];
  private frame = 0;
  /** how many faults each reader had found, and what led up to each */
  private readonly seen: number[] = [];
  readonly faults: string[] = [];

  /** A frame of him: `hands` where his hands are in the world. */
  read(keeper: Keeper, tv: TavernKeeper, hands: readonly [Vec3, Vec3]): void {
    this.frame++;
    const { job, step } = tv.doing(), name = `${job}:${step}`, root = keeper.root.position;
    if (this.steps.at(-1)?.name !== name) {
      this.steps.push({ name, from: this.frame, at: `${root.x.toFixed(2)},${root.z.toFixed(2)}` });
      if (this.steps.length > STEPS_KEPT) this.steps.shift();
    }
    const body = tv.body();
    const said = (['left', 'right'] as const).map((side, i) => {
      const goal = body?.[side];
      if (!goal) return `${side} ${cmOf(keeper, hands[i])} free`;
      const kind = goal.flat ? 'flat' : goal.held ? 'held' : goal.grip ? 'grip' : goal.cup ? 'cup' : 'open';
      return `${side} ${cmOf(keeper, hands[i])} to ${goal.carried ? 'carried' : cmOf(keeper, goal.at)} ${kind}`;
    });
    this.frames.push(
      `[${this.frame} z${(root.z * 100).toFixed(0)} f${keeper.root.rotation.y.toFixed(2)} ${said.join(', ')}, ` +
        `rag ${keeper.ragTucked ? 'at his belt' : 'in hand'}]`
    );
    if (this.frames.length > FRAMES_KEPT) this.frames.shift();
  }

  /** Said for each fault not seen before, as it comes: `found`, what each of the watch's readers has found so far. */
  see(found: readonly (readonly string[])[]): void {
    found.forEach((problems, i) => {
      if (problems.length <= (this.seen[i] ?? 0)) return;
      this.seen[i] = problems.length;
      this.faults.push(`what led up to "${problems.at(-1)!.slice(0, NAMED)}": ${this.said()}`);
    });
  }

  /** What led up to now. */
  said(): string {
    const steps = this.steps.map(({ name, from, at }) => `${name} ${this.frame - from} frames ago at ${at}`);
    return `${steps.join(' > ')}\n    ${this.frames.join('\n    ')}`;
  }
}
