// Talk and the room's chessboard both invite the same opponent at the same table.
import { onErrand, PLAYERS, type Villager } from '../../../chess/villagers';
import { G } from '../../../state';
import { chessMatch, closeMatch, matchBusy, playGhost, watchedGame } from '../../../net/chessMatch';
import { endVisit, invitePlayer, visiting } from '../../../world/chessVisit';
import { chessSpot, chessTable, piecesMoving, selectTable } from '../../../world/chessTable';
import { seatTaken } from '../../../world/seats';
import { inCheck } from '../../../chess/rules';
import { tellVisit } from '../../../net/chessVisitors';
import { banner } from '../../hud';
import { dialogOpen } from '../../dialogs';

let started = false;

export function requestGame(id: Villager): void {
  const p = PLAYERS[id];
  if (G.arena.room !== p.home) return;
  const errand = onErrand(id);
  if (errand) { banner(p.name, errand); return; }
  const waiting = visiting();
  if (waiting && !waiting.returning) return;
  if (waiting || matchBusy() || watchedGame()) {
    banner('Chess', waiting ? `${PLAYERS[waiting.id].name} is returning to work. Please wait.` : 'A game is already under way.');
    return;
  }
  closeMatch();
  selectTable(p.home);
  const side = G.player.sitting.seat === chessTable()?.seats.b ? 'b' : 'w';
  const spot = chessSpot(side);
  if (!spot || seatTaken(spot, G.player)) { banner('Chess', 'This seat is taken.'); return; }
  invitePlayer(id, side);
  if (!visiting()) { banner('Chess', 'Try again when your opponent is ready.'); return; }
  started = false;
  G.player.walkTo = null;
  G.player.sitting.takeSeat(G.player, spot);
}

/** The visitor walks home independently. Only release the hero if no table is holding the seat. */
export function finishVisit(keepSeat = false): void {
  const guest = visiting();
  if (!guest || guest.returning) return;
  if (!keepSeat && G.player?.sitting.guided) G.player.sitting.stand();
  started = false;
  guest.leave();
}

export function stepVisit(dt: number, open: boolean, carrying: boolean): void {
  const guest = visiting();
  if (!guest) return;
  const { id, venue } = guest;
  const m = chessMatch();
  if (G.mode === 'run' || G.arena.room !== venue) {
    tellVisit(guest, false, false, true);
    if (m?.visitor && m.phase === 'over') closeMatch();
    if (G.player.sitting.guided) G.player.sitting.clear();
    started = false;
    endVisit();
    return;
  }
  if (guest.returning) {
    const home = guest.update(dt);
    tellVisit(guest, false, false, home);
    if (home) endVisit();
    return;
  }
  if (!G.player.sitting.guided || (!started && (m || guest.elapsed > 45 || watchedGame()))) {
    finishVisit(open);
    return;
  }
  const game = m?.game, pos = game?.pos;
  const danger = pos && (inCheck(pos, guest.side === 'w' ? 'b' : 'w') ||
    pos.board.reduce((n, p) => !p ? n : n + (p.c === guest.side ? 1 : -1) * ({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 })[p.k], 0) >= 5);
  const thinking = !!game && game.turn !== guest.side && !piecesMoving();
  guest.update(dt, thinking, danger);
  tellVisit(guest, thinking, !!danger);
  if (started) {
    if (!m?.visitor || (m.phase === 'over' && !carrying)) finishVisit(open);
    return;
  }
  if (!guest.seated || !G.player.sitting.sat || (!open && dialogOpen())) return;
  started = true;
  playGhost(PLAYERS[id].level, { id, venue }, guest.side);
  if (!chessMatch()?.visitor) finishVisit(open);
}
