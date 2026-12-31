// `lab trialfight`: the Trial's fight in the Guardian's Deep (`src/game/trialFight.ts`, its foes
// `src/entities/deepstone.ts`, `src/data/foes/deepstone.ts`,
// `sentinel.ts`), played through the stone's card: Begin pressed
// as a player presses it, the rise out of the chamber pictured as a strip (the page's UI gone, the hero lifted chest
// first, the stone's shards round him, the screen going dark: `src/game/trialRise.ts`) and the Deep from above as he
// comes down in it, the four Stone Sentinels standing as statues and waking
// one by one, the Deepstone Guardian coming once
// the Sentinels are down or he comes near it, each of its attacks mid-warning and as it lands (shard fan, slit beam,
// rune stamp, swipe), its plates cracked off in its last phase, the beam stopped by a column between it and the hero
// (he takes no hurt there), a fall that raises him with the guardians gone, and a win
// that finishes the quest; after each, and after the Deep's
// way back used as a player uses it, he must stand in the chamber again with the UI back. The hero is kept whole while
// the moments are pictured. The cave's music is read too (`trialMusic.ts`): unfetched in the village, the chamber's
// track heard there and the Deep's in the Deep. A Sentinel's wake is pictured as a
// strip, and its walk and the Guardian's read for a sliding
// or jumping foot (`trialWalk.ts`). Its canary clears the beam's way (it must then reach him) and snaps the guardians'
// walk as it was (`GUARDIAN_WALK`: its cycle snapped, no leg IK; the walk must then read as glitching).
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import { Vec3, type Node } from './sceneApi.ts';
import { stand, useByE, viewAs } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { trialsOf } from '../../../src/game/trialsQuest';
import { TRIAL_FIGHT, trialUnderway } from '../../../src/game/trialFight';
import { victoryPlaying } from '../../../src/game/victoryScene';
import { holdToSkip } from './sceneSkip';
import { DRAWN, RISE, showUi, wayStep } from '../../../src/game/trialRise';
import { TRIAL } from '../../../src/game/trialState';
import { deepstoneSounding, deepstoneSounds } from '../../../src/core/sounds/deepstone';
import { TRIAL_ARENA } from '../../../src/data/sunkenTrials';
import { STONE } from '../../../src/data/houses/trials';
import { DEEPSTONE } from '../../../src/data/foes/deepstone';
import { ENEMIES } from '../../../src/data/enemies';
import { fx } from '../../../src/entities/enemyAI';
import { trialsOpen } from '../../../src/ui/screens/trials/trials';
import { faceCamera, frameDarkened, settleCamera, type ViewMode } from '../../../src/core/renderer';
import type { Enemy } from '../../../src/entities/enemy';
import type { Obstacle } from '../../../src/types';
import { beamWidths } from './deepstoneBeamWidth';
import { GUARDIAN_HITS } from '../../../src/entities/deepstone';
import { GUARDIAN_WALK } from '../../../src/entities/models/deepstone';
import { SENTINEL } from '../../../src/data/foes/sentinel';
import { readWalk, walkLine } from './trialWalk';
import { costLine, fromFreeCamera } from './trialsCavern';
import { heardIn, musicCanaryLine, musicLine, villageMusicLine } from './trialMusic';
import { CAVE } from '../../../src/data/music';
import { sentinelBlows, deepstoneSmite } from './trialBlows';
import { untilOnBrowserTime } from './browserTurns';
import { builtRoom } from './roomFrame';

/** `lab trialfight`'s options. */
export interface TrialFightOptions { canary: boolean; pressure?: boolean }
/** the shares of a Sentinel's wake its strip is pictured at (its helm lifting, pushing up, rising, stood) */
const WAKE_STRIP = [0.15, 0.5, 0.7, 0.95];
/** the cycle snapped to sixths, as the old walk had it: the canary's */
const SNAPPED = 6;

/** What the fight was seen to do: its lines, its problems, and its pictures. */
export interface Seen { lines: string[]; problems: string[]; moments: Pictured[] }

/** the lab's frames a second */
const FPS = 60;
/** frames for a card or a banner to settle */
const SETTLE = 20;
/** the most frames the trial may take to ready its foes and the Deep (their files load, the Deep is built and its
 *  pipelines made, on the browser's time) and to rise and come down in the Deep */
const READY_FRAMES = 2400;
/** the shares of the rise its strip is pictured at (lifting, chest leading, shards round him, high and darkening) */
const RISE_STRIP = [0.15, 0.4, 0.7, 0.95];
/** the most frames the intro's glide back may take to light the frame again once the fight is on */
const LIT_FRAMES = 60;
/** the most frames the way back may take: dark, held, lit again */
const BACK_FRAMES = 4 * 60;
/** the Deep seen wide from the free camera: from over its way back, high (m), and from off its side over the drop */
const DEEP_WIDE = [
  {
    label: 'trial-deep-wide', from: new Vec3(0, 26, 44), to: new Vec3(0, 0, -6),
    note: 'the Deep from over the way back',
  },
  {
    label: 'trial-deep-side', from: new Vec3(-46, 14, 10), to: new Vec3(0, 2, -4),
    note: 'the Deep from over the drop',
  },
];
/** where the Guardian is held for its attacks, and where the hero stands before it for each (m from the Guardian) */
const HELD_AT = new Vec3(0, 0, -10.5);
/** the wake strip's close-ups: the hero this far behind the sentinel (m), its frame's middle this high (m) and the
 *  camera this far off it (m) */
