// The party's scores, as a shooter shows them: held on Tab (on touch, a button by the pause button toggles it), in a
// run and in a co-op lobby. Each player's run in numbers (game/stats: the local player's counted as its own game
// judges its hits, a partner's as its game reports them once a second), its round trip to the co-op server with the
// minute before it as a graph, and for a partner how far behind its own game it's shown here. Its markup is written
// here and drawn by the engine (`scoreboardSheet.ts`): rows of cells, each a value and what's said under it, written
// again only where a word or a number changed, so the panels drawn for them are kept between refreshes.
import { G } from '../state';
import { isDown } from '../core/input';
import { sfx } from '../core/audio';
import { isCoop } from '../net/role';
import { hostsRoom, partnerBoards, session } from '../net/session';
import { serverPings } from '../net/netlog';
import { mine, type RunNumbers } from '../game/stats';
import { isTouch } from './touch';
import { nameOf } from './coop';
import { roleOf } from './versusRoles';
import { GRAPH_SPAN, drawScores, quality } from './scoreboardSheet';
import type { Player } from '../entities/player';
import { followClass, hasKept } from './domCache';

/** how often the numbers are written again while it shows, s */
const REFRESH = 0.25;

let board: HTMLElement | null = null;
let button: HTMLButtonElement | null = null;
/** on touch: shown until tapped again */
let pinned = false;
let refreshT = 0;

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** A row of the board: a player's name, what it is to us, whether it's the local player, what state it's in (none
 *  while it fights), its numbers, its round trips, and how far behind it's shown (partners). */
export interface ScoreRow {
  name: string;
  who: string;
  local: boolean;
  state: string;
  numbers: RunNumbers;
  rtt: number | null;
  pings: number[];
  behind: number | null;
}

/** A harness's hold (`lab ui --states scoresParty`): rows shown in the party's place, none in play. */
export const SCORES_ROWS: { planted: ScoreRow[] | null } = { planted: null };

function stateOf(p: Player): string {
  if (p.away) return 'in the lobby';
  if (p.out === 'watching') return 'watching';
  if (p.out === 'banked') return G.run?.training ? 'left training' : 'banked';
  if (p.out === 'dead') return 'fallen';
  if (p.downed) return 'down';
  return '';
}

/** What a player is to us, and in co-op (its name tag in bold) its hero's class. */
const whoOf = (p: Player, what: string): string => (isCoop() ? `${what} · ${roleOf(p)}` : what);

/** A player's row but its numbers and round trips. */
const rowOf = (p: Player, what: string): Pick<ScoreRow, 'name' | 'who' | 'local' | 'state'> =>
  ({ name: nameOf(p), who: whoOf(p, what), local: p.local, state: stateOf(p) });

function rows(): ScoreRow[] {
  if (SCORES_ROWS.planted) return SCORES_ROWS.planted;
  const own = serverPings();
  const what = hostsRoom(G.player) ? 'You · host' : 'You';
  const me: ScoreRow = { ...rowOf(G.player, what), numbers: mine, rtt: own.rtt, pings: own.pings, behind: null };
  const partners = partnerBoards().sort((a, b) => a.player.slot - b.player.slot);
  const others = partners.map((b): ScoreRow => ({ ...rowOf(b.player, hostsRoom(b.player) ? 'Host' : 'Partner'),
    numbers: b.numbers, rtt: b.rtt, pings: b.pings, behind: b.behind }));
  return [me, ...others];
}

/** A number as it fits a cell: whole under a thousand, then thousands (12.4k) and millions. */
function short(v: number): string {
  const n = Math.max(0, v);
  if (n < 1000) return String(Math.round(n));
  if (n < 1e6) return `${(n / 1000).toFixed(n < 1e4 ? 1 : 0)}k`;
  return `${(n / 1e6).toFixed(1)}M`;
}

/** The last minute of round trips for the graph the engine paints of them, oldest first. */
function graph(pings: number[], latest: number | null): string {
  const shown = pings.slice(-GRAPH_SPAN).map((ms) => Math.round(ms));
  return `<div class="sb-graph q-${quality(latest)}" data-pings="${shown.join(',')}" aria-hidden="true"></div>`;
}

/** What's said under a cell's value. */
const under = (words: string): string => `<div class="sb-sub">${words}</div>`;

/** A cell of a row: its value, and what's said under it (markup). */
const cell = (cls: string, value: string, below = ''): string =>
  `<div class="sb-cell ${cls}" role="cell"><div class="sb-v">${value}</div>${below}</div>`;

/** the columns: each one's classes and its title */
const COLUMNS: [string, string][] = [
  ['sb-who', 'Player'], ['sb-ping', 'Ping'], ['sb-num', 'Damage'], ['sb-num', 'Taken'],
  ['sb-num sb-minor', 'Healed'], ['sb-num', 'Kills'], ['sb-num', 'Downs'], ['sb-num', 'Revives'],
];

