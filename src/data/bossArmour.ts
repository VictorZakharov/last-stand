// Battle Log, starter ranger: a Hailfletch arrow hits for 190 (302 critical),
// a fully drawn Nockshot for 349. Judge each hit, never the grouped volley.
export const BOSS_REDUCTION = 0.35;

/** The shield beside a boss's name, fixed when it enters the fight. */
export function bossArmour(wave: number): number {
  return 220 + 4 * Math.max(0, Math.min(20, Math.floor(wave) - 5));
}

/** Ease the reduction away over the last tenth so crossing the threshold
 *  by a point doesn't suddenly give back a third of the hit. */
export function afterBossArmour(hit: number, threshold: number): number {
  if (hit <= 0 || hit >= threshold) return hit;
  return hit * (1 - BOSS_REDUCTION * Math.min(1, (threshold - hit) / (0.1 * threshold)));
}
