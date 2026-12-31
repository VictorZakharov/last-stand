// `lab trialintro`: the Deep's boss intro (round 23; game/trialIntro.ts), Begin pressed at the chamber's stone as a
// player presses it and the intro read frame by frame once he's down in the Deep:
// - how long it plays (6 to 8 s), every guardian asleep through it (no Sentinel woken, the Guardian kneeling, every one
//   struck-proof and unmoved), the fight not on (`TRIAL.on`), him held and unhurt;
// - each guardian's eyes and runes kindled as drawn (its model's slit material's glow) by its end, and none woken
//   till after it, the first a while after;
// - its camera: each shot's guardians in frame and the eye well off them and over the floor, moving no more than
//   `SLOW` m a frame within a shot, its frame never near black and each guardian it's on seen in it (`shotFrames.ts`:
//   the frame drawn with it shown against hidden), a picture at each shot's middle;
// - then again with less motion, its shots still; and again skipped by E held part way: over at once, every guardian
//   lit and the fight on.
// - and from the moment the way down has gone black to the intro's first frame, no frame lit (round 24, Kenneth: "it
//   should not show the character view at all, it should go right to the cutscene"): the way lit the screen on his
//   own view for a second before the intro took the camera, so its first frame was his, not its first shot's.
// Its canary starts the fight's clock with the intro (`INTRO_HOLD.oldClock`), so the first Sentinel wakes through it,
// and lights the way down before the intro as before round 24 (`INTRO_HOLD.lateCut`): both must be caught.
import { holdToSkip, skipSaid, type SkipRead } from './sceneSkip';
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import { Vec3 } from './sceneApi.ts';
import { letBrowserGo, untilOnBrowserTime } from './browserTurns';
import { begin, kept, leave, type Seen } from './trialShots';
import { toVillage } from './village';
import { shotFrame, shotFrameWrong } from './shotFrames';
import { G } from '../../../src/state';
import type { Enemy } from '../../../src/entities/enemy';
import { TRIAL } from '../../../src/game/trialState';
import { INTRO, introAt, introOn, SHOTS } from '../../../src/game/trialIntro';
import * as theIntro from '../../../src/game/trialIntro';
import { INTRO_HOLD, TRIAL_FIGHT } from '../../../src/game/trialFight';
import { wayStep } from '../../../src/game/trialRise';
import { drawnCanvas } from './pixels';
import { showUi } from '../../../src/game/trialRise';
import { frameDarkened, frameRect, stageCamera } from '../../../src/core/renderer';
import { builtRoom } from './roomFrame';

/** What `lab trialintro` is asked. */
export interface DeepIntroOptions { canary: boolean; film?: boolean }

/** how long it may play (s) */
const SHORTEST = 6;
const LONGEST = 8;
/** the most the camera may move in a frame within a shot (m), and the least it stands off a guardian and the floor */
const SLOW = 0.1;
const CLEAR_OF = 3;
const OVER_FLOOR = 0.4;
/** how far in from the frame's edge a shot's guardians must stand (1 the edge) */
const EDGE = 0.95;
/** the least share of the frame a guardian a shot is on must change (shown against hidden) */
const SEEN_LEAST = 0.004;
/** the most frames waited for the intro to begin, and the share of the slit's full glow counted as lit */
const WAIT_FRAMES = 2400;
const LIT = 0.95;
/** the slit's glow at full on a sleeping guardian (entities/models/deepstone.ts: 4 times its share) */
const SLIT_FULL = 4;
/** the darkening counted as black (the way's veil, `frameDarkened`): a frame under it is a frame shown */
const BLACK = 0.99;
/** frames into the intro the skip is pressed */
const SKIP_AT = 120;

/** What one run of the intro read. */
interface Read {
  frames: number; seconds: number; woke: string[]; moved: number; hurt: boolean; armed: boolean;
  litByEnd: number[]; fastest: number; nearest: number; lowest: number; outOfFrame: string[]; darkest: number;
  buried: number[]; jump: number; landed: boolean;
  pictures: Pictured[]; firstWakeAfter: number | null; seen: number; unseen: string[];
}

/** The trial's guardians now: the Sentinels then the Guardian. */
function guardians(): Enemy[] {
  const all = G.enemies.filter((e) => e.brain.trial === 1);
  return [...all.filter((e) => e.type !== 'deepstone'), ...all.filter((e) => e.type === 'deepstone')];
}

