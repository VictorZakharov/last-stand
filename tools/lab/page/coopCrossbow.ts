// `lab coop --scenarios crossbow` on each page (node/coopCrossbow.mjs): the guest ranger's Powderhead and Rattlebox,
// cast at a husk in the run's countdown and watched on both games: the charge and the bolt box each shows, and the
// strikes the guest's game deals and the host's is told of (`Enemy.takeDamage`'s `by`).
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Player } from '../../../src/entities/player';
import { sendLook } from '../../../src/net/session';
import { bindKnown, skillNamed } from './cast';
import { coopHold } from './coopEnd';
import type { Lab } from './lab';

/** where the husk stands off the guest (m), and its life (past every bolt) */
const HUSK_OFF = new Vec3(6, 0, 0);
const HUSK_LIFE = 1e5;

/** The husk on this game, the guest's strikes on it here, and what has shown of the skills since the last ask. */
const watch = { id: -1, hits: 0, charge: 0, box: 0 };

/** The guest as this game has him: its own hero on the guest's game, the partner's copy on the host's. */
const guestHere = (guestIsMe: boolean): Player | undefined =>
  (guestIsMe ? G.player : G.players.find((player) => player !== G.player));

/** The run held in its countdown; the guest's hero given a crossbow, as wearing one would have him, and the host
 * told. */
export function coopCrossbowReady(lab: Lab, { guestIsMe }: { guestIsMe: boolean }): void {
  if (G.run) G.run.timer = 1e6;
  Object.assign(watch, { id: -1, hits: 0, charge: 0, box: 0 });
  lab.beforeFrame.push(() => look(guestIsMe));
  if (!guestIsMe) return;
  const worn = G.profile.equipped.weapon;
  if (!worn) throw new Error('coopCrossbowReady: the guest holds no weapon');
  worn.base = 'Crossbow';
  const hero = G.player;
  hero.gear = { ...hero.gear, weapon: 'Crossbow' };
  hero.fitToGear();
  hero.model.setGear?.(hero.gear);
  sendLook();
}

/** A frame's look at the scene: how long the charge has been out and the box on the guest's crossbow (frames). */
function look(guestIsMe: boolean): void {
  if (G.scene.children.some((child) => child.name === 'powder charge')) watch.charge++;
  if (guestHere(guestIsMe)?.model.root.getObjectByName('rattlebox')?.visible) watch.box++;
}

/** The host's: the husk spawned before its copy of the guest. Returns its id. */
export function coopCrossbowHusk(lab: Lab): { id: number } {
  const guest = guestHere(false);
  if (!guest) throw new Error('coopCrossbowHusk: no guest on the host');
  return { id: lab.spawnFoe('husk', guest.pos.clone().add(HUSK_OFF), { maxLife: HUSK_LIFE }).id };
}

/** Whether this game has the husk risen; from then the guest's strikes on it are counted. */
export function coopCrossbowHuskHere(_lab: Lab, { id, guestIsMe }: { id: number; guestIsMe: boolean }): boolean {
  const husk = G.enemies.find((foe) => foe.id === id);
  if (!husk || husk.spawning > 0) return false;
  if (watch.id === id) return true;
  watch.id = id;
  const take = husk.takeDamage.bind(husk), guest = guestHere(guestIsMe);
  husk.takeDamage = (amount, info) => {
    if (info?.by === guest) watch.hits++;
    return take(amount, info);
  };
  return true;
}

/** The guest's: `impl` bound and ready, its key held at the husk from now on. */
export function coopCrossbowPress(lab: Lab, { impl }: { impl: string }): void {
  bindKnown(impl);
  G.player.cooldowns.clear();
  G.player.energy = G.player.stats.maxEnergy;
  const { key } = skillNamed(impl);
  coopHold(lab, { frame: { ...(key === 'mouse2' ? { m2: true } : { keys: [key] }), aim: huskAim() } });
}

/** The guest's: the key let go, his aim still on the husk; or everything let go. */
export function coopCrossbowLetGo(lab: Lab, { aiming }: { aiming: boolean }): void {
  coopHold(lab, { frame: aiming ? { aim: huskAim() } : null });
}

/** Low on the husk, clear of its head. */
function huskAim(): Vec3 {
  const husk = G.enemies.find((foe) => foe.id === watch.id);
  if (!husk) throw new Error('coopCrossbow: the husk is gone');
  return husk.pos.clone().setY(1);
}

/** What this game has shown and dealt since the last ask, counted again from here. */
export function coopCrossbowSeen(): CrossbowSeen {
  const seen = { hits: watch.hits, charge: watch.charge, box: watch.box };
  Object.assign(watch, { hits: 0, charge: 0, box: 0 });
  return seen;
}

/** A game's strikes by the guest, and the frames it showed the charge and the box (`coopCrossbowSeen`). */
export interface CrossbowSeen { hits: number; charge: number; box: number }
