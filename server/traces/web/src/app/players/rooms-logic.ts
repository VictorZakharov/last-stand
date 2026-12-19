// What the Players section's Co-op rooms part shows, made from the service's room event sums (stats.mjs, each day's
// `rooms`; the events are src/stats/roomEvents.ts's): pure, spec'd.
import { DaySums, ROOM_EVENTS, RoomEvent, Stats } from '../core/models';
import { Card } from './players-logic';

/** The span's days, oldest first (a day's span: today alone). */
const spanDays = (stats: Stats, span: number): DaySums[] => stats.days.slice(-span);

/** One kind's room sums over `days` (production's): every event, 0 where a day has none. */
export function roomSums(days: DaySums[]): Record<RoomEvent, number> {
  const total = Object.fromEntries(ROOM_EVENTS.map((event) => [event, 0])) as Record<RoomEvent, number>;
  for (const day of days) {
    for (const event of ROOM_EVENTS) total[event] += day.live.rooms?.[event] ?? 0;
  }
  return total;
}

const share = (part: number, whole: number): string => (whole ? `${Math.round((100 * part) / whole)}%` : '-');
const n = (value: number): string => value.toLocaleString();

/** The sums the cards and table read: how rooms were opened and fought, and each switch. */
function measures(r: Record<RoomEvent, number>) {
  const refused = r.off + r.busy + r.unanswered;
  return {
    opened: r.self + r.asked,
    refused,
    selfHosted: r.self + refused,
    onServer: r['run-server'] + r['group-server'],
    runs: r['run-server'] + r['run-self'] + r['group-server'] + r['group-self'],
    switched: r['took-over'] + r['group-took-over'],
  };
}

/** The Co-op rooms cards: rooms opened and how, the server's answers, whose game fought the runs, each switch. */
export function roomCards(stats: Stats, span: number): Card[] {
  const r = roomSums(spanDays(stats, span));
  const m = measures(r);
  return [
    { label: 'Rooms opened', value: n(m.opened), note: `${n(r.asked)} with Dedicated server ticked` },
    { label: 'Taken by our server', value: n(r.taken), note: `${share(r.taken, r.asked)} of those asked` },
    {
      label: 'Self-hosted', value: n(m.selfHosted),
      note: `${n(r.self)} by choice, ${n(m.refused)} the server couldn't take`,
    },
    {
      label: 'Server couldn\'t take', value: n(m.refused),
      note: `busy ${n(r.busy)} · off ${n(r.off)} · no answer ${n(r.unanswered)}`,
    },
    { label: 'Runs on our server', value: n(m.onServer), note: `${share(m.onServer, m.runs)} of ${n(m.runs)} runs` },
    { label: 'Switched mid-run', value: n(m.switched), note: 'server lost, a player\'s game took the fight on' },
    {
      label: 'Server left between runs', value: n(r.left),
      note: `back on our server ${n(r.retaken)} · stayed on the host ${n(r.lost)}`,
    },
    { label: 'Rooms handed on', value: n(r['handed-on']), note: 'the host left, another player hosts' },
    {
      label: 'Second server', value: n(r['second-taken']),
      note: `refused ${n(r['second-refused'])} (rooms of two portal groups)`,
    },
  ];
}

/** A row of the Co-op rooms table: a day's sums as text. */
export interface RoomsRow {
  day: string;
  opened: string;
  asked: string;
  taken: string;
  selfHosted: string;
  refused: string;
  runsServer: string;
  runsSelf: string;
  switched: string;
  left: string;
  retaken: string;
  handedOn: string;
}

/** The Co-op rooms table, newest day first. */
export const roomRows = (stats: Stats, span: number): RoomsRow[] =>
  spanDays(stats, span)
    .map((day) => {
      const r = roomSums([day]);
      const m = measures(r);
      return {
        day: day.day,
        opened: n(m.opened),
        asked: n(r.asked),
        taken: n(r.taken),
        selfHosted: n(m.selfHosted),
        refused: n(m.refused),
        runsServer: n(m.onServer),
        runsSelf: n(r['run-self'] + r['group-self']),
        switched: n(m.switched),
        left: n(r.left),
        retaken: n(r.retaken),
        handedOn: n(r['handed-on']),
      };
    })
    .reverse();
