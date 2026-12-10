// `lab trialbegin`: nothing of the Trial's fight before he has begun it and arrived (Kenneth's round 19: "Fight scene
// should not begin until you actually begin trial"). Read frame by frame, as the game sends it out:
// - in the chamber, and with the Deep built and walked into without Begin (as `?go=boss` loads it, and the lab's
//   own boots do): no trial foe in the world, the fight's flag off, the Deep's fight music not wanted;
// - Begin pressed on the stone's card, with motion: the rise, the stone's black hole, the dark, the Deep lit by its
//   intro (round 24). Till he stands in the Deep and the way is done, none of the fight: no foe, no flag, no music;
//   and no guardian awake before `TRIAL_FIGHT.firstWake` after that;
// - left by the Deep's way back and begun again: the guardians back on their plinths, all four asleep, no Guardian.
// - the way's order (round 19: "Begin, levitate, full animation, sucked into the stone, dark screen with the Deep
//   loading under it, fade up into the Deep"): the rise, the drawing in, the dark, then the Deep; nothing readied
//   (the fight's loading, `isReadying`) but under the full dark, the Deep never shown till it's readied, and the
//   longest frame and long task by the browser's clock, while the screen is seen and under the dark (`SEEN_MOST`).
// Its canary lets the fight start as he's put down under the dark (`TRIAL_HOLD.untilLit` off) and readies the Deep
// before the rise (`readyFirst`), over the chamber: both must be caught.
import type { Lab, Pictured, Report } from './lab';
import { stand, useByE, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { acceptTrials, openRuins, trialsOf, wakeChamber } from '../../../src/game/trialsQuest';
import { TRIAL_FIGHT, TRIAL_HOLD } from '../../../src/game/trialFight';
import { wayStep } from '../../../src/game/trialRise';
import { TRIAL, trialFoe } from '../../../src/game/trialState';
import { caveMusic } from '../../../src/game/caveMusic';
import { intoRoomNow } from '../../../src/game/rooms';
import { CAVE } from '../../../src/data/music';
import { ENEMIES } from '../../../src/data/enemies';
import { CRACK, TRIALS_WAVE } from '../../../src/data/trials';
import { frameDarkened } from '../../../src/core/renderer';
import { isReadying } from '../../../src/game/warm';
import { trialsOpen } from '../../../src/ui/screens/trials/trials';

/** What `lab trialbegin` is asked. */
export interface TrialBeginOptions { canary: boolean }

/** the game's frames a second (the lab's clock) */
const FPS = 60;
/** frames stood in the Deep without Begin, and after the fight came on, watching */
const WATCH = 240;
/** the most frames from Begin to the fight on (the Deep readied on the browser's time, the whole way with motion) */
const MOST_FRAMES = 3000;
/** the longest a frame may take while the screen is seen on the way (ms, by the browser's clock: a hitch) */
const SEEN_MOST = 120;
/** how dark the screen must be for a frame to count as unseen */
const UNSEEN = 0.99;
/** where the fight is fought */
const DEEP = 'trialsDeep';

/** What of the fight is in the game this frame. */
interface FightNow { foes: number; awake: number; on: boolean; music: boolean }

/** The fight as the game has it now: its foes in the world (and awake), its flag, the Deep's music wanted. */
function fightNow(): FightNow {
  const foes = G.enemies.filter((e) => trialFoe(e) && e.alive);
  return {
    // (the Guardian kneels from the intro on, `dormant` its action, not its brain's: game/trialIntro.ts)
    foes: foes.length, awake: foes.filter((e) => !e.brain.dormant && e.action?.name !== 'dormant').length, on: TRIAL.on,
    music: caveMusic()?.track === CAVE.deep,
  };
}

/** A Begin's frames: the one he arrived in lit, the one the fight first came in, the first a guardian woke in (-1:
 *  none), and how the way went. */
interface BeginRead { arrivedAt: number; cameAt: number; wokeAt: number; way: WayRead }

/** How Begin's way went: its steps in order, the frames readied while seen, the Deep shown before it was readied, and
 *  the longest frame and long task seen and unseen (ms). */
interface WayRead {
  steps: string[]; readiedSeen: number; deepEarly: number; seenMs: number; darkMs: number; seenTask: number;
  darkTask: number; frames: Window[];
}
/** a frame's window by the browser's clock, and whether it was seen */
interface Window { from: number; to: number; seen: boolean }

/** The browser's own clock (the page's `performance.now` is the lab's). */
const realNow = (): number => window.__labClock.realNow();

/** A way read afresh. */
const freshWay = (): WayRead => ({
  steps: [], readiedSeen: 0, deepEarly: 0, seenMs: 0, darkMs: 0, seenTask: 0, darkTask: 0, frames: [],
});

/** One frame of the way: its step, what was readied and shown, its time (from `from` on the browser's clock). */
function readWayFrame(way: WayRead, from: number): void {
  const to = realNow(), seen = frameDarkened() < UNSEEN, step = wayStep()?.kind;
  way.frames.push({ from, to, seen });
  if (step && way.steps[way.steps.length - 1] !== step) way.steps.push(step);
  if (isReadying() && seen) way.readiedSeen++;
  if (G.arena.room === DEEP && isReadying()) way.deepEarly++;
  if (seen) way.seenMs = Math.max(way.seenMs, to - from);
  else way.darkMs = Math.max(way.darkMs, to - from);
}

/** The long tasks of the way, each counted seen or unseen by the frame it fell in, or between frames by the last
 *  frame drawn before it, which the screen shows while it runs (the Deep's walk grid, made as he's put down under the
 *  dark in a promise's turn between two dark frames, read as seen in one run in three); before any frame, seen. */
function taskSeen(way: WayRead, start: number, ms: number): void {
  const frame = way.frames.find((w) => start >= w.from && start < w.to) ?? lastBefore(way.frames, start);
  if (!frame || frame.seen) way.seenTask = Math.max(way.seenTask, ms);
  else way.darkTask = Math.max(way.darkTask, ms);
}

/** The last of `frames` drawn before `start` (the browser's clock), or none. */
function lastBefore(frames: readonly Window[], start: number): Window | undefined {
  let last: Window | undefined;
  for (const frame of frames) {
    if (frame.to <= start) last = frame;
  }
  return last;
}

/** Whether any of the fight is in the game. */
const anyFight = (now: FightNow): boolean => now.foes > 0 || now.on || now.music;

/** The fight's parts as a line. */
const said = (now: FightNow): string =>
  `${now.foes} foes (${now.awake} awake), the fight ${now.on ? 'on' : 'off'}, the Deep's music ${now.music ? 'wanted' : 'not'}`;

/** Whether he has arrived: in the Deep and the way done. Since round 24 the way ends still black and the intro
 *  lights the screen on its first shot (game/trialIntro.ts), so the guardians it shows stand as the black lifts: the
 *  fight must not come before the way is done (its canary brings it as he's put down, the way still holding dark). */
const arrived = (): boolean => G.arena.room === DEEP && !wayStep();

/** Into the chamber by the sunken stair, as a player goes. */
async function intoChamber(lab: Lab): Promise<void> {
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false, key: false, open: false });
  acceptTrials();
  // (the Sunken Key turned without its cutscene, lab ruinswake's: round 20)
  openRuins();
  wakeChamber(); // (the chamber awake: its waking is `lab chamberwake`'s)
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: trialbegin: the village has no crack');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the crack never took him down');
}

