// A duel: hero against hero, 1 v 1 or 2 v 2, within a room's party, on a battleground with no foes (#406: "PvP 1v1
// and 2v2, first to 3, no rewards"; from play: "a menu where you can select the map, how many players, against which
// players. And how many matches"). Set up by the room's host at the village's weapons rack (ui/pvpMenu.ts), fought as a
// run with no waves (`RunState.duel`): rounds to the wins chosen, each from the gates with a count, over when a side
// is all down or its time is up, everyone whole again for the next. Nothing is won or lost, nothing saved.
//
// The fight server or host rules the rounds and says each turn to the others (`DuelNet`). Each game judges its own
// hero's hits on its rivals as its own screen shows them (entities/rival.ts) and tells the struck hero's game, which
// works each hit out as its own screen has him (his block, his ward, a blink away) and reports his life and his fall
// as it does in any run.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { COOP, HERO_RADIUS, PVP } from '../data/balance';
import { BIOME_IDS, type BiomeId } from '../data/biomes';
import { DAMAGE_TYPES, hurtByRival } from '../combat/damage';
import { clearProjectiles } from '../combat/projectiles';
import { clearEffects } from '../fx/effects';
import { clearTimers } from '../core/timers';
import { Rival, type RivalHit } from '../entities/rival';
import type { Player } from '../entities/player';
import { resolveWorld } from '../world/collision';
import { fightGuest, readying } from '../net/role';
import { floatText } from '../ui/floaters';
import { sfx } from '../core/audio';
import { onMessages } from '../net/messages';
import { sideOf } from './duelSides';
export { sideOf };

/** A player's part in a duel: on the first side, on the second, or watching. */
export type DuelPart = 0 | 1 | 'watch';
export type Side = 0 | 1;
/** the rounds a match may be won by, and the one it is unless chosen (#406: "first to 3") */
export const DUEL_WINS = [1, 3, 5] as const;
export const WINS_USUAL = 3;

/** A duel as agreed: its battleground, how many a side, the rounds that win it, whether gear counts, and each
 *  player's part by its slot. */
export interface DuelSetup { ground: BiomeId; aSide: 1 | 2; wins: number; gear: boolean; parts: [number, DuelPart][] }

/** A player's ask for a place another holds (Victor on #627: "If already taken, it should ask the other player to
 *  free the spot and spectate instead"): `by` wants the place `holder` holds on side `part`, by their slots. */
export interface DuelAsk { holder: number; by: number; part: Side }
/** Why an ask came to nothing: the holder said no, or someone else had asked him already. */
export type AskRefusal = 'declined' | 'busy';

/** The duel as set up at the rack (the host's; a guest's is the host's word of it), the guests who said they're
 *  ready for it, by slot (any change to it asks them again), the asks for a place still waiting for their answer,
 *  and the last of the local player's asks refused (shown in the menu until he picks again). */
export const duelSetup = {
  ground: BIOME_IDS[0] as BiomeId,
  aSide: 1 as 1 | 2,
  wins: WINS_USUAL as number,
  gear: true,
  parts: new Map<number, DuelPart>(),
  ready: new Set<number>(),
  asks: [] as DuelAsk[],
  refused: null as { holder: number; why: AskRefusal } | null,
};

export const setupNow = (): DuelSetup => ({
  ground: duelSetup.ground, aSide: duelSetup.aSide, wins: duelSetup.wins, gear: duelSetup.gear, parts: [...duelSetup.parts],
});

