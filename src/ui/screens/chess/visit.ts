// Talk and the room's chessboard both invite the same opponent at the same table.
import { PLAYERS, type Villager } from '../../../chess/villagers';
import { G } from '../../../state';
import { chessMatch, closeMatch, matchBusy, playGhost, watchedGame } from '../../../net/chessMatch';
import { endVisit, invitePlayer, visiting } from '../../../world/chessVisit';
import { selectTable } from '../../../world/chessTable';
import { banner } from '../../hud';
import { dialogOpen } from '../../dialogs';

let started = false;

export function requestGame(id: Villager): void {
  const p = PLAYERS[id];
  if (G.arena.room !== p.home) return;
  const waiting = visiting();
  if (waiting || matchBusy() || (p.home === 'tavern' && watchedGame())) {
    banner('Chess', waiting ? `${PLAYERS[waiting.id].name} has already agreed to play.` : 'A game is already under way.');
    return;
  }
  closeMatch();
  selectTable(p.home);
  invitePlayer(id);
  if (!visiting()) { banner('Chess', 'Try again when your opponent is ready.'); return; }
  started = false;
  banner(p.name, 'Let’s take our seats.');
}

export function finishVisit(): void {
  if (!visiting()) return;
  if (started && G.player) G.player.sitting.clear();
  started = false;
  endVisit();
}

export function stepVisit(dt: number, open: boolean): void {
  const guest = visiting();
  if (!guest) return;
  const { id, venue } = guest;
  const m = chessMatch();
  if (G.mode === 'run' || G.arena.room !== venue ||
      (!started && (m || guest.elapsed > 45 || (venue === 'tavern' && watchedGame())))) {
    if (m?.visitor && m.phase === 'over') closeMatch();
    finishVisit();
    return;
  }
  guest.update(dt);
  if (started) {
    if (!m?.visitor || (!open && m.phase === 'over')) finishVisit();
    return;
  }
  if (!guest.seated || (!open && dialogOpen())) return;
  started = true;
  playGhost(PLAYERS[id].level, { id, venue });
  if (!chessMatch()?.visitor) finishVisit();
}