/** `frames` frames watched: a problem for any frame with any of the fight, `where` naming them. */
async function watchedQuiet(lab: Lab, frames: number, where: string, problems: string[]): Promise<string> {
  let seen = 0, first = '';
  for (let frame = 0; frame < frames; frame++) {
    await lab.step(1);
    const now = fightNow();
    if (!anyFight(now)) continue;
    seen++;
    first ||= `frame ${frame}: ${said(now)}`;
  }
  if (seen) problems.push(`${where}: the fight in ${seen} of ${frames} frames (first ${first})`);
  return `${where}: ${seen ? `the fight in ${seen} frames` : 'nothing of the fight'} over ${frames} frames`;
}

/** The Deep built and walked into without Begin, and back to the chamber: nothing of the fight. */
async function deepWithoutBegin(lab: Lab, problems: string[]): Promise<string> {
  if (!G.arena.roomIsBuilt(DEEP)) await G.arena.buildRoom(DEEP);
  const built = await watchedQuiet(lab, 30, 'the Deep built, still in the chamber', problems);
  intoRoomNow(DEEP);
  const inDeep = await watchedQuiet(lab, WATCH, 'in the Deep without Begin', problems);
  intoRoomNow('trials');
  await lab.step(10);
  return `${built}; ${inDeep}`;
}

