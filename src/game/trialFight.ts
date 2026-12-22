// The Trial's fight (the Trials, part 2), in the Guardian's Deep (data/houses/trialsDeep.ts): Begin on the Waking Stone's
// card lifts the hero out of the chamber at once, and readies the Deepstone Guardian and its Stone Sentinels under the
// dark as he's swallowed (their files load and warm as a boss's does at its wave, and the Deep is built the first time:
// `Arena.buildRoom`; round 19: "Begin, levitate, full animation, sucked into the stone, dark screen with the Deep
// loading under it, fade up into the Deep"), puts him down in the Deep once it's ready (game/trialRise.ts), and wakes the four sentinels on their plinths one by one
// (`TRIAL_FIGHT.wakeEvery`); the Guardian kneeling behind the stone rises and strides in (its banner by `bossCall`) as
// soon as the hero comes within `wakeNear` of it, strikes it, or has dealt with every Sentinel (`wakesBy`). The hero wins when every guardian is down (the quest done, `wonTrial`); falls,
// and the guardians go still and he's raised where he lay; either way he's put back before the Waking Stone in the
// chamber, to try again. The way back in the Deep calls it off the same way. It's fought outside a run, in the lobby's
// mode: foes there are each game's own (no reports go to a partner), so a co-op party each fights its own trial.
// While it's on (`TRIAL.on`) the Deep's foes are kept in the world and pushed apart as a fight's are, and the hero
// casts anywhere there (game/trialState.ts).
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { emit, on } from '../events';
import { STONE } from '../data/houses/trials';
import { TRIAL_ARENA, TRIALS_WAVE } from '../data/sunkenTrials';
import type { RoomId } from '../data/houses';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { spawnEnemy } from '../entities/spawner';
import type { Enemy } from '../entities/enemy';
import { fx } from '../entities/enemyAI';
import { banner } from '../ui/hud';
import { READYING } from '../ui/readying';
import { AHEAD, pipelinesReady } from '../engine/pipelinesAside';
import { sayingStep } from './readyingSteps';
import { SAYS } from './readyingWords';
import { readyingWhile } from './warm';
import { warmFoes } from './warmup';
import { TRIAL } from './trialState';
import { wonTrial } from './trialsQuest';
import { updateKeyScene } from './keyScene';
import { playVictory, updateVictory, endVictory } from './victoryScene';
import { backFrom } from './rooms';
import { sculptAhead } from '../entities/models/form/sculpts';
import { backToChamber, cutShort, onTheWay, riseToDeep, updateRise } from './trialRise';
import { endIntro, introOn, playIntro, updateIntro } from './trialIntro';
import { collapseGuardian } from './trialBreak';
import { hushDeepstone } from '../core/sounds/deepstone';
import { readyWaySounds } from '../core/sounds/trialWay';
import { hasRuinsKey, ruinsOpen } from './trialsQuest';
import { pr1130WayOpen } from '../loot/pr1130Trials'; // PR 1286's `?go=`: the teleport ready before it

/** The fight's pace: the first sentinel's wake after Begin and each next one's (s), how near the hero must come to the
 *  kneeling Guardian to wake it (m from its middle), how long its entrance holds it, and how long a fallen hero lies
 *  before he's raised (s). */
export const TRIAL_FIGHT = { firstWake: 2.5, wakeEvery: 3.5, wakeNear: 8, enters: 2.6, liesFor: 2.4, winPause: 1.6 };
/** For a harness (`lab guardianwake --canary`): the Guardian's coming as before round 28, two Sentinels down or 32 s
 *  after the fight began, nearness and a blow waking nothing. */
export const OLD_WAKE = { on: false };
/** What woke the Guardian, for a harness and the banner: the hero near, struck, the Sentinels all down. */
export type WokenBy = 'near' | 'struck' | 'sentinels' | 'old';
/** what woke it in the fight under way, or last (`lab guardianwake`) */
export const GUARDIAN_WOKEN: { by: WokenBy | null } = { by: null };
/** Whether the fight waits for him to have arrived (round 19, Kenneth: "Fight scene should not begin until you
 *  actually begin trial"): its guardians, its music and its clock start once he stands in the Deep and the screen is
 *  lit again, never under the dark or as the Deep is loaded or entered. `lab trialbegin --canary` lets it start as
 *  he's put down, under the dark, which must be caught; `readyFirst` readies the Deep before the rise, as before round
 *  19, under the loading bar over the chamber (`lab trialbegin --canary`). */
