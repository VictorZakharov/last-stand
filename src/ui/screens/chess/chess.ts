// A game of chess at the tavern's round table (`#chess`; Kenneth: "Create a way to play a board game like chess ... at
// the tavern at a table, the round one, ... and then being able to play against each other, and even placing in gear
// (optional), like curios and items, and the winner gets to keep all. Make sure that you can change views, where you
// can see a top down view, etc, should be able to change that, also should be able to resign, draw etc"). E (the touch
// Use button, a click or a tap) at the table opens a panel down the screen's right side, the board seen beside it:
// - who to play: each other player in the tavern, asked to a game straight away, or both sides alone;
// - asked, a panel opens on its own on the other game, Play or Decline;
// - the stakes: each side may put up items of its bag and curios (none at all is fine), each seeing the other's; both
//   Ready for the two stakes as they stand and the game begins, who plays white drawn at random (net/chessMatch.ts);
// - the game: a piece chosen by a click or a tap on the board in the room is outlined, the squares it can go to lit;
//   a pawn that reaches the far rank asks what it becomes. Offer draw (answered by the other with Accept or Decline),
//   Resign (pressed twice), and the rules' own ends: checkmate, stalemate, the same position three times, fifty moves
//   without a capture or a pawn's move, too little left to mate (src/chess/rules.ts). The moves made are listed.
// - over, the winner's game takes both stakes (net/chessMatch.ts) and the panel says what moved; New game starts again.
// The views (1 to 4, or their buttons): from the seat, straight down over the board, from its side, and from across the
// table, the hero and the room round him in view (./chessShot.ts). The hero sits at his side of the board as the game begins and stands still
// meanwhile (`idle`: 1 to 4 are his skills' keys), hidden in the seat's view, where the camera is about where his head
// is. Leave, Esc or the X puts the panel away: before the game it calls it off; during it the game goes on, the board in
// the room as it stands, and the table opens it again.
// Watched: a game of others at the table (net/chessMatch.ts `watchedGame`) is played out on our board as it's told, and
// the table opens the panel on it: both sides with their ratings, the moves, the views, and the square the side to
// move has chosen lit, the pieces theirs alone to move (Kenneth: "they can still click E to interact, see a menu for
// the moves, the players (with their chess score), change views, see where they are clicking").
import { closedFrom, villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { input, isDown, wasPressed } from '../../../core/input';
import { Vec3 } from '../../../engine/api/index.ts';
import { stageCamera } from '../../../core/renderer';
import { CLASSES } from '../../../data/classes';
import { curioColour as colourOfCurio, DECOR, type DecorId } from '../../../data/decor';
import { decorOf } from '../../../loot/decor';
import { rarityIndex, rarityOf } from '../../../loot/items';
import { offerProblem, tradeLocked } from '../../../loot/trade';
import { ChessGame, endingText, fromFen, inCheck, kingOf, other, promotes, squareName, START_FEN, type Colour, type Kind, type Piece } from '../../../chess/rules';
import { STAKE_MOST, type Stake } from '../../../chess/stakes';
import { boardWorld, selectTable, chessSpot, chessTable, onPieceLanded, piecesMoving, showPosition } from '../../../world/chessTable';
import { chessReach } from '../../../world/chessReach';
import type { Player } from '../../../entities/player';
import type { SeatSpot } from '../../../world/seats';
import { showSeatedArms } from '../../../entities/viewModel';
import { GHOST_LEVELS, GHOST_LEVEL_IDS } from '../../../chess/ghost';
import { GHOST_RATING } from '../../../chess/rating';
import { PILL_INSET } from '../../kit/formControls';
import { partnerPlayer, session } from '../../../net/session';
import { visiting as visitingHome } from '../../../game/home';
import { showHomestead } from '../homestead/homestead';
import { takeKeyWhen } from '../../../game/keyTakers';
import {
  answerDraw, answerMatch, askMatch, cancelMatch, chessMatch, chessNote, closeMatch, matchEndText, moveMatch,
  myStakeProblem, offerDraw, onChessMatch, onChessPrize, onChessWon, partnerClass, partnerName, partnerRating, myRating, chessPartners, playGhost, readyMatch,
  resignMatch, stakeCurio,
  stakeItem, tellChosen, updateChessMatch, watchedGame, type Match, type Watched,
} from '../../../net/chessMatch';
import { cameraGliding, cameraNow, chessLens, chessShot, glideCamera, NUDGE, VIEWS, type ChessView, type Nudge } from './chessShot';
import { markSquares, pickSquares, squareNear, type Mark } from './chessMarks';
import { chessBox, drawChess } from './chessSheet';
import { ghostGone, ghostGrasp, ghostReaching, stepGhost } from './ghostHand';
import { PLAYERS } from '../../../chess/villagers';
import { visiting } from '../../../world/chessVisit';
import { finishVisit, requestGame, stepVisit } from './visit';
import { dialog, dialogOpen } from '../../dialogs';
import { nameOf, openCoop } from '../../coop';
import { scrollToEnd } from '../../kit/drawn';
import { markNew, openPanels, renderMenu } from '../../menus';
import { showVillageCard } from '../../villageCard';
import { screen } from '../../screenKit';
import { shownBox } from '../../kit/press';
import { elementAt } from '../../kit/forward';
import { bindTooltip, hideTooltip, itemTooltip, moveTooltip, showTooltipAt } from '../../tooltip';
import { itemIconSVG } from '../../itemIcons';
import type { Covered } from '../curioSpot/spotShot';
import type { Item } from '../../../types';
import type { ChessPrize } from '../../../net/chessMatch';
import type { VillageObject } from '../../../data/village';

declare module '../../../data/village' {
  interface VillageUses { chess: true }
}

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** the table's object (to say it's closed), the view shown, the square chosen, a pawn's move waiting on what it
 *  becomes, and whether Resign was pressed once */
let from: VillageObject | null = null;
let view: ChessView = 'seat';
let chosen: number | null = null;
let promoting: { from: number; to: number } | null = null;
let resignAsked = false;
/** whether the hero showed as the panel opened, and stood still (both put back as it closes) */
let heroShown = true;
let heroIdle = false;
/** the game the hero sat down for (sat once a game) */
let satFor = '';
let rematch: Match | null = null;
let heroReach: ReturnType<typeof seatReach>;
let peerReach: ReturnType<typeof seatReach>;
let listed = '';
const occupied = () => piecesMoving() || !!heroReach?.busy || !!peerReach?.busy || !!visiting()?.reach.busy;
/** the board as last set out: the table it was set on, and the game and its moves */
let boardFor: { table: unknown; key: string } = { table: null, key: '' };
/** the squares marked on the board */
let marks = new Map<number, Mark>();
/** the game's phase last seen (a new one opens the panel by itself) */
let phaseSeen = '';
/** the start's position, set out on the board where no game is on */
const START_BOARD = fromFen(START_FEN).board;
/** A game over, its last position kept on the board `HOLD` s, then its pieces put back to the start one after another
 *  (world/chessTable.ts `showPosition`'s 'home'; Kenneth: "When starting new game, or resigning, just when game ends,
 *  all pieces move back in orderely fasion smoothly, one by one, nothing longer then 5 seconds"): the game over and
 *  when it was first seen so, and when the last piece is home (ms, `performance.now`'s), no game begun meanwhile. */
const HOLD = 1.5;
let overSince: { id: string; at: number } | null = null;
/** when the Ghost's play was last stepped (ms) */
let ghostAt = performance.now();
let homeShown = true;
/** Whether the pieces are still being put back. */
const goingHome = (): boolean => boardFor.key === 'start' && piecesMoving();
/** Whether the board shows the start for a game over (its pieces put back, or on their way). */
const boardHome = (b: BoardGame | null): boolean => !!b?.over && boardFor.key === 'start';

