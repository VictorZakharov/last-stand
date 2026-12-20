// What a player is in a Versus room, wherever players are listed (from play: "when selecting to play as foes.... it
// still shows I'm a mage in the list of players", "it shows "watching" at the top... but I'm not a spectator in
// versus mode"): a foe player is named by his side, never by his hero's class, and his state is the foe he plays.
// Read by the party's frames and the choice's line (ui/coop.ts), the room's cards, the scores and the party picker,
// so each says the same.
import { G } from '../state';
import type { Player } from '../entities/player';
import { onMobSide, possessedFoes, sideOf, versusOn } from '../net/versus';
import { session } from '../net/session';

/** The foes' side as a list names it, and its colour where a hero's class has its accent. */
export const FOES_SIDE = { name: 'Foes', accent: '#e0705a' } as const;

/** A lab canary's switch: off, every list names a foe player by his hero's class, and a portal asks him to choose a
 *  party, as they did. */
export const FOES_SHOWN = { on: true };

/** Whether player `p` plays the foes in this game's Versus room (an AI hero never does: he has no link). */
export function playsFoes(p: Player): boolean {
  if (!versusOn() || !FOES_SHOWN.on) return false;
  if (p.local) return sideOf() === 'mob';
  for (const peer of session.peers.values()) if (peer.player === p) return onMobSide(peer.id);
  return false;
}

/** What a list says a player is: his side for a foe player, else his hero's class. */
export const roleOf = (p: Player): string => (playsFoes(p) ? FOES_SIDE.name : p.cls.name);

/** His role's colour (a foe player's the side's, else his class's accent). */
export const roleAccent = (p: Player): string => (playsFoes(p) ? FOES_SIDE.accent : p.cls.accent);

/** A foe player's state: the foe he plays in a run, choosing one, or his side in the village. */
export function foesStateOf(p: Player): string {
  if (G.mode !== 'run') return 'Plays the foes';
  const tag = p.local ? session.tag : p.tag;
  const held = possessedFoes().find((f) => (p.local ? f.mine : f.tag === tag));
  return held ? `Playing ${held.foe.def.name}` : 'Choosing a foe';
}