export const TRIAL_HOLD = { untilLit: true, readyFirst: false };
/** where it's fought */
const DEEP = 'trialsDeep';
/** the longest the bar waits for the Deep's pipelines (ms), as a warm-up's wait */
const PIPELINES_MOST = 15000;
/** the Guardian's line as it comes */
const COMES = 'The lantern wakes. The Deepstone Guardian takes its post';

/** Where the trial stands: readying its foes, on its way to the Deep, the sentinels up, the Guardian come, won or lost,
 *  on its way back. */
type Stage = 'readying' | 'going' | 'intro' | 'sentinels' | 'deepstone' | 'over' | 'back';
/** Half a wave per equipped level above entry, capped so rare gear still gives an edge.
 * Snapshot once at Begin, before any room loading or changes to the loadout. */
export function trialWave(equipment: ReadonlyArray<{ ilvl: number }>): number {
  const levels = equipment.map(item => item.ilvl).filter(level => Number.isFinite(level) && level > 0);
  const mean = levels.reduce((sum, level) => sum + level, 0) / (levels.length || 1);
  return TRIALS_WAVE + Math.min(15, Math.max(0, mean - TRIALS_WAVE) * 0.5);
}

interface Fight { stage: Stage; wave: number; began: number; foes: Enemy[]; deepstone: Enemy | null; fell: number; stirred: boolean; won?: boolean; scened?: boolean }
let fight: Fight | null = null;

/** Whether a trial is under way (from Begin till it's won, lost and settled, or called off). */
export const trialUnderway = (): boolean => fight !== null;

/** A spot `reach` m from the stone at angle `a` (0 toward the way in). */
const round = (a: number, reach: number): Vec3 =>
  new Vec3(STONE.x + Math.sin(a) * reach, 0, STONE.z + Math.cos(a) * reach);

/** One of the trial's foes put in the chamber at `at`, facing the stone, kept to the trial. */
function trialFoe(id: EnemyId, at: Vec3, wave: number): Enemy {
  const facing = Math.atan2(STONE.x - at.x, STONE.z - at.z);
  const e = spawnEnemy(id, at, { wave, facing, training: false, staged: true });
  e.brain.trial = 1;
  e.brain.dormant = 1;
  e.invulnerable = true;
  e.startAction('dormant', 3600);
  e.animate(0, G.time, 0);
  return e;
}

// (his guardians' pieces begun behind his walk up to the stone: he's in their chamber for the trial)
on('roomShown', (room) => { if (room === 'trials') void sculptAhead(['deepstone', 'sentinel']); });

/** Begin pressed on the stone's card: the trial readied and begun (once at a time, in the chamber alone). */
export async function beginTrial(): Promise<void> {
  if (fight || G.arena.room !== 'trials' || !G.player.alive) return;
  const wave = trialWave(Object.values(G.player.equipped));
  const started: Fight = { stage: 'readying', wave, began: G.time, foes: [], deepstone: null, fell: -1, stirred: false };
  fight = started;
  const ready = (): Promise<void> => readyingWhile(READYING.boss(ENEMIES.deepstone.name), async (progress) => {
    // (the Deep built the first time, a share of the bar; its pipelines handed over and waited for, as a house's folk)
    if (!G.arena.roomIsBuilt(DEEP)) {
      await sayingStep(SAYS.room, () => G.arena.buildRoom(DEEP));
      await AHEAD.handOver?.([G.arena.roomOf(DEEP).group]);
      await sayingStep(SAYS.shaders, () => pipelinesReady(PIPELINES_MOST, (share) => progress(0.1 + 0.3 * share)));
    }
    progress(0.4);
    await sayingStep(SAYS.boss, () =>
      warmFoes(['deepstone', 'sentinel'], (share) => progress(0.4 + 0.6 * share)));
  });
  if (TRIAL_HOLD.readyFirst) {
    await ready();
    // (called off while it readied: he left the chamber)
    if (fight !== started || G.arena.room !== 'trials') { if (fight === started) fight = null; return; }
  }
  started.stage = 'going';
  // (readied under the dark: the rise and his being swallowed play on what's built, and nothing builds while seen)
  // (going down for the fight, the screen is left black for the intro to light on its first shot: lit by the way, his
  // own view showed for a second before it, round 24; `INTRO_HOLD.lateCut`, `lab trialintro`'s canary, lights it so)
  const keepDark = TRIAL_HOLD.untilLit && !INTRO_HOLD.lateCut;
  await riseToDeep(TRIAL_HOLD.untilLit ? null : () => fightOn(started), TRIAL_HOLD.readyFirst ? null : ready, keepDark);
  if (fight !== started || (G.arena.room as RoomId | null) !== DEEP) { if (fight === started) endTrial(); return; }
  if (started.stage === 'going') fightOn(started);
}

