// The homeowner arranges seats at home, the party host at the tavern. Only the Sun keeper holds the master deal.
import { privateTableSize, hostOf, partnersInTavern, selfId, sendPeer, session } from '../../../net/session';
import { inOwnHouse, sharesHome, visiting } from '../../../game/home';
import { watchRoom } from '../../../world/wordwatchSeats';
import { isGuest, isHost } from '../../../net/role';
import { onMessages } from '../../../net/messages';
import { actor, complete, deal, keeper, play, view, type Deal, type Move, type Seat, type View } from './rules';
import { SIDE, SEALS } from '../../../data/wordwatch';

// Physical stools never change when players swap jobs. Only the elected Sun keeper deals.
export interface Place extends Seat { chair: number; role: number }
export interface Table { seats: Place[]; game?: View }
let sitting = false, owner = '', local = '', round = '';
let master: Deal | undefined;
let refresh: (t: Table) => void;
let state: Table = { seats: [] };
let retry = 0;
let limit = 4;
let requestedChair: number | undefined;
const tableOwner = () => watchRoom() === 'home' ? visiting || local : isGuest() ? hostOf() : local;
const together = (id: string) => {
  if (watchRoom() === 'tavern') return partnersInTavern().some(s => s.id === id);
  const peer = session.peers.get(id);
  return !!peer?.player && !peer.inRun && inOwnHouse(peer.room) && sharesHome(local, id, peer.visiting ?? '');
};
function sendAtTable(message: Record<string, unknown>, id: string): void {
  if (together(id)) sendPeer(watchRoom() === 'home' ? { ...message, home: owner } : message, id);
}
export const capacity = () => limit;
export function resizeTable(n: number): boolean {
  if (!sitting || !host() || round || n < state.seats.length || n < 4 || n > 8) return false;
  if (isHost() && session.max === 4 && session.kind === 'private') {
    if (!privateTableSize(n)) return false;
  } else if (n > Math.max(session.max, session.peers.size + 1)) return false;
  limit = n;
  roster(state.seats);
  return true;
}
export const mySeat = () => (state.game?.seats ?? state.seats).findIndex(s => s.id === local);
export const myPlace = () => state.seats.find(s => s.id === local);
export const seated = () => sitting;
export const locked = () => !!round && !state.game?.result;
export const host = () => owner === local;
export const lineup = (seats: Place[]) => [...seats].sort((a, b) => a.role - b.role);
export const ready = complete;
const dealer = () => state.seats.find(s => s.role === 0)?.id;

function publish(only?: string): void {
  if (!master) return;
  for (const { id } of master.seats) {
    if (only && id !== only) continue;
    const game = view(master, id);
    if (id === local) {
      state = { seats: state.seats, game };
      refresh(state);
    } else sendAtTable({ t: 'watchBoard', game }, id);
  }
}

function receive(seats: Place[], key: string): void {
  state = { seats };
  round = key;
  master = undefined;
  if (round && dealer() === local) {
    master = deal(lineup(seats));
    master.round = key;
    publish();
  } else refresh(state);
}

function roster(seats: Place[], key = ''): void {
  for (const s of seats) if (s.id !== local) sendAtTable({ t: 'watchSeats', seats, key, limit }, s.id);
  receive(seats, key);
}

function request(kind: string, role = -1): void {
  if (owner) sendAtTable({ t: 'watchPlay', kind, role, round, chair: kind === 'sit' ? requestedChair : undefined }, owner);
}

export function sit(update: typeof refresh, chair?: number): void {
  requestedChair = chair;
  limit = 4;
  refresh = update;
  sitting = true;
  local = selfId() || 'solo';
  owner = tableOwner();
  const seats = host() ? [{ id: local, name: session.tag || 'You', role: -1, chair: chair ?? 0 }] : [];
  state = { seats };
  retry = performance.now();
  if (!host()) request('sit');
  if (!isGuest() && !isHost()) start();
  else refresh(state);
}

export function leave(): void {
  if (!sitting) return;
  if (host() && isHost() && limit > 4) privateTableSize(4);
  limit = 4;
  if (!host()) request('leave');
  else for (const s of state.seats.slice(1)) sendAtTable({ t: 'watchSeats', closed: true }, s.id);
  sitting = false;
  master = undefined;
  round = '';
  state = { seats: [] };
}

function choose(id: string, role: number): void {
  const seats = state.seats;
  if (round || !Number.isInteger(role) || role < -1 || role >= Math.min(4, seats.length) || !seats.some(s => s.id === id)) return;
  if (role >= 0 && seats.filter(s => s.role === role && s.id !== id).length >= (seats.length > 4 ? 2 : 1)) return;
  roster(seats.map(s => s.id !== id ? s : { ...s, role: s.role === role ? -1 : role }));
}

export function claim(role: number): void {
  if (host()) choose(local, role);
  else request('claim', role);
}