/** The game the board and the panel show: ours, on or over, else a game of others at the table to watch. */
interface BoardGame { id: string; game: ChessGame; over: boolean; me: Colour | null; watched: Watched | null }
function boardGame(): BoardGame | null {
  const m = chessMatch();
  if (m && (m.phase === 'playing' || m.phase === 'over')) return { id: m.id, game: m.game, over: m.phase === 'over', me: m.me, watched: null };
  if (m) return null;
  const w = watchedGame();
  return w ? { id: w.id, game: w.game, over: !!w.game.ending, me: null, watched: w } : null;
}

/** The game of others watched now, under way (null: none, or one of ours at the table). */
function watchingNow(): Watched | null {
  if (chessMatch()) return null;
  const w = watchedGame();
  return w && !w.game.ending ? w : null;
}

const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Whether the panel is up. */
export const chessOpen = (): boolean => !$('#chess').classList.contains('hidden');

/** Who we play: the partner's name tag, or the Ghost's level ("the Wraith"; `big`: "The Wraith"). */
const foeName = (m: Match, big = false): string => m.visitor ? PLAYERS[m.visitor.id].name : (m.ghost ? `${big ? 'The' : 'the'} ${m.practice ? 'Wisp' : GHOST_LEVELS[m.ghost].name}`
  : partnerName(m.with));

/** Our side of the board: ours in a game with someone, white playing alone or before a game. */
const mySide = (m: Match | null): Colour => m?.me ?? 'w';

/** Where the panel covers the screen: an upright screen's sheet at the foot, else the panel down the right side. */
function covered(): Covered {
  // (made small, the panel's a corner: the board framed in the whole screen)
  if (panelSmall()) return { side: 0, foot: 0 };
  const drawn = shownBox($('#chess .ch-box'));
  const box = drawn.width ? drawn : chessBox();
  const sheet = matchMedia('(orientation: portrait)').matches;
  return sheet
    ? { side: 0, foot: Math.min(0.8, (innerHeight - box.top) / innerHeight) }
    : { side: Math.min(0.8, (innerWidth - box.left) / innerWidth), foot: 0 };
}

/** how near a stool's middle a partner stands to be sat on it (m) */
const ON_STOOL = 0.5;

/** The side of the board the seat's view looks from: ours in a game or already seated, else a free stool, white's first (null:
 *  both taken, by a game of others). Watching, it came in from white's stool with a player sat on it, "cam should
 *  look from opp way ... make sure cam does not go through another charecter that is sitting in that spot", Kenneth's. */
function viewSide(m: Match | null): Colour | null {
  if (m?.me) return m.me;
  const seated = seatedSide();
  if (seated) return seated;
  const t = chessTable();
  if (!t) return 'w';
  const here = chessPartners();
  const sat = (c: Colour): boolean => here.some(({ player }) =>
    Math.hypot(player.obj.position.x - t.seats[c].ax, player.obj.position.z - t.seats[c].az) < ON_STOOL);
  return !sat('w') ? 'w' : !sat('b') ? 'b' : null;
}

/** the side the camera was last aimed from (`viewSide`) */
let aimedSide: Colour | null | undefined;
/** the view before the last one picked, for the hero's coming apart as the camera leaves the room's view or nears it */
let viewBefore: ChessView = 'seat';
/** the seat's view as the player turned it (right or middle button dragged, the wheel), where it's going and where it
 *  is on its way there, kept till the panel closes */
const nudgeTo: Nudge = { yaw: 0, pitch: 0, zoom: 1 };
const nudgeAt: Nudge = { yaw: 0, pitch: 0, zoom: 1 };
/** how quickly the seat's view follows its turning (per s), the turn per pixel dragged (rad) and the zoom per wheel's
 *  pixel */
const NUDGE_FOLLOW = 14, NUDGE_PER_PX = 0.004, ZOOM_PER_PX = 0.0012;
/** the pointer's last place while it turns the seat's view, none when it isn't */
let turning: { x: number; y: number } | null = null;

/** The camera on the board as the view has it (`cut`: at once), the hero hidden but in the room's view. It goes there
 *  round the board in one eased move from where it is (./chessShot.ts `glideCamera`). */
function aim(cut = false): void {
  if (!chessOpen()) return;
  aimedSide = viewSide(chessMatch());
  const side = view === 'room' && chessMatch()?.visitor ? 'b' : aimedSide;
  const shot = chessShot(view, side, G.camera.aspect, covered(), nudgeAt);
  glideCamera(shot, G.camera, performance.now(), cut || reduced());
  stageCamera(cameraNow(performance.now()), cut || reduced());
  showHero();
  for (const b of document.querySelectorAll<HTMLElement>('#chess .ch-view')) b.classList.toggle('on', b.dataset.view === view);
}

/** Whether the panel is made small (`.ch-small`: its title, buttons and what stands). */
const panelSmall = (): boolean => $('#chess .ch-box').classList.contains('ch-small');

/** The panel made small, out of the way of the board, or whole again (its button: Kenneth, "you should be able to
 *  minimzize it or something, too in your way"), the board framed again in what it leaves. */
function makeSmall(on: boolean): void {
  $('#chess .ch-box').classList.toggle('ch-small', on);
  const b = $('#chess .ch-min');
  b.textContent = on ? '+' : '\u2212';
  b.title = on ? 'Show the whole panel' : 'Make the panel small, out of the way';
  b.setAttribute('aria-label', on ? 'Show the whole panel' : 'Make the panel small');
  aim();
}

/** View `v` shown (`quiet`: the game's own turn of the view, no click heard). */
function setView(v: ChessView, quiet = false): void {
  if (v === view) return;
  if (!quiet) sfx.click();
  viewBefore = view;
  view = v;
  aim();
}

/** whether the Ghost's hand was coming for its piece last frame */
let ghostWasReaching = false;

/** The view turned over the board as the other side moves, the Ghost's hand coming or a partner's move heard (Kenneth:
 *  "automatically, when player opp. to you does a move, auto to Top view"); only while the panel's open. */
function overTheBoard(): void {
  if (chessOpen()) setView('top', true);
}

/** The hero seen only from across the room: from the seat the view is his own eyes, and over the board and from its
 *  side he stood in the way, his staff's head over the board's corner from above and his shoulder half the side view.
 *  On the way to or from the room's view he comes apart as the camera nears him and forms again as it leaves him
 *  (`uDissolve`, a blink's), gone before it would pass through him (Kenneth's: "When changing from view 4 to 1,
 *  charecter should dissapear when about to go through him, to make it less sudden"). */
function showHero(): void {
  const u = G.player.model.kit.u.uDissolve;
  const playing = !!heroReach && G.player.sitting.sat;
  const passing = (view === 'room' || viewBefore === 'room') && cameraGliding(performance.now()) && !reduced();
  // Keep the seated body in the room until the actual camera reaches the head.
  // Use the same boundary on the way out, leaving the hands on the board.
  const throughSeat = passing && (view === 'seat' || viewBefore === 'seat');
  const armsOnly = playing && throughSeat && G.player.model.joints
    ? G.player.model.joints.neck.getWorldPosition(seatNeck).distanceTo(G.camera.position) < 0.38
    : view !== 'room';
  showSeatedArms(playing && armsOnly ? G.player.model : null);
  if (playing) {
    G.player.show(true);
    u.value = 0;
    return;
  }
  if (!passing) {
    // The standing player at the edge of the table blocks the shot in a narrow nook.
    G.player.show(view === 'room' && (G.player.sitting.under || G.arena.room === 'tavern'));
    u.value = 0;
    return;
  }
  // (how near the camera is to his middle: whole from `HERO_FADE.far` off, gone by `HERO_FADE.near`)
  const p = G.player.obj.position;
  const near = Math.hypot(G.camera.position.x - p.x, G.camera.position.y - (p.y + HERO_FADE.mid), G.camera.position.z - p.z);
  const k = Math.max(0, Math.min(1, (HERO_FADE.far - near) / (HERO_FADE.far - HERO_FADE.near)));
  G.player.show(k < 1);
  u.value = k;
}