const WAKE_SHOT = { behind: 9, up: 1.5, distance: 7.5 };

/** the Guardian's whole body pictured: its frame's middle this high (m), the camera this far off it, short of where the
 *  hero stands before it (m), and how far aside of the way in he stands (rad: straight in, the camera stood in the
 *  Waking Stone) */
const DEEPSTONE_SHOT = { up: 3, distance: 19, stand: 22, aside: 0.9 };

/** where a walk is read: the guardian set at `from` walks at the hero at `to`, across the island's open south floor.
 *  Between the shrines and the stone the island's ruins leave no way 2 m wide (the sentinels' gaps), so walked at a
 *  hero across the stone the Guardian found no path and pressed into the altar's boulders, and the canary's sentinel,
 *  walking back from where the first walk left it, stood wedged: the battleground's room is phase B's; this reads the
 *  gait. */
const WALK_LANE = { from: new Vec3(-8, 0, 13), to: new Vec3(8, 0, 13) };

/** `foe` set at the lane's start, for its walk to be read along it. */
function atLane(foe: Enemy): Vec3 {
  foe.pos.copy(WALK_LANE.from);
  foe.obj.position.copy(WALK_LANE.from);
  return WALK_LANE.to;
}

/** The hero stood at a spot for `foe`'s walk to head for, facing it, seen from above: the camera keeps the walk in
 *  view, as its leg IK is off out of view (behind him over the shoulder, the read saw half of it). */
const standFor = (lab: Lab, foe: Enemy) => async (at: [number, number]): Promise<void> => {
  const facing = facingTo(at[0], at[1], foe.pos);
  await stand(lab, at, facing);
  await viewAs(lab, 'top');
  faceCamera(facing);
  settleCamera(G.player.pos);
};
/** the attacks pictured: each one's name, the turn that brings it in the
 * Guardian's bag (`deepstoneAI`: the bag's next is
 *  `turn + 1`), its warning (s), when after its warning it's pictured landing (s), the view it's seen in (from above
 *  for what lies on the floor, and the beam: over his shoulder it's seen down its length, a white blot over him), and
 *  how far from it the hero stands (m) */
const ATTACKS: readonly { name: string; turn: number; warn: number; hit: number; view: ViewMode; far: number }[] = [
  { name: 'shards', turn: -1, warn: warnOf('shards'), hit: 0.3, view: 'top', far: 6.5 },
  { name: 'beam', turn: 0, warn: warnOf('beam'), hit: 0.35, view: 'top', far: 8 },
  // (its lights far off, where a fan or a stamp wouldn't reach: the bag's third in every phase)
  { name: 'lights', turn: 1, warn: warnOf('lights'), hit: 0.35, view: 'top', far: 13 },
  // (the stamp's the bag's fourth, from its second phase)
  { name: 'quake', turn: 2, warn: warnOf('quake'), hit: 0.35, view: 'top', far: 7 },
  { name: 'swipe', turn: 0, warn: warnOf('swipe'), hit: 0.1, view: 'third', far: 2.4 },
];

/** An attack's warning (s), from the Guardian's boss kit. */
function warnOf(name: string): number {
  return ENEMIES.deepstone.bossKit?.attacks?.[name]?.warn ?? 1;
}

/** The trial's foes of a kind, in the order they came. */
export const foesOf = (type: string): Enemy[] => G.enemies.filter((e) => e.type === type && e.brain.trial === 1);

/** Each frame the hero is kept whole (the moments are of the attacks, not of his fall). */
export const kept = (): { keys: string[] } => {
  G.player.life = G.player.stats.maxLife;
  return { keys: [] };
};

/** The way from (x, z) to `to` (rad about y). */
const facingTo = (x: number, z: number, to: Vec3): number => Math.atan2(to.x - x, to.z - z);

/** The hero stood `far` m from `on` toward the way in (aside by `aside` rad), facing it, in `view`, the camera
 *  settled behind him. */