/** The stone's card opened by E and its Begin pressed, then each frame till the fight has been on `WATCH` frames:
 *  the frame each part of it first came, and whether he had arrived by then. */
async function begunAndWatched(lab: Lab, label: string, problems: string[], moments: Pictured[]): Promise<BeginRead> {
  const stone = villageObject('trialStone');
  if (!stone) throw new Error('lab: trialbegin: the chamber has no stone');
  await stand(lab, stone.stand, Math.PI);
  await useByE(lab, stone, problems);
  await lab.step(20);
  if (!trialsOpen()) throw new Error('lab: trialbegin: E at the stone opened no card');
  await lab.clickOn(document.querySelector('#trials .tr-begin')!);
  let arrivedAt = -1, cameAt = -1, wokeAt = -1, early = '';
  const way = freshWay(), tasks: { start: number; ms: number }[] = [];
  const observer = new PerformanceObserver((list) => {
    for (const e of list.getEntries()) tasks.push({ start: e.startTime, ms: e.duration });
  });
  observer.observe({ type: 'longtask', buffered: false });
  for (let frame = 0; frame < MOST_FRAMES; frame++) {
    const from = realNow();
    await lab.step(1);
    // (the Deep readied on the browser's time)
    await new Promise((resolve) => setTimeout(resolve));
    if (arrivedAt < 0) readWayFrame(way, from);
    const now = fightNow(), here = arrived();
    if (here && arrivedAt < 0) arrivedAt = frame;
    if (anyFight(now) && cameAt < 0) {
      cameAt = frame;
      if (!here) early = `${said(now)} in ${G.arena.room}, the way at ${wayStep()?.kind ?? 'none'}, `
        + `the screen ${frameDarkened().toFixed(2)} dark`;
    }
    if (now.awake && wokeAt < 0) wokeAt = frame;
    if (cameAt >= 0 && frame - cameAt > WATCH && wokeAt >= 0) break;
  }
  observer.disconnect();
  for (const task of tasks) taskSeen(way, task.start, task.ms);
  judgeWay(label, way, problems);
  if (arrivedAt < 0) problems.push(`${label}: he never arrived in the Deep`);
  if (cameAt < 0) problems.push(`${label}: the fight never came on`);
  if (early) problems.push(`${label}: the fight came before he had arrived: ${early}`);
  const leastWake = Math.round(TRIAL_FIGHT.firstWake * FPS * 0.9);
  if (wokeAt >= 0 && arrivedAt >= 0 && wokeAt - arrivedAt < leastWake) {
    problems.push(`${label}: a guardian woke ${wokeAt - arrivedAt} frames after he arrived (at least ${leastWake})`);
  }
  moments.push(await lab.screen(`${label}-arrived`, [`${label}: in the Deep, the fight on`]));
  return { arrivedAt, cameAt, wokeAt, way };
}

/** the way's steps as they must come, with motion (the Deep readied under 'held', the intro lighting it after) */
const WAY_ORDER = 'rising, drawn, held';

/** The way's rules: its order, nothing readied while seen, the Deep never shown unreadied, no hitch seen. */
function judgeWay(label: string, way: WayRead, problems: string[]): void {
  const order = way.steps.join(', ');
  if (order !== WAY_ORDER) problems.push(`${label}: the way went ${order}, not ${WAY_ORDER}`);
  if (way.readiedSeen) problems.push(`${label}: the Deep readied over ${way.readiedSeen} frames seen`);
  if (way.deepEarly) problems.push(`${label}: the Deep shown ${way.deepEarly} frames before it was readied`);
  if (way.seenMs > SEEN_MOST) problems.push(`${label}: a frame seen took ${way.seenMs.toFixed(0)} ms`);
  if (way.seenTask > SEEN_MOST) problems.push(`${label}: a long task seen took ${way.seenTask.toFixed(0)} ms`);
}

