// What the game that simulates the fight has still to hand the local hero: a won wave's reward is counted in item by
// item over some seconds, a boss's drops over half a second, so a server or host that leaves meanwhile never sends the
// rest. Kept by every game that follows another's fight (net/sync.ts tells of the wave won and the boss felled), and
// rolled by the hero's own as the fight is handed on or ends (`payOwed` in game/run.ts).
import { LOOT } from '../data/waves.ts';
import type { Enemy } from '../entities/enemy';

/** Why an item came: found in the wave, its reward once won, a boss's drop, or a `bonus` beside the reward (a Versus
 *  run's), kept with it but never owed: counted off, it was paid for by one of the reward's own. */
export type LootKind = 'find' | 'reward' | 'boss' | 'bonus';

/** what the simulator's word of an item marks each kind with, a find with nothing (net/sync.ts) */
export const LOOT_MARKS = { reward: 1, boss: 2, bonus: 3 } as const;

/** The kind an item's mark says. */
export const lootKindOf = (mark?: number): LootKind =>
  (Object.keys(LOOT_MARKS) as (keyof typeof LOOT_MARKS)[]).find((kind) => LOOT_MARKS[kind] === mark) ?? 'find';

/** a wave and how many of its items are still to come */
interface Owed { wave: number; left: number }

const none = (): Owed => ({ wave: 0, left: 0 });
let reward = none();
let boss = none();

/** Wave `wave` won with the hero standing: its reward is on its way. */
export function rewardOwed(wave: number): void { reward = { wave, left: LOOT.waveRewards(wave) }; }

/** What boss `foe` pays each hero standing (an encounter's guard one, its main boss the whole; a twin felled with its
 *  brother nothing: the pair pays once). */
export const bossDropsOf = (foe: Enemy): number => (foe.guard ? 1 : foe.noSpoils ? 0 : LOOT.bossDrops);

/** Boss `foe` of wave `wave` felled with the hero standing: its drops are on their way. */
export function bossDropsOwed(foe: Enemy, wave: number): void {
  boss = { wave, left: (boss.wave === wave ? boss.left : 0) + bossDropsOf(foe) };
}

/** An item of `kind` come. */
export function owedCame(kind: LootKind): void {
  const from = kind === 'reward' ? reward : kind === 'boss' ? boss : null;
  if (from && from.left > 0) from.left--;
}

/** Nothing owed any more: a run begun, or a wave (all that was to come of the one before came long since, but what a
 *  hero missed as he lay down). */
export function owedForgot(): void {
  reward = none();
  boss = none();
}

/** What's still owed, owed no more. */
export function takeOwed(): { reward: Owed; boss: Owed } {
  const taken = { reward, boss };
  owedForgot();
  return taken;
}
