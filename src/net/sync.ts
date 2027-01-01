// The fight in co-op: the host's game simulates it and reports it; the guests show it.
// Every frame the host sends what happened (spawns, deaths, attack effects, loot, the run's turns)
// and, at the send rate, a snapshot of where everything stands (enemies, the downed, the run), each
// stamped with the host's clock. A guest plays them out on the host's timeline (net/timeline): its
// enemies are copies read between the snapshots, and each event is applied when its time comes, so
// a blow lands as its swing shows and is judged against where the guest stands on its own screen.
// Its own character stays its own to move and cast, and what its skills hit, it deals there and
// then on its copies and reports to the host, which deals it on its foes (the guest's kill).
import { Vec3 } from '../engine/api/index.ts';
import { readyNextBoss } from '../game/bossReady';
import { biomeReady, readyBiome } from '../game/biomeReady';
import { foeWarm } from '../game/warmup';
import { G } from '../state';
import { setSpawnSink, spawnEnemy } from '../entities/spawner';
import { enemyById, enemyIndex, setFxSink, fx, FX, type FxName } from '../entities/enemyAI';
import { EVADE_HOW } from '../entities/evade';
import { inObstacle } from '../world/collision';
import { setDealtSink, DAMAGE_TYPES, type DealtHit } from '../combat/damage';
import { STOPPING } from '../combat/stopping';
import { flingFrom, flingRow } from '../combat/fling';
import { setPropSink, setPropLife } from '../world/destructible';
import { LOOT_MARKS, lootKindOf } from '../game/owedSpoils';
import { runHooks, vote, refreshDecision, playerOut, showCleared, startNextWave, gainLoot, localOut, endRun, trialOver, bankedAway, forfeitWave, turnBackTo, waveWonHere, bossFelledHere, type RunPhase } from '../game/run';
import { on, emit } from '../events';
import { sfx } from '../core/audio';

import { shortId } from '../loot/itemId';
import { newItemId } from '../loot/items';
import { legalFrom } from '../loot/legal';
import { hitMost } from '../combat/hitMost';
import { LEGAL } from '../data/legal';
import { creditRaise } from '../game/stats';
import { netLog } from './netlog';
import { asGuest, fight, fightRole } from './role';
import { PendingDamage } from './pendingDamage';
import { Playout, Smoother, Track, type Pose } from './timeline';
import { leadOwn, ledHere } from './ownFoeLead';
import { clearEnemies, type Enemy } from '../entities/enemy';
import { clearProjectiles } from '../combat/projectiles';
import { clearEffects } from '../fx/effects';
import type { BiomeId } from '../data/biomes';
import type { Player } from '../entities/player';
import { ENEMIES, type EnemyId } from '../data/enemies';
import type { Item } from '../types';
import { stepNow } from '../core/steadySteps';

/** A foe's coming, as the host reports it: what a guest's copy of it is made from. */
export type SpawnEvent = { k: 'spawn'; id: number; ty: EnemyId; h: 0 | 1; tr: 0 | 1; gd?: 1; n: string; x: number; z: number; f: number; ml: number; w: number };

type WorldEvent =
  | SpawnEvent
  | { k: 'biome'; b: BiomeId }
  | { k: 'die'; id: number; f?: number[] }
  | { k: 'fx'; n: FxName; a: number[] }
  | { k: 'prop'; i: number; l: number }
  | { k: 'clear' }
  | { k: 'next'; w: number }
  | { k: 'loot'; s: number; item: Item; /** why it came, but a find (`LOOT_MARKS`) */ w?: number }
  | { k: 'out'; s: number; o: 'banked' | 'dead' }
  | { k: 'down'; s: number }
  | { k: 'raise'; s: number; end?: 1 }
  | { k: 'over' }
  | { k: 'trial'; t: number; w: 0 | 1; wave: number; kills: number };

type FoeRow = [id: number, x: number, z: number, facing: number, life: number, action: string, t: number, dur: number, flags: number];

/** run: [wave, phase, timer, waveTime, score, multiplier, kills, remaining, held, a timed mode's clock]; votes: slots that chose
 *  Continue; players: [slot, bleed, revive]; enemies: [id, x, z, facing, life, action, t, dur, flags];
 *  acks: [slot, the number of its last hit dealt here] */
interface Snapshot { r: number[]; v: number[]; p: number[][]; e: (number | string)[][]; a: number[][] }

/** A report of the fight: the host's clock as it was sent (ms), what happened, where everything stands. */
export interface WorldMessage { t: number; x?: WorldEvent[]; s?: Snapshot; hz?: number }

/** A guest's hit on a foe, for the host: [its number, foe, amount, crit, type, knock, from x, from z, chill, freeze,
 *  daze, carry, carry's way x, z, evade, evade's x, z, burn, root] (a burn alone, `igniteEnemy`, a daze alone,
 *  `dazeEnemy`, a root alone, `rootEnemy`, a charge's carry, `carryEnemy`, and
 *  the foe getting out of the hero's attack, `evades`, deal nothing), and a kill's throw after them (`flingRow`) */
