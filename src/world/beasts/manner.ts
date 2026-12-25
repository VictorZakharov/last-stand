// How an animal goes from one thing to the next: every hold of it eased in and out on a spring, never at one speed and
// then stopped; a dog or a cat sits before it lies and as it gets up, and none walks off till it's on its feet.
import type { AnimalKind, Rest } from '../../data/villageAnimals';
import type { Pose } from '../animals';

/** A value drawn after another with no jolt: quick to follow in some `time` (s), and slowing as it gets there. */
export class Eased {
  private speed = 0;
  constructor(public is = 0) {}
  to(goal: number, time: number, dt: number): number {
    const w = 2 / time, k = w * dt, fade = 1 / (1 + k + 0.48 * k * k + 0.235 * k ** 3), off = this.is - goal, push = (this.speed + w * off) * dt;
    this.speed = (this.speed - w * push) * fade;
    this.is = goal + (off + push) * fade;
    return this.is;
  }
}

/** how long it takes to get to its pace, to a trot (by way of a walk: off at once, its feet were left behind it), to
 *  slow as it gets there (as slow to as it set off, it was still at its walk where it stopped dead), and to turn onto
 *  its way (s) */
export const SETS_OFF = 0.62, TROTS_OFF = 1.5, SLOWS = 0.18, TURNS = 0.32;

/** What it's about: what it does stood still (null as it goes), where it looks (rad), how fast its tail goes, and for a
 *  hen how far down she is in her peck (0 to 1); `rubs`: it leans on a leg beside it as it goes by (1 to its right, -1). */
export interface Wants { does: Rest | null; look: number; wag: number; pecks?: number; rubs?: number }

const HELD = ['sit', 'lie', 'wash', 'stretch', 'dig', 'feed', 'look', 'wag', 'walk', 'rubs'] as const;
/** how long each takes to follow (s) */
const TIME = { sit: 0.42, lie: 0.55, wash: 0.4, stretch: 0.5, dig: 0.3, feed: 0.5, look: 0.26, wag: 0.4, walk: 0.16, rubs: 0.3 } as const;

export class Manner {
  private readonly held = Object.fromEntries(HELD.map((key) => [key, new Eased()])) as Record<typeof HELD[number], Eased>;
  constructor(private readonly kind: AnimalKind) {}

  /** Whether it's up on its feet, to walk off. */
  up(pose: Pose): boolean { return Math.max(pose.sit, pose.lie, pose.wash ?? 0, pose.stretch ?? 0) < 0.08; }

  /** `pose` brought `dt` nearer to what it's about. */
  ease(pose: Pose, { does, look, wag, pecks, rubs }: Wants, walks: boolean, dt: number): void {
    const sits = this.kind === 'cat' || this.kind === 'dog', to = (key: typeof HELD[number], goal: number, time: number = TIME[key]): void => { pose[key] = this.held[key].to(goal, time, dt); };
    // (down by way of sitting, and up by way of it)
    const lies = does === 'lie' && (!sits || pose.sit > 0.8);
    to('lie', lies ? 1 : 0);
    to('sit', does === 'sit' || does === 'wash' || (sits && (does === 'lie' || pose.lie > 0.12)) ? 1 : 0);
    to('wash', does === 'wash' && pose.sit > 0.7 ? 1 : 0);
    to('stretch', does === 'stretch' ? 1 : 0);
    to('dig', does === 'feed' ? 1 : 0);
    to('feed', does === 'feed' || does === 'drink' ? pecks ?? 1 : 0, this.kind === 'hen' || this.kind === 'rooster' ? 0.09 : TIME.feed);
    to('look', look);
    to('wag', wag);
    to('walk', walks ? 1 : 0);
    to('rubs', rubs ?? 0);
  }
}

/** Where it looks as it stands about: at one thing a while, then at another (rad), as `seed` has it. */
export function glance(t: number, seed: number): number {
  const k = Math.floor(t / 2.3 + seed), one = Math.sin(k * 12.9898 + seed * 7.1) * 43758.5453, share = one - Math.floor(one);
  return share < 0.3 ? 0 : (share - 0.65) * 1.9;
}
