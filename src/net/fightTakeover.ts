// The fight's server gone in the middle of a run (a deploy replacing the fight service, a crash, the relay restarted
// under it): the room's host's game takes the fight on from where the server's last report had it, and every guest
// plays the host's reports again, as in a run fought without the server (net/fightServer.ts). Each game learns of it
// by itself, as the relay says the server's peer left the room (`peerLeft` in net/session.ts). The run ended for the
// whole room before, as the host's leaving ends one, the guests told "The host left the game", and the host's game
// stood on with the server's foes frozen and nothing simulating them (`lab fightservice`'s lost step).
import { G } from '../state';
import { fight, role } from './role';
import { idsAfter } from '../entities/enemy';
import { takeOverWave } from '../game/run';
import { COOP } from '../data/balance';
import { fightServer } from './fightServer';
import { fightTakenUp, reportsLetGo } from './sync';
import { Timeline } from './timeline';
import { netLog } from './netlog';

/** the lab's canary alone: the run ended as the server goes, as it was before */
export const takeoverFaults = { endRun: false };

/** The server gone mid-run: the fight the host's from now on, taken on by the host's game, followed by a guest's.
 *  Whether it was (false: the run is to end, as before). */
export function serverGoneMidRun(): boolean {
  if (takeoverFaults.endRun) return false;
  fight.server = false;
  // The duel clock and score are already on every game. There is no wave to rebuild.
  if (G.run?.duel) {
    if (role.current === 'host') G.run.duel.judgeAt = G.time;
  } else fightHandedOn(role.current === 'host');
  netLog(role.current === 'host' ? 'the fight server left: this game takes the fight on' : 'the fight server left: the host takes the fight on');
  return true;
}

/** The server's fight taken up again from its save after its server was lost (a Patch room's `fight-resumed`,
 *  server/patch/recovery.js), its clock up to a second and all the while it was gone behind the one we played it by.
 *  Whether our hero's fall must be said again. */
export function serverTakenUp(m: Record<string, unknown>): boolean {
  fightServer.clock = new Timeline(1000 / COOP.sendRate);
  const down: number[] = Array.isArray(m.down) ? m.down : [];
  fightTakenUp(down);
  netLog('the fight server took the fight up again from its save');
  return !G.player.alive && !G.player.out && !down.includes(G.player.slot);
}

/** The fight that another game simulated (the server, or the room's host gone: net/hostHandover.ts) handed on, to
 *  this game (`ours`) or to the room's host's, which this game follows from now on. */
export function fightHandedOn(ours: boolean): void {
  const { bossCame } = reportsLetGo();
  if (ours) takeOver(bossCame);
  // (each copy eased from where it stands onto the new reports: they're stamped by another game's clock)
  else for (const e of G.enemies) if (e.net) e.handOff = true;
}

/** The host's game: every copy of the server's foes made a foe of its own, as it stands (its id kept: each guest's
 *  copy of it is the same foe), and the wave taken on with what was still to come of it. */
function takeOver(bossCame: boolean): void {
  const r = G.run;
  if (!r) return;
  let standing = 0;
  let highest = 0;
  for (const e of G.enemies) {
    highest = Math.max(highest, e.id);
    if (!e.net) continue;
    e.net = null;
    e.ownFor = -1;
    e.handOff = false;
    if (e.alive && !e.ally) standing++;
  }
  // (the foes this game makes from now on take ids none of the server's had)
  idsAfter(highest);
  takeOverWave(Math.max(0, r.remaining - standing), !bossCame);
}
