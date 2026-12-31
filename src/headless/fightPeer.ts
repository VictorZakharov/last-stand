// The server's side of a room (the dedicated server's step 2): a peer of the room's that is no player, simulating each
// run's fight as a host's game does and reporting it as one does, with the game's own `net/sync.ts` (the world's
// events and snapshots, the guests' hits and choices) and `game/run.ts` (waves, loot, downs, the vote). The room's host
// starts a run by telling it the party and the run (`fight` on `ctl`, net/fightServer.ts); every game in the room
// then plays the fight as a guest plays the host's. What a host's game reads of its partners it reads here from the
// same messages: each hero's place, his revive key and whether he's in the run (`pl`), his fall (`ev`'s `died`), his
// hits (`dmg`), his choices and readying (`ctl`). The wire is a harness's or the service's (`PeerWire`): the lab
// carries it as the pages' local link, the service as the relay's socket.
import { G } from '../state';
import type { Item } from '../types';
import { byValue } from '../loot/items';
import { role, readying } from '../net/role';
import { PROTOCOL } from '../net/protocol';
import { initSync, hostSync, sendWorld, onGuestHits, onGuestControl, foesAsked } from '../net/sync';
import { clearEnemies } from '../entities/enemy';
import { foeFire, foeFireShare } from '../combat/foeFire';
import { clearProjectiles } from '../combat/projectiles';
import { clearEffects } from '../fx/effects';
import { endRun } from '../game/run';
import { duelQuit, duelTurns, readSetup, setDuelNet } from '../game/duel';
import { hearerOf } from '../net/messages';
import { possessionsLeft, setVersusNet, versusRunReset, versusTick } from '../net/versus';
import { musterTick } from '../net/versusMuster';
import { COOP, RUN } from '../data/balance';
import { COLOSSUS } from '../data/colossusForm';
import { BIOME_IDS, type BiomeId } from '../data/biomes';
import type { FightStart } from '../net/fightServer';
import type { Vec3 } from '../engine/api/index.ts';
import { HeroCopy } from './heroCopy';
import { beginWaves, openFightSteps, stepFight } from './fight';

/** How a room's messages reach the server and leave it: its own id in the room, and a send (to one peer, or all). */
export interface PeerWire {
  self: string;
  send(ch: string, data: unknown, to?: string | readonly string[]): void;
  bank?(to: string, nonce: string, hero: string, gear: Item[], run: BankedRun): void;
}

/** A banked run as its receipt says it: its battleground, the wave it started at and the wave banked. */
export interface BankedRun { biome: BiomeId; start: number; wave: number }

/** The AI heroes a server plays itself, where it can (a Patch room's: server/patch/aiParty.ts). */
export interface AiParty {
  /** whether `specs` are heroes it can play, `room` of them at most */
  takes(specs: unknown, room: number): specs is NonNullable<FightStart['ai']>;
  /** made in the slots from `slot` among `G.players`, each `stand` where his slot does */
  begin(specs: NonNullable<FightStart['ai']>, level: unknown, slot: number, seed: number, wave: number,
    stand: (slot: number, at: Vec3) => void): void;
  /** their part of a step */
  step(dt: number): void;
  /** the last player gone: they leave the run too */
  leave(): void;
}

/** What a server peer is told and asked of. */
export interface FightPeer {
  /** a message from peer `from` on channel `ch` */
  hear(ch: string, data: unknown, from: string): void;
  /** peer `from` came into the room, or left it */
  joined(from: string): void;
  left(from: string): void;
  /** Step the fight and send its events. A real-time worker can request the final state of a catch-up batch. */
  step(dt: number, snapshot?: boolean): void;
  /** the run on, and where it stands (for a harness) */
  state(): PeerState;
  /** a harness's: the wave's foes gone and none to come, so it's cleared (`lab coop`'s `coopClearWave` on a host) */
  clearWave(): void;
}

export interface PeerState {
  /** the room's host, as it first started a run here ('' none yet) */
  host: string;
  /** the run's wave and phase, none between runs */
  wave: number;
  phase: string;
  kills: number;
  foes: number;
  /** the heroes as held here: slot, x, z, whether standing, out */
  heroes: { slot: number; x: number; z: number; alive: boolean; out: string | null; away: boolean }[];
  /** the runs begun here, and how many hit rows were dealt */
  runs: number;
  hits: number;
}

