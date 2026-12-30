// `lab coop --scenarios limp` on each page (node/coopLimp.mjs): a husk on the host (`coopStumbleHusk`), shot in the leg
// and then the shoulder by the guest's full draw (src/combat/stopping.ts), and what each game shows it under.
import { G } from '../../../src/state';
import { SHOT_POWER, stopFoe } from '../../../src/combat/stopping';
import type { Lab } from './lab';

/** What a game shows of the husk: its limp's side (1 its left, 0 none), and whether it's slowed. */
export interface LimpSeen {
  limp: number;
  winded: boolean;
}

/** What this game shows of the husk now; null till it has risen here. */
export function coopLimpSeen(_lab: Lab, { id }: { id: number }): LimpSeen | null {
  const husk = G.enemies.find((foe) => foe.id === id);
  if (!husk || husk.spawning) return null;
  return { limp: husk.limp > 0 ? husk.limpSide : 0, winded: husk.winded > 0 };
}

/** The guest's: the husk struck by his arrow at full draw, in its left leg or its right shoulder. */
export function coopLimpShoot(_lab: Lab, { id, part }: { id: number; part: 'leg' | 'arm' }): void {
  const husk = G.enemies.find((foe) => foe.id === id);
  if (!husk) throw new Error('coopLimpShoot: no husk on the guest');
  const flight = { x: husk.pos.x - G.player.pos.x, z: husk.pos.z - G.player.pos.z };
  stopFoe(husk, G.player, SHOT_POWER.arrow, flight, { head: false, part, side: part === 'leg' ? 1 : -1 });
}
