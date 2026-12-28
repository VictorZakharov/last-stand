// The bare-handed skills played one after another at a pack of husks, filmed as the weapons' strikes are: a punch,
// one charged to the full, Rampage, Wrath's hook, slam and quake, Pounce and Bloodrush. Each must hurt somebody.
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { viewMode } from '../../../src/core/renderer';
import { floatersSaying } from '../../../src/ui/floaters';
import type { SkillKey } from '../../../src/types';
import { bindKnown, onFoe, pressing } from './cast';
import type { Frame, Lab } from './lab';

interface Turn {
  what: string;
  skill: string;
  /** what it's pressed by */
  key: SkillKey;
  /** when its button goes down and for how long (60ths of a second) */
  at: number;
  held: number;
  /** the Frenzy he has as he begins it */
  frenzy: number;
  /** how far off the pack stands (m), and how far to his right of straight ahead: a punch goes where the crosshair
   *  is, beside him over the shoulder, and between two of them it met neither */
  off: number;
  right?: number;
  /** one more stands between, this far off (m): leapt over, it's behind him as he lands */
  between?: number;
  /** a Brute and a boss stand with the pack, each busy at something */
  big?: boolean;
}

/** how far to his right the crosshair falls at a punch's reach (m) */
const UNDER_CROSSHAIR = 0.6;

/** how long a leap or a charge is aimed before it's let go (frames): its preview seen */
const AIMING = 45;

/** two scenes, so each films in a minute. (Pounce waits for those Rampage knocked down to be up again: they rose as he
 * landed) */
const SCENES = {
  fists: [
    { what: 'a punch', skill: 'savageFists', key: 'mouse0', at: 70, held: 4, frenzy: 0, off: 1.15,
      right: UNDER_CROSSHAIR },
    { what: 'a charged punch', skill: 'savageFists', key: 'mouse0', at: 110, held: 126, frenzy: 0, off: 1.15,
      right: UNDER_CROSSHAIR },
    { what: 'Rampage', skill: 'rampage', key: 'mouse2', at: 370, held: 110, frenzy: 4, off: 1.15,
      right: UNDER_CROSSHAIR },
    { what: 'Pounce', skill: 'pounce', key: '1', at: 640, held: AIMING, frenzy: 0, off: 5 },
    { what: 'Bloodrush', skill: 'bloodrush', key: '2', at: 790, held: AIMING, frenzy: 0, off: 4 },
  ],
  wrath: [
    { what: 'a hook', skill: 'wrath', key: '3', at: 70, held: 4, frenzy: 3, off: 1.5 },
    { what: 'a slam', skill: 'wrath', key: '3', at: 170, held: 4, frenzy: 6, off: 1.7 },
    { what: 'a quake', skill: 'wrath', key: '3', at: 300, held: 4, frenzy: 12, off: 1.7 },
  ],
  // (pressed once they have risen: none is leapt at while it still does)
  pounce: [{ what: 'Pounce', skill: 'pounce', key: '1', at: 90, held: AIMING, frenzy: 0, off: 13, between: 8 }],
  pounceBig: [
    { what: 'Pounce', skill: 'pounce', key: '1', at: 90, held: AIMING, frenzy: 0, off: 13, between: 8, big: true },
  ],
  crescent: [{ what: 'Thunder Crescent', skill: 'crescent', key: 'mouse2', at: 50, held: 4, frenzy: 0, off: 5 }],
  rush: [{ what: 'Bull Rush', skill: 'bullRush', key: '2', at: 50, held: AIMING, frenzy: 0, off: 4 }],
  bellow: [{ what: 'Iron Bellow', skill: 'ironBellow', key: '4', at: 50, held: 4, frenzy: 0, off: 2.2 }],
} satisfies Record<string, Turn[]>;
/** the scenes played with the weapon the take names in his hands */
const ARMED: readonly string[] = ['crescent', 'rush', 'bellow'];
/** A scene of the bare hands by its name. */
export type FistScene = keyof typeof SCENES;
/** Whether a take's scene is one of them. */
export const isFistScene = (scene: string): scene is FistScene => scene in SCENES;
/** Whether a scene is played armed. */
export const isArmedScene = (scene: string): boolean => ARMED.includes(scene);
/** the frames of a scene, and how long before each turn the pack is stood up again */
const AFTER = 130;
/** How long a scene runs (frames). */
export const fistsLength = (scene: FistScene): number => SCENES[scene].at(-1)!.at + AFTER;
const READIED = 26;
/** where each husk stands from the first: ahead of it and to his left (m) */
const PACK = [[0, 0], [0.2, 1], [0.2, -1]] as const;
/** and where the Brute and the boss do */
const BIG = [['brute', 0.8, 2.6], ['colossus', 2.2, -2.2]] as const;

