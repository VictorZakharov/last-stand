// The most a hero's hit on a foe can deal (#1058): his class's biggest skill at its fullest, scaled by his legal
// stats (his gear cut down to legal as it came: loot/legal.ts), at the top of the roll, a critical hit, on a foe
// marked and open at its weak spot. A co-op host (or our fight server) deals a guest's reported hit up to it
// (net/sync.ts `onGuestHits`): every game judges its own hero's hits, so a game patched to report more was believed.
import { CLASSES } from '../data/classes/index';
import { COLOSSUS } from '../data/colossusForm';
import { BACKSTAB, FRENZY, POUNCE } from '../data/balance';
import { LEGAL } from '../data/legal';
import { G } from '../state';
import { DAMAGE_ROLL } from './damage';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';
import type { ClassDef, SkillDef } from '../types';
import { POWER } from '../data/powerStrike';
import { BRACE } from './heldStrikes';

/** A skill's biggest base for a hit: its damage (two-handed, where it has one), each Frenzy stack it can spend at its
 *  most and a leap's slam behind it, a drawn shot's full-draw bonus. */
function skillMost(def: SkillDef): number {
  const variants = [def, ...Object.values(def.styles ?? {}), ...Object.values(def.weapons ?? {})];
  const damage = Math.max(def.both?.damage ?? 0, ...variants.map(v => v.damage ?? 0));
  const combo = Math.max(1, ...variants.flatMap(v => v.combo?.cuts.map(cut => cut.damage) ?? []));
  const stacks = def.perStack ? def.perStack * FRENZY.unchained : 0;
  const slam = def.perStack ? 1 + POUNCE.slam : 1;
  // (the Sword's poke from behind, held as long as it gains by)
  const stab = def.impl === 'cleave' ? BACKSTAB.damage * (1 + BRACE.power) : 1;
  // (and a Power Strike's in the back: data/powerStrike.ts)
  const back = def.charged ? POWER.each.back : 1;
  return (damage * combo + stacks) * slam * stab * back * (1 + (def.fullBonus ?? 0));
}

const baseMosts = new Map<string, number>();
/** The biggest base any of a class's skills hits with. */
function baseMost(cls: ClassDef): number {
  let most = baseMosts.get(cls.id);
  if (most === undefined) {
    most = Math.max(0, ...cls.skills.map(skillMost));
    baseMosts.set(cls.id, most);
  }
  return most;
}

/** Colossus Form's slams over his hits' base while his form is on, as this game knows it (`slamsUntil`: his copy
 *  stepping it here, or the fight server told its seconds left), and his class has it; out of it, nothing more. */
export function slamsShare(by: Player): number {
  const on = (by.slamsUntil ?? 0) > G.time && by.cls.skills.some((s) => s.impl === 'colossusForm');
  return on ? COLOSSUS.slamDamage : 1;
}

/** The most any mark puts on a foe's hits (every class's: a partner's mark counts on every hero's hits). */
let markMost: number | null = null;
const markOf = (): number =>
  (markMost ??= Math.max(0, ...Object.values(CLASSES).flatMap((c) => c.skills.map((s) => s.amp ?? 0))));

/** The most a foe takes of a hit: its weak-spot window or its ward, and the spot itself. */
function takenMost(e: Enemy): number {
  const kit = e.def.bossKit;
  return Math.max(1, kit?.weak?.taken ?? 1, kit?.ward?.taken ?? 1) * (kit?.weak?.spot?.taken ?? 1);
}

/** The most `by`'s hit on `e` can deal, `LEGAL.hitHeadroom` over (no bound where his gear isn't known: a fight server
 *  told by an older host). */
export function hitMost(by: Player, e: Enemy): number {
  const s = by.stats;
  const scale = 1 + (s.damagePct + s.arcanePct + s.elementalPct) / 100;
  const crit = 1 + s.critDmg / 100;
  if (!Number.isFinite(scale) || !Number.isFinite(crit)) return Infinity;
  return baseMost(by.cls) * slamsShare(by) * scale * DAMAGE_ROLL.high * crit * (1 + markOf()) * takenMost(e) * LEGAL.hitHeadroom;
}
