// A pair's quick cuts as he sees them himself: each hand raised in its own upper corner and brought down across the view,
// the left the right's mirror image, and both together for the overhead. The whole arm is keyed with the blade: the
// forearm lies behind the edge, as far as a wrist lets it, and comes up from his side of the view. (Swung in a plane about
// a shoulder out of the frame, the blades crossed the view with no arm behind them.)
import { Vec3 } from '../../engine/api/index.ts';
import { read } from './swordChain';

type Rows = readonly (readonly number[])[];

// Beat (0 the wind-up, 1 the blow, 2 settled) | the right hand (cm from his eyes: right, up, ahead) | the weapon's way (the same)
// (at the blow the weapon lies across what he strikes, its head ahead of his hand: pointed at it there, a cut looked a
// poke. Past it the hand goes on across him and the weapon follows: turned across further than the arm, it could only be
// held from ahead of him, elbow first.)
// (Its way back to its own side is under the view, `PAIR_WAY`.)
const CUT: Rows = [
  [0.00, 28, -16, 56, 22, 80, 50],
  // (cocked out over his shoulder and ahead, not straight up: an axe's head was over the top of the view till it struck)
  [0.40, 34, -7, 52, 50, 52, 60],
  [0.52, 33, -6, 54, 46, 52, 68],
  // (begun soon enough to gather speed, and let run out past the blow: a quick cut's was built in two frames and gone in
  // as few, a jerk)
  [0.64, 31, -6, 57, 37, 50, 77],
  [0.74, 28, -6, 60, 23, 46, 86],
  [0.86, 22, -7, 63, 1, 39, 92],
  [1.00, 13, -10, 64, -32, 27, 90],
  [1.14, 6, -14, 63, -44, 17, 88],
  [1.34, -5, -19, 60, -58, 7, 81],
  // (it ends in view, low on the far side: carried off past the edge, he had no weapons between two cuts)
  // (and nearer him and lower than the hand that waits there: at the same spot, one sword went through the other's hilt)
  [1.60, -11, -23, 56, -64, 5, 77],
  [2.00, -14, -25, 53, -67, 6, 74],
];
const OVERHEAD: Rows = [
  [0.00, 28, -16, 56, 22, 80, 50],
  // (raised ahead of him, their heads in the top of the view: up over his own head, he saw two hafts and no weapon)
  [0.50, 26, -4, 50, 24, 58, 74],
  [0.80, 23, -1, 58, 12, 64, 74],
  // (their points on the foe side by side: each down its own side they framed it, and across each other blade went through blade)
  // (and left in it at the end, their points up: dropped to the view's foot, the heaviest blow ended on nothing)
  // (onto its shoulders, the hands in close: straight ahead of his own, the two came down either side of a foe and met neither)
  // (no closer than this, or his right sleeve crosses his eyes)
  [0.90, 15, -4, 65, -11, 44, 88],
  [1.00, 13, -10, 68, -16, 24, 95],
  [1.10, 12, -14, 69, -17, 8, 98],
  [1.25, 12, -17, 68, -18, -2, 98],
  [1.50, 16, -19, 61, -16, 12, 98],
  [2.00, 21, -22, 56, -10, 30, 95],
];
/** A cut held back, and the overhead: the weapon's head in the view all the while. (Waiting where a quick cut is cocked, an
 *  axe was out past the view's edge, and over the top of it for the overhead. Near upright, the hold looked like his rest:
 *  it leans well out to the side it comes from.) */
const HELD_BACK: Rows = [[0, 27, -9, 58, 34, 48, 74]];
/** An overhead held and let go: up together with their heads in the view, then down side by side through the foe. (By the
 *  quick one's keys, the two crossed at their points and stopped over the head of a foe he looked up from.) */
