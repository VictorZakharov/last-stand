// Run controller: waves, scoring, loot rolls and the per-wave
// "bank your loot or push on" decision. Dying forfeits the unbanked bag.
// Co-op: the host's game runs all of this for the party and the guests follow its reports
// (net/sync). Each player keeps a bag of their own. After a wave everyone decides: Bank leaves
// the run at once, and the next wave starts once all who stay chose Continue. A player at 0
// health goes down until a teammate raises them (or they bleed out); with nobody left standing
// the run is lost for everyone still in it.
import { Vec3 } from '../engine/api/index.ts';
import { readyNextBoss, sculptNextBoss } from './bossReady';
import { foeWarm } from './warmup';
import { G } from '../state';
import { RUN, COOP, partyScale } from '../data/balance';
import { WAVES, LOOT } from '../data/waves';
import { ENEMIES, HERO, SCALING } from '../data/enemies';
import { BIOMES, bossOfWave, isBossWave } from '../data/biomes';
import { customGroups, customPool, WAR_TABLE } from '../data/warTable';
import { boardOfRun, challengeOf, challengeRules, customSub, customTerms, trainingLabel, trialOf } from './warTable';
import { CHALLENGES, waveLimitOf } from '../data/challenges';
import { TRIAL, TRIALS } from '../data/trials';
import { recordTrial, type TrialResult } from './trials';
import { spawnEnemy } from '../entities/spawner';
import { inObstacle, resolveWorld } from '../world/collision';
import { clearEnemies, forgetFrustum, RISE_TIME } from '../entities/enemy';
import { forgetFields } from '../world/navigation';
import { clearProjectiles } from '../combat/projectiles';
import { clearBurns } from '../combat/burn';
import { clearEffects } from '../fx/effects';
import { clearLights } from '../fx/lights';
import { particles, col } from '../fx/particles';

import { rollDrop, rarityOf, rarityIndex } from '../loot/items';
import { pr499WaveReward } from '../loot/pr499Gear'; // PR 499's test gear: to remove, unbind these lines only
import { bankItems, keepUnstored, saveProfile } from '../loot/profile';
import { SPOILS_UNSTORED } from '../loot/unstored';
import { recordRunEnd } from './chronicle';
import { bossDropsOf, bossDropsOwed, owedCame, owedForgot, rewardOwed, takeOwed, type LootKind } from './owedSpoils';
import { clearFloaters, floatText } from '../ui/floaters';
import { sfx } from '../core/audio';
import { schedule, clearTimers } from '../core/timers';
import { on, emit } from '../events';
import { fight, isCoop, fightGuest, fightHost, nearestPlayer, readying } from '../net/role';
import { raises } from './revive';
import { creditRaise, resetMine } from './stats';
import { duelFall, enterDuel, leaveDuel, newDuel, updateDuel, type DuelSetup, type DuelState } from './duel';
import { standAllies } from './friendlyFire';
import { rand, randInt, shuffle, weighted } from '../util';
import type { EnemyId } from '../data/enemies';
import type { Enemy } from '../entities/enemy';
import { aleBoost, aleRunBegins, aleRunEnds } from './aleBoost';
import { BREWS } from '../data/tavern';
import type { Player } from '../entities/player';
import type { EnemyDef, Item, TrainingOpts } from '../types';
import { fairTrainingOpts } from '../types';
import type { Portal } from '../world/props';
import { onMessages } from '../net/messages';
import { versusLootBonus } from '../net/versus';

interface SpawnUnit { type: EnemyId; hero: boolean; guard?: boolean; at?: [number, number] }
const pendingUnits = new Set<SpawnUnit>();

/** Retarget enemies still queued or waiting between a gate pulse and their rise. */
export function remapWaveSpawns(map: (type: EnemyId) => EnemyId): void {
  const r = G.run;
  if (!r) return;
  for (const group of r.queue) for (const unit of group) unit.type = map(unit.type);
  for (const unit of r.boss ?? []) unit.type = map(unit.type);
  for (const unit of pendingUnits) unit.type = map(unit.type);
}

/** The foes the wave still has to send, by kind: those queued or on their way by a gate, its boss among them, and
 *  before it begins the boss it will bring (its foes are drawn as it starts). */
export function foesToCome(): Map<EnemyId, number> {
  const r = G.run, out = new Map<EnemyId, number>();
  if (!r || r.duel) return out;
  const add = (units: Iterable<SpawnUnit>): void => {
    for (const u of units) out.set(u.type, (out.get(u.type) ?? 0) + 1);
  };
  if (r.phase === 'countdown') add(bossOf(r.wave) ?? []);
  if (r.phase !== 'fighting') return out;
  for (const group of r.queue) add(group);
  add(r.boss ?? []);
  add(pendingUnits);
  return out;
}

/** The party's run: counting down to a wave, fighting it, deciding after it, or over for everyone. */
export type RunPhase = 'countdown' | 'fighting' | 'cleared' | 'over';

export interface RunState {
  /** Rehearsal only: harmless foes, no rewards or saved records. */
  training: boolean;
  /** the ghost's options for a training round (the host's in a party): whether the shades fight back, no
   *  cooldowns, infinite energy */
  topts: TrainingOpts;
  /** the run held while the host picks the training dead's rise or restart: nobody bleeds out meanwhile */
  trainingHold: boolean;
  /** a duel, hero against hero (game/duel.ts): no waves, no foes, nothing won or saved; its turns are its own */
  duel: DuelState | null;
  wave: number;
  phase: RunPhase;
  /** countdown seconds left (phase 'countdown') */
  timer: number;
  /** the countdown held for guests still readying the run (the host's; a guest's from its reports) */
  held: boolean;
  waveTime: number;
  /** the local player's unbanked spoils */
  bag: Item[];
  score: number;
  multiplier: number;
  multKills: number;
  multTimer: number;
  kills: number;
  queue: SpawnUnit[][];
  nextGroupT: number;
  /** the packs of foes each gate has sent this wave (by the arena's portals), and how many foes have come */
  packs: number[];
  dealt: number;
  /** the wave's boss while it is still to come (an encounter's main boss and its guards), and the seconds it comes in
   *  once the wave's first group has come */
  boss: SpawnUnit[] | null;
  bossT: number;
  pending: number;
  remaining: number;
  /** players in the run as the wave started (it sizes the wave), and who chose Continue after it */
  party: number;
  votes: Set<number>;
  /** the local player's Continue on its way: a guest's to the host until its snapshots count it (net/sync.ts), or
   *  held while the next wave's boss readies (main.ts); its button shows a spinner meanwhile (null: none) */
  sending: 'host' | 'boss' | null;
  /** the local player's summary has been shown (the lobby waits for it to be closed) */
  summarized: boolean;
  /** the local player's summary was shown with the run going on for others: it goes with the run's end
   *  (main.ts `checkRunOver`) */
  watched: boolean;
  /** the wave it started at (the house of records' most waves in a run) */
  first: number;
  /** game time at the start, and whether the run's time and kills went into the records yet */
  started: number;
  tallied: boolean;
  /** a timed mode's clock (s, data/trials.ts): the time fought so far, the host's told to guests with the run */
  clock: number;
  /** a timed mode at its end: its time, and whether it was won (the gauntlet's last wave cleared); the run held, its
   *  result shown, till the host begins it again or leaves */
  trialEnd: { t: number; won: boolean } | null;
}

