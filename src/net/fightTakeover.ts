// The fight's server gone in the middle of a run (a deploy replacing the fight service, a crash, the relay restarted
// under it): the room's host's game takes the fight on from where the server's last report had it, and every guest
// plays the host's reports again, as in a run fought without the server (net/fightServer.ts). Each game learns of it
// by itself, as the relay says the server's peer left the room (`peerLeft` in net/session.ts). The run ended for the
// whole room before, as the host's leaving ends one, the guests told "The host left the game", and the host's game
// stood on with the server's foes frozen and nothing simulating them (`lab fightservice`'s lost step).
import { G } from '../state';
import { fight, role } from './role';
import { idsAfter, type Enemy } from '../entities/enemy';
import { countKill, hostLeft, payOwed, takeOverWave, trialHandedOn } from '../game/run';
import { COOP } from '../data/balance';
import { fightServer } from './fightServer';
import { fightTakenUp, playOut, reportsLetGo, saidToOurselves } from './sync';
import { Timeline } from './timeline';
import { netLog } from './netlog';

/** the lab's canaries alone: the run ended as the server goes, what it had told but wasn't shown yet dropped, what it
 *  had still to give let go, and our own Continue still sent to it, as each was before */
export const takeoverFaults = { endRun: false, dropWaiting: false, leaveOwed: false, stillSending: false };

/** The server gone mid-run: the fight the host's from now on, taken on by the host's game, followed by a guest's.
 *  Whether it was (false: the run is to end, as before). */
export function serverGoneMidRun(): boolean {
  if (takeoverFaults.endRun) return false;
  // (while the fight is still the server's here: its loot keeps the ids it gave it)
  if (!G.run?.duel) playWaiting();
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

/** What the game that simulated the fight had told, still waiting for its moment here, played now. Dropped, as it was,
 *  the foes felled and the spoils found in its last moment were lost, and a wave won in it was never over here. */
const playWaiting = (): void => { if (!takeoverFaults.dropWaiting) playOut(true); };

/** The fight that another game simulated (the server, or the room's host gone: net/hostHandover.ts) handed on, to
 *  this game (`ours`) or to the room's host's, which this game follows from now on. Each gives its own hero what was
 *  still on its way to him. */
export function fightHandedOn(ours: boolean): void {
  playWaiting();
  const { bossCame, uncounted } = reportsLetGo();
  if (ours) {
    takeOver(bossCame, uncounted);
    if (!takeoverFaults.stillSending) saidToOurselves();
  }
  // (each copy eased from where it stands onto the new reports: they're stamped by another game's clock)
  else for (const e of G.enemies) if (e.net) e.handOff = true;
  if (!takeoverFaults.leaveOwed) payOwed();
  trialHandedOn();
}

/** The game that simulated the fight gone with no one to take it on: the run ends here, all that it had told and still
 *  owed the hero his to bank. */
export function fightEnded(): void {
  playWaiting();
  hostLeft();
}

/** The host's game: every copy of the server's foes made a foe of its own, as it stands (its id kept: each guest's
 *  copy of it is the same foe), and the wave taken on with what was still to come of it. `uncounted`: the foes felled
 *  here that the server's last count of the wave had standing. */
function takeOver(bossCame: boolean, uncounted: Enemy[]): void {
  const r = G.run;
  if (!r) return;
  uncounted.forEach(countKill);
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
  takeOverWave(Math.max(0, r.remaining - standing - uncounted.length), !bossCame);
}
