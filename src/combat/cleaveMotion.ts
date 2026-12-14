// Armed Rending Cleave. One clock for the step, the upper body,
// the edge and the hit. The attacker alone fits the travel to the ground.
import { CLEAVE } from '../data/balance';
import { PUSH, BRAKE } from '../entities/movement';
import { clamp, smooth } from '../util';

export type Cut = 'hew' | 'rise' | 'advance' | 'bound' | 'cross' | 'reverse' | 'retreat' | 'wheel' | 'overhead';
/** Signed side and height of the finish. Positive is the hero's left. */
export interface Finish { side: number; high: boolean }
export type Style = 'single' | 'shield' | 'dual' | 'greatsword' | 'greataxe' | 'maul';
export interface CleaveMove {
  style: Style;
  cut: Cut;
  side: number;
  from?: Finish;
}
export interface CleaveBeat {
  move: CleaveMove;
  /** Gather 0..1, contact at 1, release 1..2. */
  beat: number;
  /** Progress from the previous guard into the first stride. */
  enter: number;
  drive: number;
  /** A new bearing called for during the follow-through. */
  next: number;
  /** Contact can check a heavy head. A miss must continue around the body. */
  landed?: boolean;
  /** Share of the high Maul path needed to clear the target. */
  contact?: number;
  close?: number;
  /** Near surface for the Mace's short reach, in world metres. */
  surface?: { x: number; y: number; z: number; r: number; height: number };
}

export function chooseMove(style: Style, form: number, turn: number, distance: number, retreat: boolean, from?: Finish): CleaveMove {
  const angle = Math.abs(turn);
  const side = angle >= 0.6 ? Math.sign(turn) : from ? -from.side : 1;
  const cut = form === CLEAVE.DRIVE || (style === 'maul' && form === CLEAVE.OPEN) ? 'overhead' : retreat ? 'retreat' : angle > 2.25 ? 'reverse'
    : form === CLEAVE.WHEEL ? 'wheel' : distance > 3.1 ? 'bound' : angle >= 0.6 ? 'cross'
    : distance > 0.65 ? 'advance' : from && !from.high ? 'rise' : 'hew';
  return { style, cut, side, from };
}

export const finishOf = (move: CleaveMove): Finish => ({
  side: move.side, high: move.cut === 'rise' || move.cut === 'retreat' || move.cut === 'reverse',
});

/** Centre-of-mass track in metres. The support foot loads for a turn, the
 *  body accelerates off it, then catches its weight on the striking step.
 *  The last part of the braking step falls AFTER contact. */
export interface Stride {
  load: number; start: number; peak: number; rise: number; cruise: number; end: number;
  distance: number;
}

export function stride(distance: number, speed: number, top: number, load: number, wind: number): Stride {
  const start = Math.min(Math.sqrt(2 * BRAKE * distance), Math.max(0, speed - load * BRAKE));
  const finish = Math.min(top, Math.sqrt(distance * 5), 2.35);
  const peak = Math.min(top, Math.sqrt((2 * distance + start ** 2 / PUSH + finish ** 2 / BRAKE) / (1 / PUSH + 1 / BRAKE)));
  const rise = Math.max(0, (peak - start) / PUSH), fall = Math.max(0, (peak - finish) / BRAKE);
  const flat = distance - (peak + start) * rise / 2 - (peak + finish) * fall / 2;
  const cruise = Math.max(0, flat / Math.max(0.01, peak));
  const travel = rise + cruise + fall;
  // Close enough for one short step: keep the load at the start of the swing.
  load = Math.max(load, wind - travel);
  return { load, start, peak, rise, cruise, end: load + travel, distance };
}

/** Integrate the track to a point, rather than accumulating per-frame steps. */
function along(s: Stride, t: number): number {
  const u = clamp(t, s.load, s.end) - s.load;
  const up = Math.min(u, s.rise), down = Math.max(0, u - s.rise - s.cruise);
  return s.start * up + PUSH * up * up / 2 + s.peak * (u - up) - BRAKE * down * down / 2;
}

/** Follow the track through normal steering. A little look-ahead accounts
 *  for velocity easing. Lost ground is taken up only at the hero's own pace. */
export function strideSpeed(s: Stride, t: number, room: number, top: number): number {
  if (t < s.load) return 0;
  const at = along(s, t), want = (along(s, t + 0.11) - at) / 0.11;
  return clamp(want + 6 * (room - (s.distance - at)), 0, top);
}

/** Pose time runs from the old follow-through, across any intermediate
 *  strides, into the final plant. Only the edge catches on contact. */
export function cleaveBeat(move: CleaveMove, t: number, hit: number, end: number, lead: number, next: number): CleaveBeat {
  const wind = hit - lead, out = end - hit;
  const beat = t <= hit ? clamp((t - lead) / wind, 0, 1) : 1 + clamp((t - hit) / out, 0, 1);
  const enter = smooth(clamp(t / Math.min(0.24, hit * 0.54), 0, 1));
  const drive = smooth(clamp((t - lead + 0.14) / (wind + 0.14), 0, 1));
  return { move, beat, enter, drive, next };
}
