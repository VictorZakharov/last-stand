import type { Enemy } from '../../entities/enemy';

/** A tall boss can catch the whole shower before it spreads. Only the first
 *  arrow on each boss rolls its full base, then armour applies as usual. */
export function rainArrowBase(damage: number, foe: Enemy, bossesHit: Set<Enemy>): number {
  if (!foe.boss) return damage;
  if (bossesHit.has(foe)) return damage * 0.1;
  bossesHit.add(foe);
  return damage;
}