export interface RunSummary {
  training?: boolean;
  /** a training fall with a way back: Revive and Restart buttons instead of the summary's alone */
  fall?: boolean;
  outcome: 'dead' | 'banked'; wave: number; score: number; kills: number; bag: Item[];
  /** New spoils in each store and the total lower-ranked gear discarded. */
  bank?: ReturnType<typeof bankItems>;
  note?: string;
  /** shown with the run still going on for others (co-op): its button watches them */
  watch?: boolean;
  /** a timed mode's end (game/trials.ts): its time and record, whether this game may begin it again (the host's), and
   *  whether it may leave on its own (the host's, or every game's where our server runs the fight) */
  trial?: TrialResult & { host: boolean; free: boolean };
}

/** UI callbacks the run controller drives. */
export interface RunUI {
  intro?(announce: () => void): boolean;
  banner(title: string, sub?: string): void;
  showDecision(): void;
  hideDecision(): void;
  resetDecision(): void;
  showSummary(s: RunSummary): void;
  hideSummary(): void;
}

/** What the host reports to co-op guests as the run goes (set by net/sync; no-ops solo). */
export const runHooks = {
  banner(_title: string, _sub: string): void {},
  cleared(): void {},
  nextWave(): void {},
  /** `kind`: a wave's reward, won as the wave before was cleared, is never the spoils of the wave under way */
  loot(_p: Player, _item: Item, _kind: LootKind = 'find'): void {},
  out(_p: Player, _kind: 'banked' | 'dead'): void {},
  /** the name of the local hero's bank of this run, where a server gives the run one (a Patch room): credited once,
   *  however often it's tried (none: the run is this game's own to bank) */
  bankId(): string | undefined { return undefined; },
  voted(_p: Player): void {},
  down(_p: Player): void {},
  /** `waveEnd`: up by himself as the wave was won, what that wave gave him left behind */
  raised(_p: Player, _waveEnd = false): void {},
  over(): void {},
  /** a timed mode over on the host: its time, and whether it was won */
  trial(_t: number, _won: boolean, _wave: number, _kills: number): void {},
};

let ui: RunUI;

export function initRun(uiHooks: RunUI): void {
  ui = uiHooks;
  on('enemyKilled', onEnemyKilled);
  on('playerDied', onPlayerDied);
  on('waveStarted', owedForgot);
  // (a boss's phase begun, on every game: its banner, by its name, where its phase has a line: entities/bossKit.ts)
  on('bossPhase', (boss, phase) => {
    const line = boss.def.bossKit?.phases[phase]?.banner;
    if (line) ui.banner(boss.name, line);
  });
  on('bossCall', (boss, line) => ui.banner(boss.name, line));
}

function cleanupWorld(): void {
  pendingUnits.clear();
  ui.resetDecision();
  clearEnemies();
  clearProjectiles();
  clearBurns();
  clearEffects();
  clearLights();
  clearFloaters();
  if (!import.meta.env?.FIGHT_SERVER) particles.clear();
  clearTimers();
  forgetFields();
  forgetFrustum();
  // (the canopy a boss closed over the battleground open again: the Rootmother's second phase)
  G.arena.setShade(0, true);
}

/** Start at `wave`: banked waves in the arena, reached waves in Training grounds.
 *  A co-op guest starts its side of the host's run the same way, and then follows it. */
/** `watching`: a run joined under way, watched from its start (net/watchJoin.ts): no records, no ale, its hero out. */
export function startRun(wave = 1, training = false, duel: DuelSetup | null = null, watching = false, topts: TrainingOpts = fairTrainingOpts()): void {
  cleanupWorld();
  resetMine();
  if (duel) {
    G.run = { ...blankRun(1, false), duel: newDuel(duel), phase: 'fighting' };
    // (its heroes as the duel has them, with or without their gear's worth, made whole where its first round has them)
    enterDuel(G.run.duel!);
    G.arena.setCalm(0);
    return;
  }
  // (the tavern's ale drunk before it fortifies the local hero for this run, not a training round's, and he's told so)
  if (!training && !watching) aleRunBegins();
  const beer = BREWS[aleBoost.brew];
  if (aleBoost.waves > 0 && G.player && !watching) schedule(1.2, () => floatText(G.player.pos.x, 2.6, G.player.pos.z, `${beer.def.name}: ${beer.gives} for ${aleBoost.waves} waves`, 'info', beer.def.icon.color));
  for (const p of G.players) {
    if (p.local) p.recomputeStats(G.profile.equipped);
    p.reset();
  }
  // A portal can follow a visit to the table. Its real run always has the normal Bank and Continue choices.
  G.run = blankRun(wave, training, training ? topts : fairTrainingOpts());
  // (a challenge's weak start: each game's own hero begins at its share of his Health, data/challenges.ts)
  const startLife = challengeRules()?.startLife;
  if (startLife) for (const p of G.players) if (p.local) p.life = p.stats.maxLife * startLife;
  waveBegins(0);
  owedForgot();
  // (a run begun on a boss wave: its boss readied over the countdown, its spawn held till then)
  void readyNextBoss(wave);
  if (watching) {
    watchFromStart(G.run);
    return;
  }
  if (!training) {
    G.profile.records.runs++;
    rememberReached();
  }
  G.arena.setCalm(0);
  // Give the player the full wave announcement after a first visit, including a boss's warning.
  const announce = () => announceStart(wave, training);
  if (training || !ui.intro?.(announce)) announce();
}

function announceStart(wave: number, training: boolean): void {
  const biome = BIOMES[G.arena.biome];
  const trial = trialOf();
  const challenge = challengeOf();
  if (trial) ui.banner(trialTitle(), trial === 'survival' ? 'Hold out as long as you can · The clock is on'
    : `${challenge ? CHALLENGES[challenge].line : TRIALS.gauntlet.line} · The clock is on`);
  else ui.banner(`${training ? `${trainingLabel()} · ` : ''}Wave ${wave}`, training
    ? trainingSub()
    : bossOfWave(G.arena.biome, wave)?.banner ?? `${biome.title} · Survive the onslaught`);
}

/** A timed mode's banner title for the wave or level it's on: "Survival · Level 3", "Gauntlet · Wave 2 of 10",
 *  "Giant Foes · Wave 2 of 10". */
export function trialTitle(): string {
  const r = G.run!, trial = trialOf(), challenge = challengeOf();
  const name = challenge ? CHALLENGES[challenge].name : 'Gauntlet';
  return trial === 'survival' ? `Survival · Level ${r.wave}` : `${name} · ${r.wave}/${TRIAL.gauntlet.waves}`;
}

/** The local hero out of a run joined under way, unseen, watching the others (`game/spectate.ts`); as if his summary
 *  had been read, so the run's end takes him back to the village with them (`checkRunOver` in main.ts). */
