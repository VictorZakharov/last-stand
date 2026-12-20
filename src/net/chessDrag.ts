// A drag is a short-lived visual hint. Only the usual validated ply can move a man.
// Send positions relative to the board in millimetres, never a screen ray or a hero pose.
import { chessMatch, chessPartners, partnerHere, watchedGame } from './chessMatch';
import { fourMatch } from './fourChess';
import { onMessages } from './messages';
import { selfId, sendTavern } from './session';
import { BOARD } from '../world/chessTable';
import { cell } from '../world/fourTray';
import { G } from '../state';

interface Drag { id: string; ply: number; sq: number; x: number; z: number }
let mine: Drag | undefined, sent: Drag | undefined, sentAt = 0;
let theirs: (Drag & { from: string; until: number }) | undefined;

export function pointDrag(sq: number, aim: { x: number; z: number }) {
  const t = fourMatch(), m = chessMatch();
  if (!t && (!m || !selfId())) return;
  const id = t ? t.id : m!.id, ply = t ? t.game.ply : m!.game.moves.length;
  mine = { id, ply, sq, x: Math.round(aim.x * 1000), z: Math.round(aim.z * 1000) };
}

function publish(d: Drag, cancel = false) {
  const table = fourMatch(), m = chessMatch();
  const ids = table ? table.players.filter(id => id && id !== selfId())
    : m?.venue === 'home' ? (m.with ? [m.with] : []) : chessPartners().map(p => p.id);
  if (ids.length) sendTavern({ t: 'chDrag', ...d, cancel }, ids);
}

export function stopDrag(cancel = true) {
  if (cancel && sent && sent.id === (fourMatch() ?? chessMatch())?.id) publish(sent, true);
  mine = sent = undefined;
}

// Coalesce pointer events to 20 Hz. A quiet hold refreshes the receiver's lease.
export function sendDrag() {
  if (!mine) return;
  const t = fourMatch(), m = chessMatch();
  if (t ? t.id !== mine.id || t.game.ply !== mine.ply || t.phase !== 'play' || t.game.turn !== t.mine
    : !m || m.id !== mine.id || m.game.moves.length !== mine.ply || m.phase !== 'playing') {
    stopDrag(false);
    return;
  }
  const now = performance.now();
  const same = sent && mine.sq === sent.sq && mine.x === sent.x && mine.z === sent.z;
  if (sent && now - sentAt < (same ? 300 : 50)) return;
  publish(mine);
  sent = mine;
  sentAt = now;
}

onMessages(['chDrag'], ({ id, ply, sq, x, z, cancel }, from) => {
  const t = fourMatch(), m = chessMatch(), w = !t && !m ? watchedGame() : null;
  if (!partnerHere(from)) return;
  if (typeof sq !== 'number' || !Number.isInteger(sq) || typeof id !== 'string' || typeof ply !== 'number') return;
  if (t) {
    const g = t.game;
    if (t.phase !== 'play' || t.id !== id || t.venue !== G.arena.room || g.ply !== ply || g.over ||
        t.players[g.turn] !== from || g.board[sq]?.side !== g.turn) return;
  } else {
    const match = m ?? w;
    if (!match || match.id !== id || match.game.moves.length !== ply || match.game.ending) return;
    const g = match.game;
    if (m ? m.phase !== 'playing' || m.with !== from || m.me === g.turn
      : !w?.tellers.has(from) || w.sides[g.turn].player !== from) return;
    if (g.pos.board[sq]?.c !== g.turn) return;
  }
  if (cancel === true) {
    if (theirs?.from === from && theirs.sq === sq) theirs = undefined;
    return;
  }
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isInteger(x) || !Number.isInteger(z)) return;
  const outside = Math.max(Math.abs(x), Math.abs(z)), inside = Math.min(Math.abs(x), Math.abs(z));
  if (t ? outside > 7000 * cell || inside > 4000 * cell : outside > 4000 * BOARD.sq) return;
  theirs = { from, id, ply, sq, x, z, until: performance.now() + 1200 };
});

export function localDrag() { return mine; }

export function remoteDrag(id: string, ply: number) {
  if (theirs && (theirs.id !== id || theirs.ply !== ply || performance.now() >= theirs.until)) theirs = undefined;
  return theirs;
}
