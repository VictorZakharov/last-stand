// Armed Rending Cleave. One clock for the step, the upper body,
// the edge and the hit. The attacker alone fits the travel to the ground.
import { CLEAVE } from '../data/balance';
import type { CutBody } from './cleaveProfile';
import { STRIKES, type Brace, type Strike } from './heldStrikes';
import type { PowerSweep } from './powerSweep.ts';
import { CUT, greatCut } from './chainLinks.ts';
import type { StrokeFrame } from './swordStroke';
import type { Joints } from '../entities/models/rig';
import type { Vec3 } from '../engine/api/index.ts';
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
  /** The cut straight out of the sheath, before the chain's three. */
  fromDraw?: boolean;
  /** A held strike let go (strikes.ts), and how much harder it hits for the time it was held. */
  strike?: Strike;
  power?: number;
  /** It was held till it became a Power Strike. */
  peak?: boolean;
  /** In a crowded lane keep the arms inside the turn. */
  tight?: boolean;
}
/** A change of footing can straddle two casts. Phase follows the actual
 *  angle turned, not either cast's clock. */
export interface CleavePivot {
  side: number;
  carry: boolean;
  phase: number;
  angle: number;
  weight: number;
}
/** how far ahead a pair's pass is timed (s) */
export const PAIR_PREVIEW = 0.035;
export interface CleaveBeat {
  /** Signed seconds to the centre key and lengths of the two halves. */
  timing?: { until: number; wind: number; out: number; lead: number; pass?: number };
  response?: { singleHit?: boolean };
  stroke?: StrokeFrame;
  /** How much of its lunge a chain's cut has room for (0..1): none with a foe at his chest. */
  room?: number;
  /** Posed by the chain's keys (models/swordChain.ts, greatChain.ts), whatever he holds. */
  chained?: boolean;
  /** A Power Strike from the side: where it is on its way round. */
  across?: PowerSweep;
  /** The strike he holds ready, its clock stopped. */
  brace?: Brace;
  partner?: Joints;
  /** Centre of the ribs the active arm is sweeping through. */
  pairTarget?: Vec3;
  pivot?: CleavePivot;
  /** Close paired turn, from leaving the old foe through the next hit at 1. */
  sweep?: { side: number; t: number; tight?: boolean };
  move: CleaveMove;
  /** Gather 0..1, contact at 1, release 1..2. */
  beat: number;
  /** Progress from the previous guard into the first stride. */
  enter: number;
  drive: number;
  /** Through his own eyes, how far to the left of where he looks the foe he strikes stands (rad), kept once it's hit. */
  aside?: number;
  /** Remaining turn to the current target, or the next one on release. */
  next: number;
  /** Contact can check a heavy head. A miss must continue around the body. */
  landed?: boolean;
  /** LMB was released with no buffered follow-up. Finish this cut without loading another. */
  releasing?: boolean;
  /** How much of the follow-through the defender is resisting. */
  resistance?: number;
  /** Share of the high Maul path needed to clear the target. */
  contact?: number;
  close?: number;
  /** Near surface for the Mace's short reach, in world metres. */
  surface?: CutBody;
  /** Live body surfaces around both arms, including off-axis witnesses. */
  bodies?: CutBody[];
  neighbours?: Joints[];
}

export function chooseMove(style: Style, form: number, turn: number, distance: number, retreat: boolean, from?: Finish): CleaveMove {
  const angle = Math.abs(turn);
  const side = angle >= 0.6 ? Math.sign(turn) : from ? -from.side : 1;
  const cut = form === CLEAVE.DRIVE ? 'overhead' : retreat ? 'retreat' : angle > 2.25 ? 'reverse'
    : form === CLEAVE.WHEEL ? 'wheel' : distance > 3.1 ? 'bound' : angle >= 0.6 ? 'cross'
    : distance > 0.65 ? 'advance' : from && !from.high ? 'rise' : 'hew';
  return { style, cut, side, from };
}

// The dedicated one-handed chain draws back along its own path.
// Reverse keeps the wide sweep shared with other styles. (The turning cut goes by the chain:
// on the wide sweep an axe turned to a second foe landed 53 to 75 degrees off its edge, and a two-hander's dropped and was heaved up again first.)
const LINKED: Record<Style, boolean> = { single: true, shield: true, greatsword: true, greataxe: true, maul: true, dual: false };
export const swordChain = (move: CleaveMove) => LINKED[move.style] && (move.fromDraw || move.cut !== 'reverse');