/** How lit a guardian's eyes and runes are as drawn (its slit material's glow, a share of its full). */
function litOf(e: Enemy): number {
  const slit = e.model.root.userData.slit as { emissiveIntensity: number } | undefined;
  return slit ? slit.emissiveIntensity / SLIT_FULL : 0;
}

/** Whether a guardian is awake or waking (a Sentinel's `dormant` let go, the Guardian off its kneel). */
function awake(e: Enemy): boolean {
  if (e.type === 'deepstone') return e.action?.name !== 'dormant';
  return e.brain.dormant !== 1;
}

/** A point on the screen: how far out toward its edge (1 the edge, past it off; behind the camera Infinity). */
function edgeOf(at: Vec3): number {
  const p = at.clone().project(G.camera);
  if (p.z > 1) return Infinity;
  return Math.max(Math.abs(p.x), Math.abs(p.y));
}

/** The guardians a shot is on (its index): the near pair, the far pair, the Guardian. */
function subjectsOf(shot: number, all: Enemy[]): Enemy[] {
  if (shot === 0) return [all[0], all[2]];
  if (shot === 1) return [all[1], all[3]];
  return [all[4]];
}

/** The shot playing at `t` (its index). */
function shotAt(t: number): number {
  let k = SHOTS.length - 1;
  while (k > 0 && t < SHOTS[k].at) k--;
  return k;
}

/** What the way down showed between its black and the intro: the frames drawn lit once the screen had gone black and
 *  before the intro's first, and whether the intro's first frame was drawn on its own shot. */
interface Cut { black: boolean; litBetween: number; firstOnShot: boolean }

/** The shot the camera shows (a cut through a dip shows the old one till its black: round 28), else the one due at
 *  `t` (a commit before round 28, whose cuts are at once). */
function showingAt(t: number): number {
  const showing = (theIntro as { introShowing?: () => number | null }).introShowing?.();
  return showing === undefined || showing === null || showing < 0 ? shotAt(t) : showing;
}

/** The last way down's cut to the intro, as `toIntro` read it. */
let lastCut: Cut = { black: false, litBetween: 0, firstOnShot: false };

/** Begin pressed and the way down waited for, till the intro begins: every frame from the black to it read
 *  (`lastCut`). */
async function toIntro(lab: Lab, seen: Seen): Promise<boolean> {
  if (!await begin(lab, seen)) return false;
  const cut: Cut = { black: false, litBetween: 0, firstOnShot: false };
  lastCut = cut;
  const watch = (): boolean => {
    const dark = frameDarkened();
    if (introOn()) {
      cut.firstOnShot = cut.black && (introAt() ?? Infinity) < 0.5;
      return true;
    }
    if (dark >= BLACK) cut.black = true;
    else if (cut.black) cut.litBetween++;
    return !wayStep() && TRIAL.on;
  };
  await untilOnBrowserTime(lab, watch, WAIT_FRAMES, 'the intro never began', kept);
  return introOn();
}

/** The cut from the way down's black to the intro: its line and its rule. */
function judgedCut(name: string, cut: Cut, lines: string[], problems: string[]): void {
  lines.push(`${name}: the way down black ${cut.black}, then ${cut.litBetween} frames lit before the intro, its first `
    + `frame on its own shot ${cut.firstOnShot}`);
  if (!cut.black) problems.push(`${name}: the way down never went black`);
  if (cut.litBetween > 0) problems.push(`${name}: ${cut.litBetween} frames lit between the black and the intro`);
  if (!cut.firstOnShot) problems.push(`${name}: the intro's first frame not on its first shot under the black`);
}

/** the last skip's hold, said by the skip's run */
let lastSkip: SkipRead | null = null;