export async function standBefore(lab: Lab, on: Vec3, far: number, view: ViewMode, aside = 0.25): Promise<void> {
  const x = on.x + Math.sin(aside) * far, z = on.z + Math.cos(aside) * far;
  const facing = facingTo(x, z, on);
  await stand(lab, [x, z], facing);
  await viewAs(lab, view);
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** This moment as the player sees it, the hero kept whole while it's pictured. */
async function shot(lab: Lab, seen: Seen, label: string, note: string): Promise<void> {
  G.player.life = G.player.stats.maxLife;
  seen.moments.push(await lab.screen(label, [note]));
}

/** The page's own panels hidden now (by their style's visibility). */
export const hiddenNow = (): HTMLElement[] =>
  (Array.from(document.body.children) as HTMLElement[]).filter((el) => el.style.visibility === 'hidden');
/** the panels hidden as Begin was pressed, before the way hid any */
let hiddenAtBegin: HTMLElement[] = [];

/** Whether the page's UI is back as it was at Begin: nothing the way hid still hidden, the veil gone. */
function uiBack(): string | null {
  const veil = frameDarkened();
  if (veil > 0.01) return `the frame still ${veil.toFixed(2)} of the way to black`;
  const left = hiddenNow().filter((el) => !hiddenAtBegin.includes(el));
  if (left.length) return `${left.map((el) => el.id || el.tagName).join(', ')} left hidden`;
  return null;
}

/** After a win, a fall or the way back: he must stand in the chamber again, lit, with the page's UI back. */
export async function backInChamber(lab: Lab, seen: Seen, after: string): Promise<void> {
  await lab.until(() => G.arena.room === 'trials' && !wayStep(), BACK_FRAMES,
    `${after}: he never came back to the chamber (in ${G.arena.room})`, kept);
  // (a veil's tail may still be fading as the way ends: given a few frames, a leftover stays and is read)
  let wrong = uiBack();
  for (let n = 0; wrong && n < 40; n++) {
    await lab.step(3, kept);
    wrong = uiBack();
  }
  if (wrong) seen.problems.push(`${after}: back in the chamber, the UI not back (${wrong})`);
  if (trialUnderway()) seen.problems.push(`${after}: back in the chamber, the trial still under way`);
  // (the Guardian's gathering hushed with its foes: the Void Lance's charge it took sounded on for good, round 17)
  const sounding = deepstoneSounding();
  if (sounding)
    seen.problems.push(`${after}: back in the chamber, ${sounding} of the Guardian's gatherings still sounding`);
  seen.lines.push(
    `${after}: back before the stone in the chamber, the UI ${wrong ? 'not back' : 'back'}, ` +
      `${sounding} of the Guardian's gatherings sounding`
  );
}

/** The rise pictured as a strip at its shares, as the player sees it, and what it was seen to do. */
async function riseStrip(lab: Lab, seen: Seen): Promise<void> {
  const ground = G.player.pos.y;
  let hiddenUi = false, mostLift = 0, mostTilt = 0;
  for (const [n, share] of RISE_STRIP.entries()) {
    await lab.until(() => {
      const step = wayStep();
      return !step || step.kind !== 'rising' || step.since >= share * RISE.for;
    }, Math.round(RISE.for * FPS) + 30, 'the rise never reached its share', kept);
    if (wayStep()?.kind !== 'rising') break;
    hiddenUi ||= hiddenNow().length > hiddenAtBegin.length;
    mostLift = Math.max(mostLift, G.player.lift);
    mostTilt = Math.max(mostTilt, G.player.tilt);
    seen.moments.push(await lab.screen(`trial-rise-${n + 1}`, [`the rise, ${Math.round(share * 100)}% of it`]));
  }
  if (!hiddenUi) seen.problems.push('the rise: the page\'s panels still shown');
  // (up till his chest is a little over the stone's middle: Kenneth's round 16, "not much higher then the large
  // floating rock")
  const lifted = STONE.float + RISE.over - RISE.chest;
  if (mostLift < lifted * 0.5) seen.problems.push(`the rise: he was lifted ${mostLift.toFixed(2)} m`);
  if (mostLift > lifted * 1.15) seen.problems.push(`the rise: lifted ${mostLift.toFixed(2)} m, past the stone`);
  await drawnIn(lab, seen);
  if (mostTilt < RISE.tilt * 0.5) seen.problems.push(`the rise: he was laid back ${mostTilt.toFixed(2)} rad`);
  seen.lines.push(`the rise: the UI hidden ${hiddenUi}, lifted ${mostLift.toFixed(1)} m from ${ground.toFixed(1)}, `
    + `laid back ${mostTilt.toFixed(2)} rad`);
}

/** Drawn into the stone's black hole, pictured halfway and near its end: he must shrink as he goes. */
async function drawnIn(lab: Lab, seen: Seen): Promise<void> {
  let leastSize = 1;
  for (const share of [0.5, 0.85]) {
    await lab.until(() => {
      const step = wayStep();
      return !step || (step.kind === 'drawn' && step.since >= share * DRAWN.for) || step.kind === 'held';
    }, Math.round((RISE.for + DRAWN.for) * FPS) + 30, 'he was never drawn into the stone', kept);
    if (wayStep()?.kind !== 'drawn') break;
    leastSize = Math.min(leastSize, 1 - G.player.shrink);
    seen.moments.push(await lab.screen(`trial-drawn-${Math.round(share * 100)}`,
      [`drawn into the stone, ${Math.round(share * 100)}% of it`]));
  }
  if (leastSize > 0.6) seen.problems.push(`drawn into the stone: he stayed ${leastSize.toFixed(2)} of his size`);
  seen.lines.push(`drawn into the stone: down to ${leastSize.toFixed(2)} of his size`);
}

/** The stone's card opened by E and its Begin pressed, as a player does; then the rise (`strip`: pictured) and the
 *  frames till he's in the Deep with the trial on. */
export async function begun(lab: Lab, seen: Seen, strip = false): Promise<boolean> {
  const stone = villageObject('trialStone');
  if (!stone) throw new Error('lab: trialfight: the chamber has no stone');
  await stand(lab, stone.stand, Math.PI);
  await useByE(lab, stone, seen.problems);
  await lab.step(SETTLE);
  if (!trialsOpen()) {
    seen.problems.push('E at the stone opened no card');
    return false;
  }
  hiddenAtBegin = hiddenNow();
  // (the lab's page asks for reduced motion: the strip's rise is played with motion, the others as reduced motion
  // has it, the screen going dark and lighting again)
  if (strip) await lab.reduceMotion(false);
  try {
    await lab.clickOn(document.querySelector('#trials .tr-begin')!);
    await readiedAndRisen(lab, seen, strip);
  } finally {
    if (strip) await lab.reduceMotion(true);
  }
  if (!TRIAL.on) {
    seen.problems.push(`Begin: the trial wasn't on ${READY_FRAMES} frames later (in ${G.arena.room})`);
    return false;
  }
  if (G.arena.room !== 'trialsDeep') seen.problems.push(`Begin: the trial on in ${G.arena.room}, not the Deep`);
  // (the intro's camera given back through a fade as the fight begins, round 28: its dip let go first)
  for (let frame = 0; frame < LIT_FRAMES && frameDarkened() > 0.01; frame++) await lab.step(1, kept);
  const wrong = uiBack();
  if (wrong) seen.problems.push(`Begin: in the Deep, the UI not back (${wrong})`);
  return true;
}

/** Begin's readying, the rise (`strip`: pictured) and the frames till the trial's on in the Deep. */
async function readiedAndRisen(lab: Lab, seen: Seen, strip: boolean): Promise<void> {
  // (readied on the browser's time, the Deep built the first time; then the rise)
  for (let frame = 0; frame < READY_FRAMES && !wayStep() && !TRIAL.on; frame++) {
    await lab.step(1, kept);
    await new Promise((resolve) => setTimeout(resolve));
  }
  if (trialsOpen()) seen.problems.push('Begin left the stone\'s card up');
  if (strip && wayStep()) await riseStrip(lab, seen);
  // (the Deep readied under the dark, on the browser's time)
  await untilOnBrowserTime(lab, () => TRIAL.on, READY_FRAMES, 'the trial never came on', kept)
    .catch(() => undefined);
}

/** The Deep's way back used as a player uses it, mid-fight: the trial called off, he's put back in the chamber. */
export async function leftByTheWayBack(lab: Lab, seen: Seen): Promise<void> {
  const out = villageObject('trialsDeepOut');
  if (!out) {
    seen.problems.push('the Deep has no way back');
    return;
  }
  await stand(lab, out.stand, 0);
  seen.problems.push(...await holdThroughDoor(lab, out, seen.moments, null));
  await backInChamber(lab, seen, 'the way back');
}

/** Keep the same three-quarter framing for both rigs. Stay inside the nearest columns and clear of the hero. */
async function portrait(lab: Lab, seen: Seen, foe: Enemy): Promise<void> {
  const height = foe.model.height, angle = foe.facing + 0.38;
  const eye = foe.pos.clone().setY(height * 0.56);
  eye.x += Math.sin(angle) * height * 1.44;
  eye.z += Math.cos(angle) * height * 1.44;
  showUi(false);
  try {
    seen.moments.push(await fromFreeCamera(lab, `trial-${foe.type}-portrait`, eye, foe.pos.clone().setY(height * 0.52),
      'helm, chest and gauntlets from the front'));
  } finally {
    showUi(true);
  }
}

/** Fixed views of the same masonry above the stair and in the Deep, with the boss bar clear of the broken tops. */
async function columns(lab: Lab, seen: Seen, village: boolean): Promise<void> {
  showUi(false);
  try {
    if (village) {
      seen.moments.push(await fromFreeCamera(lab, 'trial-colonnade', new Vec3(8.8, 2.15, -35.3),
        new Vec3(6.2, 1.65, -41.4), 'the colonnade east of the Sunken Stair'));
      return;
    }
    const a = TRIAL_ARENA.columns[0], r = TRIAL_ARENA.columnReach;
    const centre = new Vec3(STONE.x + Math.sin(a) * r, 1.4, STONE.z + Math.cos(a) * r);
    seen.moments.push(await fromFreeCamera(lab, 'trial-column', centre.clone().add(new Vec3(-2.3, 0.4, -3.6)),
      centre, 'beam cover at eye level, including the fallen drum'));
    seen.moments.push(await fromFreeCamera(lab, 'trial-column-break', centre.clone().add(new Vec3(2.2, 3.5, 2.6)),
      centre, 'the broken crown and the base from above'));
  } finally {
    showUi(true);
  }
}

/** The sentinels: standing as statues, the first waking, then each struck down as it wakes till the Guardian comes. */
async function sentinels(lab: Lab, seen: Seen, canary: boolean): Promise<Enemy | null> {
  const all = foesOf('sentinel');
  if (all.length !== TRIAL_ARENA.sentinels.length) seen.problems.push(`${all.length} sentinels stood, not 4`);
  const statues = all.filter((e) => e.brain.dormant === 1 && e.invulnerable).length;
  seen.lines.push(`Begin pressed: ${all.length} sentinels on their plinths, ${statues} standing as statues`);
  const first = all[0];
  if (!first) return null;
  // (the island from above, the statues on their plinths round the columns)
  await viewAs(lab, 'top');
  await lab.step(SETTLE, kept);
  await shot(lab, seen, 'trial-statues', 'the sentinels standing as statues, the columns round the stone');
  // (the hero behind it, facing its way: a close-up's front is his facing's, so the strip looks it in the face, and
  // over his shoulder a column or he himself hid it)
  const behind = WAKE_SHOT.behind;
  await stand(lab, [first.pos.x - Math.sin(first.facing) * behind, first.pos.z - Math.cos(first.facing) * behind],
    first.facing);
  const wakeAt = first.brain.wakeAt ?? G.time;
  await lab.until(() => first.action?.name === 'wake', Math.max(2, Math.ceil((wakeAt - G.time) * FPS) + 3),
    'the first sentinel never began its rise', kept);
  for (const [n, share] of WAKE_STRIP.entries()) {
    const time = share * SENTINEL.wake;
    await lab.step(Math.max(1, Math.round((time - (first.action?.t ?? 0)) * FPS)), kept);
    const action = first.action;
    if (action?.name !== 'wake' || Math.abs(action.t - time) > 2 / FPS)
      seen.problems.push('wake strip missed the rise at ' + Math.round(share * 100) + '%');
    G.player.life = G.player.stats.maxLife;
    const centre = first.pos.clone().setY(WAKE_SHOT.up);
    seen.moments.push(lab.picture(`trial-sentinel-wakes-${n + 1}`, ['front', 'leftHigh'],
      [`a sentinel waking, ${Math.round(share * 100)}% of its rise`], { at: centre, distance: WAKE_SHOT.distance }));
  }
  if (first.brain.dormant === 1) seen.problems.push('the first sentinel hadn\'t woken after its time');
  await lab.until(() => first.action?.name !== 'wake', 3 * FPS, 'the sentinel never finished waking', kept);
  // (its throw held off while its walk is read: walking at him from the lane's far end, it stopped to throw)
  first.brain.hurlAt = Infinity;
  await portrait(lab, seen, first);
  seen.lines.push(walkLine('a Sentinel', await readWalk(lab, first, atLane(first), standFor(lab, first)),
    seen.problems));
  if (canary) {
    Object.assign(GUARDIAN_WALK, { snap: SNAPPED, ik: 0 });
    try {
      seen.lines.push(walkLine('a Sentinel (snapped)', await readWalk(lab, first, atLane(first),
        standFor(lab, first)), seen.problems, true));
    } finally {
      Object.assign(GUARDIAN_WALK, { snap: 0, ik: 1 });
    }
  }
  // (its slash and its stone, each pictured and its warning held true: trialBlows.ts)
  await sentinelBlows(lab, first, seen, canary);
  // (each struck down once it's awake; the Guardian comes once all are down, or he comes near it: round 28)
  let deepstone: Enemy | null = null;
  for (let frame = 0; frame < 24 * FPS && !deepstone; frame++) {
    for (const e of all) if (e.alive && e.brain.dormant !== 1 && !e.action) e.takeDamage(e.maxLife * 4);
    await lab.step(1, kept);
    // (kneeling behind the stone since the intro: come once it's off its knee)
    const kneeling = foesOf('deepstone')[0];
    deepstone = kneeling && kneeling.action?.name !== 'dormant' ? kneeling : null;
  }
  const down = all.filter((e) => !e.alive).length;
  if (!deepstone) seen.problems.push(`the Guardian never came (${down} sentinels down)`);
  else seen.lines.push(`the Guardian came with ${down} sentinels down, entering ${deepstone.action?.name === 'wake'}`);
  return deepstone;
}

/** The Guardian's entrance and it close up. */
async function deepstoneClose(lab: Lab, seen: Seen, deepstone: Enemy, canary: boolean): Promise<void> {
  await standBefore(lab, deepstone.pos, 9, 'third');
  await lab.step(Math.round(TRIAL_FIGHT.enters * 0.3 * FPS), kept);
  await shot(lab, seen, 'trial-deepstone-comes', 'the Guardian striding in, its runes round it');
  await lab.step(Math.round(TRIAL_FIGHT.enters * FPS), kept);
  if (deepstone.invulnerable) seen.problems.push('the Guardian was still struck-proof after its entrance');
  for (const e of foesOf('sentinel')) if (e.alive) e.takeDamage(e.maxLife * 4);
  // (its walk, its attacks held off)
  const walk = await readWalk(lab, deepstone, atLane(deepstone), standFor(lab, deepstone), () => { deepstone.cd = 99; },
    'trial-deepstone-walk-legs');
  seen.lines.push(walkLine('the Guardian', walk, seen.problems));
  if (walk.pictured) seen.moments.push(walk.pictured);
  // (its canary: the tabards and tassets held still, which the thighs must then read through)
  if (canary) {
    Object.assign(GUARDIAN_WALK, { skirts: 0 });
    try {
      const still = await readWalk(lab, deepstone, atLane(deepstone), standFor(lab, deepstone), () => {
        deepstone.cd = 99;
      });
      const line = walkLine('the Guardian (skirts still)', still, []);
      if (still.clip.frames) seen.lines.push(`${line}: canary caught`);
      else seen.problems.push(`canary missed: its legs never read through its still tabards and tassets (${line})`);
    } finally {
      Object.assign(GUARDIAN_WALK, { skirts: 1 });
    }
  }
  await standBefore(lab, HELD_AT, 5.5, 'third', 0.4);
  deepstone.cd = 99;
  await lab.step(SETTLE, holding(deepstone));
  await shot(lab, seen, 'trial-deepstone-close', 'the Deepstone Guardian close up');
  // (and face on through his eyes, nothing of him between: its whole height in the view from 8 m)
  await standBefore(lab, HELD_AT, 8, 'first', 0);
  await lab.step(SETTLE, holding(deepstone));
  await shot(lab, seen, 'trial-deepstone-front', 'the Deepstone Guardian face on, through his eyes');
  await portrait(lab, seen, deepstone);
  // (and its whole body framed on itself, from its side and above, he stood off past the camera: the over-the-shoulder
  // shot shows its back over his, and from before it the camera stood in the Waking Stone's lightning)
  await standBefore(lab, HELD_AT, DEEPSTONE_SHOT.stand, 'third', DEEPSTONE_SHOT.aside);
  await lab.step(SETTLE, holding(deepstone));
  seen.moments.push(
    lab.picture('trial-deepstone-whole', ['left', 'leftHigh'], ['the Deepstone Guardian, its whole body'], {
      at: deepstone.pos.clone().setY(DEEPSTONE_SHOT.up),
      distance: DEEPSTONE_SHOT.distance,
    })
  );
  // (and from behind and before, close, where its plates' insides showed: Kenneth's round 16 saw its gold rims float
  // round its limbs as hoops and its lames as black flaps from there)
  seen.moments.push(
    lab.picture('trial-deepstone-back', ['back', 'front'], ['the Deepstone Guardian from behind and before'], {
      at: deepstone.pos.clone().setY(DEEPSTONE_SHOT.up),
      distance: DEEPSTONE_SHOT.distance * 0.75,
    })
  );
}

/** Each frame the Guardian held where its attacks are pictured, facing the hero, and the hero whole. */
const holding = (deepstone: Enemy) => () => {
  deepstone.pos.x = HELD_AT.x;
  deepstone.pos.z = HELD_AT.z;
  return kept();
};

/** One attack brought on: pictured mid-warning and as it lands. */
async function attack(lab: Lab, seen: Seen, deepstone: Enemy, which: (typeof ATTACKS)[number]): Promise<void> {
  await standBefore(lab, HELD_AT, which.far, which.view, which.view === 'top' ? 0.2 : 0.35);
  // (the stamp comes from its second phase on: its first plate cracked off)
  if (which.name === 'quake' && deepstone.bossPhase < 1) fx('bossPhase', deepstone.id, 1);
  deepstone.cancelAction();
  Object.assign(deepstone.brain, { turn: which.turn, close: which.name === 'swipe' ? 0 : 2 });
  deepstone.cd = 0;
  await lab.until(() => deepstone.action?.name === which.name, 3 * FPS, `the Guardian never began its ${which.name}`,
    holding(deepstone));
  await lab.step(Math.round(which.warn * 0.6 * FPS), holding(deepstone));
  await shot(lab, seen, `trial-${which.name}-warning`, `its ${which.name}, mid-warning`);
  // (what the picture stepped is taken off the wait to its landing)
  const left = deepstone.action ? which.warn - deepstone.action.t : 0;
  await lab.step(Math.max(1, Math.round((left + which.hit) * FPS)), holding(deepstone));
  await shot(lab, seen, `trial-${which.name}-lands`, `its ${which.name}, landing`);
  seen.lines.push(`its ${which.name}: warned ${which.warn.toFixed(2)} s, pictured warning and landing`);
  deepstone.cd = 99;
  await lab.step(FPS, holding(deepstone));
}

/** Stand in the outer lane until the wave arrives, then in the overlap near the caster. Even there a single
 *  cast may only hit once. The canary stands in the centre instead, which must hit before the outer beat. */
async function shardTiming(lab: Lab, seen: Seen, boss: Enemy, canary: boolean): Promise<void> {
  const s = DEEPSTONE.shards, outer = (s.lanes - 1) / 2, hold = holding(boss);
  const hits = GUARDIAN_HITS.met;
  boss.cancelAction();
  boss.cd = 99;
  const cast = (distance: number, angle: number) => {
    G.player.pos.set(HELD_AT.x + distance * Math.sin(angle), 0, HELD_AT.z + distance * Math.cos(angle));
    hits.shards = 0;
    fx('shardFan', boss.id, HELD_AT.x, HELD_AT.z, 0, boss.damage);
  };
  const distance = 8, wait = Math.round(((distance - s.start) / s.speed + (outer - 0.5) * s.gap) * FPS);
  const whole = Math.ceil((s.length / s.speed + outer * s.gap) * FPS) + 2;
  cast(distance, outer * s.spread);
  await lab.step(wait, hold);
  const early = hits.shards;
  await lab.step(whole - wait, hold);
  const landed = hits.shards;
  cast(2.4, 0);
  await lab.step(whole, hold);
  seen.lines.push(
    `crystal fan: outer lane before its beat ${early}, after ${landed}, overlapping lanes ${hits.shards}`
  );
  if (early || landed !== 1 || hits.shards !== 1)
    seen.problems.push('the crystal fan hit early, missed or hit twice');
  if (canary) {
    cast(distance, 0);
    await lab.step(wait, hold);
    if (!hits.shards) seen.problems.push('canary missed: the centre lane had not struck by the outer lane check');
    await lab.step(whole - wait, hold);
  }
}

/** The beam's meshes as drawn, if one burns. */
const beamMeshes = (): Node[] => G.scene.children.filter((n) => n.name === 'deepstone beam');

/** The circles standing on the line from `from` to `to` (the column, and the fallen drum lying behind it). */
function circlesBetween(from: Vec3, to: Vec3): Obstacle[] {
  const way = to.clone().sub(from).setY(0);
  const long = way.length();
  way.normalize();
  return G.arena.obstacles.filter((o) => {
    const along = (o.x - from.x) * way.x + (o.z - from.z) * way.z;
    const off = Math.abs((o.x - from.x) * way.z - (o.z - from.z) * way.x);
    return along > 0 && along < long + o.r && off < o.r + 0.3;
  });
}

/** The beam fired at a hero behind a column: it must stop short of him and hurt him not at all (`taken`, every
 *  circle on its line out, for the canary: it must reach him). */
async function behindColumn(lab: Lab, deepstone: Enemy, taken: boolean): Promise<{ line: string; stopped: boolean }> {
  // (the column on the Guardian's right as it faces the way in, and the hero 1.6 m behind it from the Guardian)
  const a = TRIAL_ARENA.columns[4];
  const col = new Vec3(
    STONE.x + Math.sin(a) * TRIAL_ARENA.columnReach,
    0,
    STONE.z + Math.cos(a) * TRIAL_ARENA.columnReach
  );
  const away = col.clone().sub(HELD_AT).normalize();
  const at = col.clone().addScaledVector(away, 1.6);
  const circles = circlesBetween(HELD_AT, at);
  const obstacles = G.arena.obstacles;
  if (taken) for (const o of circles) obstacles.splice(obstacles.indexOf(o), 1);
  try {
    await stand(lab, [at.x, at.z], Math.atan2(-away.x, -away.z));
    deepstone.cancelAction();
    Object.assign(deepstone.brain, { turn: 0, close: 2 });
    deepstone.cd = 0;
    await lab.until(
      () => deepstone.action?.name === 'beam',
      3 * FPS,
      'the Guardian never began its beam',
      holding(deepstone)
    );
    const life = G.player.stats.maxLife;
    let least = life, length = 0;
    const toHim = Math.hypot(at.x - HELD_AT.x, at.z - HELD_AT.z);
    await lab.step(Math.round((warnOf('beam') + DEEPSTONE.beam.life * 0.6) * FPS), () => {
      deepstone.pos.x = HELD_AT.x;
      deepstone.pos.z = HELD_AT.z;
      least = Math.min(least, G.player.life);
      const beam = beamMeshes()[0];
      if (beam) length = Math.max(length, beam.scale.z);
      return { keys: [] };
    });
    G.player.life = life;
    const stopped = length > 0 && length < toHim - 0.5 && least >= life;
    return {
      line:
        `the beam at a hero behind a column${taken ? ` (${circles.length} things in its way taken away)` : ''}: ` +
        `${length.toFixed(1)} m of the ` +
        `${toHim.toFixed(1)} m to him, he lost ${Math.round(life - least)} of ${Math.round(life)}`,
      stopped,
    };
  } finally {
    if (taken) obstacles.push(...circles);
  }
}

/** how long the gathering begun as he falls would sound (s): past the way back, so only a hush ends it in time */
const FALL_GATHERS = 30;

/** A fall: the guardians go still, he stays down while he's in the Deep (round 17, Kenneth: "When you die you must
 *  stay down": he was raised as the way back began, and stood up there before the veil came) and is raised under its
 *  dark with them gone, the trial over. */
async function fall(lab: Lab, seen: Seen): Promise<void> {
  // (a gathering begun as he falls, long enough to outlast the way back: the foes' clearing must hush it)
  deepstoneSounds.charge(FALL_GATHERS);
  const gathering = deepstoneSounding();
  G.player.die();
  let upInDeep = 0;
  const watch = (): void => {
    if (G.player.alive && G.arena.room !== 'trials') upInDeep++;
  };
  await lab.step(Math.round((TRIAL_FIGHT.liesFor + 0.5) * FPS), kept, watch);
  const downAfterLying = !G.player.alive;
  await lab.until(() => {
    watch();
    return G.arena.room === 'trials';
  }, BACK_FRAMES, 'a fall: he never came back to the chamber', kept);
  const raised = G.player.alive;
  await backInChamber(lab, seen, 'a fall');
  const left = G.enemies.filter((e) => e.brain.trial === 1).length;
  if (upInDeep) seen.problems.push(`a fall: he stood up in the Deep for ${upInDeep} frames before it went dark`);
  if (!raised || left) seen.problems.push(`a fall: raised ${raised}, ${left} guardians left`);
  seen.lines.push(`a fall: down ${downAfterLying ? 'still' : 'no longer'} after lying ${TRIAL_FIGHT.liesFor} s, `
    + `up in the Deep ${upInDeep} frames, raised in the chamber ${raised}, ${left} guardians left, `
    + `${gathering} of the Guardian's gatherings sounding as he fell`);
  if (!gathering) seen.problems.push('a fall: none of the Guardian\'s gatherings sounding as he fell (no audio here?)');
}

/** A win: every guardian down, the quest done, the trial over a moment after. */
async function win(lab: Lab, seen: Seen): Promise<void> {
  for (const e of G.enemies.filter((f) => f.brain.trial === 1)) e.takeDamage(e.maxLife * 4);
  await lab.step(SETTLE, kept);
  const done = trialsOf().done;
  await lab.until(victoryPlaying, Math.ceil((TRIAL_FIGHT.winPause + 1) * FPS), 'victory scene never began', kept);
  await holdToSkip(lab, victoryPlaying, kept);
  await lab.until(() => G.arena.room === 'trials', 900, 'victory never brought him back', kept);
  if (!done) seen.problems.push('every guardian down, and the quest not done');
  seen.lines.push(`a win: the quest ${done ? 'done' : 'not done'}`);
  await backInChamber(lab, seen, 'a win');
}

/** Exercise the Trial fight in the Guardian’s Deep. */
export async function trialFight(lab: Lab, options: TrialFightOptions): Promise<Report> {
  if (options.pressure) return (await import('./trialPressure')).trialPressure(lab, options.canary);
  await toVillage(lab);
  if (!builtRoom('trials')) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  lab.drawing = true;
  const seen: Seen = { lines: [], problems: [], moments: [] };
  seen.lines.push(villageMusicLine(seen.problems));
  await columns(lab, seen, true);
  await intoChamber(lab);
  await heardIn(lab, CAVE.chamber);
  seen.lines.push(musicLine('in the chamber', CAVE.chamber, seen.problems));
  if (options.canary) seen.lines.push(musicCanaryLine(seen.problems));
  if (!await begun(lab, seen, true)) {
    return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
  }
  // The wide views take longer than the first wake. Hold the clocks just for
  // those views so the wake strip photographs a real rise, never an idle walk.
  const clocks = foesOf('sentinel').map((e) => ({ e, left: (e.brain.wakeAt ?? G.time) - G.time }));
  for (const { e } of clocks) e.brain.wakeAt = Infinity;
  await heardIn(lab, CAVE.deep);
  seen.lines.push(musicLine('in the Deep', CAVE.deep, seen.problems));
  // (the Deep as he comes down in it, from above and over his shoulder)
  await viewAs(lab, 'top');
  await lab.step(SETTLE, kept);
  await shot(lab, seen, 'trial-deep-arrived', 'come down in the Guardian\'s Deep');
  seen.lines.push(costLine(lab, 'in the Deep from above'));
  await viewAs(lab, 'third');
  await lab.step(SETTLE, kept);
  await shot(lab, seen, 'trial-deep-over-shoulder', 'the Deep over his shoulder, the stone ahead');
  seen.lines.push(costLine(lab, 'in the Deep over his shoulder'));
  for (const view of DEEP_WIDE) seen.moments.push(await fromFreeCamera(lab, view.label, view.from, view.to, view.note));
  await columns(lab, seen, false);
  for (const { e, left } of clocks) e.brain.wakeAt = G.time + left;
  const deepstone = await sentinels(lab, seen, options.canary);
  if (deepstone) {
    await deepstoneClose(lab, seen, deepstone, options.canary);
    for (const which of ATTACKS) await attack(lab, seen, deepstone, which);
    await shardTiming(lab, seen, deepstone, options.canary);
    await deepstoneSmite(lab, deepstone, HELD_AT, seen, options.canary);
    const held = await behindColumn(lab, deepstone, false);
    seen.lines.push(held.line);
    if (!held.stopped) seen.problems.push(`a column didn't keep the beam off him: ${held.line}`);
    // (its beam as wide as it hurts, the warning's lane too; the canary draws it as before round 18)
    await standBefore(lab, HELD_AT, 8, 'top', 0.2);
    const widths = await beamWidths(lab, deepstone, holding(deepstone), false);
    seen.lines.push(widths.line);
    seen.problems.push(...widths.problems);
    if (options.canary) {
      const old = await beamWidths(lab, deepstone, holding(deepstone), true);
      seen.lines.push(`the old beam: ${old.line}`);
      if (old.problems.length) seen.lines.push(`canary caught: ${old.problems.join('; ')}`);
      else seen.problems.push('canary missed: the old beam read as wide as it hurts');
    }
    // (its last phase: the plates cracked off, the lantern blazing)
    fx('bossPhase', deepstone.id, 1);
    fx('bossPhase', deepstone.id, 2);
    await standBefore(lab, HELD_AT, 5.5, 'third', 0.4);
    await lab.step(SETTLE, holding(deepstone));
    await shot(lab, seen, 'trial-deepstone-cracked', 'its plates cracked off, the lantern bare');
    if (options.canary) {
      const bare = await behindColumn(lab, deepstone, true);
      seen.lines.push(bare.line);
      if (bare.stopped) seen.problems.push('canary missed: with its way cleared the beam still stopped short');
      else seen.lines.push('canary caught: with its way cleared the beam reached him');
    }
    await win(lab, seen);
  }
  // (and again, to fall in it; and again, to leave it by the way back)
  if (await begun(lab, seen)) await fall(lab, seen);
  if (await begun(lab, seen)) await leftByTheWayBack(lab, seen);
  return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
}
