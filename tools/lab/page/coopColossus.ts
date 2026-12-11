// `lab coop --scenarios colossus` on each page (node/coopColossus.mjs): the guest warrior's Colossus Form cast in the
// run's countdown, read on both games: his size against his own (the host's copy of him replays the cast, as every
// skill's visuals run on every game), a step on a husk beside him dealt once (his own game judges it and reports it,
// the host's copy deals nothing: `dealsDamage(by)` in net/role.ts), and its crumble back to his own size.
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { COLOSSUS } from '../../../src/data/colossusForm';
import { FORM } from '../../../src/combat/colossusState';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import { bindKnown, skillNamed } from './cast';
import type { Lab } from './lab';

/** the skill cast, the warrior's */
const SKILL = 'colossusForm';
/** where the husk stands off the guest (m), within a step's ring, and its life (never felled by a step) */
const HUSK_OFF = new Vec3(1.2, 0, 0.6);
const HUSK_LIFE = 1e5;

/** The husk the steps strike, as this game has it, and the strikes on it by the guest counted on this game. */
const struck = { id: -1, hits: 0 };

/** The guest as this game has him: its own hero on the guest's game, the partner's copy on the host's. */
function guestHere(guestIsMe: boolean): Player | undefined {
  return guestIsMe ? G.player : G.players.find((player) => player !== G.player);
}

/** The run held in its countdown; on the guest's game the form bound and ready to cast (no cooldown, energy full).
 *  Returns the key it's cast with there and the form's numbers the scenario reads by. */
export function coopColossusReady(_lab: Lab, { guestIsMe }: { guestIsMe: boolean }): ColossusReady {
  const run = G.run;
  if (run) run.timer = 1e6;
  struck.id = -1;
  struck.hits = 0;
  const numbers = { scale: COLOSSUS.scale, eyes: COLOSSUS.eyes, lasts: 8 };
  if (!guestIsMe) return { key: '', ...numbers };
  bindKnown(SKILL);
  const { key, def } = skillNamed(SKILL);
  G.player.cooldowns.clear();
  G.player.energy = G.player.stats.maxEnergy;
  return { key, ...numbers, lasts: def.duration ?? numbers.lasts };
}

/** What this game shows of the guest's form: on or not, ending, his size over his own, whether through his eyes. */
export function coopColossusSeen(_lab: Lab, { guestIsMe }: { guestIsMe: boolean }): ColossusSeen {
  const guest = guestHere(guestIsMe);
  if (!guest) return { here: false, on: false, ending: false, grown: 0, size: 0, eyes: false };
  const form = guest.colossus;
  const size = guest.model.root.scale.x;
  return {
    here: true, on: !!form, ending: !!form?.ending, grown: form?.grown ?? 0,
    size: form ? size / form.base : size, eyes: guest.eyes,
  };
}

/** The host's: a husk spawned beside its copy of the guest, its life past any step. Returns its id. */
export function coopColossusHusk(lab: Lab): { id: number } {
  const guest = guestHere(false);
  if (!guest) throw new Error('coopColossusHusk: no guest on the host');
  const husk = lab.spawnFoe('husk', guest.pos.clone().add(HUSK_OFF), { maxLife: HUSK_LIFE });
  return { id: husk.id };
}

/** Whether this game has the husk risen; once it has, every strike on it by the guest is counted from then. */
export function coopColossusHuskHere(_lab: Lab, { id, guestIsMe }: { id: number; guestIsMe: boolean }): boolean {
  const husk = G.enemies.find((foe) => foe.id === id);
  if (!husk || husk.spawning) return false;
  if (struck.id !== id) countStrikes(husk, guestHere(guestIsMe));
  return true;
}

/** Counts each blow `husk` takes from `guest` on this game (`Enemy.takeDamage`'s `by`). */
function countStrikes(husk: Enemy, guest: Player | undefined): void {
  struck.id = husk.id;
  struck.hits = 0;
  const take = husk.takeDamage.bind(husk);
  husk.takeDamage = (amount, opts) => {
    if (opts?.by && opts.by === guest) struck.hits++;
    return take(amount, opts);
  };
}

/** A step of the guest's form, now, on this game (the stride walked, the last step long ago). `canary`: this game's
 *  copy of him deals its step itself, as a game that ignored `dealsDamage` would. */
export function coopColossusStep(_lab: Lab, { guestIsMe, canary }: { guestIsMe: boolean; canary: boolean }): boolean {
  const guest = guestHere(guestIsMe);
  const form = guest?.colossus;
  if (!guest || !form || form.grown < 1) return false;
  form.walked = FORM.stride;
  form.stepAt = -Infinity;
  const husk = G.enemies.find((foe) => foe.id === struck.id);
  if (canary && husk) husk.takeDamage(COLOSSUS.stepDamage, { by: guest, type: 'physical' });
  return true;
}

/** The guest's strikes on the husk this game counted since it rose. */
export function coopColossusHits(): number {
  return struck.hits;
}

/** The key the form is cast with on the guest's game, its size, its share through the eyes and its seconds. */
export interface ColossusReady { key: string; scale: number; eyes: number; lasts: number }

/** A game's view of the guest's form (`coopColossusSeen`). */
export interface ColossusSeen {
  here: boolean;
  on: boolean;
  ending: boolean;
  grown: number;
  size: number;
  eyes: boolean;
}