/** how far off the camera the hero starts to come apart and is gone (m), and how high his middle stands (m) */
const HERO_FADE = { far: 1.3, near: 0.6, mid: 0.9 } as const;
const seatNeck = new Vec3();

/** Use the main camera's eased shift. Writing its view offset in frameScreens loses it to updateCamera. */
export function chessShift(): { x: number; y: number } | null {
  if (!chessOpen()) return null;
  const to = chessLens(view, aimedSide ?? null, covered());
  return { x: to.x * innerWidth / 2, y: -to.y * innerHeight / 2 };
}

/** The seat's view turned toward `nudgeTo` a step (`dt` s), and the camera put there at once: the step is the ease. */
function followNudge(dt: number): void {
  const k = 1 - Math.exp(-NUDGE_FOLLOW * dt);
  const before = nudgeAt.yaw + nudgeAt.pitch * 7 + nudgeAt.zoom * 13;
  nudgeAt.yaw += (nudgeTo.yaw - nudgeAt.yaw) * k;
  nudgeAt.pitch += (nudgeTo.pitch - nudgeAt.pitch) * k;
  nudgeAt.zoom += (nudgeTo.zoom - nudgeAt.zoom) * k;
  if (Math.abs(nudgeAt.yaw + nudgeAt.pitch * 7 + nudgeAt.zoom * 13 - before) < 1e-6) return;
  if (!chessOpen() || view !== 'seat' || cameraGliding(performance.now())) return;
  const shot = chessShot(view, aimedSide ?? null, G.camera.aspect, covered(), nudgeAt);
  glideCamera(shot, G.camera, performance.now(), true);
  stageCamera(cameraNow(performance.now()), true);
}

/** The seat's view turned by `dx`, `dy` pixels dragged, kept within `NUDGE`: the other way to the drag, as a game's look
 *  about by the mouse goes (Kenneth: "the movments are reversed ... currently not natural"). */
function turnSeat(dx: number, dy: number): void {
  nudgeTo.yaw = Math.max(-NUDGE.yaw, Math.min(NUDGE.yaw, nudgeTo.yaw + dx * NUDGE_PER_PX));
  nudgeTo.pitch = Math.max(-NUDGE.pitch, Math.min(NUDGE.pitch, nudgeTo.pitch + dy * NUDGE_PER_PX));
}

/** The seat's view nearer or farther by a wheel's `dy`, kept within `NUDGE`. */
function zoomSeat(dy: number): void {
  nudgeTo.zoom = Math.max(NUDGE.near, Math.min(NUDGE.far, nudgeTo.zoom * Math.exp(dy * ZOOM_PER_PX)));
}

/** The seat's view turned by a right or middle button dragged over the room, and nearer or farther on the wheel; the
 *  left button still picks the pieces (./chessMarks.ts). Over the panel the wheel scrolls its lists as before. */
function listenNudge(): void {
  const onRoom = (e: MouseEvent): boolean => chessOpen() && view === 'seat' && e.target instanceof HTMLCanvasElement
    && !elementAt(e.clientX, e.clientY);
  addEventListener('pointerdown', (e) => {
    if ((e.button === 1 || e.button === 2) && onRoom(e)) {
      turning = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    }
  }, true);
  addEventListener('pointermove', (e) => {
    if (!turning) return;
    if (!chessOpen() || view !== 'seat' || !(e.buttons & 6)) { turning = null; return; }
    turnSeat(e.clientX - turning.x, e.clientY - turning.y);
    turning = { x: e.clientX, y: e.clientY };
  }, true);
  addEventListener('pointerup', () => { turning = null; }, true);
  addEventListener('contextmenu', (e) => { if (chessOpen() && e.target instanceof HTMLCanvasElement) e.preventDefault(); },
    true);
  addEventListener('wheel', (e) => {
    if (!onRoom(e)) return;
    e.preventDefault();
    e.stopPropagation();
    zoomSeat(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);
  }, { capture: true, passive: false });
}

/** The panel shown (used from `o`), or put away. */
function showChess(on: boolean, o: VillageObject | null = null): void {
  const was = chessOpen();
  $('#chess').classList.toggle('hidden', !on);
  document.body.classList.toggle('chess-shown', on);
  if (!on) {
    if (!was) return;
    rematch = null;
    from = null;
    chosen = null;
    promoting = null;
    resignAsked = false;
    markSquares(null, null);
    hidePrize();
    stageCamera(null, reduced());
    showSeatedArms(null);
    if (G.player.sitting.guided) G.player.sitting.stand();
    satFor = '';
    releaseHands();
    G.player.show(heroShown);
    G.player.model.kit.u.uDissolve.value = 0;
    G.player.idle = heroIdle;
    Object.assign(nudgeTo, { yaw: 0, pitch: 0, zoom: 1 });
    Object.assign(nudgeAt, nudgeTo);
    turning = null;
    return;
  }
  from = o ?? from;
  if (!was) {
    if (seatedSide()) view = 'seat';
    heroShown = G.player.obj.visible;
    heroIdle = G.player.idle;
    G.player.idle = true;
    showVillageCard(null);
    openPanels(null);
  }
  render();
  aim();
}

/** Leave, Esc or the X: before a game begins it's called off (an ask declined); a game under way goes on; one over
 *  is closed. */
function leave(): void {
  const m = chessMatch();
  if (m?.phase === 'playing' && (m.practice || (!m.ghost && !m.with))) resignMatch();
  if (m?.phase === 'playing') {
    resignAsked = true;
    render('Resign to leave this game, or play on.');
    return;
  }
  if (m?.phase === 'asked') answerMatch(false);
  else if (m && (m.phase === 'asking' || m.phase === 'stakes')) cancelMatch('they called it off');
  else if (m?.phase === 'over') closeMatch();
  const source = from;
  showChess(false);
  if (m?.visitor || visiting()) finishVisit();
  closedFrom(source ?? undefined);
}

// --- what the panel shows ------------------------------------------------------------------------------

/** An item's line under its name: its rarity and kind, its level, and why the other side can't use it. */
function itemWhat(it: Item, forClass: string | null): string {
  const kind = it.slot[0].toUpperCase() + it.slot.slice(1);
  const problem = forClass ? offerProblem(it, forClass) : null;
  return `${rarityOf(it.rarity).name} ${kind.toLowerCase()}, level ${it.ilvl}${problem ? ` · ${problem}` : ''}`;
}

/** A card: `name` in colour `colour` (none: plain), `what` under it; pressed, `press` (none: shown only). */
function card(name: string, what: string, colour: string | null, press: (() => void) | null, on = false): HTMLElement {
  const b = document.createElement('button');
  b.className = 'ch-card' + (on ? ' on' : '') + (press ? '' : ' theirs');
  b.setAttribute('role', 'listitem');
  if (colour) b.style.setProperty('--rc', colour);
  b.innerHTML = '<span class="ch-name"></span><span class="ch-what"></span>';
  $('.ch-name', b).textContent = name;
  $('.ch-what', b).textContent = what;
  if (press) b.addEventListener('click', () => { sfx.click(); press(); });
  else b.disabled = true;
  return b;
}

/** A line of the list: a heading (`sub`), or a word that nothing's there (`none`). */
function line(kind: 'sub' | 'none', text: string): HTMLElement {
  const p = document.createElement('p');
  p.className = kind === 'sub' ? 'ch-sub' : 'ch-none';
  p.textContent = text;
  return p;
}

/** The curio ids of a stake counted: each id and how many of it. */
function counted(ids: readonly string[]): Map<string, number> {
  const n = new Map<string, number>();
  for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1);
  return n;
}

/** A curio's colour (its rarity's). */
const curioColour = (id: string): string => colourOfCurio(id as DecorId, (r) => rarityOf(r).color);