/** One run of the intro read frame by frame (`skipAt`: Space pressed that many frames in). */
async function readIntro(lab: Lab, label: string, skipAt: number | null, moments: Pictured[]): Promise<Read> {
  const all = guardians();
  const places = all.map((e) => e.pos.clone());
  // Combat positions stay put. Measure the drawn rise separately, in body heights.
  const offset = (e: Enemy): number => e.model.root.position.y / e.height;
  const lastY = all.map(offset);
  const life = G.player.life;
  const read: Read = {
    buried: lastY.map((y) => -y), jump: 0, landed: false,
    frames: 0, seconds: 0, woke: [], moved: 0, hurt: false, armed: false, litByEnd: [], fastest: 0, nearest: Infinity,
    lowest: Infinity, outOfFrame: [], darkest: Infinity, pictures: [], firstWakeAfter: null, seen: Infinity, unseen: [],
  };
  const began = G.time;
  let shot = -1, last = G.camera.position.clone(), end = began;
  const pictured = new Set<number>();
  const woken = new Set<number>();
  while (introOn() && read.frames < WAIT_FRAMES) {
    if (skipAt !== null && read.frames === skipAt) lastSkip = await holdToSkip(lab, introOn, kept);
    await lab.step(1, kept);
    await letBrowserGo();
    read.frames++;
    if (!introOn()) break;
    end = G.time;
    const t = introAt() ?? 0, k = shotAt(t), shown = showingAt(t), eye = G.camera.position;
    if (shown === shot) read.fastest = Math.max(read.fastest, eye.distanceTo(last));
    shot = shown;
    last = eye.clone();
    all.forEach((e, i) => {
      if (awake(e) && !woken.has(i)) {
        woken.add(i);
        read.woke.push(`${e.type} ${i} at ${t.toFixed(2)} s`);
      }
      const y = offset(e);
      read.jump = Math.max(read.jump, Math.abs(y - lastY[i]));
      lastY[i] = y;
      read.moved = Math.max(read.moved, e.pos.distanceTo(places[i]));
      read.nearest = Math.min(read.nearest, eye.distanceTo(e.pos.clone().setY(e.height * 0.5)));
    });
    read.lowest = Math.min(read.lowest, eye.y);
    read.hurt ||= G.player.life < life;
    read.armed ||= TRIAL.on;
    for (const e of subjectsOf(shown, all)) {
      const out = edgeOf(e.pos.clone().setY(e.height * 0.6));
      if (out > EDGE && !read.outOfFrame.includes(`shot ${shown}`)) read.outOfFrame.push(`shot ${shown}`);
    }
    const middle = SHOTS[k].at + ((SHOTS[k + 1]?.at ?? INTRO.for) - SHOTS[k].at) / 2;
    if (!pictured.has(k) && t >= middle) {
      pictured.add(k);
      for (const e of subjectsOf(k, all)) {
        const frame = shotFrame(lab, { name: e.type, node: e.model.root, least: SEEN_LEAST });
        read.darkest = Math.min(read.darkest, frame.light);
        read.seen = Math.min(read.seen, frame.seen ?? 0);
        read.unseen.push(...shotFrameWrong(k, frame, { name: e.type, node: e.model.root, least: SEEN_LEAST }));
      }
      read.pictures.push(
        await lab.screen(`${label}-shot-${k + 1}`, [`the intro's shot ${k + 1}, ${t.toFixed(1)} s in`])
      );
    }
    read.litByEnd = all.map(litOf);
  }
  read.landed = all.every((e) => Math.abs(offset(e)) < 0.001);
  read.seconds = end - began + 1 / 60;
  moments.push(...read.pictures);
  const after = await untilFirstWake(lab, all);
  read.firstWakeAfter = after === null ? null : after - end;
  return read;
}

/** Frames stepped after the intro till a Sentinel wakes: when (s on the game's clock), or null. */
async function untilFirstWake(lab: Lab, all: Enemy[]): Promise<number | null> {
  if (all.some(awake)) return G.time;
  const most = Math.round((TRIAL_FIGHT.firstWake + 1) * 60);
  for (let frame = 0; frame < most; frame++) {
    await lab.step(1, kept);
    if (all.some(awake)) return G.time;
  }
  return null;
}

