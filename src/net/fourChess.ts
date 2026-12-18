// The inviter orders moves on a reliable link. Every participant replays and checks
// each ply. No save data, equipment, wagers or Chess.com account are involved.
import { FourGame } from '../chess/four';
import { GHOST_LEVEL_IDS, type GhostLevel } from '../chess/ghost';
import { G } from '../state';
import { chessTable, fourSeats } from '../world/chessTable';
import { chessMatch, chessPartners, watchedGame } from './chessMatch';
import { onMessages } from './messages';
import { selfId, sendPeer } from './session';

interface Table {
  id: string;
  venue: string;
  leader: string;
  players: string[];
  invited: Map<string, number>;
  phase: 'invite' | 'lobby' | 'waiting' | 'play';
  game: FourGame;
  level: GhostLevel;
  mine: number;
}
let table: Table | null = null;
let next = 0;
// Keep the host's last choice across tables, independent of solo practice.
let preferred: GhostLevel = 'shade';
export function setFourLevel(level: GhostLevel) {
  if (table?.phase !== 'lobby' || !leading() || table.players.every(Boolean)) return;
  table.level = preferred = level;
}
export let revision = 0;
export const fourMatch = () => table;
const here = (id: string) => chessPartners().some(p => p.id === id);
const local = () => selfId() || 'local';
export const leading = () => table?.leader === local();
export const fourAvailable = () => G.mode === 'menu' && fourSeats().length === 4 &&
  chessTable()?.venue === G.arena?.room && !chessMatch() && !watchedGame() &&
  !fourSeats().some(seat => seat.reserved);
function send(id: string, action: string, fields = {}) {
  if (table && id && id !== local()) sendPeer({ t: 'fourChess', id: table.id, action, ...fields }, id);
}
function everyone(action: string, fields = {}) {
  if (table) for (const id of table.players) send(id, action, fields);
}
function open(id: string, leader: string, teams: boolean, mine: number): Table {
  revision++;
  return { id, leader, venue: G.arena.room!, mine, phase: 'invite', players: ['', '', '', ''],
    invited: new Map(), game: new FourGame(teams), level: preferred };
}
export function createFour(teams: boolean) {
  if (table || !fourAvailable()) return;
  const seat = fourSeats().findIndex(s => s === G.player.sitting.seat);
  table = open(local() + '.' + Date.now(), local(), teams, Math.max(0, seat));
  table.phase = 'lobby';
  table.players[table.mine] = local();
}
export function inviteFour(id: string) {
  if (!table || !leading() || table.phase !== 'lobby' || !here(id) || table.players.includes(id)
      || table.invited.has(id) || table.invited.size >= table.players.filter(p => !p).length) return;
  table.invited.set(id, performance.now());
  send(id, 'invite', { venue: table.venue, teams: table.game.teams });
  revision++;
}
export function joinFour() {
  if (table?.phase !== 'invite') return;
  table.phase = 'waiting';
  send(table.leader, 'join', { seat: fourSeats().findIndex(s => s === G.player.sitting.seat) });
  revision++;
}
export function leaveFour() {
  if (!table) return;
  if (leading()) {
    everyone('end');
    for (const id of table.invited.keys()) send(id, 'end');
  } else send(table.leader, 'leave');
  table = null;
  revision++;
}
function begin() {
  table!.phase = 'play';
  next = G.time * 1000 + 1800;
  revision++;
}
export function startFour() {
  if (!table || !leading() || table.phase !== 'lobby' || !fourAvailable()) return;
  for (const id of table.invited.keys()) send(id, 'end');
  table.invited.clear();
  everyone('start', { players: table.players, level: table.level });
  begin();
}
function commit(a: number, b: number) {
  const game = table!.game;
  if (!game.move(a, b)) return;
  if (leading()) everyone('played', { a, b, ply: game.ply });
  next = G.time * 1000 + 1450;
  revision++;
}
export function moveFour(a: number, b: number) {
  if (table?.phase !== 'play' || table.game.turn !== table.mine || !G.player.sitting.sat) return;
  if (leading()) commit(a, b);
  else send(table.leader, 'move', { a, b, ply: table.game.ply });
}

onMessages(['fourChess'], (m, from) => {
  if (m.action === 'invite') {
    if (!here(from) || typeof m.id !== 'string' || m.id.length > 128 || m.venue !== G.arena.room) return;
    if (table || !fourAvailable() || document.querySelector('.modal:not(.hidden):not(#chess)')) {
      sendPeer({ t: 'fourChess', id: m.id, action: 'leave' }, from);
      return;
    }
    table = open(m.id, from, m.teams === true, -1);
    return;
  }
  if (!table || table.id !== m.id) return;
  const t = table;
  if (leading()) {
    if (m.action === 'leave') {
      const i = t.players.indexOf(from);
      if (i >= 0 && t.phase === 'play') { leaveFour(); return; }
      if (i >= 0) t.players[i] = '';
      if (t.invited.delete(from) || i >= 0) revision++;
    } else if (m.action === 'join' && t.phase === 'lobby' && t.invited.delete(from) && here(from)) {
      // Opposite seats are partners. Prefer a chair already occupied by the joining player.
      const first = t.game.teams ? 2 : 1;
      const choices = [first, ...[1, 2, 3].filter(n => n !== first)].map(n => (n + t.mine) % 4);
      const seat = choices.find(i => i === m.seat && !t.players[i]) ?? choices.find(i => !t.players[i]);
      if (seat === undefined) { send(from, 'end'); return; }
      t.players[seat] = from;
      revision++;
    } else if (m.action === 'move' && t.phase === 'play' && t.players[t.game.turn] === from &&
      here(from) && m.ply === t.game.ply && typeof m.a === 'number' && typeof m.b === 'number') commit(m.a, m.b);
  } else if (from === t.leader) {
    if (m.action === 'end') { table = null; revision++; return; }
    if (!here(from)) return;
    if (m.action === 'start' && t.phase === 'waiting') {
      const ids = m.players;
      const level = GHOST_LEVEL_IDS.find(id => id === m.level);
      if (!level) { leaveFour(); return; }
      if (!Array.isArray(ids) || ids.length !== 4 || !ids.includes(from) || !ids.includes(local()) ||
        ids.some((id, i) => typeof id !== 'string' || (id && (ids.indexOf(id) !== i || (id !== local() && !here(id)))))) {
        leaveFour();
        return;
      }
      t.level = level;
      t.players = ids;
      t.mine = ids.indexOf(local());
      begin();
    } else if (m.action === 'played' && t.phase === 'play' && m.ply === t.game.ply + 1 &&
      typeof m.a === 'number' && typeof m.b === 'number') commit(m.a, m.b);
  }
});

export function stepFour() {
  const t = table;
  if (!t) return;
  if (G.mode !== 'menu' || G.arena.room !== t.venue || !fourSeats().length ||
    (!leading() && !here(t.leader)) || (leading() && !t.game.over && t.players.some(id => id && id !== local() && !here(id)))) {
    leaveFour();
    return;
  }
  for (const [id, sent] of t.invited) {
    if (!here(id) || performance.now() - sent > 45000) {
      t.invited.delete(id);
      send(id, 'end');
      revision++;
    }
  }
  if (!leading() || t.phase !== 'play' || t.game.over || t.players[t.game.turn] || !G.player.sitting.sat ||
    G.time * 1000 < next) return;
  const move = t.game.choose(t.level);
  if (move) commit(move.from, move.to);
}
