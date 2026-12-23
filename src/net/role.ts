// Who runs what in co-op. The host's game simulates the fight (enemies, loot, waves) and the guests
// show it; everyone moves and casts their own character, and each game judges its own character's
// hits on the foes and the foes' hits on it, as its own screen shows them (at a high ping, judged on
// the host, an arrow that struck on the guest's screen missed the foe there, which had moved on, and
// a blow the guest had dodged on its screen still hurt it). Solo is a host with no guests.
// A run may have its fight on our server instead (`fight.server`): the room's host keeps the room (its slots,
// colours, tavern, trades and duels) and plays the fight as its guests do, a guest of the server's (`fightRole`).
import { G } from '../state';
import type { Player } from '../entities/player';

export type Role = 'solo' | 'host' | 'guest';

export const role = { current: 'solo' as Role };

export const isCoop = (): boolean => role.current !== 'solo';
export const isGuest = (): boolean => role.current === 'guest';
export const isHost = (): boolean => role.current === 'host';

/** Whether this run's fight is simulated by our server (a peer of the room's, not a player: net/fightServer.ts), set
 *  by the room's host as it starts a run or duel and told to its guests with the start. */
export const fight = { server: false };

/**
 * This game's part in the fight: the room's own in the lobby and in a fight its host runs; a guest's in a run whose
 * fight is the server's, the room's host's game too. Every check of who simulates the fight reads this, never the
 * room's role (which decides the room: its slots, colours, lobby, duels).
 */
/** A portal group has its own simulator. The village host still owns the room. */
export const expedition = { role: null as Role | null };
export const fightRole = (): Role => expedition.role ?? (fight.server && G.mode === 'run' && role.current !== 'solo' ? 'guest' : role.current);
/** `work` done as the guest of the fight this game still was when it was told of it (net/sync.ts `playOut`): the word
 *  that the fight is its own now came first, and a foe's death told before it would be counted, and paid, twice. */
export function asGuest(work: () => void): void {
  const own = expedition.role;
  expedition.role = 'guest';
  try { work(); } finally { expedition.role = own; }
}
export const fightGuest = (): boolean => fightRole() === 'guest';
export const fightHost = (): boolean => fightRole() === 'host';
/** The guests a host started a run with that aren't in it yet (still readying it: net/session.ts), by name tag. */
export const readying = { guests: [] as string[] };

/**
 * Whether this game, its own player out of the run, still runs the fight for partners playing on: the host's, until
 * the run is over. It can't go back to the lobby before them (it did, from the pause menu's Leave the run held a
 * second time: the guests' fight stopped where it stood, no wave to come and no end to send them back). An AI hero
 * driven here (`bot`) is no partner: its fight ends with this game's leaving (`aiHeroesLeave`).
 */
export const runsOthersFight = (): boolean =>
  fightHost() && G.mode === 'run' && !!G.run && G.run.phase !== 'over' && !G.player.inRun
  && G.players.some((p) => !p.local && !p.bot && p.inRun);

/** This game runs the world: always in the lobby (each practises on its own dummies), in a run unless a guest. */
export const simulates = (): boolean => G.mode === 'menu' || fightRole() !== 'guest';

/** Whether a player's skill deals its damage to the foes here: only its own game's (a partner's casts
 *  are replayed for show; its own game reports what they hit, net/sync), an AI hero's the game that drives him. */
export const dealsDamage = (by: Player): boolean => by.driven;

/** Whether a heal on `on` counts here: a hero is healed by his own game, as its screen shows the heal on him (a
 *  partner's healing beam is replayed here as every skill is), the way a blow on him is his own game's. */
export const healsHere = (on: Player): boolean => on.driven;

/** The heroes a foe's attack is judged against on this game: its own player's, and the AI heroes it drives (Versus,
 *  game/aiHeroes.ts). Each game judges the heroes it moves, as their screens would show the blow. */
export const heroesJudgedHere = (): Player[] => G.players.filter((p) => p.driven);

/** The hero judged here nearest (x, z) that's up, for an attack that follows one (a beam swung after him): this game's
 *  own while he's up, as before AI heroes, else the nearest AI hero it drives; this game's own (down or out) if none. */
export function heroJudgedNear(x: number, z: number): Player {
  if (G.player.active) return G.player;
  let best = G.player, near = Infinity;
  for (const p of G.players) {
    if (!p.driven || !p.active) continue;
    const d = Math.hypot(p.pos.x - x, p.pos.z - z);
    if (d < near) { near = d; best = p; }
  }
  return best;
}

/** Whether a player's skill wears the props down here: in a run where the fight is simulated (the
 *  props are the host's), in the lobby only the local player's. */
export const hurtsProps = (by: Player): boolean => (G.mode === 'run' ? fightRole() !== 'guest' : by.local);

/** The nearest player an enemy can go for from (x, z), or null. */
export function nearestPlayer(x: number, z: number): Player | null {
  let best: Player | null = null, bd = Infinity;
  for (const p of G.players) {
    if (!p.active) continue;
    const d = (p.pos.x - x) ** 2 + (p.pos.z - z) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
