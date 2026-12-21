// The room's host gone, the room handed on (the protocol's part `host-handover-1`): the relay names the player in the
// room longest, whose socket is open, as its host with the old host's leave (`heir`, `server/relay`), and every game
// takes that word alike, so no game votes or guesses. The heir's game becomes the room's host (its slots, colours,
// card, trades, the tavern, the fights on our server: `becomeHost` in net/session.ts) and every other guest's follows
// it. A run under way goes on: its fight on our server stays the server's; one the old host's game simulated is the
// new host's, taken on as the server's going hands it on (net/fightTakeover.ts). A host-run duel ends. Before, a
// room broke up as its host left, every guest's run ended with "The host left the game" and each was back alone.
import { G } from '../state';
import { fight } from './role';
import { fightHandedOn } from './fightTakeover';
import { netLog } from './netlog';

/** the lab's canary alone: the room broken up as its host leaves, as it was before it was handed on */
export const handoverFaults = { breakUp: false };

/** Whether the room goes on as its host leaves: the relay named an heir, this game is in the room (welcomed), and the
 *  canary's fault isn't set. */
export const handedOn = (heir: string, joined: boolean): boolean => heir !== '' && joined && !handoverFaults.breakUp;

/**
 * The run under way as the room is handed on (`ours`: to this game): a fight the old host's game simulated taken on
 * by the new host's, every other game following it; one on our server left as it is. A duel the old host judged
 * ends (`endDuel`): its rounds were his to rule. Whether the run goes on.
 */
export function runHandedOn(ours: boolean, endDuel: () => void): boolean {
  if (G.mode !== 'run' || !G.run) return true;
  if (G.run.duel && !fight.server) {
    endDuel();
    return false;
  }
  if (fight.server) return true;
  fightHandedOn(ours);
  netLog(ours ? 'the room is ours now: this game runs the fight' : 'the room handed on: the new host runs the fight');
  return true;
}

/** What the chat says as the room is handed on to this game (`ours`) or to the partner tagged `tag`. */
export const handoverNote = (ours: boolean, tag: string): string =>
  ours ? 'You are the host now.' : `${tag || 'A partner'} is the host now.`;
