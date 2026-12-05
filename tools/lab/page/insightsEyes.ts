// `lab insights --eyes`: a shelf book's take and read watched as Kenneth watched it (#964's round after the bar).
// Through the eyes: from his first reach to the book put back, his hands and the book in his hands are on the screen
// at every look taken (from play: his hands showed as he gripped the book, then went), and the view is his head's.
// Over the shoulder: the camera turned by the mouse at the case, the reach and the grip stays where it was turned
// (from play: in the first part of the take it couldn't orbit round him, held behind him every frame). Each moment
// is pictured as the player sees it. `--canary` leaves the eyes off the book and the swing on over the player's turn.
import type { Lab, Pictured } from './lab';
import { Quat, Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { CAMERA } from '../../../src/data/balance';
import * as renderer from '../../../src/core/renderer';
import { goTo } from '../../../src/game/village';
import { studyPlant, studying } from '../../../src/game/study';
import { readerOf, standWorld } from '../../../src/game/studyBooks';
import { study } from '../../../src/world/studyBooks';
import { BeatClock, MOMENTS, STEP, dueNow, type Moment } from './insightsBeside';

/** the most frames a take is followed for, and the presses of V that go round every view */
const MOST = 60 * 60;
const VIEW_PRESSES = 4;
/** a hand's reach past which it's at work, and kept in view (the eyes follow it wholly from 0.35: `AT_WORK` in
 *  game/study.ts) */
const AT_WORK = 0.3;
/** how near the screen's edge a point may lie and count as in view (in NDC, 1 the edge) */
const IN_VIEW = 0.98;
/** the share of looks a hand at work or the book may be out of view: the view follows his hands roughly, eased,
 *  never locked on them (from Kenneth, k8: "Cam should follow hands roughly"; its smoothness is `--shake`'s) */
const OUT_SHARE = 0.05;
/** the turn the mouse makes over the shoulder at each moment turned at (rad: to his one side, his other, and back
 *  behind him, so each picture shows him: turned one way each time, the camera stood in the case at the reach), the
 *  frames it's held for, and how far the camera may drift off it meanwhile (rad) */
const TURNS: Record<string, number> = { 'at the case': 1.2, reach: -2.4, grip: 1.2 };
const HELD_FOR = 30;
const DRIFT_MOST = 0.05;
/** the moments the camera is turned at over the shoulder: the take's first part, where it was held */
const TURNED_AT = Object.keys(TURNS);
/** the most the view through the eyes may turn between two looks (deg in `STEP` frames, 0.05 s: 300 deg/s, a quick
 *  turn of the head), so his eyes follow his hands without a jerk */
const TURN_MOST = 15;

/** What the eyes checks read: frames looked at, frames with a hand or the book out of view, and the worst of them. */
interface EyesTally {
  /** the view's way at the last look, the most it turned between two looks (deg), when, and his head's turn then */
  lastWay: Vec3 | null;
  turnMost: number;
  turnAt: string;
  lastHead: Vec3 | null;
  headThen: number;
  /** looks taken, those with something out of view, the first of them, and those not through his eyes */
  looked: number;
  out: number;
  worst: string;
  notHeld: number;
  /** the looks lost by beat, and the first lost in each */
  byBeat: Map<string, number>;
  firstBy: Map<string, string>;
}

/** A tally before its first look. */
const newTally = (): EyesTally => ({
  lastWay: null, turnMost: 0, turnAt: '', lastHead: null, headThen: 0,
  looked: 0, out: 0, worst: '', notHeld: 0, byBeat: new Map(), firstBy: new Map(),
});

const _point = new Vec3();

/** Where world point `at` lies on the screen as the camera last drew (NDC, 1 the edge), or none where it's on it. */
function offScreen(at: Vec3): string | null {
  _point.copy(at).project(G.camera);
  const inView = Math.abs(_point.x) <= IN_VIEW && Math.abs(_point.y) <= IN_VIEW && _point.z < 1;
  if (inView) return null;
  return `(${_point.x.toFixed(2)}, ${_point.y.toFixed(2)}${_point.z >= 1 ? ', behind' : ''})`;
}

/** The angle between two ways (deg). */
function degreesBetween(a: Vec3, b: Vec3): number {
  return (Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180) / Math.PI;
}

/** The way his head looks (world), off its joint. */
function headWay(): Vec3 {
  const head = G.player.model.joints!.head;
  return new Vec3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Quat())).normalize();
}