/** A run's lines and its rules. */
function judged(read: Read, name: string, still: boolean, lines: string[], problems: string[]): void {
  const lit = read.litByEnd.map(share => share.toFixed(2)).join(', ');
  lines.push(
    `${name}: ${read.seconds.toFixed(2)} s, ${read.frames} frames; guardians lit by its end ${lit}; ` +
      `woken through it: ${read.woke.join(', ') || 'none'}; moved ${read.moved.toFixed(3)} m; fight on through it ` +
      `${read.armed}; hurt ${read.hurt}`
  );
  lines.push(
    `${name}: the camera ${read.fastest.toFixed(3)} m a frame at most within a shot, ${read.nearest.toFixed(1)} m ` +
      `off a guardian at the nearest, ${read.lowest.toFixed(2)} m up at the lowest, the darkest shot ` +
      `${read.darkest.toFixed(3)}, the least seen of a guardian ${read.seen.toFixed(3)}, out of frame: ` +
      `${read.outOfFrame.join(', ') || 'none'}; the first wake ` +
      `${read.firstWakeAfter === null ? 'never came' : `${read.firstWakeAfter.toFixed(2)} s after it`}`
  );
  lines.push(name + ': largest rise in one frame ' + (read.jump * 100).toFixed(2) + '% of standing height');
  if (read.buried.length !== 5 || read.buried.some((d) => still ? Math.abs(d) > 0.001 : d < 0.65))
    problems.push(name + ': wrong starting height on a plinth');
  if (read.jump > (still ? 0.001 : 0.035) || !read.landed) problems.push(name + ': snapped or stayed underground');
  if (read.seconds < SHORTEST || read.seconds > LONGEST) problems.push(`${name}: played ${read.seconds.toFixed(2)} s`);
  if (read.woke.length) problems.push(`${name}: woken through it: ${read.woke.join(', ')}`);
  if (read.moved > 0.01) problems.push(`${name}: a guardian moved ${read.moved.toFixed(3)} m through it`);
  if (read.armed) problems.push(`${name}: the fight on through it`);
  if (read.hurt) problems.push(`${name}: he was hurt through it`);
  if (read.litByEnd.length !== 5 || read.litByEnd.some(share => share < LIT))
    problems.push(`${name}: lit ${lit} by its end`);
  if (read.fastest > (still ? 0.001 : SLOW))
    problems.push(`${name}: the camera moved ${read.fastest.toFixed(3)} m in a frame`);
  if (read.nearest < CLEAR_OF) problems.push(`${name}: the camera ${read.nearest.toFixed(1)} m off a guardian`);
  if (read.lowest < OVER_FLOOR) problems.push(`${name}: the camera ${read.lowest.toFixed(2)} m over the floor`);
  if (read.outOfFrame.length) problems.push(`${name}: guardians out of frame in ${read.outOfFrame.join(', ')}`);
  problems.push(...read.unseen.map((wrong) => `${name}: ${wrong}`));
  if (read.firstWakeAfter === null || read.firstWakeAfter < 1) problems.push(`${name}: the first wake came too soon`);
}

/** The way back taken and he's in the chamber again. */
async function backUp(lab: Lab, seen: Seen): Promise<void> {
  if (!await leave(lab, seen)) return;
  await untilOnBrowserTime(lab, () => !wayStep() && G.arena.room === 'trials', WAIT_FRAMES, 'never back in the chamber',
    kept);
}

/** Skipped part way: over at once, every guardian lit and the fight on. */
async function skipRun(lab: Lab, seen: Seen, lines: string[], problems: string[]): Promise<void> {
  if (!await toIntro(lab, seen)) {
    problems.push('the skip: the intro never began');
    return;
  }
  judgedCut('the skip', lastCut, lines, problems);
  lastSkip = null;
  const skipped = await readIntro(lab, 'trialintro-skip', SKIP_AT, seen.moments);
  if (!skipped.landed) problems.push('the skip: a guardian stayed underground');
  if (lastSkip) skipSaid(lastSkip, null, lines, problems);
  else problems.push('the skip: E was never held');
  const lit = guardians().map(litOf);
  const on = TRIAL.on, seconds = (SKIP_AT + 1) / 60;
  lines.push(`skipped by E held from ${seconds.toFixed(2)} s in: over ${!introOn()}, the fight on ${on}, lit `
    + `${lit.map((share) => share.toFixed(2)).join(', ')}`);
  if (introOn() || !on || lit.some((share) => share < LIT)) problems.push('the skip: not over, lit and on');
}

/** Record the three live intro shots, then observe each rig's combat wake from
 *  a fixed portrait camera. The Sentinel wakes by time and the boss by proximity. */
