// The foes a Versus wave still has to send, and who of the mob team waits for which (from the owner: "mobs that did not
// appear yet on that wave should have an autopossess option... like boss for example... once they spawn, you will
// possess them"). The game that simulates the run's fight counts what is to come (`foesToCome` in game/run.ts), keeps
// each player's one wish, and as a foe of a wished kind has risen gives it to who waits for it: to the one, or by a
// roll where there are several, weighed by what each has played (musterRoll.ts). It tells the run's group the whole of
// it whenever it changes (`vsq`: what comes, who waits, what each has played, so a game that takes the fight on goes on
// from there), and a roll's winner (`vsr`). A player's wish is `vsw`: a kind, or none. The view: ui/screens/warband.
import { G } from '../state';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { foesToCome } from '../game/run';
import { onMessages } from './messages';
import { foeWorth, LEAST_PLAYED, rolled, type Played } from './musterRoll';
import {
  grantFoe, mobTeam, notYet, playersOfFoes, playsMobs, possessorOf, versusNetNow,
} from './versus';
import type { Enemy } from '../entities/enemy';

/** how often the simulator counts what is to come (s), how often it says it again unasked, how long a roll's news
 *  shows, and how long this player's own press holds over what the simulator last said */
const MUSTER = { every: 0.2, again: 3, news: 5, own: 1 } as const;

/** A player waiting for a kind of foe. */
export interface Waiting { by: string; tag: string; kind: EnemyId }

const state = {
  /** the run this is of (its departure's key): another's starts it afresh */
  key: '',
  coming: new Map<EnemyId, number>(),
  waiting: new Map<string, Waiting>(),
  played: new Map<string, Played>(),
  /** the foes that have risen, as the simulator has seen them (none till it has looked once) */
  risen: null as Set<number> | null,
  /** the foe each player was last counted playing (a new one counts `LEAST_PLAYED` at once) */
  counted: new Map<string, number>(),
  lookedAt: -Infinity,
  saidAt: -Infinity,
  said: '',
  /** this player's own wish, held over the simulator's word for a moment */
  own: null as EnemyId | null,
  ownAt: -Infinity,
  news: '',
  newsAt: -Infinity,
};

/** A lab canary's switches: a wish never answered as its foe rises, and a roll that heeds nothing played. */
export const MUSTER_KEPT = { answers: true, weighs: true };

/** Whether a kind of foe is one a player may possess. */
export const playable = (kind: EnemyId): boolean => {
  const def = ENEMIES[kind];
  return !!def && !def.dummy && !def.broughtBy;
};

function begin(key: string): void {
  state.key = key;
  state.coming.clear();
  state.waiting.clear();
  state.played.clear();
  state.counted.clear();
  state.risen = null;
  state.lookedAt = state.saidAt = state.ownAt = state.newsAt = -Infinity;
  state.said = state.news = '';
  state.own = null;
}

/** This run's, begun afresh where another's was kept. */
function current(): boolean {
  const net = versusNetNow();
  if (!net || G.mode !== 'run') return false;
  // (a key alone could stand for two runs of a lab's; the clock put back with a new run is a new one too)
  if (net.key() !== state.key || G.time < state.lookedAt) begin(net.key());
  return true;
}

// --- what this game's player sees --------------------------------------------------------------------------------
/** The foes the wave still has to send, by kind. */
export const comingFoes = (): ReadonlyMap<EnemyId, number> => state.coming;
/** Who waits for foes of `kind`. */
export const waitingFor = (kind: EnemyId): Waiting[] => [...state.waiting.values()].filter((w) => w.kind === kind);
/** The kind this game's player waits for (null: none). */
export function myWish(): EnemyId | null {
  if (G.time - state.ownAt < MUSTER.own) return state.own;
  return state.waiting.get(versusNetNow()?.self() ?? '')?.kind ?? null;
}
/** The last roll's outcome in words, for a moment ('' none). */
export const rollNews = (): string => (G.time - state.newsAt < MUSTER.news ? state.news : '');

/** This game's player waits for the next foe of `kind` to rise, or no more (null). */
export function wishFor(kind: EnemyId | null): void {
  const net = versusNetNow();
  if (!net || !playsMobs() || !current()) return;
  state.own = kind;
  state.ownAt = G.time;
  if (net.simulates()) wished(net.self(), kind);
  else net.send({ t: 'vsw', k: net.key(), f: kind ?? '' }, net.simulator());
}

// --- the simulator's rulings ------------------------------------------------------------------------------------
function wished(by: string, kind: EnemyId | null): void {
  if (!mobTeam().includes(by)) return;
  if (!kind) state.waiting.delete(by);
  else state.waiting.set(by, { by, tag: versusNetNow()?.tagOf(by) ?? '', kind });
  state.saidAt = -Infinity;
}

