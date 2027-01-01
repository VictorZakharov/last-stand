// The lone Sword's chain as he moves in it: down across him from the right shoulder, back from the left and right
// round to his side, then looped up behind him and overhead with a long step. Each cut starts where the one before it ended, so nothing resets between blows.
// The hand is keyed as the arm is asked to hold it (`Held`: in his own axes about the chest's joint), his body as the
// turns that carry it there.
import { Vec3 } from '../../engine/api/index.ts';
import type { Held } from '../../combat/swordHew';
import { curve, type Keys } from './motion';
import type { Joints } from './rig';
import { GREAT_BODY, GREAT_COILED, GREAT_HAND, UNDER_BODY, UNDER_HAND } from './greatChain';
import { CUT, isGreat, kindOf } from '../../combat/chainLinks';

type Rows = readonly (readonly number[])[];
import { STRIKES } from '../../combat/heldStrikes';
import { clamp, smooth } from '../../util.ts';

const deg = Math.PI / 180, cm = 0.01;
export const read = (rows: Rows, beat: number): number[] =>
  rows[0].slice(1).map((_, i) => curve(rows.map(row => [row[0], row[i + 1]] as const) as Keys, beat));

/** Each cut's rows with the one before's last move and the one after's first at its ends: a curve comes to rest at its
 *  last key, and he stood still for a tenth of a second between one blow and the next. */
export function linked(cuts: Rows[]): Rows[] {
  return cuts.map((rows, i) => {
    const before = i ? cuts[i - 1].at(-2)! : undefined, after = cuts[i + 1]?.[1];
    return [
      ...before ? [[before[0] - 2, ...before.slice(1)]] : [],
      ...rows,
      ...after ? [[2 + after[0], ...after.slice(1)]] : [],
    ];
  });
}

/** the great weapons' cuts, linked as the chain's three are, after the one-handed ones (chainLinks.ts) */
const { open, back, drive, poke, sweep, under } = GREAT_HAND;
const GREAT = [...linked([open, back, drive]), poke, sweep, under];
/** the arm's part of keys that hold the palm's too, and the palm's */
const armOf = (rows: Rows): Rows => rows.map(row => row.slice(0, 10));
const palmOf = (rows: Rows): Rows => rows.map(row => [row[0], ...row.slice(10).map(value => value / 100)]);