function watchFromStart(r: RunState): void {
  G.player.out = 'watching';
  G.player.show(false);
  r.summarized = true;
  r.watched = true;
  G.arena.setCalm(0);
  ui.banner(`Spectating · Wave ${r.wave}`, `${BIOMES[G.arena.biome].title} · Your party fights on`);
}

/** A training wave's banner line: nothing at stake but the wave (a custom battle's knobs before it). */
export const trainingSub = (): string => customSub('No loot or score');

/** A run at its start. */
const blankRun = (wave: number, training: boolean, topts: TrainingOpts = fairTrainingOpts()): RunState => ({
  training, topts, trainingHold: false, duel: null, wave, phase: 'countdown', timer: RUN.countdown, held: false, waveTime: 0,
  bag: [], score: 0, multiplier: 1, multKills: 0, multTimer: 0, kills: 0,
  queue: [], nextGroupT: 0, packs: [], dealt: 0, boss: null, bossT: 0,
  pending: 0, remaining: 0, party: 1, votes: new Set(), sending: null, summarized: false, watched: false,
  started: G.time, tallied: false, first: wave, clock: 0, trialEnd: null,
});

export function abandonRun(): void {
  const r = G.run;
  if (!r) return;
  // abandoned from the pause menu: its time and kills still count (a duel's never: nothing of it is saved)
  if (!r.training && !r.duel && !r.tallied) { tally(r); saveProfile(G.profile); }
  if (r.duel) leaveDuel();
  G.run = null;
  for (const p of G.players) p.stopChannel();
  cleanupWorld();
}

/** The run's time and kills go into the records, once, however it ends for the local player. */
function tally(r: RunState): void {
  r.tallied = true;
  if (r.training) return;
  const rec = G.profile.records;
  rec.kills = (rec.kills ?? 0) + r.kills;
  rec.time = Math.round((rec.time ?? 0) + G.time - r.started);
}

/** Save a wave as soon as it is attempted, including a wave the player dies on. Never in training. */
function rememberReached(): void {
  const r = G.run!;
  if (r.training || !G.player.active) return;
  const reached = G.profile.records.bestReached;
  reached[G.arena.biome] = Math.max(reached[G.arena.biome] ?? 0, r.wave);
  saveProfile(G.profile);
}

/** The players still in the run (standing or downed). */
const inRun = (): Player[] => G.players.filter((p) => p.inRun);

const groupInterval = (): number => trialOf() ? TRIAL.wave.groupInterval : WAVES.groupInterval;

/** The wave's foes but its boss (`bossOf`), in groups: a custom battle's (the war table's, game/warTable.ts) of the
 *  kinds it chose, more or fewer of them in more or fewer groups, champions more or less often. */
function buildWave(w: number): SpawnUnit[][] {
  const r = G.run!;
  const custom = customTerms(), terms = trialOf() ? TRIAL.wave : custom;
  const pool = custom ? customPool(G.arena.biome, w, custom.kinds) : BIOMES[G.arena.biome].pool(w);
  // a party meets more foes (and more life on each: `spawnGroup`)
  let budget = WAVES.budget(w) * partyScale(r.party).foes * (terms?.foes ?? 1);
  const heroChance = Math.min(custom ? WAR_TABLE.championsMost : 1, WAVES.heroChance(w) * (terms?.champions ?? 1));
  const units: SpawnUnit[] = [];
  if (isBossWave(w) && custom?.boss !== false && trialOf() !== 'survival') budget *= 0.55;
  while (budget > 0) {
    const type = weighted(pool);
    budget -= ENEMIES[type].cost;
    // heavies (slammers) become heroes more often
    units.push({ type, hero: Math.random() < heroChance * (ENEMIES[type].ai === 'slam' ? 0.5 : 0.25) });
  }
  // split into groups
  const groups = custom ? customGroups(w, custom.foes) : WAVES.groups(w);
  const out: SpawnUnit[][] = Array.from({ length: groups }, () => []);
  units.forEach((u, i) => out[i % groups].push(u));
  return out.filter((g) => g.length);
}

/** The wave's boss, on a boss wave (data/biomes.ts `bossOfWave`): its twin where one rises with it, and its guards where
 *  it comes as an encounter. */
function bossOf(w: number): SpawnUnit[] | null {
  // (survival has no bosses: its foes come on and on)
  const boss = customTerms()?.boss === false || trialOf() === 'survival' ? null : bossOfWave(G.arena.biome, w);
  if (!boss) return null;
  const twin = boss.twin ? [{ type: boss.twin, hero: false }] : [];
  const guards = Array.from({ length: boss.guards?.count ?? 0 }, (_, i) => ({ type: boss.guards!.id, hero: false, guard: true, at: boss.guards!.at?.[i] }));
  return [{ type: boss.id, hero: false }, ...twin, ...guards];
}

function startWave(): void {
  const r = G.run!;
  r.phase = 'fighting';
  r.waveTime = 0;
  r.party = Math.max(1, inRun().length);
  r.queue = buildWave(r.wave);
  r.nextGroupT = 0;
  r.boss = bossOf(r.wave);
  r.bossT = 0;
  r.packs = G.arena.portals.map(() => 0);
  r.dealt = 0;
  sfx.waveStart();
  emit('waveStarted', r.wave);
}

/** how many spots a foe's rise is drawn from before it takes the last, pushed out of what it's in */
const RISE_TRIES = 8;

/**
 * Where a foe of `radius` rises by `portal`: 0.5 to 3.5 m into the arena and up to 3 m to either side of the gate's
 * middle, a boss 2 m further in and in the middle (it's nearly as wide as the gate), drawn again while the spot is in
 * a prop: risen inside one, it was shoved out in a frame as it first moved (by the Thornwood's west gate, out of a
 * log, and pushed out of one of the log's circles a foe can land in the next).
 */
function riseSpot(portal: Portal, radius: number, boss: boolean): Vec3 {
  const side = new Vec3(-portal.dir.z, 0, portal.dir.x);
  const pos = new Vec3();
  for (let i = 0; i < RISE_TRIES; i++) {
    pos.copy(portal.pos)
      .addScaledVector(portal.dir, rand(0.5, 3.5) + (boss ? 2 : 0))
      .addScaledVector(side, boss ? 0 : rand(-3, 3));
    if (!inObstacle(pos, radius)) break;
  }
  resolveWorld(pos, radius);
  return pos;
}

/** the seconds between two foes of a group coming */
const SPAWN_GAP = 0.09;

/**
 * How long a foe of `def` rising at `pos` in wave `w` takes to come within its reach of the nearest player (s): its
 * rise, then a straight walk at its wave's pace (each foe's own is a few percent either way, and a prop in the way
 * makes a walk longer).
 */
function reachIn(def: EnemyDef, pos: Vec3, w: number): number {
  const p = nearestPlayer(pos.x, pos.z);
  if (!p) return RISE_TIME;
  const walk = Math.max(0, Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) - def.range - p.radius);
  return RISE_TIME + walk / (def.speed * SCALING.speed(w));
}

