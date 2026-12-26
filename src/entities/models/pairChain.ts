// A pair's quick cuts as he moves in them (third person): the right hand's across, the left's back across from the other
// shoulder, then both overhead. Each hand's cut is the lone sword's first (swordChain.ts), the left's its mirror: the turn
// one leaves him in is the wind-up of the other, so nothing resets between them.
import { Vec3 } from '../../engine/api/index.ts';
import type { Held } from '../../combat/swordHew';
import type { CleaveMove } from '../../combat/cleaveMotion';
import { heldBetween } from './swordReadyPose';
import { pairStrikes, type Strike } from '../../combat/heldStrikes';
import type { Joints } from './rig';
import { chainBody, chainFeet, chainHeld, downBy, read } from './swordChain';

export type Rows = readonly (readonly number[])[];
const deg = Math.PI / 180, cm = 0.01;

/** which cut of the pair's it is: the chain's link whose steps and weight he moves with too */
export const PairLink = { Right: 0, Left: 1, Both: 2 } as const;
export type PairLink = typeof PairLink[keyof typeof PairLink];
export const pairLink = (move: CleaveMove): PairLink =>
  move.cut === 'overhead' ? PairLink.Both : move.side > 0 ? PairLink.Right : PairLink.Left;

// Beat (the blow lands at 1, settled at 2) | the right hand (cm: left, up, ahead) | the blade's way | the elbow's side |
// the palm's (hundredths)
/** the hand that has cut, back to its own side low before him as the other cuts over it */
const SPENT: Rows = [
  [0.00, 36, -25, 23, 97, -22, -8, -99, 7, -9, 66, -1, -75],
  [0.26, 38, -18, 36, 88, -4, 46, -45, -88, -10, 46, -20, -86],
  [0.60, 28, -32, 38, 50, -45, 74, -52, -84, -14, 78, 0, -56],
  [1.00, 12, -38, 38, 24, -58, 78, -56, -82, -18, 95, 2, -26],
  [1.35, -14, -40, 30, -8, -60, 80, -48, -86, -30, 99, 2, 8],
  [1.70, -32, -39, 12, -20, -48, 85, -40, -86, -40, 97, 0, 20],
  [2.00, -36, -36, -2, -26, -28, 92, -35, -86, -45, 95, 0, 27],
];
/** ...and one that waits its turn, drawn back a little as the other shoulder comes through, its head down by his leg: pointed
 *  ahead, it lay over the foe for as long as a strike was held; out from him, or an axe hung through his leg as he wound up */
const WAITS: Rows = [
  [0.00, -38, -30, 4, -28, -20, 94, -35, -86, -45, 95, 5, 28],
  [0.60, -42, -36, -2, -48, -56, 68, -30, -90, -40, 97, 0, 22],
  [1.30, -42, -36, -4, -48, -56, 68, -30, -90, -40, 97, 0, 22],
  [2.00, -36, -36, -2, -26, -28, 92, -35, -86, -45, 95, 0, 27],
];
/** both overhead: down either side of him, not before his middle, where his own back hid the blow from behind */
const BOTH: Rows = [
  [0.00, -36, -36, -2, -26, -28, 92, -35, -86, -45, 95, 0, 27],
  [0.20, -46, 4, 10, -30, 72, 62, -65, -75, 0, 92, 5, 38],
  [0.44, -38, 52, 6, -14, 84, -52, -80, -45, 40, 97, -10, 20],
  [0.58, -31, 62, 4, -6, 48, -88, -75, -20, 60, 100, -5, 10],
  [0.70, -31, 62, 18, -4, 84, -54, -72, -10, 65, 100, 0, 5],
  [0.82, -30, 54, 40, 4, 98, 14, -68, -15, 55, 100, 0, -4],
  [0.92, -28, 32, 58, 14, 70, 70, -61, -52, 3, 98, -7, -15],
  [1.00, -27, 15, 61, 13, 38, 91, -55, -71, -14, 98, -6, -13],
  [1.12, -30, 4, 60, 6, 16, 98, -48, -82, -20, 99, 0, -6],
  [1.30, -42, -18, 48, -26, -16, 95, -36, -90, -24, 96, 4, 26],
  [1.66, -46, -26, 36, -34, -24, 91, -34, -90, -28, 93, 3, 36],
  [2.00, -34, -34, 16, -14, -26, 95, -40, -86, -45, 98, 2, 16],
];
/** ...the hand that has just cut raised from across him, up before his chest. (Set off from its own side, it was faded
 *  there joint by joint, and went through his waist and behind it.) */
