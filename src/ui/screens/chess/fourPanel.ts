// Four-player uses the same kit cards and camera as a duel. Never route a
// cross-board pick through the 8x8 picker, even during a camera transition.
import { SIDES, label } from '../../../chess/four';
import { GHOST_LEVELS } from '../../../chess/ghost';
import { G } from '../../../state';
import { Vec3 } from '../../../engine/api/index.ts';
import { chessPartners, partnerName } from '../../../net/chessMatch';
import { createFour, fourAvailable, fourMatch, inviteFour, moveFour } from '../../../net/fourChess';
import { fourPoint, movingSide, pickFour, shownFour, TINTS } from '../../../world/fourBoard';
import { pointDrag, stopDrag } from '../../../net/chessDrag';
import { fourSeats } from '../../../world/chessTable';
import { hitBody } from './chessMarks';
import { menuAction, seatRow } from './chessMenu';
import { elementAt } from '../../kit/forward';

type Card = (name: string, what: string, colour: string | null, press: (() => void) | null, on?: boolean) => HTMLElement;
type Match = NonNullable<ReturnType<typeof fourMatch>>;

export function fourOptions(card: Card) {
  if (G.arena.room !== 'home' && G.arena.room !== 'tavern') return [];
  if (!fourSeats().length) return [menuAction(card('More room needed', 'In Furnish, move the table away from walls and furniture until four chairs appear.', null, null), 'teams')];
  if (!fourAvailable()) return [card('Table in use', 'Wait for this game to end.', null, null)];
  return [
    menuAction(card('Free-for-all', 'Last king standing wins', '#edb363', () => createFour(false)), 'solo'),
    menuAction(card('Teams of two', 'Sit opposite your ally · First mate wins', TINTS[1], () => createFour(true)), 'teams'),
  ];
}

export function fourStatus(t: Match) {
  const g = t.game;
  if (t.phase === 'invite') return partnerName(t.leader) + ' invited you to play.';
  if (t.phase === 'waiting') return 'Waiting for ' + partnerName(t.leader) + ' to start…';
  if (t.phase === 'lobby') {
    if (t.invited.size) return 'Waiting for replies…';
    if (t.players.every(Boolean)) return 'All four seats are filled.';
    return chessPartners().length ? 'Invite friends · Wisps fill open seats' : 'Wisps fill open seats.';
  }
  if (g.over) return g.winner === null ? 'Draw' : g.teams
    ? SIDES[g.winner] + ' and ' + SIDES[g.winner + 2] + ' win!'
    : SIDES[g.winner] + ' wins!';
  const moving = movingSide(g);
  if (moving != null) return SIDES[moving] + ' moving…';
  return (g.turn === t.mine ? 'Your move' : SIDES[g.turn] + ' to move') + (g.check(g.turn) ? ' · Check!' : '');
}
export function fourResult(t: Match) {
  const { game, mine } = t;
  const winner = game.winner;
  if (!game.over) return { title: 'Eliminated', message: SIDES[mine] + ' is out. The game continues.', button: 'Keep watching' };
  if (winner === null) return { title: 'Draw', message: 'The game ended in a draw.', button: 'Done' };
  return {
    title: game.allied(mine, winner) ? 'Victory' : 'Defeat',
    message: game.teams ? SIDES[winner] + ' and ' + SIDES[winner + 2] + ' win together.' : SIDES[winner] + ' is the last army standing.',
    button: 'Done',
  };
}
export function fourHint(t: Match) {
  const m = t.game.last;
  if (m) return SIDES[t.game.board[m.to]?.side ?? 0] + '   ' + label(m.from) + ' → ' + label(m.to);
  return t.game.teams ? 'Opposite seats are allies · First mate wins · Unrated' : 'Last king standing · No stakes or rating changes';
}
export function fourCards(t: Match, card: Card) {
  if (t.mine < 0) return [];
  const g = t.game;
  const rows: HTMLElement[] = t.players.map((id, i) => {
    const wisp = t.phase === 'play' ? 'Wisp · ' + GHOST_LEVELS[t.level].difficulty : 'Wisp';
    const status = t.mine === i ? 'You' : id ? partnerName(id) : wisp;
    if (g.out.has(i)) {
      const row = seatRow('#989592', SIDES[i], status, 'Out', false);
      row.classList.add('ch-out');
      return row;
    }
    if (g.over && g.winner !== null && g.allied(i, g.winner)) return seatRow(TINTS[i], SIDES[i], status, 'Winner', true);
    const active = t.phase === 'play' && !g.over && i === (movingSide(g) ?? g.turn);
    const team = g.teams ? i % 2 === t.mine % 2 ? 'Ally' : 'Rival' : '';
    return seatRow(TINTS[i], SIDES[i], status, active ? 'Move' : i === t.mine ? '' : team, active);
  });
  if (t.phase === 'lobby') {
    const full = t.invited.size >= t.players.filter(p => !p).length;
    for (const { id } of chessPartners()) {
      if (t.players.includes(id)) continue;
      const sent = t.invited.has(id);
      rows.unshift(menuAction(card(partnerName(id), sent ? 'Invited' : 'Invite to the table', null, sent || full ? null : () => inviteFour(id)), 'friends'));
    }
  }
  return rows;
}

