// Agree on the visitor and the two speaking turns in a shared ward.
// A reply, a topic and the player's private history never travel.
import type { PlaceLife } from '../net/placeLife.ts';

const wards = ['castle', 'castleKeep', 'castleHigh', 'castleCellars'];
const channel = 'wardSpeakers';
interface Turn { a: string; b: string; voice: number }
interface Seat extends Turn { owner: string; since: number }
const same = (a: Turn, b: Turn) => a.a === b.a && a.b === b.b;
const equal = (a: Seat, b: Seat) => same(a, b) && a.voice === b.voice && a.owner === b.owner;

function turn(place: string, word: unknown): word is Turn {
  const t = word as Turn;
  const id = (s: string) => typeof s === 'string' && s.length <= 96 && s.startsWith(place + ':');
  return !!t && id(t.a) && (t.b === '' || id(t.b) && t.a !== t.b) &&
    (t.voice === 0 || t.voice === 1 || t.voice === 2 && !!t.b);
}

export function shareSpeakers(life: PlaceLife) {
  const requests = new Map<string, { turn: Turn; until: number }>();
  let seats: Seat[] = [], last: Turn | undefined, leader = '', told = 0;
  let dirty = false, shared = false;
  function clear() {
    requests.clear();
    seats = [];
    last = undefined;
    leader = '';
    shared = dirty = false;
  }
  function remember(data: unknown) {
    if (!Array.isArray(data)) return;
    seats = data.filter((s: Seat) => turn(life.place, s) && typeof s.owner === 'string' && Number.isFinite(s.since));
  }
  function hear(data: unknown) {
    remember(data);
    if (!seats.length && !life.catchingUp) life.beat(channel);
  }
  function request(owner: string, data: unknown) {
    if (!turn(life.place, data)) {
      if (requests.delete(owner)) dirty = true;
      return;
    }
    const prior = requests.get(owner);
    if (!prior || !same(prior.turn, data) || prior.turn.voice !== data.voice) dirty = true;
    const { a, b, voice } = data;
    requests.set(owner, { turn: { a, b, voice }, until: life.time + 2.6 });
  }
  for (const area of wards) life.lives(area, channel, {
    arrive: clear, whole: () => seats, take: remember, cue: hear, live() {}, said: request,
  });

  // One visitor can speak to a worker or overhear a pair. Take both
  // speakers together. A direct greeting always interrupts a pair.
  function decide() {
    const next: Seat[] = [];
    for (const [owner, { turn }] of requests) {
      const old = seats.find(s => s.owner === owner && same(s, turn));
      next.push({ ...turn, owner, since: old?.since ?? life.time });
    }
    next.sort((a, b) => +!!a.b - +!!b.b || a.since - b.since);
    const used = new Set<string>();
    const chosen = next.filter(({ a, b }) => {
      if (used.has(a) || used.has(b)) return false;
      used.add(a);
      if (b) used.add(b);
      return true;
    });
    dirty = false;
    if (chosen.length === seats.length && chosen.every((s, i) => equal(s, seats[i]))) return;
    seats = chosen;
    life.cue(channel, seats);
    if (!seats.length) life.beat(channel);
  }

  return (a = '', b = '', voice = 0) => {
    if (!wards.includes(life.place) || !life.shared) {
      if (shared) {
        clear();
        if (wards.includes(life.place)) life.beat(channel);
      }
      return seats;
    }
    shared = true;
    const others = life.partners;
    if (leader !== life.lead) {
      leader = life.lead;
      last = undefined;
      if (life.leads) {
        // Retain turns during leadership transfer until a partner's next
        // heartbeat. A former visitor cannot reserve the room indefinitely.
        for (const s of seats) if (s.owner !== life.me && !requests.has(s.owner)) request(s.owner, s);
        dirty = true;
      } else requests.clear();
    }
    if (a && !a.startsWith(life.place + ':')) a = '';
    if (a ? !last || last.a !== a || last.b !== b || last.voice !== voice ||
        Math.abs(life.time - told) >= 1 : !!last) {
      last = a ? { a, b, voice } : undefined;
      told = life.time;
      life.tell(channel, last ?? null);
    }
    if (life.leads) {
      for (const [owner, { until }] of requests) {
        if (until < life.time || owner !== life.me && !others.some(p => p.id === owner)) {
          requests.delete(owner);
          dirty = true;
        }
      }
      if (dirty) decide();
    }
    return seats;
  };
}