export type HitReport = number[];
/** a carry's kinds as its report's tail numbers them (from 1), and a foe knocked flat (`fellEnemy`) in their place */
const CARRIES = ['grip', 'quake', 'lift', 'sweep', 'blast'] as const, FELLED = 9, HOBBLED = 10;

const PHASES: RunPhase[] = ['countdown', 'fighting', 'cleared', 'over'];
const r2 = (v: number): number => Math.round(v * 100) / 100;
const bySlot = (s: number): Player | undefined => G.players.find((p) => p.slot === s);

let events: WorldEvent[] = [];
/** only the host reports, and only the fight */
const push = (ev: WorldEvent): void => { if (fightRole() === 'host' && G.mode === 'run') events.push(ev); };
/** host: each guest's hits dealt here so far, by slot (the number of the last), told back in the snapshots */
const dealtUpTo = new Map<number, number>();

/** guest: the host's reports waiting for their time */
const world = new Playout<WorldMessage>();
const readyWorld: WorldMessage[] = [];
/** guest: each foe's reported positions on the host's clock, by id (a foe's may come before its spawn plays), and
 *  its copy's shown place eased onto its track's */
class FoeTrack extends Track {
  readonly smoother = new Smoother();
}
const tracks = new Map<number, FoeTrack>();
/** guest: its hits sent to the host and not yet in a snapshot played here (each foe's life shows them meanwhile) */
const pending = new PendingDamage();
/** Optional lab timing for the guest's received world updates. */
export const snapshotTiming: {
  watch?: { now: () => number; work: number; applied: number; count: number; pending: number };
  host?: (part: string, edge: string) => void;
} = {};
let hitSeq = 0;
let outgoing: HitReport[] = [];
const _pose: Pose = { x: 0, z: 0, vx: 0, vz: 0, f: 0 };
/** guest: the host's clock as this game last showed it (ms) */
let shownAt = NaN;
/** guest: the run and wave whose boss the reports have brought (net/fightTakeover.ts: still to come, or come) */
let bossCame: { run: unknown; wave: number } = { run: null, wave: 0 };
/** Last played snapshot containing each id. A reported id can still be waiting for its spawn. */
const lastSnapshot = new Map<number, number>();
let snapshotNumber = 0;
const asked = new Map<number, number>();
/** how long a guest waits for the host to answer about a foe before asking again (ms) */
const ASK_AGAIN_MS = 1000;
/** guest: the foes felled here that the host's last snapshot still counted among the wave's (its report of the fall came
 *  after it, or our own hit's hasn't reached it): not to be drawn again if this game takes the fight on */
let felled: Enemy[] = [];
/** Guest: sender time of the first snapshot missing each copy, independent of the server's snapshot rate. */
const unseen = new Map<number, number>();
const GHOST_MS = 1000;
/** guest: its way to the host's game (set by the session): the foes it never had word of, its leaving said again */
let toHost: ((m: Record<string, unknown>) => void) | null = null;
export function setToHost(fn: typeof toHost): void { toHost = fn; }
/**
 * Guest: its own leaving of the run (Bank, or Leave the run) that the host hasn't said back yet, and when it was last
 * sent (ms). It's sent again every `LEAVE_AGAIN_MS` until the host's word of it comes: its game has already banked its
 * spoils and is watching, and a word lost on the way left the host counting it in the run, the others' Bank never
 * ending it (from play, a party of three at wave 38: "everyone pressed bank, it instead went into spectate mode").
 */
let leaving: { t: 'bank' | 'abandon'; at: number } | null = null;
const LEAVE_AGAIN_MS = 1000;
/**
 * Guest: its Continue at the choice on its way to the host: when it was first and last sent (ms), while the host's
 * snapshots don't count it yet. It's sent again every `LEAVE_AGAIN_MS`, its button spinning (`RunState.sending`), and
 * given up after `CONTINUE_WAIT_MS`, the button back for the player to press again (from the owner: "show a spinner on
 * the button, while its being sent to host... and if it failed, just show the button again without spinner, so player
 * can retry"). One lost on the way left the party waiting on it with nothing said (from play: "when trying to continue
 * the wave... the continuing button did not work").
 */
let continuing: { first: number; at: number } | null = null;
const CONTINUE_WAIT_MS = 4000;

/** guest: the fight's server was taken up again from an older save (`fightTakenUp`): till its next turn of the run
 *  comes, the turn shown is the one its snapshots say */
let takenUp = false;

/** Guest: its Continue counted by the host, given up, or no longer wanted: the spinner gone, the choice drawn again. */
function continueSettled(counted: boolean): void {
  continuing = null;
  const r = G.run;
  if (!r) return;
  if (!counted) r.votes.delete(G.player.slot);
  r.sending = null;
  refreshDecision();
}

