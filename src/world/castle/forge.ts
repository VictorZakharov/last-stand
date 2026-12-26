// Maud's forge: dressed stones in courses round its ash hole, the hearth's pan under its hood and its stack, and the great
// bellows on their lever (smithy.ts stands them and lights the fire).
import type { Frame } from '../../data/castlePlan';
import { type Geometry, Mat4, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid, newOutline, sawnOut } from './eased';
import { board, boss, fine, framed, stud, turned } from './joinery';
import { add, block, pole } from './kit';
import type { CastleMats } from './mats';
import { TEXEL } from './wallwork';
import { chain, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A course of dressed blocks along x from `from` to `to` in a face at z, a little uneven, joints `shift`ed. */
function course(node: Node, mats: CastleMats, from: number, to: number, y: number, high: number, z: number, shift: number, rng: () => number): void {
  const count = Math.max(1, Math.round((to - from) / 0.42));
  const each = (to - from) / count;
  let left = from;
  for (let k = 0; k <= count; k++) {
    const right = Math.min(to, from + (k + shift) * each);
    if (right - left > 0.05) board(node, right - left - 0.012, high - 0.012, 0.2, (left + right) / 2, y, z - 0.1 + rng() * 0.016, mats.rubble,
      { ease: 0.024, texel: TEXEL });
    left = Math.max(left, right);
  }
}

/** What the camera keeps off at a forge stood in `frame` (`Wall`'s 'beyond'): from its hearth up to its stack. With him a
 *  stride before the fire it stood under the hood, and the lip was a black bar across his back. */
export function forgeMet({ x, z, turn }: Frame): { geometry: Geometry; at: Mat4 } {
  const geometry = shapes.box(2, 2.6, 1.84).translate(-0.02, 2.15, 0);
  return { geometry, at: new Mat4().makeRotationY(turn).setPosition(x, 0, z) };
}

/** The forge (its frame: the wall behind it at -x, the fire at x = 0.2): a hearth of stones with its ash hole, a hood on
 *  two iron columns, a stack up through the roof. */
export function forge(node: Node, mats: CastleMats): void {
  const rng = mulberry(31);
  block(node, 1.42, 0.84, 1.22, -0.05, 0, 0, mats.dark);
  for (const [turn, half, off] of [[Math.PI / 2, 0.75, 0.85], [0, 0.836, 0.75], [Math.PI, 0.836, 0.75]] as const) {
    const face = framed(node, 0, 0, 0, turn);
    for (let row = 0; row < 3; row++) {
      if (off === 0.85 && row < 2) {
        // (round the ash hole)
        course(face, mats, -half, -0.27, row * 0.283 + 0.003, 0.28, off, row % 2 ? 0.5 : 1, rng);
        course(face, mats, 0.27, half, row * 0.283 + 0.003, 0.28, off, row % 2 ? 0.5 : 1, rng);
      } else course(face, mats, -half, half, row * 0.283 + (off === 0.85 ? 0.003 : 0), 0.28, off, row % 2 ? 0.5 : 1, rng);
    }
  }
  const mouth = framed(node, 0.86, 0, 0, Math.PI / 2);
  board(mouth, 0.13, 0.4, 0.1, -0.24, 0, 0, mats.trim, { ease: 0.014 });
  board(mouth, 0.13, 0.4, 0.1, 0.24, 0, 0, mats.trim, { ease: 0.014 });
  for (let k = 0; k < 5; k++) {
    const stone = framed(mouth, 0, 0.36, 0);
    stone.rotation.z = (k - 2) * 0.56;
    board(stone, 0.13, 0.15, [0.108, 0.1, 0.13, 0.1, 0.108][k], 0, 0.12, 0, mats.trim, { ease: 0.012 });
  }
  for (let k = 0; k < 7; k++) add(mouth, shapes.icosahedron(0.045 + rng() * 0.03, 0), mats.dark, (rng() - 0.5) * 0.3, 0.03, -0.02 + rng() * 0.12);
  // --- the hearth, its pan, and the wall behind the fire ---
  board(node, 1.86, 0.1, 1.66, 0, 0.85, 0, mats.trim, { ease: 0.024 });
  vessel(node, [[0.5, 0.945], [0.53, 0.96], [0.53, 1.0], [0.48, 1.005], [0.45, 0.965], [0, 0.955]], 0.2, 0, 0, mats.iron, 20);
  for (let k = 0; k < 16; k++) {
    const [angle, r] = [rng() * TAU, 0.58 + rng() * 0.16];
    add(node, shapes.icosahedron(0.03 + rng() * 0.03, 0), mats.dark, 0.1 + Math.cos(angle) * r, 0.97, Math.sin(angle) * r);
  }
  board(node, 0.26, 1.1, 1.5, -0.815, 0.95, 0, mats.trim, { ease: 0.02 });
  // --- the hood ---
  const [foot, head] = [2.02, 3.16];
  const low = { back: -0.95, front: 0.78, half: 0.84 }, high = { back: -0.88, front: -0.12, half: 0.38 };
  const laid = new Laid();
  const face = (corners: readonly Vec3[], out: Vec3): void => {
    const [a, b, c, d] = corners.map((point) => laid.corner(point, out.clone().normalize(), (Math.abs(out.x) > Math.abs(out.z) ? point.z : point.x) * 0.7,
      point.y * 0.7));
    laid.quad(a, b, c, d, out);
  };
  face([V(low.front, foot, -low.half), V(low.front, foot, low.half), V(high.front, head, high.half), V(high.front, head, -high.half)], V(1.1, 0.9, 0));
  for (const side of [-1, 1]) {
    face([V(low.back, foot, side * low.half), V(low.front, foot, side * low.half), V(high.front, head, side * high.half),
      V(high.back, head, side * high.half)], V(0, 0.4, side));
  }
  add(node, laid.geometry(), mats.wall);
  board(node, low.front - low.back + 0.12, 0.16, low.half * 2 + 0.12, (low.front + low.back) / 2, foot - 0.12, 0, mats.cast, { ease: 0.03 });
  // (its lip is iron, black from the smoke: in stone, an arm's length from the fire, it burned white)
  for (let k = -4; k <= 4; k++) stud(framed(node, low.front + 0.06, foot - 0.04, k * 0.19, Math.PI / 2), 0, 0, 0, 0.016, mats.iron);
  board(node, low.front - low.back, 0.05, low.half * 2, (low.front + low.back) / 2, foot - 0.14, 0, mats.dark, { ease: 0 });
  for (const side of [-1, 1]) {
    turned(node, 'pillar', 0.075, foot - 0.12 - 0.95, 0.7, 0.95, side * 0.72, mats.cast, 10);
    fine(pole(node, V(low.front + 0.01, foot, side * low.half), V(high.front + 0.01, head, side * high.half), 0.035, mats.trim, 7));
  }
  const arms = framed(node, 0.36, 2.56, 0, Math.PI / 2);
  arms.rotation.order = 'YXZ';
  arms.rotation.x = -Math.atan2(low.front - high.front, head - foot);
  boss(arms, mats, 'star', 0.24, 0, 0, 0.035, { material: mats.carvedStone });
  // --- the stack ---
  const stack = framed(node, -0.5, 0, 0);
  block(stack, 0.726, 3.62, 0.726, 0, head - 0.03, 0, mats.wall);
  for (const [y, out] of [[head - 0.04, 0.06], [4.4, 0.05], [6.42, 0.07]]) board(stack, 0.72 + out * 2, 0.13, 0.72 + out * 2, 0, y, 0, mats.trim, { ease: 0.03 });
  vessel(stack, [[0.23, 0], [0.21, 0.06], [0.17, 0.42], [0.2, 0.47], [0.2, 0.53], [0.145, 0.53], [0.14, 0.12]], 0, 6.545, 0, mats.clay, 16);
}

/** The great bellows (their nose to +z): two pear-shaped boards, the leather folded between them, on a trestle, a pole
 *  over them to work them by. */
export function bellows(node: Node, mats: CastleMats): void {
  const round = 26;
  /** the boards' outline: broad behind, drawn in to the nose */
  const edge = (k: number, size: number): [number, number] => {
    const angle = (TAU * k) / round;
    const z = Math.cos(angle);
    const nose = Math.max(0, z);
    return [Math.sin(angle) * 0.4 * (1 - 0.8 * nose ** 1.3) * size, (z > 0 ? z * 0.62 : z * 0.42) * size - 0.06];
  };
  const plate = (): ReturnType<typeof newOutline> => {
    const outline = newOutline();
    for (let k = 0; k <= round; k++) {
      const [x, z] = edge(k, 1);
      if (k) outline.lineTo(x, -z);
      else outline.moveTo(x, -z);
    }
    return outline;
  };
  const [low, tilt] = [0.62, 0.42];
  for (const [y, lean] of [[low, 0], [low + 0.05, tilt]]) {
    const leaf = framed(node, 0, y, 0.56);
    leaf.rotation.x = lean;
    add(framed(leaf, 0, 0, -0.56), sawnOut(plate(), 0.034, 2, 0.006).rotateX(-Math.PI / 2), mats.planks);
    for (const x of [-0.16, 0.16]) board(leaf, 0.06, 0.03, 0.66, x, lean ? 0.034 : -0.03, -0.66, mats.timber);
  }
  const laid = new Laid();
  let before: number[] = [];
  const folds = 8;
  for (let fold = 0; fold <= folds; fold++) {
    const share = fold / folds;
    const line = Array.from({ length: round + 1 }, (_, k) => {
      const [x, z] = edge(k, fold % 2 ? 1.045 : 0.93);
      const top = low + 0.05 + Math.sin(tilt) * (0.56 - z);
      const y = low + 0.034 + (top - low - 0.034) * share;
      const angle = (TAU * k) / round;
      return laid.corner(V(x, y, z), V(Math.sin(angle), 0, Math.cos(angle)), (k / round) * 2.4, share * 0.7);
    });
    if (before.length) for (let k = 1; k <= round; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], V(Math.sin((TAU * (k - 0.5)) / round), 0,
      Math.cos((TAU * (k - 0.5)) / round)));
    before = line;
  }
  const leather = laid.geometry();
  leather.computeVertexNormals();
  add(node, leather, mats.leather);
  for (let k = 0; k < round; k += 2) {
    const [x, z] = edge(k, 1);
    const nail = framed(node, x, low + 0.017, z, (TAU * k) / round);
    stud(nail, 0, 0, 0.002, 0.009, mats.gold);
  }
  const nose = vessel(node, [[0.06, 0], [0.055, 0.04], [0.036, 0.1], [0.03, 0.34], [0.034, 0.36]], 0, low + 0.02, 0.5, mats.iron, 10);
  nose.rotation.x = Math.PI / 2;
  for (const z of [-0.36, 0.34]) {
    for (const side of [-1, 1]) board(node, 0.075, low - 0.036, 0.075, side * 0.3, 0, z, mats.timber);
    board(node, 0.7, 0.07, 0.07, 0, low - 0.1, z, mats.timber);
  }
  for (const side of [-1, 1]) board(node, 0.05, 0.06, 0.66, side * 0.3, 0.16, 0, mats.timber);
  // (its lever, on a post behind it)
  board(node, 0.1, 1.95, 0.1, 0.46, 0, -0.42, mats.timber);
  pole(node, V(0.46, 1.86, -0.42), V(0, 1.86, -0.42), 0.026, mats.iron, 8);
  const beam = pole(node, V(0, 1.78, -0.72), V(0.02, 1.95, 0.42), 0.033, mats.timber, 8);
  beam.name = 'bellows pole';
  chain(node, mats, V(0, 1.78, -0.66), V(0, 1.07, -0.44));
  fine(pole(node, V(0.02, 1.93, 0.36), V(0.02, 1.5, 0.38), 0.008, mats.sack, 5));
  turned(node, 'short', 0.02, 0.13, 0.02, 1.38, 0.38, mats.planks, 8);
}