/** The fight's guardians stood in the Deep, once he's there and lit: the four sentinels kneeling on their plinths and
 *  the Guardian behind the stone, all asleep, the intro played over them (round 23: game/trialIntro.ts), then the
 *  fight begun (`fightBegins`). */
function fightOn(started: Fight): void {
  started.began = G.time;
  started.stage = 'intro';
  TRIAL_ARENA.sentinels.forEach((a, i) => {
    const e = trialFoe('sentinel', round(a, TRIAL_ARENA.sentinelReach), started.wave);
    // (asleep till the intro's over; the canary's old clock wakes them through it)
    e.brain.wakeAt = INTRO_HOLD.oldClock ? G.time + TRIAL_FIGHT.firstWake + i * TRIAL_FIGHT.wakeEvery : Infinity;
    started.foes.push(e);
  });
  // (the Guardian kneeling behind the stone from the start, struck-proof, till the trial calls it)
  const at = round(TRIAL_ARENA.deepstone, TRIAL_ARENA.deepstoneReach);
  const deepstone = trialFoe('deepstone', at, started.wave);
  // (struck-proof through the intro alone: from the fight's start a blow wakes it, `wakesBy`; asleep, its AI holds
  // it kneeling, `brain.dormant`, whatever cancels its action, a daze or a freeze)
  deepstone.deathMotion = collapseGuardian(deepstone);
  started.deepstone = deepstone;
  started.foes.push(deepstone);
  const sentinels = started.foes.slice(0, TRIAL_ARENA.sentinels.length);
  playIntro(sentinels, deepstone, () => fightBegins(started), TRIAL_HOLD.untilLit && !INTRO_HOLD.lateCut);
}

/** The fight begun once the intro's over: each sentinel waking in its turn from now, its clock from now (`TRIAL.on`). */
function fightBegins(started: Fight): void {
  if (fight !== started || started.stage !== 'intro') return;
  if (INTRO_HOLD.oldClock) {
    started.stage = 'sentinels';
    TRIAL.on = true;
    return;
  }
  started.began = G.time;
  started.stage = 'sentinels';
  TRIAL.on = true;
  GUARDIAN_WOKEN.by = null;
  if (started.deepstone) {
    started.deepstone.invulnerable = OLD_WAKE.on;
    started.deepstone.killer = null;
  }
  started.foes.slice(0, TRIAL_ARENA.sentinels.length).forEach((e, i) => {
    e.brain.wakeAt = started.began + TRIAL_FIGHT.firstWake + i * TRIAL_FIGHT.wakeEvery;
  });
}

/** For a harness (`lab trialintro --canary`): the fight's clock from the intro's start, as if it weren't there, so
 *  the first Sentinel wakes through it; and (`--canary cut`) the way down lit on his own view before the intro, as
 *  before round 24. */
export const INTRO_HOLD = { oldClock: false, lateCut: false };

/** The Guardian rising off its knee behind the stone: its wake's effects (`guardianWakeAt`) and its banner. */
function deepstoneComes(f: Fight): void {
  const at = round(TRIAL_ARENA.deepstone, TRIAL_ARENA.deepstoneReach);
  // (the one kneeling there since the intro, or one stood afresh)
  const e = f.deepstone ?? trialFoe('deepstone', at, f.wave);
  e.invulnerable = true;
  e.brain.dormant = 0;
  e.cancelAction();
  // A timed action runs its cleanup only on cancellation. Announce the boss only on a full rise.
  const strikable = (): void => { e.invulnerable = false; };
  e.startAction('wake', TRIAL_FIGHT.enters, [[1, () => { strikable(); emit('bossCall', e, COMES); }]], strikable);
  f.deepstone = e;
  if (!f.foes.includes(e)) f.foes.push(e);
  f.stage = 'deepstone';
  fx('guardianWake', e.id, at.x, at.z);
}

/** What wakes the kneeling Guardian this frame, if anything (round 28, Kenneth: "come close, mini bosses dealt with, or
 *  shoot him"): the hero within `wakeNear` of it, a blow of his on it (its `killer` set: a foe's stray blow sets
 *  none), or every Sentinel down. Its own game's hero alone: each party member fights a trial of his own. */
function wakesBy(f: Fight, down: number): WokenBy | null {
  const e = f.deepstone;
  if (OLD_WAKE.on) return down >= 2 || G.time - f.began >= 32 ? 'old' : null;
  if (!e) return 'sentinels';
  if (e.killer) return 'struck';
  const p = G.player;
  if (p.alive && Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) < TRIAL_FIGHT.wakeNear) return 'near';
  const sentinels = f.foes.filter((foe) => foe !== e);
  return sentinels.every((foe) => !foe.alive) ? 'sentinels' : null;
}

