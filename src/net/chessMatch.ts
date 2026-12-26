// A game of chess at the tavern's table between two players in the room, or one playing both sides (Kenneth: "being able
// to play against each other, and even placing in gear (optional), like curios and items, and the winner gets to keep
// all"; the screen is ui/screens/chess, the board world/chessTable.ts, the rules src/chess/rules.ts, the stakes
// src/chess/stakes.ts). Asked straight to the partner's game (`ctl` `cg?`, answered `cgy`), each side then puts up a
// stake or none (`cgs`, a revision each) and says it's ready for both stakes as they stand (`cgr`). As a trade's
// (net/trade.ts), the host rules: both ready for the same two stakes, both in the tavern, and the table free, it starts
// the game (`cggo`, who plays white drawn at random), and each staked item stays locked in its inventory until the
// game ends (loot/trade.ts `stakeLocked`). The moves go straight to the partner (`cgm`), each checked by the rules
// there; a draw is offered and answered (`cgd`), a game resigned (`cgq`). Over, each game tells the host how it ended
// (`cgc`): the same from both, the host rules it (`cgdone`) and the winner's game takes both stakes into his stores,
// saved at once; told apart, or a player gone, a run begun, the room gone, it's off (`cgend`, `cgx`) and nothing
// moves. The winner keeps what's won as a trade's items are kept: each item cut to what could be made, a fresh id.
// Villagers and practice at home use the same worker. Only villager games are rated and award gear.
// Watched (Kenneth: "can people spectate a match if standing around (without touching pieces)", "they can still click
// E to interact, see a menu for the moves, the players (with their chess score), change views, see where they are
// clicking"): every game at the table, a partner's, the Ghost's or both sides alone, is told to the whole room as it
// stands (`cgw`, again as it changes and every few seconds), each player's chosen square with it, and each game in the
// tavern that isn't in it shows it on its own board and panel. The table holds one game at a time: while one is told,
// no other is begun there (asked, answered or ruled by the host: "another game is on at the table").
import { G } from '../state';
import { sharesHome, visiting } from '../game/home';
import { RUN } from '../data/balance';
import { DECOR, DECOR_IDS, type DecorId } from '../data/decor';
import { LEGAL } from '../data/legal';
import { ChessGame, endingText, other, type Colour, type Ending, type Kind } from '../chess/rules';
import { GHOST_LEVELS, ghostTakesDraw, type GhostLevel } from '../chess/ghost';
import { offDuty, PLAYERS, type Venue, type Villager } from '../chess/villagers';
import { chessPrize } from '../chess/prize';
import { GHOST_RATING, RATING, cleanRecord, freshRecord, rated, type Score } from '../chess/rating';
import { applySettlement, cleanCurios, emptyStake, NO_STAKE, settle, STAKE_MOST, stakeProblem, type Stake } from '../chess/stakes';
import { saveProfile } from '../loot/profile';
import { saveSlot } from '../loot/saveSlots';
import { cleanOffer, stakeLocked } from '../loot/trade';
import { keepOverInventory } from '../loot/stores';
import { ilvlReached, legalFrom } from '../loot/legal';
import { newItemId } from '../loot/items';
import { netLog } from './netlog';
import { onMessages } from './messages';
import { fourMatch } from './fourChess';
import { isHost } from './role';
import { hostOf, selfId, sendLook, sendPeer, sendTavern, session } from './session';
import { ROOM_IDS } from '../data/houses';
import type { Item, Profile } from '../types';

/** Where a game stands: we asked and wait, we're asked, the stakes put up, under way, or over. */
export type MatchPhase = 'asking' | 'asked' | 'stakes' | 'playing' | 'over';

export interface Match {
  id: string;
  /** the partner's id ('' playing both sides alone, or the Ghost) */
  with: string;
  /** the Ghost's level, playing it (null: a partner, or both sides) */
  ghost: GhostLevel | null;
  practice?: boolean;
  visitor?: { id: Villager; venue: Venue };
  venue: Venue;
  phase: MatchPhase;
  /** our side (null playing both sides, or before the game starts) */
  me: Colour | null;
  game: ChessGame;
  mine: Stake; mineRev: number;
  theirs: Stake; theirsRev: number;
  ready: boolean; theirReady: boolean;
  /** a draw offered, by us or by them, and not yet answered */
  draw: 'mine' | 'theirs' | null;
  /** the hero and save the stake was put up from as the game began (the stakes settled on them) */
  kept: { profile: Profile; slot: number } | null;
  /** our game's word on how it ended sent to the host */
  claimed: boolean;
  /** what the game's end did to our stores, said, or null not settled yet */
  settled: string | null;
  /** the partner's chess rating as the game began (chess/rating.ts; his look's, the start's where it says none) */
  theirRating: number;
  /** our rating before the game and after it, once a rated game's end has moved it (none: not rated, or not yet) */
  rated: { from: number; to: number } | null;
}

/** the game at the table: ours now, or the last one, kept to show how it ended */
let match: Match | null = null;
/** what the last message said that closed a game before it began (an ask declined, a game called off) */
let note = '';
let made = 0;
const listeners = new Set<() => void>();
const changed = (): void => {
  for (const fn of listeners) fn();
};

