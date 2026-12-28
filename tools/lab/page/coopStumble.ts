// `lab coop --scenarios stumble` on each page (node/coopStumble.mjs): a husk on the host, sent off its balance by the
// guest's Maul (src/entities/stumble.ts), and where each game shows it.
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { throwOffBalance } from '../../../src/combat/damage';
import { stumbleOf, stumbleStun } from '../../../src/entities/stumble';
import type { Lab } from './lab';

/** where the husk stands off the guest (m), and its life */
const HUSK_OFF = new Vec3(0, 0, 1.6);
const HUSK_LIFE = 1e5;
/** the way it is sent, and how strong the blow */
const WAY = { x: 1, z: 0 };
const STRENGTH = 1;

/** The host's: the run held in its countdown, and a husk before its copy of the guest. */
export function coopStumbleHusk(lab: Lab): { id: number } {
  if (G.run) G.run.timer = 1e6;
  const guest = G.players.find((player) => player !== G.player);
  if (!guest) throw new Error('coopStumbleHusk: no guest on the host');
  const husk = lab.spawnFoe('husk', guest.pos.clone().add(HUSK_OFF), { maxLife: HUSK_LIFE });
  // (its attacks held off: it only stands before him)
  husk.cd = 1e3;
  return { id: husk.id };
}

/** Where this game shows the husk, and whether dazed; null till it has risen here. */
export function coopStumbleSeen(_lab: Lab, { id }: { id: number }): { x: number; z: number; dazed: boolean } | null {
  const husk = G.enemies.find((foe) => foe.id === id);
  return !husk || husk.spawning ? null : { x: husk.pos.x, z: husk.pos.z, dazed: husk.dazed > 0 };
}

/** The guest's: the husk sent off its balance as its Maul does. Returns how far it should go (m) and its stun (s). */
export function coopStumbleThrow(_lab: Lab, { id }: { id: number }): { metres: number; seconds: number } {
  const husk = G.enemies.find((foe) => foe.id === id);
  if (!husk) throw new Error('coopStumbleThrow: no husk on the guest');
  const metres = stumbleOf(husk.def.heft ?? 1, husk.radius, STRENGTH);
  const seconds = stumbleStun(metres, STRENGTH);
  throwOffBalance(husk, WAY, metres, seconds, G.player);
  return { metres, seconds };
}
