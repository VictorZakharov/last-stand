// A backed chair is approached from the aisle. One hand leads the rail,
// then both hands pull on the seat. Run the same motion backwards on exit.
import { Node, Quat, Vec3 } from '../engine/api/index.ts';
import type { SeatSpot } from '../world/seats';
import type { Knobs } from '../world/seatKit';
import { reachArm, type Joints } from './models/rig';
import { fitArm } from './models/armIK';
import { poseHand, type HandJoints } from './models/hands';
import { clampWrist } from './models/anatomy';
import { tunable } from '../core/tuning';

/** how far out and up his hands go round his thighs on their way between his lap and the seat's edges (m): straight
 *  there, a hand went 12 cm into the thigh coming up under it */
const ROUND_LEGS = tunable('chairHands', { out: 0.12, up: 0.08 });

/**
 * His way into a chess chair, and backwards out of it: beside it with a hand on its rail he draws it out, walks round
 * its front corner into the gap before the table, turning to face it, then sits back onto the seat and draws the chair
 * in. (Straight across the seat as he turned, his arm went 9 cm into its back and his legs 16 into its seat.)
 * Places are in the drawn-out chair's own frame, from where he sits: across to the side he comes from, ahead to the table (m).
 */
export const ROUND_CHAIR = tunable('roundChair', {
  /** how long he takes down, and up (s): up in 2.65, a foot he hurried down as he stopped went 15 cm in a frame */
  takes: [3, 2.8],
  /** how far the chair is drawn out (m): room for him to step in between its seat and the table, his heels lifting
   *  behind him (at 0.33 a heel went 8 cm into the seat) */
  out: 0.48,
  /** where he stands to draw it out: across, and the share of its way he goes back with it, his arm doing the rest (a
   *  brisk step sinks his hips as his walk does, 10 cm: going half its way or more he shuffled back crouched) */
  beside: 0.7, follows: 0.25,
  /** the way round: where it bends out past the corner (across, ahead), and where it comes in before the seat (the same) */
  corner: [0.7, 0.75], inward: [0.4, 0.545],
  /** how far ahead he stands before the seat, to sit back onto it */
  stands: 0.46,
  /** when each part of it begins and ends (shares of the way) */
  steps: [0, 0.1], draws: [0.13, 0.28], walks: [0.29, 0.64], turns: [0.31, 0.46], sits: [0.6, 0.86], tucks: [0.85, 0.98],
  /** when his hand is on the rail, how long its fingers take to close round it once it's there (they come over it open:
   *  closing on the way, they swept through the knob), and when both hands are on the seat's edges: coming and gone
   *  (shares of the way) */
  rail: [0, 0.145, 0.22, 0.39], closes: 0.05, edges: [0.62, 0.83, 0.88, 1],
  /** his wrist as he holds the rail: out from the chair's middle and over the rail (m), and past a knob that stands on
   *  its post, over it: laid on the rail there, his palm had the knob through it */
  holds: [0.255, 0.044], overKnob: [0.08, 0.031],
  /** how far out to his side and up his hand goes on its way to the rail and off it (m): straight there, his forearm
   *  went through the back's corner */
  overRail: [0.15, 0.12],
  /** his wrists as he holds the seat by its sides: out from its middle and up (m), and how far his hands are lifted from
   *  hanging straight down (laid flat on the edges, at 1.1, each wrist was folded back 90 degrees) */
  grips: [0.285, 0.51, 0.55],
});

/** What a man of 1.1 times the usual size does otherwise (the Warrior), a man between by his share of it: the chair is
 *  drawn further out, he sits further from its back, and his hand goes higher over a knob (m).
 *  By the others' numbers his thigh went 7 cm into the shop's table, and his right hand 8 cm into his thigh between the
 *  seat's side and his lap (`lap`: how much higher it goes over it once he's down; raised as he goes down too, it met
 *  the thigh coming up). */
const BIG = tunable('roundChairBig', { out: 0.1, ahead: 0.03, knob: 0.006, lap: 0.13 });
const bigger = (size: number) => Math.max(0, (size - 1) / 0.1);