/** what they are busy at: an action of the lab's own, longer than the scene */
const BUSY = 'lab busy';

/** The bare hands' skills cast in turn at three husks, and whom each hurt. */
export class FistShow {
  private readonly husks: Enemy[];
  private readonly turns: readonly Turn[];
  private readonly home: Vec3;
  /** the Brute and the boss, what each was busy at broken off or not, and the longest each was stunned (s) */
  private readonly big: { foe: Enemy; ahead: number; aside: number; busy: boolean; stunned: number }[] = [];
  private readonly hurt = new Map<string, Set<Enemy>>();
  private readonly life = new Map<Enemy, number>();
  /** those knocked off their feet */
  private readonly fell = new Set<Enemy>();
  /** whether the word over a foe whose action was broken off was shown */
  private told = false;
  /** the frames a blow of Rampage's hurt somebody */
  private readonly landed = new Set<number>();
  private readonly off = new Map<Enemy, { near: number; far: number; reeled: number }>();

  constructor(lab: Lab, private readonly hero: Player, first: Enemy, scene: FistScene,
    private readonly ways: { forward: Vec3; left: Vec3 }) {
    this.turns = SCENES[scene];
    this.home = hero.pos.clone();
    const facing = Math.atan2(-ways.forward.x, -ways.forward.z);
    this.husks = [first, ...PACK.slice(1).map(() => lab.spawnFoe('husk', first.pos.clone(), { facing }))];
    if (this.turns.some(({ between }) => between)) {
      this.husks.push(lab.spawnFoe('husk', first.pos.clone(), { facing }));
    }
    if (this.turns.some(({ big }) => big)) {
      for (const [type, ahead, aside] of BIG) {
        const foe = lab.spawnFoe(type, first.pos.clone(), { facing });
        this.big.push({ foe, ahead, aside, busy: true, stunned: 0 });
      }
    }
    for (const husk of this.husks) husk.life = 1e6;
  }

  /** What's held at `t`: the pack stood up and the skill bound before its turn. */
  input(t: number, aim: Vec3): Frame {
    const turn = this.turns.find(({ at }) => t === at - READIED);
    if (turn) this.ready(turn);
    this.holdOff(t);
    const now = this.turns.find(({ at, held }) => t >= at && t < at + held);
    // (a leap's foe is aimed at by the crosshair, over the shoulder: the pointer alone left it on the one between)
    const leaps = this.turns.some(({ between }) => between) && !this.hurt.size;
    const sighted = leaps ? onFoe(this.husks[0], aim.clone(), viewMode()) : { aim };
    return now ? { ...pressing(now.key, sighted.aim!, true), ...sighted } : sighted;
  }

  /** The pack kept where it stood till its turn's first blow: left to walk, it was inside him by the end of a charge,
   *  and hid every fist from the camera behind him. */
  private holdOff(t: number): void {
    const turn = this.turns.findLast(({ at }) => t > at - READIED);
    if (turn && !this.hurt.has(turn.what)) this.stand(turn);
  }

  read(t: number): void {
    const turn = this.turns.findLast(({ at }) => t >= at);
    this.told ||= floatersSaying().some((said) => said.startsWith('Interrupted'));
    for (const big of this.big) {
      big.busy = big.foe.action?.name === BUSY;
      big.stunned = Math.max(big.stunned, big.foe.dazed);
      if (big.foe.felled) this.fell.add(big.foe);
    }
    for (const husk of this.husks) {
      if (turn?.what === 'Rampage' && t < turn.at + turn.held && this.hurt.has(turn.what)) this.measure(husk);
      if (husk.felled) this.fell.add(husk);
      const before = this.life.get(husk);
      this.life.set(husk, husk.life);
      if (!turn || before === undefined || husk.life >= before) continue;
      const hurt = this.hurt.get(turn.what) ?? new Set<Enemy>();
      this.hurt.set(turn.what, hurt.add(husk));
      if (turn.what === 'Rampage') this.landed.add(t);
    }
  }

