// From an invitation in conversation to two occupied seats. The hero can follow a visitor to the inn
// at their own pace. A run, a different game or an abandoned invitation releases the villager.
import { PLAYERS, type Venue, type Villager } from '../../../chess/villagers';
import { G } from '../../../state';
import { goTo } from '../../../game/village';
import { chessMatch, closeMatch, matchBusy, playGhost, watchedGame } from '../../../net/chessMatch';
import { endVisit, hearthChair, invitePlayer, visiting } from '../../../world/chessVisit';
import { banner } from '../../hud';
import { dialogOpen } from '../../dialogs';

let fetching = false;
let waited = 0;
let started = false;

export function requestGame(id: Villager, venue: Venue): void {
  const waiting = visiting();
  if (waiting || matchBusy() || (venue === 'tavern' && watchedGame())) {
    banner('Chess', waiting ? `${PLAYERS[waiting.id].name} has already agreed to play.` : 'A game is already under way.');
    return;
  }
  closeMatch();
  invitePlayer(id, venue);
  if (!visiting()) { banner('Chess', 'Try again when your opponent is ready.'); return; }
  const p = PLAYERS[id];
  started = false;
  waited = 0;
  fetching = venue === 'library';
  if (fetching) {
    const chair = hearthChair();
    if (!chair) { endVisit(); return; }
    goTo(chair.ax - 0.85, chair.az);
    banner('Fetch the chair', 'Walk to the red armchair by the library fire.');
  } else if (venue !== p.home) banner(p.name, 'Follow me to the round table at the tavern.');
  else banner(p.name, 'Let’s take our seats.');
}

export function finishVisit(): void {
  if (!visiting()) return;
  if (started && G.player) G.player.sitting.clear();
  started = fetching = false;
  endVisit();
}

export function stepVisit(dt: number, open: boolean): void {
  const guest = visiting();
  if (!guest) return;
  const { id, venue } = guest;
  const m = chessMatch(), here = G.arena.room === venue;
  if (G.mode === 'run' || (!here && (started || venue !== 'tavern')) ||
      (!started && (m || guest.elapsed > 150 || (here && venue === 'tavern' && watchedGame())))) {
    if (m?.visitor && m.phase === 'over') closeMatch();
    finishVisit();
    return;
  }
  if (fetching) {
    waited += dt;
    if (waited > 30) {
      banner('Chess', 'Ask Hollis again when you’re ready.');
      finishVisit();
      return;
    }
    const chair = hearthChair()!;
    if (Math.hypot(G.player.pos.x - chair.ax, G.player.pos.z - chair.az) > 1.3) return;
    G.player.walkTo = null;
    fetching = false;
  }
  guest.update(dt);
  if (started) {
    if (!m?.visitor || (!open && m.phase === 'over')) finishVisit();
    return;
  }
  if (!guest.seated || !here || (!open && dialogOpen())) return;
  started = true;
  playGhost(PLAYERS[id].level, { id, venue });
  if (!chessMatch()?.visitor) finishVisit();
}
