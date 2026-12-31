// A cutscene's camera read frame by frame, and judged as a viewer feels it (round 28, Kenneth: every Trials
// cutscene "smooth throughout... no snap... capped turn speed and jerk"). Any cutscene's measure can use it: it reads
// the camera, never the scene, so the biome intros' can register theirs as `lab trialcam` registers the Trials'.
// - each frame: the camera's place, the way it looks, its lens, how dark the frame is, and the hero's facing;
// - a step between two frames, either of them dark (`CAMERA_MOST.dark`), is a cut through the black: not judged;
// - its turning as a vector (the axis and the rate), so a turn that reverses reads as the acceleration it is, and its
//   place's speed the same way; the jerk is the change of the turn's acceleration, each over three frames' mean so a
//   single frame's rounding is no spike.
import { sceneCut } from '../../../src/game/sceneCamera';
import type { Lab } from './lab';
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { frameDarkened } from '../../../src/core/renderer';
import { letBrowserGo } from './browserTurns';

/** the most each may be (degrees and metres, a second, a second squared, cubed; a frame's step; the dark share a
 *  frame passes as black) */
export const CAMERA_MOST = {
  turn: 45, turnAccel: 120, turnJerk: 1500, speed: 9, accel: 14,
  stepTurn: 2.5, stepMove: 0.3, stepFov: 0.6, facing: 200, dark: 0.92,
};

/** One frame's camera, and the hero's facing (null while the stone swallows him, spinning as he shrinks: an
 *  effect, not a turn of his). */
export const cameraCanary = { unmarked: false };
/** Camera sample at one time within a cutscene edit. */
export interface CameraFrame {
  edit: number;
  t: number;
  pos: Vec3;
  fwd: Vec3;
  fov: number;
  dark: number;
  facing: number | null;
}

/** The camera of the frame just drawn. */
function frameNow(): CameraFrame {
  const cam = G.camera;
  const fwd = new Vec3(0, 0, -1).applyQuaternion(cam.quaternion).normalize();
  const facing = G.player.shrink > 0 ? null : G.player.facing;
  return {
    edit: cameraCanary.unmarked ? 0 : sceneCut,
    t: G.time,
    pos: cam.position.clone(),
    fwd,
    fov: cam.fov,
    dark: frameDarkened(),
    facing,
  };
}

/** How a scene's frames are stepped: the keys held each frame, and whether the browser is let go between frames
 *  (a way that waits for a build or a warm-up done in the browser's own time). */
export interface Stepping { keys?: () => { keys: string[] }; browser?: boolean }

/** The frames read while `playing` holds (at most `most`), a frame at a time. */
export async function cameraFrames(
  lab: Lab, playing: () => boolean, most: number, how: Stepping = {},
): Promise<CameraFrame[]> {
  const frames: CameraFrame[] = [frameNow()];
  while (frames.length < most && playing()) {
    await lab.step(1, how.keys);
    frames.push(frameNow());
    if (how.browser) await letBrowserGo();
  }
  return frames;
}

/** How a camera moved: its worst turn, turn's acceleration and jerk, speed and acceleration, the hero's fastest turn,
 *  every step that jumped (named by its time), and the deliberate cuts. */
export interface CameraMotion {
  frames: number; seconds: number;
  turn: number; turnAccel: number; turnJerk: number; speed: number; accel: number; facing: number;
  /** where each worst was (s from the first frame) */
  at: { turn: number; turnAccel: number; turnJerk: number; speed: number; accel: number };
  jumps: string[]; cuts: number;
  /** the fastest turns at moments a second or more apart (s, °/s), the fastest first */
  peaks: { at: number; turn: number }[];
}

const DEG = 180 / Math.PI;

/** The turn from one look to the next, as a vector (rad: its axis, its length the angle). */
function turnOf(from: Vec3, to: Vec3): Vec3 {
  const axis = from.clone().cross(to);
  const sin = axis.length(), angle = Math.atan2(sin, from.dot(to));
  return sin > 1e-9 ? axis.multiplyScalar(angle / sin) : axis.set(0, 0, 0);
}

/** Rates between steps (each a vector a second), null where a step is a cut or its time is none. */
function ratesOf(values: (Vec3 | null)[], dts: number[]): (Vec3 | null)[] {
  return values.slice(1).map((v, i) => {
    const before = values[i], dt = (dts[i] + dts[i + 1]) / 2;
    return v && before && dt > 0 ? v.clone().sub(before).divideScalar(dt) : null;
  });
}

/** Each value the mean of it and its two neighbours, null where any is. */
function meansOf3(values: (Vec3 | null)[]): (Vec3 | null)[] {
  return values.map((v, i) => {
    const a = values[i - 1], b = values[i + 1];
    return v && a && b ? v.clone().add(a).add(b).divideScalar(3) : null;
  });
}

/** The longest of `values` and its index. */
function longest(values: (Vec3 | null)[]): { most: number; at: number } {
  let most = 0, at = 0;
  values.forEach((v, i) => {
    const length = v?.length() ?? 0;
    if (length > most) {
      most = length;
      at = i;
    }
  });
  return { most, at };
}

