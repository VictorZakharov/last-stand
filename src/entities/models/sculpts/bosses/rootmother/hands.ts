// The Rootmother's hands (m, the root's space at rest, hanging; her left's, the right its mirror image): each carved whole
// out of her wood as one field, long and strong as an old root is, laid over her stump's rim. The roots of her forearm run
// on over its broad back to each finger, cords laid in it; a finger swells a little at its joints, and on the backs of
// those past its knuckle is a knot of the wood, ringed as a bough's scar is; its tip is round, with a nail of paler wood.
// (The whole of cords laid side by side, it was sticks fanning from a point: its joints balls glued on, then bolts, then
// rings round a skeleton's bones.)
import { Attribute, Box3, Geometry, Node, Vec3, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { BodyForm, formSimplifier } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { cordsOf, skinnedBy, type Cord } from '../../../form/cords';
import { mixed } from '../../../form/robes';
import { smoothed, strand } from '../../../form/strand';
import { ellipsoid } from '../../../sdf';
import { mirrorX, noise3 } from '../../../shapes';
import { ACROSS, weighed, WRIST_Y } from './arms';
import { WOOD, WOOD_PALE } from './tones';
import { weathered } from './torso';

/** how much larger her hands are than they're laid out here: a root's, long over the rim */
const HAND_K = 1.32;
const inHand = ([x, y, z]: Vec3Tuple): Vec3 => new Vec3(x * HAND_K + ACROSS, y * HAND_K + WRIST_Y, z * HAND_K);

/** A finger, laid out hanging: its bone in the hand up to its knuckle, its splay from straight down and how far that
 *  turns by its tip, its bones' lengths from its knuckle and their bends towards the palm (rad), its thickness (m). */
interface Digit { palm: Vec3Tuple[]; splay: number; bow: number; bones: number[]; bends: number[]; r: number }
const finger = (x: number, y: number, digit: Omit<Digit, 'palm'>): Digit =>
  ({ palm: [[x * 0.42, 0.2, -0.005], [x * 0.55, 0.02, 0.008], [x * 0.8, -0.17, 0.03], [x, y, 0.028]], ...digit });
const DIGITS: Digit[] = [
  finger(-0.172, -0.32, { splay: -0.3, bow: 0.16, bones: [0.265, 0.2, 0.16], bends: [0.42, 0.72, 0.22], r: 0.05 }),
  finger(-0.056, -0.35, { splay: -0.15, bow: 0.06, bones: [0.29, 0.215, 0.17], bends: [0.55, 0.7, 0.24], r: 0.053 }),
  finger(0.06, -0.34, { splay: 0.0, bow: -0.05, bones: [0.265, 0.2, 0.155], bends: [0.68, 0.7, 0.22], r: 0.051 }),
  finger(0.17, -0.295, { splay: 0.17, bow: -0.16, bones: [0.205, 0.155, 0.13], bends: [0.78, 0.66, 0.24], r: 0.044 }),
  // her thumb, along the rim towards her heart
  { palm: [[-0.03, 0.16, -0.005], [-0.08, 0.02, 0.0], [-0.16, -0.075, 0.008], [-0.235, -0.13, 0.012]], splay: -1.3, bow: -0.06,
    bones: [0.18, 0.18], bends: [-0.2, 0.3], r: 0.07 },
];
/** a finger's thickness along each of its bones, from its knuckle: at its joint and between it and the next (shares of
 *  `r`), and at its tip */
const THICK = { joint: [1.12, 1.12, 1.0], shaft: [0.98, 0.9, 0.86], tip: 0.66 };

/** A finger's middle line, over the hand and then in steps of `STEP` from its knuckle (`joints[0]`): where it is, which
 *  way it goes and which is its back. */
interface Line { at: Vec3[]; way: Vec3[]; back: Vec3[]; joints: number[]; end: number; r: number }
const STEP = 0.006;

function lineOf({ palm, splay, bow, bones, bends, r }: Digit): Line {
  const at = smoothed(palm, 40).map(inHand);
  const [from, reach] = [at.length - 1, r * HAND_K * 0.8];
  const joints: number[] = [];
  const whole = bones.reduce((s, long) => { joints.push(s); return s + long * HAND_K; }, 0);
  const steps = Math.round(whole / STEP);
  const bent = (s: number): number => joints.reduce((sum, joint, i) => sum + bends[i] * smooth(joint - reach, joint + reach, s), 0);
  const aside = (s: number): number => splay + bow * (s / whole);
  for (let i = 0; i < steps; i++) {
    const s = (i + 0.5) * STEP;
    const [turn, down] = [aside(s), bent(s)];
    at.push(at[at.length - 1].clone().add(new Vec3(Math.sin(turn) * Math.cos(down), -Math.cos(turn) * Math.cos(down), -Math.sin(down))
      .multiplyScalar(STEP)));
  }
  const way = at.map((_, i) => at[Math.min(at.length - 1, i + 1)].clone().sub(at[Math.max(0, i - 1)]).normalize());
  const back = at.map((_, i) => {
    const s = Math.max(0, i - from) * STEP;
    const [turn, down] = [aside(s), bent(s)];
    return new Vec3(Math.sin(turn) * Math.sin(down), -Math.cos(turn) * Math.sin(down), Math.cos(down))
      .normalize();
  });
  return { at, way, back, joints: joints.map((s) => from + Math.round(s / STEP)), end: at.length - 1, r };
}
const LINES = DIGITS.map(lineOf);

/** A finger's thickness at each sample of its line (m). */
function thickOf({ at, joints, end, r }: Line): number[] {
  const marks: [number, number][] = [[0, 0.95], [joints[0] * 0.55, 1.06]];
  joints.forEach((joint, i) => {
    const next = joints[i + 1] ?? end;
    marks.push([joint, THICK.joint[i]], [joint + (next - joint) * 0.5, THICK.shaft[i]]);
  });
  marks.push([end - (r * HAND_K * 0.8) / STEP, THICK.shaft[joints.length - 1] * 0.98], [end, THICK.tip]);
  return at.map((_, i) => {
    const above = Math.max(1, marks.findIndex(([on]) => on >= i));
    const [[a, from], [b, to]] = [marks[above - 1], marks[above]];
    return (from + (to - from) * smooth(a, b, i)) * r * HAND_K;
  });
}
const THICKS = LINES.map(thickOf);

/** A mark carved on the back of a finger: its middle on the skin, the finger's way there, across it, and out; its half
 *  length and half width, how proud it stands and how deep the line round it is (m); its eye, where a knot has one. */
interface Mark { at: Vec3; way: Vec3; across: Vec3; out: Vec3; long: number; wide: number; high: number; deep: number; eye: number }
const markOn = (digit: number, i: number, size: Omit<Mark, 'at' | 'way' | 'across' | 'out'>): Mark => {
  const { at, way, back } = LINES[digit];
  return {
    at: at[i].clone().addScaledVector(back[i], THICKS[digit][i]), way: way[i], out: back[i],
    across: new Vec3().crossVectors(way[i], back[i]).normalize(), ...size,
  };
};
const MARKS: Mark[] = LINES.flatMap(({ joints, end, r }, digit) => {
  const wide = r * HAND_K;
  const own = (k: number): number => 0.92 + 0.14 * (((digit * 3 + k * 5) % 7) / 6);
  // (none on her knuckles, where the roots of her arm run over: a row of warts)
  const knots = joints.slice(1).map((joint, k) => {
    const size = own(k) * (k === 0 ? 0.7 : 0.54) * wide;
    return markOn(digit, joint + Math.round((own(k + 2) - 0.98) * 14), { long: size * 0.84, wide: size, high: size * 0.14, deep: size * 0.09, eye: 1 });
  });
  const nail = markOn(digit, end - Math.round((wide * 0.62) / STEP), { long: wide * 0.6, wide: wide * 0.44, high: 0.002, deep: 0.004, eye: 0 });
  return [...knots, nail];
});

/** Where a point lies on the marks: how far the wood stands proud there (m, less than 0 cut in), how dark it is and how
 *  pale, a nail (0 to 1). */
function carvedAt(x: number, y: number, z: number): [proud: number, dark: number, pale: number] {
  let [proud, dark, pale] = [0, 0, 0];
  for (const { at, way, across, out, long, wide, high, deep, eye } of MARKS) {
    const [px, py, pz] = [x - at.x, y - at.y, z - at.z];
    const reach = Math.max(long, wide) * 1.9;
    if (px * px + py * py + pz * pz > reach * reach || px * out.x + py * out.y + pz * out.z < -wide * 0.9) continue;
    const u = (px * way.x + py * way.y + pz * way.z) / long;
    const v = (px * across.x + py * across.y + pz * across.z) / wide;
    const ring = Math.hypot(u, v);
    const line = Math.exp(-(((ring - 1) / 0.2) ** 2));
    const slit = eye * Math.exp(-((u / 0.2) ** 2) - (v / 0.42) ** 2);
    proud += high * smooth(1.05, 0.35, ring) - deep * line - deep * 0.6 * slit;
    // (and the grain that flows round a knot, a second line fainter out from it)
    dark = Math.max(dark, (eye ? 0.62 : 0.26) * line, 0.4 * slit, eye * 0.26 * Math.exp(-(((ring - 1.5) / 0.14) ** 2)));
    if (!eye) pale = Math.max(pale, smooth(1, 0.7, ring));
  }
  return [proud, dark, pale];
}

const SWELLS = noise3(91);

function formOf(): BodyForm {
  const node = new Node();
  const form = new BodyForm(node, [node]);
  form.size = 3;
  form.darkest = 0.8;
  const b = form.on(node, mixed(WOOD, WOOD_PALE, 0.5));
  const at = (points: Vec3Tuple[]): Vec3Tuple[] => points.map((point) => inHand(point).toArray() as Vec3Tuple);
  // her palm, one broad wedge of wood from her wrist to her knuckles, and the heel of her thumb
  const middle = inHand([0, -0.14, 0.0]);
  b.hide(ellipsoid(middle.x, middle.y, middle.z, 0.212 * HAND_K, 0.24 * HAND_K, 0.094 * HAND_K), 0.03);
  b.hide(strand(at([[0, 0.24, -0.01], [0, 0.06, -0.01], [0, -0.1, -0.005]]), [0.1, 0.122, 0.15]), 0.09);
  b.hide(strand(at([[-0.06, 0.0, -0.015], [-0.15, -0.1, -0.012], [-0.21, -0.17, -0.02]]), [0.09, 0.1, 0.066]), 0.08);
  LINES.forEach(({ at: line, joints, end }, digit) => {
    const picked = line.map((_, i) => i).filter((i) => i % 4 === 0 || i === end);
    const [root, rest] = [picked.filter((i) => i <= joints[0]), picked.filter((i) => i >= joints[0] - 4)];
    const tube = (on: number[]) => strand(on.map((i) => line[i].toArray() as Vec3Tuple), on.map((i) => THICKS[digit][i]));
    // (in her hand it's one with the rest; past its knuckle, its own)
    b.hide(tube(root), 0.05);
    b.hide(tube(rest), 0.016);
  });
  form.lumps = (x, y, z) => 0.012 * (0.5 - SWELLS(x * 9, y * 6, z * 9)) - carvedAt(x, y, z)[0];
  form.mottle = (x, y, z, out) => {
    const [, dark, pale] = carvedAt(x, y, z);
    const lit = 1 - dark + 0.3 * pale;
    // (paler to her fingers' ends, worn by all they've held)
    const worn = lit * (1 + 0.1 * smooth(WRIST_Y - 0.35, WRIST_Y - 0.9, y));
    out.set(worn, worn * (0.94 + 0.06 * lit), worn * (0.88 + 0.12 * lit));
  };
  return form;
}

/** The roots of her arm that run on from her forearm over her wrist and the back of her hand, one to each finger, sunk into
 *  it by her knuckle. */
const TENDONS: Cord[] = LINES.slice(0, 4).map(({ at, back, joints: [knuckle] }, digit) => {
  const over = [0.3, 0.5, 0.68, 0.84, 1.0].map((share) => Math.round(share * knuckle));
  const on = over.map((i, k) => at[i].clone().addScaledVector(back[i], THICKS[digit][i] * [1.12, 1.04, 0.96, 0.86, 0.66][k]));
  const turn = (digit - 1.5) * 0.36;
  const arm = ([[0.62, 0.13], [0.34, 0.15], [0.12, 0.142]] as const).map(([up, out]) =>
    new Vec3(ACROSS + Math.sin(turn * (1 + up)) * out, WRIST_Y + up, Math.cos(turn * (1 + up)) * out));
  return {
    points: [...arm, ...on].map((point) => point.toArray() as Vec3Tuple), radii: [0.02, 0.054, 0.058, 0.054, 0.048, 0.04, 0.03, 0.012],
    tone: mixed(WOOD, WOOD_PALE, digit % 2 ? 0.6 : 0.4), strands: 2, sides: 3, rings: 2, twist: 0.35,
  };
});
export const tendons = (side: 1 | -1): Geometry => {
  const roots = cordsOf(TENDONS, { weigh: weighed, tile: 0.6, shade: 0.04, dark: 0.45, tint: weathered });
  return side > 0 ? roots : mirrorX(roots);
};

/** the metres a tile of the wood's map covers along a finger; round one it goes once */
const TILE = 0.8;

/** Where a point lies on the wood's map as finger `digit`'s: round it from its back, and along it. */
function grainOn(digit: number, point: Vec3): [u: number, v: number] {
  const { at, way, back, joints: [knuckle] } = LINES[digit];
  const [i] = nearestOn(digit, point);
  const off = point.clone().sub(at[i]);
  const across = new Vec3().crossVectors(way[i], back[i]);
  const round = Math.atan2(off.dot(across), off.dot(back[i])) / (Math.PI * 2);
  const along = at[0].distanceTo(at[Math.min(i, knuckle)]) + Math.max(0, i - knuckle) * STEP + off.dot(way[i]);
  // (each finger's grain begins elsewhere on the map)
  return [digit * 0.37 + round, digit * 0.23 + along / TILE];
}
/** The sample of finger `digit`'s line nearest to `point`, and how far off it is (m). */
function nearestOn(digit: number, point: Vec3): [sample: number, off: number] {
  const { at } = LINES[digit];
  let [nearest, least] = [0, Infinity];
  for (let i = 0; i < at.length; i += 2) {
    const off = at[i].distanceToSquared(point);
    if (off < least) [nearest, least] = [i, off];
  }
  return [nearest, Math.sqrt(least)];
}

/** `net` with the wood's grain along each finger: a triangle is all of one finger, its corners made apart from the next
 *  one's where two meet, and where the map comes round to its start under a finger. */
function grained(net: Geometry): Geometry {
  const names = ['position', 'normal', 'color'] as const;
  const from = names.map((name) => net.attributes[name] as Attribute);
  const out: number[][] = names.map(() => []);
  const [uvs, index]: number[][] = [[], []];
  const made = new Map<string, number>();
  const corners = net.index!.array;
  const [a, middle] = [new Vec3(), new Vec3()];
  const near = new Map<number, number[]>();
  const offs = (vertex: number): number[] => {
    let kept = near.get(vertex);
    if (!kept) near.set(vertex, kept = LINES.map((_, digit) => nearestOn(digit, a.fromBufferAttribute(from[0], vertex))[1]));
    return kept;
  };
  for (let t = 0; t < corners.length; t += 3) {
    const three = [corners[t], corners[t + 1], corners[t + 2]];
    const sums = LINES.map((_, digit) => three.reduce((sum, vertex) => sum + offs(vertex)[digit], 0));
    const digit = sums.indexOf(Math.min(...sums));
    const laid = three.map((vertex) => grainOn(digit, middle.fromBufferAttribute(from[0], vertex)));
    const most = Math.max(...laid.map(([u]) => u));
    three.forEach((vertex, corner) => {
      const [u, v] = laid[corner];
      const round = most - u > 0.5 ? 1 : 0;
      const key = `${vertex} ${digit} ${round}`;
      let at = made.get(key);
      if (at === undefined) {
        made.set(key, at = uvs.length / 2);
        from.forEach((attribute, k) => { for (let c = 0; c < 3; c++) out[k].push(attribute.getComponent(vertex, c)); });
        uvs.push(u + round, v);
      }
      index.push(at);
    });
  }
  const geometry = new Geometry();
  names.forEach((name, k) => geometry.setAttribute(name, new Attribute(new Float32Array(out[k]), 3)));
  geometry.setAttribute('uv', new Attribute(new Float32Array(uvs), 2));
  geometry.setIndex(index);
  return geometry;
}

/** how fine her hand's net is (m), the triangles it's kept in, and how far one may lie off it (m) */
const NET = { cell: 0.014, triangles: 3300, error: 0.004 };

export function hand(side: 1 | -1): Geometry {
  const box = new Box3().setFromPoints(LINES.flatMap(({ at }) => at)).expandByScalar(0.17);
  const geometry = grained(formOf().mesh(box, NET, formSimplifier()));
  const { position, normal, color } = geometry.attributes;
  const [at, tone] = [new Vec3(), new Vec3()];
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    tone.fromBufferAttribute(color, i);
    weathered(at, tone, 0.24, normal.getY(i));
    color.setXYZ(i, tone.x, tone.y, tone.z);
  }
  const skinned = skinnedBy(geometry, weighed);
  return side > 0 ? skinned : mirrorX(skinned);
}
