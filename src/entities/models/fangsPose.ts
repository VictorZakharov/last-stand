// Twin Fangs as he moves in it (third person): both weapons thrown up and wide as he springs, then two cuts down across him
// that cross, the right's and on its heels the left's, his trunk wrung one way and back behind them, and he ends low over
// his front foot with his arms crossed before they come open to his guard. Each hand's cut is the lone sword's first
// (swordChain.ts), as a pair's quick cuts are, the left's its mirror.
import { Vec3 } from '../../engine/api/index.ts';
import type { Held } from '../../combat/swordHew';
import { tunable } from '../../core/tuning';
import { FANGS } from '../../data/balance';
import type { Joints } from './rig';
import { read } from './swordChain';
import { mirrored, placed, type Rows } from './pairChain';

const deg = Math.PI / 180, cm = 0.01;

// Beat (its own blow lands at 1, settled at 2) | the right hand (cm: left, up, ahead) | the blade's way | the elbow's side |
// the palm's (hundredths)
const CUT: Rows = [
  [0.00, -36, -36,  -2,   -26,  -28,  92,   -35,  -86,  -45,   95,   0,  27],
  [0.22, -54,  12,  14,   -52,   78,  34,   -66,  -74,    6,   84,  42,  34],
  [0.42, -52,  38,   2,   -48,   76, -44,   -52,  -76,   38,   82,  50,  26],
  [0.64, -44,  44,   2,   -50,   80, -34,   -48,  -72,   50,   83,  54,  14],
  [0.84, -26,  28,  36,   -40,   78,  48,   -40,  -74,   54,   77,  63,   0],
  [1.00,  -2,   4,  58,    -4,   20,  98,   -43,  -87,   24,   70,  71, -11],
  [1.14,  18, -16,  50,    46,  -20,  86,   -60,  -79,   12,   68,  65, -34],
  [1.38,  30, -28,  34,    84,  -34,  40,   -78,  -60,    4,   66,  40, -60],
  [1.62,  31, -30,  32,    82,  -38,  40,   -78,  -60,    2,   68,  36, -60],
  [2.00,  10, -36,  32,    22,  -50,  84,   -55,  -82,  -18,   92,   6, -32],
];
/** Seconds as shares of the blows: the turn of his chest to his left and his fold forward (degrees) | how far he sinks and
 *  goes ahead (cm) | his hips' turn. 0 the press, 1 the right's blow, 2 the left's, 3 the end. */
const BODY: Rows = [
  [0.00, -8, 6, 4, 0, -4],
  [0.50, -30, -8, 6, 6, -16],
  [0.80, -14, 6, 14, 16, -2],
  [1.00, 14, 22, 20, 22, 12],
  [1.35, 26, 24, 20, 24, 18],
  [1.80, 4, 28, 23, 26, 2],
  [2.00, -14, 34, 25, 27, -10],
  [2.35, -20, 36, 24, 26, -14],
  [3.00, -14, 28, 19, 21, -10],
];

/** His own move, tuned live by name (docs/agents/warrior-kit.md): `cut` and `body` are the keys above. The left ends `over`
 *  and `further` out than the right (cm): on one line, his forearms went through each other. `fades`: from the pose before it (s). */
export const FANG_MOVE = tunable('fangs', { over: 13, further: 8, fades: 0.08, cut: CUT.flat(), body: BODY.flat() },
  { cut: CUT[0].length, body: BODY[0].length }, {
    cut: ['beat', 'left', 'up', 'ahead', 'bladeX', 'bladeY', 'bladeZ', 'elbowX', 'elbowY', 'elbowZ', 'palmX', 'palmY', 'palmZ'],
    body: ['when', 'turn', 'fold', 'sink', 'ahead', 'hips'],
  });

/** A tuned list of keys as its rows. */
const rowsOf = (keys: readonly number[], wide: number): Rows =>
  Array.from({ length: keys.length / wide }, (_, row) => keys.slice(row * wide, (row + 1) * wide));

/** How far through it `seconds` is: whole numbers at the press, each blow and its end. */
function phaseOf(seconds: number): number {
  const right = FANGS.first, left = right + FANGS.apart, end = FANGS.lunge + FANGS.hold;
  if (seconds < right) return seconds / right;
  if (seconds < left) return 1 + (seconds - right) / FANGS.apart;
  return Math.min(3, 2 + (seconds - left) / (end - left));
}

/** How a hand holds its weapon `seconds` in. */
export function fangHeld(left: boolean, seconds: number): Held {
  const blow = FANGS.first + (left ? FANGS.apart : 0), after = FANGS.lunge + FANGS.hold - blow;
  const beat = seconds < blow ? seconds / blow : Math.min(2, 1 + (seconds - blow) / after);
  const held = placed(rowsOf(FANG_MOVE.cut, CUT[0].length), beat);
  if (!left) return held;
  const past = Math.max(0, Math.min(1, (beat - 0.9) / 0.3)) * Math.max(0, Math.min(1, (2 - beat) / 0.35));
  held.at.y += FANG_MOVE.over * cm * past;
  held.at.z += FANG_MOVE.further * cm * past;
  return mirrored(held);
}

/** His body `seconds` in; its place and his hips only `planted` of the way (cast in a charge, the charge's legs lead). */
export function fangBody({ body, hips, spine, chest, neck, head }: Joints, seconds: number, planted: number): void {
  const [turn, fold, sink, ahead, hip] = read(rowsOf(FANG_MOVE.body, BODY[0].length), phaseOf(seconds));
  const above = turn - hip, faced = above + hip * planted;
  hips.rotation.set(fold * 0.2 * deg * planted, hip * deg * planted, 0);
  spine.rotation.set(fold * 0.4 * deg, above * 0.4 * deg, 0);
  chest.rotation.set(fold * 0.4 * deg, above * 0.6 * deg, 0);
  neck.rotation.set(-fold * 0.45 * deg, -faced * 0.45 * deg, 0);
  head.rotation.set(-fold * 0.3 * deg, -faced * 0.45 * deg, 0);
  body.position.lerp(new Vec3(0, -sink * cm, ahead * cm), planted);
}