const titles = (): string => COLUMNS.map(([cls, title]) =>
  `<div class="sb-cell ${cls}" role="columnheader"><div class="sb-v">${title}</div></div>`).join('');

function rowHtml(r: ScoreRow): string {
  const n = r.numbers;
  const ping = r.rtt === null ? '—' : `${Math.round(r.rtt)} ms`;
  const behind = r.behind === null ? '' : under(`shown ${Math.round(r.behind)} ms behind`);
  const blocked = n.mitigated >= 1 ? under(`${short(n.mitigated)} blocked`) : '';
  const who = `<div class="sb-name">${esc(r.name)}</div>${under(`${esc(r.who)}${r.state ? ` · ${r.state}` : ''}`)}`;
  const rtt = `<div class="sb-rtt"><div class="sb-ms q-${quality(r.rtt)}">${ping}</div>${graph(r.pings, r.rtt)}</div>`;
  const classes = `sb-row${r.local ? ' me' : ''}${r.state ? ` st-${r.state.split(' ')[0]}` : ''}`;
  return `<div class="${classes}" role="row">` +
    `<div class="sb-cell sb-who" role="cell">${who}</div>` +
    `<div class="sb-cell sb-ping" role="cell">${rtt}${behind}</div>` +
    cell('sb-num', short(n.dealt)) + cell('sb-num', short(n.taken), blocked) +
    cell('sb-num sb-minor', short(n.healed)) + cell('sb-num', String(n.kills)) +
    cell('sb-num', String(n.downs)) + cell('sb-num', String(n.revives)) + '</div>';
}

function headline(): string {
  const r = G.run;
  if (G.mode === 'run' && r) {
    const secs = Math.max(0, Math.floor(G.time - mine.since));
    return `Wave ${r.wave} · ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  }
  return session.code ? `Lobby · room ${esc(session.code)}` : 'Lobby';
}

const FOOT = 'Ping: each player\'s round trip to the co-op server. A partner is shown on your screen a little behind'
  + ' its own game.';

/** The board's markup now. */
const boardHtml = (): string => `<div class="sb-head">${headline()}</div>`
  + `<div class="sb-table" role="table" aria-label="Scores"><div class="sb-row sb-titles" role="row">${titles()}</div>`
  + `${rows().map(rowHtml).join('')}</div><div class="sb-foot">${FOOT}</div>`;

/**
 * `live` brought to `fresh` in place, where they are the same elements in the same order: a class, a graph's
 * numbers and a leaf's words written only where they differ. Whether it could: an element more or fewer (a player
 * come or gone, a line under a value) and it can't.
 */
function patched(live: Element, fresh: Element): boolean {
  if (live.tagName !== fresh.tagName || live.children.length !== fresh.children.length) return false;
  if (live.className !== fresh.className) live.className = fresh.className;
  const pings = (fresh as HTMLElement).dataset.pings;
  if (pings !== undefined && (live as HTMLElement).dataset.pings !== pings) (live as HTMLElement).dataset.pings = pings;
  if (!fresh.children.length) {
    if (live.textContent !== fresh.textContent) live.textContent = fresh.textContent;
    return true;
  }
  return [...fresh.children].every((child, at) => patched(live.children[at], child));
}

/** The board written: in place where its rows are the ones it has, afresh where they aren't. */
function render(el: HTMLElement): void {
  const fresh = document.createElement('div');
  fresh.innerHTML = boardHtml();
  const same = el.children.length === fresh.children.length
    && [...fresh.children].every((child, at) => patched(el.children[at], child));
  if (!same) el.innerHTML = fresh.innerHTML;
}

function boardFor(): HTMLElement {
  if (board) return board;
  board = document.createElement('div');
  board.id = 'scoreboard';
  board.className = 'hidden';
  document.body.appendChild(board);
  drawScores(board);
  return board;
}

function buttonFor(): HTMLButtonElement {
  if (button) return button;
  button = document.createElement('button');
  button.id = 'btn-scores';
  button.className = 'hidden';
  button.setAttribute('aria-label', 'Scores');
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="2.4" rx="1"/><rect x="4" y="11" width="16" height="2.4" rx="1"/><rect x="4" y="16" width="16" height="2.4" rx="1"/></svg>';
  button.addEventListener('click', () => { sfx.click(); pinned = !pinned; });
  document.getElementById('hud')?.appendChild(button);
  return button;
}

/** Every frame: shown while Tab is held (or pinned on touch), in a run or a co-op lobby, its numbers kept fresh. */
export function updateScoreboard(dt: number): void {
  const el = boardFor();
  const can = (G.mode === 'run' || isCoop()) && !G.menuOpen;
  followClass(buttonFor(), 'hidden', !(can && isTouch() && G.mode === 'run'));
  if (!isTouch()) pinned = false;
  const shown = can && (isDown('tab') || pinned);
  const was = !hasKept(el, 'hidden', true);
  followClass(el, 'hidden', !shown);
  if (!shown) return;
  refreshT -= dt;
  if (was && refreshT > 0) return;
  refreshT = REFRESH;
  render(el);
}