// Beat (the blow lands at 1, settled at 2) | the hand (cm: left, up, ahead) | the blade's way | the elbow's side
const HAND: Rows[] = [...linked([
  [
    [-0.75, -27, -45, -16,   -70,  -59,   40,     7,  -98,  -16],
    [-0.45, -35, -34, -15,   -81,  -59,    2,   -11,   23,  -97],
    [-0.12, -42, -10, -16,   -91,   -4,  -40,   -19,  -19,  -96],
    [0.18, -38,  16, -15,   -60,   41,  -69,   -23,  -62,  -75],
    [0.42, -33,  26, -11,   -35,   56,  -75,   -35,  -79,   50],
    [0.64, -30,  27,   3,   -49,   85,  -20,   -42,  -76,   49],
    [0.85, -17,  17,  40,   -46,   66,   59,   -36,  -75,   56],
    [1.00,   2,   3,  57,    -8,   15,   98,   -43,  -87,   24],
    [1.22,  22, -17,  46,    51,  -19,   84,   -64,  -76,    9],
    [1.55,  34, -26,  26,    97,  -24,    5,   -99,   14,   -9],
    [2.00,  43,   1,  12,    74,   34,  -58,     8, -100,   -2],
  ],
  [
    [0.00,  43,   1,  12,    74,   34,  -58,     8, -100,   -2],
    [0.30,  37,  16,  15,    66,   60,  -45,     2,  -95,  -32],
    [0.50,  32,  18,  21,    79,   58,  -19,     9,  -96,  -28],
    [0.76,  12,  11,  39,    87,   40,   28,   -99,  -13,    6],
    [1.00, -20,   1,  52,    47,   17,   87,   -50,  -19,   85],
    [1.20, -41,  -7,  38,    -8,   18,   98,   -46,   88,  -13],
    [1.46, -58,  -6,  18,   -73,   27,   62,   -73,   39,  -56],
    [1.72, -65,   5,   2,   -89,   44,   10,    -5,  -40,  -91],
    [2.00, -62,  19,  -7,   -65,   74,  -18,    18,  -76,  -62],
  ],
  [
     [0.00, -62,  19,  -7,   -65,   74,  -18,    18,  -76,  -62],
    [0.22,  -54,   38,    6,   -45,   89,    5,     0,  -94,  -34],
    [0.44,  -35,   53,   13,   -18,   96,  -22,   -60,  -67,   43],
    [0.64,  -19,   62,   14,     5,   83,  -55,   -77,   -6,   63],
    [0.80,  -13,   65,   23,    11,   87,  -47,   -53,    4,   85],
    // (down over his right shoulder, its blade out past his side to whoever sees him from behind)
    [0.90,  -15,   50,   38,     2,   99,   -2,   -53,   29,   79],
    [1.00,  -17,   22,   54,     8,   62,   78,   -83,  -29,  -47],
    // (on down to his left, out past his own side: straight down, his back hid the whole of it)
    [1.12,   -8,   -1,   58,    18,   20,   96,   -73,  -24,  -63],
    [1.36,   14,  -26,   48,    46,  -20,   86,   -96,  -26,  -11],
    [1.66,    6,  -34,   38,    34,  -33,   88,   -39,  -90,  -18],
    [2.00,  -26,  -38,   19,   -44,  -42,   80,    34,   13,  -93],
  ],
]), [
    [0.00,  -30,  -25,   -8,    -5,    0,  100,   -45,   10,  -89],
    // (up by his shoulder, its point on the foe: held at his hip it stood upright there to whoever sees him from behind, and
    // the thrust was a shove)
    // (from out wide, in across him at the foe: straight ahead, whoever sees him from behind saw its end alone)
    [0.40,  -50,   12,   -8,    34,    7,   94,   -62,  -20,  -76],
    [0.62,  -48,   10,   16,    30,    5,   95,   -58,  -52,  -62],
    [0.82,  -38,    6,   53,    23,    4,   97,   -36,  -90,  -24],
    [1.00,  -30,    4,   75,    21,    4,   98,   -26,  -96,  -10],
    [1.14,  -31,    4,   75,    21,    5,   98,   -26,  -96,  -10],
    [1.30,  -32,   -6,   67,    18,    6,   98,   -32,  -93,  -18],
    [1.55,  -29,  -19,   43,    11,   13,   99,   -44,  -70,  -56],
    [2.00,  -27,  -24,   11,   -13,    8,   99,   -41,  -20,  -89],
], [
    [0.36,   35,   16,   14,    76,   59,  -27,   -47,   -7,  -88],
    [0.60,   27,   10,   36,    93,   37,    2,    44,  -89,  -12],
    [0.80,    3,    5,   51,    88,   20,   42,    -7,  -78,   63],
    [1.00,  -26,    0,   57,    48,    8,   87,   -70,  -70,  -15],
    [1.20,  -48,   -6,   32,    -3,   -7,  100,   -87,   -6,   49],
    [1.46,  -55,   -7,   12,   -55,    1,   83,   -88,   40,   25],
    [2.00,  -60,    1,    4,   -88,   47,   12,    -6,  -56,  -83],
], armOf(UNDER_HAND), ...GREAT.map(armOf)];