/** a game's state, as much of it as the server reads (`StateMsg` in net/session.ts) */
interface StateReport { x?: number; z?: number; run?: number; rs?: number; l?: number; cs?: number; duelLife?: number }

/** One room's hero held here, by its peer id. */
interface Seat { copy: HeroCopy; seen: boolean; nonce?: string; bag: Item[]; beforeWave: number }

/** the heroes' first places, side by side by slot (`placeSpawns` in net/session.ts) */
const SPAWN_APART = 1.6;
// At most these pieces can survive placeBanked, even with both stores empty.
const bestDrops = (bag: Item[]) => bag.sort(byValue).slice(0, RUN.stores.inventory + RUN.stores.stash);

let wire: PeerWire;
let ai: AiParty | undefined;
let host = '';
/** the run's battleground and the wave it started at, as its host asked (a receipt says them) */
let begun = { biome: BIOME_IDS[0], start: 1 };
const seats = new Map<string, Seat>();
// Mob players hear the same world but have no hero, vote, inventory or damage channel.
const mobs = new Map<string, string>();
let groupKey = '';
const group = () => [...seats.keys(), ...mobs.keys()];
let runs = 0, hits = 0;
/** the seconds to the next snapshot, at the send rate (as a host's game sends its own: `updateSession`) */
let snapshotIn = 0;
let synced = false;

/** The server's side of one room, on its thread (the fight's state is module-wide: one room to a thread). */
export function openPeer(on: PeerWire, heroes?: AiParty): FightPeer {
  wire = on;
  ai = heroes;
  role.current = 'host';
  if (!synced) initSync();
  synced = true;
  return { hear, joined, left, step, state, clearWave };
}

/** Whoever comes into the room is told this is the fight's server (its games take no player of it). */
function joined(from: string): void {
  wire.send('hello', { v: PROTOCOL, fs: 1 }, from);
}

function hear(ch: string, data: unknown, from: string): void {
  if (!data || typeof data !== 'object') return;
  const m = data as Record<string, unknown>;
  if (ch === 'ctl' && m.t === 'fight') {
    for (const _ of startSteps(m as unknown as FightStart, from)) { /* a native worker loads at once */ }
    return;
  }
  if (G.mode !== 'run' || !G.run) return;
  const seat = seats.get(from);
  if (!seat && !mobs.has(from)) return;
  if (ch === 'ctl' && m.t === 'foes?' && !G.run.duel && Array.isArray(m.ids)) {
    const list = foesAsked((m.ids as number[]).slice(0, 64));
    if (list.length) wire.send('ctl', { t: 'foes', list }, from);
    return;
  }
  if (!seat) {
    if (ch !== 'ctl') return;
    if (m.t === 'returned' && m.key === groupKey) dropMob(from);
    else if (m.t === 'inrun') readying.guests = readying.guests.filter(id => id !== from);
    else if (m.t === 'vs?' || m.t === 'vsc' || m.t === 'vsx') hearerOf(m.t)?.(m, from, undefined);
    return;
  }
  if (ch === 'pl') placed(seat, m as StateReport);
  else if (ch === 'ev') acted(seat, m.a as { t?: string }[]);
  else if (ch === 'dmg' && !G.run.duel && Array.isArray(data)) { hits += data.length; onGuestHits(seat.copy.asPlayer(), data); }
  else if (ch === 'ctl') controlled(seat, m, from);
}

/** The room's host starts a run: its party held as copies, the battleground built from its seed, the run begun,
 *  its countdown held while any game readies it (each says `inrun` as its run begins). */