/** The book mesh in his hands now (open or shut), or none. */
function bookInHand(): Vec3 | null {
  const k = G.player.slot % 4;
  const book = study.open[k].visible ? study.open[k] : study.closed[k].visible ? study.closed[k] : null;
  return book ? book.getWorldPosition(new Vec3()) : null;
}

/** What should be in view now and isn't, by name (none: all of it is). */
export function outOfView(): string[] {
  const reader = readerOf(G.player);
  const joints = G.player.model.joints;
  if (!reader || !joints) return [];
  const out: string[] = [];
  const judge = (name: string, at: Vec3): void => {
    const where = offScreen(at);
    if (where) out.push(`${name} at ${where}`);
  };
  if (reader.act.reachL > AT_WORK) judge('left hand', joints.handL.getWorldPosition(new Vec3()));
  if (reader.act.reachR > AT_WORK) judge('right hand', joints.handR.getWorldPosition(new Vec3()));
  const book = bookInHand();
  const working = reader.act.reachL > AT_WORK || reader.act.reachR > AT_WORK;
  if (book && working) judge('book', book);
  return out;
}

/** The view made `view` as the player makes it, by V, the glide cut short (it isn't what's measured). */
export async function intoView(lab: Lab, view: renderer.ViewMode): Promise<void> {
  const camera = CAMERA as { switchTime: number };
  const glide = camera.switchTime;
  camera.switchTime = 1e-4;
  try {
    for (let press = 0; press < VIEW_PRESSES && renderer.viewMode() !== view; press++) {
      await lab.step(1, () => ({ keys: ['v'] }));
      await lab.step(2);
    }
    await lab.step(2);
  } finally {
    camera.switchTime = glide;
  }
  if (renderer.viewMode() !== view) throw new Error(`the view is ${renderer.viewMode()}, not ${view}`);
}

/** A study begun (`begin`) and its first book walked to by the game's own walk, `look` called every `STEP` frames
 *  from his arrival to the book put back with the beat he's in and the time into it. */
async function followTake(lab: Lab, problems: string[], begin: () => boolean,
  look: (clock: BeatClock) => Promise<void>): Promise<void> {
  if (!begin()) {
    problems.push('no study began with a shelf\'s book');
    return;
  }
  const clock = new BeatClock();
  for (let t = 0; t < MOST && studying() && studying()!.done < 1; t += STEP) {
    const s = studying()!;
    if (s.phase === 'walk') {
      if (!G.player.walkTo) {
        const at = standWorld(s.src);
        goTo(at.x, at.z);
      }
    } else {
      clock.follow(readerOf(G.player)?.rounds.doing ?? '');
      await look(clock);
    }
    await lab.step(STEP);
  }
  if (studying() && studying()!.done < 1) problems.push('the first book was never put back');
}

/** Through the eyes: his hands and the book in view at every look while a hand is at work, the view his head's,
 *  each moment pictured. */