export let selectedFour = -1;
let press: { id: number; x: number; y: number; since: number; held: boolean; reselect: boolean } | undefined;
export let fourTouch: PointerEvent | undefined;
export function clearFour() {
  if (press?.held) stopDrag();
  press = fourTouch = undefined;
  selectedFour = -1;
}
export function squareAtFour(clientX: number, clientY: number, piecesOnly: boolean, aim?: Vec3) {
  const game = shownFour();
  if (!game || elementAt(clientX, clientY)) return -1;
  const x = 2 * clientX / innerWidth - 1, y = 1 - 2 * clientY / innerHeight;
  return pickFour(new Vec3(x, y, -1).unproject(G.camera), new Vec3(x, y, 1).unproject(G.camera), game, piecesOnly, hitBody, aim);
}
export function stepFourPress() {
  if (press && !press.held && performance.now() - press.since >= 140) {
    press.held = true;
    pointDrag(selectedFour, fourPoint(selectedFour));
  }
}
export function listenFour() {
  const aim = new Vec3();
  const moved = (e: PointerEvent) => press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5;
  addEventListener('pointerdown', e => {
    if (G.menuOpen || press || !e.isPrimary) return;
    const t = fourMatch();
    if (!shownFour() || e.button !== 0 || !(e.target instanceof HTMLCanvasElement) || elementAt(e.clientX, e.clientY)) return;
    if (e.pointerType === 'touch' && e.isPrimary) fourTouch = e;
    if (t?.phase !== 'play' || t.game.over || t.game.turn !== t.mine || movingSide(t.game) != null || !G.player.sitting.sat) return;
    const at = squareAtFour(e.clientX, e.clientY, false);
    if (selectedFour >= 0 && t.game.legal(selectedFour).some(m => m.to === at)) {
      moveFour(selectedFour, at);
      clearFour();
    } else {
      const reselect = at === selectedFour;
      selectedFour = t.game.board[at]?.side === t.mine ? at : -1;
      if (selectedFour >= 0) {
        press = { id: e.pointerId, x: e.clientX, y: e.clientY, since: performance.now(), held: false, reselect };
        if (e.isTrusted) e.target.setPointerCapture(e.pointerId);
      }
    }
  }, true);
  addEventListener('pointermove', e => {
    if (fourTouch?.pointerId === e.pointerId) fourTouch = e;
    if (press?.id !== e.pointerId || G.menuOpen) return;
    if (!moved(e)) {
      if (press.held) pointDrag(selectedFour, fourPoint(selectedFour));
      return;
    }
    if (squareAtFour(e.clientX, e.clientY, false, aim) >= 0) {
      press.held = true;
      pointDrag(selectedFour, aim);
    }
  }, true);
  addEventListener('pointerup', e => {
    if (fourTouch?.pointerId === e.pointerId) fourTouch = undefined;
    if (press?.id !== e.pointerId) return;
    const at = squareAtFour(e.clientX, e.clientY, false, aim);
    const { reselect, held } = press;
    const didMove = moved(e);
    press = undefined;
    if (!didMove && !held && !reselect) return;
    if (!G.menuOpen && didMove && fourMatch()?.game.legal(selectedFour).some(m => m.to === at)) {
      moveFour(selectedFour, at);
    } else if (held) stopDrag();
    clearFour();
  }, true);
  const cancel = (e: PointerEvent) => {
    if (fourTouch?.pointerId === e.pointerId) fourTouch = undefined;
    if (press?.id === e.pointerId) clearFour();
  };
  addEventListener('pointercancel', cancel, true);
  addEventListener('lostpointercapture', cancel, true);
  addEventListener('blur', clearFour);
}
