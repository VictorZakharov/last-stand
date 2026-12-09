// `lab trialfight`'s guardians' new blows (round 18, Kenneth: the Sentinels "a ranged throw and a sweeping slash",
// the Guardian "an impressive close attack with wind-up and impact"): a Sentinel's slash and its thrown stone, and the
// Guardian's smite, each brought on by its own AI, pictured as a strip of a few frames from its wind-up to after it
// lands, then twice more for its warning's truth: the hero left standing where it's aimed must be met, and the hero
// stepped just outside its warning once it shows must not be. What meets him is read off the game's own count of each
// blow that met this game's hero (`GUARDIAN_HITS.met` in src/entities/deepstone.ts), not his life, which another
// guardian's slam would move. Its canary strikes wider than warned (`GUARDIAN_HITS.wider`): the step out must then be
// met. An A/B's commit from before the blows has no count (read through the module's namespace, as a named import
// of an export that tree hasn't got stops the lab's page loading there): it says so and reads none.
import type { Lab, Pictured } from './lab';
import { Vec3 } from './sceneApi.ts';
import { stand, viewAs } from './houses';
import { G } from '../../../src/state';
import * as fight from '../../../src/entities/deepstone';
import { SENTINEL } from '../../../src/data/foes/sentinel';
import { DEEPSTONE } from '../../../src/data/foes/deepstone';
import { ENEMIES } from '../../../src/data/enemies';
import type { Enemy } from '../../../src/entities/enemy';
import { TRIAL_FIGHT } from '../../../src/game/trialFight';

/** the lab's frames a second */
const FPS = 60;
/** frames for the view to settle before a strip */
const SETTLE = 20;
/** how far past a warning's edge (and his own radius) the hero steps to dodge it (m) */
const CLEAR = 0.6;
/** how much wider than warned the canary's blows strike */
const CANARY_WIDER = 1.5;
/** frames after a blow's warning shows that the hero steps out of it: a player's reaction */
const STEP_AFTER = 12;
/** a strip's close-up of the guardian: the view, the camera this far off it (m), and its frame's middle at this share
 *  of its height (the Guardian from its left and further: from its right a column hid it and its raised fists left the
 *  frame) */
const POSE_SHOT = {
  sentinel: { view: 'right', distance: 7, up: 0.55 },
  deepstone: { view: 'left', distance: 22, up: 0.55 },
} as const;

/** the game's count of the blows that met the hero, and how much wider than warned they strike, where the tree has
 *  them */
type GuardianHits = { wider: number; met: { slash: number; stone: number; smite: number } };
const GUARDIAN_HITS = (fight as { GUARDIAN_HITS?: GuardianHits }).GUARDIAN_HITS;

/** What was seen of the blows: lines, problems and pictures. */
export interface BlowsSeen { lines: string[]; problems: string[]; moments: Pictured[] }

/** A blow measured: its name as the game counts it, the guardian that deals it and how it's brought on. */
interface Blow {
  /** the name `GUARDIAN_HITS.met` counts it by, and its action's */
  met: keyof GuardianHits['met'];
  action: string;
  /** said in lines and labels */
  said: string;
  foe: Enemy;
  /** where the hero is stood for it, and the guardian's brain set so its AI deals it next */
  ready(): [number, number];
  /** where the foe holds through it (m) */
  holdAt: Vec3;
  /** its hit as a share of its action */
  hit: number;
  /** what the hero steps out of once it shows: its middle, its radius, and the way out of it, read as it shows */
  zone(): { middle: Vec3; radius: number; out: Vec3 };
  /** the frames from its action's start till its warning shows (the stone's: its release) */
  shows: number;
  /** the frames from its action's start till it has surely landed */
  landed: number;
  /** its strip's moments, s from its action's start: wound up, at the warning's height, as it strikes, after */
  strip: number[];
}

/** The guardian held at its place, the hero kept whole, each frame. */
const holdingAt = (foe: Enemy, at: Vec3) => () => {
  foe.pos.x = at.x;
  foe.pos.z = at.z;
  G.player.life = G.player.stats.maxLife;
  return { keys: [] };
};

/** The way from (x, z) to `to` (rad about y). */
const facingTo = (x: number, z: number, to: Vec3): number => Math.atan2(to.x - x, to.z - z);

/** The point `far` m from `from` along `facing`. */
const along = (from: Vec3, facing: number, far: number): Vec3 =>
  new Vec3(from.x + Math.sin(facing) * far, 0, from.z + Math.cos(facing) * far);

/** A Sentinel's slash: the hero 2.3 m before it, its next blow up close its slash. */
function slashOf(foe: Enemy): Blow {
  const S = SENTINEL.slash, whole = S.warn + S.recover, holdAt = foe.pos.clone();
  return {
    met: 'slash', action: 'slash', said: 'a Sentinel\'s slash', foe, holdAt, hit: S.warn / whole,
    ready() {
      Object.assign(foe.brain, { blows: 1 });
      const at = along(holdAt, foe.facing, S.reach - 1.1);
      return [at.x, at.z];
    },
    zone() {
      return { middle: holdAt, radius: S.reach, out: along(new Vec3(), foe.facing, 1) };
    },
    shows: 2, landed: Math.round((S.warn + 0.3) * FPS),
    strip: [S.warn * 0.35, S.warn * 0.85, S.warn + 0.04, S.warn + 0.3],
  };
}