// Beat | the turn of his chest to his left, his fold forward and his bank to his left (degrees) | how far he sinks,
// goes to his left and ahead (cm) | the free arm forward, out and bent (degrees) | the turn of his hips (degrees).
// The hips set off first and stop first, the chest after them, then the hand, and the tip last: turned together with the
// arm, or after it, a cut was an arm's swipe with no weight in it (`lab choreo` says the order each cut peaks in).
const BODY: Rows[] = [...linked([
  [
    [-0.75,   0,  2,  0,   0,  0,   0,    0,  8, 18,    0],
    [-0.20, -40,  0, -4,   6, -6,  -8,   26, 24, 70,  -22],
    [0.18,  -66, -7, -10,  8, -11, -13,  42, 30, 78,  -34],
    [0.44,  -62, -3, -8,   9, -7,  -3,   40, 34, 76,  -16],
    [0.70,  -26,  9, -1,  11,  3,  13,   10, 36, 78,   14],
    [1.00,   22, 21,  8,  13,  8,  22,  -22, 32, 84,   25],
    [1.34,   47, 24, 12,  13,  9,  24,  -36, 26, 90,   28],
    [2.00,   58, 14,  6,  11,  8,  17,  -30, 24, 96,   28],
  ],
  [
    [0.00,   58, 14,  6,  11,  8,  17,  -30, 24, 96,   28],
    [0.16,   62,  9,  2,  10,  7,  17,  -26, 26, 98,   22],
    [0.36,   44, 12, -3,  10,  2,  24,  -32, 30, 98,   -4],
    [0.60,   -4, 18, -9,  12, -5,  28,  -42, 36, 94,  -24],
    [0.90,  -44, 22, -14, 12, -11, 28,  -40, 44, 84,  -30],
    [1.30,  -60, 16, -15, 11, -12, 26,  -16, 46, 74,  -33],
    [2.00,  -70, -2, -8,   9, -10, 21,   14, 42, 70,  -33],
  ],
  [
    [0.00,  -70, -2, -8,   9, -10, 21,   14, 42, 70,  -33],
    [0.32,  -58, -12, -6,  4, -8,  10,   40, 34, 74,  -30],
    [0.58,  -44, -20, -3,   2, -5,  12,   48, 32, 72,  -18],
    [0.76,  -22, -10, -1,   7, -1,  27,   34, 30, 80,    0],
    [0.90,   -2,   6, -4,  13,  1,  38,    4, 24, 92,   10],
    [1.00,   10, 24, -7,  11,  2,  37,  -14, 22, 98,   13],
    [1.24,   23, 38, -9,  12,  3,  38,  -36, 18, 104,  15],
    [1.70,   20, 32, -8,  11,  3,  34,  -32, 18, 98,   14],
    [2.00,   12, 22, -5,   9,  2,  32,  -22, 18, 80,    9],
  ],
]), [
  [0.00, -30,  4, -2,   8, -4,  -4,   20, 26, 70,  -16],
  [0.40, -60,  4, -4,  12, -6,  -8,   52, 22, 40,  -34],
  [0.62, -46, 10, -2,  16, -3,  10,   40, 26, 56,  -10],
  [0.82,   8, 17,  2,  15,  1,  36,    4, 32, 84,   20],
  [1.00,  44, 24,  0,  12,  4,  42,  -26, 32, 78,   32],
  [1.14,  46, 25,  0,  12,  4,  43,  -32, 30, 74,   33],
  [1.45,  34, 16,  2,  12,  2,  38,  -16, 28, 80,   22],
  [2.00, -10,  8,  0,  10, -1,  28,   10, 26, 80,   -2],
], [
  [0.36,  52,  3,  2,  10,  2,  -7,  -20, 28, 95,   25],
  [0.60,  24, 12, -2,  15,  2,  10,  -34, 34, 95,   -6],
  [0.80, -12, 18, -8,  18, -2,  31,  -42, 38, 88,  -25],
  [1.00, -42, 20, -12, 19, -5,  41,  -36, 42, 80,  -33],
  [1.30, -60, 16, -12, 18, -6,  43,  -14, 44, 74,  -34],
  [2.00, -62,  6, -6,  13, -5,  36,    8, 38, 72,  -30],
], UNDER_BODY];
/** ...and with a weapon held in both hands (the blow from underneath the same) */
const GREAT_BODIES: Rows[] = [...linked([GREAT_BODY.open, GREAT_BODY.back, GREAT_BODY.drive]), GREAT_BODY.poke, GREAT_BODY.sweep, BODY[5]];

/** Where he stands through each cut: his left foot's place (m: left, ahead) and turn, then his right's. A step under every
 *  blow, each foot planted from the step that puts it down to its next: the left goes in under the first cut, the right
 *  comes up under the backhand and takes his weight, and the left lunges under the chop. */
const WAITS = [0.24, 0.02, 0.2, -0.23, -0.24, -0.6] as const;
const LEFT_IN = [0.26, 0.42, 0.22, -0.23, -0.24, -0.6] as const;
/** ...and under him again after the chop, to go round once more. (Left in the chop's stance he cut from it from then on, his
 *  feet still under every blow: `StepsUnder` in the lab fails a blow with no step.) */
const GATHERED = [0.22, 0.02, 0.2, -0.26, -0.1, -0.42] as const;
/** (under the backhand, further up than he stands: left where it was, the back foot was 95 cm behind the chop's front one
 *  and he sat down between them) */
