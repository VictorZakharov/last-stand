// The Rootmother's eight roots, each one body from her hollow to its tips: over the rim, down the trunk, out over the
// floor past its knee, thinning all the way, side roots leaving it now one side, now the other, their ends in the
// earth. Its skin is the trunk's down to the knee and the floor joint's past it, so a root driven down into the soil
// bends there. (In two pieces, one a joint, the upper's end showed round the lower as a torn collar; and with every toe
// from one place, it was a bird's foot.)
import { Euler, Vec3, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { mulberry } from '../../../../../util';
import { BodyForm, type Brush } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import type { FormNet } from '../../../form/pieces';
import { boxOf } from '../../../form/pieces';
import { smoothed, strand } from '../../../form/strand';
import { noise3 } from '../../../shapes';
import { ROOTS, round, trunkAt, type RootmotherRig } from './rig';
import { MOSS, MOSS_TIPS, ROOT } from './tones';

const STRANDS = noise3(162);
const TAKEN = noise3(163);
/** how deep the furrows between a root's strands go (m) */
const FURROW = 0.075;
const MOSSY = MOSS.map((share, i) => (0.6 * share + 0.4 * MOSS_TIPS[0][i]) / ROOT[i]);

/** A length of root: its points and how thick it is at each (m). */
interface Length { points: Vec3Tuple[]; radii: number[] }

/** Root `i`: what of it lies on the trunk, and what goes out over the floor, its main length first. */
function lengthsOf(i: number, knee: Vec3): { down: Length; floor: Length[] } {
  const { turn, out, thick, bend } = ROOTS[i];
  const random = mulberry(300 + i);
  const at = (aside: number, far: number, y: number): Vec3Tuple => round(turn + aside, far, y).toArray() as Vec3Tuple;
  const wall = (aside: number, off: number, y: number): Vec3Tuple => at(aside, trunkAt(y) + off, y);
  const kneeAt = Math.hypot(knee.x, knee.z);
  const down = {
    points: [at(0.1, 1.0, 2.82), at(0.06, 1.38, 3.16), at(0.03, 1.72, 3.28), wall(bend * 0.15, 0.1, 3.02),
      wall(bend * 0.4, 0.13, 2.55), wall(bend * 0.5, 0.1, 1.9), wall(bend * 0.25, 0.12, 1.25), at(0, kneeAt, knee.y)],
    radii: [0.5, 0.62, 0.7, 0.74, 0.78, 0.84, 0.94, 1.04].map((share) => share * thick),
  };
  /** the main root's own way over the floor: how far aside (rad), how high and how thick it is `far` out */
  const reach = 0.95 + random() * 0.3;
  const share = (far: number): number => (far - kneeAt) / (out - kneeAt);
  const aside = (far: number): number => bend * 1.1 * share(far) + 0.03 * Math.sin(far * 5 + i * 2);
  const high = (far: number): number => 0.04 + (knee.y - 0.04) * (1 - smooth(-0.15, 0.95, share(far))) ** 1.3;
  const thickAt = (far: number): number => thick * (1.04 - 0.62 * smooth(0, 1.9, share(far)));
  const fars = [0, 0.3, 0.62, 0.95, 1.35].map((part) => kneeAt + part * (out - kneeAt));
  const main = {
    points: [wall(bend * 0.1, 0.13, 1.05), ...fars.map((far) => at(aside(far), far, high(far))),
      at(aside(out) * 1.25, out + reach * 0.75, -0.02), at(aside(out) * 1.4, out + reach, -0.4)],
    radii: [thick * 0.96, ...fars.map(thickAt), thick * 0.3, thick * 0.2],
  };
  const floor: Length[] = [main];
  const first = random() < 0.5 ? 1 : -1;
  [0.1, 0.42, 0.72, 1.02].forEach((part, k) => {
    const from = kneeAt + part * (out - kneeAt);
    const side = k % 2 ? -first : first;
    const [long, splay] = [1.05 - 0.14 * k + random() * 0.3, side * (0.36 - 0.05 * k + random() * 0.05)];
    const r = thickAt(from) * (0.62 - 0.04 * k);
    const on = (t: number, y: number): Vec3Tuple => (
      at(aside(from) + splay * t ** 0.8 + 0.025 * Math.sin(t * 7 + k + i), from + long * t, y)
    );
    const points = [at(aside(from), from - 0.1, high(from)), on(0.25, high(from + long * 0.2) * 0.8 + 0.02),
      on(0.55, 0.07), on(0.82, 0.0), on(1, -0.4)];
    floor.push({ points, radii: [r, r * 0.92, r * 0.7, r * 0.46, r * 0.3] });
    if (k > 1) return;
    // (a rootlet off a side root)
    const fork = (t: number, y: number): Vec3Tuple => (
      at(aside(from) + splay * (0.5 + t * 0.95), from + long * (0.45 + 0.34 * t), y)
    );
    floor.push({ points: [fork(0, 0.08), fork(0.5, 0.05), fork(0.85, 0), fork(1.1, -0.4)],
      radii: [r * 0.6, r * 0.5, r * 0.38, r * 0.28] });
  });
  return { down, floor };
}

const tube = ({ points, radii }: Length) => {
  const [line, thin] = [smoothed(points, 3), smoothed(radii.map((r): Vec3Tuple => [r, 0, 0]), 3)];
  return strand(line, thin.map(([r]) => r));
};

/** Root `i` whole, its joints the tree's and its own at its knee. */
export function rootForm({ root, tree, crawlers }: RootmotherRig, i: number): BodyForm {
  const { j, knee, turned } = crawlers[i];
  const { turn, thick, out } = ROOTS[i];
  const form = new BodyForm(root, [tree, j]);
  form.size = 2.4;
  form.trueSize = true;
  form.darkest = 0.5;
  form.bendSoftly(tree, j);
  // (laid in the tree's space, whichever joint it's on)
  const back = turned.clone().invert();
  const { x, y, z } = new Euler().setFromQuaternion(back);
  const outward: Brush = form.on(j, ROOT).placed(knee.clone().negate().applyQuaternion(back).toArray() as Vec3Tuple,
    [x, y, z]);
  const { down, floor } = lengthsOf(i, knee);
  form.on(tree, ROOT).hide(tube(down), 0.1);
  floor.forEach((length, k) => outward.hide(tube(length), k ? 0.09 : 0.14));
  const middle = (far: number): number => 0.62 * (1 - smooth(trunkAt(0.72), out, far)) + 0.07;
  /** a point in the root's own measures: across it, along it and out from what it lies on (m) */
  const own = (px: number, py: number, pz: number): [across: number, along: number, off: number, far: number] => {
    const far = Math.hypot(px, pz);
    const round_ = Math.atan2(px, pz) - turn;
    const across = Math.atan2(Math.sin(round_), Math.cos(round_)) * far;
    const up = smooth(0.45, 1.15, py);
    return [across, py - far, py + (far - trunkAt(py) - py) * up, far];
  };
  const furrowAt = (px: number, py: number, pz: number): number => {
    const [across, along, off] = own(px, py, pz);
    const wound = across + 0.09 * Math.sin(along * 2.1 + i);
    return smooth(0.56, 0.3, STRANDS(wound * 6.5 + i * 7, along * 0.8, off * 6.5));
  };
  form.lumps = (px, py, pz) => {
    const far = Math.hypot(px, pz);
    const fine = 1 - 0.8 * smooth(out - 0.35, out + 0.6, far);
    return fine * (FURROW * furrowAt(px, py, pz) + 0.05 * (0.5 - TAKEN(px * 2.6, py * 2.6, pz * 2.6)));
  };
  form.mottle = (px, py, pz, tone) => {
    const far = Math.hypot(px, pz);
    const furrow = furrowAt(px, py, pz);
    const worn = TAKEN(px * 5 + 3, py * 5, pz * 5);
    const light = (0.72 + 0.95 * worn) * (1 - 0.86 * furrow);
    // (moss on what faces the sky: along the top of what lies on the floor, and over the rim)
    const sky = Math.max(smooth(3.12, 3.36, py), smooth(1.1, 0.7, py) * smooth(0.0, thick * 0.6, py - middle(far)));
    const moss = 0.9 * sky * smooth(0.4, 0.58, TAKEN(px * 1.7 + 9, py * 1.7, pz * 1.7)) * (1 - 0.7 * furrow);
    tone.set(light + (MOSSY[0] * (0.5 + worn) - light) * moss, light + (MOSSY[1] * (0.5 + worn) - light) * moss,
      light + (MOSSY[2] * (0.5 + worn) - light) * moss);
  };
  return form;
}

/** Root `i`'s net: a box round all of it. */
export function rootNet({ tree, crawlers }: RootmotherRig, i: number): FormNet {
  const { down, floor } = lengthsOf(i, crawlers[i].knee);
  const [low, high] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]] as [Vec3Tuple, Vec3Tuple];
  for (const { points, radii } of [down, ...floor]) {
    points.forEach((point, k) => point.forEach((value, axis) => {
      low[axis] = Math.min(low[axis], value - radii[k] - 0.12);
      high[axis] = Math.max(high[axis], value + radii[k] + 0.12);
    }));
  }
  return { on: [tree, crawlers[i].j], box: boxOf(low, high), net: { cell: 0.038, triangles: 2500, error: 0.007 } };
}
