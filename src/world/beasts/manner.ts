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
export interface Wants { does: Rest | null; look: number; wag: number; pecks?: number; rubs?: number;
  /** one of a flock: whether it grazes on as it goes, chews, and listens at what it looks at */
  herd?: { creeps: boolean; chews: boolean; harks: boolean } }

const HELD = ['sit', 'lie', 'wash', 'stretch', 'dig', 'feed', 'look', 'wag', 'walk', 'rubs', 'chew', 'hark'] as const;
/** how long each takes to follow (s) */
const TIME = { sit: 0.42, lie: 0.55, wash: 0.4, stretch: 0.5, dig: 0.3, feed: 0.5, look: 0.26, wag: 0.4, walk: 0.16, rubs: 0.3, chew: 0.7, hark: 0.3 } as const;
/** how long a sheep or a cow takes to lie down or get up, on to its knees and its haunches after, and to lower or lift its
 *  head (s) */
const HEAVY = { sheep: { lie: 3, head: 0.7 }, cow: { lie: 5.2, head: 1.1 } } as const;

export class Manner {
  private readonly held = Object.fromEntries(HELD.map((key) => [key, new Eased()])) as Record<typeof HELD[number], Eased>;
  /** how far down to lie a sheep or a cow is, at an even pace, and how long since it got up (s) */
  private down = 0;
  private risen = 9;
  constructor(private readonly kind: AnimalKind) {}

  /** Whether it's up on its feet, to walk off. */
  up(pose: Pose): boolean { return Math.max(pose.sit, pose.lie, pose.wash ?? 0, pose.stretch ?? 0) < 0.08; }

  /** `pose` brought `dt` nearer to what it's about. */
  ease(pose: Pose, { does, look, wag, pecks, rubs, herd }: Wants, walks: boolean, dt: number): void {
    const sits = this.kind === 'cat' || this.kind === 'dog', to = (key: typeof HELD[number], goal: number, time: number = TIME[key]): void => { pose[key] = this.held[key].to(goal, time, dt); };
    // (down by way of sitting, and up by way of it)
    const lies = does === 'lie' && (!sits || pose.sit > 0.8);
    if (!herd) to('lie', lies ? 1 : 0);
    to('sit', does === 'sit' || does === 'wash' || (sits && (does === 'lie' || pose.lie > 0.12)) ? 1 : 0);
    to('wash', does === 'wash' && pose.sit > 0.7 ? 1 : 0);
    to('stretch', does === 'stretch' ? 1 : 0);
    to('dig', does === 'feed' ? 1 : 0);
    if (!herd) to('feed', does === 'feed' || does === 'drink' ? pecks ?? 1 : 0, this.kind === 'hen' || this.kind === 'rooster' ? 0.09 : TIME.feed);
    to('look', look);
    to('wag', wag);
    to('walk', walks ? 1 : 0);
    to('rubs', rubs ?? 0);
    if (herd) this.heavily(pose, does, herd, dt);
  }

  /** What's a sheep's or a cow's own: its weight let down a part at a time, the cud, and a good shake once it's up. */
  private heavily(pose: Pose, does: Rest | null, herd: Wants['herd'], dt: number): void {
    const { lie, head } = HEAVY[this.kind as keyof typeof HEAVY], was = this.down;
    this.down = Math.max(0, Math.min(1, was + (does === 'lie' ? dt : -dt) / lie));
    this.risen = this.down > 0 ? (was > this.down ? 0 : 9) : this.risen + dt;
    pose.lie = inTwo(this.down);
    pose.feed = this.held.feed.to(does === 'feed' || does === 'drink' || herd?.creeps ? 1 : 0, head, dt);
    pose.chew = this.held.chew.to(herd?.chews && (this.down === 1 || this.down === 0) ? 1 : 0, TIME.chew, dt);
    pose.hark = this.held.hark.to(herd?.harks ? 1 : 0, TIME.hark, dt);
    const since = this.risen - 0.25;
    pose.shake = since > 0 && since < 1.3 ? Math.sin(since / 1.3 * Math.PI) ** 0.6 : 0;
  }
}

/** From 0 to 1 by way of a rest half way. */
export const inTwo = (k: number): number => { const half = (u: number): number => u * u * (3 - 2 * u); return k < 0.5 ? half(k * 2) / 2 : 0.5 + half(k * 2 - 1) / 2; };

/** Where it looks as it stands about: at one thing a while, then at another (rad), as `seed` has it. */
export function glance(t: number, seed: number): number {
  const k = Math.floor(t / 2.3 + seed), one = Math.sin(k * 12.9898 + seed * 7.1) * 43758.5453, share = one - Math.floor(one);
  return share < 0.3 ? 0 : (share - 0.65) * 1.9;
}