/** A foe's spawn report, made from the foe as it stands (the host's: as it spawns, and for a guest that asks). */
const spawnOf = (e: Enemy): SpawnEvent => ({
  k: 'spawn', id: e.id, ty: e.type, h: e.hero ? 1 : 0, n: e.name, x: r2(e.pos.x), z: r2(e.pos.z), f: r2(e.facing),
  ml: Math.round(e.maxLife), w: G.run?.wave ?? 1, tr: e.training ? 1 : 0, ...(e.guard ? { gd: 1 as const } : {}),
});

/** Hook the fight's reporting in (it only sends anything on a co-op host in a run, or a guest's hits). */
export function initSync(): void {
  setSpawnSink((e) => push(spawnOf(e)));
  setFxSink((n, a) => push({ k: 'fx', n, a: a.map(r2) }));
  setPropSink((i, l) => push({ k: 'prop', i, l }));
  setDealtSink(onDealt);
  on('enemyKilled', (e) => {
    push({ k: 'die', id: e.id, f: e.fling ? flingRow(e.fling) : undefined });
    if (fightRole() === 'guest' && G.run && !e.ally) felled.push(e);
  });
  runHooks.cleared = () => push({ k: 'clear' });
  runHooks.nextWave = () => push({ k: 'next', w: G.run!.wave });
  // (what a wave won or a boss felled gives is marked, so a guest knows how much of it is still to come)
  runHooks.loot = (p, item, kind = 'find') => push({
    k: 'loot', s: p.slot, item, ...(kind === 'find' ? {} : { w: LOOT_MARKS[kind] }),
  });
  runHooks.out = (p, o) => {
    push({ k: 'out', s: p.slot, o });
    // (a guest's own leaving, sent by main.ts as it chose: said again until the host's word of it comes)
    if (p.local && fightRole() === 'guest' && !G.run?.duel) {
      leaving = { t: o === 'banked' ? 'bank' : 'abandon', at: performance.now() };
    }
  };
  // (a guest's own Continue, sent by main.ts as it chose: said again until the host's snapshots count it)
  runHooks.voted = (p) => {
    if (!p.local || fightRole() !== 'guest' || !G.run) return;
    const now = performance.now();
    continuing = { first: now, at: now };
    G.run.sending = 'host';
  };
  runHooks.down = (p) => push({ k: 'down', s: p.slot });
  runHooks.raised = (p, waveEnd) => push(waveEnd ? { k: 'raise', s: p.slot, end: 1 } : { k: 'raise', s: p.slot });
  runHooks.over = () => push({ k: 'over' });
  runHooks.trial = (t, won, wave, kills) => push({ k: 'trial', t, w: won ? 1 : 0, wave, kills });
}

export function hostSync(): void { forget(); }

/**
 * Guest: what the fight's simulator told and wasn't shown here yet, played now, as it's gone and will never say it
 * again: a foe's fall, an item found, the wave won. Its attacks aside (they would all strike at once). With
 * `standings` its snapshots too, so the run's count of foes agrees with the falls just played.
 */
export function playOut(standings: boolean): void {
  asGuest(() => {
    for (const m of world.due(Infinity)) {
      for (const ev of m.x ?? []) if (ev.k !== 'fx') apply(ev);
      if (standings && m.s && G.run) applySnapshot(m.s, m.t);
      if (!G.run) return;
    }
  });
}

/**
 * The fight's server gone mid-run (net/fightTakeover.ts): its reports still waiting let go (played out first,
 * `playOut`), and every copy's track, as the host's reports come on another clock; whether the run's wave had brought
 * its boss yet, and the foes felled that its last snapshot still counted. A guest's own leaving or Continue on its way
 * is kept, said again to the host now.
 */
export function reportsLetGo(): { bossCame: boolean; uncounted: Enemy[] } {
  const came = bossCame.run === G.run && bossCame.wave === G.run?.wave;
  const uncounted = felled;
  felled = [];
  events = [];
  dealtUpTo.clear();
  world.clear();
  tracks.clear();
  pending.clear();
  outgoing = [];
  // Seeing an id in a snapshot does not confirm its spawn. Retry unanswered requests with the new host.
  for (const id of asked.keys()) lastSnapshot.delete(id);
  asked.clear();
  unseen.clear();
  return { bossCame: came, uncounted };
}

/** This game simulates the fight from now on: its own Continue or leaving, still on its way to the game that did, is
 *  counted here already. Left waiting, its Continue spun for the rest of the choice. */
export function saidToOurselves(): void {
  leaving = null;
  if (continuing) continueSettled(true);
}
export function stopSync(): void { forget(); }

/**
 * Guest: the fight's server taken up again from a save up to a second older than this screen (a Patch room,
 * net/fightTakeover.ts), `down` the slots it has lying down. Foes felled since stand there again, unseen here for the
 * rest of the wave if no one asked of them: every foe of its next snapshot is asked about afresh. A wave cleared since
 * is on again, and a hero raised since lies down again. What our own hero did last may never have reached it: his
 * leaving of the run is said again (and his fall, by the caller).
 */