export function* startSteps(m: FightStart, from: string) {
  // (the room's first to start one is its host: no other peer starts a run here)
  if (host && from !== host) return;
  if (!BIOME_IDS.includes(m.biome) || !Number.isInteger(m.wave) || !Array.isArray(m.party)) return;
  const duel = readSetup(m.duel);
  if (m.duel && (!duel || m.versus || m.training || duel.ground !== m.biome)) return;
  if (m.versus && (typeof m.versus.key !== 'string' || !Array.isArray(m.versus.mobs)
    || m.versus.mobs.length + m.party.length > COOP.villagePlayers
    || m.versus.mobs.some(row => !Array.isArray(row) || typeof row[0] !== 'string' || typeof row[1] !== 'string'))) return;
  const n = COOP.maxPlayers;
  const played = m.ai;
  if (played !== undefined && !(m.versus?.mobs.length && ai?.takes(played, n - m.party.length))) return;
  // (they take the slots after the players')
  if (played && m.party.some(row => row[1] >= m.party.length)) return;
  const count = m.party.length + (played?.length ?? 0);
  if (!count || m.party.length > n
    || m.party.some(row => !Array.isArray(row) || typeof row[0] !== 'string' || !Number.isInteger(row[1]))
    || new Set(m.party.map(row => row[0])).size !== m.party.length
    || new Set(m.party.map(row => row[1])).size !== m.party.length) return;
  // Rejected starts return without yielding. The room can now reserve the fight before it starts loading.
  yield 'accepted' as const;
  host = from;
  begun = { biome: m.biome as BiomeId, start: m.wave };
  foeFire.share = foeFireShare(m.ff);
  clearProjectiles();
  clearEffects();
  clearEnemies();
  versusRunReset();
  mobs.clear();
  seats.clear();
  // (each on his slot's spawn, as `placeSpawns` puts them, till his reports place him)
  const party = m.party.map(([id, slot, cls, eq, best]) => [id, new HeroCopy(slot, (slot - (n - 1) / 2) * SPAWN_APART, 3, cls, eq, best)] as const);
  yield* openFightSteps(m.biome as BiomeId, m.seed, []);
  G.players = party.map(([, copy]) => copy.asPlayer());
  for (const [id, copy] of party) seats.set(id, { copy, seen: false, bag: [], beforeWave: 0 });
  if (played) {
    ai!.begin(played, m.aiLevel, m.party.length, m.seed, m.wave,
      (slot, at) => at.set((slot - (count - 1) / 2) * SPAWN_APART, 0, 3));
  }
  groupKey = m.versus?.key ?? '';
  for (const [id, tag] of m.versus?.mobs ?? []) if (!seats.has(id)) mobs.set(id, tag.slice(0, 32));
  setVersusNet(m.versus ? {
    key: () => groupKey, self: () => wire.self, simulator: () => wire.self, simulates: () => true,
    group, mobs: () => [...mobs.keys()], tagOf: id => mobs.get(id) ?? '',
    send: (word, to) => wire.send('ctl', word, to),
  } : null);
  setDuelNet(duel ? {
    ...duelTurns(word => wire.send('ctl', word, group())),
    hits: () => {}, quit: () => {},
  } : null);
  hostSync();
  beginWaves(m.wave, m.training === true, duel);
  // A rack host starts synchronously, after loading the battleground.
  readying.guests = group().filter(id => !duel || id !== from);
  snapshotIn = 0;
  runs++;
}

/** A hero's state: his place, the partner he raises, whether he's in the run (once his game has said he is: till then he's
 *  readying it, and counted in). */
function placed(seat: Seat, m: StateReport): void {
  const copy = seat.copy;
  if (G.run?.duel && copy.alive && Number.isFinite(m.duelLife)) copy.life = Math.max(0, Math.min(1, m.duelLife!));
  if (typeof m.x === 'number' && typeof m.z === 'number') copy.pos.set(m.x, 0, m.z);
  copy.raising = typeof m.rs === 'number' ? m.rs : -1;
  // (Colossus Form's seconds left: his slams held to their bound till then, combat/hitMost.ts)
  if (typeof m.cs === 'number' && m.cs > 0) copy.slamsUntil = G.time + Math.min(m.cs, 60) + COLOSSUS.heardFor;
  if (m.run === 1) seat.seen = true;
  copy.away = seat.seen && m.run !== 1;
}

/** A hero's actions: his fall (his game judged the blow), and a dash of his through the foes, which then pushes none. */
function acted(seat: Seat, actions: { t?: string; s?: string }[]): void {
  if (!Array.isArray(actions)) return;
  if (G.run?.duel && G.run.duel.phase !== 'fight') return;
  for (const a of actions) {
    if (a?.t === 'died') seat.copy.die();
    else if (a?.t === 'fire') seat.copy.cast(a.s);
    else if (a?.t === 'halt') seat.copy.halt();
  }
}

