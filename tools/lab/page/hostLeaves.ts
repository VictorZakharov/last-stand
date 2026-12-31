// `lab hostleaves`'s side of a page (tools/lab/node/hostLeaves.mjs): what a game knows of its room and its host (whose
// the room is, its slot, its partners and the colours the room gave them) and of the run's fight, the canary's fault
// (the room broken up as its host leaves, as it was), and the room left. Play together itself is driven by `rooms.ts`'s
// steps and `fightService.ts`'s create page.
import { G } from '../../../src/state';
import { fight, fightRole, role } from '../../../src/net/role';
import { hostsRoom, leaveRoom, session } from '../../../src/net/session';
import { handoverFaults } from '../../../src/net/hostHandover';
import { fightServer } from '../../../src/net/fightServer';
import { MACHINE } from '../../../src/net/machinePower';
import type { Lab } from './lab';

/** What a game knows of its room, its host and the run's fight. */
export interface HostLeavesState {
  session: string;
  code: string;
  tag: string;
  /** the room's role this game plays, and the name tag of the hero it shows as the room's host ('' none) */
  roomRole: string;
  hostTag: string;
  /** how many of the heroes it shows wear the host's badge */
  badges: number;
  /** its own slot, and its partners' as name tag and slot */
  slot: number;
  partners: string[];
  /** whether every hero it shows wears a colour none of the others does */
  coloursApart: boolean;
  /** what this game last told the relay of its machine (ms; null nothing yet) */
  machineSaid: number | null;
  /** whether the room's fight server is in the room as this game knows it */
  serverIn: boolean;
  /** this run's fight: this game's part in it, whether it's the server's */
  fightRole: string;
  onServer: boolean;
  mode: string;
  phase: string;
  out: string;
  /** the foes standing on its screen, and how many are copies (`Enemy.net`) */
  foes: number;
  copies: number;
}

/** The name tag of the hero this game shows as the room's host. */
function hostTagShown(): string {
  if (role.current === 'host') return session.tag;
  return session.peers.get(session.hostId)?.tag ?? '';
}

/** Read the local party state when the host leaves. */
export function hostLeavesState(): HostLeavesState {
  // (a partner's stand-in for friendly fire stands among the foes, game/friendlyFire.ts: no foe of the fight's)
  const standing = G.enemies.filter((foe) => foe.alive && !foe.standIn);
  const colours = G.players.map((player) => player.colour);
  return {
    session: session.status,
    code: session.code,
    tag: session.tag,
    roomRole: role.current,
    hostTag: hostTagShown(),
    badges: G.players.filter((player) => hostsRoom(player)).length,
    slot: G.player.slot,
    partners: [...session.peers.values()].map((peer) => `${peer.tag} ${peer.slot}`).sort(),
    coloursApart: colours.every((colour) => colour !== null) && new Set(colours).size === colours.length,
    machineSaid: MACHINE.said,
    serverIn: fightServer.id !== '',
    fightRole: fightRole(),
    onServer: fight.server,
    mode: G.mode,
    phase: G.run?.phase ?? '',
    out: G.player.out ?? '',
    foes: standing.length,
    copies: standing.filter((foe) => foe.net).length,
  };
}

/** The canary's fault: the room broken up as its host leaves, as it was before it was handed on. */
export function hostLeavesBreakUp(_lab: Lab, fault: { on: boolean }): void {
  handoverFaults.breakUp = fault.on;
}

/** What this game says of its machine as it next joins a room (ms; null: its own measure). */
export function hostLeavesMachine(_lab: Lab, said: { ms: number | null }): void {
  MACHINE.sayInstead = said.ms;
}

/** The host's Start pressed. */
export function hostLeavesStart(): void {
  document.getElementById('btn-start')?.click();
}

/** The room left, as Leave room leaves it, and a run under way abandoned. */
export async function hostLeavesLeave(lab: Lab): Promise<void> {
  leaveRoom();
  // (a run under way goes on solo once the room is left: left, as the next step starts a run of its own)
  if (G.mode === 'run') await lab.abandonRun();
}
