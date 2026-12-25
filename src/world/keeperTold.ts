// Bertram's body told by the host to the partners in the tavern (world/tavernKeeper.ts): what each hand goes to and
// holds, so every screen sees the same broom swept, the same table wiped and the same tap pulled, not only where he
// stands. A hold he walks with (a mug, his broom or his poker carried) is told by its name and made again on the
// partner's own walk; a reach by its place in the room.
import { Node, Quat, Vec3 } from '../engine/api/index.ts';
import type { HandGoal } from '../entities/models/keeper';

/** What he may have in a hand, by the name it's told by. */
export type Held = 'mug' | 'broom' | 'poker' | 'rag';
/** One hand's goal as told: a carry's name, or a reach (`a` its place in the room, m). */
export type ToldHand = Held | { a: number[]; [part: string]: unknown };
/** Bertram as told (`tv`'s `k`): where he is (x, z, the way he faces, his speed) and how he leans; the mug in his hand
 *  (-1 none), and his broom (1) or poker (2) with it; his hands; what he looks at; the top he wipes and where; how far
 *  down his broom he holds it; the ale running; the mug drawn across the bar; how stirred his tub is */
export interface KeeperFrame {
  me: number[]; b: number[]; h: [mug: number, tool: number];
  L?: ToldHand; R?: ToldHand; look?: number[]; pad?: [top: number, x: number, z: number];
  grip?: number; ale?: string; draw?: [id: number, x: number, z: number]; stir?: 1;
}

/** the parts told as they are, by the letter each is told by (a flag 1, a number) */
const PLAIN = {
  r: 'r', w: 'below', g: 'grip', o: 'open', y: 'onWay', e: 'elbowLow', u: 'elbowOut', c: 'cup', i: 'spin', k: 'hooked', s: 'swings', n: 'comesDown', v: 'levelMug',
} as const satisfies Record<string, keyof HandGoal>;
/** and the ways a thing or a palm points */
const WAYS = { d: 'dir', f: 'flat' } as const;

const round = (v: number) => Math.round(v * 1000) / 1000;
const turn = new Quat(), back = new Quat();

export class KeeperTold {
  /** `g` his room; `things` what he may hold; `carry` how he walks with each */
  constructor(private readonly g: Node, private readonly things: (name: Held) => Node | undefined, private readonly carry: Partial<Record<Held, () => HandGoal>>) {}

  private readonly inRoom = (at: Vec3) => this.g.worldToLocal(at.clone()).toArray().map(round);
  private readonly inWorld = ([x, y, z]: number[]) => this.g.localToWorld(new Vec3(x, y, z));

  hand(goal: HandGoal | null): ToldHand | undefined {
    if (!goal) return undefined;
    const held = goal.held && (['mug', 'broom', 'poker', 'rag'] as const).find((name) => this.things(name) === goal.held);
    if (goal.carried) return held;
    const told: ToldHand = { a: this.inRoom(goal.at) };
    if (held) told.h = held;
    for (const [as, part] of Object.entries(PLAIN)) {
      const value = goal[part];
      if (value) told[as] = typeof value === 'number' ? round(value) : 1;
    }
    this.g.getWorldQuaternion(turn).invert();
    for (const [as, part] of Object.entries(WAYS)) {
      const way = goal[part];
      if (way) told[as] = way.clone().applyQuaternion(turn).toArray().map(round);
    }
    if (goal.on) told.b = round(goal.on.along);
    if (goal.floor) {
      const { reach, level, touch } = goal.floor;
      told.l = [round(reach), round(this.g.worldToLocal(new Vec3(0, level, 0)).y), touch ? 1 : 0];
    }
    if (goal.stands) told.q = turn.multiply(goal.stands).toArray().map(round);
    return told;
  }

  /** The hand's goal as it was told, on from the last shown (`was`) by `share` of the way. */
  goal(told: ToldHand | undefined, was: HandGoal | null, share: number): HandGoal | null {
    if (!told) return null;
    if (typeof told === 'string') return this.carry[told]?.() ?? null;
    const goal: HandGoal = { at: this.inWorld(told.a) };
    if (typeof told.h === 'string') goal.held = this.things(told.h as Held);
    for (const [as, part] of Object.entries(PLAIN)) if (told[as] !== undefined) Object.assign(goal, { [part]: FLAGS.has(part) ? true : told[as] });
    this.g.getWorldQuaternion(back);
    for (const [as, part] of Object.entries(WAYS)) {
      const way = told[as] as [number, number, number] | undefined;
      if (way) goal[part] = new Vec3(...way).applyQuaternion(back);
    }
    const broom = this.things('broom');
    if (typeof told.b === 'number' && broom) goal.on = { thing: broom, along: told.b };
    if (Array.isArray(told.l)) {
      const [reach, level, touch] = told.l as number[];
      goal.floor = { reach, level: this.g.localToWorld(new Vec3(0, level, 0)).y, touch: !!touch };
    }
    if (Array.isArray(told.q)) goal.stands = back.clone().multiply(new Quat(...told.q as [number, number, number, number]));
    // (told ten times a second: carried on from where it was between two tellings)
    if (was && !was.carried && was.held === goal.held && !!was.flat === !!goal.flat) {
      goal.at.lerpVectors(was.at, goal.at, share);
      if (was.dir && goal.dir) goal.dir.lerpVectors(was.dir, goal.dir, share).normalize();
    }
    return goal;
  }
}
const FLAGS = new Set<string>(['grip', 'open', 'elbowLow', 'cup', 'hooked', 'swings', 'comesDown', 'levelMug']);