/** A setup as a message carries it, checked: null if it's none. */
export function readSetup(m: unknown): DuelSetup | null {
  const s = m as Partial<DuelSetup> | null;
  if (!s || !BIOME_IDS.includes(s.ground as BiomeId) || (s.aSide !== 1 && s.aSide !== 2)) return null;
  if (!(DUEL_WINS as readonly number[]).includes(s.wins as number) || typeof s.gear !== 'boolean' || !Array.isArray(s.parts)) return null;
  const parts: [number, DuelPart][] = [];
  for (const row of s.parts) {
    if (!Array.isArray(row) || !Number.isInteger(row[0]) || ![0, 1, 'watch'].includes(row[1])) return null;
    parts.push([row[0], row[1]]);
  }
  return { ground: s.ground as BiomeId, aSide: s.aSide, wins: s.wins as number, gear: s.gear, parts };
}

/** Asks as a message carries them, checked: the malformed left out. */
function readAsks(m: unknown): DuelAsk[] {
  if (!Array.isArray(m)) return [];
  return m.flatMap((row: unknown) => {
    const ask = row as Partial<DuelAsk> | null;
    const fine = ask && Number.isInteger(ask.holder) && Number.isInteger(ask.by) && (ask.part === 0 || ask.part === 1);
    return fine ? [{ holder: ask.holder!, by: ask.by!, part: ask.part! }] : [];
  });
}

/** A guest: the host's word of the duel as set up, who is ready for it, and the asks for a place waiting. */
export function takeSetup(m: unknown, ready: unknown, asks: unknown): void {
  const s = readSetup(m);
  if (!s) return;
  Object.assign(duelSetup, { ground: s.ground, aSide: s.aSide, wins: s.wins, gear: s.gear });
  // (a refusal said goes once the places have changed since)
  if (JSON.stringify(s.parts) !== JSON.stringify([...duelSetup.parts])) duelSetup.refused = null;
  duelSetup.parts = new Map(s.parts);
  duelSetup.ready = new Set(Array.isArray(ready) ? ready.filter((n): n is number => Number.isInteger(n)) : []);
  duelSetup.asks = readAsks(asks);
}

// --- places at the rack (the host's ruling; net/session.ts carries a guest's picks and answers to it) ---------
/** The slots of the room's players holding `part`, by slot. */
const holders = (part: DuelPart): number[] =>
  G.players.map((p) => p.slot).filter((slot) => duelSetup.parts.get(slot) === part).sort((a, b) => a - b);

/** What came of a pick: moved there, the holder asked, nothing (his own place, or no one to ask), or refused at
 *  once (the holder already asked by another). */
export type PlaceOutcome = 'moved' | 'asked' | 'none' | 'busy';

/**
 * Host: the player in `by` picked a place at the rack: `part`, a side or the watchers, and on a side the place
 * `holder` holds (null: a free one). A free place or the watchers he takes at once; one held is asked of its holder,
 * who gives it up or not (`answerPlace`). His earlier ask, if any, is let go: a player asks for one place at a time.
 */
export function wantPlace(by: number, part: DuelPart, holder: number | null): PlaceOutcome {
  duelSetup.asks = duelSetup.asks.filter((ask) => ask.by !== by);
  if (duelSetup.parts.get(by) === part) return 'none';
  const held = holders(part);
  if (part === 'watch' || held.length < duelSetup.aSide) {
    duelSetup.parts.set(by, part);
    return 'moved';
  }
  const asked = holder !== null && held.includes(holder) ? holder : held[0];
  if (asked === undefined || asked === by) return 'none';
  if (duelSetup.asks.some((ask) => ask.holder === asked)) return 'busy';
  duelSetup.asks.push({ holder: asked, by, part });
  return 'asked';
}

/** Host: the holder in `holder` answered the ask for his place: given up (he watches, the asker takes it) or kept.
 *  Returns the ask answered and whether the two swapped, or null if none was waiting. */
export function answerPlace(holder: number, yes: boolean): { ask: DuelAsk; swapped: boolean } | null {
  const ask = duelSetup.asks.find((one) => one.holder === holder);
  if (!ask) return null;
  duelSetup.asks = duelSetup.asks.filter((one) => one !== ask);
  const still = duelSetup.parts.get(holder) === ask.part && G.players.some((p) => p.slot === ask.by);
  if (!yes || !still) return { ask, swapped: false };
  duelSetup.parts.set(holder, 'watch');
  duelSetup.parts.set(ask.by, ask.part);
  return { ask, swapped: true };
}