/**
 * When the boss comes after the wave's first group came (s): as that group's foes would reach the players on
 * average (`reaches`, each from the group's coming), give or take `bossJitter`, never before the last of them is up
 * (`risen`).
 */
function bossAt(reaches: number[], risen: number): number {
  const mean = reaches.reduce((sum, t) => sum + t, 0) / reaches.length;
  return Math.max(risen, mean + rand(-WAVES.bossJitter, WAVES.bossJitter));
}

/** `count` foes cut at random into `packs` packs of one foe at least: each pack's size. */
function packSizes(count: number, packs: number): number[] {
  const cuts = shuffle(Array.from({ length: count - 1 }, (_, i) => i + 1)).slice(0, packs - 1).sort((a, b) => a - b);
  return [...cuts, count].map((cut, i, all) => cut - (i ? all[i - 1] : 0));
}

/** `count` gates for a group: those the wave has sent fewest packs by first, at random among equals. */
function gatesFor(r: RunState, count: number): number[] {
  const order = shuffle(G.arena.portals.map((_, i) => i));
  return order.sort((a, b) => r.packs[a] - r.packs[b]).slice(0, count);
}

/**
 * A group comes by a gate whole, or split over two, three or four, at random, in packs of random sizes, each pack
 * rising at its gate as the others do; the gates the wave has used least first, so none stands idle for a wave
 * (picked at random, two a group, often one twice, two or three were; dealt round all four one foe a gate, every group
 * came alike). The boss comes by any gate: a twin beside it (3.5 m either side of the gate's middle: their chain
 * holds them within reach of each other), an encounter's bosses each by a gate of its own, a guard with a spot of its
 * own (`BossRung.guards.at`) rising there.
 */
function spawnGroup(group: SpawnUnit[]): void {
  const portals = G.arena.portals;
  const r = G.run!;
  // (the wave's first group sets the boss's time)
  const first = r.dealt === 0 && r.boss !== null;
  const bosses = group.every((u) => !!ENEMIES[u.type].boss);
  // (a pair sharing a life rises abreast by one gate; an encounter's bosses each by a gate of their own)
  const pair = bosses && group.some((u) => ENEMIES[u.type].shares);
  const sizes = bosses ? (pair ? [group.length] : group.map(() => 1)) : packSizes(group.length, randInt(1, Math.min(portals.length, group.length)));
  const gates = bosses
    ? (pair ? [randInt(0, portals.length - 1)] : shuffle(portals.map((_, i) => i)).slice(0, group.length))
    : gatesFor(r, sizes.length);
  const reaches: number[] = [];
  const party = partyScale(r.party);
  r.pending += group.length;
  let next = 0;
  sizes.forEach((size, pack) => {
    const portal = portals[gates[pack]];
    r.packs[gates[pack]]++;
    for (let j = 0; j < size; j++) {
      const u = group[next++];
      const def = ENEMIES[u.type];
      portal.pulse();
      // (an encounter's guard rises at its rung's spot for it, where it has one: rising at a gate, it came anywhere; a
      // boss that comes on in the arena's middle grows up out of it: the Rootmother)
      const pos = u.at ? new Vec3(u.at[0], 0, u.at[1])
        : def.bossKit?.comes === 'middle' ? new Vec3(0, 0, 0)
        : riseSpot(portal, def.radius * (u.hero ? HERO.scale : 1), !!def.boss);
      if (pair) {
        // (the twins abreast, rising together)
        pos.addScaledVector(new Vec3(-portal.dir.z, 0, portal.dir.x), (j ? 1 : -1) * 3.5);
        resolveWorld(pos, def.radius);
      }
      if (first) reaches.push(j * SPAWN_GAP + reachIn(def, pos, r.wave));
      pendingUnits.add(u);
      schedule(bosses ? 0 : j * SPAWN_GAP, () => {
        pendingUnits.delete(u);
        r.pending--;
        if (G.run === r && r.phase === 'fighting') spawnEnemy(u.type, pos, { wave: r.wave, hero: u.hero, guard: u.guard, lifeMult: def.boss ? party.boss : party.life });
      });
    }
  });
  r.dealt += group.length;
  if (first) r.bossT = bossAt(reaches, (Math.max(...sizes) - 1) * SPAWN_GAP + RISE_TIME);
}

/** The host's (or solo) run: a guest's follows the host's reports instead. */
export function updateRun(dt: number): void {
  const r = G.run;
  // (a duel has turns of its own, on every game: game/duel.ts)
  if (r?.duel) { updateDuel(dt); return; }
  // (each game's own hero's hits on his partners, every game alike: game/friendlyFire.ts)
  standAllies();
  if (!r || fightGuest()) return;
  // (a timed mode over: nothing comes, nothing runs, till the host begins it again or leaves)
  if (r.trialEnd) return;
  // multiplier decays without kills
  if (r.multiplier > 1) {
    r.multTimer += dt;
    if (r.multTimer > RUN.multiplierDecay) { r.multiplier--; r.multTimer = 0; r.multKills = 0; }
  }
  if (r.phase !== 'over') updateDowned(dt);
  if (r.trialEnd) return;

  if (r.phase === 'countdown') {
    // (held while a guest readies the run: its device may take long over the fight's programs, and the wave came
    // without it; never longer than `COOP.waitForGuests`)
    r.held = fightHost() && readying.guests.length > 0 && G.time - r.started < COOP.waitForGuests;
    if (!r.held) r.timer -= dt;
    if (r.timer <= 0) startWave();
  } else if (r.phase === 'fighting') {
    r.waveTime += dt;
    if (trialOf()) r.clock += dt;
    if (trialOf() === 'survival') surviveOn(r);
    // (a challenge's time limit: the wave not cleared in its time ends the run, data/challenges.ts `waveLimitOf`)
    const limit = waveLimitOf(challengeRules(), r.wave, !!bossOfWave(G.arena.biome, r.wave));
    if (limit !== null && r.waveTime > limit) { endTrial(false); return; }
    const alive = G.enemies.filter((e) => e.alive && !e.ally).length;
    r.nextGroupT -= dt;
    if (r.queue.length && (r.nextGroupT <= 0 || alive === 0) && alive < WAVES.maxAlive(r.wave, partyScale(r.party).alive)) {
      spawnGroup(r.queue.shift()!);
      r.nextGroupT = groupInterval();
    }
    // the boss once the wave's first group has come, at its time (`bossAt`), or at once when the rest of the wave has
    // all come and none of it stands
    if (r.boss && r.dealt > 0 && r.boss.every((unit) => foeWarm(unit.type))) {
      r.bossT -= dt;
      if (r.bossT <= 0 || (!r.queue.length && alive + r.pending === 0)) { spawnGroup(r.boss); r.boss = null; }
    }
    r.remaining = alive + r.pending + r.queue.reduce((n, g) => n + g.length, 0) + (r.boss?.length ?? 0);
    if (r.remaining === 0) waveCleared();
  } else if (r.phase === 'cleared') {
    // on to the next wave once everyone still in the run chose to (a partner leaving counts too); a partner down
    // between waves holds it until he's raised and chooses, or bleeds out (counted only standing, he was passed
    // over, from play: "when player is res'ed between waves... next wave automatically starts, it should not")
    const staying = G.players.filter((q) => q.inRun);
    // (a timed mode's next wave comes by itself after a short rest, the clock stopped meanwhile)
    if (trialOf()) { r.timer -= dt; if (r.timer <= 0) nextWave(); return; }
    if (staying.length && staying.every((q) => r.votes.has(q.slot))) nextWave();
  }
}