/** A stake shown, card by card (`mine`: ours, its cards pressed to take them out). */
function stakeCards(s: Stake, forClass: string | null): HTMLElement[] {
  const out = s.items.map((it) => card(it.name, itemWhat(it, forClass), rarityOf(it.rarity).color, null));
  for (const [id, n] of counted(s.curios)) {
    out.push(card(DECOR[id as DecorId].name, `Curio${n > 1 ? ` ×${n}` : ''}`, curioColour(id), null));
  }
  return out;
}

let ghostPicked = 0;

function ghostPicker(): HTMLElement {
  const box = document.createElement('div');
  box.className = 'ch-ghost';
  box.setAttribute('role', 'listitem');
  const colours = (['rare', 'epic', 'legendary', 'ascendant'] as const).map(tier => rarityOf(tier).color);
  const stops = GHOST_LEVEL_IDS.map((level, i) => `<button class="ch-stop" data-at="${i}" style="--sc:${colours[i]}">`
    + `<span>${GHOST_LEVELS[level].difficulty}</span><span>${GHOST_RATING[level]}</span></button>`).join('');
  box.innerHTML = '<div class="ch-ghost-head"><div class="ch-ghost-said"><span class="ch-ghost-name"></span>'
    + '<span class="ch-ghost-what"></span></div><button class="btn primary ch-ghost-play">Play</button></div>'
    + '<label class="ch-level" aria-label="Wisp difficulty"><input class="pill" type="range" min="0" max="'
    + (GHOST_LEVEL_IDS.length - 1) + `" step="1" data-inset="${PILL_INSET}"></label><div class="ch-stops">${stops}</div>`;
  const range = $<HTMLInputElement>('input', box), name = $('.ch-ghost-name', box), what = $('.ch-ghost-what', box);
  const show = (): void => {
    const level = GHOST_LEVEL_IDS[ghostPicked];
    const colour = colours[ghostPicked];
    range.value = String(ghostPicked);
    range.dataset.colour = colour;
    box.style.setProperty('--rc', colour);
    name.textContent = 'Wisp';
    const difficulty = GHOST_LEVELS[level].difficulty;
    what.textContent = `${difficulty} · Est. ${GHOST_RATING[level]}`;
    range.setAttribute('aria-valuetext', `${difficulty}, about ${GHOST_RATING[level]}`);
    for (const stop of box.querySelectorAll<HTMLElement>('.ch-stop')) {
      stop.classList.toggle('on', Number(stop.dataset.at) === ghostPicked);
    }
  };
  const pick = (at: number): void => {
    at = Math.max(0, Math.min(GHOST_LEVEL_IDS.length - 1, at));
    if (at === ghostPicked) return;
    ghostPicked = at;
    sfx.click();
    show();
  };
  range.addEventListener('input', () => pick(Math.round(Number(range.value))));
  // (a level's name under its stop picks it too)
  for (const stop of box.querySelectorAll<HTMLElement>('.ch-stop')) {
    stop.addEventListener('click', () => pick(Number(stop.dataset.at)));
  }
  $('.ch-ghost-play', box).addEventListener('click', () => { sfx.click(); playGhost(GHOST_LEVEL_IDS[ghostPicked], undefined, seatedSide()); });
  show();
  return box;
}

function seatedSide(): Colour | undefined {
  const t = chessTable(), seat = G.player.sitting.seat;
  return t && seat === t.seats.b ? 'b' : t && seat === t.seats.w ? 'w' : undefined;
}

function whoList(): HTMLElement[] {
  const guest = visiting();
  if (guest) return [line('none', `${PLAYERS[guest.id].name} is ${guest.returning ? 'returning to work' : 'on his way'}. Please wait.`)];
  if (G.arena.room === 'home') {
    return [ghostPicker(), line('none', 'Wisp practice · No rewards or rating changes'), ...friendCards()];
  }
  const id = G.arena.room === 'library' ? 'hollis' : G.arena.room === 'merchant' ? 'odo' : 'bertram';
  const p = PLAYERS[id];
  const tier = rarityOf(p.prize);
  const opponent = card(p.name, `${p.difficulty} · Est. ${GHOST_RATING[p.level]} · Rated`, tier.color, () => {
    showChess(false);
    requestGame(id);
  });
  const prize = document.createElement('span');
  prize.className = 'ch-reward';
  prize.style.setProperty('--rc', tier.color);
  prize.textContent = `Win ${tier.name} gear`;
  opponent.append(prize);
  return [opponent, ...friendCards()];
}

function friendCards(): HTMLElement[] {
  const out: HTMLElement[] = [];
  const here = chessPartners();
  const guests = G.arena.room === 'home' && !visitingHome && session.peers.size > 0;
  if (!here.length) out.push(card('Invite a friend', guests ? 'Invite a party member to your Homestead' : 'Open Friends to invite a player', null, () => {
    leave();
    if (guests) showHomestead('guests');
    else openCoop(true, 'friends');
  }));
  for (const { id } of here) {
    const cls = partnerClass(id);
    out.push(card(partnerName(id), `${cls ? CLASSES[cls]?.name ?? 'Hero' : 'Hero'} · Rated ${partnerRating(id)}`,
      null, () => askMatch(id)));
  }
  return out;
}

/** The list while the stakes are put up: theirs, ours, and what of ours can be staked. */
function stakesList(m: Match): HTMLElement[] {
  const name = partnerName(m.with);
  const out: HTMLElement[] = [line('sub', `${name}'s stake${m.theirReady ? ' · ready' : ''}`)];
  const theirs = stakeCards(m.theirs, G.profile.classId);
  out.push(...(theirs.length ? theirs : [line('none', 'Nothing staked.')]));
  const items = m.mine.items.length, curios = m.mine.curios.length;
  out.push(line('sub', `Your stake · ${items} of ${STAKE_MOST.items} items, ${curios} of ${STAKE_MOST.curios} curios${m.ready ? ' · ready' : ''}`));
  const staked = new Set(m.mine.items.map((it) => it.id));
  const bag = G.profile.inventory ?? [];
  if (!bag.length) out.push(line('none', 'Your bag is empty.'));
  for (const it of bag) {
    const on = staked.has(it.id);
    const press = m.ready || (!on && (items >= STAKE_MOST.items || tradeLocked.has(it.id))) ? null
      : () => stakeItem(it, !on);
    const b = card(it.name, itemWhat(it, partnerClass(m.with)), rarityOf(it.rarity).color, press, on);
    if (!press) b.classList.remove('theirs');
    out.push(b);
  }
  const owned = counted(decorOf(G.profile));
  const mine = counted(m.mine.curios);
  if (owned.size) out.push(line('sub', 'Your curios'));
  for (const [id, n] of owned) {
    const k = mine.get(id) ?? 0;
    // (a press stakes one more copy while one's left and the stake has room, else takes them all out)
    const more = k < n && curios < STAKE_MOST.curios;
    const press = m.ready || (!more && !k) ? null : () => (more ? stakeCurio(id, true) : stakeAll(id, k));
    const b = card(DECOR[id as DecorId].name, `Curio · ${k ? `${k} of ${n} staked` : `${n} owned`}`, curioColour(id), press, k > 0);
    if (!press) b.classList.remove('theirs');
    out.push(b);
  }
  return out;
}

/** Every copy of curio `id` (`k` of them) taken out of our stake. */
function stakeAll(id: string, k: number): void {
  for (let i = 0; i < k; i++) stakeCurio(id, false);
}