export function fightTakenUp(down: readonly number[]): void {
  // (a wave's spoils waiting here were lost before, as the link lets no item through twice; its snapshots are not
  // played: the server's next say where its save has everything)
  playOut(false);
  reportsLetGo();
  lastSnapshot.clear();
  for (const e of G.enemies) if (e.net) e.handOff = true;
  takenUp = true;
  for (const slot of down) apply({ k: 'down', s: slot });
  const { out } = G.player;
  if (out === 'banked' || out === 'dead') leaving = { t: out === 'banked' ? 'bank' : 'abandon', at: -Infinity };
}

function forget(): void {
  events = [];
  dealtUpTo.clear();
  world.clear();
  tracks.clear();
  pending.clear();
  outgoing = [];
  lastSnapshot.clear();
  asked.clear();
  unseen.clear();
  felled = [];
  leaving = null;
  continuing = null;
  takenUp = false;
}

/** Guest, each frame: its leaving of the run, or its Continue, said to the host again while the host hasn't taken
 *  it (no word of the leaving back, the Continue not in its snapshots). */
function sayAgain(): void {
  const now = performance.now();
  if (continuing && (G.run?.phase !== 'cleared' || !G.player.active)) continueSettled(true);
  else if (continuing && now - continuing.first >= CONTINUE_WAIT_MS) {
    netLog('our Continue was never counted by the host: given up, to be pressed again');
    continueSettled(false);
  } else if (continuing && now - continuing.at >= LEAVE_AGAIN_MS) {
    continuing.at = now;
    toHost?.({ t: 'vote' });
  }
  if (!leaving || G.run?.phase === 'over') return;
  if (now - leaving.at < LEAVE_AGAIN_MS) return;
  leaving.at = now;
  toHost?.({ t: leaving.t });
}

/** Host: the spawn reports of the foes a guest asked about, those still standing (`foesAsked`). */
export function foesAsked(ids: number[]): SpawnEvent[] {
  if (fightRole() !== 'host' || G.mode !== 'run') return [];
  const wanted = new Set(ids);
  return G.enemies.filter((e) => e.alive && !e.standIn && wanted.has(e.id)).map(spawnOf);
}

/**
 * Guest: the host's answer about foes it asked of: each copy made where the host has it now (its reports carry it on
 * from there). A guest whose run started after the host's (its fight warmed meanwhile, as a slow device's does)
 * missed their spawns, and showed them nowhere while their attacks played.
 */
export function foesTold(list: SpawnEvent[]): void {
  if (fightRole() !== 'guest' || G.mode !== 'run' || !G.run) return;
  for (const ev of list) {
    // (where its reports have it at the moment shown here, which runs behind the host's: made where the host has it
    // now, a copy jumped back 1.3 m in its first frame)
    const shown = tracks.get(ev.id)?.at(shownAt, _pose) ? { ...ev, x: _pose.x, z: _pose.z, f: _pose.f } : ev;
    apply(shown);
    // (risen long ago on the host's: made rising, the copy stood still in the floor for its rise as the host's foe
    // walked on, and jumped 1.5 m as it ended)
    const copy = enemyById(ev.id);
    if (copy?.spawning) {
      copy.spawning = 0;
      copy.invulnerable = false;
      copy.setWorldY(0);
    }
  }
}

/** Host, every frame: the events since the last frame, and the snapshot when one is due. */
export function sendWorld(send: (m: WorldMessage) => void, snapshot: boolean): void {
  if (!events.length && !snapshot) return;
  const m: WorldMessage = { t: Math.round(stepNow() * 10) / 10 };
  if (events.length) { m.x = events; events = []; }
  const mark = import.meta.env?.DEV ? snapshotTiming.host : undefined;
  if (snapshot && G.run) {
    mark?.('snapshot', 'start');
    m.s = snap();
    mark?.('snapshot', 'end');
  }
  mark?.('send', 'start');
  send(m);
  mark?.('send', 'end');
}

function snap(): Snapshot {
  const r = G.run!;
  // The outgoing rows belong to their packet. Do not recycle them while a transport can still hold it.
  const rows: FoeRow[] = [];
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    if (!(e.deadT < 0) || e.standIn) continue;
    rows.push([
      e.id, r2(e.pos.x), r2(e.pos.z), r2(e.facing), Math.round(e.life),
      e.action?.name ?? '', r2(e.action?.t ?? 0), r2(e.action?.dur ?? 0),
      (e.frozen > 0 ? 1 : 0) | (e.chill > 0 ? 2 : 0) | (e.dazed > 0 ? 4 : 0) | (e.burning > 0 ? 8 : 0)
        | (e.rooted > 0 ? 16 : 0) | (e.felled && !e.tossed ? (e.felled.way > 0 ? 32 : 64) : 0)
        | (e.limp > 0 ? (e.limpSide > 0 ? 128 : 256) : 0) | (e.winded > 0 ? 512 : 0),
    ]);
  }
  return {
    r: [r.wave, PHASES.indexOf(r.phase), r2(r.timer), r2(r.waveTime), Math.round(r.score), r.multiplier, r.kills, r.remaining,
      r.held ? 1 : 0, r2(r.clock)],
    v: [...r.votes],
    p: G.players.filter((p) => !p.away).map((p) => [p.slot, r2(p.bleed), r2(p.revive)]),
    e: rows,
    a: [...dealtUpTo],
  };
}

