import { DaySums, KindSums, RoomSums, Stats } from '../core/models';
import { roomCards, roomRows, roomSums } from './rooms-logic';

const kind = (rooms?: RoomSums): KindSums => ({
  players: 0, minutes: 0, fight: 0, coop: 0, sessions: 0, newPlayers: 0, online: [], ...(rooms ? { rooms } : {}),
});

/** Days to 2026-11-20, each day's production room sums from `days` (oldest first); a test build's apart. */
function statsOf(days: (RoomSums | undefined)[]): Stats {
  const list: DaySums[] = days.map((rooms, i) => ({
    day: `2026-11-${String(21 - days.length + i).padStart(2, '0')}`,
    live: kind(rooms),
    test: kind({ asked: 50, taken: 50 }),
  }));
  const active = { day: 0, week: 0, month: 0 };
  return {
    now: '2026-11-20T12:00:00Z', slotMinutes: 5, online: { live: 0, test: 0 }, active: { live: active, test: active },
    days: list,
  };
}

const card = (stats: Stats, span: number, label: string) => roomCards(stats, span).find((c) => c.label === label);

describe('rooms logic', () => {
  it('sums production\'s events over the days, every event 0 where none came, a day before them too', () => {
    const sums = roomSums(statsOf([undefined, { asked: 2, taken: 1 }, { asked: 1, busy: 1 }]).days);
    expect([sums.asked, sums.taken, sums.busy, sums['took-over']]).toEqual([3, 1, 1, 0]);
  });

  it('counts rooms opened, taken, self-hosted by choice and refused, and runs on the server', () => {
    const stats = statsOf([
      { self: 2, asked: 4, taken: 2, busy: 1, unanswered: 1, 'run-server': 3, 'run-self': 1, 'group-server': 1 },
    ]);
    expect(card(stats, 1, 'Rooms opened')).toEqual({
      label: 'Rooms opened', value: '6', note: '4 with Dedicated server ticked',
    });
    expect(card(stats, 1, 'Taken by our server')?.note).toBe('50% of those asked');
    expect(card(stats, 1, 'Self-hosted')).toEqual({
      label: 'Self-hosted', value: '4', note: '2 by choice, 2 the server couldn\'t take',
    });
    expect(card(stats, 1, 'Server couldn\'t take')?.note).toBe('busy 1 · off 0 · no answer 1');
    expect(card(stats, 1, 'Runs on our server')).toEqual({
      label: 'Runs on our server', value: '4', note: '80% of 5 runs',
    });
  });

  it('counts the switches: mid-run takeovers, a server leaving between runs and coming back, rooms handed on', () => {
    const stats = statsOf([{ 'took-over': 1, 'group-took-over': 2, left: 3, retaken: 2, lost: 1, 'handed-on': 1 }]);
    expect(card(stats, 1, 'Switched mid-run')?.value).toBe('3');
    expect(card(stats, 1, 'Server left between runs')).toEqual({
      label: 'Server left between runs', value: '3', note: 'back on our server 2 · stayed on the host 1',
    });
    expect(card(stats, 1, 'Rooms handed on')?.value).toBe('1');
  });

  it('reads only the span\'s days, and no share where nothing was asked', () => {
    const stats = statsOf([{ asked: 5, taken: 5 }, { self: 1 }]);
    expect(card(stats, 1, 'Rooms opened')?.value).toBe('1');
    expect(card(stats, 1, 'Taken by our server')?.note).toBe('- of those asked');
    expect(card(stats, 2, 'Rooms opened')?.value).toBe('6');
  });

  it('makes a table row a day, newest first', () => {
    const rows = roomRows(statsOf([{ asked: 1, taken: 1, 'run-server': 2 }, { self: 1, 'run-self': 1 }]), 2);
    expect(rows.map((r) => r.day)).toEqual(['2026-11-20', '2026-11-19']);
    expect(rows[1]).toMatchObject({ opened: '1', asked: '1', taken: '1', runsServer: '2', runsSelf: '0' });
    expect(rows[0]).toMatchObject({ opened: '1', selfHosted: '1', runsSelf: '1' });
  });
});
