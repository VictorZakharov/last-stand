// Frenzy: the warrior's with both hands empty (#400). His fists' blows build it a stack at a time (each skill says how
// much, `SkillDef.frenzy`), and each stack makes him quicker and hungrier but easier to hurt (`FRENZY` in
// data/balance.ts): his attacks the quicker (`Player.haste`), a share of what he deals healed back (`landed`, from
// `hitEnemy`), and more of every blow taken (`Player.takeDamage`). It decays a stack at a time once no hit of his has
// landed for a while, unless Unchained runs; Wrath spends it all. A foe's blow on him builds a stack too, whatever it
// dealt (`struck`). Bloodrush builds none and its hits don't hold the decay off, and while it's full Bloodrush has no
// cooldown (`frenzyRules.ts`). His own game keeps it, as it judges his hits and the blows on him; the partners' are
// told how many stacks he has with his state, for its look.
import { G } from '../state';
import { FRENZY } from '../data/balance';
import { sfx } from '../core/audio';
import { SKILL_KEYS } from '../loot/loadout';
import { blowCounts, frenzyAfterBlow, frenzyFull } from './frenzyRules';
import type { Player } from '../entities/player';

/** The most stacks he may have now: more under Unchained. */
export const frenzyCap = (p: Player): number => (unchained(p) ? FRENZY.unchained : FRENZY.cap);

/** Whether Unchained runs for him: no decay, a higher cap. */
export const unchained = (p: Player): boolean => p.unchainedUntil > G.time;

/** Whether his bar builds or spends Frenzy now (the fists' with both hands empty): what the HUD shows its pips for,
 *  and a foe's blow builds it for. */
export const buildsFrenzy = (p: Player): boolean =>
  SKILL_KEYS.some((key) => { const def = p.skillAt(key)?.def; return !!(def?.frenzy || def?.perStack); });

/** `n` stacks built (his own game's; a partner's copy shows what its reports say). */
export function gainFrenzy(p: Player, n: number): void {
  if (!p.driven || n <= 0) return;
  const was = p.frenzy;
  p.frenzy = Math.min(frenzyCap(p), p.frenzy + n);
  // (his heart heard hammering as it comes to its full)
  if (!frenzyFull(was) && frenzyFull(p.frenzy)) sfx.frenzyFull();
  if (frenzyFull(p.frenzy)) freeAtFull(p);
}

/** What is free at a full Frenzy (Bloodrush) ready again while it's full, its cooldown gone for good, not only read as
 *  none (`cooldownLeftFor`): each frame it's full and each time it fills, whichever way it came to it, for every skill
 *  he knows, on his bar or not (kept to the moment it filled and the skills on his bar's keys, it missed: from play,
 *  "when frenzy fills, bloodrush cooldown is not always reset"). */
function freeAtFull(p: Player): void {
  for (const { def } of p.known.values()) if (def.freeAtFullFrenzy) p.cooldowns.delete(def.impl);
}

/** A foe's blow landed on him (`attack`, its kind): a stack, whatever it dealt, if his bar fights with Frenzy (none
 *  for a lingering attack's tick, `LINGERING`), and the decay waits again, as for a blow of his own. */
export function struck(p: Player, attack?: string): void {
  if (!p.driven || !p.alive || !buildsFrenzy(p) || !blowCounts(attack)) return;
  p.frenzyAt = G.time;
  p.frenzyDecay = 0;
  gainFrenzy(p, frenzyAfterBlow(p.frenzy, frenzyCap(p), true, attack) - p.frenzy);
}

/** Every stack spent (Wrath): how many there were. Damage taken goes back to normal with them. */
export function spendFrenzy(p: Player): number {
  const had = p.frenzy;
  if (p.driven) p.frenzy = 0;
  return had;
}

/** A hit of his landed for `dealt`: the decay's wait starts again (not for a skill whose hits don't hold it off,
 *  `holds` false: Bloodrush), and his stacks heal back their share of it. */
export function landed(p: Player, dealt: number, holds = true): void {
  if (!p.driven || dealt <= 0) return;
  if (holds) {
    p.frenzyAt = G.time;
    p.frenzyDecay = 0;
  }
  if (p.frenzy > 0 && p.alive) p.heal(dealt * p.frenzy * FRENZY.leech / 100, true);
}

/** The decay over `dt`: once no hit has landed for `FRENZY.wait` s, a stack every `FRENZY.every` s, unless Unchained
 *  runs (which restarts the wait as it ends: what it held isn't lost at once). */
export function tickFrenzy(p: Player, dt: number): void {
  if (!p.driven) return;
  // (past the cap: Unchained ended over a higher stack, which falls back to the cap at once)
  p.frenzy = Math.min(p.frenzy, frenzyCap(p));
  if (frenzyFull(p.frenzy)) freeAtFull(p);
  if (p.frenzy <= 0) { p.frenzyDecay = 0; return; }
  if (unchained(p)) { p.frenzyAt = G.time; p.frenzyDecay = 0; return; }
  if (G.time - p.frenzyAt < FRENZY.wait) return;
  p.frenzyDecay += dt;
  while (p.frenzyDecay >= FRENZY.every && p.frenzy > 0) { p.frenzyDecay -= FRENZY.every; p.frenzy--; }
}