const COMES_UP = [0.28, 0.38, 0.3, -0.31, 0.3, -0.22] as const;
const LUNGES = [0.24, 0.66, 0.1, -0.31, 0.12, -0.32] as const;
/** the beat each cut's step sets off, early enough for the foot to be down as the blow lands */
const STEPS = [0.42, -0.05, 0.42, 0.5, 0.42, 0.45];
/** the poke: drawn back over his right foot, then his left goes in under it, as deep as the chop's */
const POKES = [0.2, 0.66, 0.08, -0.24, -0.12, -0.35] as const;
/** held ready: his feet further apart than he waits, his weight over the back one */
export const READIED = [0.23, 0.2, 0.2, -0.23, -0.24, -0.45] as const;
const SWEEPS = [0.25, 0.56, 0.15, -0.23, -0.14, -0.6] as const;
/** out of the backhand that opened a chain his left foot is in already: his right comes up under the next cut, and his left
 *  goes in under the one after. (Each cut's own step asked for the foot he stood on, and he cut twice from one stance.) */
const PASSES = [...COMES_UP] as const, PASSES_ON = [...LUNGES] as const;
const STANCES = [[WAITS, LEFT_IN], [LEFT_IN, COMES_UP], [COMES_UP, LUNGES], [READIED, POKES], [READIED, SWEEPS], [READIED, POKES]] as const;
/** the poke's place after the chain's three: straight through from his ribs, his hips and back leg behind it */
export const POKE = STRIKES.poke.link;
/** the backhand as an opener, loaded over his back foot and stepped in with: the chain's own comes with his weight
 *  already forward from the cut before it, and let go from a stand it had nothing behind it */
export const SWEEP = STRIKES.left.link;
/** Whether a cut comes round from the chop, over the stance it left. */
export const comesRound = (link: number, feet: readonly number[]): boolean => kindOf(link) === 0 && (feet === LUNGES || feet === GATHERED);
/** how much further ahead his hips then are through the wind-up (cm) */
const OVER_FEET = 14;
/** the beat the chop's front foot is drawn half back at, under him again before the chain comes round */
const GATHERS = 1.5;
/** (`was`: where they stood. Come round from the chop only the front foot is drawn back: both stepping back under him as
 *  the blade went up, he sank between them as if he curtseyed) */
export const chainFeet = (cut: number, beat: number, was?: readonly number[]): readonly number[] => {
  const link = kindOf(cut);
  if (link === 2 && beat > GATHERS) return GATHERED;
  if (link === 0 && beat < STEPS[0] && (was === LUNGES || was === GATHERED)) return GATHERED;
  if (link === 0 && (was === SWEEPS || was === PASSES)) return PASSES;
  if (link === 1 && (was === PASSES || was === PASSES_ON)) return PASSES_ON;
  return STANCES[link][beat < STEPS[link] ? 0 : 1];
};

// Beat | where his palm faces: the edge led through each blow, and never rolled past what a wrist closed on a hilt can
// do (`lab choreo` lists each frame past it: the game's own limit then turned the sword, up to 169 degrees off its way).
const PALM: Rows[] = [...linked([
  [
    [-0.75,  0.62, -0.23,  0.75],
    [-0.45,  0.53, -0.01,  0.85],
    [-0.12,  0.51,  0.12,  0.85],
    [0.18,  0.69,  0.27,  0.67],
    [0.42,  0.81,  0.42,  0.40],
    [0.64,  0.83,  0.54,  0.14],
    [0.85,  0.76,  0.65, -0.01],
    [1.00,  0.70,  0.71, -0.11],
    [1.22,  0.68,  0.63, -0.37],
    [1.55,  0.66,  0.08, -0.75],
    [2.00,  0.55, -0.45, -0.70],
  ],
  [
    [0.00,  0.55, -0.45, -0.70],
    [0.30,  0.47, -0.69, -0.55],
    [0.50,  0.42, -0.82, -0.40],
    [0.76,  0.37, -0.92, -0.17],
    [1.00,  0.35, -0.93,  0.07],
    [1.20,  0.43, -0.85,  0.31],
    [1.46,  0.54, -0.60,  0.59],
    [1.72,  0.60, -0.40,  0.69],
    [2.00,  0.70, -0.26,  0.66],
  ],
  [
     [0.00,  0.70, -0.26,  0.66],
    [0.22,  0.86, -0.27,  0.43],
    [0.44,  0.95, -0.19,  0.23],
    [0.64,  0.99, -0.10,  0.12],
    [0.80,  1.00, -0.04,  0.07],
    [0.90,  1.00, -0.01,  0.04],
    [1.00,  1.00,  0.01,  0.03],
    [1.12,  1.00,  0.04,  0.01],
    [1.36,  1.00,  0.04,  0.01],
    [1.66,  1.00,  0.03,  0.01],
    [2.00,  1.00,  0.03,  0.01],
  ],
]), [
    [0.00,  0.38, -0.58, -0.73],
    [0.40,  0.45, -0.60, -0.66],
    [0.62,  0.54, -0.62, -0.57],
    [0.82,  0.64, -0.62, -0.45],
    [1.00,  0.73, -0.60, -0.33],
    [1.14,  0.81, -0.54, -0.23],
    [1.30,  0.89, -0.43, -0.14],
    [1.55,  0.96, -0.28, -0.03],
    [2.00,  0.99, -0.17,  0.04],
], [
    [0.36, -0.07, -0.58, -0.81],
    [0.60,  0.02, -0.72, -0.69],
    [0.80,  0.22, -0.87, -0.44],
    [1.00,  0.44, -0.90, -0.03],
    [1.20,  0.55, -0.74,  0.37],
    [1.46,  0.53, -0.55,  0.65],
    [2.00,  0.37, -0.26,  0.89],
], palmOf(UNDER_HAND), ...GREAT.map(palmOf)];