async function filmRises(lab: Lab, seen: Seen): Promise<void> {
  const all = guardians(), sentinel = all[0], boss = all[4];
  if (all.length !== 5 || boss.type !== 'deepstone') throw new Error('Missing actors for the reveal');
  const canvas = document.createElement('canvas');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const frame = async (): Promise<void> => {
    // Read the drawn canvas on the same turn. A browser screenshot can advance a pose.
    const { left, top, width, height } = frameRect();
    ctx.drawImage(drawnCanvas(), left, top, width, height, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL('image/jpeg', 0.94);
    seen.moments.push({ label: 'guardians-' + seen.moments.length, notes: [],
      tiles: [{ view: 'screen', png, width: canvas.width, height: canvas.height }] });
    if (seen.moments.length % 30 === 0) await window.__labClock.realFrame();
    if (seen.moments.length % 90 === 0) await window.__labProgress?.('Guardian film frame ' + seen.moments.length);
  };
  const shots = new Set<number>();
  while (introOn() && seen.moments.length < INTRO.for * 30 + 1) {
    await lab.step(1, kept);
    if (!introOn()) break;
    shots.add(showingAt(introAt() ?? 0));
    await frame();
    await lab.step(1, kept);
  }
  if (shots.size !== SHOTS.length || !TRIAL.on || all.some(awake)) throw new Error('Incomplete plinth reveal');
  seen.lines.push('Intro frames ' + seen.moments.length);
  showUi(false);
  try {
    for (const e of [sentinel, boss]) {
      if (awake(e)) throw new Error('Missed kneel for ' + e.type);
      const h = e.model.height, angle = e.facing + (e === boss ? -0.18 : 0.34);
      const eye = e.pos.clone().setY(h * 0.29);
      eye.x += Math.sin(angle) * h * 1.62;
      eye.z += Math.cos(angle) * h * 1.62;
      stageCamera({ pos: eye, look: e.pos.clone().setY(h * 0.51), fov: 43 }, true);
      if (e === sentinel) {
        await lab.step(Math.max(1, Math.floor(((e.brain.wakeAt ?? G.time) - G.time) * 60) - 13), kept);
      }
      const start = seen.moments.length;
      let first = -1, last = -1;
      for (let n = 0; n < 105; n++) {
        if (e === boss && n === 6) G.player.place(e.pos.clone().add(new Vec3(6, 0, 2)), -1.9);
        await lab.step(1, kept);
        const action = e.action;
        if (action?.name === 'wake') {
          last = action.t / action.dur;
          if (first < 0) first = last;
        } else if (last >= 0) break;
        await frame();
        await lab.step(1, kept);
      }
      if (first < 0 || first > 0.04 || last < 0.96)
        throw new Error('Incomplete wake for ' + e.type + ': ' + first + ' to ' + last);
      seen.lines.push(
        e.type +
          ' frames ' +
          (seen.moments.length - start) +
          ', wake ' +
          first.toFixed(3) +
          ' to ' +
          last.toFixed(3)
      );
    }
  } finally {
    stageCamera(null, true);
    showUi(true);
  }
}

/** The intro read with motion, with less, and skipped; with `canary` the old clock, which must be caught. */
export async function deepIntro(lab: Lab, options: DeepIntroOptions): Promise<Report> {
  await toVillage(lab);
  if (!builtRoom('trials')) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  lab.drawing = true;
  const seen: Seen = { lines: [], problems: [], moments: [] };
  const lines: string[] = [];
  const problems: string[] = [];
  INTRO_HOLD.oldClock = options.canary;
  INTRO_HOLD.lateCut = options.canary;
  try {
    await intoChamber(lab);
    await lab.reduceMotion(false);
    if (!await toIntro(lab, seen)) problems.push('the intro never began');
    else {
      judgedCut('with motion', lastCut, lines, problems);
      if (options.film) {
        await filmRises(lab, seen);
        return { text: seen.lines.join('\n'), problems: [...problems, ...seen.problems], moments: seen.moments };
      }
      judged(await readIntro(lab, 'trialintro', null, seen.moments), 'with motion', false, lines, problems);
    }
    if (!options.canary) {
      await backUp(lab, seen);
      await lab.reduceMotion(true);
      if (!await toIntro(lab, seen)) problems.push('with less motion: the intro never began');
      else {
        judgedCut('with less motion', lastCut, lines, problems);
        judged(await readIntro(lab, 'trialintro-still', null, seen.moments), 'with less motion', true, lines, problems);
      }
      await backUp(lab, seen);
      await skipRun(lab, seen, lines, problems);
    }
  } finally {
    INTRO_HOLD.oldClock = false;
    INTRO_HOLD.lateCut = false;
    await lab.reduceMotion(true);
    await toVillage(lab);
  }
  problems.push(...seen.problems);
  const moments = seen.moments;
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  const caught = problems.some(problem => problem.includes('woken through it'));
  const cutCaught = problems.some(problem => problem.includes('lit between the black and the intro'));
  lines.push(
    `canary (the fight's clock from the intro's start): ${caught ? 'caught, a Sentinel woken through it' : 'missed'}`
  );
  lines.push(`canary (the way down lit on his view before the intro): ${cutCaught ? 'caught' : 'missed'}`);
  const missed = [
    ...(caught ? [] : ['canary: a Sentinel woken through the intro went unseen']),
    ...(cutCaught ? [] : ['canary: his own view lit before the intro went unseen']),
  ];
  return { text: lines.join('\n'), problems: missed };
}
