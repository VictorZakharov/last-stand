// Where an AI hero walks (his brain: entities/heroBrain.ts): to his foe's reach, his distance kept, out of a crowd,
// aside from a foe who shoots, away from them all when he's low, and round what he's held against.
import { G } from '../state';
import { AI_HERO, type AiLevel } from '../data/aiHeroes';
import type { HeroCover } from './heroCover';
import type { BrainKeys } from './heroKeys';
import { HeroDangers } from './heroDangers';
import { volleysAfar, type HeroSight, type Spot } from './heroSight';
import { rangeOf } from './heroUses';
import type { Enemy } from './enemy';
import type { Player } from './player';
import type { SkillDef } from '../types';

export class HeroFeet {
  /** his strafe's way (1 or -1) and when it turns */
  private side = 1;
  private sideUntil = 0;
  /** whether he steps out of a crowd on him just now, rolled as his strafe's way is */
  private mindsCrowd = false;
  /** the way he backs off by, looked for at each decision (none: straight off his foe) */
  private wayOut: Spot | null = null;
  /** the way out of a danger he saw as he decided, and the way he'd walk but for it */
  private wayClear: Spot | null = null;
  private wanted: Spot = { x: 0, z: 0 };
  private readonly dangers: HeroDangers;
  /** the way he gets away by when low */
  private wayOff: Spot | null = null;
  /** where he stood a while ago, and since when: held in one place, he steps aside */
  private readonly was: Spot = { x: 0, z: 0 };
  private wasAt = 0;
  private asideUntil = 0;
  private asideWay: Spot = { x: 0, z: 0 };

  constructor(
    private readonly hero: Player,
    private readonly level: AiLevel,
    private readonly rand: () => number,
    private readonly sight: HeroSight,
    private readonly keys: BrainKeys,
    private readonly cover: HeroCover,
  ) {
    this.dangers = new HeroDangers(hero);
  }

  /** A decision: the way out of a danger he sees on the way he'd walk, at a level that dodges. `slowed` is the share of
   *  his pace he has with what he holds; true: he lets go of that, as only his whole pace gets him clear of enough. */
  decideClear(melee: boolean, slowed: number): boolean {
    const was = this.wayClear;
    this.wayClear = null;
    if (!this.level.dodges || melee) return false;
    const pace = this.hero.stats.moveSpeed;
    this.wayClear = this.dangers.wayClear(this.wanted, was, pace * slowed);
    const { left, threat } = this.dangers;
    if (slowed === 1 || threat < AI_HERO.dodge.letsGo || left <= 0) return false;
    const atWholePace = this.dangers.wayClear(this.wanted, was, pace);
    if (!atWholePace || this.dangers.left >= left) return false;
    this.wayClear = atWholePace;
    return true;
  }

  /** Walks as he wants, or clear of the danger he saw. */
  private go(x: number, z: number): void {
    this.wanted = { x, z };
    const way = this.wayClear ?? this.wanted;
    this.keys.walk(way.x, way.z);
  }

  /** A decision: the way he backs off by, his strafe's way and whether he minds a crowd, for a while. */
  decide(melee: boolean): void {
    this.wayOut = this.level.picks && this.level.spacing && !melee ? this.clearestWay() : null;
    if (G.time < this.sideUntil) return;
    this.side = this.rand() < 0.5 ? -1 : 1;
    this.sideUntil = G.time + 1 + this.rand() * 1.5;
    this.mindsCrowd = this.rand() < this.level.crowd;
  }

  /** A decision of a hero low on Health: the way he gets away by, none once he has room. */
  decideRetreat(): void {
    this.wayOff = this.sight.nearestFoe() < AI_HERO.retreat.room ? this.wayAway() : null;
  }

  /** Low on Health: off by the way decided on, round what's in it. */
  retreat(): void {
    const [x, z] = this.unstuck(this.wayOff?.x ?? 0, this.wayOff?.z ?? 0);
    this.go(x, z);
  }

  /** The way he gets away by now (none: he has room). */
  get away(): Spot | null {
    return this.wayOff;
  }

