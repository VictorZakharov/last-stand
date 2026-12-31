// The foes about an AI hero as his brain (entities/heroBrain.ts) reads them: where each stands from him, how many
// are near or in a line, the crowd on him, and a blow he sees coming.
import { G } from '../state';
import { AI_HERO } from '../data/aiHeroes';
import { BOSS_AI } from '../data/enemies';
import { sideOf } from '../game/duelSides';
import type { Body } from '../combat/blowReach';
import type { Enemy } from './enemy';
import type { Player } from './player';

/** A spot on the floor, or a way over it. */
export interface Spot { x: number; z: number }

/** Only a War Table duel turns an opposing hero into a target for the brain. */
export const fightable = (e: Enemy, by?: Player): boolean => e.alive && !e.def.dummy
  && (G.run?.duel?.practice ? !!e.standIn && e.foeOf(by) : !e.standIn && !e.ally);

/** What a foe is worth to an area or a beam, in foes: a boss stands alone, but has a crowd's Health. */
const worthOf = (e: Enemy): number => (e.boss ? AI_HERO.bossWorth : 1);

/** What an area of `radius` put down at `at` is worth: the foes it takes, a boss as `worthOf` has it. */
export function areaWorth(at: Spot, radius: number, by?: Player): number {
  let worth = 0;
  for (const e of G.enemies) {
    if (fightable(e, by) && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) <= radius + e.radius) worth += worthOf(e);
  }
  return worth;
}

/** The foes an area of `radius` put down at `at` takes. */
export function foesRound(at: Spot, radius: number, by?: Player): number {
  let count = 0;
  for (const e of G.enemies) {
    if (fightable(e, by) && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) <= radius + e.radius) count++;
  }
  return count;
}

/** How far off a foe shoots a hero (m; 0: it doesn't). A boss of a blow's reach may loose volleys past it. */
function shotsReachOf({ def }: Enemy): number {
  if (def.range > AI_HERO.swingReach && !(def.projectile && def.ai === 'boss')) return def.range;
  return def.projectile ? BOSS_AI.volleyReach : 0;
}

/** Whether a foe is a boss who looses volleys at a hero out of its slam's reach. */
export const volleysAfar = (e: Enemy): boolean => e.def.ai === 'boss' && !!e.def.projectile;

export class HeroSight {
  constructor(private readonly hero: Player) {}

  /** A foe by where it stands from him. */
  bodyOf(e: Enemy): Body {
    return { dx: e.pos.x - this.hero.pos.x, dz: e.pos.z - this.hero.pos.z, radius: e.radius };
  }

  /** The heading from him to a foe. */
  wayTo(e: Enemy): number {
    return Math.atan2(e.pos.x - this.hero.pos.x, e.pos.z - this.hero.pos.z);
  }

  distanceTo(e: Enemy): number {
    return Math.hypot(e.pos.x - this.hero.pos.x, e.pos.z - this.hero.pos.z);
  }

  nearestFoe(): number {
    return this.nearestTo(this.hero.pos.x, this.hero.pos.z);
  }

  /** How far the nearest foe is from a spot. */
  nearestTo(x: number, z: number): number {
    let least = Infinity;
    for (const e of G.enemies) {
      if (!fightable(e, this.hero)) continue;
      const dx = e.pos.x - x, dz = e.pos.z - z;
      if (Math.abs(dx) < least && Math.abs(dz) < least) least = Math.min(least, Math.hypot(dx, dz));
    }
    return least;
  }

  /** Whether a foe is too near a ranged hero: within `AI_HERO.tooNear`, or for a boss he fights from its slam's reach
   *  (`close`), `AI_HERO.slammer.tooNear`. */
  crowded(close: boolean): boolean {
    return G.enemies.some((e) => fightable(e, this.hero)
      && this.distanceTo(e) < (close && volleysAfar(e) ? AI_HERO.slammer.tooNear : AI_HERO.tooNear));
  }

