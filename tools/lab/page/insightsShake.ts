// `lab insights --shake`: the view through the eyes while a hero takes, reads and puts back a shelf's book, read
// frame by frame for shake (#964, k8). From Kenneth's clip and words: "In first person, camera starts to shake very
// aggressively, should be smooth... Cam should follow hands roughly." Each frame's camera is read as drawn (its turn
// and its place), and the view judged by how fast it turns, how sharply its turn changes frame to frame (its angular
// acceleration: a shake is a turn that keeps changing, not a fast one), how often its turn swings back on itself, and
// how sharply its place moves; at the game's frame rate and at 30 frames a second, as a follow made frame by frame
// behaves otherwise at each. The hands at work and the book in them are held in view roughly (within the screen).
// Its canary is the follow it replaced (`insightsShakyEyes.ts`).
import type { Lab, Pictured } from './lab';
import { Quat, Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import { goTo } from '../../../src/game/village';
import { leaveStudy, studying } from '../../../src/game/study';
import { readerOf, standWorld } from '../../../src/game/studyBooks';
import { intoView, outOfView } from './insightsEyes';
import { shakyEyes } from './insightsShakyEyes';

/** what reads as smooth through the eyes: the fastest turn (deg/s), the sharpest change of turn (deg/s²: a smooth
 *  look round of 40 degrees in half a second peaks near 960), the most swings back a second, and the sharpest change
 *  of the eyes' speed (m/s²) */
const SMOOTH = { turn: 180, swing: 900, backs: 0.5, shift: 4 };
/** a swing back counts only where the turn on both sides of it is at least this fast (deg/s) */
const BACK_FROM = 6;
/** the share of looks a hand at work or the book may be out of view (roughly in view, not held at the middle) */
const OUT_MOST = 0.05;
/** the most frames a walk to the book and the take and read are followed */
const MOST = 60 * 90;
/** the frame rates the view is read at (frames a second) */
const RATES = [60, 30];
/** a film's beat (where the follow before shook the most), its pictures and the frames between them */
const FILM = { beat: 'reading a book standing', pictures: 12, every: 4 };
/** the canary's problem */
const CANARY_PROBLEM = 'shakes';

/** One frame's camera: its turn, its place, the game's time it was drawn at (s: a picture taken steps frames of its
 *  own), what's out of view and the beat. */
interface Shot { q: Quat; at: Vec3; t: number; out: string[]; beat: string }

/** The worst of a run's frames, each with where it came. */
interface Shake {
  turn: number; turnAt: string;
  swing: number; swingAt: string;
  backs: number; seconds: number;
  shift: number; shiftAt: string;
  out: number; looks: number;
  /** the looks lost by beat, and the first lost in each */
  outBy: Map<string, number>; firstOut: Map<string, string>;
}

const DEG = 180 / Math.PI;

/** The turn from `a` to `b` as a rotation vector (rad, world axes). */
function turnBetween(a: Quat, b: Quat): Vec3 {
  const d = b.clone().multiply(a.clone().invert());
  if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
  const half = Math.acos(Math.min(1, d.w)), s = Math.sin(half);
  return s < 1e-9 ? new Vec3() : new Vec3(d.x, d.y, d.z).multiplyScalar((2 * half) / s);
}

/** `turn` (rad/s, world axes) said about the view's own axes as `q` turns it: up and down, round, and rolled. */
function byAxes(turn: Vec3, q: Quat): string {
  const own = turn.clone().applyQuaternion(q.clone().invert()).multiplyScalar(DEG);
  return `up ${own.x.toFixed(0)}, round ${own.y.toFixed(0)}, rolled ${own.z.toFixed(0)} deg/s`;
}

/** The shake in `shots`: speeds and changes read between frames, each with its beat. */
function shakeOf(shots: Shot[]): Shake {
  const shake: Shake = {
    turn: 0, turnAt: '', swing: 0, swingAt: '', backs: 0, seconds: 0, shift: 0, shiftAt: '', out: 0, looks: 0,
    outBy: new Map(), firstOut: new Map(),
  };
  let lastTurn: Vec3 | null = null, lastMove: Vec3 | null = null;
  for (let i = 1; i < shots.length; i++) {
    const [was, now] = [shots[i - 1], shots[i]];
    const dt = now.t - was.t;
    if (dt <= 0) continue;
    shake.seconds += dt;
    shake.looks++;
    if (now.out.length) {
      shake.out++;
      shake.outBy.set(now.beat, (shake.outBy.get(now.beat) ?? 0) + 1);
      if (!shake.firstOut.has(now.beat)) shake.firstOut.set(now.beat, now.out.join(', '));
    }
    const turn = turnBetween(was.q, now.q).multiplyScalar(1 / dt);
    const move = now.at.clone().sub(was.at).multiplyScalar(1 / dt);
    if (turn.length() * DEG > shake.turn) {
      [shake.turn, shake.turnAt] = [turn.length() * DEG, `${now.beat}, ${byAxes(turn, now.q)}`];
    }
    if (lastTurn) {
      const swing = turn.clone().sub(lastTurn).length() / dt * DEG;
      if (swing > shake.swing) [shake.swing, shake.swingAt] = [swing, now.beat];
      const both = Math.min(turn.length(), lastTurn.length()) * DEG;
      if (both > BACK_FROM && turn.dot(lastTurn) < 0) shake.backs++;
    }
    if (lastMove) {
      const shift = move.clone().sub(lastMove).length() / dt;
      if (shift > shake.shift) [shake.shift, shake.shiftAt] = [shift, now.beat];
    }
    [lastTurn, lastMove] = [turn, move];
  }
  return shake;
}

/** A film through the eyes: its pictures' name and the pictures taken. */
interface Film { name: string; taken: Pictured[] }

/** A shelf book's take, read and put back followed through the eyes at `rate` frames a second, a shot a frame
 *  while his eyes hold the view; with a `film`, `FILM`'s beat pictured as the player sees it. */
async function followAt(lab: Lab, rate: number, begin: () => boolean, problems: string[],
  film: Film | null = null): Promise<Shot[]> {
  const clock = window.__labClock, frame = clock.frame;
  const shots: Shot[] = [];
  let filmed = 0;
  if (!begin()) {
    problems.push(`${rate} fps: no study began with a shelf's book`);
    return shots;
  }
  clock.frame = frame * Math.round(60 / rate);
  try {
    for (let f = 0; f < MOST && studying() && studying()!.done < 1; f++) {
      const s = studying()!;
      if (s.phase === 'walk' && !G.player.walkTo) {
        const at = standWorld(s.src);
        goTo(at.x, at.z);
      }
      await lab.step(1);
      if (renderer.eyesHeld() < 1) continue;
      const beat = readerOf(G.player)?.rounds.doing ?? '';
      shots.push({
        q: G.camera.quaternion.clone(), at: G.camera.position.clone(), t: G.time,
        out: outOfView(), beat,
      });
      if (film && beat === FILM.beat && film.taken.length < FILM.pictures && filmed++ % FILM.every === 0) {
        const at = `${film.name}-${String(film.taken.length + 1).padStart(2, '0')}`;
        film.taken.push(await lab.screen(at, [`${film.name}: ${beat}, frame ${filmed}`]));
      }
    }
  } finally {
    clock.frame = frame;
  }
  if (studying() && studying()!.done < 1) problems.push(`${rate} fps: the first book was never put back`);
  leaveStudy();
  await lab.step(30);
  return shots;
}

/** `shake`'s line and its problems, under `name`. */
function judged(name: string, shake: Shake, problems: string[]): string {
  const backs = shake.backs / Math.max(shake.seconds, 1e-6);
  const out = shake.out / Math.max(shake.looks, 1);
  const said = (problem: string): void => { problems.push(`${name}: ${problem}`); };
  if (shake.turn > SMOOTH.turn) said(`${CANARY_PROBLEM}: turns ${shake.turn.toFixed(0)} deg/s (${shake.turnAt})`);
  if (shake.swing > SMOOTH.swing) {
    said(`${CANARY_PROBLEM}: its turn changes ${shake.swing.toFixed(0)} deg/s² (${shake.swingAt})`);
  }
  if (backs > SMOOTH.backs) said(`${CANARY_PROBLEM}: swings back ${backs.toFixed(1)} times a second`);
  if (shake.shift > SMOOTH.shift) {
    said(`${CANARY_PROBLEM}: its place jolts ${shake.shift.toFixed(1)} m/s² (${shake.shiftAt})`);
  }
  if (out > OUT_MOST) {
    const lost = [...shake.outBy].map(([beat, n]) => `${n} ${beat} (first ${shake.firstOut.get(beat)})`).join('; ');
    said(`a hand at work or the book out of view ${(out * 100).toFixed(0)}% of the looks: ${lost}`);
  }
  return `${name}: turns ${shake.turn.toFixed(0)} deg/s at most (${shake.turnAt}), its turn changing `
    + `${shake.swing.toFixed(0)} deg/s² at most (${shake.swingAt}), ${backs.toFixed(2)} swings back a second, `
    + `its place ${shake.shift.toFixed(2)} m/s² (${shake.shiftAt}), hands or book out of view ${shake.out} of `
    + `${shake.looks} looks, over ${shake.seconds.toFixed(1)} s`;
}

/** `--shake`: the view through the eyes followed at each of `RATES`, judged smooth; with the canary, the old follow
 *  at the game's rate, which must be found to shake. Pictures: `FILM`'s beat at the game's rate through the eyes as
 *  they follow now (`shake-after-NN`) and, with the canary, as they followed before (`shake-before-NN`). */
export async function shakeThroughEyes(lab: Lab, begin: () => boolean, lines: string[], problems: string[],
  canary: boolean): Promise<Pictured[]> {
  await intoView(lab, 'first');
  const after: Film = { name: 'shake-after', taken: [] };
  for (const rate of RATES) {
    const shots = await followAt(lab, rate, begin, problems, rate === RATES[0] ? after : null);
    lines.push(judged(`${rate} fps`, shakeOf(shots), problems));
  }
  const before: Film = { name: 'shake-before', taken: [] };
  if (canary) {
    shakyEyes(true);
    const planted: string[] = [];
    try {
      const shots = await followAt(lab, RATES[0], begin, planted, before);
      lines.push(judged('canary (the follow before)', shakeOf(shots), planted));
    } finally {
      shakyEyes(false);
    }
    const caught = planted.some((problem) => problem.includes(CANARY_PROBLEM));
    lines.push(`  canary: ${caught ? 'caught' : 'MISSED'}`);
    if (!caught) problems.push('canary missed: the follow before read as smooth');
  }
  await intoView(lab, 'third');
  return [...before.taken, ...after.taken];
}
