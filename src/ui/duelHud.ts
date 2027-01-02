// A duel on the HUD (game/duel.ts; #406): the score over the round's badge at the top (each side by its fighters'
// names, the rounds each has, the round's time), and the match's result as it ends, standing until every game goes
// back to the village, its seconds counted down on it, Back now taking this player alone back sooner. The wave's badge
// counts the round and the objectives say the duel's turn (ui/hud.ts).
import { G } from '../state';
import { PVP } from '../data/balance';
import { practicePartner } from '../game/duelSides';
import { duelOn, fighters, quitDuel, sideName, sideOf, winnerByScore, type DuelState } from '../game/duel';
import { readying } from '../net/role';
import { cachedId, setIdClass } from './domCache';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector<T>(s)!;

let shown = '';
let wasDuel: boolean | null = null;

/** At the War Table, show the calls with the score instead of across the opponent's Health. */
function noteFor(d: DuelState, left: number): string {
  if (d.practice) {
    if (d.phase === 'count' && d.round) return 'Ready · ' + left;
    if (d.phase === 'fight' && left === PVP.roundTime) return 'Fight!';
    if (d.phase === 'between') return d.last === 'draw' ? 'Draw' : d.last === 0 ? 'Round won' : 'Round lost';
  }
  return d.phase === 'fight' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `First to ${d.setup.wins}`;
}

/** The duel's bits shown as it stands, or put away when none is fought. */
export function updateDuelHud(): void {
  const d = duelOn();
  const on = !!d;
  if (!on && wasDuel === false && !shown) return;
  if (on !== wasDuel) {
    wasDuel = on;
    setIdClass('hud', 'duel', on);
    cachedId('duel-score')!.classList.toggle('hidden', !on);
  }
  if (!d) {
    if (shown) { shown = ''; cachedId('duel-result')!.classList.add('hidden'); $('.gem-label').textContent = 'Wave'; }
    return;
  }
  if (d.phase === 'done' && d.winner !== null) countBack(d);
  const left = Math.ceil(d.timer);
  const note = noteFor(d, left);
  const now = [sideName(d, 0), d.score[0], d.score[1], sideName(d, 1), note, d.round].join('|');
  if (now === shown) return;
  shown = now;
  $('.gem-label').textContent = 'Round';
  $('.gem-mode').textContent = '';
  $('.gem-num').textContent = String(Math.max(1, d.round));
  $('#duel-score .ds-a').textContent = sideName(d, 0);
  $('#duel-score .ds-b').textContent = sideName(d, 1);
  $('#duel-score .ds-points').textContent = `${d.score[0]} : ${d.score[1]}`;
  $('#duel-score .ds-note').textContent = note;
}

/** The duel's turn in the objectives' line. */
export function duelObjective(d: DuelState): string {
  const mine = sideOf(G.player, d);
  if (d.phase === 'done' || winnerByScore(d) !== null) return 'The duel is over';
  if (d.round === 0) return readying.guests.length ? 'Waiting for players…' : 'The duel begins…';
  if (d.phase === 'count') return `Round ${d.round} begins in ${Math.ceil(d.timer)}…`;
  if (d.phase === 'between') return 'The next round is coming';
  if (mine === null) return 'You watch the duel';
  const ally = practicePartner();
  if (ally) return 'Watching ' + ally.tag;
  return G.player.alive ? (fighters(d, mine).length > 1 ? 'Bring the other side down' : 'Bring your rival down') : 'You are down until the round ends';
}

/** The match's result: who took it and by how much, and to the local player whether that was its side. */
export function showDuelResult(d: DuelState): void {
  if (d.winner === null) return;
  const mine = sideOf(G.player, d);
  const card = $('#duel-result');
  // (in the banner's place: the last round's is put away)
  $('#banner').classList.add('hidden');
  card.classList.remove('hidden');
  card.dataset.outcome = mine === null ? 'watched' : mine === d.winner ? 'won' : 'lost';
  $('#duel-result .dr-title').textContent = mine === null ? 'The duel is over' : mine === d.winner ? 'Victory' : 'Defeat';
  $('#duel-result .dr-who').textContent = `${sideName(d, d.winner)} ${fighters(d, d.winner).length > 1 ? 'take' : 'takes'} the duel`;
  $('#duel-result .dr-score').textContent = `${d.score[0]} : ${d.score[1]}`;
  $('#duel-result .dr-note').textContent = 'No rewards, nothing lost.';
  backIn = -1;
  countBack(d);
  hearBackNow();
}

/** The whole seconds the result last said were left (-1: none said yet). */
let backIn = -1;
/** The canary's hold: the countdown's line left as it was first written (`freezeDuelCountdown`). */
let frozen = false;

/** The result's countdown to the village, written as its whole second changes: every game counts it from the
 *  host's word that the match is over, so they agree to within the link's delay. */
function countBack(d: DuelState): void {
  const left = Math.max(0, Math.ceil(d.timer));
  if (left === backIn || (frozen && backIn >= 0)) return;
  backIn = left;
  $('#duel-result .dr-back').textContent = `Back to the ${d.practice ? 'War Table' : 'village'} in ${left}…`;
}

/** The lab's canary: the countdown's line stops counting (`true`) or counts again. */
export function freezeDuelCountdown(on: boolean): void { frozen = on; }

let heard = false;

/** Back now: this player alone goes back to the village ahead of the countdown (heard from the first result on). */
function hearBackNow(): void {
  if (heard) return;
  heard = true;
  $<HTMLButtonElement>('#duel-result .dr-now').addEventListener('click', () => {
    if (duelOn()?.phase === 'done') quitDuel();
  });
}

export function hideDuelResult(): void { $('#duel-result').classList.add('hidden'); }