/** Host: a guest's hits on the foes, as its own game dealt them on its copies: dealt here too, its kill and loot. */
export function onGuestHits(p: Player, hits: HitReport[]): void {
  if (fightRole() !== 'host' || G.mode !== 'run') return;
  const mark = import.meta.env?.DEV ? snapshotTiming.host : undefined;
  mark?.('hits', 'start');
  for (const [seq, id, amount, crit, type, knock, ox, oz, chill, freeze, daze, carry, wayX, wayZ, evade, ex, ez, burn, root,
    ...thrown] of hits) {
    dealtUpTo.set(p.slot, Math.max(dealtUpTo.get(p.slot) ?? 0, seq));
    const e = enemyById(id);
    if (!e || !e.alive) continue;
    // (a daze alone carries how far it knocked the foe round in the carry's place)
    // (thrown off its balance, dazed or not: how far in the knock's place, its way in where it came from's)
    if (daze || (!amount && knock)) {
      // (less than nothing: what it was doing broken off, no stun, `interruptEnemy`)
      if (daze && daze < 0) e.breakOff();
      else if (daze) e.daze(daze);
      if (wayX) e.twist(wayX);
      if (knock) e.stumble({ x: ox, z: oz }, knock);
      continue;
    }
    if (thrown[0] === FELLED && !amount) { e.fell({ x: ox, z: oz }); continue; }
    // (limping or slowed by a shot, the side in the knock's place; no longer than a shot's own)
    if (thrown[0] === HOBBLED && !amount) {
      e.hobble({ limp: Math.min(STOPPING.limps, wayX), winded: Math.min(STOPPING.shoulder, wayZ), side: thrown[1] });
      continue;
    }
    if (burn) { e.burning = Math.max(e.burning, burn); continue; }
    if (root) { e.root(root); continue; }
    if (carry) {
      // A carry has no kill impulse. Its optional tail identifies a giant's throw.
      const move: typeof CARRIES[number] | undefined = CARRIES[thrown[0] - 1];
      e.carry(p, { x: wayX, z: wayZ }, carry, move);
      continue;
    }
    // (where it blinks to kept clear of the props here too: the guest's copies stand a little off the foes)
    if (evade) { if (evade === EVADE_HOW.duck || !inObstacle({ x: ex, z: ez }, e.radius)) fx('evade', e.id, evade, ex, ez); continue; }
    if (e.invulnerable) continue;
    // (no more than his class's skills and his legal gear can deal: a patched game's numbers are cut down, #1058)
    e.takeDamage(Math.min(amount, hitMost(p, e)), {
      type: DAMAGE_TYPES[type], crit: crit === 1, by: p, chill: chill || undefined, freeze: freeze || undefined,
      ...(knock ? { knock, from: { x: ox, z: oz } } : {}), fling: flingFrom(thrown),
    });
  }
  mark?.('hits', 'end');
}

/** Guest: an item of the host's loot, a fresh id ours (the fight server's its own, as saves keep it: Odo's credit goes by
 *  it), cut down to what the wave it dropped at rolls. */
function lootFrom(item: Item): Item {
  const id = shortId(item.id);
  const it = { ...item, id: fight.server && id !== item.id ? id : newItemId() };
  legalFrom(it, (G.run?.wave ?? 0) + LEGAL.ilvlAhead);
  return it;
}

// --- guest ------------------------------------------------------------------------------------
/** Guest: the local player's hit on a foe, shown on its copy already (combat/damage), goes to the host. */
function onDealt(e: Enemy, hit: DealtHit): void {
  if (fightRole() !== 'guest' || G.mode !== 'run') return;
  hitSeq++;
  pending.add(hitSeq, e.id, hit.amount);
  const from = hit.felled ?? hit.stumble?.way ?? hit.from ?? { x: 0, z: 0 };
  outgoing.push([
    hitSeq, e.id, r2(hit.roll ?? hit.amount), hit.crit ? 1 : 0, DAMAGE_TYPES.indexOf(hit.type),
    r2(hit.stumble?.metres ?? hit.knock ?? 0), r2(from.x), r2(from.z), r2(hit.chill ?? 0), r2(hit.freeze ?? 0), r2(hit.daze ?? 0),
    r2(hit.carry?.seconds ?? 0), r2(hit.carry?.way.x ?? hit.turn ?? hit.hobble?.limp ?? 0), r2(hit.carry?.way.z ?? hit.hobble?.winded ?? 0),
    hit.evade?.how ?? 0, r2(hit.evade?.x ?? 0), r2(hit.evade?.z ?? 0), r2(hit.burn ?? 0), r2(hit.root ?? 0),
    ...(hit.fling ? flingRow(hit.fling) : hit.carry?.move ? [CARRIES.indexOf(hit.carry.move) + 1] : hit.felled ? [FELLED]
      : hit.hobble ? [HOBBLED, hit.hobble.side ?? 0] : []),
  ]);
}