  foesWithin(m: number): number {
    let n = 0;
    for (const e of G.enemies) if (fightable(e, this.hero) && this.distanceTo(e) < m) n++;
    return n;
  }

  /** What a beam from him at `foe` is worth, `long` m of it, `half` m either side of its middle: the foes it passes
   *  through, a boss as `worthOf` has it. */
  lineWorth(foe: Enemy, long: number, half: number): number {
    const p = this.hero;
    const far = this.distanceTo(foe) || 1;
    const wayX = (foe.pos.x - p.pos.x) / far;
    const wayZ = (foe.pos.z - p.pos.z) / far;
    let worth = 0;
    for (const e of G.enemies) {
      if (!fightable(e, this.hero)) continue;
      const dx = e.pos.x - p.pos.x;
      const dz = e.pos.z - p.pos.z;
      const along = dx * wayX + dz * wayZ;
      if (along < 0 || along > long + e.radius) continue;
      if (Math.abs(dx * wayZ - dz * wayX) < half + e.radius) worth += worthOf(e);
    }
    return worth;
  }

  /** Whether a foe who shoots has him in its reach. */
  inShotsReach(): boolean {
    for (const e of G.enemies) {
      if (fightable(e, this.hero) && this.distanceTo(e) <= shotsReachOf(e)) return true;
    }
    return false;
  }

  /** Whether a foe before him, in his sight, is winding a blow up at him: a guard raised for what he sees coming, as a
   *  player would, never for a blow from behind or a shot (from the owner: the AI "should be fair"). */
  blowSeenComing(): boolean {
    const p = this.hero;
    const lookX = Math.sin(p.facing);
    const lookZ = Math.cos(p.facing);
    if (G.run?.duel?.practice) {
      // A visible melee windup pointed at this hero, never an unseen button press.
      for (const q of G.players) {
        const c = q.casting, def = c?.skill.def;
        if (!q.active || !c || c.fired || !def?.arc || !def.range || sideOf(q) === sideOf(p)) continue;
        const dx = q.pos.x - p.pos.x, dz = q.pos.z - p.pos.z, far = Math.hypot(dx, dz) || 1;
        if (far > def.range + p.radius || c.fireAt - c.t > AI_HERO.guardFor) continue;
        if ((dx * lookX + dz * lookZ) / far < Math.cos(AI_HERO.sight)) continue;
        if (-(dx * Math.sin(q.facing) + dz * Math.cos(q.facing)) / far >= Math.cos(def.arc / 2)) return true;
      }
      return false;
    }
    for (const e of G.enemies) {
      const a = e.action;
      if (!e.alive || !a || e.target !== p || (a.name !== 'attack' && a.name !== 'slam')) continue;
      if (e.def.range > AI_HERO.swingReach || a.t > e.def.windup) continue;
      const dx = e.pos.x - p.pos.x;
      const dz = e.pos.z - p.pos.z;
      const far = Math.hypot(dx, dz);
      if (far > e.def.range + e.radius + p.radius + 0.5) continue;
      if ((dx * lookX + dz * lookZ) / (far || 1) < Math.cos(AI_HERO.sight)) continue;
      return true;
    }
    return false;
  }

  /** The way out of the crowd on him (from the middle of the foes within `AI_HERO.crowd.near`), where there are
   *  `AI_HERO.crowd.most` or more of them; else none. */
  crowdOn(): Spot | null {
    const p = this.hero;
    let count = 0;
    let awayX = 0;
    let awayZ = 0;
    for (const e of G.enemies) {
      if (!fightable(e, this.hero)) continue;
      const dx = p.pos.x - e.pos.x;
      const dz = p.pos.z - e.pos.z;
      const far = Math.hypot(dx, dz) || 1;
      if (far > AI_HERO.crowd.near) continue;
      count++;
      awayX += dx / far;
      awayZ += dz / far;
    }
    const length = Math.hypot(awayX, awayZ);
    if (count < AI_HERO.crowd.most || length < 0.01) return null;
    return { x: awayX / length, z: awayZ / length };
  }
}