/** The trial's foes taken out of the world, its flag let go. */
function clearFoes(f: Fight): void {
  endIntro();
  for (const e of f.foes) {
    const i = G.enemies.indexOf(e);
    if (i >= 0) G.enemies.splice(i, 1);
    e.dispose();
  }
  f.foes.length = 0;
  hushDeepstone();
  TRIAL.on = false;
}

/** The trial called off at once (a run begun, the hero changed): its foes gone, the way cut short. */
export function endTrial(): void {
  if (!fight) return;
  clearFoes(fight);
  fight = null;
  endVictory();
  cutShort();
}

/** The trial over or left: he's put back before the stone in the chamber, the foes cleared while it's dark (Kenneth's
 *  round 16: "when I died, and I teleported back to lobby, enemies were still visible for a split second": cleared
 *  once the chamber was lit, they stood in it a frame or more). */
async function comeBack(f: Fight): Promise<void> {
  f.stage = 'back';
  // (a fallen hero stays down till it's dark, raised under it: raised as the way back began, he stood up in the Deep
  // before the veil came, Kenneth's round 17: "When you die you must stay down")
  await backToChamber(() => {
    if (f.scened) {
      G.player.scenePose = null;
      G.player.inScene = false;
      G.player.lift = 0;
      G.player.seizedUntil = -1;
    }
    clearFoes(f);
    if (!G.player.alive) G.player.raise(1);
  });
  if (fight !== f) return;
  fight = null;
}

// (the way back in the Deep: the trial called off and he's put back before the stone)
backFrom(DEEP, () => {
  if (fight && fight.stage !== 'back') void comeBack(fight);
  else if (!fight) void backToChamber();
});

/** The fight under way won at once, its guardians cleared before the victory scene: PR 1286's `?go=win`
 *  (game/pr1286Go.ts), so the reward can be tried without the fight. Whether there was a fight to win. */
export function winTrialNow(): boolean {
  const f = fight;
  if (!f || (f.stage !== 'sentinels' && f.stage !== 'deepstone')) return false;
  f.stage = 'over';
  f.fell = G.time;
  f.won = true;
  clearFoes(f);
  wonTrial();
  hushDeepstone();
  return true;
}

/** Each frame: the Guardian's coming, a win, a fall. */
export function updateTrial(dt: number): void {
  // (the way's sounds decoded while they may be wanted soon: the stair's once it may open, the rest below)
  const below = G.arena.room === 'trials' || G.arena.room === DEEP;
  readyWaySounds(below || hasRuinsKey() || ruinsOpen() || pr1130WayOpen(), below);
  if (onTheWay()) updateRise(dt);
  if (introOn()) updateIntro();
  updateKeyScene(dt);
  updateVictory(dt);
  const f = fight;
  if (!f) return;
  if (G.mode !== 'menu') {
    endTrial();
    return;
  }
  if (f.stage === 'readying' || f.stage === 'going' || f.stage === 'back') return;
  if (f.stage === 'intro' && G.arena.room === DEEP) return;
  // (out of the Deep by anything but its way back: called off)
  if (G.arena.room !== DEEP) {
    endTrial();
    return;
  }
  if (f.stage === 'over') {
    // (a win plays the victory scene first, the way back after it; a fall lies as before)
    if (f.won && !f.scened) {
      if (G.time - f.fell < TRIAL_FIGHT.winPause) return;
      f.scened = true;
      playVictory(() => { if (fight === f) void comeBack(f); });
      return;
    }
    if (f.won) return;
    if (G.time - f.fell < TRIAL_FIGHT.liesFor) return;
    void comeBack(f);
    return;
  }
  if (!G.player.alive) {
    f.stage = 'over';
    f.fell = G.time;
    banner('The Trial', 'The guardians fall still. The stone waits for you to try again');
    return;
  }
  // (its banner as the first guardian stirs, not as he lands)
  if (!f.stirred && G.time - f.began >= TRIAL_FIGHT.firstWake) {
    f.stirred = true;
    banner('The Trial', 'The guardians stir');
  }
  const down = f.foes.filter((e) => !e.alive).length;
  const woken = f.stage === 'sentinels' ? wakesBy(f, down) : null;
  if (woken) {
    GUARDIAN_WOKEN.by = woken;
    deepstoneComes(f);
  }
  if (f.stage === 'deepstone' && down === f.foes.length) {
    f.stage = 'over';
    f.fell = G.time;
    f.won = true;
    wonTrial();
    hushDeepstone();
  }
}