export async function throughTheEyes(lab: Lab, lines: string[], problems: string[],
  begin: () => boolean, canary: boolean): Promise<Pictured[]> {
  studyPlant.blind = canary;
  const taken = new Map<string, Pictured>();
  const tally = newTally();
  try {
    await intoView(lab, 'first');
    await followTake(lab, problems, begin, async (clock) => {
      tally.looked++;
      // (his eyes taken over within a moment of his arrival, eased in over 0.4 s)
      if (clock.beat !== 'looking for a book' || clock.seconds > 0.5) {
        if (renderer.eyesHeld() < 1) tally.notHeld++;
      }
      const way = G.camera.getWorldDirection(new Vec3());
      const head = headWay();
      if (tally.lastWay) {
        const turned = (Math.acos(Math.max(-1, Math.min(1, way.dot(tally.lastWay)))) * 180) / Math.PI;
        if (turned > tally.turnMost) {
          tally.turnMost = turned;
          tally.turnAt = `${clock.seconds.toFixed(2)} s into ${clock.beat}`;
          tally.headThen = tally.lastHead ? degreesBetween(head, tally.lastHead) : 0;
        }
      }
      tally.lastWay = way;
      tally.lastHead = head;
      const out = outOfView();
      if (out.length) {
        tally.out++;
        tally.byBeat.set(clock.beat, (tally.byBeat.get(clock.beat) ?? 0) + 1);
        const when = `${clock.seconds.toFixed(2)} s`;
        if (!tally.firstBy.has(clock.beat)) tally.firstBy.set(clock.beat, `${out.join(', ')} at ${when}`);
        if (!tally.worst) tally.worst = `${out.join(', ')} out of view ${when} into ${clock.beat}`;
      }
      for (const m of dueNow(clock, taken)) {
        const notes = [`through the eyes: ${m.beat}, ${clock.seconds.toFixed(2)} s in`];
        taken.set(m.name, await lab.screen(`eyes-${m.name.replace(/ /g, '-')}`, notes));
      }
    });
  } finally {
    studyPlant.blind = false;
  }
  lines.push(`through the eyes: ${tally.looked} looks, ${tally.out} with a hand or the book out of view, `
    + `${tally.notHeld} not through his head's eyes, `
    + `the view turned ${tally.turnMost.toFixed(1)} deg at most between looks `
    + `(${tally.turnAt}, his head ${tally.headThen.toFixed(1)} deg then)`);
  if (tally.turnMost > TURN_MOST) {
    problems.push(`through the eyes: the view jerked ${tally.turnMost.toFixed(1)} deg in 0.05 s (${tally.turnAt})`);
  }
  const lostIn = ([beat, count]: [string, number]): string => `${count} ${beat} (first ${tally.firstBy.get(beat)})`;
  const beats = [...tally.byBeat].map(lostIn).join(', ');
  if (tally.out) lines.push(`through the eyes, lost by beat: ${beats}`);
  if (tally.out > OUT_SHARE * tally.looked) {
    problems.push(`through the eyes: ${tally.out} of ${tally.looked} looks lose sight: ${tally.worst}`);
  }
  if (tally.notHeld) problems.push(`through the eyes: ${tally.notHeld} looks not through his head's eyes`);
  missed(MOMENTS, taken, 'through the eyes', problems);
  return [...taken.values()];
}

/** Over the shoulder: the camera turned by the mouse at each of `TURNED_AT` stays turned, each pictured. */
export async function orbitedAtTake(lab: Lab, lines: string[], problems: string[],
  begin: () => boolean, canary: boolean): Promise<Pictured[]> {
  studyPlant.swingStays = canary;
  const taken = new Map<string, Pictured>();
  const moments = MOMENTS.filter((m) => TURNED_AT.includes(m.name));
  const drifts: string[] = [];
  try {
    await intoView(lab, 'third');
    await followTake(lab, problems, begin, async (clock) => {
      for (const m of dueNow(clock, taken)) {
        if (!moments.includes(m)) {
          taken.set(m.name, { label: '', tiles: [], notes: [] });
          continue;
        }
        const before = renderer.cameraYaw();
        renderer.lookBy(-TURNS[m.name] / CAMERA.lookSpeed, 0);
        const turned = renderer.cameraYaw();
        await lab.step(HELD_FOR);
        const drift = Math.abs(Math.atan2(Math.sin(renderer.cameraYaw() - turned),
          Math.cos(renderer.cameraYaw() - turned)));
        const said = `${m.name}: turned ${((turned - before) * 180 / Math.PI).toFixed(0)} deg, `
          + `${(drift * 180 / Math.PI).toFixed(1)} deg off it ${HELD_FOR} frames on`;
        drifts.push(said);
        if (drift > DRIFT_MOST) problems.push(`over the shoulder, ${said}: the camera wasn't his to orbit`);
        taken.set(m.name, await lab.screen(`orbit-${m.name.replace(/ /g, '-')}`,
          [`over the shoulder, turned by the mouse: ${m.name}`, said]));
      }
    });
  } finally {
    studyPlant.swingStays = false;
  }
  lines.push(`over the shoulder: ${drifts.join('; ') || 'no moment turned at'}`);
  missed(moments, taken, 'over the shoulder', problems);
  return [...taken.values()].filter((p) => p.tiles.length);
}

/** Each of `moments` never pictured named as a problem. */
function missed(moments: readonly Moment[], taken: Map<string, Pictured>, where: string, problems: string[]): void {
  for (const m of moments) {
    if (!taken.has(m.name)) problems.push(`${where}: never came to the ${m.name} (${m.beat}, ${m.at} s in)`);
  }
}