  private measure(husk: Enemy): void {
    const away = husk.pos.distanceTo(this.hero.pos);
    const was = this.off.get(husk) ?? { near: away, far: away, reeled: 0 };
    this.off.set(husk, {
      near: Math.min(was.near, away),
      far: Math.max(was.far, away),
      reeled: was.reeled + (husk.dazed > 0 ? 1 : 0),
    });
  }

  /** How far each foe of Rampage's stood from him at its nearest and its furthest (m), and for how long it reeled (s).
   * */
  private driven(): string {
    const said = this.husks.map((husk) => {
      const { near, far, reeled } = this.off.get(husk) ?? { near: 0, far: 0, reeled: 0 };
      return `${near.toFixed(2)} to ${far.toFixed(2)} m, reeling ${(reeled / 60).toFixed(2)} s`;
    });
    return `; Rampage landed ${this.landed.size} blows, its foes off him ${said.join('; ')}`;
  }

  report(): string {
    return `${this.fought()}${this.off.size ? this.driven() : ''}`;
  }

  private fought(): string {
    const told = this.turns.map(({ what }) => `${what} hurt ${this.hurt.get(what)?.size ?? 0}`);
    return `Skills in turn: ${told.join(', ')}`;
  }

  problems(): string[] {
    const missed = this.turns.filter(({ what }) => !this.hurt.has(what)).map(({ what }) => `${what} hurt nobody`);
    // (a leap onto the pack knocks down all of it, and not the one leapt over)
    if (!this.turns.some(({ between }) => between)) return missed;
    const [passed, before] = [this.husks[PACK.length], this.husks.slice(0, PACK.length)];
    if (this.fell.has(passed)) missed.push('Pounce knocked down the one it leapt over');
    if (this.big.length && !this.told) missed.push('nothing said the boss was interrupted');
    const up = before.filter((husk) => !this.fell.has(husk)).length;
    for (const { foe, busy, stunned } of this.big) {
      if (busy) missed.push(`Pounce left the ${foe.type} at what it was doing`);
      if (this.fell.has(foe)) missed.push(`Pounce knocked down the ${foe.type}`);
      if (foe.boss === stunned > 0) missed.push(`Pounce stunned the ${foe.type} for ${stunned.toFixed(2)} s`);
    }
    return up ? [...missed, `Pounce left ${up} standing before him`] : missed;
  }

  private ready(turn: Turn): void {
    const { skill, frenzy } = turn;
    const { forward } = this.ways;
    bindKnown(skill);
    this.hero.place(this.home, Math.atan2(forward.x, forward.z));
    this.hero.frenzy = frenzy;
    this.hero.frenzyAt = G.time;
    this.hero.energy = this.hero.stats.maxEnergy;
    this.hero.cooldowns.clear();
    for (const husk of this.husks) {
      husk.life = 1e6;
      husk.cd = 20;
    }
    this.stand(turn);
  }

  /** The pack stood where `turn` has it. */
  private stand({ off, right = 0, between = 0 }: Turn): void {
    const { forward, left } = this.ways;
    const passed = this.husks[PACK.length];
    for (const big of this.big) {
      big.foe.vel.set(0, 0, 0);
      big.foe.pos.copy(this.home).addScaledVector(forward, off + big.ahead).addScaledVector(left, big.aside);
      if (big.foe.action?.name !== BUSY) big.foe.startAction(BUSY, 60);
    }
    passed?.vel.set(0, 0, 0);
    passed?.pos.copy(this.home).addScaledVector(forward, between).addScaledVector(left, -2.2);
    for (const [i, [ahead, aside]] of PACK.entries()) {
      const husk = this.husks[i];
      husk.vel.set(0, 0, 0);
      husk.pos.copy(this.home).addScaledVector(forward, off + ahead).addScaledVector(left, aside - right);
    }
  }
}