/** The moves made, a row each: its number in a column of its own, white's and black's, the last bright. */
function movesList(m: { game: ChessGame }): HTMLElement[] {
  const sans = m.game.sans;
  if (!sans.length) return [line('none', 'No moves yet.')];
  const out: HTMLElement[] = [];
  for (let i = 0; i < sans.length; i += 2) {
    const row = document.createElement('div');
    row.className = 'ch-move';
    row.setAttribute('role', 'listitem');
    for (const [text, cls] of [[`${i / 2 + 1}.`, 'ch-n'], [sans[i], i === sans.length - 1 ? 'ch-last' : ''],
      [sans[i + 1] ?? '', i + 1 === sans.length - 1 ? 'ch-last' : '']] as const) {
      const span = document.createElement('span');
      if (cls) span.className = cls;
      span.textContent = text;
      row.append(span);
    }
    out.push(row);
  }
  return out;
}

/** the game and its count of moves the moves' frame was last made for (made again only as a move is made, so a
 *  press on the board scrolls nothing back to the end) */
let movesFor = '';

/** The moves' frame shown for a game on or just over (null: out of sight), made again and scrolled to the newest
 *  move as one is made. */
function showMoves(m: { id: string; game: ChessGame } | null): void {
  $('#chess .ch-moves').classList.toggle('hidden', !m);
  if (!m) return;
  const key = `${m.id}:${m.game.sans.length}`;
  if (key === movesFor) return;
  movesFor = key;
  const list = $('#chess .ch-move-list');
  list.replaceChildren(...movesList(m));
  // (the page's own scroll, and the kit's where it draws the list: the page's `scrollTop` never reaches its panel)
  list.scrollTop = list.scrollHeight;
  scrollToEnd(list);
}

/** A side's colour named. */
const colourName = (c: Colour): string => (c === 'w' ? 'White' : 'Black');

/** What a stake holds, in a few words ('No stake' for none). */
function stakeLine(s: Stake): string {
  const count = (n: number, what: string): string => (n ? `${n} ${what}${n > 1 ? 's' : ''}` : '');
  const parts = [count(s.items.length, 'item'), count(s.curios.length, 'curio')].filter(Boolean);
  return parts.length ? `Staked ${parts.join(', ')}` : 'No stake';
}

/** The tag at a side's bar's end, and its kind: whose move it is or a check, or how the game ended for that side
 *  ('' none). */
function sideTag(m: Match, c: Colour): { tag: string; kind: string } {
  const g = m.game;
  if (m.phase === 'over') {
    if (!g.ending) return { tag: '', kind: '' };
    if (!g.ending.winner) return { tag: 'Draw', kind: 'draw' };
    return g.ending.winner === c ? { tag: 'Won', kind: 'won' } : { tag: 'Lost', kind: 'lost' };
  }
  if (g.ending || g.turn !== c) return { tag: '', kind: '' };
  if (inCheck(g.pos, c)) return { tag: 'Check', kind: 'check' };
  if (m.ghost && c !== m.me) return { tag: 'Thinking', kind: '' };
  return { tag: (m.with || m.ghost) && c === m.me ? 'Your move' : 'To move', kind: '' };
}

/** A side's bar (`bar`) as side `c` of game `m` stands (null: out of sight): its colour's swatch, its name (ours
 *  marked; both ours playing alone, each named by its colour), its colour and its stake, its tag, and edged in gold
 *  while it's to move. */
function showSide(bar: HTMLElement, m: Match | null, c: Colour): void {
  bar.classList.toggle('hidden', !m);
  if (!m) return;
  const ours = (!m.with && !m.ghost) || c === m.me;
  $('.ch-swatch', bar).className = `ch-swatch ${c}`;
  $('.ch-who-name', bar).textContent = !m.with && !m.ghost ? `${colourName(c)} (you)` : ours ? `${nameOf(G.player)} (you)`
    : foeName(m, true);
  // (a rated game's sides each with their chess rating: ours as it stands, moved once the game's over)
  const rating = m.practice || (!m.with && !m.ghost) ? '' : ` · Rated ${ours ? myRating().rating : m.theirRating}`;
  $('.ch-who-stake', bar).textContent = (m.practice && m.ghost ? `${colourName(c)} · ${ours ? 'Practice · No rewards' : GHOST_LEVELS[m.ghost].difficulty + ' · Est. ' + m.theirRating}` : m.visitor
    ? `${colourName(c)}${ours ? '' : ' · ' + PLAYERS[m.visitor.id].difficulty}`
    : !m.with ? 'Practice, not rated' : `${colourName(c)} · ${stakeLine(ours ? m.mine : m.theirs)}`) + rating;
  const { tag, kind } = sideTag(m, c);
  const turn = $('.ch-turn', bar);
  turn.textContent = tag;
  turn.className = `ch-turn${kind ? ` ${kind}` : ''}${tag ? '' : ' hidden'}`;
  bar.classList.toggle('on', m.phase === 'playing' && !m.game.ending && m.game.turn === c);
}

/** A button of the row: its words, what it does and its kind (`primary` lit gold, `danger` red), or out of sight
 *  (`text` null). */
function button(b: HTMLButtonElement, text: string | null, press: (() => void) | null = null,
  kind: '' | 'primary' | 'danger' = ''): void {
  b.classList.toggle('hidden', text === null);
  b.classList.toggle('primary', kind === 'primary');
  b.classList.toggle('danger', kind === 'danger');
  b.textContent = text ?? '';
  b.disabled = !press;
  b.onclick = press ? () => { sfx.click(); press(); } : null;
}

/** What stands, said, over the game: who's asked, the stakes, or how it ended; none while it's played, the sides'
 *  bars saying whose move it is and which side we play. */
function status(m: Match | null): string {
  if (rematch && m === rematch) return visiting()?.returning
    ? `Rematch requested. Waiting for ${foeName(m)} to return.`
    : 'Rematch requested. Resetting the board…';
  if (!m) return 'Who would you like to play with?';
  const name = partnerName(m.with);
  if (m.phase === 'asking') return `Waiting for ${name} to answer.`;
  if (m.phase === 'asked') return `${name} asks you to a game of chess.`;
  if (m.phase === 'stakes') {
    return 'You can stake items or curios. The winner keeps both stakes. When you’re both ready, you’ll take your seats.';
  }
  if (m.phase === 'over') return m.game.ending ? matchEndText(m.game.ending) + '.' : 'The game is over.';
  return '';
}

/** The panel drawn as the game stands (`said`: what to say, else what the game says): before a game the list (who to
 *  play, the stakes), in one the sides' bars round the moves, the panel then a set height (`ch-game`). */
function render(said?: string): void {
  if (!chessOpen()) return;
  const w = watchingNow();
  if (w) { renderWatched(w, said); return; }
  const m = chessMatch();
  const game = m && (m.phase === 'playing' || m.phase === 'over') ? m : null;
  $('#chess .ch-box').classList.toggle('ch-game', !!game);
  const stands = status(m);
  const st = $('#chess .ch-status');
  st.textContent = stands;
  st.classList.toggle('hidden', !stands);
  const list = $('#chess .ch-list');
  const items = game ? [] : !m ? whoList() : m.phase === 'stakes' ? stakesList(m) : [];
  list.replaceChildren(...items);
  list.classList.toggle('hidden', !items.length);
  const mine = mySide(game);
  showSide($('#chess .ch-them'), game, other(mine));
  showMoves(game);
  showSide($('#chess .ch-us'), game, mine);
  $('#chess .ch-promo').classList.toggle('hidden', !promoting);
  const b1 = $<HTMLButtonElement>('#chess .ch-b1'), b2 = $<HTMLButtonElement>('#chess .ch-b2');
  if (!m) { button(b1, null); button(b2, null); }
  else if (m.phase === 'asking') { button(b1, 'Call off', () => cancelMatch('they called it off')); button(b2, null); }
  else if (m.phase === 'asked') {
    button(b1, 'Decline', () => answerMatch(false));
    button(b2, 'Play', () => answerMatch(true), 'primary');
  } else if (m.phase === 'stakes') {
    button(b1, 'Call off', () => cancelMatch('they called it off'));
    const problem = myStakeProblem();
    button(b2, m.ready ? 'Not ready' : 'Ready', problem && !m.ready ? null : () => readyMatch(!m.ready, seatedSide()), 'primary');
  } else if (m.phase === 'playing') {
    if (m.draw === 'theirs') {
      button(b1, 'Decline draw', () => answerDraw(false));
      button(b2, 'Accept draw', () => answerDraw(true), 'primary');
    } else {
      button(b1, m.draw === 'mine' ? 'Draw offered' : m.with || m.ghost ? 'Offer draw' : 'Call it a draw', m.draw ? null : offerDraw);
      button(b2, resignAsked ? 'Resign?' : 'Resign', pressResign, 'danger');
    }
  } else {
    button(b1, null);
    if (m.visitor || m.practice) {
      button(b2, rematch === m ? 'Requested' : 'Rematch', rematch === m ? null : () => {
        rematch = m;
        render();
      }, 'primary');
    } else button(b2, 'New game', (m.settled === null && !!m.with) || occupied() ? null : closeMatch, 'primary');
  }
  $('#chess .ch-said').textContent = said ?? saidOf(m);
  marks = marked(m);
  watchChosen = null;
}

