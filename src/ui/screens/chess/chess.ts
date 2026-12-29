// Each board opens on the occupied side. Choose its villager, the Wisp at
// home, or a partner in the building. Only partners can put up stakes.
// chessMatch owns the game and settlement. This panel also follows public
// matches as a spectator, with camera controls but no move input.
// Keep piece picking and drag targets in chessMarks, views 1–6 in chessShot.
import { closedFrom, villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { on } from '../../../events';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { input, isDown, wasPressed } from '../../../core/input';
import { Vec3, type Node } from '../../../engine/api/index.ts';
import { fourAvailable, fourMatch, joinFour, leaveFour, revision, setFourLevel, startFour, stepFour } from '../../../net/fourChess';
import { dragFour, movingSide, showFour, shownFour } from '../../../world/fourBoard';
import { localDrag, pointDrag, remoteDrag, sendDrag, stopDrag } from '../../../net/chessDrag';
import { menuAction } from './chessMenu';
import { fourSeats, seatSpot } from '../../../world/chessTable';
import { FourGame, SIDES } from '../../../chess/four';
import { clearFour, fourCards, fourHint, fourResult, fourStatus, fourOptions, fourTouch, listenFour, selectedFour, squareAtFour, stepFourPress } from './fourPanel';
import { stageCamera, viewMode } from '../../../core/renderer';
import { CLASSES } from '../../../data/classes';
import { curioColour as colourOfCurio, DECOR, type DecorId } from '../../../data/decor';
import { decorOf } from '../../../loot/decor';
import { itemPower, rarityIndex, rarityOf } from '../../../loot/items';
import { offerProblem, tradeLocked } from '../../../loot/trade';
import { boardDestination, castlingRook, ChessGame, endingText, fromFen, inCheck, kingOf, other, promotes, squareName, START_FEN, type Colour, type Kind, type Piece } from '../../../chess/rules';
import { STAKE_MOST, type Stake } from '../../../chess/stakes';
import { boardWorld, selectTable, chessSpot, chessTable, holdPiece, holdingPiece, returnPiece, BOARD,
  onPieceLanded, piecesMoving, showPosition } from '../../../world/chessTable';
import { chessReach } from '../../../world/chessReach';
import type { Player } from '../../../entities/player';
import type { Seat, SeatSpot } from '../../../world/seats';
import { showSeatedArms } from '../../../entities/viewModel';
import { GHOST_LEVELS, GHOST_LEVEL_IDS } from '../../../chess/ghost';
import { ratingPanel } from './publicRating';
import { GHOST_RATING } from '../../../chess/rating';
import { PILL_INSET } from '../../kit/formControls';
import { idOpen, showId } from '../../domCache';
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
import { heroEmote } from '../../../entities/heroEmote';
import { dropEmoteOf, emotePlaying, stopEmote } from '../../../game/emotes';
import { chessEmotes } from './chessEmotes';
import { FreeCamera } from './freeCamera';
import { cameraGliding, cameraNow, chessLens, chessShot, gestureShot, glideCamera, NO_NUDGE, NUDGE, VIEWS, type ChessView, type Nudge } from './chessShot';
import { markSquares, pickSquares, squareNear, type Mark } from './chessMarks';
import { chessBox, drawChess } from './chessSheet';
import { fourGrasp, ghostGone, ghostGrasp, prepareWisp, stepGhost } from './ghostHand';
import { PLAYERS } from '../../../chess/villagers';
import { saveProfile } from '../../../loot/profile';
import { atBoard } from '../../../audio/bertram';
import { leaveBoard } from '../../../audio/farewell';
import { recording as bertramRecording } from '../../../audio/bertram/poses';
import { ChessCommentary } from '../../../chess/hollis';
import { recording } from '../../../audio/odo/poses';
import { chessFarewell, playVoice, speaking } from '../../../audio/speech';
import { hush, recording as hollisRecording, speak } from '../../../audio/hollis';
import { partnersVisitor, visiting } from '../../../world/chessVisit';
import { stepVisitors } from '../../../net/chessVisitors';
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
let reactions: ReturnType<typeof chessEmotes>;
let ratings: ReturnType<typeof ratingPanel>;
let beforeReaction: ChessView | null = null;
let chosen: number | null = null;
let promoting: { from: number; to: number } | null = null;
let resignAsked = false;
/** whether the hero showed as the panel opened, and stood still (both put back as it closes) */
let heroShown = true;
let heroIdle = false;
/** the game the hero sat down for (sat once a game) */
let satFor = '';
let rematch: Match | null = null;
let commentary: { match: Match; voice: ChessCommentary } | null = null;

function hearVisitor(m: Match | null, declined = false): void {
  if (commentary && (m !== commentary.match || !chessOpen())) {
    // A confirmed resignation can be followed by Leave in the very same frame.
    if (commentary.match.game.ending?.why !== 'resigned') hush('chess');
    commentary = null;
  }
  const who = m?.visitor?.id;
  if (!chessOpen() || !who || !m?.me || (!declined && !m.game.ending && (speaking('approach') || piecesMoving()))) return;
  commentary ??= { match: m, voice: new ChessCommentary() };
  const line = commentary.voice.hear(m.game, m.me, declined);
  if (!line) return;
  const again = !!m.game.ending && line !== 'resign' && line !== 'accept';
  if (who === 'bertram') {
    atBoard(G.profile, line, again);
    if (m.game.ending) saveProfile(G.profile);
  } else if (who === 'odo') playVoice('odo', 'chess', recording(`board${line}`), again ? recording('boardagain') : undefined);
  else speak('chess', line, again ? 'again' : undefined);
}
let heroReach: ReturnType<typeof seatReach>;
let stepPress: () => void;
const peers = new Map<Seat, NonNullable<ReturnType<typeof seatReach>>>();
let listed = '';
let arriving: keyof typeof PLAYERS | null = null;
function occupied(): boolean {
  if (piecesMoving() || heroReach?.busy || visiting()?.reach.busy) return true;
  for (const reach of peers.values()) if (reach.busy) return true;
  return false;
}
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
export const chessOpen = (): boolean => idOpen('chess');

/** Who we play: the partner's name tag, or the Ghost's level ("the Wraith"; `big`: "The Wraith"). */
const foeName = (m: Match, big = false): string => m.visitor ? PLAYERS[m.visitor.id].name : (m.ghost ? `${big ? 'The' : 'the'} ${m.practice ? 'Wisp' : GHOST_LEVELS[m.ghost].name}`
  : partnerName(m.with));

/** Our side of the board: ours in a game with someone, white playing alone or before a game. */
const mySide = (m: Match | null): Colour => m?.me ?? 'w';

/** Where the panel covers the screen: an upright screen's sheet at the foot, else the panel down the right side. */
function covered(): Covered {
  // (made small, the panel's a corner: the board framed in the whole screen)
  if (panelSmall()) return { side: 0, foot: 0 };
  const sheet = matchMedia('(orientation: portrait)').matches;
  // During the opening animation the drawn rectangle may still belong to the previous panel.
  const drawn = sheet && shownBox($('#chess .ch-box'));
  const box = drawn && drawn.width ? drawn : chessBox();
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
// A Side zoom must not change Seat distance, nor a Top rotation change Seat yaw.
const offsets = new Map<ChessView, Nudge>();
const nudgeTo = { ...NO_NUDGE }, nudgeAt = { ...NO_NUDGE };
let free: FreeCamera | null = null;

/** how quickly the seat's view follows its turning (per s), the turn per pixel dragged (rad) and the zoom per wheel's
 *  pixel */
const NUDGE_FOLLOW = 14, NUDGE_PER_PX = 0.004, ZOOM_PER_PX = 0.0012;
/** the pointer's last place while it turns the seat's view, none when it isn't */
let turning: { x: number; y: number } | null = null;

/** The camera on the board as the view has it (`cut`: at once). It goes there
 *  round the board in one eased move from where it is (./chessShot.ts `glideCamera`). */
function aim(cut = false, path?: 'down' | 'up' | 'emote'): void {
  if (!chessOpen()) return;
  aimedSide = viewSide(chessMatch());
  const side = view === 'room' && chessMatch()?.visitor ? 'b' : aimedSide;
  if (view === 'free') {
    free ??= new FreeCamera();
    stageCamera(free.shot(nudgeAt), true);
  } else {
    const shot = beforeReaction && view === 'room' ? gestureShot(aimedSide, G.camera.aspect, covered())
      : chessShot(view, side, G.camera.aspect, covered(), nudgeAt, fourSeat());
    const now = performance.now();
    glideCamera(shot, G.camera, now, cut || reduced(), path);
    stageCamera(cameraNow(now), cut || reduced());
  }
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

/** Re-select a preset to reset its angle and zoom. Replies never select a camera. */
function setView(v: ChessView, source: 'manual' | 'auto' | 'emote' = 'manual'): void {
  const quiet = source !== 'manual';
  if (!quiet) beforeReaction = null;
  if (v === view && (quiet || v === 'free')) return;
  if (!quiet) sfx.click();
  if (v === view) offsets.delete(view);
  else if (!free) offsets.set(view, { ...nudgeTo });
  Object.assign(nudgeTo, offsets.get(v) ?? NO_NUDGE);
  Object.assign(nudgeAt, nudgeTo);
  turning = null;
  free = null;
  viewBefore = view;
  view = v;
  aim(false, source === 'emote' ? 'emote' :
    v === 'side' && viewBefore === 'top' ? 'down' : v === 'top' && viewBefore === 'side' ? 'up' : undefined);
}

/** Whether the Seat view is from the chair he sits on himself: only there does the camera take his head's place.
 *  From a stool at the board's side it looks from white's chair, and he is seen whole beside the board. */
function atOwnSeat(): boolean {
  const from = fourSeat();
  const { seat } = G.player.sitting;
  return !!seat && (from === undefined ? !!aimedSide && seatedSide() === aimedSide : fourSeats()[from] === seat);
}

/** Keep a seated hero whole in every outside view, his gear on his back.
 *  During a glide, use the camera's actual position even if the player changes
 *  destination mid-flight. Once at Seat he can lean away from the lens to reach. */
function showHero(): void {
  const u = G.player.model.kit.u.uDissolve;
  const seated = G.player.sitting.sat;
  const gliding = cameraGliding(performance.now()) && !reduced();
  // On the way overhead the lens clears the neck before it clears the crown.
  const seatToTop = (view === 'top' && viewBefore === 'seat') || (view === 'seat' && viewBefore === 'top');
  const armsOnly = seated && (gliding || free) && G.player.model.joints
    ? seatToTop || G.player.model.joints.neck.getWorldPosition(seatNeck).distanceTo(G.camera.position) < 0.38
    : view === 'seat' && atOwnSeat();
  showSeatedArms(seated && armsOnly ? G.player.model : null);
  if (seated) {
    G.player.show(true);
    u.value = 0;
    return;
  }
  if (!free && (!gliding || (view !== 'room' && viewBefore !== 'room'))) {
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
  const panel = covered();
  const to = beforeReaction && view === 'room' ? { x: -panel.side, y: panel.foot }
    : chessLens(view, aimedSide ?? null, panel, G.camera.aspect);
  return { x: to.x * innerWidth / 2, y: -to.y * innerHeight / 2 };
}

/** Apply input after a glide so gestures during it aren't lost. */
function followNudge(dt: number): void {
  if (!free && cameraGliding(performance.now())) return;
  const k = reduced() ? 1 : 1 - Math.exp(-NUDGE_FOLLOW * dt);
  let changed = false;
  for (const key of ['yaw', 'pitch', 'zoom'] as const) {
    const delta = nudgeTo[key] - nudgeAt[key];
    if (!delta) continue;
    nudgeAt[key] = Math.abs(delta) < 1e-6 ? nudgeTo[key] : nudgeAt[key] + delta * k;
    changed = true;
  }
  if (free) {
    if (free.move(dt, nudgeAt.yaw) || changed) stageCamera(free.shot(nudgeAt), true);
  } else if (changed && view !== 'free') {
    const shot = chessShot(view, aimedSide ?? null, G.camera.aspect, covered(), nudgeAt, fourSeat());
    stageCamera({ ...shot, near: 0.03, worldArms: true, glide: 1e4 }, true);
  }
}

function turnCamera(dx: number, dy: number): void {
  const yaw = nudgeTo.yaw + dx * NUDGE_PER_PX, pitch = nudgeTo.pitch + dy * NUDGE_PER_PX;
  nudgeTo.yaw = view === 'seat' ? Math.max(-NUDGE.yaw, Math.min(NUDGE.yaw, yaw)) : yaw;
  nudgeTo.pitch = free ? free.tilt(pitch) : view === 'top' ? Math.max(-Math.PI / 6, Math.min(0, pitch))
    : Math.max(-NUDGE.pitch, Math.min(NUDGE.pitch, pitch));
}

function zoomCamera(dy: number): void {
  const zoom = nudgeTo.zoom * Math.exp(dy * ZOOM_PER_PX);
  nudgeTo.zoom = view === 'seat' ? Math.max(NUDGE.near, Math.min(NUDGE.far, zoom))
    : Math.max(0.5, Math.min(free ? 3 : 1.65, zoom));
}

/** Leave primary clicks to chessMarks and the wheel over the panel to its lists. */
function listenNudge(): void {
  const onRoom = (e: MouseEvent): boolean => !G.menuOpen && chessOpen() && e.target instanceof HTMLCanvasElement
    && !elementAt(e.clientX, e.clientY);
  const canTurn = () => view === 'seat' || view === 'top' || view === 'free';
  const canZoom = () => view === 'seat' || view === 'side' || view === 'free';
  // Two fingers over the board belong to the chess camera, not the village orbit.
  const gesture = (a: Touch, b: Touch) => ({
    x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2,
    spread: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
  });
  let pinch: ReturnType<typeof gesture> | null = null;
  addEventListener('touchstart', e => {
    pinch = null;
    if (!chessOpen() || e.touches.length !== 2 || (!canTurn() && !canZoom())) return;
    const [a, b] = Array.from(e.touches);
    if ([a, b].some(t => elementAt(t.clientX, t.clientY))) return;
    pinch = gesture(a, b);
    e.stopPropagation();
  }, { capture: true, passive: true });
  addEventListener('touchmove', e => {
    if (!chessOpen() || !pinch || e.touches.length !== 2) return;
    const next = gesture(e.touches[0], e.touches[1]);
    if (canTurn()) turnCamera(next.x - pinch.x, next.y - pinch.y);
    if (canZoom()) zoomCamera(Math.log(pinch.spread / next.spread) / ZOOM_PER_PX);
    pinch = next;
    e.stopPropagation();
  }, { capture: true, passive: true });
  addEventListener('pointerdown', (e) => {
    if ((e.button === 1 || e.button === 2) && canTurn() && onRoom(e)) {
      turning = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    }
  }, true);
  addEventListener('pointermove', (e) => {
    if (!turning) return;
    if (!chessOpen() || !canTurn() || !(e.buttons & 6)) { turning = null; return; }
    turnCamera(e.clientX - turning.x, e.clientY - turning.y);
    turning = { x: e.clientX, y: e.clientY };
  }, true);
  addEventListener('pointerup', () => { turning = null; }, true);
  addEventListener('contextmenu', (e) => { if (chessOpen() && e.target instanceof HTMLCanvasElement) e.preventDefault(); },
    true);
  addEventListener('wheel', (e) => {
    if (!onRoom(e) || !canZoom()) return;
    e.preventDefault();
    e.stopPropagation();
    zoomCamera(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);
  }, { capture: true, passive: false });
}

function clearRound(): void {
  rematch = null;
  chosen = null;
  promoting = null;
  resignAsked = false;
  markSquares(null, null);
  hidePrize();
  satFor = '';
  releaseHands();
}

/** The panel shown (used from `o`), or put away. */
function showChess(on: boolean, o: VillageObject | null = null): void {
  const was = chessOpen();
  showId('chess', on);
  document.body.classList.toggle('chess-shown', on);
  if (!on) {
    if (!was) return;
    fourPage = false;
    clearFour();
    showFour();
    clearRound();
    ratings.show(false, myRating().rating);
    from = null;
    reactions.update(false);
    beforeReaction = null;
    stageCamera(null, reduced());
    showSeatedArms(null);
    G.player.show(heroShown);
    G.player.model.kit.u.uDissolve.value = 0;
    G.player.idle = heroIdle;
    offsets.clear();
    free = null;
    Object.assign(nudgeTo, NO_NUDGE);
    Object.assign(nudgeAt, nudgeTo);
    turning = null;
    return;
  }
  from = o ?? from;
  if (!was) {
    fourPage = false;
    cameraMenu(false);
    if (panelSmall()) makeSmall(false);
    view = 'seat';
    heroShown = G.player.obj.visible;
    heroIdle = G.player.idle;
    G.player.idle = true;
    showVillageCard(null);
    openPanels(null);
  }
  render();
  aim();
}

/** Leaving a rated game requires confirming resignation. Practice can end immediately. */
function leave(exitTable = false): void {
  if (!chessOpen()) return;
  if (reactions.open) { reactions.toggle(); return; }
  const four = fourMatch();
  if (four) { leaveFour(); fourSeen = revision; clearFour(); ghostGone(); showFour(); }
  const m = chessMatch();
  if (m?.phase === 'playing' && (m.practice || (!m.ghost && !m.with))) resignMatch();
  if (m?.phase === 'playing') {
    resignAsked = true;
    render('Resign to leave this game, or play on.');
    return;
  }
  if (m?.phase === 'asked') answerMatch(false);
  else if (m && (m.phase === 'asking' || m.phase === 'stakes')) cancelMatch('they called it off');
  else if (m?.phase === 'over') {
    if (m.visitor) {
      hearVisitor(m);
      switch (m.visitor.id) {
        case 'bertram': chessFarewell('bertram', bertramRecording('goodbye')); break;
        case 'odo': chessFarewell('odo', recording('boardgoodbye')); break;
        case 'hollis': chessFarewell('scholar', hollisRecording('goodbye')); break;
      }
    }
    closeMatch();
  }
  if (m?.visitor || visiting()) finishVisit(true);
  if (m?.visitor && m.phase !== 'over') {
    commentary = null;
    leaveBoard(PLAYERS[m.visitor.id].home);
  }
  finishTable(!exitTable && !!(m || four));
}

/** The table left behind as he's put out of its building with it open (a beta feature switched off within it,
 *  game/rooms.ts): away whatever is going on there, a game in play over as by walking off. Else its panel and its
 *  camera stayed up over the village. */
function leftBehind(room: string): void {
  if (!chessOpen() || from?.room !== room || G.mode !== 'menu') return;
  if (ratings.editing()) ratings.cancel();
  if (reactions.open) reactions.toggle();
  leave(true);
  if (!chessOpen()) return;
  // (a rated game asks before it's given up: it's over once he's out of its room, and is left then)
  updateChessMatch();
  leave(true);
}
on('roomLeft', leftBehind);

/** The chair belongs to the table. Resetting the game or switching panels must never start a rise. */
function finishTable(back: boolean): void {
  const source = from;
  if (back && source && source.room === G.arena.room && G.mode === 'menu') {
    clearRound();
    fourPage = false;
    cameraMenu(false);
    if (panelSmall()) makeSmall(false);
    showChess(true, source);
  } else {
    showChess(false);
    const sitting = G.player.sitting;
    standingFrom = sitting.seat;
    if (sitting.guided || (standingFrom && (seatedSide() || fourSeats().includes(standingFrom)))) sitting.stand();
    closedFrom(source ?? undefined);
  }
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

/** A line of the list or victory popup. */
function line(kind: 'sub' | 'none' | 'won-said' | 'won-hint', text: string): HTMLElement {
  const p = document.createElement('p');
  p.className = 'ch-' + kind;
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

function ghostPicker(four = false): HTMLElement {
  let picked = four ? GHOST_LEVEL_IDS.indexOf(fourMatch()!.level) : ghostPicked;
  const box = document.createElement('div');
  box.className = 'ch-ghost';
  box.setAttribute('role', 'listitem');
  const colours = (['rare', 'epic', 'legendary', 'ascendant'] as const).map(tier => rarityOf(tier).color);
  const stops = GHOST_LEVEL_IDS.map((level, i) => `<button class="ch-stop" data-at="${i}" style="--sc:${colours[i]}">`
    + `<span>${GHOST_LEVELS[level].difficulty}</span><span>${GHOST_RATING[level]}</span></button>`).join('');
  box.innerHTML = '<div class="ch-ghost-head"><div class="ch-ghost-said"><span class="ch-ghost-name"></span>'
    + '<span class="ch-ghost-what"></span></div>'
    + (four ? '' : '<button class="btn primary ch-ghost-play">Play</button>') + '</div>'
    + '<label class="ch-level" aria-label="Wisp difficulty"><input class="pill" type="range" min="0" max="'
    + (GHOST_LEVEL_IDS.length - 1) + `" step="1" data-inset="${PILL_INSET}"></label><div class="ch-stops">${stops}</div>`;
  const range = $<HTMLInputElement>('input', box), name = $('.ch-ghost-name', box), what = $('.ch-ghost-what', box);
  const show = (): void => {
    const level = GHOST_LEVEL_IDS[picked];
    const colour = colours[picked];
    range.value = String(picked);
    range.dataset.colour = colour;
    box.style.setProperty('--rc', colour);
    name.textContent = 'Wisp';
    const difficulty = GHOST_LEVELS[level].difficulty;
    what.textContent = `${difficulty} · Est. ${GHOST_RATING[level]}`;
    range.setAttribute('aria-label', 'Wisp difficulty');
    range.setAttribute('aria-valuetext', `${difficulty}, about ${GHOST_RATING[level]}`);
    for (const stop of box.querySelectorAll<HTMLElement>('.ch-stop')) {
      const active = Number(stop.dataset.at) === picked;
      stop.classList.toggle('on', active);
      stop.setAttribute('aria-pressed', String(active));
    }
  };
  const pick = (at: number): void => {
    at = Math.max(0, Math.min(GHOST_LEVEL_IDS.length - 1, at));
    if (at === picked) return;
    picked = at;
    if (four) setFourLevel(GHOST_LEVEL_IDS[at]);
    else ghostPicked = at;
    sfx.click();
    show();
  };
  range.addEventListener('input', () => pick(Math.round(Number(range.value))));
  // (a level's name under its stop picks it too)
  for (const stop of box.querySelectorAll<HTMLElement>('.ch-stop')) {
    stop.addEventListener('click', () => pick(Number(stop.dataset.at)));
  }
  if (!four) $('.ch-ghost-play', box).addEventListener('click', () => {
    sfx.click();
    playGhost(GHOST_LEVEL_IDS[picked], undefined, seatedSide());
  });
  show();
  return box;
}

function seatedSide(): Colour | undefined {
  const t = chessTable(), seat = G.player.sitting.seat;
  return t && seat === t.seats.b ? 'b' : t && seat === t.seats.w ? 'w' : undefined;
}

/** Whether he's sat on one of this table's seats, a game on or not. */
function satAtTable(): boolean {
  const { sat, seat } = G.player.sitting;
  return sat && !!seat && (!!seatedSide() || fourSeats().includes(seat));
}

let fourPage = false;
const preview = new FourGame();
let duelView: ChessView = 'seat';

function fourSeat(): number | undefined {
  return fourMatch()?.mine ?? (shownFour() ? Math.max(0, fourSeats().findIndex(s => s === G.player.sitting.seat)) : undefined);
}

/** The picker borrows the tray, never a lobby or a chair. Reframe even if already looking straight down. */
function previewBoard(): void {
  const table = chessTable();
  if (fourPage && chessOpen() && table && fourAvailable()) {
    const opening = !shownFour();
    showFour(table, preview);
    if (!opening) return;
    duelView = view;
    if (view === 'top') aim();
    else setView('top', 'auto');
  } else if (shownFour()) {
    clearFour();
    showFour();
    if (view === duelView) aim();
    else setView(duelView, 'auto');
  }
}

function cameraMenu(open: boolean) {
  $('#chess .ch-cam').classList.toggle('hidden', !open);
  $('#chess .ch-eye').setAttribute('aria-expanded', String(open));
}

function setupPage(open: boolean) {
  const available = G.arena.room === 'tavern' || G.arena.room === 'home';
  $('#chess .ch-modes').classList.toggle('hidden', !open || !available);
  $('#chess .ch-row').classList.toggle('hidden', open);
  for (const b of document.querySelectorAll<HTMLElement>('#chess .ch-mode')) {
    const active = (b.dataset.mode === 'four') === fourPage;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  }
}

function whoList(): HTMLElement[] {
  const guest = visiting();
  if (fourPage) return fourOptions(card);
  if (G.arena.room === 'home' || G.arena.room === 'castleKeep') {
    return [ghostPicker(), line('none', 'Practice only · No rewards or rating changes'), ...friendCards()];
  }
  const id = G.arena.room === 'library' ? 'hollis' : G.arena.room === 'merchant' ? 'odo' : 'bertram';
  const p = PLAYERS[id];
  if (guest) return [menuAction(card(p.name, 'Returning to work…', null, null), 'duel'), ...friendCards()];
  const tier = rarityOf(p.prize);
  const opponent = card(p.name, `${p.difficulty} · Est. ${GHOST_RATING[p.level]} · Rated`, tier.color, () => {
    requestGame(id);
    const invited = visiting();
    if (invited && !invited.returning) showChess(false);
  });
  const prize = document.createElement('span');
  prize.className = 'ch-reward';
  prize.style.setProperty('--rc', tier.color);
  prize.textContent = `Win ${tier.name} gear`;
  opponent.append(prize);
  return [menuAction(opponent, 'duel'), ...friendCards()];
}

// Friends and the Homestead guest list temporarily own Escape and pointer input.
let inviting = false;
function resumeTable(): void {
  if (!inviting || dialogOpen() || document.querySelector('.modal:not(.hidden)')) return;
  inviting = false;
  showId('chess', true);
  if (G.mode !== 'menu' || from?.room !== G.arena.room) { finishTable(false); return; }
  render();
  aim();
}

function friendCards(): HTMLElement[] {
  const out: HTMLElement[] = [];
  const here = chessPartners();
  const guests = G.arena.room === 'home' && !visitingHome && session.peers.size > 0;
  if (!here.length) out.push(card('Invite a friend', guests ? 'Invite a party member to your Homestead' : 'Open Friends to invite a player', null, () => {
    inviting = true;
    showId('chess', false);
    if (guests) showHomestead('guests');
    else openCoop(true, 'friends');
  }));
  for (const { id } of here) {
    const cls = partnerClass(id);
    out.push(card(partnerName(id), `${cls ? CLASSES[cls]?.name ?? 'Hero' : 'Hero'} · Rated ${partnerRating(id)}`,
      null, () => askMatch(id)));
  }
  return out.map(b => menuAction(b, 'friends'));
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
  const rating = m.practice || (!m.with && !m.ghost) || (ours && ratings.label()) ? '' : ` · Rated ${ours ? myRating().rating : m.theirRating}`;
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
  if (!m) return '';
  const name = partnerName(m.with);
  if (m.phase === 'asking') return `Waiting for ${name} to answer.`;
  if (m.phase === 'asked') return `${name} asks you to a game of chess.`;
  if (m.phase === 'stakes') {
    return 'You can stake items or curios. The winner keeps both stakes. When you’re both ready, you’ll take your seats.';
  }
  if (m.phase === 'over') return m.game.ending ? matchEndText(m.game.ending) + '.' : 'The game is over.';
  return '';
}

function playingChess() {
  const four = fourMatch();
  return chessMatch()?.phase === 'playing' || (four?.phase === 'play' && !four.game.over);
}

/** The panel drawn as the game stands (`said`: what to say, else what the game says): before a game the list (who to
 *  play, the stakes), in one the sides' bars round the moves, the panel then a set height (`ch-game`). */
function render(said?: string): void {
  if (!chessOpen()) return;
  const w = watchingNow();
  const playing = playingChess();
  $('#chess .ch-x').classList.toggle('hidden', playing);
  $('#chess .ch-pause').classList.toggle('hidden', !playing);
  setupPage(!w && !fourMatch() && !chessMatch());
  const m = chessMatch();
  const local = myRating().rating;
  ratings.show(!w && !m && !visiting(), local);
  const comparison = $('#chess .ch-personal');
  const external = !w && m?.me && (m.phase === 'playing' || m.phase === 'over') ? ratings.label() : '';
  comparison.classList.toggle('hidden', !external);
  comparison.textContent = external ? `Last Stand ${local} · ${external}` : '';
  if (w) { renderWatched(w, said); return; }
  const game = m && (m.phase === 'playing' || m.phase === 'over') ? m : null;
  const four = fourMatch();
  $('#ch-title').textContent = four ? four.game.teams ? 'Teams of two' : 'Free-for-all'
    : ratings.editing() ? 'Your ratings' : !m ? 'Chess' : m.phase === 'over' ? 'Game over' : m.practice ? 'Practice' : 'Chess';
  $('#chess .ch-box').classList.toggle('ch-game', !!game);
  const stands = four ? fourStatus(four) : status(m);
  const st = $('#chess .ch-status');
  st.textContent = stands;
  st.classList.toggle('hidden', !stands);
  const list = $('#chess .ch-list');
  const items = four ? fourCards(four, card) : game ? [] : !m ? whoList() : m.phase === 'stakes' ? stakesList(m) : [];
  if (four?.phase === 'lobby' && four.players.some(id => !id)) items.push(ghostPicker(true));
  list.replaceChildren(...items);
  list.classList.toggle('hidden', !items.length);
  const mine = mySide(game);
  showSide($('#chess .ch-them'), game, other(mine));
  showMoves(game);
  showSide($('#chess .ch-us'), game, mine);
  $('#chess .ch-promo').classList.toggle('hidden', !promoting);
  const b1 = $<HTMLButtonElement>('#chess .ch-b1'), b2 = $<HTMLButtonElement>('#chess .ch-b2');
  if (four?.phase === 'lobby') {
    button(b1, 'Back', () => { leaveFour(); fourSeen = revision; render(); });
    button(b2, 'Start', four.invited.size ? null : startFour, 'primary');
  } else if (four?.phase === 'invite') {
    button(b1, null);
    button(b2, 'Join', joinFour, 'primary');
  } else if (!m) { button(b1, null); button(b2, null); }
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
      button(b1, m.draw === 'mine' ? 'Draw offered' : m.with || m.ghost ? 'Offer draw' : 'Call it a draw', m.draw ? null : requestDraw);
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
  marks = marked(m);
  $('#chess .ch-said').textContent = four ? fourHint(four) : said ?? saidOf(m);
  watchChosen = null;
}

/** the square the side to move has chosen in a game watched (null: none), outlined */
let watchChosen: number | null = null;

/** The panel on a game of others at the table, watched: who plays it, both sides' bars with their ratings round the
 *  moves, no buttons; their chosen square lit on the board. */
function renderWatched(w: Watched, said?: string): void {
  $('#ch-title').textContent = 'Watching chess';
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
    const game = m.game;
    if (chosen !== null && [...marks.values()].includes('castle')) return 'Castle by tapping a marked rook or dragging your king onto it.';
    const last = game.last;
    if (chosen === null && !chessNote() && last && castlingRook(game.pos.board[last.to], last)) {
      return `${game.turn === 'w' ? 'Black' : 'White'} castled ${last.to > last.from ? 'kingside' : 'queenside'}.`;
    }
    return chessNote() || (m.visitor ? `Victory earns ${rarityOf(PLAYERS[m.visitor.id].prize).name} gear` : 'Tap or drag a piece to move');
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
  if (g.last) {
    out.set(g.last.from, 'last');
    out.set(g.last.to, 'last');
    const rook = castlingRook(g.pos.board[g.last.to], g.last);
    if (rook) { out.set(rook.from, 'last'); out.set(rook.to, 'last'); }
  }
  if (!g.ending && inCheck(g.pos, g.turn)) out.set(kingOf(g.pos, g.turn), 'check');
  if (sel !== null) {
    out.set(sel, 'chosen');
    for (const mv of g.legal(sel)) {
      out.set(mv.to, g.pos.board[mv.to] || (mv.to === g.pos.ep && g.pos.board[sel]?.k === 'p') ? 'take' : 'to');
      const rook = castlingRook(g.pos.board[sel], mv);
      if (rook) out.set(rook.from, 'castle');
    }
  }
  return out;
}

// --- what the player does ----------------------------------------------------------------------------

function requestDraw(): void {
  const m = chessMatch();
  if (m?.phase !== 'playing') return;
  offerDraw();
  // Villagers decide immediately. A refusal leaves the position and turn unchanged.
  if (m.visitor) hearVisitor(m, !m.game.ending);
}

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
function ours(m: Match | null, dropping = false): m is Match {
  return !!m && m.phase === 'playing' && G.player.sitting.sat && (!m.with || (partnerPlayer(m.with)?.remote.sit.w ?? 0) > 0.98)
    && (!occupied() || (dropping && holdingPiece())) && !m.game.ending && (!m.me || m.game.turn === m.me) && !m.draw && !goingHome();
}

function hold(sq: number, aim: Vec3 | null) {
  const m = chessMatch();
  if (!heroReach || !ours(m, true) || promoting) return;
  holdPiece(sq, aim, mySide(m), heroReach.take);
  if (holdingPiece() && m.me) pointDrag(sq, aim ?? {
    x: (sq % 8 - 3.5) * BOARD.sq, z: (3.5 - Math.floor(sq / 8)) * BOARD.sq,
  });
}

function drop(to: number | null) {
  const m = chessMatch();
  if (to !== null && chosen !== null && ours(m, true)) {
    const target = boardDestination(m.game, chosen, to);
    if (target !== null) { moveChosen(m.game, chosen, target); return; }
  }
  stopDrag();
  returnPiece();
  chosen = null;
  if (chessOpen()) render();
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
  if (sq !== null && chosen !== null) {
    const target = boardDestination(g, chosen, sq);
    if (target !== null) { moveChosen(g, chosen, target); return; }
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

function moveChosen(g: ChessGame, from: number, to: number): void {
  resignAsked = false;
  if (!promotes(g.pos, from, to)) { play(from, to); return; }
  promoting = { from, to };
  if (panelSmall()) makeSmall(false);
  render();
}

/** Our move from `a` to `b` (a pawn promoted to `promo`) made. */
function play(a: number, b: number, promo?: Kind): void {
  chosen = null;
  promoting = null;
  if (!moveMatch(a, b, promo)) { stopDrag(); returnPiece(); }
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
  const match = chessMatch();
  if (!fourMatch()) {
    if (table && b && key !== 'start') {
      for (const side of ['w', 'b'] as const) {
        const teller = b.watched?.sides[side].player;
        const id = teller && b.watched?.tellers.has(teller) ? teller : b.me === other(side) ? match?.with : undefined;
        peerHand(table.seats[side], id);
      }
      const side = b.game.turn;
      if (b.me !== side && (b.watched || match?.with)) {
        const drag = !b.over && remoteDrag(b.id, b.game.moves.length);
        const hand = peers.get(table.seats[side]);
        if (drag && hand && hand.player === partnerPlayer(drag.from)) {
          holdPiece(drag.sq, new Vec3(drag.x / 1000, 0, drag.z / 1000), side, hand.take);
        } else if (holdingPiece() && key === boardFor.key) returnPiece();
      }
    } else if (peers.size) releasePeers();
  }
  if (table === boardFor.table && key === boardFor.key) return;
  const same = table === boardFor.table && boardFor.key !== '';
  const glide = !!g && same && boardFor.key === `${b!.id}:${g.moves.length - 1}`;
  const home = key === 'start' && same;
  boardFor = { table, key };
  if (!table) return;
  const ours = match && (!match.me || match.me !== g?.turn);
  const hand = !glide || !g ? undefined : ours ? heroReach?.take : match?.visitor ? visiting()?.reach.take
    : match?.ghost ? ghostGrasp : (peers.get(table.seats[other(g.turn)]) ?? partnersVisitor()?.reach)?.take;
  const moving = showPosition(key === 'start' || !g ? START_BOARD : g.pos.board, home ? 'home' : glide, hand);
  if (home && moving > 0) {
    // (each heard as it's set down; none slides, lifted over the others)
    homeShown = false;
    chosen = null;
    render();
  } else if (moving > 0 && !hand) sfx.chessSlide(moving);
}

/** The pieces' heights on `board` by square, for a press or the pointer tried against their bodies. */
const standing = (board: readonly (Piece | null)[]) => (sq: number): number => {
  const p = board[sq];
  return p ? chessTable()?.heights[p.k] ?? 0 : 0;
};

/** The board as the room shows it now: the game's, or the start while none is on or the pieces go home. */
function shownBoard(): readonly (Piece | null)[] {
  const b = boardGame();
  return b && !boardHome(b) ? b.game.pos.board : START_BOARD;
}

/** the piece named under the pointer now (its square, -1: none) and its name */
let named = -1, namedAs = '';
const KIND_NAMES: Record<Kind, string> = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };

/** Name only a hit on the piece itself. A touch on the cross keeps the label up until release. */
function nameUnderPointer(): void {
  const four = shownFour();
  const touch = four && fourTouch;
  const x = touch?.clientX ?? input.mouse.x, y = touch?.clientY ?? input.mouse.y;
  let sq = -1, name = '';
  if (chessOpen() && !holdingPiece() && !document.pointerLockElement &&
      (touch || (!input.touchMode && !input.mouse.overUI))) {
    if (four) {
      sq = squareAtFour(x, y, true);
      const p = four.board[sq];
      if (p) name = SIDES[p.side] + ' ' + KIND_NAMES[p.kind].toLowerCase();
    } else if (!elementAt(x, y)) {
      const board = shownBoard();
      sq = squareNear(x, y, standing(board)) ?? -1;
      const p = board[sq];
      if (p) name = (p.c === 'w' ? 'White ' : 'Black ') + KIND_NAMES[p.k].toLowerCase();
    }
  }
  if (!name) {
    if (named >= 0) hideTooltip();
    named = -1;
    return;
  }
  const at = { clientX: x, clientY: touch ? y - 55 : y };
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
  const reach = chessReach(spot, [hands.L, hands.R], boardWorld(), false, !!fourMatch());
  // Blend into the first-person reach during camera transitions. Other players
  // and all outside views keep their full-body pose.
  let seatWeight = 0;
  player.chessPose = dt => {
    const seated = player === G.player && view === 'seat';
    seatWeight += ((seated ? 1 : 0) - seatWeight) * (1 - Math.exp(-dt * 14));
    // Compose a gesture over the resting hands on both clients. A piece always owns the grip.
    if (reach.busy) {
      if (player.local && emotePlaying()) stopEmote();
      dropEmoteOf(player);
    }
    const gesture = heroEmote.over(player, dt, undefined);
    reach.update(Math.min(0.1, dt), false, false, seatWeight);
    gesture?.();
  };
  player.chessHolds = () => reach.busy;
  const pose = player.chessPose;
  return Object.assign(reach, { player, spot, release() {
    if (player.chessPose !== pose) return;
    player.chessPose = undefined;
    player.chessHolds = undefined;
  } });
}

// Bind to the actual chair, independent of whose camera looks across the board.
// A look change can replace a peer's entire model while the match stays open.
function peerHand(seat: Seat, id: string | undefined) {
  const player = id ? partnerPlayer(id) : null;
  const previous = peers.get(seat);
  // A report can outlive its sender's visit. Never reach across the room
  // from a different stool, or leave a half-finished grip blocking a reset.
  const spot = previous?.spot ?? (player && seatSpot(seat));
  const seated = player && spot && player.remote.sit.w > 0.98 &&
    (G.arena.room !== 'castleKeep' || player.remote.upper) &&
    Math.hypot(player.pos.x - spot.x, player.pos.z - spot.z) < 0.25;
  if (seated && previous?.player === player) return;
  if (previous) {
    previous.release();
    peers.delete(seat);
  }
  if (!seated) return;
  const hand = seatReach(player, spot);
  if (hand) {
    // If a partner stands or leaves mid-capture the board must still finish its queued glides.
    const take = hand.take;
    hand.take = (piece, held) => peers.get(seat) !== hand || take(piece, held);
    peers.set(seat, hand);
  }
}

function releasePeers() {
  for (const reach of peers.values()) reach.release();
  peers.clear();
}

function releaseHands(): void {
  stopDrag();
  returnPiece(true);
  heroReach?.release();
  releasePeers();
  heroReach = undefined;
}

/** The hero sat at his side of the board as a game begins, his sit kept going while the panel holds him still. */
function keepSat(m: Match | null): void {
  if (m?.phase === 'playing' && satFor !== m.id && chessOpen()) {
    const spot = chessSpot(mySide(m));
    if (spot) {
      satFor = m.id;
      if (viewMode() === 'first') setView('seat', 'auto');
      G.player.walkTo = null;
      G.player.sitting.takeSeat(G.player, spot);
      releaseHands();
      heroReach = seatReach(G.player, spot);
    }
  }
  if (chessOpen() && G.player.idle && !G.player.sitting.guided) {
    G.player.sitting.update(G.player, G.dt, true, false);
  }
  if (m?.phase === 'over' && boardFor.key === 'start' && !occupied()) {
    if (heroReach || peers.size) releaseHands();
    // A deliberate walk away still exits after the reset. Otherwise leave the results up.
    if (chessOpen() && !free && !rematch &&
        (input.stick.x || input.stick.y || WALK_KEYS.some(isDown))) leave(true);
  }
}
const WALK_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'];

let fourSeen = 0, fourOut = 0, fourEnded = false;
let lastSeat: SeatSpot['seat'] | undefined;
let standingFrom: SeatSpot['seat'] | undefined;

function stepTable() {
  stepFour();
  const t = chessTable(), match = fourMatch(), sitting = G.player.sitting;
  const seat = sitting.sat ? sitting.seat : undefined;
  const arrived = seat && seat !== lastSeat;
  lastSeat = seat;
  const use = () => showChess(true, villageObject(t!.venue === 'tavern' ? 'chessTable' : t!.venue + 'Chess') ?? null);
  // The chair owns E through the stand animation. Reopen this board without cancelling the rise.
  if (standingFrom !== sitting.seat || sitting.guided || sitting.sat) standingFrom = undefined;
  const reopen = standingFrom && wasPressed('e');
  const chair = reopen ? standingFrom : arrived ? seat : undefined;
  if (chair && t && t.venue === G.arena.room && G.mode === 'menu' &&
      (chair === t.seats.w || chair === t.seats.b || fourSeats().includes(chair)) &&
      !chessOpen() && !match && !chessMatch() && (!visiting() || visiting()?.returning) && !dialogOpen() && !document.querySelector('.modal:not(.hidden)')) use();
  if (fourSeen !== revision) {
    fourSeen = revision;
    clearFour();
    if (!match || !t) {
      ghostGone();
      showFour();
      finishTable(!!t);
      return;
    }
    if (!chessOpen()) use();
    if (match.phase === 'play' && satFor !== match.id) {
      const spot = seatSpot(fourSeats()[match.mine]);
      if (!spot) { leaveFour(); return; }
      if (match.players.some(id => !id)) prepareWisp();
      satFor = match.id;
      fourOut = 0;
      fourEnded = false;
      G.player.walkTo = null;
      sitting.takeSeat(G.player, spot);
      releaseHands();
      heroReach = seatReach(G.player, spot);
      view = 'top';
      aim();
    } else if (match.phase !== 'play') setView('top', 'auto');
    render();
  }
  if (!match) {
    if (fourPage || shownFour()) previewBoard();
    return;
  }
  if (t) {
    const last = match.game.last;
    const mover = last && match.game.board[last.to]?.side;
    const seats = fourSeats(t);
    if (match.phase === 'play') {
      for (let i = 0; i < seats.length; i++) {
        if (i !== match.mine) peerHand(seats[i], match.players[i]);
      }
    }
    const reach = mover == null ? undefined : mover === match.mine ? heroReach?.take
      : match.players[mover] ? peers.get(seats[mover])?.take : (target: Node) => fourGrasp(target, mover, t.white);
    const moving = movingSide(match.game);
    showFour(t, match.game, selectedFour, reach);
    const g = match.game;
    stepFourPress();
    const own = g.turn === match.mine;
    const drag = own ? localDrag() : remoteDrag(match.id, g.ply);
    const hand = own ? heroReach : peers.get(seats[g.turn]);
    if (drag && drag.id === match.id && drag.ply === g.ply && hand && !g.over) {
      dragFour(drag.sq, new Vec3(drag.x / 1000, 0, drag.z / 1000), hand.take);
    } else dragFour(-1);
    if (movingSide(g) != null) return;
    if (moving != null) render();
    // Results belong to the landing, once per transition on each client.
    if (match.phase === 'play' && (g.out.size > fourOut || (g.over && !fourEnded))) {
      if (g.out.size > fourOut || (g.teams && g.winner !== null)) sfx.chessOut();
      const justLost = [...g.out].slice(fourOut).includes(match.mine);
      fourOut = g.out.size;
      fourEnded = g.over;
      if (g.over || justLost) {
        const result = fourResult(match);
        showResult(result.title, result.message, g.teams ? 'Teams of two' : 'Free-for-all', result.button);
      }
    }
  }
}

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

/** The popup of what a game won centered on the screen (Kenneth: "actually show a popup, where you get
 *  the gear, and you can hover over it to see it"), heard as its best's rarity drops; Done puts it away. */
function showPrize(p: ChessPrize): void {
  const box = $('#chess .ch-won');
  const list = $('.ch-won-items', box);
  list.replaceChildren(
    ...p.items.map((it) => prizeCard(it.name, `${itemWhat(it, null)} · Power ${itemPower(it)}`, rarityOf(it.rarity).color, itemIconSVG(it), it)),
    ...[...counted(p.curios)].map(([id, n]) => prizeCard(DECOR[id as DecorId].name, `Curio${n > 1 ? ` ×${n}` : ''}`,
      curioColour(id), '', null)),
  );
  const hint = p.items.length
    ? `Added to your bag. ${input.touchMode ? 'Press' : 'Hover over'} ${p.items.length > 1 ? 'an item' : 'the item'} for stats.` : '';
  showResult('Victory', `You beat ${p.from}!`, hint, 'Done', true);
  const best = Math.max(0, ...p.items.map((it) => rarityIndex(it.rarity)));
  sfx.loot(best);
}

function showResult(title: string, message: string, hint: string, button: string, prize = false) {
  const box = $('#chess .ch-won');
  const list = $('.ch-won-items', box);
  if (!prize) list.replaceChildren();
  list.classList.toggle('hidden', !prize);
  box.classList.toggle('ch-lost', title === 'Defeat' || title === 'Eliminated');
  $('.ch-won-title', box).textContent = title;
  $('.ch-won-ok', box).textContent = button;
  // Rebuild variable lines so the kit measures the new text on each opening.
  $('.ch-won-said', box).replaceWith(line('won-said', message));
  $('.ch-won-hint', box).replaceWith(line('won-hint', hint));
  $('#chess .ch-box').classList.add('ch-prize-open');
  box.classList.remove('hidden');
}

/** The popup put away. */
function hidePrize(): void {
  hideTooltip();
  $('#chess .ch-won').classList.add('hidden');
  $('#chess .ch-box').classList.remove('ch-prize-open');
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
  if (m?.practice && m.ghost) prepareWisp();
  if (m?.visitor && m.game.ending?.why === 'resigned') hearVisitor(m);
  if (!m || m.phase !== 'playing') {
    // A successful mating drop must still play out through keepBoard.
    if (chosen !== null) returnPiece();
    chosen = null; promoting = null; resignAsked = false;
  }
  render();
});

// Escape pauses live games. Stop any pending drag before the next click belongs to Pause.
// Keys 1 to 6 pick the view.
dialog({
  table: { id: 'chess', playing: playingChess, suspend() {
    turning = null;
    clearFour();
    stepPress();
    hideTooltip();
    named = -1;
  } },
  open: chessOpen,
  close: () => {
    if (ratings.editing()) ratings.cancel();
    else if (fourMatch() && !$('#chess .ch-won').classList.contains('hidden')) hidePrize();
    else leave();
  },
  keys: () => {
    if (ratings.editing() || reactions.keys()) return;
    const k = VIEWS.findIndex((_, i) => wasPressed(String(i + 1)));
    if (k >= 0) setView(VIEWS[k]);
  },
});
// (the chess table used, in the tavern: game/villageUses.ts)
villageUse('chess', {
  use(o) {
    selectTable(o.room ?? null);
    const guest = visiting();
    if (guest && !guest.returning && !chessMatch()) return;
    if (chessMatch()?.venue !== o.room) closeMatch();
    showChess(true, o);
  },
  leave() { leave(true); },
  shows: (o) => chessOpen() && from === o,
});

screen({
  init() {
    reactions = chessEmotes(
      () => G.player.sitting.sat && !G.player.casting && !promoting && !holdingPiece() && !heroReach?.busy,
      () => view !== 'free' && view !== 'room' && !reduced(),
      () => {
        beforeReaction = view;
        setView('room', 'emote');
      },
    );
    ratings = ratingPanel($('#chess'));
    drawChess();
    takeKeyWhen(chessOpen);
    $('#chess .ch-pause').onclick = () => input.pressed.add('escape');
    $('#chess .ch-x').onclick = () => $<HTMLButtonElement>('#chess .ch-close').click();
    $('#chess .ch-min').onclick = () => { sfx.click(); if (ratings.editing()) ratings.cancel(); makeSmall(!panelSmall()); };
    $('#chess .ch-close').onclick = () => { sfx.click(); leave(); };
    $('#chess .ch-eye').onclick = () => {
      sfx.click();
      cameraMenu($('#chess .ch-cam').classList.contains('hidden'));
    };
    for (const b of document.querySelectorAll<HTMLButtonElement>('#chess .ch-mode')) {
      b.onclick = () => {
        fourPage = b.dataset.mode === 'four';
        sfx.click();
        cameraMenu(false);
        render();
      };
    }
    for (const b of document.querySelectorAll<HTMLButtonElement>('#chess .ch-view')) {
      b.onclick = () => { setView(b.dataset.view as ChessView); cameraMenu(false); };
    }
    for (const b of document.querySelectorAll<HTMLButtonElement>('#chess .ch-pick')) {
      b.onclick = () => { sfx.click(); promote(b.dataset.kind as Kind); };
    }
    $('#chess .ch-won-ok').onclick = () => { sfx.click(); hidePrize(); };
    listenFour();
    stepPress = pickSquares(() => chessOpen() && !G.menuOpen && !shownFour() && !reactions.open, pick, (sq) => standing(shownBoard())(sq), () => chosen, sq => {
      const m = chessMatch();
      return !promoting && ours(m) && !!m.game.legal(sq).length;
    }, hold, drop);
    listenNudge();
    // (the board framed again in what the panel leaves as the window changes its size or turns)
    addEventListener('resize', () => aim(true));
  },
  frame() {
    selectTable(G.arena?.room ?? null);
    resumeTable();
    G.player.atBoard = chessOpen() || satAtTable();
    stepTable();
    updateChessMatch();
    // Start the final carry before the visiting opponent can head home.
    keepBoard();
    stepPress();
    sendDrag();
    tryRematch();
    stepVisit(Math.min(0.1, G.dt), chessOpen(), occupied() || boardFor.key !== 'start');
    stepVisitors(Math.min(0.1, G.dt));
    const guest = visiting();
    const arrival = guest && !guest.returning && !guest.seated ? guest.id : null;
    if (arrival !== arriving) {
      arriving = arrival;
      $('#ch-arrival span').textContent = arrival ? PLAYERS[arrival].name + ' is on his way…' : '';
      $('#ch-arrival').classList.toggle('hidden', !arrival);
    }
    const m = chessMatch();
    if (!m && chessOpen()) {
      const players = chessPartners().map(p => p.id).join(',');
      const roster = guest ? players + '|' + guest.id + (fourPage && fourSeats().some(s => s.reserved) ? '|reserved' : '') : players;
      if (roster !== listed) { listed = roster; render(); }
    }
    // (the Ghost's turn played by its hand, once the pieces have stopped)
    const now = performance.now();
    if (chessTable()) stepGhost(Math.min(0.1, (now - ghostAt) / 1000), goingHome() || occupied() || (chessOpen() && !G.player.sitting.sat));
    else ghostGone();
    ghostAt = now;
    openOnNews(m);
    hearVisitor(m);
    if (prizeWaiting && chessOpen()) { showPrize(prizeWaiting); prizeWaiting = null; }
    keepSat(m);
    if (chessOpen()) {
      reactions.update(m?.phase === 'playing' && !m.game.ending && !m.draw && !resignAsked,
        !!beforeReaction && cameraGliding(performance.now()));
      if (beforeReaction && !reactions.pending && !emotePlaying()) {
        const previousView = beforeReaction;
        beforeReaction = null;
        setView(previousView, 'emote');
      }
    }
    // (aimed again when the side it's taken from changes: a game begun as black, or the stools taken by others. The room's
    // view stood on where it was aimed before the game, from across white's stool, and the hero sat down between it
    // and the board on black's)
    if (chessOpen() && viewSide(m) !== aimedSide) aim();
    tellChosen(m?.phase === 'playing' ? chosen : null);
    if (chessOpen()) markSquares(marks, watchingNow() ? watchChosen : chosen);
    // (the camera on its way round the board, a step a frame)
    if (chessOpen() && !free && cameraGliding(performance.now())) stageCamera(cameraNow(performance.now()));
    if (chessOpen()) { followNudge(Math.min(0.1, G.dt || 1 / 60)); showHero(); }
    if (!G.menuOpen) nameUnderPointer();
  },
});