/** Guest: its hits since it last sent them, for the host (null: none). */
export function takeHits(): HitReport[] | null {
  if (!outgoing.length) return null;
  const hits = outgoing;
  outgoing = [];
  return hits;
}

function trackOf(id: number): FoeTrack {
  let track = tracks.get(id);
  if (!track) tracks.set(id, (track = new FoeTrack()));
  return track;
}

/**
 * Guest: the host's report of the fight arrived (its time heard by the session). Where the foes are goes into their
 * tracks at once (the reports after the moment shown are what's read between); the rest waits for its time.
 */
export function onWorld(m: WorldMessage): void {
  if (fightRole() !== 'guest' || G.mode !== 'run' || !G.run) return;
  const timer = import.meta.env?.DEV && snapshotTiming.watch;
  const start = timer ? timer.now() : 0;
  if (m.x) for (const ev of m.x) {
    if (ev.k === 'spawn') trackOf(ev.id).position(m.t, ev.x, ev.z, ev.f, undefined);
  }
  const rows = m.s?.e as FoeRow[] | undefined;
  if (rows) for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    trackOf(row[0]).position(m.t, row[1], row[2], row[3], undefined);
  }
  world.push(m.t, m);
  if (timer) timer.work += timer.now() - start;
}

/** Guest, each frame (`dt` s) before anything moves: the host's reports played up to `at` (its clock, ms), each copy
 *  put where its track has it then. */
export function playWorld(at: number, dt: number): void {
  if (fightRole() !== 'guest' || G.mode !== 'run' || !G.run || Number.isNaN(at)) return;
  const timer = import.meta.env?.DEV && snapshotTiming.watch;
  const start = timer ? timer.now() : 0;
  shownAt = at;
  sayAgain();
  for (const m of world.due(at, readyWorld)) {
    if (m.x) for (const ev of m.x) apply(ev);
    if (m.s && G.run) {
      const before = timer ? timer.now() : 0;
      applySnapshot(m.s, m.t);
      if (timer) {
        timer.applied += timer.now() - before;
        timer.count++;
        timer.pending = pending.length;
      }
    }
    if (!G.run) break;
  }
  readyWorld.length = 0;
  if (!G.run) return;
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    if (!e.net || !e.alive) continue;
    const track = tracks.get(e.id);
    if (!track?.at(at, _pose)) continue;
    const smoother = track.smoother;
    // (a copy its own hero's charge carried, let go where its own game had it: eased from there onto its track)
    if (e.handOff) smoother.easeFrom(e.pos.x, e.pos.z);
    e.handOff = false;
    smoother.follow(_pose, track, dt, e.net);
    // (a Versus foe this game's player plays: walked by his keys at once, ahead of the reports)
    if (ledHere(e)) leadOwn(e, e.net, dt);
  }
  if (timer) timer.work += timer.now() - start;
}

function apply(ev: WorldEvent): void {
  switch (ev.k) {
    case 'biome':
      // (one not built here yet: built and warmed first, game/biomeReady.ts)
      if (!biomeReady(ev.b)) { void readyBiome(ev.b).then(() => apply(ev)); return; }
      for (const player of G.players) player.stopChannel();
      clearProjectiles(); clearEffects(); clearEnemies();
      G.arena.setBiome(ev.b);
      return;
    case 'spawn': {
      // (a boss not readied here yet: readied now, its copy made when the host is asked of it again, `foes?`)
      if (!foeWarm(ev.ty)) { void readyNextBoss(ev.w); return; }
      lastSnapshot.set(ev.id, 0);
      asked.delete(ev.id);
      if (ENEMIES[ev.ty]?.boss || ev.gd) bossCame = { run: G.run, wave: ev.w };
      const had = enemyById(ev.id);
      if (had && !(takenUp && (!had.alive || had.type !== ev.ty))) return;
      // (felled here in the second its server lost, or another foe's number there now: let go, the server's in its place)
      if (had) {
        if (had.alive) dropGhost(had);
        enemyIndex.leave(had);
        had.id = -had.id;
      }
      const e = spawnEnemy(ev.ty, new Vec3(ev.x, 0, ev.z), { id: ev.id, name: ev.n, maxLife: ev.ml, hero: !!ev.h, wave: ev.w, training: !!ev.tr, guard: !!ev.gd });
      e.facing = ev.f;
      e.net = { x: ev.x, z: ev.z, vx: 0, vz: 0, f: ev.f };
      return;
    }
    case 'die': {
      const e = enemyById(ev.id);
      if (e?.alive) e.die(flingFrom(ev.f));
      if (e) bossFelledHere(e);
      forgetCopy(ev.id);
      return;
    }
    case 'fx': (FX[ev.n] as (...a: number[]) => void)(...ev.a); return;
    case 'prop': { const p = G.arena.props[ev.i]; if (p) setPropLife(p, ev.l); return; }
    case 'clear':
      // (the host's wave ends with none of its foes standing: a copy still up here is a ghost)
      for (const e of G.enemies) if (e.net && e.alive) dropGhost(e);
      takenUp = false;
      waveWonHere();
      G.run!.phase = 'cleared'; G.run!.votes.clear(); G.arena.setCalm(1); showCleared(); emit('waveCleared', G.run!.wave);
      return;
    case 'next': takenUp = false; G.run!.wave = ev.w; G.run!.phase = 'countdown'; startNextWave(); return;
    // (the host's loot, cut down to what the wave it dropped at rolls: loot/legal.ts, #1058)
    case 'loot': if (ev.s === G.player.slot) gainLoot(lootFrom(ev.item), lootKindOf(ev.w)); return;
    case 'out': {
      const p = bySlot(ev.s);
      if (!p) return;
      if (p.local) { leaving = null; if (ev.o === 'dead' && p.alive) p.die(); localOut(ev.o); return; }
      if (p.out) return;
      if (ev.o === 'dead') { if (p.alive) p.die(); p.bleedOut(); }
      p.out = ev.o;
      if (ev.o === 'banked') bankedAway(p);
      return;
    }
    // (a player who left the run already, the host's word of its fall coming after it, is out, not down: a guest that
    // left saw "You are down" through the rest of the run)
    case 'down': { const p = bySlot(ev.s); if (p && !p.out) { if (p.alive) p.die(true); p.goDown(); } return; }
    case 'raise': {
      const p = bySlot(ev.s);
      if (!p) return;
      p.raise();
      // (up by himself as the wave was won: nobody raised him, and that wave's spoils are left behind)
      if (ev.end) { if (p.local) forfeitWave(); } else creditRaise(p);
      // (raised between waves: the choice is his own to make now, as the host's game waits for it)
      if (p.local) refreshDecision();
      return;
    }
    case 'over': leaving = null; endRun(); return;
    // (the host's timed mode over: its time, kept here too, and its end shown)
    case 'trial': trialOver(ev.t, ev.w === 1, ev.wave, ev.kills); return;
  }
}