/** Host: the asks the room has outlived let go (the asker or the holder gone, the holder off that place); one whose
 *  place came free meanwhile is the asker's at once. Returns whether any part changed. */
export function settleAsks(): boolean {
  let moved = false;
  const here = new Set(G.players.map((p) => p.slot));
  duelSetup.asks = duelSetup.asks.filter((ask) => {
    if (!here.has(ask.by)) return false;
    if (here.has(ask.holder) && duelSetup.parts.get(ask.holder) === ask.part) return true;
    if (holders(ask.part).length < duelSetup.aSide) {
      duelSetup.parts.set(ask.by, ask.part);
      moved = true;
    }
    return false;
  });
  return moved;
}

/** A match's turns: the count before a round, the round, the pause after it, the result. */
export type DuelPhase = 'count' | 'fight' | 'between' | 'done';

export interface DuelState {
  setup: DuelSetup;
  /** A solo War Table match. Every fighter, including the other side, is driven here. */
  practice: boolean;
  score: [number, number];
  /** the round counted in or fought (0: the first not yet called, the host waiting for a guest still readying) */
  round: number;
  phase: DuelPhase;
  /** seconds left of the phase */
  timer: number;
  /** Host: when to judge a wiped side after allowing a trade. -1 while both sides still stand. */
  judgeAt: number;
  /** who took the last round, and the match */
  last: Side | 'draw' | null;
  winner: Side | null;
  /** the draughts each hero driven here drank this round (combat/skills/potion.ts counts them) */
  drunk: Map<number, number>;
}

// Only aiDuel.ts supplies these callbacks. A network setup never has them,
// and the headless round referee needn't import the hero drivers or their models.
interface Practice { seat(): void; dismiss(): void }
const practice = new WeakMap<DuelSetup, Practice>();
export function registerPractice(setup: DuelSetup, hooks: Practice): void { practice.set(setup, hooks); }
export const isAiDuel = (setup: DuelSetup): boolean => practice.has(setup);

export const newDuel = (setup: DuelSetup): DuelState => ({
  setup, practice: isAiDuel(setup), score: [0, 0], round: 0, phase: 'count', timer: PVP.countdown, judgeAt: -1,
  last: null, winner: null, drunk: new Map(),
});

/** The duel being fought, if one is. */
export const duelOn = (): DuelState | null => G.run?.duel ?? null;

/** What the host says of the duel to the other games, and each game's hits to the hero they struck (set by
 *  net/session; none solo). */
export interface DuelNet {
  round(n: number, score: [number, number]): void;
  fight(n: number): void;
  won(n: number, side: Side | 'draw', score: [number, number]): void;
  end(winner: Side, score: [number, number]): void;
  hits(to: Player, n: number, rows: number[][]): void;
  /** a guest leaves the duel: its side gives the match up */
  quit(): void;
}
let net: DuelNet | null = null;
export function setDuelNet(n: DuelNet | null): void { net = n; }

/** The same round announcements from a hosting player or the dedicated referee. */
export function duelTurns(send: (word: Record<string, unknown>) => void): Omit<DuelNet, 'hits' | 'quit'> {
  return {
    round: (n, score) => send({ t: 'dround', n, score }),
    fight: (n) => send({ t: 'dfight', n }),
    won: (n, side, score) => send({ t: 'dwon', n, side, score }),
    end: (side, score) => send({ t: 'dend', side, score }),
  };
}