const BOTH_CROSSED: Rows = [
  SPENT[0],
  [0.18,  28,  12,  38,    48,   86,   16,   -50,  -85,  -10,    78, -32, -45],
  [0.33,  -4,  34,  38,    14,   98,   -8,   -80,  -55,   20,    92, -18, -12],
  ...BOTH.filter(([beat]) => beat > 0.4),
];
/** Beat | the turn of his chest to his left and his fold forward (degrees) | how far he sinks and goes ahead (cm) | his
 *  hips' turn: up on his feet and arched under the weapons, then thrown down behind them */
const BOTH_BODY: Rows = [
  [0.00, -56, 0, 9, 16, -26],
  [0.30, -26, -12, 2, 6, -12],
  [0.60, -6, -26, -4, 0, -2],
  [0.78, 0, -20, -2, 8, 0],
  [0.90, 2, 4, 10, 18, 0],
  [1.00, 2, 26, 19, 24, 0],
  [1.20, 2, 44, 28, 26, 0],
  [1.55, 0, 40, 26, 25, 0],
  [2.00, -8, 18, 14, 20, -4],
];
/** how far behind the right his left comes down (of the beat): together to the frame, the two moved as one thing */
const AFTER = 0.05;

export function placed(rows: Rows, beat: number): Held {
  const v = read(rows, Math.max(0, Math.min(2, beat)));
  const way = (i: number) => new Vec3(v[i], v[i + 1], v[i + 2]);
  return { at: way(0).multiplyScalar(cm), blade: way(3).normalize(), elbow: way(6).normalize(), palm: way(9).normalize() };
}
/** The left hand's as the right's. (Its grip is the right's turned over: the palm's side of it is the other one. Given
 *  the right's, his wrist went to its stop and the blade hung down behind him.) */
export function mirrored(held: Held): Held {
  for (const way of [held.at, held.blade, held.elbow, held.palm]) way.x = -way.x;
  held.palm.negate();
  return held;
}

/** how much of a held strike's turn, and of its crouch, is left with a weapon in each hand: he squares up behind both */
const SQUARED = 0.1, CROUCHED = 0.45;
/** how far off his middle either weapon keeps to its end in one, a point's thrust and a head's swing (m), and how long it is */
const APART = { point: 0.15, head: 0.17 }, LONG = 0.9;
/** The hand that rests while the other's strike across is held and let go: its weapon upright close before him, then drawn
 *  back to its own side as the other comes through where it stood. */
const GUARDS: Rows = [
  [0.00, -17, -20, 26, 8, 97, 12, -62, -78, 0, 90, -5, 40],
  [0.45, -17, -20, 26, 8, 97, 12, -62, -78, 0, 90, -5, 40],
  // (up by his shoulder, clear of the other's end: low at his side, that weapon came out at this one's wrist)
  [0.80, -40, -4, 14, -20, 92, 34, -66, -74, -10, 90, -5, 40],
  [1.40, -42, -2, 10, -24, 90, 36, -66, -74, -10, 90, -5, 40],
  // (still up at the end: let down as the other ran out, it fell across that one, as if dodging it late)
  [2.00, -42, -5, 10, -24, 88, 41, -66, -74, -10, 90, -5, 40],
];

/** The right's part of a thrust with both: drawn back level by its own ribs, wide of him, then straight in from there. (The lone
 *  sword's comes up by his shoulder with the elbow out: with one on either side he flapped. By his hips, his own forearms and
 *  back hid both blades from behind; palms down, so the blades' flats are seen from there, not their edges.) */
const LUNGE: Rows = [
  [0.00, -34, -22,  -4,   -5,  4, 100,  -45,  10, -89,  38, -58, -73],
  [0.40, -42,  -6,   2,   -3,  6,  99,  -50, -34, -80,  30, -94, -14],
  [0.62, -41,  -3,  12,   -2,  6,  99,  -52, -46, -72,  30, -94, -13],
  [0.82, -39,   6,  50,    8,  4,  99,  -52, -78, -34,  32, -94, -10],
  [1.00, -34,   9,  73,   14,  2,  99,  -48, -86, -16,  34, -93, -8],
  [1.30, -34,   9,  75,   14,  2,  99,  -48, -86, -16,  38, -92, -7],
  [1.46, -37,   0,  66,    3,  9,  99,  -46, -86, -24,  58, -80, -8],
  [1.66, -33, -17,  42,   -3, 12,  99,  -46, -70, -54,  84, -52,  -6],
  [2.00, -33, -24,  11,  -13,  8,  99,  -41, -20, -89,  99, -17,   4],
];
export const lunged = (beat: number): Held => placed(LUNGE, beat);