const SMITE: Rows = [
  [0.00, 28, -16, 56, 22, 80, 50],
  [0.50, 21, -5, 51, 5, 44, 78],
  [0.66, 21, -5, 51, 5, 44, 78],
  [0.80, 20, -1, 55, 2, 52, 76],
  // (he looks up as he makes it, so the foe is low in his view: ended level, the blades hung over its head)
  [0.90, 12, -4, 61, -3, 30, 95],
  // (down through its head to its shoulders and left there, the fists still over the view's foot)
  [1.00, 7, -20, 67, -4, 0, 99],
  [1.12, 7, -29, 67, -4, -4, 99],
  [1.40, 7, -31, 66, -4, -4, 99],
  [2.00, 13, -28, 61, -4, 2, 99],
];
/** Both blades drawn back low at his sides, their points ahead, and driven in side by side. */
const POKE: Rows = [
  [0.00, 28, -16, 56, 22, 80, 50],
  [0.45, 23, -12, 40, -12, 14, 97],
  [0.62, 23, -12, 36, -14, 14, 97],
  [0.74, 24, -13, 30, -15, 14, 97],
  // (low, the points up out of his fists: straight ahead of his eyes, each fist hid its own blade)
  [0.90, 18, -18, 60, -32, 16, 93],
  // (keyed further in than they are drawn: a wrist stops short of it)
  [1.00, 15, -20, 75, -33, 16, 93],
  [1.12, 15, -20, 78, -33, 16, 93],
  [1.36, 15, -20, 75, -32, 16, 93],
  [2.00, 22, -18, 52, -4, 28, 95],
];
/** Both heads low at his sides, dropped a little further, then up and in under the foe's ribs and on past it. (Each on its own
 *  side of the middle: nearer it, one head went through the other.) */
const UPSWING: Rows = [
  [0.00, 28, -16, 56, 22, 80, 50],
  // (the fists wide and the heads hanging in and down before them, the hafts seen along their length: level with the fists,
  // two bits hung there with no axe to them, and lying out to either side two pommels pointed at the foe)
  [0.45, 28, -15, 51, -16, -20, 97],
  [0.62, 28, -15, 49, -17, -21, 96],
  [0.76, 27, -17, 50, -17, -23, 96],
  [0.90, 23, -20, 54, -16, -18, 97],
  [1.00, 18, -21, 61, -16, -4, 98],
  [1.14, 16, -17, 64, -15, 20, 96],
  [1.40, 18, -9, 62, -4, 54, 84],
  [2.00, 23, -12, 58, 10, 70, 70],
];
/** The hand that waits while the other's held cut is made: at its rest, then up out of the way of that one's end. (Solved
 *  from his own shoulder as he coiled, its forearm ran out of turn and an axe rolled over in its hand.) */
const GUARD: Rows = [
  // (low while the other is drawn back high: level with it, nothing told which was to strike)
  // (and its head down too, then leaning out of the way: upright by the middle, it was the larger of the two all through the cut)
  [0.00, 28, -24, 57, 8, 56, 80],
  [0.45, 28, -28, 56, 2, 36, 93],
  [0.80, 33, -14, 58, 36, 66, 64],
  [2.00, 32, -11, 58, 32, 70, 62],
];
/** ...its edge (an axe's bit) in towards the middle */
const GUARD_EDGE = new Vec3(-0.95, 0.1, 0.25);
/** a move of a pair before his eyes: a cut across, the quick overhead, and the three both make together, held and let go */
export type PairMove = 'guard' | 'cut' | 'overhead' | 'smite' | 'poke' | 'upswing';
const KEYS: Record<PairMove, Rows> = { guard: GUARD, cut: CUT, overhead: OVERHEAD, smite: SMITE, poke: POKE, upswing: UPSWING };
/** A thrust goes along the blade, so nothing leads: it lies flat, its edge turned in, his palm down and his forearm from
 *  outside and below. (Its edge down with his elbow under it, the fist was folded back onto its forearm, and a finger came out
 *  through his bracer.) */
const THRUST_EDGE = new Vec3(-0.95, 0.3, 0);
/** An axe held low has its edge in and a little up, and turns it further up as it rises: in and up is as far as a forearm turns
 *  under a haft that points ahead. By the beats it turns between. (Turned down at first, his elbow went from over the haft to
 *  under it as it rose, and both hands flipped in a frame.) */
const LOW_EDGE = new Vec3(-0.5, 0.86, 0), RISING_EDGE = new Vec3(-0.6, 0.8, 0), RISES = [0.6, 1.1] as const;
/** how far a forearm at the least comes from over a blade it drives down (rad), and how far the handle turns in his palm there
 *  (rad): with less of it the wrist gave out, and the heads hung 17 degrees over where they were keyed, past the foe; from well
 *  over it instead, his sleeves filled the view */
const FROM_OVER: Partial<Record<PairMove, number>> = { smite: -0.04 }, IN_PALM = 1;