/** The fastest of `rates` (°/s) at moments `apart` s or more apart, `count` of them. */
function peaksOf(
  rates: (Vec3 | null)[],
  when: (i: number) => number,
  count = 3,
  apart = 1
): { at: number; turn: number }[] {
  const all = rates
    .map((v, i) => ({ at: when(i + 1), turn: (v?.length() ?? 0) * DEG }))
    .sort((a, b) => b.turn - a.turn);
  const kept: { at: number; turn: number }[] = [];
  for (const peak of all) {
    if (kept.length >= count) break;
    if (kept.every((k) => Math.abs(k.at - peak.at) >= apart)) kept.push(peak);
  }
  return kept;
}

/** The frames' motion. */
export function cameraMotion(frames: CameraFrame[]): CameraMotion {
  const first = frames[0]?.t ?? 0, when = (i: number): number => (frames[i]?.t ?? first) - first;
  const jumps: string[] = [];
  let cuts = 0, facing = 0;
  const turns: (Vec3 | null)[] = [], moves: (Vec3 | null)[] = [], dts: number[] = [];
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1], b = frames[i], dt = b.t - a.t;
    dts.push(dt);
    if (a.edit !== b.edit || a.dark >= CAMERA_MOST.dark || b.dark >= CAMERA_MOST.dark || dt <= 0) {
      if (a.edit !== b.edit || (b.dark >= CAMERA_MOST.dark && a.dark < CAMERA_MOST.dark)) cuts++;
      turns.push(null);
      moves.push(null);
      continue;
    }
    const turn = turnOf(a.fwd, b.fwd), move = b.pos.clone().sub(a.pos);
    const degrees = turn.length() * DEG, metres = move.length(), lens = Math.abs(b.fov - a.fov);
    if (degrees > CAMERA_MOST.stepTurn || metres > CAMERA_MOST.stepMove || lens > CAMERA_MOST.stepFov) {
      jumps.push(`${when(i).toFixed(2)} s: ${degrees.toFixed(1)}°, ${metres.toFixed(2)} m, lens ${lens.toFixed(1)}°`);
    }
    turns.push(turn.divideScalar(dt));
    moves.push(move.divideScalar(dt));
    if (a.facing !== null && b.facing !== null) {
      const turned = Math.atan2(Math.sin(b.facing - a.facing), Math.cos(b.facing - a.facing));
      facing = Math.max(facing, Math.abs(turned) / dt * DEG);
    }
  }
  const turnAccels = meansOf3(ratesOf(turns, dts)), accels = meansOf3(ratesOf(moves, dts));
  const jerks = meansOf3(ratesOf(turnAccels, dts.slice(1)));
  const turn = longest(turns), turnAccel = longest(turnAccels), turnJerk = longest(jerks);
  const speed = longest(moves), accel = longest(accels);
  return {
    frames: frames.length, seconds: when(frames.length - 1),
    turn: turn.most * DEG, turnAccel: turnAccel.most * DEG, turnJerk: turnJerk.most * DEG,
    speed: speed.most, accel: accel.most, facing,
    at: {
      turn: when(turn.at + 1), turnAccel: when(turnAccel.at + 1), turnJerk: when(turnJerk.at + 2),
      speed: when(speed.at + 1), accel: when(accel.at + 1),
    },
    jumps, cuts, peaks: peaksOf(turns, when),
  };
}

/** A motion in a line. */
export const cameraSaid = (m: CameraMotion): string =>
  `${m.seconds.toFixed(1)} s: turn at most ${m.turn.toFixed(0)}°/s (${m.at.turn.toFixed(1)} s), its acceleration `
  + `${m.turnAccel.toFixed(0)}°/s² (${m.at.turnAccel.toFixed(1)} s), its jerk ${m.turnJerk.toFixed(0)}°/s³ `
  + `(${m.at.turnJerk.toFixed(1)} s); moving at most ${m.speed.toFixed(1)} m/s (${m.at.speed.toFixed(1)} s), `
  + `${m.accel.toFixed(1)} m/s² (${m.at.accel.toFixed(1)} s); `
  + `${m.jumps.length} jumps, ${m.cuts} cuts; the hero turning at most ${m.facing.toFixed(0)}°/s; `
  + `its fastest turns ${m.peaks.map((p) => `${p.turn.toFixed(0)}°/s at ${p.at.toFixed(1)} s`).join(', ')}`;

/** What's wrong with a motion, each a problem named for `name`. */
export function cameraWrong(name: string, m: CameraMotion): string[] {
  const wrong: string[] = [];
  const over = (what: string, value: number, most: number, unit: string): void => {
    if (value > most) wrong.push(`${name}: ${what} ${value.toFixed(0)}${unit} (at most ${most})`);
  };
  over('the camera turns at', m.turn, CAMERA_MOST.turn, '°/s');
  over('its turn speeds up at', m.turnAccel, CAMERA_MOST.turnAccel, '°/s²');
  over('its turn jerks at', m.turnJerk, CAMERA_MOST.turnJerk, '°/s³');
  over('it moves at', m.speed, CAMERA_MOST.speed, ' m/s');
  over('it speeds up at', m.accel, CAMERA_MOST.accel, ' m/s²');
  over('the hero turns at', m.facing, CAMERA_MOST.facing, '°/s');
  if (m.jumps.length) wrong.push(`${name}: ${m.jumps.length} jumps (${m.jumps.slice(0, 3).join('; ')})`);
  return wrong;
}