/** the square the side to move has chosen in a game watched (null: none), outlined */
let watchChosen: number | null = null;

/** The panel on a game of others at the table, watched: who plays it, both sides' bars with their ratings round the
 *  moves, no buttons; their chosen square lit on the board. */
function renderWatched(w: Watched, said?: string): void {
  $('#chess .ch-box').classList.add('ch-game');
  const st = $('#chess .ch-status');
  const { w: white, b: black } = w.sides;
  st.textContent = w.kind === 'alone' ? `Watching ${white.name.replace(/ \(White\)$/, '')} practise.`
    : w.ghost ? `Watching ${w.sides[other(w.ghost)].name} play ${w.sides[w.ghost].name.replace(/^The /, 'the ')}.`
    : `Watching ${white.name} and ${black.name}.`;
  st.classList.remove('hidden');
  const list = $('#chess .ch-list');
  list.replaceChildren();
  list.classList.add('hidden');
  const near = viewSide(null) ?? 'w';
  showWatchedSide($('#chess .ch-them'), w, other(near));
  showMoves(w);
  showWatchedSide($('#chess .ch-us'), w, near);
  $('#chess .ch-promo').classList.add('hidden');
  button($<HTMLButtonElement>('#chess .ch-b1'), null);
  button($<HTMLButtonElement>('#chess .ch-b2'), null);
  $('#chess .ch-said').textContent = said ?? 'The pieces are theirs to move. You can watch from any view.';
  const g = w.game;
  watchChosen = w.chosen[g.turn];
  const sel = watchChosen !== null && g.pos.board[watchChosen]?.c === g.turn ? watchChosen : null;
  watchChosen = sel;
  marks = gameMarks(g, sel, boardHome(boardGame()));
}

/** A watched game's side's bar: who plays it, its colour and rating, whose move it is or a check. */
function showWatchedSide(bar: HTMLElement, w: Watched, c: Colour): void {
  bar.classList.remove('hidden');
  const g = w.game, side = w.sides[c];
  $('.ch-swatch', bar).className = `ch-swatch ${c}`;
  $('.ch-who-name', bar).textContent = side.name;
  $('.ch-who-stake', bar).textContent = w.kind === 'alone' ? 'Practice, not rated'
    : `${colourName(c)}${side.rating !== null ? ` · Rated ${side.rating}` : ''}`;
  const turn = $('.ch-turn', bar);
  const tag = g.ending || g.turn !== c ? '' : inCheck(g.pos, c) ? 'Check' : 'To move';
  turn.textContent = tag;
  turn.className = `ch-turn${tag === 'Check' ? ' check' : ''}${tag ? '' : ' hidden'}`;
  bar.classList.toggle('on', !g.ending && g.turn === c);
}

/** What the game says under the list as it stands. */
function saidOf(m: Match | null): string {
  if (!m) {
    const w = watchedGame();
    return w?.game.ending ? `${endingText(w.game.ending)}.` : chessNote();
  }
  if (m.phase === 'stakes') {
    const problem = myStakeProblem();
    if (problem) return `${problem}.`;
    if (m.ready && !m.theirReady) return `Waiting for ${partnerName(m.with)} to be ready.`;
    if (!m.ready && m.theirReady) return `${partnerName(m.with)} is ready for both stakes as they stand.`;
    return '';
  }
  if (m.phase === 'playing') {
    if (m.draw === 'theirs') return `${partnerName(m.with)} offers a draw.`;
    if (m.draw === 'mine') return 'You offered a draw.';
    if (promoting) return 'Choose what the pawn becomes.';
    if (resignAsked) return 'Press Resign again to give up the game.';
    return chessNote() || (m.visitor ? `Win ${rarityOf(PLAYERS[m.visitor.id].prize).name} gear` : '');
  }
  if (m.phase === 'over') {
    const said = m.settled ?? (m.with ? 'Settling the stakes…' : '');
    if (!m.rated) return said;
    const d = m.rated.to - m.rated.from;
    return `${said}${said ? ' ' : ''}Your rating: ${m.rated.to} (${d >= 0 ? '+' : ''}${d}).`;
  }
  return chessNote();
}

/** The squares lit: the piece chosen and where it can go, the last move, a king in check. */
function marked(m: Match | null): Map<number, Mark> {
  if (!m || (m.phase !== 'playing' && m.phase !== 'over')) return new Map();
  return gameMarks(m.game, chosen, boardHome(boardGame()));
}

/** Game `g`'s squares lit, `sel` chosen (none while its pieces go home). */
function gameMarks(g: ChessGame, sel: number | null, home: boolean): Map<number, Mark> {
  const out = new Map<number, Mark>();
  if (home) return out;
  if (g.last) { out.set(g.last.from, 'last'); out.set(g.last.to, 'last'); }
  if (!g.ending && inCheck(g.pos, g.turn)) out.set(kingOf(g.pos, g.turn), 'check');
  if (sel !== null) {
    out.set(sel, 'chosen');
    for (const mv of g.legal(sel)) out.set(mv.to, g.pos.board[mv.to] || (mv.to === g.pos.ep && g.pos.board[sel]?.k === 'p') ? 'take' : 'to');
  }
  return out;
}

// --- what the player does ----------------------------------------------------------------------------

/** Resign pressed: the first press asks, the second resigns. */
function pressResign(): void {
  if (!resignAsked) {
    resignAsked = true;
    render();
    return;
  }
  resignAsked = false;
  chosen = null;
  promoting = null;
  resignMatch();
}

/** Reuse both seats through the reset. If the opponent already got up, let him
 *  finish the walk before inviting him back through the usual route. */
function tryRematch(): void {
  const m = rematch;
  if (!m) return;
  if (chessMatch() !== m || !chessOpen() || m.venue !== G.arena.room) { rematch = null; return; }
  if (boardFor.key !== 'start' || occupied() || visiting()?.returning) return;
  const sitting = G.player.sitting;
  if (sitting.under && !sitting.guided) return;
  rematch = null;
  closeMatch();
  if (m.visitor && !visiting()?.seated) requestGame(m.visitor.id);
  else if (m.ghost) playGhost(m.ghost, m.visitor, m.me ?? undefined);
  render();
}

/** Whether it's for us to move now (alone: always, the side to move). */
function ours(m: Match | null): m is Match {
  return !!m && m.phase === 'playing' && G.player.sitting.sat && (!m.with || (partnerPlayer(m.with)?.remote.sit.w ?? 0) > 0.98)
    && !occupied() && !m.game.ending && (!m.me || m.game.turn === m.me) && !m.draw && !goingHome();
}