/** the edge is led along the way it goes from here to here in the beat; before and after, as at the nearer */
const LED = [0.8, 1.2] as const, STEP = 0.04;
/** how far along the weapon its way is read (m) */
const HEAD = 0.75;
/** where his shoulder would be if it kept still (m from his eyes: right, up, ahead), and which way it lies from his elbow */
const SHOULDER = [0.24, -0.42, 0.02] as const, BACK = new Vec3(0.12, -0.25, 1).normalize();
/** the forearm's turn from palm up (rad), and how far along the forearm the upper arm lies (0 square to it, 1 straight) */
const TURNED = [0.35, 2.7] as const, BENT = [0.1, 0.92] as const;
/** ...and the least of it once he reaches into the blow, from here to here in the beat: his arm goes out nearly straight.
 *  (Bent there, his upper arm stood up across his eyes.) */
const REACHES = [0.75, 1] as const, STRAIGHT = 0.88;
/** From here to here in the beat of a cut (over long enough: in a frame or two, his blade stalled as it did) his shoulder goes under his elbow, as far as the forearm's turn lets it: spent, the
 *  arm's under the view. (Still behind it, his upper arm loomed at the view's edge. Put under it whatever the forearm
 *  could turn, the wrist gave way and the blade dropped 59 degrees off its line.) */
const SPENT = [0.9, 1.5] as const, UNDER = new Vec3(0.65, -0.6, 0.45).normalize();
/** the forearm's angle to the weapon in the edge's plane, and off that plane (rad): what the wrist gives */
const ALONG = [0.75, 1.95] as const, ASIDE = 0.42;
/** ...and once a cut is spent, the weapon runs on nearly in line with his arm, its handle that much further round in his
 *  palm: held square, his elbow and his shoulder were out ahead of his hand, the sleeve a stump across the view */
const IN_LINE = 0.6;
/** ...while his elbow drops before his ribs and the forearm rises to the hand, the wrist bent back over it: how far under his
 *  shoulder the arm comes from then (m), and how far the wrist bends (rad). (Its handle turned in his palm instead, his
 *  fingers hooked over it one by one and the sleeve stood as high as the hand.) */
const DROPS = 0.55, BENT_BACK = 0.95;
/** ...and the overhead's from here to here in the beat, down onto the foe with his arms out behind it: held square, his
 *  elbows stood over his hands and his sleeves filled the view */
const CHOPS = [0.82, 1.04] as const, CHOP_LINE = 0.05;

export interface PairArm { at: Vec3; blade: Vec3; flat: Vec3; shoulder: Vec3; elbow: Vec3; slant: number }

const clamp = (value: number, [least, most]: readonly [number, number]) => Math.min(most, Math.max(least, value));
/** `beat` from here to here, eased (0..1) */
function smoothly(beat: number, from: number, to: number): number {
  const share = clamp((beat - from) / (to - from), [0, 1]);
  return share * share * (3 - 2 * share);
}
/** how far a cut is spent at `beat` (0..1) */
function spentAt(beat: number): number {
  const share = clamp((beat - SPENT[0]) / (SPENT[1] - SPENT[0]), [0, 1]);
  return share * share * (3 - 2 * share);
}

function placed(rows: Rows, beat: number): { at: Vec3; blade: Vec3 } {
  const [right, up, ahead, out, rise, on] = read(rows, beat);
  return { at: new Vec3(right, up, -ahead).multiplyScalar(0.01), blade: new Vec3(out, rise, -on).normalize() };
}

/** The way from his elbow to his shoulder: back, as far as the forearm (`arm`) can turn the palm (`palm`, its way) from it.
 *  (A palm-up cut with the shoulder under the elbow asked more than a forearm's half turn, and the fist went over.) */