/** The right's part of an upswing with both, once it has landed: carried up before his face and let down again to his side.
 *  (The lone axe's goes on up over his head: two of them hung there for half a second, their heads together behind it.) */
const LET_DOWN: Rows = [
  [1.10, -26,  16,  55,    7,  52,  85,  -93, -34,  14,  100,  -4,   1],
  [1.22, -26,  29,  51,    8,  78,  62,  -90, -30,  25,   98,  -2, -16],
  [1.38, -27,  33,  46,    6,  90,  44,  -86, -40,  28,   97,  -1, -14],
  [1.60, -30,  17,  42,   -4,  76,  65,  -72, -68,   8,   98,   0,   2],
  [1.80, -33,  -8,  34,  -12,  38,  92,  -56, -80, -20,   98,   1,  10],
  [2.00, -34, -26,  22,  -14,   4,  99,  -44, -84, -36,   98,   2,  15],
];

/** Whether both of a pair's weapons make the held `strike`: all but the cuts across. */
export const bothStrike = (strike: Strike): boolean => pairStrikes(strike).length > 1;
/** A held strike of both at once: the right hand's (`right`) kept to its own side, the left its mirror image. (His left was
 *  the free arm of a man with one weapon, held out for balance with an axe in it: from play, "charging pose is wrong,
 *  both axes".) */
function bothHeld(right: Held, gap: number): [Held, Held] {
  const kept: Held = { ...right, at: right.at.clone(), blade: right.blade.clone() };
  kept.at.x = Math.min(kept.at.x, -gap - 0.09);
  kept.blade.x = Math.min(kept.blade.x, (-gap - kept.at.x) / LONG);
  kept.blade.normalize();
  return [kept, mirrored(copied(kept))];
}
const copied = ({ at, blade, elbow, palm }: Held): Held => ({ at: at.clone(), blade: blade.clone(), elbow: elbow.clone(), palm: palm.clone() });
/** Both hands, the right's first, as a held `strike` has them at `beat` of it (0 held): `made` is it as the right hand makes it. */
export function pairStruck(strike: Strike, made: Held, beat: number): [Held, Held] {
  const rests = placed(GUARDS, beat);
  if (strike === 'overhead') return [made, beat ? pairHeld(PairLink.Both, true, Math.max(RAISED, beat), false) : mirrored(copied(made))];
  if (strike === 'under' && beat > LET_DOWN[0][0]) return bothHeld(placed(LET_DOWN, beat), APART.head);
  if (bothStrike(strike)) return bothHeld(made, strike === 'poke' ? APART.point : APART.head);
  return strike === 'left' ? [rests, mirrored(copied(made))] : [made, mirrored(rests)];
}
/** the beat of the overhead both wait raised at */
const RAISED = 0.7;
/** out by his own side, the weapon up and ahead of him: the way a hand goes between low and high. (Straight there, an axe
 *  went by behind his neck.) */
const ROUND: Rows = [[0, -44, 6, 32, -22, 72, 66, -80, -55, 10, 94, -5, 33]];
/** On the way up his elbow stays by his ribs, and the hand is this far ahead of its blade, as a share. (Out at his shoulder's
 *  height with the blade already up, the wrist was folded back along the arm. Down they go together: the blades let down
 *  first, two axes crossed over his head and one went through his back.) */
const TUCKED = new Vec3(-0.35, -0.9, -0.25).normalize(), LEADS = 0.3;
/** How either hand gets from one pose to another, `share` of the way. */
export function pairWay(from: Held, to: Held, share: number, left: boolean): Held {
  const far = from.blade.angleTo(to.blade) > 1.3 || Math.abs(from.at.y - to.at.y) > 0.35;
  if (!far) return heldBetween(from, to, share);
  const round = placed(ROUND, 0), past = left ? mirrored(round) : round;
  const goes = (k: number): Held => heldBetween(heldBetween(from, past, k), heldBetween(past, to, k), k);
  if (to.at.y <= from.at.y) return goes(share);
  const first = Math.min(1, share / (1 - LEADS)), last = Math.max(0, (share - LEADS) / (1 - LEADS));
  const arm = goes(first), weapon = goes(last);
  const tucked = TUCKED.clone();
  if (left) tucked.x = -tucked.x;
  arm.elbow.lerp(tucked, Math.sin(Math.PI * first)).normalize();
  return { at: arm.at, elbow: arm.elbow, blade: weapon.blade, palm: weapon.palm };
}
/** His body behind both. */
export const SQUARED_UP = SQUARED;
export function squareUp({ body, hips, spine, chest, neck, head }: Joints): void {
  for (const part of [hips, spine, chest, neck, head]) {
    part.rotation.y *= SQUARED;
    part.rotation.z *= SQUARED;
  }
  body.position.x *= SQUARED;
  body.position.y *= CROUCHED;
}