/** What the duel shows and asks of the rest of the game (set by main). */
export interface DuelUI {
  banner(title: string, sub?: string): void;
  /** the name a player goes by */
  name(p: Player): string;
  /** the local hero placed for a round: the camera behind him */
  face(facing: number): void;
  /** the match is over: its result shown */
  result(d: DuelState): void;
  /** back to the village */
  back(): void;
  /** the duel begun on this game but its first round not yet called (a partner still readying it): the screen held
   *  over the arena, how many are in (0 to 1); null: let go */
  waiting(share: number | null): void;
}
let ui: DuelUI;
export function initDuel(hooks: DuelUI): void { ui = hooks; }

// --- sides -----------------------------------------------------------------------------------------
/** The fighters of `side` in the room, by slot. */
export const fighters = (d: DuelState, side: Side): Player[] =>
  G.players.filter((p) => sideOf(p, d) === side).sort((a, b) => a.slot - b.slot);

/** A side by its fighters' names ("Mira & Dax"). */
export const sideName = (d: DuelState, side: Side): string => fighters(d, side).map((p) => ui.name(p)).join(' & ') || (side ? 'Side two' : 'Side one');

const other = (side: Side): Side => (side === 0 ? 1 : 0);

/** The share of its life a side has left, summed over its fighters. */
const lifeOf = (d: DuelState, side: Side): number =>
  fighters(d, side).reduce((sum, p) => sum + (p.alive ? Math.max(0, p.life) / p.stats.maxLife : 0), 0);

// --- a round ---------------------------------------------------------------------------------------
/** The two gates the sides start from: the first, and the one furthest from it. */
function gates(): [Vec3, Vec3][] {
  const portals = G.arena.portals, first = portals[0];
  const far = [...portals].sort((a, b) => b.pos.distanceTo(first.pos) - a.pos.distanceTo(first.pos))[0];
  return [first, far].map((gate) => [gate.pos, gate.dir]);
}

/** Where the `i`th of `of` fighters of `side` stands as a round begins, and the way he faces: in from his side's gate,
 *  two of a side abreast. */
function standAt(side: Side, i: number, of: number): { at: Vec3; facing: number } {
  const [pos, dir] = gates()[side];
  const across = (i - (of - 1) / 2) * PVP.apart;
  const at = new Vec3(pos.x + dir.x * PVP.fromGate - dir.z * across, 0, pos.z + dir.z * PVP.fromGate + dir.x * across);
  resolveWorld(at, HERO_RADIUS);
  return { at, facing: Math.atan2(dir.x, dir.z) };
}

/** What a round leaves in the air let go: shots, effects, and what skills had scheduled. */
function clearFight(): void {
  for (const p of G.players) p.stopChannel();
  clearProjectiles();
  clearEffects();
  clearTimers();
}

/** Every hero where a round has him, on every game: each fighter whole at his side's gate, the watchers out of the
 *  arena. A partner's copy is hidden until his own reports have him at his gate (`held`): till then the timeline
 *  plays where he stood before (the middle of the fight, or the village while his game still readied the duel), and
 *  he was seen standing among the others there (from play: "everyone spawns in the middle for a couple seconds"). */
function standAll(d: DuelState): void {
  held.clear();
  for (const side of [0, 1] as const) {
    const list = fighters(d, side);
    list.forEach((p, i) => {
      const { at, facing } = standAt(side, i, list.length);
      p.reset();
      p.place(at, facing);
      Object.assign(p.remote, { x: at.x, z: at.z, vx: 0, vz: 0, f: facing });
      if (p.local) ui.face(facing);
      else if (!p.driven && !spawnsOfOld) {
        held.set(p, at);
        p.show(false);
      }
    });
  }
  for (const p of G.players) {
    if (sideOf(p, d) !== null) continue;
    p.reset();
    p.out = 'banked';
    p.show(false);
  }
  truce(true);
}

function truce(on: boolean): void {
  for (const p of G.players) if (p.driven) p.truce = on;
}

/** the partners' copies hidden as a round is called, each with the gate his own game puts him at */
const held = new Map<Player, Vec3>();
/** how near his gate a partner's reports must have him to be shown (m): his gate's spot is his own game's work as
 *  ours is, so his first report there comes within centimetres */
