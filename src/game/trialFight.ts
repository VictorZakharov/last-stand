// The Trial's fight in the stone chamber (the Trials, part 2): Begin on the Waking Stone's card readies the Lantern
// Warden and its Stone Sentinels under the fight's loading bar (their files load and warm as a boss's does at its
// wave), then wakes the four sentinels on their plinths one by one (`TRIAL_FIGHT.wakeEvery`), and once two have fallen,
// or `comesAfter` s have gone by, the Warden strides in from behind the stone (its banner by `bossCall`). The hero wins
// when every guardian is down (the quest done, `wonTrial`); falls, and the guardians go still and he's raised where he
// lay, to try again; walks out by the way up, and the trial is called off. It's fought outside a run, in the lobby's
// mode: foes there are each game's own (no reports go to a partner), so a co-op party each fights its own trial.
// While it's on (`TRIAL.on`) the chamber's foes are kept in the world and pushed apart as a fight's are, and the hero
// casts anywhere in the chamber (game/trialState.ts).
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { emit } from '../events';
import { STONE } from '../data/houses/trials';
import { TRIAL_ARENA, TRIALS_WAVE } from '../data/trials';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { spawnEnemy } from '../entities/spawner';
import type { Enemy } from '../entities/enemy';
import { flash } from '../fx/lights';
import { glyphMarker, groundFlash, shockwave } from '../fx/effects';
import { smokePuff } from '../fx/particles';
import { addShake } from '../core/renderer';
import { sfx } from '../core/audio';
import { banner } from '../ui/hud';
import { READYING } from '../ui/readying';
import { readyingWhile } from './warm';
import { warmFoes } from './warmup';
import { TRIAL } from './trialState';
import { wonTrial } from './trialsQuest';

/** The fight's pace: the first sentinel's wake after Begin and each next one's (s), when the Warden comes (two
 *  sentinels down, or this long after Begin), how long its entrance holds it, and how long a fallen hero lies before
 *  he's raised (s). */
export const TRIAL_FIGHT = { firstWake: 1.5, wakeEvery: 3.5, comesAt: 2, comesAfter: 32, enters: 2.6, liesFor: 2.4 };
/** the Warden's line as it comes */
const COMES = 'The lantern wakes. The Warden takes its post';
const WARDEN_LIGHT = 0x5fe8ff;

/** Where the trial stands: readying its foes, the sentinels up, the Warden come, won or lost. */
type Stage = 'readying' | 'sentinels' | 'warden' | 'over';
interface Fight { stage: Stage; began: number; foes: Enemy[]; warden: Enemy | null; fell: number }
let fight: Fight | null = null;

/** Whether a trial is under way (from Begin till it's won, lost and settled, or called off). */
export const trialUnderway = (): boolean => fight !== null;

/** A spot `reach` m from the stone at angle `a` (0 toward the way in). */
const round = (a: number, reach: number): Vec3 =>
  new Vec3(STONE.x + Math.sin(a) * reach, 0, STONE.z + Math.cos(a) * reach);

/** One of the trial's foes put in the chamber at `at`, facing the stone, kept to the trial. */
function trialFoe(id: EnemyId, at: Vec3): Enemy {
  const facing = Math.atan2(STONE.x - at.x, STONE.z - at.z);
  const e = spawnEnemy(id, at, { wave: TRIALS_WAVE, facing, training: false });
  e.brain.trial = 1;
  return e;
}

/** Begin pressed on the stone's card: the trial readied and begun (once at a time, in the chamber alone). */
export async function beginTrial(): Promise<void> {
  if (fight || G.arena.room !== 'trials' || !G.player.alive) return;
  const started: Fight = { stage: 'readying', began: G.time, foes: [], warden: null, fell: -1 };
  fight = started;
  await readyingWhile(READYING.boss(ENEMIES.warden.name), (progress) => warmFoes(['warden', 'sentinel'], progress));
  // (called off while it readied: he left the chamber)
  if (fight !== started) return;
  started.began = G.time;
  started.stage = 'sentinels';
  TRIAL.on = true;
  TRIAL_ARENA.sentinels.forEach((a, i) => {
    const e = trialFoe('sentinel', round(a, TRIAL_ARENA.sentinelReach));
    e.brain.dormant = 1;
    e.brain.wakeAt = G.time + TRIAL_FIGHT.firstWake + i * TRIAL_FIGHT.wakeEvery;
    started.foes.push(e);
  });
  banner('The Trial', 'The guardians stir');
}

/** The Warden striding in from behind the stone: a flare of its light, runes and dust where it lands. */
function wardenComes(f: Fight): void {
  const at = round(TRIAL_ARENA.warden, TRIAL_ARENA.wardenReach);
  const e = trialFoe('warden', at);
  e.invulnerable = true;
  e.startAction('wake', TRIAL_FIGHT.enters, [], () => { e.invulnerable = false; });
  f.warden = e;
  f.foes.push(e);
  f.stage = 'warden';
  glyphMarker(at, { radius: 3.2, color: 0xffc24a, intensity: 1.4, life: TRIAL_FIGHT.enters });
  shockwave(at, { color: WARDEN_LIGHT, intensity: 3, from: 0.5, to: 7, life: 0.9 });
  groundFlash(at, { color: WARDEN_LIGHT, intensity: 2, radius: 4, life: 0.8 });
  flash({ color: WARDEN_LIGHT, intensity: 40, distance: 14, life: 1.2, pos: { x: at.x, y: 3, z: at.z } });
  for (let i = 0; i < 10; i++) smokePuff(new Vec3(at.x + (Math.random() - 0.5) * 3, 0.3, at.z + (Math.random() - 0.5) * 3));
  addShake(0.5);
  sfx.slam();
  emit('bossCall', e, COMES);
}

/** The trial's foes taken out of the world, its flag let go. */
function clearFoes(f: Fight): void {
  for (const e of f.foes) {
    const i = G.enemies.indexOf(e);
    if (i >= 0) G.enemies.splice(i, 1);
    e.dispose();
  }
  f.foes.length = 0;
  TRIAL.on = false;
}

/** The trial called off (he left the chamber, or the hero changed). */
export function endTrial(): void {
  if (!fight) return;
  clearFoes(fight);
  fight = null;
}

/** Each frame: the Warden's coming, a win, a fall. */
export function updateTrial(): void {
  const f = fight;
  if (!f) return;
  if (G.arena.room !== 'trials' || G.mode !== 'menu') {
    endTrial();
    return;
  }
  if (f.stage === 'readying') return;
  if (f.stage === 'over') {
    if (G.time - f.fell < TRIAL_FIGHT.liesFor) return;
    if (!G.player.alive) G.player.raise(1);
    endTrial();
    return;
  }
  if (!G.player.alive) {
    f.stage = 'over';
    f.fell = G.time;
    banner('The Trial', 'The guardians fall still. Touch the stone to try again');
    return;
  }
  const down = f.foes.filter((e) => !e.alive).length;
  if (f.stage === 'sentinels' && (down >= TRIAL_FIGHT.comesAt || G.time - f.began >= TRIAL_FIGHT.comesAfter)) {
    wardenComes(f);
  }
  if (f.stage === 'warden' && down === f.foes.length) {
    f.stage = 'over';
    f.fell = G.time;
    wonTrial();
    banner('The Trial won', 'The lantern dims. The stone is yours to wake');
  }
}
