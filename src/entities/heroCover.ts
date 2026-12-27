// What stands between an AI hero and his foe (his brain: entities/heroBrain.ts): whether a prop would stop what he
// shoots, and the way to where nothing does (from the owner: "they shoot into obstacles, until broken"). Shut in with
// no way round (the Rootmother's cage), he shoots what shuts him in.
import { G } from '../state';
import { AI_HERO } from '../data/aiHeroes';
import { lineClear, navTarget } from '../world/navigation';
import { useOf } from './heroUses';
import type { HeroSight, Spot } from './heroSight';
import type { Enemy } from './enemy';
import type { Player } from './player';
import type { SkillDef } from '../types';

/** his ways round the props are found in fields of his own, kept apart from those the foes find him by
 *  (`navTarget`'s slots: the players' are their own) */
const OWN_FIELDS = 8;

const _way: Spot = { x: 0, z: 0 };

/** Whether a prop stops what a skill sends out: a shot or a beam, never what's called down, a wave or a blow. */
export const stopsAtProps = (def: SkillDef): boolean =>
  useOf(def) === 'attack' && (!!def.length || (!!def.speed && !def.duration && !def.width && !def.falls));

export class HeroCover {
  /** the way to a clear shot decided on, and whether he found no way to his foe at all */
  private way: Spot | null = null;
  private shut = false;

  constructor(private readonly hero: Player, private readonly sight: HeroSight) {}

  /** Whether a prop would stop `def` on its way to `foe`. */
  blocks(def: SkillDef | undefined, foe: Enemy): boolean {
    return AI_HERO.coverSeen && !this.shut && !!def && stopsAtProps(def) && !this.clearFrom(this.hero.pos, foe, def);
  }

  /** Whether `def` sent from `from` meets `foe` before any prop, `room` m to spare: over low ones it flies, an arrow
   *  at a tall foe rising over more of them (taken as level, it kept him walking round stones before the Rootmother). */
  clearFrom(from: Spot, foe: Enemy, def: SkillDef, room = 0): boolean {
    const { pad, high, bow } = AI_HERO.cover;
    const dx = foe.pos.x - from.x, dz = foe.pos.z - from.z, far = Math.hypot(dx, dz) || 1;
    const start = def.draw ? bow : Math.min(high, foe.height * 0.6);
    const rise = def.draw ? (foe.worldY + foe.height * 0.6 - start) / far : 0;
    // (to the near side of its body: a prop at its elbow hides nothing)
    const end = Math.max(0, far - foe.radius);
    for (const prop of G.arena.obstacles) {
      const x = prop.x - from.x, z = prop.z - from.z;
      const along = Math.min(end, Math.max(0, (x * dx + z * dz) / far));
      const off = Math.hypot(x - (dx / far) * along, z - (dz / far) * along);
      if (off >= prop.r + pad + room) continue;
      // (at the lowest it passes over it)
      const low = start + rise * Math.min(end, Math.max(0, along - Math.sign(rise) * prop.r));
      if (prop.h > low) return false;
    }
    return true;
  }

  /** A decision: where he walks for a clear shot at `foe` with `def`, his first skill (none: he has one). */
  decide(def: SkillDef | undefined, foe: Enemy | null): void {
    const was = this.way;
    this.way = null;
    this.shut = false;
    if (!foe || !this.blocks(def, foe)) return;
    this.way = this.openWay(foe, def!, was) ?? this.towards(foe);
  }

  /** The way to a clear shot at `foe` (none: he has one, or there is none to be had). */
  wayRound(def: SkillDef | undefined, foe: Enemy): Spot | null {
    return this.way && this.blocks(def, foe) ? this.way : null;
  }

  /** The way on foot to `foe`, round what stands between (straight, where there's none: then he's shut in). */
  towards(foe: Enemy): Spot {
    const { pos, radius, slot } = this.hero;
    this.shut = !navTarget(pos.x, pos.z, radius, foe.pos.x, foe.pos.z, OWN_FIELDS + slot, _way);
    const dx = _way.x - pos.x, dz = _way.z - pos.z, far = Math.hypot(dx, dz) || 1;
    return { x: dx / far, z: dz / far };
  }

  /** The way to the nearest spot he can walk straight to with a clear shot at `foe`, those near a foe the last. */
  private openWay(foe: Enemy, def: SkillDef, last: Spot | null): Spot | null {
    const { pos, radius } = this.hero;
    const { ways, looks, keep, room } = AI_HERO.cover;
    const edge = G.arena.radius - 2;
    let best: Spot | null = null;
    let least = Infinity;
    for (let turn = 0; turn < ways; turn++) {
      const angle = (turn / ways) * Math.PI * 2;
      const way = { x: Math.sin(angle), z: Math.cos(angle) };
      const kept = last && last.x * way.x + last.z * way.z > 0.95 ? keep : 0;
      for (const look of looks) {
        const spot = { x: pos.x + way.x * look, z: pos.z + way.z * look };
        const cost = look - kept + Math.max(0, AI_HERO.tooNear - this.sight.nearestTo(spot.x, spot.z));
        if (cost >= least || Math.hypot(spot.x, spot.z) > edge) continue;
        if (!this.clearFrom(spot, foe, def, room) || !lineClear(pos.x, pos.z, spot.x, spot.z, radius)) continue;
        least = cost;
        best = way;
      }
    }
    return best;
  }
}