/** A square pressed on the board (null: off it). */
function pick(sq: number | null): void {
  const m = chessMatch();
  if (watchingNow()) { render('The pieces are theirs to move: you’re watching.'); return; }
  if (!ours(m) || promoting) {
    if (m?.phase === 'playing' && !m.game.ending && m.me && m.game.turn !== m.me) render(`It's ${foeName(m)}'s move.`);
    return;
  }
  resignAsked = false;
  const g = m.game;
  if (sq !== null && chosen !== null && g.legal(chosen).some((mv) => mv.to === sq)) {
    if (promotes(g.pos, chosen, sq)) {
      promoting = { from: chosen, to: sq };
      // (what it becomes asked on the whole panel)
      if (panelSmall()) makeSmall(false);
      render();
      return;
    }
    play(chosen, sq);
    return;
  }
  const piece = sq !== null ? g.pos.board[sq] : null;
  chosen = piece && piece.c === g.turn && sq !== chosen && g.legal(sq!).length ? sq : null;
  if (piece && piece.c === g.turn && sq !== null && !g.legal(sq).length) {
    render(`The piece on ${squareName(sq)} has no move.`);
    return;
  }
  // (a piece picked up: Kenneth's, "need sounds ... for selecting and placing"; set down, it's heard as it lands)
  if (chosen !== null) sfx.chessLift();
  render();
}

/** Our move from `a` to `b` (a pawn promoted to `promo`) made. */
function play(a: number, b: number, promo?: Kind): void {
  chosen = null;
  promoting = null;
  moveMatch(a, b, promo);
  render();
}

/** What a pawn becomes, chosen. */
function promote(kind: Kind): void {
  if (!promoting) return;
  play(promoting.from, promoting.to, kind);
}

// --- each frame ----------------------------------------------------------------------------------------

/** The board in the room set out as the game stands (the start where none is on), again whenever the room is built
 *  anew or a move is made: a move on in the game the board shows played out on it (Kenneth: "have the chess pieces
 *  actually move to the postion physically, not just teleporting"), anything else (a new game, a rejoin, the room
 *  built anew) set out at once. */
function keepBoard(): void {
  const table = chessTable();
  const b = boardGame();
  const now = performance.now();
  const g = b ? b.game : null;
  let key = g ? `${b!.id}:${g.moves.length}` : 'start';
  // (a game over: its last position kept a moment, then the start; a game begun as they're put back waits for them)
  if (b?.over) {
    if (overSince?.id !== b.id) overSince = { id: b.id, at: now };
    if (occupied() && boardFor.key !== 'start') overSince.at = now;
    if (now - overSince.at > HOLD * 1000) key = 'start';
  }
  if (g && !g.moves.length && goingHome()) key = 'start';
  if (!homeShown && !goingHome()) { homeShown = true; render(); }
  if (table === boardFor.table && key === boardFor.key) return;
  const same = table === boardFor.table && boardFor.key !== '';
  const glide = !!g && same && boardFor.key === `${b!.id}:${g.moves.length - 1}`;
  // (the other side's move: seen from over the board)
  if (glide && !chessMatch()?.visitor && b!.me && g.turn === b!.me) overTheBoard();
  const home = key === 'start' && same;
  boardFor = { table, key };
  if (!table) return;
  const match = chessMatch();
  const ours = match && (!match.me || match.me !== g?.turn);
  const hand = !glide || !match ? undefined : ours ? heroReach?.take : match.visitor ? visiting()?.reach.take
    : match.ghost ? ghostGrasp : peerReach?.take;
  const moving = showPosition(key === 'start' || !g ? START_BOARD : g.pos.board, home ? 'home' : glide, hand);
  if (home && moving > 0) {
    // (each heard as it's set down; none slides, lifted over the others)
    homeShown = false;
    chosen = null;
    render();
  } else if (moving > 0 && !hand) sfx.chessSlide(moving);
}

/** how tall each kind stands (m): the king about 1.7 squares (world/chessPieces.ts), the rest under him */
const KIND_HIGH: Record<Kind, number> = { p: 0.036, n: 0.048, b: 0.06, r: 0.042, q: 0.068, k: 0.078 };

/** The pieces' heights on `board` by square, for a press or the pointer tried against their bodies. */
const standing = (board: readonly (Piece | null)[]) => (sq: number): number => {
  const p = board[sq];
  return p ? KIND_HIGH[p.k] : 0;
};

/** The board as the room shows it now: the game's, or the start while none is on or the pieces go home. */
function shownBoard(): readonly (Piece | null)[] {
  const b = boardGame();
  return b && !boardHome(b) ? b.game.pos.board : START_BOARD;
}

/** the piece named under the pointer now (its square, -1: none) and its name */
let named = -1, namedAs = '';
const KIND_NAMES: Record<Kind, string> = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };

/** The piece the pointer is over named in a small card beside it, its side and kind ("White knight"), while the panel
 *  is up (Kenneth: "When hovering over a chest pice, should have a small label saying which piece it is"); put away off
 *  the pieces, over a panel, on touch (no hover there), and as the panel shuts. */
function nameUnderPointer(): void {
  const board = shownBoard();
  const { x, y } = input.mouse;
  const over = chessOpen() && !input.touchMode && !input.mouse.overUI && !document.pointerLockElement
    && !elementAt(x, y);
  // (pointed at by its body, the pointer's ray tried against each piece's: the board's square under it names nothing)
  const sq = over ? squareNear(x, y, standing(board)) ?? -1 : -1;
  if (sq >= 0 && !board[sq]) {
    if (named >= 0) hideTooltip();
    named = -1;
    return;
  }
  if (sq < 0) {
    if (named >= 0) hideTooltip();
    named = -1;
    return;
  }
  const at = { clientX: x, clientY: y };
  const p = board[sq]!;
  const name = `${p.c === 'w' ? 'White' : 'Black'} ${KIND_NAMES[p.k].toLowerCase()}`;
  // (named again when the square's piece changes under a still pointer: a take left "Black pawn" on white's pawn)
  if (sq !== named || name !== namedAs) {
    showTooltipAt({ html: `<div class="tt-card piece-name">${name}</div>`, color: '' }, at);
    named = sq;
    namedAs = name;
  } else moveTooltip(at);
}

/** A move's pieces heard as they're set down at the end of their glide (world/chessTable.ts), once a move however many
 *  land together: a piece taken, the take's heavier knock and the taken one set aside; any other move, a piece set
 *  down (Kenneth: "need sounds ... for selecting and placing"); put back at a game's end, each as it lands. */
let landing: 'place' | 'take' | null = null;
onPieceLanded((l) => {
  if (l.why === 'room') return;
  if (!landing) queueMicrotask(() => {
    if (landing === 'take') sfx.chessTake();
    else if (landing) sfx.chessPlace();
    landing = null;
  });
  if (l.why === 'taken') landing = 'take';
  else if (!landing) landing = 'place';
});

// Both players override the base pose before the rig rolls the forearm into the hand.
function seatReach(player: Player, spot: SeatSpot) {
  const hands = player.model.hands;
  if (!hands) return;
  const reach = chessReach(spot, [hands.L, hands.R], boardWorld());
  player.chessPose = dt => {
    reach.update(Math.min(0.1, dt));
  };
  return Object.assign(reach, { release() { player.chessPose = undefined; } });
}

function releaseHands(): void {
  heroReach?.release();
  peerReach?.release();
  heroReach = peerReach = undefined;
}

/** The hero sat at his side of the board as a game begins, his sit kept going while the panel holds him still. */
function keepSat(m: Match | null): void {
  if (m?.phase === 'playing' && satFor !== m.id && chessOpen()) {
    const spot = chessSpot(mySide(m));
    if (spot) {
      satFor = m.id;
      G.player.walkTo = null;
      G.player.sitting.takeSeat(G.player, spot);
      releaseHands();
      heroReach = seatReach(G.player, spot);
      const peer = m.with ? partnerPlayer(m.with) : null;
      const opposite = chessSpot(other(mySide(m)));
      if (peer && opposite) peerReach = seatReach(peer, opposite);
    }
  }
  if (chessOpen() && G.player.idle && !G.player.sitting.guided) {
    G.player.sitting.update(G.player, G.dt, true, false);
  }
  if (m?.phase === 'over' && boardFor.key === 'start' && !occupied()) {
    if (G.player.sitting.guided) G.player.sitting.stand();
    releaseHands();
    if (chessOpen() && !G.player.sitting.under && !rematch &&
        (input.stick.x || input.stick.y || WALK_KEYS.some(isDown))) leave();
  }
}
const WALK_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'];