  /** Where it walks: to its foe's reach, its distance kept, stepped aside while held, the arena's middle with no foe. */
  walk(foe: Enemy | null, melee: boolean): void {
    const p = this.hero;
    let wx = 0, wz = 0;
    if (!foe) {
      const d = Math.hypot(p.pos.x, p.pos.z);
      if (d > 6) { wx = -p.pos.x / d; wz = -p.pos.z / d; }
    } else {
      const dx = foe.pos.x - p.pos.x, dz = foe.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      const ux = dx / d, uz = dz / d;
      const reach = rangeOf(p.skillAt('mouse0')?.def ?? ({} as SkillDef));
      const want = melee ? reach * AI_HERO.closeTo + foe.radius
        : this.level.picks && volleysAfar(foe) ? AI_HERO.slammer.stand : Math.min(reach * 0.9, AI_HERO.keeps);
      const crowd = this.mindsCrowd && melee ? this.sight.crowdOn() : null;
      // (up close, a crowd on him is left from its edge: he steps out of its middle and fights the foes as they
      // come one or two at a time, as a player does)
      const round = melee ? null : this.cover.wayRound(p.skillAt('mouse0')?.def, foe);
      if (crowd) { wx = crowd.x; wz = crowd.z; }
      // (a prop in his shot's way: to where there's none, before he closes or strafes)
      else if (round && !this.sight.crowded(this.level.picks)) {
        wx = round.x;
        wz = round.z;
      } else if (d > want) {
        const way = this.cover.towards(foe);
        wx = way.x;
        wz = way.z;
      }
      // (backed off from the foe he aims at alone, one who picks the weakest walked into those nearer him)
      // (at every level: one of Easy's who stood among the foes that reached him lost as much as he dealt)
      else if (!melee && this.sight.crowded(this.level.picks)) {
        wx = this.wayOut?.x ?? -ux;
        wz = this.wayOut?.z ?? -uz;
      }
      // (a ranged hero strafes while a foe who shoots has him in reach, never else: from foes who must walk up to him it
      // only takes him to the next of them. One up close keeps to his foe, whom a strafe would take him off)
      if (this.level.strafe && !melee && !round && this.sight.inShotsReach()) {
        wx += -uz * this.side * 0.6;
        wz += ux * this.side * 0.6;
      }
    }
    [wx, wz] = this.unstuck(wx, wz);
    const len = Math.hypot(wx, wz);
    if (len > 1) { wx /= len; wz /= len; }
    this.go(wx, wz);
  }

  /** Held in one place while it walks: a step aside a while, its way turned a quarter. */
  private unstuck(wx: number, wz: number): [number, number] {
    const p = this.hero;
    if (G.time < this.asideUntil) return [this.asideWay.x, this.asideWay.z];
    if (Math.hypot(wx, wz) < 0.1 || Math.hypot(p.pos.x - this.was.x, p.pos.z - this.was.z) > 0.4) {
      this.was.x = p.pos.x;
      this.was.z = p.pos.z;
      this.wasAt = G.time;
      return [wx, wz];
    }
    if (G.time - this.wasAt < AI_HERO.stuckAfter) return [wx, wz];
    const turn = this.rand() < 0.5 ? -1 : 1;
    this.asideWay = { x: -wz * turn, z: wx * turn };
    this.asideUntil = G.time + AI_HERO.stepAside;
    this.wasAt = G.time + AI_HERO.stepAside;
    return [this.asideWay.x, this.asideWay.z];
  }

  /** The way off for a hero low on Health: the one that leaves the foes farthest as he goes and where it takes him,
   *  each spot of it held inside the arena (by the edge he goes along it, never on into it). */
  private wayAway(): Spot | null {
    const { x: fromX, z: fromZ } = this.hero.pos;
    const { looks, keep } = AI_HERO.retreat;
    const edge = G.arena.radius - 2;
    let best: Spot | null = null;
    let most = -Infinity;
    for (let turn = 0; turn < AI_HERO.backOff.ways; turn++) {
      const angle = (turn / AI_HERO.backOff.ways) * Math.PI * 2;
      const way = { x: Math.sin(angle), z: Math.cos(angle) };
      let room = this.wayOff && this.wayOff.x * way.x + this.wayOff.z * way.z > 0.99 ? keep : 0;
      for (const look of looks) {
        const x = fromX + way.x * look;
        const z = fromZ + way.z * look;
        const over = Math.max(0, Math.hypot(x, z) - edge);
        room += this.sight.nearestTo(x, z) - over * 2;
      }
      if (room > most) { most = room; best = way; }
    }
    return best;
  }

  /** The way that leaves him the most room: his spot `AI_HERO.backOff.look` on, the farthest from its nearest foe, the
   *  arena's edge no way out. */
  private clearestWay(): Spot | null {
    const p = this.hero;
    const { ways, look, keep } = AI_HERO.backOff;
    const edge = G.arena.radius - 2;
    let best: Spot | null = null;
    let most = -Infinity;
    for (let turn = 0; turn < ways; turn++) {
      const way = { x: Math.sin((turn / ways) * Math.PI * 2), z: Math.cos((turn / ways) * Math.PI * 2) };
      const x = p.pos.x + way.x * look;
      const z = p.pos.z + way.z * look;
      if (Math.hypot(x, z) > edge) continue;
      let room = this.wayOut && this.wayOut.x * way.x + this.wayOut.z * way.z > 0.99 ? keep : 0;
      room += this.sight.nearestTo(x, z);
      if (room > most) { most = room; best = way; }
    }
    return best;
  }
}