const vec = (v: number[], i: number) => new Vec3(v[i], v[i + 1], v[i + 2]);
/** A cut's keys for the arm as they are written, the palm read at each: what `lab choreo --fit` moves. */
export const chainKeys = (link: number): number[][] =>
  HAND[link].filter(([beat]) => beat >= -0.75 && beat <= 2).map(row => [...row, ...read(PALM[link], row[0]).map(value => value * 100)]);

/** An overhead's beat as the others see it: a touch ahead of the blow, so the blade is in the foe as it's hurt. (On the
 *  beat it only touched its crown, and the flash and sparks came with the weapon still up.) */
export const downBy = (beat: number, great = false): number => beat + (great ? 0.12 : 0.09) * Math.sin(Math.PI * clamp((beat - 0.78) / 0.57, 0, 1));
const asSeen = (link: number, beat: number): number => (kindOf(link) === CUT.drive ? downBy(beat, isGreat(link)) : beat);

/** How the arm is asked to hold the sword at `beat` of the cut `link`. */
export function chainHeld(link: number, beat: number): Held {
  beat = asSeen(link, beat);
  const rows = HAND[link], now = read(rows, beat);
  const at = vec(now, 0).multiplyScalar(cm), blade = vec(now, 3).normalize();
  const palm = vec(read(PALM[link], beat), 0).normalize();
  return { at, blade, palm, elbow: vec(now, 6).normalize() };
}

/** His body at `beat` of the cut `link`, his hips and the way it goes only `planted` of the way: running, his legs lead. */
export function chainBody(j: Joints, link: number, beat: number, planted: number, round = false, coiled = 0, body?: Rows): void {
  const [turn, fold, bank, sink, left, ahead, arm, out, bend, hips] = read(body ?? (isGreat(link) ? GREAT_BODIES : BODY)[kindOf(link)], asSeen(link, beat))
    .map((value, i) => value + (GREAT_COILED[i] - value) * coiled);
  j.hips.rotation.set(fold * 0.2 * deg * planted, hips * deg * planted, 0);
  const above = turn - hips;
  j.spine.rotation.set(fold * 0.4 * deg, above * 0.4 * deg, -bank * 0.4 * deg);
  j.chest.rotation.set(fold * 0.4 * deg, above * 0.6 * deg, -bank * 0.6 * deg);
  // (his eyes stay on the foe)
  const faced = above + hips * planted;
  j.neck.rotation.set(-fold * 0.45 * deg, -faced * 0.45 * deg, bank * 0.4 * deg);
  j.head.rotation.set(-fold * 0.3 * deg, -faced * 0.45 * deg, bank * 0.3 * deg);
  j.shoulderL.rotation.set(-arm * deg, 0, out * deg);
  j.elbowL.rotation.set(-bend * deg, 0, 0);
  // (come round from the chop his feet are a stride apart: drawn back as far as from a stand, his hips left the front one
  // 70 cm ahead and he sat down)
  const over = round ? OVER_FEET * (1 - smooth(clamp((beat - 0.45) / 0.5, 0, 1))) : 0;
  const place = new Vec3(left * cm, -sink * cm, (ahead + over) * cm);
  j.body.position.lerp(place, planted);
}