/** what's told of the items a game won into the hero in play (the bag marks them new) */
const wonListeners: ((got: Item[]) => void)[] = [];
/** Calls `fn` with the items a game won, each time one is settled on the hero in play. */
export function onChessWon(fn: (got: Item[]) => void): void { wonListeners.push(fn); }

/** What a game won: who from (the Ghost's level, or the partner), the items and the curios. */
export interface ChessPrize { from: string; items: Item[]; curios: string[] }
const prizeListeners: ((p: ChessPrize) => void)[] = [];
/** Calls `fn` with what a game won, each time a win gives the hero in play something. */
export function onChessPrize(fn: (p: ChessPrize) => void): void { prizeListeners.push(fn); }


/** Calls `fn` whenever the game at the table or what's said of it changes. */
export function onChessMatch(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The game at the table (null: none), and what was said as the last one closed. */
export const chessMatch = (): Match | null => match;
export const chessNote = (): string => note;

/** A partner's name tag ('' alone). */
export const partnerName = (id: string): string => session.peers.get(id)?.tag || 'Your partner';
/** A partner's class (to tell what of our gear he could use). */
export const partnerClass = (id: string): string | null => session.peers.get(id)?.look?.cls ?? null;

const hasBoard = (room: unknown): room is Venue =>
  room === 'tavern' || room === 'library' || room === 'merchant' || room === 'home' || room === 'castleKeep';
const meHere = (): boolean => G.mode !== 'run' && hasBoard(G.arena?.room);
export function partnerHere(id: string): boolean {
  const room = G.arena?.room;
  const peer = session.peers.get(id);
  return hasBoard(room) && !!peer?.player && !peer.inRun && peer.room === ROOM_IDS.indexOf(room) + 1
    && (room !== 'home' || sharesHome(selfId(), id, peer.visiting ?? ''));
}
export function chessPartners() {
  return [...session.peers.values()].filter(p => partnerHere(p.id)).map(p => ({ id: p.id, player: p.player! }));
}
/** The room's host: this game's own id when it hosts (`hostOf` is the host a guest met, '' on the host itself; the
 *  host's rulings never ran and its own game never heard them start a staked game). */
const host = (): string => (isHost() ? selfId() : hostOf());

/** A new game with partner `with` (or alone), in `phase`. */
function fresh(id: string, withId: string, phase: MatchPhase): Match {
  return {
    venue: hasBoard(G.arena.room) ? G.arena.room : 'home',
    id, with: withId, ghost: null, phase, me: null, game: new ChessGame(), mine: NO_STAKE, mineRev: 0, theirs: NO_STAKE, theirsRev: 0,
    ready: false, theirReady: false, draw: null, kept: null, claimed: false, settled: null,
    theirRating: RATING.start, rated: null,
  };
}

/** Whether a game is under way or being set up (an ask, the stakes, the moves): one at a time. */
export const matchBusy = (): boolean => !!fourMatch() || (!!match && match.phase !== 'over');

// --- what this game's player does ------------------------------------------------------------------

/** Asks partner `id` to a game. */
export function askMatch(id: string): void {
  if (matchBusy() || !selfId() || !meHere() || !partnerHere(id)) return;
  if (tableTaken()) { note = TABLE_TAKEN; changed(); return; }
  note = '';
  match = fresh(`${selfId()}.${++made}.${Date.now() % 1e6}`, id, 'asking');
  sendPeer({ t: 'cg?', id: match.id, venue: match.venue }, id);
  changed();
}

/** A game alone, playing both sides: no stake, nothing sent. */
export function playAlone(): void {
  if (matchBusy()) return;
  if (tableTaken()) { note = TABLE_TAKEN; changed(); return; }
  note = '';
  match = fresh(`alone.${++made}`, '', 'playing');
  changed();
}

/** Play White unless already seated at Black's side. The Wisp can use any strength. */
export function playGhost(level: GhostLevel, visitor?: Match['visitor'], seated?: Colour): void {
  if (matchBusy()) return;
  const practice = !visitor;
  if (practice && G.arena.room !== 'home' && G.arena.room !== 'castleKeep') return;
  if (!practice && tableTaken()) { note = TABLE_TAKEN; changed(); return; }
  note = '';
  match = fresh(`${visitor?.id ?? 'ghost'}.${++made}`, '', 'playing');
  match.visitor = visitor;
  match.practice = practice;
  match.ghost = level;
  match.me = seated ?? 'w';
  match.theirRating = GHOST_RATING[level];
  changed();
}

/** The Ghost's side in the game (null: none plays). */
export const ghostSide = (m: Match | null): Colour | null => (m?.ghost && m.me ? other(m.me) : null);

/** The Ghost's move made, `from` `to` (a pawn promoted to `promo`): made if it's the Ghost's to make and legal. */
export function ghostPlays(from: number, to: number, promo?: Kind): boolean {
  if (match?.phase !== 'playing' || match.game.ending || match.game.turn !== ghostSide(match)) return false;
  if (!match.game.move(from, to, promo)) return false;
  match.draw = null;
  afterMove();
  return true;
}

/** Our answer to the ask waiting: yes, the stakes are put up next. */
export function answerMatch(yes: boolean): void {
  if (match?.phase !== 'asked') return;
  sendPeer({ t: 'cgy', id: match.id, yes }, match.with);
  if (yes) match.phase = 'stakes';
  else {
    note = 'You declined the game.';
    match = null;
  }
  changed();
}

/** The game called off by us (`why` told to the partner and the host), before it began or under way: nothing moves.
 *  The panel's Leave doesn't call it: under way, the game goes on with the panel shut. */
export function cancelMatch(why = 'they called it off'): void {
  if (!match) return;
  if (match.with && match.phase !== 'over') {
    const m = { t: 'cgx', id: match.id, why, with: match.with };
    sendPeer(m, match.with);
    toHost(m, true);
  }
  if (match.phase === 'playing' && match.with) {
    unlock();
    note = 'You left the game: nothing moved.';
  } else if (match.phase !== 'over') note = '';
  match = null;
  changed();
}

/** The stake as it would be with `item` of the inventory in it or out of it. */
export function stakeItem(item: Item, on: boolean): void {
  if (match?.phase !== 'stakes' || match.ready) return;
  const items = match.mine.items.filter((it) => it.id !== item.id);
  if (on && items.length < STAKE_MOST.items) items.push(item);
  setStake({ items, curios: match.mine.curios });
}

/** The stake with a copy of curio `id` put in (`on`) or taken out. */
export function stakeCurio(id: string, on: boolean): void {
  if (match?.phase !== 'stakes' || match.ready) return;
  const curios = [...match.mine.curios];
  if (on && curios.length < STAKE_MOST.curios) curios.push(id);
  else if (!on) {
    const i = curios.lastIndexOf(id);
    if (i >= 0) curios.splice(i, 1);
  }
  setStake({ items: match.mine.items, curios });
}

/** Our stake changed: told to the partner, every ready off. */
function setStake(s: Stake): void {
  if (!match) return;
  match.mine = s;
  match.mineRev++;
  match.theirReady = false;
  sendPeer({ t: 'cgs', id: match.id, rev: match.mineRev, items: s.items, curios: s.curios }, match.with);
  changed();
}

/** Why our stake can't be put up as it stands (null: it can). */
export function myStakeProblem(): string | null {
  if (!match) return null;
  return stakeProblem(G.profile, { items: match.mine.items.map((it) => it.id), curios: match.mine.curios });
}

/** We're ready (or not) for both stakes as they stand: told to the partner and the host. */
export function readyMatch(on: boolean, seat?: Colour): void {
  if (match?.phase !== 'stakes') return;
  if (on && myStakeProblem()) return;
  match.ready = on;
  const m = { t: 'cgr', id: match.id, venue: match.venue, seat, on, with: match.with, revs: [match.mineRev, match.theirsRev] };
  sendPeer(m, match.with);
  toHost(m, true);
  changed();
}

/** Our move, `from` `to` (a pawn promoted to `promo`): made if it's ours to make and legal. Returns whether it was. */
export function moveMatch(from: number, to: number, promo?: Kind): boolean {
  if (match?.phase !== 'playing' || match.game.ending) return false;
  const n = match.game.moves.length;
  if (match.me && match.game.turn !== match.me) return false;
  if (!match.game.move(from, to, promo)) return false;
  note = '';
  match.draw = null;
  if (match.with) sendPeer({ t: 'cgm', id: match.id, n, from, to, promo: match.game.moves[n].promo ?? null }, match.with);
  afterMove();
  return true;
}

/** A draw offered to the partner (alone: the game drawn; the Ghost takes it only standing worse, else says no). */
export function offerDraw(): void {
  if (match?.phase !== 'playing' || match.game.ending) return;
  if (match.ghost) {
    if (ghostTakesDraw(match.game.pos, ghostSide(match)!)) match.game.agreeDraw();
    else note = `${match.visitor ? PLAYERS[match.visitor.id].name : 'The Wisp'} declines a draw.`;
    afterMove();
    return;
  }
  if (!match.with) {
    match.game.agreeDraw();
    afterMove();
    return;
  }
  if (match.draw) return;
  match.draw = 'mine';
  sendPeer({ t: 'cgd', id: match.id, what: 'offer', n: match.game.moves.length }, match.with);
  changed();
}

/** Our answer to their draw offer. */
export function answerDraw(yes: boolean): void {
  if (match?.phase !== 'playing' || match.draw !== 'theirs') return;
  sendPeer({ t: 'cgd', id: match.id, what: yes ? 'accept' : 'decline', n: match.game.moves.length }, match.with);
  match.draw = null;
  if (yes) match.game.agreeDraw();
  afterMove();
}

/** We resign (alone: the side to move resigns). */
export function resignMatch(): void {
  if (match?.phase !== 'playing' || match.game.ending) return;
  if (match.with) sendPeer({ t: 'cgq', id: match.id, n: match.game.moves.length }, match.with);
  match.game.resign(match.me ?? match.game.turn);
  afterMove();
}

/** The game closed with nothing left to show (a new one may be asked for). */
export function closeMatch(): void {
  if (match?.phase === 'over' && (match.settled !== null || !match.with)) {
    match = null;
    note = '';
    changed();
  }
}

/** Partner `id`'s chess rating, as his look says it (the start's where it says none: no rated game yet). */
export const partnerRating = (id: string): number => session.peers.get(id)?.look?.cr ?? RATING.start;

/** Our chess rating now (the start's before any rated game), and whether a rated game has moved it yet. */
export function myRating(): { rating: number; rated: boolean } {
  const rec = cleanRecord(G.profile.chess);
  return { rating: rec?.rating ?? RATING.start, rated: !!rec?.games };
}

/** Game `m`'s end, won by `winner` (null: drawn), rated on the hero in play: against a partner or the Ghost, never
 *  playing both sides (Kenneth: "when playing practice score not impacted"); saved, and our look sent again so the
 *  room sees it. */
function rateGame(m: Match, winner: Colour | null): void {
  if (m.practice || (!m.with && !m.ghost) || !m.me || m.rated) return;
  const p = G.profile;
  const before = cleanRecord(p.chess) ?? freshRecord();
  const score: Score = !winner ? 0.5 : winner === m.me ? 1 : 0;
  p.chess = rated(before, m.theirRating, score);
  m.rated = { from: before.rating, to: p.chess.rating };
  saveProfile(p, saveSlot());
  if (session.status === 'hosting' || session.status === 'joined') sendLook();
  netLog(`chess ${m.id} rated: ${before.rating} to ${p.chess.rating}`);
}

/** After a move or an end: over, our word to the host on how it ended. */
function afterMove(): void {
  if (!match) return;
  const e = match.game.ending;
  if (e && match.phase === 'playing') {
    match.phase = 'over';
    match.draw = null;
    if (match.ghost) {
      const foe = match.visitor && PLAYERS[match.visitor.id];
      const won = foe && !match.practice && match.me && match.me === e.winner
        ? chessPrize(G.profile, G.player.cls, foe.prize) : null;
      if (won) {
        G.profile.inventory.push(won);
        keepOverInventory(G.profile, RUN.stores.inventory);
      }
      // Save the item and rating together, once on the transition to over.
      match.settled = '';
      rateGame(match, e.winner);
      if (won && foe) {
        for (const fn of wonListeners) fn([won]);
        for (const fn of prizeListeners) fn({ from: foe.name, items: [won], curios: [] });
      }
    }
    else if (!match.with) match.settled = '';
    else if (!match.claimed) {
      match.claimed = true;
      toHost({ t: 'cgc', id: match.id, winner: e.winner ?? '-', plies: match.game.moves.length, with: match.with });
    }
  }
  changed();
}


/** Every staked item of ours let go. */
function unlock(): void {
  stakeLocked.clear();
}

// --- what this game hears of its partner's ----------------------------------------------------------

/** The kinds the host rules on as well as the players hear. */
const RULED = new Set(['cgr', 'cgc', 'cgx']);

onMessages(['cgw', 'cg?', 'cgy', 'cgs', 'cgr', 'cggo', 'cgm', 'cgd', 'cgq', 'cgc', 'cgdone', 'cgend', 'cgx'], (m, from) => {
  if (typeof m.id !== 'string') return;
  if (m.t === 'cgw') { heardTable(from, m); return; }
  if (RULED.has(m.t as string) && host() === selfId()) rule(from, m);
  heard(from, m);
});

function heard(from: string, m: Record<string, unknown>): void {
  const id = m.id as string;
  if (m.t === 'cg?') {
    // (busy with another game, out of the tavern, or another window up: told so, and the asker asks again later)
    const busy = matchBusy() || !meHere() || m.venue !== G.arena.room || !partnerHere(from)
      || offDuty('bertram') || offDuty('odo') || offDuty('hollis') || !!document.querySelector('.modal:not(.hidden):not(#chess)');
    // (the table taken by a game of others: said so, rather than busy)
    if (tableTaken(from)) { sendPeer({ t: 'cgy', id, yes: false, table: true }, from); return; }
    if (busy) { sendPeer({ t: 'cgy', id, yes: false, busy: true }, from); return; }
    note = '';
    match = fresh(id, from, 'asked');
    changed();
    return;
  }
  // (what the host rules is heard from the host; what the partner says, from the partner)
  const fromHost = from === host();
  if (!match || match.id !== id) return;
  if (fromHost && (m.t === 'cggo' || m.t === 'cgdone' || m.t === 'cgend')) {
    if (m.t === 'cggo') go(m);
    else if (m.t === 'cgdone') done(m.winner);
    else ended(typeof m.why === 'string' ? m.why : 'the host called it off');
    changed();
    return;
  }
  if (from !== match.with) return;
  if (m.t === 'cgy' && match.phase === 'asking') {
    if (m.yes === true) match.phase = 'stakes';
    else {
      note = m.table ? TABLE_TAKEN : m.busy ? `${partnerName(match.with)} is busy: ask again in a moment.`
        : `${partnerName(match.with)} declined the game.`;
      match = null;
    }
  } else if (m.t === 'cgs' && match.phase === 'stakes') {
    const items = cleanOffer(m.items);
    const curios = cleanCurios(m.curios, (c) => (DECOR_IDS as readonly string[]).includes(c) && !DECOR[c as DecorId].special);
    if (!items || items.length > STAKE_MOST.items || !curios || typeof m.rev !== 'number' || m.rev <= match.theirsRev) return;
    // (cut down to what their play or ours could have made, as a trade's offer is: loot/legal.ts)
    const ilvlMost = Math.max(ilvlReached(G.profile), (session.peers.get(from)?.look?.best ?? 0) + LEGAL.ilvlAhead);
    for (const it of items) legalFrom(it, ilvlMost);
    match.theirs = { items, curios };
    match.theirsRev = m.rev;
    match.theirReady = false;
    // (our ready was for their stake as it stood: off now, said to them and the host)
    if (match.ready) readyMatch(false);
  } else if (m.t === 'cgr' && match.phase === 'stakes') {
    const revs = m.revs as unknown;
    match.theirReady = m.on === true && Array.isArray(revs) && revs[0] === match.theirsRev && revs[1] === match.mineRev;
  } else if (m.t === 'cgm' && match.phase === 'playing') {
    const g = match.game;
    if (m.n !== g.moves.length || g.turn === match.me || typeof m.from !== 'number' || typeof m.to !== 'number') return;
    const promo = typeof m.promo === 'string' && 'nbrq'.includes(m.promo) ? m.promo as Kind : undefined;
    if (!g.move(m.from, m.to, promo)) {
      netLog(`chess ${id}: a move this game's rules refuse`);
      cancelMatch('the two games went apart');
      return;
    }
    match.draw = null;
    afterMove();
  } else if (m.t === 'cgd' && match.phase === 'playing') {
    // (an offer made before our last move reached them is passed over: it was for a position gone)
    if (m.what === 'offer') { if (m.n === match.game.moves.length) match.draw = 'theirs'; }
    else if (m.what === 'accept' && match.draw === 'mine') {
      match.draw = null;
      match.game.agreeDraw();
      afterMove();
    } else if (m.what === 'decline' && match.draw === 'mine') {
      match.draw = null;
      note = `${partnerName(match.with)} declined the draw.`;
    }
  } else if (m.t === 'cgq' && match.phase === 'playing' && match.me) {
    match.game.resign(other(match.me));
    afterMove();
  } else if (m.t === 'cgx') {
    ended(typeof m.why === 'string' ? m.why : 'they called it off');
  }
  changed();
}

/** The host started the game: our side drawn, the stakes as both were ready for them locked. */
function go(m: Record<string, unknown>): void {
  if (!match || match.phase !== 'stakes') return;
  const revs = (m.revs as Record<string, unknown> | undefined)?.[selfId()];
  const same = Array.isArray(revs) && revs[0] === match.mineRev && revs[1] === match.theirsRev;
  const problem = myStakeProblem();
  if (!same || problem) {
    cancelMatch(problem ? 'a stake was no longer theirs' : 'the stakes changed');
    return;
  }
  match.me = m.white === selfId() ? 'w' : 'b';
  match.phase = 'playing';
  match.theirRating = partnerRating(match.with);
  match.kept = { profile: G.profile, slot: saveSlot() };
  stakeLocked.clear();
  for (const it of match.mine.items) stakeLocked.add(it.id);
  netLog(`chess ${match.id} begun, ${match.me === 'w' ? 'white' : 'black'}`);
}

/** The host ruled how the game ended: the stakes settled on the hero they were put up from. */
function done(winnerRaw: unknown): void {
  if (!match || !match.claimed || match.settled !== null) return;
  const winner: Colour | null = winnerRaw === 'w' || winnerRaw === 'b' ? winnerRaw : null;
  const name = partnerName(match.with);
  rateGame(match, winner);
  if (emptyStake(match.mine) && emptyStake(match.theirs)) match.settled = '';
  else if (!winner) match.settled = 'A draw: each stake stays with its owner.';
  else {
    const kept = match.kept!;
    const { lose, win } = settle(winner, match.me!, match.mine, match.theirs);
    // (the hero the stake was put up from: in play still, or loaded afresh from the same save, or left for another,
    // its own save then written in its own slot, as a trade's)
    const same = G.profile.classId === kept.profile.classId && saveSlot() === kept.slot;
    const p = same ? G.profile : kept.profile;
    const added = applySettlement(p, lose, win, newItemId);
    // (more than the inventory holds: the newest into the stash, over its size if need be, as a trade's)
    keepOverInventory(p, RUN.stores.inventory);
    saveProfile(p, kept.slot);
    if (same) for (const fn of wonListeners) fn(added);
    if (same && winner === match.me) for (const fn of prizeListeners) fn({ from: name, items: added, curios: win.curios });
    match.settled = winner === match.me ? `You keep ${name}'s stake: ${said(win)}.` : `${name} keeps your stake: ${said(lose)}.`;
  }
  unlock();
  netLog(`chess ${match.id} settled: ${winner ?? 'draw'}`);
}

/** The game off with nothing moved (`why`, said). */
function ended(why: string): void {
  if (!match) return;
  if (match.phase === 'over' && match.settled !== null) return;
  if (match.phase === 'over' || match.phase === 'playing') {
    match.phase = 'over';
    match.settled = `Nothing moved: ${why}.`;
    unlock();
  } else {
    note = `The game is off: ${why}.`;
    match = null;
  }
}

/** A stake in words: "2 items and a curio". */
function said(s: Stake): string {
  const n = (k: number, one: string) => `${k === 1 ? 'a' : k} ${one}${k === 1 ? '' : 's'}`;
  const parts = [...(s.items.length ? [n(s.items.length, 'item')] : []), ...(s.curios.length ? [n(s.curios.length, 'curio')] : [])];
  return parts.join(' and ') || 'nothing';
}

// --- the host's rulings ----------------------------------------------------------------------------

interface Ruling {
  venue: Venue;
  owner: string;
  seats: Map<string, Colour>;
  players: Set<string>;
  ready: Map<string, readonly unknown[]>;
  claims: Map<string, string>;
  state: 'stakes' | 'playing' | 'done';
}
const rulings = new Map<string, Ruling>();

/** A message for the host's rulings: sent to it, or heard here if we are the host. `toPartnerToo`: the same message
 *  went to the partner already, so a partner who is the host has it (its rulings hear what it's sent) and it isn't
 *  sent twice. */
function toHost(m: Record<string, unknown>, toPartnerToo = false): void {
  if (!selfId()) return;
  if (host() === selfId()) rule(selfId(), m);
  else if (!toPartnerToo || host() !== match?.with) sendPeer(m, host());
}

/** A ruling's word to its players (this game's own heard here). */
function tell(r: Ruling, m: Record<string, unknown>): void {
  for (const p of r.players) {
    if (p === selfId()) heard(selfId(), m);
    else sendPeer(m, p);
  }
}

// The referee can be outside the house. The players check their invitations locally,
// and the referee checks the board's owner against both players' room updates.
const homeOf = (id: string): string => (id === selfId() ? visiting : session.peers.get(id)?.visiting) || id;
function here(id: string, r: Ruling): boolean {
  if (r.venue === 'home' && homeOf(id) !== r.owner) return false;
  if (id === selfId()) return meHere() && G.arena.room === r.venue;
  const peer = session.peers.get(id);
  return !!peer?.player && !peer.inRun && peer.room === ROOM_IDS.indexOf(r.venue) + 1;
}

function rule(from: string, m: Record<string, unknown>): void {
  const id = m.id as string;
  let r = rulings.get(id);
  if (!r) {
    if (m.t !== 'cgr' || typeof m.with !== 'string' || !hasBoard(m.venue)) return;
    r = { venue: m.venue, owner: m.venue === 'home' ? homeOf(from) : '',
      seats: new Map(), players: new Set([from, m.with]), ready: new Map(), claims: new Map(), state: 'stakes' };
    rulings.set(id, r);
  }
  if (!r.players.has(from) || r.state === 'done') return;
  if (m.t === 'cgx') { decide(id, r, { t: 'cgend', id, why: typeof m.why === 'string' ? m.why : 'called off' }); return; }
  if (m.t === 'cgr' && r.state === 'stakes') {
    if (m.venue !== r.venue) return;
    if (m.seat === 'w' || m.seat === 'b') r.seats.set(from, m.seat);
    else r.seats.delete(from);
    if (m.on === true && Array.isArray(m.revs)) r.ready.set(from, m.revs);
    else r.ready.delete(from);
    const [a, b] = [...r.players];
    const ra = r.ready.get(a), rb = r.ready.get(b);
    if (!ra || !rb || ra[0] !== rb[1] || ra[1] !== rb[0]) return;
    if (!here(a, r) || !here(b, r)) { decide(id, r, { t: 'cgend', id, why: 'a player left the building' }); return; }
    if ([...rulings.values()].some((o) => o !== r && o.venue === r.venue && o.owner === r.owner && o.state === 'playing')
      || (here(selfId(), r) && (tableTaken(a, b) || (match?.phase === 'playing' && !r.players.has(selfId()))))) {
      decide(id, r, { t: 'cgend', id, why: 'another game is on at the table' });
      return;
    }
    r.state = 'playing';
    const seat = r.seats.get(a) ?? (r.seats.has(b) ? other(r.seats.get(b)!) : null);
    const white = (seat ? seat === 'w' : Math.random() < 0.5) ? a : b;
    netLog(`chess ${id} ruled begun`);
    tell(r, { t: 'cggo', id, white, revs: { [a]: ra, [b]: rb } });
  } else if (m.t === 'cgc' && r.state === 'playing' && typeof m.winner === 'string') {
    r.claims.set(from, `${m.winner}/${m.plies}`);
    if (r.claims.size < 2) return;
    const [x, y] = [...r.claims.values()];
    decide(id, r, x === y ? { t: 'cgdone', id, winner: x.split('/')[0] } : { t: 'cgend', id, why: 'the two games told it apart' });
  }
}

/** The host rules once: its word told to both players. */
function decide(id: string, r: Ruling, m: Record<string, unknown>): void {
  r.state = 'done';
  netLog(`chess ${id} ${m.t === 'cgdone' ? `done (${m.winner})` : `off (${m.why})`}`);
  tell(r, m);
}

// --- each frame --------------------------------------------------------------------------------------

/** The game kept in step with the room: a partner gone from the tavern, this game out of it or into a run, the room
 *  gone, and the game's off with nothing moved; the host's rulings likewise. */
export function updateChessMatch(): void {
  // (the Ghost's game left behind with the tavern: over, nothing won or lost)
  if (match?.ghost && match.phase === 'playing' &&
    (G.mode === 'run' || G.arena?.room !== (match.practice ? match.venue : match.visitor?.venue ?? 'tavern'))) {
    match.phase = 'over';
    // (walked off from the Ghost's game: lost, as if resigned, so leaving can't keep a losing game off the rating)
    if (match.me) rateGame(match, other(match.me));
    match.settled = 'You left the game. It counts as a loss.';
    changed();
  }
  if (match?.with && match.phase !== 'over') {
    const gone = !selfId() ? 'the room is gone' : !meHere() || match.venue !== G.arena.room ? 'you left the building'
      : !partnerHere(match.with) ? `${partnerName(match.with)} left the building` : null;
    if (gone) {
      if (match.phase === 'playing') {
        match.phase = 'over';
        match.settled = `Nothing moved: ${gone}.`;
        unlock();
      } else {
        note = `The game is off: ${gone}.`;
        match = null;
      }
      changed();
    }
  } else if (match?.with && match.settled === null && !selfId()) {
    match.settled = 'Nothing moved: the room is gone.';
    unlock();
    changed();
  }
  tellTable();
  forgetWatched();
  if (host() !== selfId() || !selfId()) { rulings.clear(); return; }
  for (const [id, r] of rulings) {
    if (r.state === 'done') continue;
    if ([...r.players].some((p) => !here(p, r))) decide(id, r, { t: 'cgend', id, why: 'a player left the building' });
  }
}

/** How a game that ended reads for us ('' none over). */
export function matchEndText(e: Ending | null): string {
  if (!e || !match) return '';
  return endingText(e, match.me);
}

// --- the game at the table, told to the room and watched ---------------------------------------------------------

/** how often a game at the table is told again unchanged, so one who walks in sees it (ms); how long a game not told
 *  again is still watched (ms); how long a game over is still told (ms); the most moves a told game carries */
const TELL_EVERY = 2500, WATCH_FOR = 7000, TELL_OVER = 3000, MOVES_MOST = 1200;
/** what's said as a game is begun at a table another game holds */
const TABLE_TAKEN = 'A game is on at the table: you can watch it, and play once it ends.';

/** A side of a watched game: who plays it and their chess rating (null: none, practice). */
export interface WatchedSide { name: string; rating: number | null; player?: string }

/** A game of others at the table, as told: its sides, the game as its moves have it, each side's chosen square, when
 *  it began, who tells it and when each last did, and since when it's been over. */
export interface Watched {
  id: string;
  kind: 'pvp' | 'ghost' | 'alone';
  /** the Ghost's side, in a game against it (null: none) */
  ghost: Colour | null;
  sides: Record<Colour, WatchedSide>;
  game: ChessGame;
  chosen: Record<Colour, number | null>;
  since: number;
  tellers: Map<string, number>;
  overAt: number;
}
const watching = new Map<string, Watched>();

/** our square chosen on the board, told with the game (ui/screens/chess) */
let myChosen: number | null = null;
/** Our chosen square (null: none), told to the room with the game. */
export function tellChosen(sq: number | null): void { myChosen = sq; }

/** what was last told, and when */
let toldKey = '', toldAt = 0;

/** Whether our game is one at the table: under way, or over less than `TELL_OVER` ago. */
function ourTableGame(now: number): boolean {
  if (!match || match.venue === 'home' || !meHere() || match.venue !== G.arena.room || !selfId()) return false;
  if (match.phase === 'playing') return true;
  return match.phase === 'over' && !!match.game.ending && now - overSeen < TELL_OVER;
}
/** when our game was first seen over (ms) */
let overSeen = 0, overFor = '';

/** Our game at the table told to the whole room as it changes, and every `TELL_EVERY` unchanged. In a game with a
 *  partner both tell it, each with its own chosen square. */
function tellTable(): void {
  const now = performance.now();
  if (match?.phase === 'over' && overFor !== match.id) { overFor = match.id; overSeen = now; }
  if (!ourTableGame(now)) return;
  const m = match!;
  const g = m.game;
  const kind = m.ghost ? 'ghost' : m.with ? 'pvp' : 'alone';
  const side: Colour | null = m.me;
  const key = `${m.id}:${g.moves.length}:${myChosen}:${g.ending ? `${g.ending.winner}${g.ending.why}` : ''}`;
  if (key === toldKey && now - toldAt < TELL_EVERY) return;
  toldKey = key;
  toldAt = now;
  const mine = (!m.with && !m.ghost) ? null : myRating().rating;
  sendTavern({
    t: 'cgw', id: m.id, venue: m.venue, kind, side, with: m.with, ghost: m.ghost, visitor: m.visitor?.id,
    ratings: side ? { [side]: mine, [other(side)]: m.theirRating } : null,
    moves: g.moves.slice(-MOVES_MOST).map((mv) => [mv.from, mv.to, mv.promo ?? null]),
    chosen: m.phase === 'playing' ? myChosen : null,
    ending: g.ending, since: Date.now() - Math.round(now - startedAt(m.id, now)),
  });
}
/** when each game of ours was begun (performance.now's ms), for the earlier of two told at once */
const began = new Map<string, number>();
function startedAt(id: string, now: number): number {
  if (!began.has(id)) { began.clear(); began.set(id, now); }
  return began.get(id)!;
}

const SQUARE = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 64;
const WHYS = ['checkmate', 'resigned', 'stalemate', 'repetition', 'fifty', 'material', 'agreed'];

/** A game at the table told by `from`: kept to be watched, while both of us stand in the tavern and it isn't ours. */
function heardTable(from: string, m: Record<string, unknown>): void {
  const id = m.id as string;
  if (match?.id === id || m.venue === 'home' || !meHere() || m.venue !== G.arena.room || !partnerHere(from)) return;
  const kind = m.kind === 'pvp' || m.kind === 'ghost' || m.kind === 'alone' ? m.kind : null;
  const side = m.side === 'w' || m.side === 'b' ? m.side : null;
  if (!kind || !Array.isArray(m.moves) || m.moves.length > MOVES_MOST || (kind !== 'alone' && !side)) return;
  const moves: [number, number, Kind | undefined][] = [];
  for (const mv of m.moves as unknown[]) {
    if (!Array.isArray(mv) || !SQUARE(mv[0]) || !SQUARE(mv[1])) return;
    const promo = typeof mv[2] === 'string' && 'nbrq'.includes(mv[2]) && mv[2].length === 1 ? mv[2] as Kind : undefined;
    moves.push([mv[0], mv[1], promo]);
  }
  let w = watching.get(id);
  const now = performance.now();
  if (!w) {
    const ratings = (m.ratings ?? {}) as Record<string, unknown>;
    const rating = (c: Colour): number | null => (typeof ratings[c] === 'number' && Number.isFinite(ratings[c])
      ? Math.max(RATING.least, Math.min(RATING.most, Math.round(ratings[c] as number))) : null);
    const teller = partnerName(from);
    const level = typeof m.ghost === 'string' && m.ghost in GHOST_LEVELS ? m.ghost as GhostLevel : null;
    const visitor = typeof m.visitor === 'string' && Object.hasOwn(PLAYERS, m.visitor) ? m.visitor as Villager : null;
    const foe = kind === 'ghost' ? visitor ? PLAYERS[visitor].name : `The ${level ? GHOST_LEVELS[level].name : 'Ghost'}`
      : typeof m.with === 'string' && m.with ? (m.with === selfId() ? 'You' : partnerName(m.with)) : teller;
    const sides = {} as Record<Colour, WatchedSide>;
    for (const c of ['w', 'b'] as const) {
      sides[c] = kind === 'alone' ? { name: `${teller} (${c === 'w' ? 'White' : 'Black'})`, rating: null }
        : { name: c === side ? teller : foe, rating: rating(c) };
    }
    const since = typeof m.since === 'number' && Number.isFinite(m.since) ? m.since : Date.now();
    w = { id, kind, ghost: kind === 'ghost' && side ? other(side) : null, sides, game: new ChessGame(), chosen: { w: null, b: null }, since, tellers: new Map(), overAt: 0 };
    watching.set(id, w);
  }
  // (the moves as told: those we have kept, the rest played on; told fewer, the teller is behind and passed over;
  // told apart, the game set out again from its moves)
  const g = w.game;
  const same = g.moves.every((mv, i) => i < moves.length && mv.from === moves[i][0] && mv.to === moves[i][1]);
  if (!same && moves.length >= g.moves.length) w.game = new ChessGame();
  if (same || moves.length >= g.moves.length) {
    for (let i = w.game.moves.length; i < moves.length; i++) {
      if (!w.game.move(moves[i][0], moves[i][1], moves[i][2])) { watching.delete(id); changed(); return; }
    }
  }
  const e = m.ending as Record<string, unknown> | null;
  if (e && !w.game.ending && (e.winner === 'w' || e.winner === 'b' || e.winner === null) && WHYS.includes(e.why as string)) {
    w.game.ending = { winner: e.winner as Colour | null, why: e.why as Ending['why'] };
  }
  if (w.game.ending && !w.overAt) w.overAt = now;
  const chosenSide = side ?? w.game.turn;
  // A spectator can pose each teller at their own chair, even with identical hero classes.
  if (side) w.sides[side].player = from;
  w.chosen[chosenSide] = SQUARE(m.chosen) ? m.chosen : null;
  w.tellers.set(from, now);
  changed();
}

/** Games no longer told, or told by no one left in the tavern, or ours to be in, let go. */
function forgetWatched(): void {
  if (!watching.size) return;
  const now = performance.now();
  let gone = false;
  for (const [id, w] of watching) {
    for (const [p, at] of w.tellers) if (now - at > WATCH_FOR || !partnerHere(p)) w.tellers.delete(p);
    if (!w.tellers.size || !meHere() || match?.id === id) { watching.delete(id); gone = true; }
  }
  if (gone) changed();
}

/** The game of others the table holds now, to watch (null: none): the one begun first of those still told. */
export function watchedGame(): Watched | null {
  let best: Watched | null = null;
  for (const w of watching.values()) if (!best || w.since < best.since) best = w;
  return best;
}

/** Whether a game of others under way holds the table (`but`: a game its players are in is passed over). */
function tableTaken(...but: string[]): boolean {
  for (const w of watching.values()) {
    if (w.game.ending) continue;
    if (but.length && [...w.tellers.keys()].some((p) => but.includes(p))) continue;
    return true;
  }
  return false;
}