function controlled(seat: Seat, m: Record<string, unknown>, from: string): void {
  if (m.t === 'inrun') {
    if (wire.bank && !G.run?.training && !G.run?.duel && readying.guests.includes(from)
      && typeof m.odo === 'string' && /^[\w-]{22}$/.test(m.odo)) seat.nonce = m.odo;
    readying.guests = readying.guests.filter((id) => id !== from);
  } else if (G.run?.duel) {
    if (m.t === 'dquit') duelQuit(seat.copy.asPlayer());
  } else if (m.t === 'vote' || m.t === 'bank' || m.t === 'abandon') {
    // Guest play tolerates a Bank arriving out of phase. Only a live hero
    // banking a cleared wave earns a receipt, once, on their own connection.
    if (m.t === 'bank' && seat.nonce && seat.copy.active && G.run?.phase === 'cleared' && seat.bag.length) {
      wire.bank?.(from, seat.nonce, seat.copy.cls.id, bestDrops(seat.bag), { ...begun, wave: G.run.wave });
      seat.nonce = undefined;
    }
    onGuestControl(seat.copy.asPlayer(), m);
  }
}

function dropMob(from: string): void {
  if (!mobs.delete(from)) return;
  readying.guests = readying.guests.filter(id => id !== from);
  possessionsLeft(from);
}

/** A game gone from the room: its hero gone from the fight, as a host drops a partner who left (`peerLeft`). */
function left(from: string): void {
  if (from === host) host = '';
  if (mobs.has(from)) { dropMob(from); return; }
  const seat = seats.get(from);
  readying.guests = readying.guests.filter((id) => id !== from);
  if (!seat) return;
  seats.delete(from);
  const p = seat.copy.asPlayer();
  G.players.splice(G.players.indexOf(p), 1);
  for (const e of G.enemies) if (e.target === p) e.target = null;
}

function step(dt: number, snapshot?: boolean): void {
  if (G.mode !== 'run' || !G.run) return;
  if (ai && !seats.size && !mobs.size) ai.leave();
  stepFight(dt, ai?.step);
  if (G.run.duel) {
    if (G.run.duel.phase === 'done') { G.run.phase = 'over'; G.mode = 'menu'; }
    return;
  }
  if (mobs.size) {
    versusTick();
    musterTick();
  }
  // (no one left in it: over, as the host's own `checkRunOver` ends it)
  if (G.run.phase !== 'over' && !G.players.some((p) => p.inRun)) endRun();
  if (snapshot === undefined) {
    // Patch and player-led fights keep the fractional tick. Rounding down loses five snapshots a second.
    snapshotIn -= dt;
    snapshot = snapshotIn <= 0;
    if (snapshot) snapshotIn = Math.max(0, snapshotIn + 1 / COOP.sendRate);
  }
  // (to the run's party alone: in a room of two portal groups, the other group and the village have no part in it)
  const party = group();
  sendWorld((m) => {
    // Observe only our own generated loot. Mirror the game's wave forfeits,
    // including a reward still counting in after Continue.
    for (const ev of m.x ?? []) {
      if (ev.k === 'next') for (const seat of seats.values()) {
        seat.bag = bestDrops(seat.bag);
        seat.beforeWave = seat.bag.length;
      }
      if (ev.k !== 'loot' && ev.k !== 'raise') continue;
      for (const seat of seats.values()) {
        if (!seat.nonce || seat.copy.slot !== ev.s) continue;
        if (ev.k === 'raise') {
          if (ev.end) seat.bag.length = Math.min(seat.beforeWave, seat.bag.length);
        } else {
          ev.item.id = 'o' + crypto.randomUUID().replaceAll('-', '');
          seat.bag.push(ev.item);
          if (ev.w) seat.beforeWave++;
        }
      }
    }
    wire.send('w', m, party);
  }, snapshot);
  if (G.run.phase === 'over') G.mode = 'menu';
}

function clearWave(): void {
  const run = G.run;
  if (!run || G.mode !== 'run') return;
  clearEnemies();
  run.queue = [];
  run.boss = null;
  run.pending = 0;
  run.phase = 'fighting';
}

function state(): PeerState {
  const r = G.run;
  return {
    host,
    wave: r?.wave ?? 0,
    phase: r?.phase ?? '',
    kills: r?.kills ?? 0,
    foes: G.enemies.filter((e) => e.alive).length,
    heroes: G.players.map(({ slot, pos, alive, out, away }) => ({ slot, x: pos.x, z: pos.z, alive, out, away })),
    runs,
    hits,
  };
}