/** Survival's foes kept coming (game/run.ts `updateRun`, the host's): its level up with the clock, every
 *  `TRIAL.survival.every` s (said to the party), and the next wave's foes queued as the last of these have come. */
function surviveOn(r: RunState): void {
  const level = 1 + Math.floor(r.clock / TRIAL.survival.every);
  if (level > r.wave) {
    r.wave = level;
    const sub = 'Stronger foes are coming';
    ui.banner(trialTitle(), sub);
    runHooks.banner(trialTitle(), sub);
  }
  if (!r.queue.length && !r.boss) r.queue = buildWave(r.wave);
}

/** Downed players bleed out, unless a teammate stands by them raising them (holding the revive key, pointed at them
 *  as it went down: game/revive.ts): while one does, their clock stops, and each helper speeds the raise (two
 *  raise twice as fast). (The guests are told each one's clock and
 *  revive in the snapshots.) */
function updateDowned(dt: number): void {
  // (down between waves with no partner left standing to raise him, the wave won: he gets up, as at its end)
  const between = G.run!.phase === 'cleared' && !G.players.some((q) => q.active);
  // (nobody left standing in training, the wave still on: the dead choose their rise or restart instead, and
  // nobody bleeds out while the choice stands)
  if (G.run!.training && G.run!.phase !== 'cleared' && !G.players.some((q) => q.active)
    && G.players.some((q) => q.inRun)) {
    holdTrainingFall();
    return;
  }
  if (G.run!.trainingHold) return;
  for (const p of G.players) {
    if (!p.downed || !p.inRun) continue;
    // (a timed mode's fallen stay down till raised: the party's clock runs on while one stands)
    if (p.bleed <= 0 && !trialOf()) { playerOut(p, 'dead'); continue; }
    if (between) { upAtWaveEnd(p, false); continue; }
    const helpers = G.players.filter((q) => raises(q, p)).length;
    if (helpers === 0) p.bleed = Math.max(0, p.bleed - dt);
    p.revive = helpers > 0 ? p.revive + (helpers * dt) / COOP.reviveTime : Math.max(0, p.revive - dt / COOP.reviveTime);
    if (p.revive >= 1) {
      p.raise();
      creditRaise(p);
      floatText(p.pos.x, 2.6, p.pos.z, 'Revived', 'info', '#ffe6a0');
      runHooks.raised(p);
      // (raised between waves: his choice is his to make now)
      if (p.local) refreshDecision();
    }
  }
}

/**
 * A hero still down with time on his clock as the wave is won gets up by himself, with what a partner's raise gives
 * him, and his choice his own. One whose clock ran out stays fallen (from play: "when wave completed, it should auto
 * revive you if no one revived... if timer is left"; before, every hero down as the wave ended fell for good and lost
 * his bag). `forfeit`: he lay down through the wave's end, so that wave gives him nothing, neither its reward nor what
 * he found in it before he fell (from review: "Should not be awarded gear for this last wave where they fell"); his
 * spoils of the waves before are kept. Down between waves with every partner gone, his spoils were won standing.
 */
function upAtWaveEnd(p: Player, forfeit: boolean): void {
  p.raise();
  floatText(p.pos.x, 2.6, p.pos.z, 'Revived', 'info', '#ffe6a0');
  runHooks.raised(p, forfeit);
  if (p.local && forfeit) forfeitWave();
  if (p.local) refreshDecision();
}

/** the local hero's bag as this wave began (`startNextWave`, `startRun`): what he gained after it is the wave's */
let bagAtWave = 0;
/** what he left behind as this wave was won, and how much of its reward is in his bag: a wave its server takes back
 *  (`turnBackTo`) gives the one again, and counts the other as that wave's still */
let leftBehind: Item[] = [], wonAtEnd = 0;
/** whether he lay down through this wave's end, which then gives him nothing */
let forfeited = false;

function waveBegins(bag: number): void {
  bagAtWave = bag;
  leftBehind = [];
  wonAtEnd = 0;
  forfeited = false;
}

/** The local hero's finds of this wave left behind, his bag as it was when the wave began (each game its own hero's). */
export function forfeitWave(): void {
  const r = G.run;
  forfeited = true;
  if (!r || r.bag.length <= bagAtWave) return;
  leftBehind = r.bag.splice(bagAtWave);
  emit('lootGained');
}

function waveCleared(): void {
  const r = G.run!;
  // (the gauntlet's last wave cleared: its time is set)
  if (trialOf() === 'gauntlet' && r.wave >= TRIAL.gauntlet.waves) { endTrial(true); return; }
  r.phase = 'cleared';
  r.timer = TRIAL.between;
  r.votes.clear();
  // the wave's reward goes to those standing as it's won, never to one who gets up after it
  const standing = G.players.filter((p) => p.active);
  // down as the wave ends: up again with time left on his clock, the wave's spoils left behind; fallen for good without
  for (const p of G.players) if (p.downed && p.inRun) {
    if (p.bleed > 0 || trialOf()) upAtWaveEnd(p, true);
    else playerOut(p, 'dead');
  }
  // the wave's reward, counted in one by one, for everyone still standing
  const n = r.training ? 0 : LOOT.waveRewards(r.wave);
  for (const p of standing) {
    for (let i = 0; i < n; i++) schedule(0.25 + i * 0.16, () => {
      if (!(G.run === r && p.active)) return;
      const pr499 = pr499WaveReward(i, p.cls, r.wave); // PR 499's test gear
      giveLoot(p, pr499 ?? rollDrop(p.cls, r.wave, LOOT.waveRewardBonus(r.wave)), 'reward');
    });
  }
  G.arena.setCalm(1);
  runHooks.cleared();
  showCleared();
  emit('waveCleared', r.wave);
}

/** The wave won, on a game that follows another's fight: its reward is on its way to a hero who stood as it ended. */
export function waveWonHere(): void {
  const r = G.run!;
  if (!r.training && G.player.active && !forfeited) rewardOwed(r.wave);
}

/** A boss felled, on a game that follows another's fight: its drops are on their way to a hero standing. */
export function bossFelledHere(foe: Enemy): void {
  const r = G.run!;
  if (!r.training && !foe.training && foe.boss && G.player.active) bossDropsOwed(foe, r.wave);
}

/**
 * The local hero given what the game that simulated the fight never will, as it has gone (net/fightTakeover.ts): the
 * rest of a boss's drops and of a won wave's reward, rolled here as they were to be there. Counted in one by one as
 * ever, or `atOnce`, the run over with it.
 */