const AT_GATE = 2.5;

/** Whether the duel holds `p`'s copy hidden till his reports have him at his gate (the session shows a partner as
 *  his report of his run begun comes, `syncAway`, and drew him for a frame wherever his reports last had him). */
export function heldHidden(p: Player): boolean { return held.has(p); }

/** A partner's copy shown again once his reports have him at his gate, or the fight begun (`fight`, whatever his
 *  reports say: a hero held back by a slow link is still fought). */
function showHeld(all = false): void {
  for (const [p, at] of held) {
    // (kept hidden: a partner's report of his run begun shows him again, `syncAway`)
    if (!all && G.players.includes(p) && Math.hypot(p.pos.x - at.x, p.pos.z - at.z) > AT_GATE) { p.show(false); continue; }
    held.delete(p);
    if (G.players.includes(p) && !p.away) p.show(true);
  }
}

/** The players in the duel on this game (theirs begun too: a partner still readying it is away), as a share. */
function inShare(): number {
  const waiting = G.players.filter((p) => !p.local && p.away).length + (fightGuest() ? 0 : readying.guests.length);
  return Math.max(0, G.players.length - waiting) / Math.max(1, G.players.length);
}

/** Round `n` called, on every game: everyone whole again and at their gates, the watchers out of the arena, the
 *  count begun. */
function round(d: DuelState, n: number, score: [number, number]): void {
  d.round = n;
  d.score = score;
  d.phase = 'count';
  d.timer = PVP.countdown;
  d.judgeAt = -1;
  d.drunk.clear();
  taken.clear();
  // The dedicated referee has only hero copies. It needs their falls and life shares, never gates or rivals.
  if (!ui) {
    for (const p of G.players) { p.reset(); p.life = p.stats.maxLife; }
    return;
  }
  clearFight();
  standAll(d);
  ui.waiting(null);
  standRivals(d);
  sfx.waveClear();
  // Practice announces each phase inside the scoreboard (duelHud.ts), clear of the rival's bar.
  if (!d.practice) ui.banner(`Round ${n}`, score[0] + score[1] ? `${score[0]} : ${score[1]}` : `First to ${d.setup.wins}`);
}

function fight(d: DuelState, n: number): void {
  if (d.round !== n) return;
  d.phase = 'fight';
  d.timer = PVP.roundTime;
  if (!ui) return;
  truce(false);
  showHeld(true);
  sfx.waveStart();
  if (!d.practice) ui.banner('Fight');
}

function won(d: DuelState, n: number, side: Side | 'draw', score: [number, number]): void {
  if (d.round !== n) return;
  d.phase = 'between';
  d.timer = PVP.between;
  d.score = score;
  d.last = side;
  if (!ui) return;
  truce(true);
  if (!d.practice) {
    const title = side === 'draw' ? 'A draw'
      : `${sideName(d, side)} ${fighters(d, side).length > 1 ? 'take' : 'takes'} the round`;
    ui.banner(title, `${score[0]} : ${score[1]}`);
  }
}

function end(d: DuelState, winner: Side, score: [number, number]): void {
  if (d.phase === 'done') return;
  d.phase = 'done';
  d.timer = PVP.result;
  d.score = score;
  d.winner = winner;
  if (!ui) return;
  truce(true);
  clearFight();
  ui.result(d);
}

/** A guest: the host's word of the duel's turn (`DuelNet`), by its name. */
export function duelWord(m: Record<string, unknown>): void {
  const d = duelOn();
  if (!d || d.practice || !fightGuest()) return;
  const score = (Array.isArray(m.score) ? m.score.map(Number) : d.score) as [number, number];
  const n = Number(m.n);
  if (m.t === 'dround') round(d, n, score);
  else if (m.t === 'dfight') fight(d, n);
  else if (m.t === 'dwon') won(d, n, m.side === 0 || m.side === 1 ? m.side : 'draw', score);
  else if (m.t === 'dend' && (m.side === 0 || m.side === 1)) end(d, m.side, score);
}