/** how much further he drops into a side cut as it lands, and rises before it (cm): on his legs, not his arms alone */
const DROPS = 7;
/** 0 up to `from`, 1 at `top`, 0 again from `to` */
function bump(t: number, from: number, top: number, to: number): number {
  const k = Math.max(0, t < top ? (t - from) / (top - from) : (to - t) / (to - top));
  return k * k * (3 - 2 * k);
}

/** How long the hand that cut last takes from across him to its own side, once no cut follows (s). */
export const PAIR_HOME = 0.6;
/** ...and how it goes there, by share: round before him, as it does under the other's cut. */
export function pairHome(left: boolean, share: number): Held {
  // (slower over its first keys, where the blade turns right round: it whipped back at 33 m/s, faster than it had cut)
  const held = placed(SPENT, 2 * (share * share * (3 - 2 * share)) ** 1.5);
  return left ? mirrored(held) : held;
}

/** A pair's cut is spent out at his side, where the lone Sword's goes on round behind his shoulder: nothing followed a tap, and
 *  the axe was behind his head and back in a few frames. */
const spends = (beat: number) => (beat < 1.35 ? beat : 1.35 + 0.415 * (beat - 1.35));

/** a cut's hand higher before the blow and lower after it (m) */
function raised(held: Held, beat: number): Held {
  held.at.y += 0.13 * bump(beat, 0, 0.6, 1) - 0.1 * bump(beat, 1, 1.4, 2);
  return held;
}

/** How a hand holds its weapon at `beat`. `spent`: it made the cut before this one, and had gone `home` of its way back. */
export function pairHeld(link: PairLink, left: boolean, beat: number, spent: boolean, home = 0): Held {
  const cuts = link === (left ? PairLink.Left : PairLink.Right);
  // (the left's comes down from higher: level with the right's, it was across behind him before it was seen)
  const held = link === PairLink.Both ? placed(spent && home < 0.4 ? BOTH_CROSSED : BOTH, downBy(left ? beat - AFTER : beat))
    : cuts ? raised(chainHeld(0, spends(beat)), left ? beat : 2) : spent ? placed(SPENT, Math.max(beat, 2 * home)) : placed(WAITS, beat);
  return left ? mirrored(held) : held;
}

/** His body at `beat`, his hips and the way it goes only `planted` of the way: running, his legs lead. */
export function pairBody(j: Joints, link: PairLink, beat: number, planted: number, round: boolean): void {
  const { body, hips, spine, chest, neck, head } = j;
  const drop = DROPS * cm * planted * (bump(beat, 0.75, 1.15, 1.8) - 0.6 * bump(beat, 0, 0.45, 0.8));
  if (link === PairLink.Right) {
    chainBody(j, 0, beat, planted, round);
    body.position.y -= drop;
    return;
  }
  if (link === PairLink.Left) {
    const from = body.position.clone();
    chainBody(j, 1, beat, planted);
    const place = body.position.clone();
    place.y -= drop;
    body.position.copy(from);
    chainBody(j, 0, beat, planted);
    body.position.copy(place);
    for (const part of [hips, spine, chest, neck, head]) {
      part.rotation.y = -part.rotation.y;
      part.rotation.z = -part.rotation.z;
    }
    return;
  }
  const [turn, fold, sink, ahead, hip] = read(BOTH_BODY, downBy(beat));
  const above = turn - hip, faced = above + hip * planted;
  hips.rotation.set(fold * 0.2 * deg * planted, hip * deg * planted, 0);
  spine.rotation.set(fold * 0.4 * deg, above * 0.4 * deg, 0);
  chest.rotation.set(fold * 0.4 * deg, above * 0.6 * deg, 0);
  neck.rotation.set(-fold * 0.45 * deg, -faced * 0.45 * deg, 0);
  head.rotation.set(-fold * 0.3 * deg, -faced * 0.45 * deg, 0);
  body.position.lerp(new Vec3(0, -sink * cm, ahead * cm), planted);
}

export const pairFeet = (link: PairLink, beat: number, was: readonly number[]): readonly number[] => chainFeet(link, beat, was);