export function beat(u: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (u - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

/** What of a chair's spot his hands go by: where he sits, where he stands before it, its slide, its rail. */
type HeldChair = Pick<SeatSpot, 'x' | 'z' | 'fx' | 'fz' | 'yaw'> & { seat: { tap?: boolean; entry?: { slide?: Node; rail?: number; knobs?: Knobs } } };

function aisle(s: HeldChair) {
  return Math.sign((s.fx - s.x) * Math.cos(s.yaw) - (s.fz - s.z) * Math.sin(s.yaw));
}

export function chairFacing(s: SeatSpot, u: number) {
  const [start, end] = s.seat.tap ? [0.33, 0.62] : ROUND_CHAIR.turns;
  return s.seat.entry?.slide ? s.yaw - aisle(s) * Math.PI / 2 * (1 - beat(u, start, end)) : s.yaw;
}

/** A point of a cubic curve from `a` to `d` that leaves towards `b` and comes in from `c`. */
function curved(a: number, b: number, c: number, d: number, t: number): number {
  const left = 1 - t;
  return left * left * left * a + 3 * left * left * t * b + 3 * left * t * t * c + t * t * t * d;
}

/** Where he is `u` of the way into the seat from `from`: his place in the world, how far down he is (0..1), and his feet
 *  ahead of his hips (m). A chess chair is drawn out and in with him. */
export function chairPlace(s: SeatSpot, from: { x: number; z: number }, u: number, size = 1): ChairPlace {
  const slide = s.seat.entry?.slide;
  if (!slide) {
    const back = beat(u, 0, 0.85);
    return { x: from.x + (s.x - from.x) * back, z: from.z + (s.z - from.z) * back, down: beat(u, 0.3, 1), foot: s.foot };
  }
  const place = roundChair(s, from, u, size);
  slide.position.z = -place.out;
  return place;
}

/** `chairPlace` for a chess chair, and how far it's drawn out then (`out`, m): it's left where it stands. */
export function roundChair(s: SeatSpot, from: { x: number; z: number }, u: number, size = 1): ChairPlace & { out: number } {
  // The council chairs are pulled diagonally from behind in a narrower aisle.
  // Local and remote players must follow the same slide and grip.
  if (s.seat.tap) {
    const out = 0.265 * (beat(u, 0.14, 0.3) - beat(u, 0.77, 0.93));
    const step = 1 - 0.625 / Math.hypot(s.fx - s.x, s.fz - s.z);
    const back = step * beat(u, 0, 0.14) + (1 - step) * beat(u, 0.35, 0.7);
    return { x: from.x + (s.x - from.x) * back - Math.sin(s.yaw) * out,
      z: from.z + (s.z - from.z) * back - Math.cos(s.yaw) * out, down: beat(u, 0.47, 0.76), foot: s.foot, out };
  }
  const big = bigger(size), drawn = ROUND_CHAIR.out + BIG.out * big;
  const { beside, follows, corner, inward, stands, steps, draws, walks, sits, tucks } = ROUND_CHAIR;
  const draw = beat(u, draws[0], draws[1]), tuck = beat(u, tucks[0], tucks[1]), out = drawn * (draw - tuck);
  const side = aisle(s), sin = Math.sin(s.yaw), cos = Math.cos(s.yaw);
  const step = beat(u, steps[0], steps[1]), walk = beat(u, walks[0], walks[1]), down = beat(u, sits[0], sits[1]);
  // (from wherever he stood)
  const dx = from.x - s.x, dz = from.z - s.z;
  const startAcross = side * (dx * cos - dz * sin), startAhead = dx * sin + dz * cos;
  const besideAcross = startAcross + (beside - startAcross) * step;
  const besideAhead = startAhead * (1 - step) + drawn * draw * (1 - follows);
  const across = side * curved(besideAcross, corner[0], inward[0], 0, walk);
  const hips = curved(besideAhead, corner[1], inward[1], stands, walk) - (stands - BIG.ahead * big) * down;
  // (his feet stay where he stood before the seat as he sits back, and come in under him as he draws the chair in)
  const foot = (stands - BIG.ahead * big) * down - (stands - s.foot) * tuck;
  const ahead = hips - out;
  return { x: s.x + across * cos + ahead * sin, z: s.z - across * sin + ahead * cos, down, foot, out };
}

/** Where he is on his way into a chair (`chairPlace`). */
export interface ChairPlace {
  x: number;
  z: number;
  down: number;
  foot: number;
}

/** Where his wrist is as he holds a chair's rail: out from its middle, and over the rail (m). */
function railHold(knobs?: Knobs): readonly number[] {
  const { holds, overKnob } = ROUND_CHAIR;
  return knobs ? [knobs.across + overKnob[0], knobs.high + overKnob[1]] : holds;
}

/** by which share of his hand's way to the rail his arm follows it whole */
const RAIL_LED = 0.35;
const up = new Vec3(0, 1, 0), across = new Vec3(1, 0, 0);
export function chairHands(s: HeldChair, u: number, left: HandJoints, right: HandJoints, size = 1, joints?: Joints) {
  const entry = s.seat.entry;
  if (!entry?.slide) return;
  const side = aisle(s);
  const { rail: [reaches, holds, lets, gone], closes, edges, overRail, grips } = ROUND_CHAIR;
  const big = bigger(size), hold = railHold(entry.knobs), holdsOut = hold[0], holdsUp = hold[1] + BIG.knob * big;
  const council = s.seat.tap;
  const rail = council ? beat(u, 0, 0.13) - beat(u, 0.31, 0.42) : beat(u, reaches, holds) - beat(u, lets, gone);
  const closed = council ? rail : beat(u, holds, holds + closes) - beat(u, lets - closes, lets);
  // Council chairs are approached diagonally from behind. While facing across the
  // chair, the shoulder on the table side lines up with the near end of the rail.
  const lead = s.seat.tap ? side : -side;
  // (let go of as the chair comes to rest: over the last 0.07, his hands were round his thighs and back in 0.17 s, and
  // both elbows flicked out)
  const seat = council ? beat(u, 0.55, 0.76) - beat(u, 0.86, 1) : beat(u, edges[0], edges[1]) - beat(u, edges[2], edges[3]);
  const over = (council ? 0.06 : ROUND_LEGS.up) + (u > edges[1] ? BIG.lap * big : 0);
  for (const h of [left, right]) {
    const k = seat || (h.s === lead ? rail : 0);
    if (!k) continue;
    const wrist = h.vis.parent!, elbow = wrist.parent!, shoulder = elbow.parent!, chest = shoulder.parent!;
    const round = Math.sin(Math.PI * (council ? seat : k));
    const aim = rail ? new Vec3(side * (holdsOut + overRail[0] * round), entry.rail! + holdsUp + overRail[1] * round, -0.22)
      : council ? new Vec3(h.s * (0.24 + 0.1 * round), 0.51 + over * round, -0.01)
      : new Vec3(h.s * (grips[0] + ROUND_LEGS.out * round), grips[1] + over * round, 0.03);
    // (to the rail his hand goes by its place from where it hangs, the arm after it: the joints turned there alone, it
    // came up through the back's side)
    if (rail && !council) {
      // (it's as high as the rail before it's there: rising all the way, its palm came in through the knob)
      const hangs = entry.slide.worldToLocal(wrist.getWorldPosition(new Vec3())), high = aim.y;
      aim.lerp(hangs, 1 - k).setY(hangs.y + (high - hangs.y) * k * (2 - k));
    }
    const target = chest.worldToLocal(entry.slide.localToWorld(aim));
    const arm = shoulder.quaternion.clone(), fore = elbow.quaternion.clone();
    const upper = elbow.position.length(), forearm = wrist.position.length();
    if (rail) {
      // Follow the hand down to a low rail when the arm alone falls short.
      // resetPose restores the shoulder before each frame.
      const reach = target.clone().sub(shoulder.position);
      const short = reach.length() - upper - forearm;
      if (short > 0) shoulder.position.addScaledVector(reach.normalize(), Math.min(short, 0.04) * rail);
    }
    reachArm(shoulder, elbow, upper, forearm, target, new Vec3(h.s * 0.7, -1, -0.65));
    const turn = new Quat().setFromAxisAngle(up, rail ? s.yaw - side * Math.PI / 2 : s.yaw);
    turn.multiply(new Quat().setFromAxisAngle(across, rail ? -1.38 : council ? -1.1 : -grips[2]));
    turn.premultiply(elbow.getWorldQuaternion(new Quat()).invert());
    clampWrist(turn, h.s > 0, turn);
    const follows = rail && !council ? beat(k, 0, RAIL_LED) : k;
    shoulder.quaternion.copy(arm.slerp(shoulder.quaternion, follows));
    elbow.quaternion.copy(fore.slerp(elbow.quaternion, follows));
    wrist.quaternion.slerp(turn, k);
    // (opened and closed from the hand his class has: a fist's palm turned 80 degrees in the frame he let go)
    const own = new Map<Node, Quat>();
    h.vis.traverse((bone) => { own.set(bone, bone.quaternion.clone()); });
    poseHand(h, 0.18 + (rail ? 0.56 * closed : 0.35 * k), 0.14);
    // Keep the wrist on the rail while the arm blends in and out of the reach.
    if (joints && s.seat.tap) fitArm(joints, h.s > 0);
    for (const [bone, was] of own) bone.quaternion.copy(was.slerp(bone.quaternion, k));
  }
}

/** His hands at a chair as plain numbers (`chairHands`), for a pose made in a worker, which has no room and no chair
 *  (`poseApart.ts`): `slide` is the world matrix of the part that slides. */
export interface ChairSent extends Pick<SeatSpot, 'x' | 'z' | 'fx' | 'fz' | 'yaw'> {
  share: number;
  /** how many times the usual size he is */
  size: number;
  tap?: boolean;
  rail: number;
  knobs?: Knobs;
  slide: number[];
}

/** `spot`'s chair as it stands now, `share` of the way into it, to be sent. */
export function chairSent({ x, z, fx, fz, yaw, seat }: SeatSpot, share: number, size: number): ChairSent {
  const { rail, knobs, slide } = seat.entry!;
  slide!.updateWorldMatrix(true, false);
  return { x, z, fx, fz, yaw, share, size, tap: seat.tap, rail: rail!, knobs, slide: slide!.matrixWorld.toArray() };
}

/** His hands on a chair sent (`chairSent`). */
export function sentChairHands({ slide, rail, knobs, share, size, tap, ...place }: ChairSent, hands: { L: HandJoints; R: HandJoints }): void {
  sentSlide.matrixWorld.fromArray(slide);
  chairHands({ ...place, seat: { tap, entry: { slide: sentSlide, rail, knobs } } }, share, hands.L, hands.R, size);
}
/** where a sent chair stands */
const sentSlide = new Node();