/** Guest: what it kept on a copy of foe `id`, let go as the copy goes. */
function forgetCopy(id: number): void {
  tracks.delete(id);
  unseen.delete(id);
}

/**
 * Guest: a copy of a foe the host no longer has, gone here too, as a foe dies (the host's foes only ever leave by
 * dying, and its kill or loot is the host's alone: a guest's `onEnemyKilled` counts nothing). Its death's report never
 * came to this game, or came before the copy was made, and the copy stood where its last report left it for the rest
 * of the run, its bar still up, through the choice after the wave and on into the next (from play, #579: "frozen
 * enemies remain frozen after completing a wave").
 */
function dropGhost(e: Enemy): void {
  e.die();
  const i = felled.lastIndexOf(e);
  if (i >= 0) felled.splice(i, 1);
  forgetCopy(e.id);
}

/** Drop a copy after a full second missing from the sender's snapshots. */
function dropGhosts(at: number): void {
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    if (!e.net || !e.alive) continue;
    if (lastSnapshot.get(e.id) === snapshotNumber) { unseen.delete(e.id); continue; }
    const since = unseen.get(e.id);
    if (since === undefined || since > at) unseen.set(e.id, at);
    else if (at - since >= GHOST_MS) dropGhost(e);
  }
}

/** Report an explicit battlefield swap before the replacement foes are reported. */
export function sendBiomeSwap(biome: BiomeId): void { push({ k: 'biome', b: biome }); }