/** Each player's time in the foe he plays now, counted by its worth. */
function countPlayed(dt: number): void {
  for (const { by, foe } of playersOfFoes()) {
    const fresh = state.counted.get(by) !== foe.id;
    state.counted.set(by, foe.id);
    const seconds = fresh ? LEAST_PLAYED : dt;
    const before = state.played.get(by) ?? { worth: 0, seconds: 0 };
    const worth = foeWorth(foe.def, foe.hero);
    state.played.set(by, { worth: before.worth + worth * seconds, seconds: before.seconds + seconds });
  }
}

/** Foe `e` has risen: who waits for its kind gets it, by a roll where there are several. */
function risen(e: Enemy): void {
  if (!MUSTER_KEPT.answers || possessorOf(e)) return;
  const waiting = waitingFor(e.type);
  if (!waiting.length) return;
  const played = waiting.map((w) => (MUSTER_KEPT.weighs ? state.played.get(w.by) : undefined));
  const won = waiting[rolled(played, Math.random())];
  state.waiting.delete(won.by);
  grantFoe(won.by, e.id);
  if (waiting.length < 2) return;
  const net = versusNetNow()!;
  heardRoll(e.type, won.by, won.tag, waiting.length);
  net.send({ t: 'vsr', k: net.key(), f: e.type, by: won.by, tag: won.tag, n: waiting.length }, net.group());
}

/** Every frame on the game that simulates the fight (`versusTick`'s callers). */
export function musterTick(): void {
  const net = versusNetNow();
  if (!current() || !net!.simulates() || !mobTeam().length) return;
  const up = state.risen;
  const now = up ?? new Set<number>();
  for (const e of G.enemies) {
    if (now.has(e.id) || notYet(e)) continue;
    now.add(e.id);
    // (the fight just taken on: those standing rose before)
    if (up) risen(e);
  }
  state.risen = now;
  const since = G.time - state.lookedAt;
  if (since < MUSTER.every) return;
  state.lookedAt = G.time;
  countPlayed(Number.isFinite(since) ? Math.min(since, 1) : 0);
  look();
}

/** What is to come counted again, the wishes nothing can answer any more let go, and the group told of a change. */
function look(): void {
  state.coming.clear();
  for (const [kind, count] of foesToCome()) if (playable(kind)) state.coming.set(kind, count);
  const team = mobTeam();
  for (const [by, w] of state.waiting) {
    const rising = G.enemies.some((e) => e.alive && e.type === w.kind && !!notYet(e));
    if (!team.includes(by) || (!rising && !state.coming.get(w.kind))) state.waiting.delete(by);
  }
  const net = versusNetNow()!;
  const c = [...state.coming];
  const w = [...state.waiting.values()].map((one) => [one.by, one.tag, one.kind]);
  const said = JSON.stringify([c, w]);
  if (said === state.said && G.time - state.saidAt < MUSTER.again) return;
  state.said = said;
  state.saidAt = G.time;
  const q = [...state.played].map(([by, p]) => [by, Math.round(p.worth), Math.round(p.seconds)]);
  net.send({ t: 'vsq', k: net.key(), c, w, q }, net.group());
}

// --- what every game hears --------------------------------------------------------------------------------------
function heardRoll(kind: EnemyId, by: string, tag: string, of: number): void {
  const mine = by === versusNetNow()?.self();
  state.news = `${mine ? 'You' : tag || 'Another player'} won the roll for ${ENEMIES[kind].name} (${of} waited)`;
  state.newsAt = G.time;
}

const kindOf = (v: unknown): EnemyId | null =>
  (typeof v === 'string' && Object.hasOwn(ENEMIES, v) && playable(v as EnemyId) ? (v as EnemyId) : null);
const rows = (v: unknown): unknown[][] => (Array.isArray(v) ? v.slice(0, 64).filter(Array.isArray) : []);
const count = (v: unknown, most: number): number =>
  (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(most, v)) : 0);

/** The simulator's whole word of what comes and who waits. */
function heardMuster(m: Record<string, unknown>): void {
  state.coming.clear();
  for (const [kind, n] of rows(m.c)) {
    const id = kindOf(kind);
    if (id) state.coming.set(id, Math.round(count(n, 999)));
  }
  state.waiting.clear();
  for (const [by, tag, kind] of rows(m.w)) {
    const id = kindOf(kind);
    if (id) state.waiting.set(String(by), { by: String(by), tag: String(tag).slice(0, 32), kind: id });
  }
  for (const [by, worth, seconds] of rows(m.q)) {
    state.played.set(String(by), { worth: count(worth, 1e7), seconds: count(seconds, 1e6) });
  }
}

onMessages(['vsw', 'vsq', 'vsr'], (m, from) => {
  const net = versusNetNow();
  if (!net || m.k !== net.key() || !current()) return;
  if (m.t === 'vsw') {
    if (net.simulates()) wished(from, kindOf(m.f));
    return;
  }
  if (from !== net.simulator() || net.simulates()) return;
  if (m.t === 'vsq') heardMuster(m);
  else {
    const kind = kindOf(m.f);
    if (kind) heardRoll(kind, String(m.by), typeof m.tag === 'string' ? m.tag.slice(0, 32) : '', Math.round(count(m.n, 64)));
  }
});