// --- the host's ruling -----------------------------------------------------------------------------
function hostRound(d: DuelState, n: number): void {
  round(d, n, d.score);
  if (!d.practice) net?.round(n, d.score);
}

function hostWon(d: DuelState, side: Side | 'draw'): void {
  const score: [number, number] = [d.score[0] + (side === 0 ? 1 : 0), d.score[1] + (side === 1 ? 1 : 0)];
  won(d, d.round, side, score);
  if (!d.practice) net?.won(d.round, side, score);
}

/** The deciding point stands even while the last round's banner is still up. */
export function winnerByScore(d: DuelState): Side | null {
  return d.score[0] >= d.setup.wins ? 0 : d.score[1] >= d.setup.wins ? 1 : null;
}

function hostEnd(d: DuelState, fallback: Side): void {
  const winner = winnerByScore(d) ?? fallback;
  end(d, winner, d.score);
  if (!d.practice) net?.end(winner, d.score);
}

/** Start the trade window when a side loses its last fighter. In doubles
 * the first partner down must not use up the survivor's time to trade. */
export function duelFall(p: Player): void {
  const d = duelOn();
  if (!d || fightGuest() || d.phase !== 'fight' || d.judgeAt >= 0) return;
  const side = sideOf(p, d);
  if (side !== null && !fighters(d, side).some(q => q.alive)) d.judgeAt = G.time + PVP.trade;
}

/** Host: a guest left the duel from its pause menu: its side gives the match up (a watcher just leaves). */
export function duelQuit(p: Player): void {
  const d = duelOn();
  const side = sideOf(p, d);
  if (d && !fightGuest() && d.phase !== 'done' && side !== null) hostEnd(d, other(side));
}

/** The local player leaves the duel from the pause menu: a fighter's side gives the match up, a watcher goes back to
 *  the village alone. */
export function quitDuel(): void {
  const d = duelOn();
  if (!d) return;
  const side = sideOf(G.player, d);
  if (side === null || d.phase === 'done') { ui.back(); return; }
  if (fightGuest()) net?.quit();
  else hostEnd(d, other(side));
}

/** Every frame of the duel: its clock, the hits its hero dealt sent on, and on the host its turns. */
export function updateDuel(dt: number): void {
  const d = duelOn();
  if (!d) return;
  sendHits(d);
  if (held.size) showHeld();
  if (d.round === 0 && !spawnsOfOld) ui?.waiting(inShare());
  if (d.phase === 'done') {
    d.timer -= dt;
    if (d.timer <= 0) ui?.back();
    return;
  }
  const waiting = d.round === 0;
  if (!waiting) d.timer = Math.max(0, d.timer - dt);
  if (fightGuest()) return;
  // (a side with no one left in the room gives the match up)
  for (const side of [0, 1] as const) if (!fighters(d, side).length) { hostEnd(d, other(side)); return; }
  if (waiting) {
    if (!readying.guests.length || G.time - G.run!.started > COOP.waitForGuests) hostRound(d, 1);
    return;
  }
  if (d.phase === 'count' && d.timer <= 0) {
    fight(d, d.round);
    if (!d.practice) net?.fight(d.round);
  } else if (d.phase === 'fight') {
    const standing = ([0, 1] as const).map((side) => fighters(d, side).some((p) => p.alive));
    // The surviving partner may disconnect without a playerDied event.
    if (d.judgeAt < 0 && (!standing[0] || !standing[1])) d.judgeAt = G.time + PVP.trade;
    if (d.judgeAt >= 0 && G.time >= d.judgeAt) {
      d.judgeAt = -1;
      if (!standing[0] || !standing[1]) hostWon(d, standing[0] ? 0 : standing[1] ? 1 : 'draw');
    } else if (d.timer <= 0) {
      // (its time up: the side with more of its life left takes it)
      const a = lifeOf(d, 0), b = lifeOf(d, 1);
      hostWon(d, Math.abs(a - b) < 0.005 ? 'draw' : a > b ? 0 : 1);
    }
  } else if (d.phase === 'between' && d.timer <= 0) {
    const leader = winnerByScore(d);
    if (leader !== null) hostEnd(d, leader);
    else hostRound(d, d.round + 1);
  }
}