function applySnapshot(s: Snapshot, at: number): void {
  const r = G.run!;
  const [wave, phase, timer, waveTime, score, mult, kills, remaining, held, clock] = s.r;
  r.wave = wave;
  r.timer = timer;
  r.waveTime = waveTime;
  r.score = score;
  r.multiplier = mult;
  r.kills = kills;
  r.remaining = remaining;
  r.held = held === 1;
  // (a timed mode's clock, the host's; held where its end was told)
  if (typeof clock === 'number' && !r.trialEnd) r.clock = clock;
  const turn = PHASES[phase];
  if (takenUp && turn !== r.phase && turn !== 'over' && !(turn === 'fighting' && r.phase === 'countdown')) turnBackTo(turn);
  // the wave starts when the host's countdown runs out (the other turns of the run come as events)
  if (turn === 'fighting' && r.phase === 'countdown') { r.phase = 'fighting'; sfx.waveStart(); emit('waveStarted', r.wave); }
  // (a run joined under way: its turn as the host has it, whatever it was, as no event of its turns came before)
  if (G.player.out === 'watching' && turn !== 'over') r.phase = turn;
  if (r.votes.size) r.votes.clear();
  for (const slot of s.v) r.votes.add(slot);
  // (our Continue counted by the host at last, or still on its way: counted here meanwhile, the choice still waiting)
  if (continuing && r.votes.has(G.player.slot)) continueSettled(true);
  else if (continuing) r.votes.add(G.player.slot);
  for (const [slot, bleed, revive] of s.p) {
    const p = bySlot(slot);
    if (!p) continue;
    p.bleed = bleed; p.revive = revive;
  }
  // (each player's life is its own game's: it comes with that player's own reports)
  if (s.a) for (const [slot, seq] of s.a) {
    if (slot === G.player.slot) {
      pending.acknowledge(seq);
      break;
    }
  }
  snapshotNumber++;
  const now = performance.now();
  let unknown: number[] | undefined;
  // Read the packet in place. Row iterators showed up in the guest's allocation samples.
  const rows = s.e as FoeRow[];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i], id = row[0];
    const life = row[4], act = row[5], t = row[6], dur = row[7], flags = row[8];
    // After a server restart even a surviving copy needs a fresh spawn confirmation.
    if (!lastSnapshot.has(id) || asked.size && asked.has(id)) {
      if (now - (asked.get(id) ?? -Infinity) > ASK_AGAIN_MS) {
        (unknown ??= []).push(id);
        asked.set(id, now);
      }
    }
    lastSnapshot.set(id, snapshotNumber);
    const e = enemyById(id);
    if (!e || !e.alive) continue;
    // the host's count, less our hits on their way to it (shown on the copy as they landed)
    const shown = life - pending.on(id);
    if (shown < e.life - 0.5) {
      e.hitT = 1;
      e.revealOnDamage();
    }
    e.life = shown;
    // (raised, never cleared: a freeze, chill or daze our own hit put on shows at once and the copy's own clock ends it)
    if (flags & 1) e.frozen = Math.max(e.frozen, 0.3);
    if (flags & 2) e.chill = Math.max(e.chill, 0.3);
    if (flags & 4) e.dazed = Math.max(e.dazed, 0.3);
    if (flags & 8) e.burning = Math.max(e.burning, 0.3);
    // (its vines drawn on the copy: the bloom's own game drew them whole, combat/skills/snarebloom.ts)
    if (flags & 16) e.rooted = Math.max(e.rooted, 0.3);
    if (flags & 384) e.hobble({ limp: 0.3, side: flags & 128 ? 1 : -1 });
    if (flags & 512) e.winded = Math.max(e.winded, 0.3);
    if (flags & 96) e.fellToo(flags & 32 ? 1 : -1);
    if (!act) e.action = null;
    else if (!e.action || e.action.name !== act || Math.abs(e.action.t - t) > 0.2) e.action = { name: act, dur, t, events: [], cleanup: null };
  }
  if (unknown) toHost?.({ t: 'foes?', ids: unknown });
  dropGhosts(at);
  let kept = 0;
  for (const e of felled) if (lastSnapshot.get(e.id) === snapshotNumber) felled[kept++] = e;
  felled.length = kept;
}

// --- host ---------------------------------------------------------------------------------------
/**
 * Host: a guest's choice in the run. Its leaving (Bank, Leave the run) is its own game's: that game has banked its
 * spoils (or let them go) and watches, so it's taken whenever the guest is still in the run here, whatever this game
 * held of him meanwhile (a Bank refused here for a guest it showed down or away left the party waiting on him for
 * good). One that comes again (the guest never heard our word of it) is said back again.
 */
export function onGuestControl(p: Player, m: Record<string, unknown>): void {
  if (!G.run || G.mode !== 'run') return;
  if (m.t === 'vote') guestContinues(p);
  else if (m.t === 'bank' || m.t === 'abandon') guestLeaves(p, m.t === 'bank' ? 'banked' : 'dead');
}

/**
 * Host: a guest's Continue at the choice, taken from any guest still in the run here: one this game showed down or
 * away (its own game had him standing at the choice) was dropped with nothing said, and the party waited on him. One
 * that comes again (our snapshots hadn't counted it yet as it was sent) is counted once.
 */
function guestContinues(p: Player): void {
  const r = G.run!;
  if (r.phase !== 'cleared' || p.out) {
    netLog(`slot ${p.slot}'s Continue passed over: ${p.out ? `out (${p.out})` : `the run ${r.phase}`}`);
    return;
  }
  if (r.votes.has(p.slot)) return;
  if (!p.active) netLog(`slot ${p.slot}'s Continue taken, shown ${p.away ? 'away' : 'down'} here`);
  vote(p);
}

/** Host: a guest has left the run on its own game: out here too, or, out already, its word said back again. */
function guestLeaves(p: Player, kind: 'banked' | 'dead'): void {
  const r = G.run!;
  // (a duel's watchers are out as a banked player is, and a Bank has no place in it)
  if (r.phase === 'over' || (r.duel && kind === 'banked')) return;
  // (a watcher of a run it joined under way was never in it: nothing to say back, net/watchJoin.ts)
  if (p.out) { if (!r.duel && p.out !== 'watching') push({ k: 'out', s: p.slot, o: p.out }); return; }
  if (kind === 'banked' && (r.phase !== 'cleared' || !p.active)) {
    netLog(`slot ${p.slot}'s Bank taken in ${r.phase}${p.active ? '' : ` (shown ${p.away ? 'away' : 'down'} here)`}`);
  }
  playerOut(p, kind);
}