/** The panel opened by itself as a game is asked of us, its stakes begin, or it begins (no other window up). */
function openOnNews(m: Match | null): void {
  const phase = m ? `${m.id}:${m.phase}` : '';
  if (phase === phaseSeen) return;
  phaseSeen = phase;
  if (!m || chessOpen() || (m.phase !== 'asked' && m.phase !== 'stakes' && m.phase !== 'playing')) return;
  if (dialogOpen() || document.querySelector('.modal:not(.hidden)')) return;
  const room = m.venue;
  showChess(true, villageObject(room === 'tavern' ? 'chessTable' : room + 'Chess') ?? null);
}


// --- what a game won ------------------------------------------------------------------------------------------

/** what a game won, waiting for the panel to be up to be shown */
let prizeWaiting: ChessPrize | null = null;

/** One thing won: its icon (an item's own, a curio's gem in its colour), its name in its rarity's colour and what it
 *  is under it, edged in that colour; an item's whole card on the pointer over it. */
function prizeCard(name: string, what: string, colour: string, icon: string, item: Item | null): HTMLElement {
  const d = document.createElement('div');
  d.className = 'ch-won-item';
  d.setAttribute('role', 'listitem');
  d.tabIndex = 0;
  d.style.setProperty('--rc', colour);
  d.innerHTML = '<span class="ch-won-icon"></span><span class="ch-won-text"><span class="ch-won-name"></span>'
    + '<span class="ch-won-what"></span></span>';
  const at = $('.ch-won-icon', d);
  if (icon) {
    at.innerHTML = icon;
    at.firstElementChild?.setAttribute('data-kit-svg', icon);
  } else at.classList.add('gem');
  $('.ch-won-name', d).textContent = name;
  $('.ch-won-what', d).textContent = what;
  if (item) bindTooltip(d, itemTooltip(item));
  return d;
}

/** The popup of what a game won shown over the room beside the panel (Kenneth: "actually show a popup, where you get
 *  the gear, and you can hover over it to see it"), heard as its best's rarity drops; Take it puts it away. */
function showPrize(p: ChessPrize): void {
  const box = $('#chess .ch-won');
  const list = $('.ch-won-items', box);
  list.replaceChildren(
    ...p.items.map((it) => prizeCard(it.name, itemWhat(it, null), rarityOf(it.rarity).color, itemIconSVG(it), it)),
    ...[...counted(p.curios)].map(([id, n]) => prizeCard(DECOR[id as DecorId].name, `Curio${n > 1 ? ` ×${n}` : ''}`,
      curioColour(id), '', null)),
  );
  const things = p.items.length + p.curios.length;
  $('.ch-won-said', box).textContent = `You beat ${p.from}. ${things > 1 ? 'These are' : 'This is'} yours now, in your bag.`;
  $('.ch-won-hint', box).textContent = p.items.length
    ? `${input.touchMode ? 'Press' : 'Hover over'} ${p.items.length > 1 ? 'an item' : 'the item'} to see it whole.` : '';
  box.classList.remove('hidden');
  const best = Math.max(0, ...p.items.map((it) => rarityIndex(it.rarity)));
  sfx.loot(best);
}

/** The popup put away. */
function hidePrize(): void {
  hideTooltip();
  $('#chess .ch-won').classList.add('hidden');
}

onChessPrize((p) => {
  if (!p.items.length && !p.curios.length) return;
  prizeWaiting = p;
});

// (the bag drawn again with what a game won marked new, as a trade's)
onChessWon((got) => {
  markNew(got);
  renderMenu();
});
onChessMatch(() => {
  const m = chessMatch();
  if (!m || m.phase !== 'playing') { chosen = null; promoting = null; resignAsked = false; }
  render();
});

// (Esc puts it away; 1 to 4 the views)
dialog({
  open: chessOpen,
  close: leave,
  keys: () => {
    const k = VIEWS.findIndex((_, i) => wasPressed(String(i + 1)));
    if (k >= 0) setView(VIEWS[k]);
  },
});
// (the chess table used, in the tavern: game/villageUses.ts)
villageUse('chess', {
  use(o) {
    selectTable(o.room ?? null);
    if (visiting() && !chessMatch()) { requestGame(visiting()!.id); return; }
    if (chessMatch()?.venue !== o.room) closeMatch();
    showChess(true, o);
  },
  leave() { if (chessOpen()) leave(); },
  shows: (o) => chessOpen() && from === o,
});

screen({
  init() {
    drawChess();
    takeKeyWhen(chessOpen);
    $('#chess .ch-x').onclick = () => $<HTMLButtonElement>('#chess .ch-close').click();
    $('#chess .ch-min').onclick = () => { sfx.click(); makeSmall(!panelSmall()); };
    $('#chess .ch-close').onclick = () => { sfx.click(); leave(); };
    for (const b of document.querySelectorAll<HTMLButtonElement>('#chess .ch-view')) {
      b.onclick = () => setView(b.dataset.view as ChessView);
    }
    for (const b of document.querySelectorAll<HTMLButtonElement>('#chess .ch-pick')) {
      b.onclick = () => { sfx.click(); promote(b.dataset.kind as Kind); };
    }
    $('#chess .ch-won-ok').onclick = () => { sfx.click(); hidePrize(); };
    pickSquares(chessOpen, pick, (sq) => standing(shownBoard())(sq));
    listenNudge();
    // (the board framed again in what the panel leaves as the window changes its size or turns)
    addEventListener('resize', () => aim(true));
  },
  frame() {
    selectTable(G.arena?.room ?? null);
    updateChessMatch();
    // Start the final carry before either player can get up after checkmate.
    keepBoard();
    tryRematch();
    const previous = visiting();
    stepVisit(Math.min(0.1, G.dt), chessOpen(), occupied() || boardFor.key !== 'start');
    if (previous && !visiting() && chessOpen()) render();
    const m = chessMatch();
    if (!m && chessOpen()) {
      const players = chessPartners().map(p => p.id).join(',');
      if (players !== listed) { listed = players; render(); }
    }
    // (the Ghost's turn played by its hand, once the pieces have stopped)
    const now = performance.now();
    if (chessTable()) stepGhost(Math.min(0.1, (now - ghostAt) / 1000), goingHome() || occupied() || (chessOpen() && !G.player.sitting.sat));
    else ghostGone();
    // (the Ghost's hand coming for its piece: seen from over the board)
    const reaching = ghostReaching();
    if (reaching && !ghostWasReaching) overTheBoard();
    ghostWasReaching = reaching;
    ghostAt = now;
    openOnNews(m);
    if (prizeWaiting && chessOpen()) { showPrize(prizeWaiting); prizeWaiting = null; }
    keepSat(m);
    // (aimed again when the side it's taken from changes: a game begun as black, or the stools taken by others. The room's
    // view stood on where it was aimed before the game, from across white's stool, and the hero sat down between it
    // and the board on black's)
    if (chessOpen() && viewSide(m) !== aimedSide) aim();
    tellChosen(m?.phase === 'playing' ? chosen : null);
    if (chessOpen()) markSquares(marks, watchingNow() ? watchChosen : chosen);
    // (the camera on its way round the board, a step a frame)
    if (chessOpen() && cameraGliding(performance.now())) stageCamera(cameraNow(performance.now()));
    if (chessOpen()) { followNudge(Math.min(0.1, G.dt || 1 / 60)); showHero(); }
    nameUnderPointer();
  },
});