function toShoulder(arm: Vec3, palm: Vec3, beat: number, move: PairMove): Vec3 {
  const up = palm.clone().addScaledVector(arm, -palm.dot(arm)).normalize(), side = new Vec3().crossVectors(up, arm);
  const spent = move === 'cut' ? spentAt(beat) : move === 'smite' ? smoothly(beat, 0.8, 1) : 0;
  const back = BACK.clone().lerp(UNDER, spent).normalize();
  const middle = (TURNED[0] + TURNED[1]) / 2, wanted = Math.atan2(-back.dot(side), back.dot(up)) - middle;
  const turn = clamp(middle + Math.atan2(Math.sin(wanted), Math.cos(wanted)), TURNED);
  // (the overhead's elbows drop again as the weapons go down through him: kept straight, his upper arms filled the view)
  const drops = move === 'overhead' || move === 'smite' ? clamp((beat - 0.84) / 0.14, [0, 1]) : 0;
  const out = clamp((beat - REACHES[0]) / (REACHES[1] - REACHES[0]), [0, 1]) * (1 - drops) * (1 - spent), natural = clamp(-back.dot(arm), BENT);
  const along = natural + Math.max(0, STRAIGHT - natural) * out * out * (3 - 2 * out);
  return up.multiplyScalar(Math.cos(turn)).addScaledVector(side, -Math.sin(turn)).multiplyScalar(Math.sqrt(1 - along * along))
    .addScaledVector(arm, -along);
}

/** A hand's arm at `beat` of its cut, or of both hands' overhead, in the eyes' view (right, up, back; m), its bones `fore`
 *  and `upper` long: where its grip is, the weapon's way and its flat's, its shoulder and where its elbow is from there. */
export function pairArm(move: PairMove, left: boolean, beat: number, scale: number, fore: number, upper: number, back = 0): PairArm {
  const overhead = move === 'overhead' || move === 'smite', rows = KEYS[move], { at, blade } = placed(rows, beat);
  if (back > 0) {
    const waits = placed(HELD_BACK, 0);
    at.lerp(waits.at, back);
    blade.lerp(waits.blade, back).normalize();
  }
  const led = clamp(beat, LED);
  const head = (when: number) => { const pose = placed(rows, when); return pose.at.addScaledVector(pose.blade, HEAD); };
  const edge = move === 'poke' ? THRUST_EDGE.clone() : move === 'guard' ? GUARD_EDGE.clone() : head(led + STEP).sub(head(led - STEP));
  // (and round to where it waits as it slows: all at once after it, the axes went over in his hands)
  if (move === 'upswing') edge.lerpVectors(LOW_EDGE, RISING_EDGE, smoothly(beat, ...RISES)).lerp(GUARD_EDGE, smoothly(beat, 1.2, 2));
  edge.addScaledVector(blade, -edge.dot(blade)).normalize();
  const flat = new Vec3().crossVectors(blade, edge);
  at.multiplyScalar(scale);
  // (the left's a little nearer him in the overhead, or both come down through each other)
  if (move === 'overhead' && left) at.add(new Vec3(0.02, -0.07, 0.05));
  const spent = move === 'cut' ? spentAt(beat) : 0;
  const reach = at.clone().sub(new Vec3(SHOULDER[0], SHOULDER[1] - DROPS * spent, -SHOULDER[2]).multiplyScalar(scale)).normalize();
  const over = FROM_OVER[move], driven = over === undefined ? 0 : smoothly(beat, 0.7, 0.95);
  const least = over !== undefined ? ALONG[0] + (over - ALONG[0]) * driven : overhead ? ALONG[0] + (CHOP_LINE - ALONG[0]) * clamp((beat - CHOPS[0]) / (CHOPS[1] - CHOPS[0]), [0, 1])
    : ALONG[0] + (IN_LINE - ALONG[0]) * spent;
  const turn = clamp(Math.atan2(reach.dot(edge), reach.dot(blade)), [least, ALONG[1]]);
  const bends = ASIDE + (BENT_BACK - ASIDE) * spent;
  const aside = clamp(Math.asin(reach.dot(flat)), [-bends, bends]);
  const arm = blade.clone().multiplyScalar(Math.cos(turn)).addScaledVector(edge, Math.sin(turn))
    .multiplyScalar(Math.cos(aside)).addScaledVector(flat, Math.sin(aside));
  const elbow = at.clone().addScaledVector(arm, -fore);
  const shoulder = elbow.clone().addScaledVector(toShoulder(arm, flat, beat, move), upper);
  elbow.sub(shoulder);
  if (left) {
    for (const way of [at, blade, shoulder, elbow]) way.x = -way.x;
    // (a cross of two ways mirrors the other way about)
    flat.set(flat.x, -flat.y, -flat.z);
  }
  return { at, blade, flat, shoulder, elbow, slant: over === undefined ? ALONG[0] - least : IN_PALM * driven };
}
