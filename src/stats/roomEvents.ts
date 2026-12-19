// Co-op rooms' events for the dashboard's Players section (src/stats/AGENTS.md, server/traces stats.mjs): how rooms
// are opened, what our fight server answers, whose game fights each run, and each switch between the two. Only the
// game that decides an event sends it (the room's host; a portal group's leader for its group), so each is counted
// once. An event is its name alone: no id, room, name tag or address rides along. Sent as the heartbeat is: never
// from the dev server or an automated browser, never once the player turned Anonymous play stats off.
import { serverHttp } from '../net/transport';
import { playStats, sendsStats } from './heartbeat';

/** The events, as the traces service takes them (`ROOM_EVENTS` in server/traces/stats.mjs holds the same list). */
export const ROOM_EVENTS = [
  /** a room opened without Dedicated server: its host's game fights its runs */
  'self',
  /** a room opened with Dedicated server ticked, and what the server answered: took it, none running, too busy, or
   *  no answer in time */
  'asked', 'taken', 'off', 'busy', 'unanswered',
  /** asked again once its server left (a deploy, a server's restart): taken again, or not (the host's game fights) */
  'retaken', 'lost',
  /** a room of two portal groups asking a second server for its second group */
  'second-taken', 'second-refused',
  /** a run of the room's started: fought on our server, or on its host's game */
  'run-server', 'run-self',
  /** a portal group of two or more left for its run: on one of the room's servers, or on its leader's game */
  'group-server', 'group-self',
  /** the server left mid-run and the host's (a group's leader's) game took the fight on: a switch from our server */
  'took-over', 'group-took-over',
  /** the server left between runs (its deploy let it finish its run first): the host asks again */
  'left',
  /** the room's host left and the relay handed the room on to another player's game */
  'handed-on',
] as const;
export type RoomEvent = (typeof ROOM_EVENTS)[number];

/** How long a send may take before it's let go. */
const TIMEOUT_MS = 10_000;
/** The most events kept for the lab to read. */
const KEEP = 100;

/** The events this page counted, newest last, for the lab (`lab fightservice`) to read: kept whether or not sent. */
export const roomEventsSeen: RoomEvent[] = [];

/** The lab's canary: an event dropped as though its call were missing. */
export const roomEventFaults = { drop: '' };

/** The answer of the service to a host's ask, as an event (the relay's `why`: 'off', 'busy...', else none in time). */
export function answerEvent(ok: boolean, why: string, again: boolean): RoomEvent {
  if (again) return ok ? 'retaken' : 'lost';
  if (ok) return 'taken';
  if (why === 'off') return 'off';
  return why.startsWith('busy') ? 'busy' : 'unanswered';
}

/** Counts `event` (sent where stats are on). Fails quietly: stats never get in the game's way. */
export function roomEvent(event: RoomEvent): void {
  if (roomEventFaults.drop === event) return;
  roomEventsSeen.push(event);
  if (roomEventsSeen.length > KEEP) roomEventsSeen.shift();
  if (!sendsStats() || playStats() === 'off') return;
  // (a plain request: a string body, no headers of its own, no cookies, so no preflight)
  fetch(`${serverHttp()}/traces/room`, {
    method: 'POST', body: JSON.stringify({ e: event }), cache: 'no-store', credentials: 'omit', keepalive: true,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => undefined);
}
