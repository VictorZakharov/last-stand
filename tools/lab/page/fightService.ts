// `lab fightservice`'s side of a page (tools/lab/node/fightService.mjs): Play together's create page with its
// Dedicated server ticked by the player's own click, what the game knows of the fight's server, a player's page posing
// as the server, the run started and the room left. Play together itself is driven by `rooms.ts`'s steps.
import { G } from '../../../src/state';
import { fight, fightRole } from '../../../src/net/role';
import { fightServer } from '../../../src/net/fightServer';
import { leaveRoom, session } from '../../../src/net/session';
import { serverDrops } from '../../../src/net/netlog';
import { PROTOCOL } from '../../../src/net/protocol';
import { takeoverFaults } from '../../../src/net/fightTakeover';
import { roomEventFaults, roomEventsSeen } from '../../../src/stats/roomEvents';
import { pressHeld } from './holdPress';
import { roomsCreate, roomsOpen } from './rooms';
import type { Lab } from './lab';

/** What a game knows of the fight's server and its run. */
export interface FightServiceState {
  session: string;
  code: string;
  partners: number;
  /** the server's peer id as this game has it, and the service's answer to its host's ask */
  server: string;
  answer: string;
  /** how often its link to the relay was lost in this room */
  drops: number;
  /** what the room's view says of its fights */
  kindLine: string;
  /** this run's fight the server's, this game's part in it */
  onServer: boolean;
  role: string;
  mode: string;
  phase: string;
  /** the run's wave, and whether this game's hero is out of it ('' in it: 'banked', 'dead', 'watching') */
  wave: number;
  out: string;
  /** the foes standing on its screen, and how many are copies (`Enemy.net`) */
  foes: number;
  copies: number;
  /** the names of the foes standing that are no copies */
  own: string[];
  /** the room events this game counted for the dashboard (src/stats/roomEvents.ts), oldest first */
  events: string[];
}

/** Read the fight service state on the current client. */
export function fightServiceState(): FightServiceState {
  // (a partner's stand-in for friendly fire stands among the foes, game/friendlyFire.ts: no foe of the fight's)
  const standing = G.enemies.filter((foe) => foe.alive && !foe.standIn);
  const line = document.querySelector('#coop .coop-room-kind');
  // (its parts apart, as its line break shows them: its text alone runs them together)
  const lineText = [...(line?.childNodes ?? [])].map((part) => part.textContent ?? '').join(' ');
  return {
    session: session.status,
    code: session.code,
    partners: session.peers.size,
    server: fightServer.id,
    answer: fightServer.answer,
    drops: serverDrops(),
    kindLine: lineText.replace(/\s+/g, ' ').trim(),
    onServer: fight.server,
    role: fightRole(),
    mode: G.mode,
    phase: G.run?.phase ?? '',
    wave: G.run?.wave ?? 0,
    out: G.player.out ?? '',
    foes: standing.length,
    copies: standing.filter((foe) => foe.net).length,
    own: standing.filter((foe) => !foe.net).map((foe) => foe.def.name),
    events: [...roomEventsSeen],
  };
}

/** A room opened from the create page with Dedicated server ticked (`server`), by the player's own clicks. */
export async function fightServiceCreate(
  lab: Lab, plan: { tag: string; kind: string; name: string; password: string; max: number; server: boolean },
): Promise<void> {
  roomsOpen();
  const tab = document.querySelector<HTMLElement>('#coop .coop-tab[data-pane="create"]');
  if (tab) await lab.clickOn(tab);
  const tick = document.querySelector<HTMLInputElement>('#coop-room-server');
  if (!tick) throw new Error('lab: fightservice: no Dedicated server on the create page');
  if (tick.checked !== plan.server) await lab.clickOn(tick);
  await roomsCreate(lab, plan);
}

/** a player's own socket posing as the fight server (`fightServiceForge`), or none */
let forger: WebSocket | null = null;

/** A bare socket into room `code` on `server` as peer `id`, saying it's the fight server in its hello to everyone
 *  (on), or it gone (off). Resolves once it's said it, or gone. */
export async function fightServiceForge(
  _lab: Lab,
  forge: { server: string; code: string; id: string; on: boolean }
): Promise<void> {
  if (!forge.on) {
    const leaving = forger;
    forger = null;
    // (gone already where the relay turned it away: a room it found full)
    if (!leaving || leaving.readyState === WebSocket.CLOSED) return;
    const gone = new Promise((resolve) => leaving.addEventListener('close', resolve, { once: true }));
    leaving.close(1000, 'left');
    await gone;
    return;
  }
  const socket = new WebSocket(`${forge.server}/room/last-stand-coop-1/${forge.code}?id=${forge.id}`);
  forger = socket;
  await new Promise<void>((resolve, reject) => {
    socket.addEventListener('message', () => resolve(), { once: true });
    socket.addEventListener(
      'close',
      () => reject(new Error('lab: fightservice: the relay turned the forger away')),
      { once: true }
    );
  });
  socket.send(JSON.stringify({ ch: 'hello', d: { v: PROTOCOL, fs: 1 } }));
}

/** The canary's fault: the run ended as the fight server goes, as it was before the host's game took the fight on. */
export function fightServiceOldLoss(_lab: Lab, fault: { on: boolean }): void {
  takeoverFaults.endRun = fault.on;
}

/** The room events counted so far forgotten, and the canary's (an event dropped, `drop` its name; '' none). */
export function fightServiceEvents(_lab: Lab, set: { drop: string }): void {
  roomEventsSeen.length = 0;
  roomEventFaults.drop = set.drop;
}

/** The host's Start pressed. */
export function fightServiceStart(): void {
  document.getElementById('btn-start')?.click();
}

/** The pause menu's Leave the run pressed (held, as it acts), the room kept: the hero out of the run, which ends once
 *  no hero is in it. */
export async function fightServiceAbandon(lab: Lab): Promise<void> {
  if (G.mode !== 'run') return;
  await lab.step(1, () => ({ keys: ['escape'] }));
  const leave = document.getElementById('btn-abandon');
  if (!leave) throw new Error('lab: fightservice: no Leave the run in the pause menu');
  await pressHeld(leave);
}

/** The room left, as Leave room leaves it, and a run under way abandoned. */
export async function fightServiceLeave(lab: Lab): Promise<void> {
  leaveRoom();
  // (a run under way goes on solo once the room is left: left, as the next step starts a run of its own)
  if (G.mode === 'run') await lab.abandonRun();
}