/** The duel is left (the run abandoned): every hero as he was before it. */
export function leaveDuel(): void {
  held.clear();
  ui.waiting(null);
  const d = duelOn();
  if (d?.practice) {
    practice.get(d.setup)?.dismiss();
    practice.delete(d.setup);
  }
  for (const p of G.players) {
    p.truce = false;
    if (!p.gearless) continue;
    p.gearless = false;
    p.recomputeStats(p.equipped);
  }
  outgoing.clear();
  taken.clear();
}

/** The duel begins on this game (the run started with it): gear counted or not, as agreed, and every hero where its
 *  first round will have him, from its first frame (each stood on the party's spawn by the fountain's middle till
 *  the host called the round, which waits for every guest to have readied it: from play, "everyone spawns in the
 *  middle for a couple seconds, include spectators"), the screen held over it till that round is called. */
export function enterDuel(d: DuelState): void {
  if (!ui) return;
  practice.get(d.setup)?.seat();
  for (const p of G.players) {
    p.gearless = !d.setup.gear;
    p.recomputeStats(p.equipped);
  }
  if (spawnsOfOld) {
    for (const p of G.players) p.reset();
    truce(true);
  } else {
    standAll(d);
    ui.waiting(inShare());
  }
  outgoing.clear();
  taken.clear();
}

/** whether the duel begins as it did before its spawns were held (a harness's canary, `holdOldSpawns`) */
let spawnsOfOld = false;

/** For a harness (tools/lab `coop --scenarios duel-spawns`' canary): the duel begun as it was before, every hero on
 *  the party's spawn by the middle till the host calls the first round, the arena shown meanwhile. */
export function holdOldSpawns(on: boolean): void { spawnsOfOld = on; }

// --- rivals and hits -------------------------------------------------------------------------------
/** A target for each opponent of a hero driven here. In practice the bots also
 *  need targets on our side, hidden from our aim assist and enemy bars. */
function standRivals(d: DuelState): void {
  const mine = sideOf(G.player, d);
  if (mine === null) return;
  for (const p of d.practice ? G.players : fighters(d, other(mine))) {
    if (G.enemies.some((e) => e instanceof Rival && e.player === p)) continue;
    G.enemies.push(new Rival(p, ui.name(p), {
      stands: (rival) => duelOn() === d && d.phase !== 'done' && G.players.includes(rival.player),
      open: () => d.phase === 'fight',
      friend: (rival, by) => sideOf(by, d) === sideOf(rival.player, d),
      ourSide: sideOf(p, d) === mine,
      dealt,
    }));
  }
}

/** the local hero's hits on each rival since they were last sent, by the rival's slot */
const outgoing = new Map<number, { to: Player; rows: number[][] }>();
const r2 = (v: number): number => Math.round(v * 100) / 100;

/** A skill of the local hero's struck a rival: told to the rival's own game with where he stood here as it struck. */
function dealt(to: Player, hit: RivalHit, by?: Player): void {
  const from = hit.from ?? (by ?? G.player).pos;
  const row = [
    r2(hit.amount), DAMAGE_TYPES.indexOf(hit.type), hit.crit ? 1 : 0, r2(hit.knock ?? 0), r2(from.x), r2(from.z),
    r2(hit.chill ?? 0), r2(hit.freeze ?? 0), r2(hit.daze ?? 0), r2(hit.shove?.x ?? 0), r2(hit.shove?.z ?? 0), r2(to.pos.x), r2(to.pos.z),
  ];
  const d = duelOn();
  if (d?.practice) {
    if (by?.driven && to.driven) adjudicate(by, to, d.round, [row]);
    return;
  }
  let out = outgoing.get(to.slot);
  if (!out) outgoing.set(to.slot, (out = { to, rows: [] }));
  out.rows.push(row);
}