export function payOwed(atOnce = false): void {
  const r = G.run;
  const { boss, reward } = takeOwed();
  if (!r || r.training || !G.player.active) return;
  const { cls } = G.player;
  const gifts = [
    ...Array.from({ length: boss.left }, () => () => gainLoot(rollDrop(cls, boss.wave + 1, BOSS_BONUS), 'boss')),
    ...Array.from({ length: reward.left }, () => () =>
      gainLoot(rollDrop(cls, reward.wave, LOOT.waveRewardBonus(reward.wave)), 'reward')),
  ];
  gifts.forEach((give, i) => {
    if (atOnce) give();
    else schedule(0.25 + i * 0.16, () => { if (G.run === r && G.player.active) give(); });
  });
}

/** The wave's end here: the records, and the choice for a player still in. */
export function showCleared(): void {
  const r = G.run!;
  const rec = G.profile.records;
  if (!r.training) {
    if (G.player.active) rec.bestWave = Math.max(rec.bestWave, r.wave);
    saveProfile(G.profile);
  }
  sfx.waveClear();
  // (a timed mode's next wave comes by itself: no choice)
  if (trialOf()) { ui.banner(`Wave ${r.wave} Cleared`, `Wave ${r.wave + 1} of ${TRIAL.gauntlet.waves} next · The clock waits`); return; }
  sculptNextBoss(r.wave + 1);
  // a player still in gets the choice, which grows out of the wave badge and says it all
  if (G.player.active) ui.showDecision();
  else ui.banner(`Wave ${r.wave} Cleared`);
}

/** The local player chose Continue: the next wave starts once everyone still in has. */
export function continueRun(): void {
  const r = G.run;
  if (!r || r.phase !== 'cleared' || !G.player.active || r.votes.has(G.player.slot)) return;
  vote(G.player);
}

/** The choice after a wave drawn again for the local player, where it shows (a Continue sent, counted or given up). */
export function refreshDecision(): void {
  if (G.run?.phase === 'cleared' && !trialOf() && G.player.active) ui.showDecision();
}

/** The run put back to the turn its server has it at, that turn's rewards and records given here already (net/sync.ts). */
export function turnBackTo(phase: RunState['phase']): void {
  const r = G.run!;
  if (phase === 'fighting' && r.phase === 'cleared') {
    r.bag.push(...leftBehind);
    waveBegins(bagAtWave - wonAtEnd);
    emit('lootGained');
  }
  r.phase = phase;
  G.arena.setCalm(phase === 'cleared' ? 1 : 0);
  if (phase === 'cleared') refreshDecision();
  else ui.hideDecision();
}

/** A player's Continue (the host counts them all). */
export function vote(p: Player): void {
  if (trialOf()) return;
  G.run!.votes.add(p.slot);
  runHooks.voted(p);
  if (G.player.active) ui.showDecision();   // shows who is still deciding
}

function nextWave(): void {
  const r = G.run!;
  // (training repeats the selected wave, and cannot unlock later ones; the gauntlet goes on through its waves)
  if (!r.training || trialOf() === 'gauntlet') r.wave++;
  r.phase = 'countdown';
  r.timer = RUN.countdown;
  runHooks.nextWave();
  startNextWave();
}

/** The next wave's countdown here (a guest's on the host's word). */
export function startNextWave(): void {
  const r = G.run!;
  waveBegins(r.bag.length);
  rememberReached();
  // Continue makes the local hero whole, on every game for its own (a player's Health and cooldowns are his own
  // game's: healed on the host alone, a guest's hero got nothing)
  const p = G.player;
  if (p.active) {
    p.heal(p.stats.maxLife * RUN.healOnContinue);
    p.energy = Math.min(p.stats.maxEnergy, p.energy + p.stats.maxEnergy * RUN.energyOnContinue);
    // every skill's, a draught's and gear's too, but one that runs on across waves (`SkillDef.keepsCooldown`)
    for (const id of [...p.cooldowns.keys()]) if (!p.cls.skills.some((s) => s.impl === id && s.keepsCooldown)) p.cooldowns.delete(id);
    p.costRuns.clear();    // and Bloodrush's cost back to its own
  }
  r.votes.clear();
  G.arena.setCalm(0);
  ui.hideDecision();
  emit('waveContinued', r.wave);
  // (a game whose player didn't vote, out of the run and watching, readies the boss now: game/bossReady.ts)
  void readyNextBoss(r.wave);
  const boss = bossOfWave(G.arena.biome, r.wave);
  if (trialOf()) { ui.banner(trialTitle(), boss?.banner ?? 'The clock is on'); return; }
  ui.banner(`${r.training ? `${trainingLabel()} · ` : ''}Wave ${r.wave}`, r.training
    ? trainingSub()
    : boss?.banner ?? 'Hold the line');
}

/** The local player banks: out of the run with the spoils (the others may carry on). */
export function bankRun(): void {
  const r = G.run;
  if (!r || r.phase !== 'cleared' || !G.player.active) return;
  playerOut(G.player, 'banked');
}

function onPlayerDied(p: Player): void {
  const r = G.run;
  if (!r || r.phase === 'over') return;
  // (in a duel no one is raised: the fallen lie till the round is over)
  if (r.duel) { duelFall(p); return; }
  // a guest's own fall, as the host will rule it (it says so a moment later, and what else follows)
  if (fightGuest()) {
    if (p.local && G.players.some((q) => q !== p && q.active)) p.goDown();
    return;
  }
  // with a teammate still standing, a fall is a chance to be raised
  if (isCoop() && G.players.some((q) => q !== p && q.active)) {
    p.goDown();
    runHooks.down(p);
    return;
  }
  // training: a fall ends nothing while a teammate stands (raised as ever). Alone, or with nobody left
  // standing, the dead choose instead: rise again, begin the wave again, or leave. The host holds the run
  // (and the bleed-out clocks) while the choice stands.
  if (r.training && !G.players.some((q) => q !== p && q.active)) {
    holdTrainingFall();
    return;
  }
  // nobody left standing: the run is lost for everyone still in it
  for (const q of G.players) if (q.inRun) playerOut(q, 'dead');
}

/**
 * The training dead's choice: the run held (nobody bleeds out meanwhile) and, on this game's host (solo
 * counts), the fall's panel shown: rise again, begin the wave again, or leave. A guest bleeding out with
 * its party fighting chooses on its own fall instead (`localOut`).
 */
function holdTrainingFall(): void {
  const r = G.run;
  if (!r || !r.training || r.phase === 'over' || r.trainingHold) return;
  // (a timed mode with nobody standing: its clock stops, its time is set)
  if (r.topts.trial) { endTrial(false); return; }
  r.trainingHold = true;
  runHooks.banner(`${trainingLabel()} · Wave ${r.wave}`, 'The shades stand down · Rise, begin again, or leave');
  if (!fightGuest()) {
    ui.showSummary({
      training: true, fall: true, outcome: 'dead', wave: r.wave, score: Math.round(r.score), kills: r.kills,
      bag: [],
    });
  }
}