/** The place of a cut in the chain: down, back up from the left,
 *  overhead. A turn to the other side is cut outside it. */
export function chainLink(move: CleaveMove): number {
  const kind = cutKind(move);
  return move.style === 'greatsword' || move.style === 'greataxe' || move.style === 'maul' ? greatCut(kind) : kind;
}
/** ...whichever hands hold the weapon. */
export function cutKind(move: CleaveMove): number {
  if (move.strike) return STRIKES[move.strike].link;
  if (move.cut === 'overhead') return CUT.drive;
  // (out of the sheath the backhand: it leaves the sword out on his right, where the first cut starts)
  // (a chain opened stepping to his right, or at a foe on his right, is opened with the backhand)
  if (move.side < 0) return move.from && !move.fromDraw ? CUT.back : CUT.sweep;
  return move.from && move.side < 0 ? CUT.back : CUT.open;
}

export const finishOf = (move: CleaveMove): Finish => ({
  side: move.side, high: move.cut === 'rise' || move.cut === 'retreat' || move.cut === 'reverse',
});

/** The near side of a rounded target. The particle burst and the hand
 *  guide use the same point at contact. Only the hand enters and leaves. */
export function maceContact(origin: { x: number; z: number }, foe: NonNullable<CleaveBeat['surface']>,
  side: number, into = 1, out = 0, result = { x: 0, y: 0, z: 0 }) {
  const dx = foe.x - origin.x, dz = foe.z - origin.z, d = Math.max(0.01, Math.hypot(dx, dz));
  const close = 1 - smooth(clamp((d - foe.r - 0.65) / 0.9, 0, 1));
  const arc = side ? side * (0.36 + 0.49 * close + 0.82 * (1 - into) + 0.23 * out) : 0.45 * close + 0.85 * out;
  const y = Math.min(2.12, foe.height * (side ? 0.55 : 0.91))
    + (side ? side * (0.18 * (1 - into) - 0.32 * out) : 0.45 * (1 - into) + 0.2 * out);
  const above = Math.max(0, y - foe.height + foe.r);
  const radius = Math.sqrt(Math.max(0, foe.r * foe.r - above * above)) + 0.10 + 0.35 * out;
  const forward = d - radius * Math.cos(arc), across = -radius * Math.sin(arc);
  result.x = origin.x + (dx * forward + dz * across) / d;
  result.y = foe.y + y;
  result.z = origin.z + (dz * forward - dx * across) / d;
  return result;
}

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

/** Carry the entry rate into the windup and the strike rate out of it.
 *  A direct switch to the short recovery clock at contact accelerated
 *  the chest and both wrists together. Match slopes at both joins. */
export function sweepTime(t: number, start: number, phase: number, hit: number, end: number): number {
  const wind = Math.max(0.001, hit - start);
  const rate = (1 - phase) / wind;
  if (t < hit) {
    const u = clamp((t - start) / wind, 0, 1);
    const entry = Math.min(2.5, 2 * rate);
    return phase + u * (1 - phase) + (entry - rate) * wind * u * (1 - u) ** 2;
  }
  const out = Math.max(0.001, end - hit), u = clamp((t - hit) / out, 0, 1);
  return 1 + u + (Math.min(2, rate * out) - 1) * u * (1 - u) ** 2;
}

/** Pose time runs from the old follow-through, across any intermediate
 *  strides, into the final plant. Only the edge catches on contact. */
export function cleaveBeat(move: CleaveMove, t: number, hit: number, end: number, lead: number, next: number): CleaveBeat {
  const wind = hit - lead, out = end - hit;
  const beat = t <= hit ? clamp((t - lead) / wind, 0, 1) : 1 + clamp((t - hit) / out, 0, 1);
  const enter = smooth(clamp(t / Math.min(0.24, hit * 0.54), 0, 1));
  const drive = smooth(clamp((t - lead + 0.14) / (wind + 0.14), 0, 1));
  const timing = move.style === 'dual' || move.style === 'single' ? { until: hit - t, wind, out, lead } : undefined;
  return { move, beat, enter, drive, next, timing };
}