function sendHits(d: DuelState): void {
  for (const { to, rows } of outgoing.values()) net?.hits(to, d.round, rows);
  outgoing.clear();
}

/** Independent damage limits per attacker and defender, including both pairs of a 2v2. */
const taken = new Map<string, { since: number; share: number }>();

/**
 * A rival's hits on the local hero, as its game judged them (rows as `dealt` makes them), worked out here: none out of
 * a round, from a hero of his own side, or struck where he no longer stands on his own screen (he blinked or dashed
 * away: `PVP.dodged`); each held to what a hit and a second of hits may take (`PVP.hitMost`), whatever its sender says.
 */
// (a rival's hits on our hero, straight from its game)
onMessages(['pvp'], (m, _from, by) => { if (by) duelHits(by, Number(m.n), m.rows); });

export function duelHits(by: Player, n: number, rows: unknown): void {
  if (!duelOn()?.practice) adjudicate(by, G.player, n, rows);
}

function adjudicate(by: Player, me: Player, n: number, rows: unknown): void {
  const d = duelOn();
  if (!d || d.phase !== 'fight' || n !== d.round || !Array.isArray(rows)) return;
  const mine = sideOf(me, d), theirs = sideOf(by, d);
  if (mine === null || theirs === null || mine === theirs) return;
  for (const row of rows as unknown[]) {
    if (!me.alive) return;
    if (!Array.isArray(row) || row.length < 13 || !row.every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
    const [amount, type, crit, knock, fromX, fromZ, chill, freeze, daze, shoveX, shoveZ, atX, atZ] = row as number[];
    if (Math.hypot(atX - me.pos.x, atZ - me.pos.z) > PVP.dodged) {
      floatText(me.pos.x, 2.5, me.pos.z, 'Dodged', 'info', '#cfe8ff');
      continue;
    }
    const from = new Vec3(fromX, 0, fromZ);
    if (amount > 0) {
      const most = me.stats.maxLife * PVP.hitMost;
      const pair = by.slot + ':' + me.slot;
      let budget = taken.get(pair);
      if (!budget || G.time - budget.since >= 1) taken.set(pair, (budget = { since: G.time, share: 0 }));
      const held = Math.max(0, Math.min(amount, most, most * 2 - budget.share));
      budget.share += held;
      if (held <= 0) continue;
      // (guarded, a moment after a round begins or a raise: nothing of the hit lands)
      if (!hurtByRival(me, held, DAMAGE_TYPES[type] ?? 'physical', from)) continue;
      if (crit) floatText(me.pos.x, 2.9, me.pos.z, 'Critical', 'info', '#ffd27a');
    }
    if (!me.alive) return;
    if (knock > 0) {
      const dx = me.pos.x - fromX, dz = me.pos.z - fromZ, far = Math.hypot(dx, dz) || 1;
      me.knock.x += (dx / far) * Math.min(knock, PVP.shove);
      me.knock.z += (dz / far) * Math.min(knock, PVP.shove);
    }
    if (shoveX || shoveZ) {
      const far = Math.hypot(shoveX, shoveZ);
      me.knock.set((shoveX / far) * PVP.shove, 0, (shoveZ / far) * PVP.shove);
    }
    if (chill > 0) me.chilledUntil = Math.max(me.chilledUntil, G.time + Math.min(chill, 10));
    if (freeze > 0) me.hold(Math.min(freeze, 10) * PVP.hold, true);
    else if (daze > 0) me.hold(Math.min(daze, 10) * PVP.hold, false);
  }
}