/** The training dead rise again, whole, where they fell: the choice they made on the fall's panel. */
export function reviveTrainingFall(): void {
  const r = G.run;
  if (!r?.training || r.topts.trial) return;
  r.trainingHold = false;
  for (const p of G.players) {
    if (p.inRun && !p.active) { p.raise(1); if (p.out) p.out = null; if (!p.local) runHooks.raised(p); }
  }
}

/**
 * A training wave begun from its countdown, on every game (the host's word carries it with the wave: `treset`,
 * the protocol's `training-grounds-2`): the field cleared, every hero whole, the same options.
 */
function beginTrainingWave(wave: number): void {
  const r = G.run;
  if (!r?.training) return;
  if (fightHost()) trainingNet?.reset(wave);
  ui.hideSummary();
  startRun(wave, true, null, false, r.topts);
}

/**
 * A timed mode over, the host's (solo counts): its clock stopped, the run held, every game told (`runHooks.trial`),
 * and its end shown here. `won`: the gauntlet's last wave cleared; survival's ends with nobody standing.
 */
function endTrial(won: boolean): void {
  const r = G.run!;
  if (r.trialEnd || !r.topts.trial) return;
  // Round once before the link cuts times to hundredths, so both boards agree on a close finish.
  const time = Math.round(r.clock * 10) / 10;
  runHooks.trial(time, won, r.wave, r.kills);
  trialOver(time, won, r.wave, r.kills);
}

/** A timed mode's end on this game (the host's, or a guest's on its word): the time kept on the local hero's
 *  profile where it counts, and its result shown (the host's Try again, everyone's way out). */
export function trialOver(t: number, won: boolean, wave: number, kills: number): void {
  const r = G.run;
  const mode = boardOfRun();
  if (!r || !mode || r.trialEnd) return;
  r.trainingHold = true;
  r.trialEnd = { t, won };
  r.clock = t;
  r.summarized = true;
  // (a guest goes back with the host: the run's end takes it, `checkRunOver` in main.ts)
  if (fightGuest()) r.watched = true;
  ui.hideDecision();
  if (won) sfx.waveClear();
  // The final event can arrive before the snapshot that counts the last kill.
  const result = recordTrial(mode, G.arena.biome, t, won, wave, kills);
  const show = (): void => {
    if (G.run !== r) return;
    trialShown = { run: r, again: show };
    ui.showSummary({
      training: true, outcome: won ? 'banked' : 'dead', wave, score: 0, kills, bag: [],
      trial: { ...result, host: !fightGuest(), free: !fightGuest() || fight.server },
    });
  };
  if (won) show(); else schedule(1.6, show);
}

/** the timed mode whose result shows here, and how it's drawn again */
let trialShown: { run: RunState; again: () => void } | null = null;

/** The fight handed on with a timed mode over: whose it is to begin again, or to lead the party back from, has
 *  changed with it, and so have the result's buttons. */
export function trialHandedOn(): void {
  const r = G.run;
  if (!r?.trialEnd) return;
  r.watched = fightGuest();
  if (trialShown?.run === r) trialShown.again();
}

/** The timed mode begun again from its first wave, on every game (the host's Try again). */
export function restartTrial(): void {
  if (G.run?.topts.trial && !fightGuest()) beginTrainingWave(1);
}

/** The training dead's way back: the wave begun again from its countdown. */
export function restartTrainingWave(): void {
  const r = G.run;
  if (r?.training && !r.topts.trial) beginTrainingWave(r.wave);
}

/** The training dead's way on: the next wave from its countdown. */
export function continueTrainingWave(): void {
  const r = G.run;
  if (r?.training && !r.topts.trial) beginTrainingWave(r.wave + 1);
}

/** The link out, set by net/session (game code never imports the session: net/wardTouch.ts). */
let trainingNet: { reset(wave: number): void; hostId(): string } | null = null;
/** The host's training wave (re)start, told to every other game as `treset` with the wave. */
export const setTrainingNet = (net: typeof trainingNet): void => { trainingNet = net; };

onMessages(['treset'], (m, from) => {
  // (the host's wave alone: a guest's own never leaves it, and it never re-broadcasts)
  if (fightGuest() && trainingNet && from === trainingNet.hostId() && G.run?.training) {
    const w = m.w as number;
    if (Number.isInteger(w) && w >= 1 && w <= 9999 && (!G.run.topts.trial || w === 1)) {
      ui.hideSummary();
      startRun(w, true, null, false, G.run.topts);
    }
  }
});

/**
 * A player leaves the run for good: banked with their spoils, or dead and without them. The run is
 * over once nobody is left in it; until then those out watch the rest.
 */
export function playerOut(p: Player, kind: 'banked' | 'dead'): void {
  const r = G.run;
  if (!r || p.out) return;
  if (p.downed) p.bleedOut();
  p.out = kind;
  p.standDown();
  if (kind === 'banked') bankedAway(p);
  if (p.local) finishLocal(kind);
  runHooks.out(p, kind);
  if (!fightGuest() && !inRun().length) endRun();
}


/** A banked player steps out of the arena in a shimmer. */
export function bankedAway(p: Player): void {
  if (!import.meta.env?.FIGHT_SERVER) for (let i = 0; i < 30; i++) {
    particles.glow.spawn({
      x: p.pos.x + rand(-0.5, 0.5), y: rand(0, 1.8), z: p.pos.z + rand(-0.5, 0.5), vy: rand(1, 3),
      life: rand(0.5, 0.9), size: rand(0.08, 0.2), sizeEnd: 0, color: col(0xffe0a0, 2.5), colorEnd: col(0xff9a40, 0.4),
    });
  }
  p.show(false);
}

/** Nobody left in the run. */
export function endRun(): void {
  const r = G.run;
  if (!r || r.phase === 'over') return;
  r.phase = 'over';
  ui.hideDecision();
  runHooks.over();
}

/** The local player's run ends: the records, the bank (or the loss) and the summary. */
function finishLocal(kind: 'banked' | 'dead', note?: string): void {
  const r = G.run!;
  aleRunEnds();
  const rec = G.profile.records;
  ui.hideDecision();
  let bank: RunSummary['bank'];
  const id = r.training || kind !== 'banked' ? undefined : runHooks.bankId();
  if (!r.training && kind === 'banked') {
    // banking unlocks this wave as a start; dying does not
    const best = rec.bestBanked;
    best[G.arena.biome] = Math.max(best[G.arena.biome] ?? 0, r.wave);
    bank = bankItems(G.profile, r.bag, id);
  }
  if (!r.training) {
    rec.bestScore = Math.max(rec.bestScore, Math.round(r.score));
    // (the waves cleared: a bank comes after its wave is won, a death during it)
    const cleared = r.wave - r.first + (kind === 'banked' ? 1 : 0);
    recordRunEnd(kind, cleared, G.time - r.started, kind === 'banked' ? r.bag : []);
    if (!r.tallied) tally(r);
    const stored = saveProfile(G.profile);
    // (refused: a named bank goes on the player's account too, loot/keptBanks.ts; any other is tried again here)
    if (!stored && kind === 'banked') {
      note = id ? keepUnstored(G.profile, { id, biome: G.arena.biome, wave: r.wave, items: r.bag }) : SPOILS_UNSTORED;
    }
  }
  const show = () => {
    r.summarized = true;
    r.watched = r.phase !== 'over' && G.players.some((p) => !p.local && p.inRun);
    // (a training fall with the wave still on: the dead choose their rise, restart or leave, not the summary)
    const fall = r.training && kind === 'dead' && r.phase !== 'over';
    ui.showSummary({ training: r.training, fall, outcome: kind, wave: r.wave, score: Math.round(r.score), kills: r.kills, bag: r.bag.slice(), bank, note, watch: r.watched });
  };

  // the fall plays out before the summary
  if (kind === 'dead') schedule(2.6, () => { if (G.run === r) show(); });
  else show();
}