export function start(): void {
  if (!host() || !sitting || locked()) return;
  if (!isHost() && !isGuest()) {
    master = deal(state.seats);
    round = master.round;
    publish();
  } else if (round) roster(state.seats);
  else if (ready(state.seats)) roster(state.seats, crypto.randomUUID());
}

export function move(m: Move): void {
  const game = state.game;
  if (!game || actor(game) !== mySeat()) return;
  if (master) {
    if (play(master, local, game.revision, m)) publish();
  } else sendAtTable({ t: 'watchPlay', kind: 'move', move: m, round, revision: game.revision }, game.seats[0].id);
}

function remove(id: string): void {
  if (!state.seats.some(s => s.id === id)) return;
  roster(state.seats.filter(s => s.id !== id).map(s => ({ ...s, role: -1 })));
}

function validSeats(seats: Place[]): boolean {
  return Array.isArray(seats) && seats.length <= 8 && seats[0]?.id === owner &&
    seats.every(s => s && typeof s.id === 'string' && typeof s.name === 'string' && s.name.length <= 64 &&
      Number.isInteger(s.chair) && s.chair >= 0 && s.chair < 8 && Number.isInteger(s.role) && s.role >= -1 && s.role < Math.min(4, seats.length)) &&
    new Set(seats.map(s => s.chair)).size === seats.length && seats.some(s => s.id === local) && new Set(seats.map(s => s.id)).size === seats.length;
}

function valid(seats: Seat[], game: View): boolean {
  const seat = seats.findIndex(s => s.id === local);
  if (!game || game.round !== round || seat < 1 || game.revision <= (state.game?.revision ?? -1)) return false;
  if (!Array.isArray(game.cards) || game.cards.length !== SIDE ** 2 || !Array.isArray(game.history)
      || game.history.length > 12 || !game.history.every(line => typeof line === 'string' && line.length <= 48)
      || ![game.round, game.result, game.clue].every(s => typeof s === 'string' && s.length <= 64)
      || ![game.left, game.calls, game.count, game.last, game.revision].every(Number.isSafeInteger)
      || !['sun', 'moon'].includes(game.turn)) return false;
  game.seats = seats;
  return !!seats[actor(game)] && game.cards.every(c => c && typeof c.word === 'string' && /^[a-z]{2,12}$/.test(c.word)
    && typeof c.shown === 'boolean' && (c.shown || keeper(game, seat) ? !!c.seal && Object.hasOwn(SEALS, c.seal) : c.seal === undefined));
}

onMessages(['watchPlay', 'watchBoard', 'watchSeats'], (m, from, player) => {
  if (!sitting || !player || m.home !== (watchRoom() === 'home' ? owner : undefined) || !together(from)) return;
  if (m.t === 'watchSeats' && !host() && from === owner) {
    if (m.closed) return receive([], '');
    const list = m.seats as Place[];
    if (typeof m.key === 'string' && validSeats(list) && (!m.key || ready(list)) &&
        typeof m.limit === 'number' && Number.isInteger(m.limit) && m.limit >= Math.max(4, list.length) && m.limit <= 8) {
      limit = m.limit;
      receive(list, m.key);
    }
    return;
  }
  if (m.t === 'watchBoard' && round && from === dealer()) {
    const game = m.game as View;
    if (valid(lineup(state.seats), game)) {
      state = { seats: state.seats, game };
      refresh(state);
    }
    return;
  }
  if (m.t !== 'watchPlay') return;
  if (round && master && m.round === round) {
    if (m.kind === 'sync') return publish(from);
    if (m.kind === 'move' && play(master, from, m.revision as number, m.move as Move)) publish();
  }
  if (!host()) return;
  if (m.kind === 'leave') return remove(from);
  const seats = state.seats;
  if (m.kind === 'claim' && m.round === round) choose(from, m.role as number);
  if (m.kind !== 'sit' || seats.some(s => s.id === from) || seats.length >= limit || round) return;
  const free = (i: number) => !seats.some(s => s.chair === i);
  const chair = typeof m.chair === 'number' && Number.isInteger(m.chair) && m.chair >= 0 && m.chair < 4 && free(m.chair)
    ? m.chair : [0, 1, 2, 3, 4, 5, 6, 7].find(free)!;
  // Joining a fourth changes the third job from reader to keeper. Require a new choice.
  roster([...seats.map(s => seats.length === 3 && s.role === 2 ? { ...s, role: -1 } : s),
    { id: from, name: player.tag || player.cls.name, role: -1, chair }]);
});

export function connected(): boolean {
  if ((selfId() || 'solo') !== local || tableOwner() !== owner) return false;
  if (performance.now() - retry < 1000) return true;
  retry = performance.now();
  if (!host() && !state.seats.length) request('sit');
  // The first private view can beat the host's seating notice on another connection.
  if (round && !state.game && dealer()) sendAtTable({ t: 'watchPlay', kind: 'sync', round }, dealer()!);
  if (host()) {
    for (const s of state.seats.slice(1)) if (!together(s.id)) remove(s.id);
  } else if (state.seats.length && !together(owner)) {
    receive([], '');
  }
  return true;
}