/** The way in a line. */
const wayLine = (way: WayRead): string => `the way ${way.steps.join(' > ')}, readied while seen over `
  + `${way.readiedSeen} frames; the longest frame ${way.seenMs.toFixed(0)} ms seen, ${way.darkMs.toFixed(0)} ms under `
  + `the dark; the longest long task ${way.seenTask.toFixed(0)} ms seen, ${way.darkTask.toFixed(0)} ms under the dark`;

/** The Deep's way back used as a player uses it: he's back in the chamber, the fight gone. */
async function leftByWayBack(lab: Lab, problems: string[]): Promise<string> {
  const out = villageObject('trialsDeepOut');
  if (!out) throw new Error('lab: trialbegin: the Deep has no way back');
  await stand(lab, out.stand, 0);
  problems.push(...await holdThroughDoor(lab, out, [], null));
  await lab.until(() => G.arena.room === 'trials' && !wayStep(), MOST_FRAMES, 'the way back never came back');
  return watchedQuiet(lab, 60, 'back in the chamber', problems);
}

/** `lab trialbegin`: the fight held till Begin and his arrival, and begun afresh after leaving. */
export async function trialBegin(lab: Lab, options: TrialBeginOptions): Promise<Report> {
  await toVillage(lab);
  if (!G.arena.rooms?.trials) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  lab.drawing = true;
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  await intoChamber(lab);
  lines.push(await watchedQuiet(lab, 60, 'in the chamber', problems));
  // (the first Begin builds the Deep under its dark where the boot hasn't: the Deep walked into without Begin after)
  lines.push(`the Deep ${G.arena.roomIsBuilt(DEEP) ? 'built' : 'not built'} as Begin is first pressed`);
  await lab.reduceMotion(false);
  try {
    const round = async (label: string): Promise<void> => {
      const at = await begunAndWatched(lab, label, problems, moments);
      const now = fightNow();
      lines.push(`${label}: he arrived at frame ${at.arrivedAt}, the fight came at frame ${at.cameAt}, `
        + `the first guardian woke at frame ${at.wokeAt}; now ${said(now)}`);
      lines.push(`${label}: ${wayLine(at.way)}`);
    };
    TRIAL_HOLD.untilLit = !options.canary;
    TRIAL_HOLD.readyFirst = options.canary;
    try {
      await round('begun');
    } finally {
      TRIAL_HOLD.untilLit = true;
      TRIAL_HOLD.readyFirst = false;
    }
    lines.push(await leftByWayBack(lab, problems));
    lines.push(await deepWithoutBegin(lab, problems));
    await round('begun again');
    const again = G.enemies.filter((e) => trialFoe(e) && e.alive);
    lines.push(`begun again: ${again.length} guardians, ${again.filter((e) => e.def === ENEMIES.deepstone).length} Deepstone Guardians`);
  } finally {
    await lab.reduceMotion(true);
  }
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  // (the canary's fight began under the dark: its round must have said so, and that alone is its problem)
  const caught = problems.some((p) => p.startsWith('begun: the fight came before he had arrived'));
  const readied = problems.some((p) => p.startsWith('begun: the Deep readied over'));
  const rest = problems.filter((p) => !p.startsWith('begun: '));
  lines.push(`canary: ${caught ? 'caught' : 'missed'} (the fight begun as he was put down, under the dark)`);
  lines.push(`canary: ${readied ? 'caught' : 'missed'} (the Deep readied before the rise, seen)`);
  if (!caught) rest.push('canary missed: the fight begun under the dark went unseen');
  if (!readied) rest.push('canary missed: the Deep readied before the rise went unseen');
  return { text: lines.join('\n'), problems: rest, moments };
}