/** A Sentinel's stone: the hero 11 m before it, its throw due. */
function stoneOf(foe: Enemy): Blow {
  const H = SENTINEL.hurl, whole = H.windup + H.recover, holdAt = foe.pos.clone(), far = 11;
  const flight = H.flight[0] + H.flight[1] * far;
  return {
    met: 'stone', action: 'hurl', said: 'a Sentinel\'s thrown stone', foe, holdAt, hit: H.windup / whole,
    ready() {
      Object.assign(foe.brain, { blows: 0, hurlAt: 0 });
      const at = along(holdAt, foe.facing, far);
      return [at.x, at.z];
    },
    zone() {
      const way = facingTo(holdAt.x, holdAt.z, G.player.pos);
      return { middle: G.player.pos.clone(), radius: H.radius, out: along(new Vec3(), way + Math.PI / 2, 1) };
    },
    shows: Math.round(H.windup * FPS) + 2, landed: Math.round((H.windup + flight + 0.3) * FPS),
    // (torn from the floor, drawn back, in the air over its ring, bursting)
    strip: [H.windup * 0.25, H.windup * 0.85, H.windup + flight * 0.5, H.windup + flight + 0.05],
  };
}

/** The Guardian's smite: the hero 2.4 m before it, its next blow up close its smite. */
function smiteOf(deepstone: Enemy, holdAt: Vec3): Blow {
  const kit = ENEMIES.deepstone.bossKit?.attacks?.smite ?? { warn: 1, recover: 1 };
  const M = DEEPSTONE.smite;
  return {
    met: 'smite', action: 'smite', said: 'the Guardian\'s smite', foe: deepstone, holdAt,
    hit: kit.warn / (kit.warn + kit.recover),
    ready() {
      Object.assign(deepstone.brain, { close: 0, blows: M.every - 1 });
      const at = along(holdAt, deepstone.facing, 2.4);
      return [at.x, at.z];
    },
    zone() {
      const middle = along(holdAt, deepstone.facing, M.ahead);
      return { middle, radius: M.radius, out: along(new Vec3(), deepstone.facing + Math.PI / 2, 1) };
    },
    shows: 2, landed: Math.round((kit.warn + 0.4) * FPS),
    strip: [kit.warn * 0.4, kit.warn * 0.85, kit.warn + 0.04, kit.warn + 0.35],
  };
}

/** The blow brought on: the foe's cooldown cleared and its action awaited. */
async function begin(lab: Lab, blow: Blow): Promise<void> {
  const { foe } = blow;
  foe.cancelAction();
  foe.pos.copy(blow.holdAt);
  const at = blow.ready();
  await stand(lab, at, facingTo(at[0], at[1], blow.holdAt));
  foe.cd = 0;
  await lab.until(() => foe.action?.name === blow.action, 3 * FPS, `${blow.said} never began`,
    holdingAt(foe, blow.holdAt));
}

/** Its strip: the frames as the player sees them from above, and the guardian close up from its side. */
async function strip(lab: Lab, blow: Blow, seen: BlowsSeen): Promise<void> {
  await viewAs(lab, 'top');
  const hold = holdingAt(blow.foe, blow.holdAt);
  await begin(lab, blow);
  const whole = blow.foe.action?.dur ?? 1, name = blow.met;
  const kind = blow.foe.type === 'deepstone' ? 'deepstone' : 'sentinel';
  let done = 0;
  const shot = POSE_SHOT[kind];
  for (const [n, at] of blow.strip.entries()) {
    const frame = Math.round(at * FPS);
    await lab.step(Math.max(1, frame - done), hold);
    done = frame;
    const note = `${blow.said}, ${at.toFixed(2)} s of its ${(blow.hit * whole).toFixed(2)} s to its hit`;
    seen.moments.push(await lab.screen(`trial-${name}-${n + 1}`, [note]));
    const centre = blow.foe.pos.clone().setY(blow.foe.height * shot.up);
    seen.moments.push(lab.picture(`trial-${name}-pose-${n + 1}`, [shot.view], [note],
      { at: centre, distance: shot.distance }));
    done += 2;
  }
  await lab.step(FPS, hold);
}

/** Whether a blow met the hero, and where he stood for it. */
interface Met { met: boolean; line: string }