/** Co-op guest: the host left mid-run. What was found is kept, as if banked. */
export function hostLeft(): void {
  const r = G.run;
  if (!r) return;
  payOwed(true);
  r.phase = 'over';
  if (!G.player.out) {
    G.player.out = 'banked';
    finishLocal('banked', r.training ? 'The host left: training ended.' : 'The host left the game: your spoils are safe.');
  }
}

/**
 * Co-op host, the fight's server gone mid-run (net/fightTakeover.ts): this game takes the wave on from where the
 * server's last report had it, its foes standing already its own: `toCome` of the wave's foes (its boss among them,
 * `bossToCome`) still to come, drawn afresh as the wave draws them, the first ones left out as come already. A
 * countdown or the choice after a wave goes on as this game's own.
 */
export function takeOverWave(toCome: number, bossToCome: boolean): void {
  const r = G.run;
  if (!r) return;
  r.party = Math.max(1, inRun().length);
  r.pending = 0;
  if (r.phase !== 'fighting') return;
  r.boss = bossToCome ? bossOf(r.wave) : null;
  const units = Math.max(0, toCome - (r.boss?.length ?? 0));
  const groups = buildWave(r.wave);
  let extra = groups.reduce((n, g) => n + g.length, 0) - units;
  while (extra > 0 && groups.length) {
    const first = groups[0];
    const cut = Math.min(extra, first.length);
    first.splice(0, cut);
    extra -= cut;
    if (!first.length) groups.shift();
  }
  r.queue = groups;
  r.packs = G.arena.portals.map(() => 0);
  r.nextGroupT = groupInterval();
  // (the boss as soon as the wave's foes on their way would meet the party, as it comes after a first group)
  r.dealt = Math.max(r.dealt, 1);
  r.bossT = r.nextGroupT;
}

/** Co-op guest: the host says the local player is out (bled out, or the party fell). */
export function localOut(kind: 'banked' | 'dead'): void {
  if (!G.run || G.player.out) return;
  if (G.player.downed) G.player.bleedOut();
  G.player.out = kind;
  G.player.standDown();
  finishLocal(kind);
}

/** A foe felled counted in the run: its kills, its score, its multiplier. */
export function countKill(e: Enemy): void {
  const r = G.run!;
  // (what a boss brings into its fight is no foe: a seed pod popped or hatched counts for nothing)
  if (e.def.broughtBy) return;
  // (a timed mode counts its foes slain, and nothing else)
  if (r.training || e.training) { if (r.topts.trial && !r.trialEnd) r.kills++; return; }
  r.kills++;
  r.score += e.score * RUN.scorePerKill * r.multiplier;
  r.multTimer = 0;
  if (++r.multKills >= RUN.killsPerMultiplier && r.multiplier < RUN.multiplierMax) { r.multiplier++; r.multKills = 0; }
}

/** how much rarer a boss's drops roll than the wave after its own's */
const BOSS_BONUS = 0.8;

function onEnemyKilled(e: Enemy): void {
  const r = G.run;
  if (!r || fightGuest()) return;
  countKill(e);
  if (r.training || e.training || e.def.broughtBy) return;
  // a boss pays everyone standing (an encounter's guard a drop, its main boss the whole); any other kill pays whoever
  // landed it
  if (e.boss) {
    const drops = bossDropsOf(e);
    for (const p of G.players) {
      if (!p.active) continue;
      for (let i = 0; i < drops; i++) schedule(i * 0.25, () => { if (G.run === r && p.active) giveLoot(p, rollDrop(p.cls, r.wave + 1, BOSS_BONUS), 'boss'); });
    }
    return;
  }
  const p = e.killer?.active ? e.killer : G.players.find((q) => q.active);
  if (!p) return;
  if (e.hero ? Math.random() < LOOT.heroDropChance : Math.random() < LOOT.killDropChance) giveLoot(p, rollDrop(p.cls, r.wave, e.hero ? 0.4 : 0));
}

/** Loot for a player: into our bag, or sent to a partner's game for theirs. */
function giveLoot(p: Player, item: Item, kind: LootKind = 'find'): void {
  handLoot(p, item, kind);
  // (a Versus run: a find more, by the share its mob team earns the heroes, net/versus.ts)
  if (G.run && Math.random() < versusLootBonus()) {
    handLoot(p, rollDrop(p.cls, G.run.wave, 0), kind === 'reward' ? 'bonus' : 'find');
  }
}
function handLoot(p: Player, item: Item, kind: LootKind): void {
  if (p.local) gainLoot(item, kind);
  else runHooks.loot(p, item, kind);
}

let lootFxAt = -1;
let lootFxCount = 0;
let lootUiQueued = false;

/**
 * Loot goes straight into the run's bag, with nothing on the floor. Only its rarity shows (a
 * "+1 Epic" over the player and the HUD's counts) until the run is banked.
 */
export function gainLoot(item: Item, kind: LootKind = 'find'): void {
  const r = G.run;
  if (!r || r.training || G.player.out) return;
  owedCame(kind);
  r.bag.push(item);
  // (a wave's reward still counting in as the next wave's countdown begins is the wave before's: never left behind)
  if (kind === 'reward' || kind === 'bonus') {
    bagAtWave++;
    if (r.phase === 'cleared') wonAtEnd++;
  }
  if (lootFxAt !== G.time) {
    lootFxAt = G.time;
    lootFxCount = 0;
  }
  // Throttle per-frame loot floaters/SFX and coalesce DOM spoils rebuilds so mass AoE kills don't paint 200 canvas labels + 200 DOM rebuilds in one tick.
  if (lootFxCount < 4) {
    lootFxCount++;
    const info = rarityOf(item.rarity), p = G.player.pos;
    floatText(p.x, 2.7, p.z, `+1 ${info.name}`, 'info', info.color);
    if (lootFxCount === 1) sfx.loot(rarityIndex(item.rarity));
  }
  if (!lootUiQueued) {
    lootUiQueued = true;
    const run = r;
    queueMicrotask(() => {
      lootUiQueued = false;
      if (G.run === run) emit('lootGained', item);
    });
  }
}