/** Whether the hero is met by the blow, left standing (`stays`) or stepped out of its warning once it shows. */
async function meets(lab: Lab, hits: GuardianHits, blow: Blow, stays: boolean): Promise<Met> {
  const hold = holdingAt(blow.foe, blow.holdAt);
  await begin(lab, blow);
  await lab.step(blow.shows + STEP_AFTER, hold);
  hits.met[blow.met] = 0;
  let line = 'left standing in it';
  if (!stays) {
    const { middle, radius, out } = blow.zone(), away = radius + G.player.radius + CLEAR;
    const to: [number, number] = [middle.x + out.x * away, middle.z + out.z * away];
    await stand(lab, to, G.player.facing);
    const from = Math.hypot(to[0] - middle.x, to[1] - middle.z);
    line = `stepped out to ${from.toFixed(1)} m from its middle (its warning ${radius.toFixed(1)} m)`;
  }
  await lab.step(Math.max(1, blow.landed - blow.shows - STEP_AFTER), hold);
  // (no blow after it begun meanwhile: a slam left its ring in the next strip's first frame)
  blow.foe.cd = Infinity;
  return { met: hits.met[blow.met] > 0, line };
}

/** A blow pictured and its warning held true: met where it's aimed, clear just outside it, and with the canary,
 *  struck wider than warned, met there. */
async function measured(lab: Lab, hits: GuardianHits, blow: Blow, seen: BlowsSeen, canary: boolean): Promise<void> {
  await strip(lab, blow, seen);
  const standing = await meets(lab, hits, blow, true);
  const stepped = await meets(lab, hits, blow, false);
  seen.lines.push(`${blow.said}: ${standing.line}, ${standing.met ? 'met' : 'missed'}; ${stepped.line}, `
    + `${stepped.met ? 'met' : 'clear'}`);
  if (!standing.met) seen.problems.push(`${blow.said} missed the hero standing where it was aimed`);
  if (stepped.met) seen.problems.push(`${blow.said} met the hero stepped out of its warning`);
  if (!canary) return;
  hits.wider = CANARY_WIDER;
  try {
    const wide = await meets(lab, hits, blow, false);
    if (wide.met) seen.lines.push(`canary caught: ${blow.said} struck ${CANARY_WIDER} times wider met him outside it`);
    else seen.problems.push(`canary missed: ${blow.said} struck ${CANARY_WIDER} times wider passed him by`);
  } finally {
    hits.wider = 1;
  }
}

/** The sleeping Sentinels' wakes put back by `seconds`, so none joins a blow's measure. */
function wakesLater(seconds: number): void {
  const asleep = G.enemies.filter((e) => e.type === 'sentinel' && e.brain.dormant === 1);
  for (const e of asleep) e.brain.wakeAt = (e.brain.wakeAt ?? 0) + seconds;
}

/** The other Sentinels awake put back to sleep on their knees where they stand (a second one awake beside the first
 *  slammed the hero in its strip's frames; held from striking alone, it still stood in them). */
function othersAsleep(foe: Enemy): Enemy[] {
  const others = G.enemies.filter((e) => e.type === 'sentinel' && e !== foe && e.alive && e.brain.dormant !== 1);
  for (const e of others) {
    e.cancelAction();
    e.brain.dormant = 1;
  }
  return others;
}

/** Those put to sleep woken at once, as they were. */
function wokenAgain(others: Enemy[]): void {
  for (const e of others) {
    if (!e.alive) continue;
    e.brain.dormant = 0;
    e.cancelAction();
    e.invulnerable = false;
  }
}

/** A woken Sentinel's slash and stone, each pictured and its warning held true: the sleeping ones' wakes put back and
 *  any other awake put to sleep meanwhile (a second Sentinel woken during the walks' reads walked up and slashed the
 *  hero where he'd stepped out of the first's arc). */
export async function sentinelBlows(lab: Lab, foe: Enemy, seen: BlowsSeen, canary: boolean): Promise<void> {
  if (!GUARDIAN_HITS) {
    seen.lines.push('no guardians\' slash or stone in this tree');
    return;
  }
  const from = G.time, comesAfter = TRIAL_FIGHT.comesAfter;
  const others = othersAsleep(foe);
  wakesLater(120);
  // (the Guardian's coming put off meanwhile: it comes `comesAfter` s after Begin, and came in the stone's frames)
  TRIAL_FIGHT.comesAfter = Infinity;
  seen.lines.push(`the Sentinels' blows read with ${others.length} other Sentinels awake, put to sleep meanwhile`);
  try {
    await measured(lab, GUARDIAN_HITS, slashOf(foe), seen, canary);
    await measured(lab, GUARDIAN_HITS, stoneOf(foe), seen, canary);
  } finally {
    wakesLater(-(120 - (G.time - from)));
    wokenAgain(others);
    TRIAL_FIGHT.comesAfter = comesAfter;
  }
}

/** The Guardian's smite, held at `holdAt`, pictured and its warning held true. */
export async function deepstoneSmite(lab: Lab, deepstone: Enemy, holdAt: Vec3, seen: BlowsSeen,
  canary: boolean): Promise<void> {
  if (!GUARDIAN_HITS) {
    seen.lines.push('no Guardian\'s smite in this tree');
    return;
  }
  await lab.step(SETTLE, holdingAt(deepstone, holdAt));
  await measured(lab, GUARDIAN_HITS, smiteOf(deepstone, holdAt), seen, canary);
  deepstone.cd = 99;
}
