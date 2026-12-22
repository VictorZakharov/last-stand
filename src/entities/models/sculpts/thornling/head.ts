// The Thornling's head: a gourd of root wood with a carved face, two great round eyes in wooden rims under frowning
// brows, a twig of a nose, a wide sly smile with a little tusk at either end, thorns for ears and a sprig of leaves out
// of its mossy crown. On the head's joint (m), +z ahead.
import { Attribute, mergeGeometries, Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import { mulberry } from '../../../../util';
import { BodyForm, type Brush, type Tone } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { emberParts, eyeball } from '../../form/eyes';
import { parted } from '../../form/jaw';
import { placed, tinted } from '../../form/pieces';
import { socket, type EyeSeat } from '../../form/sockets';
import { bothSides, spikes } from '../../form/spikes';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { leaf, noise3, taperTube } from '../../shapes';
import { braid } from '../../form/braid';
import { JAW_AT } from './rig';
import { DARK, INSIDE, LEAVES, PALE, THORN, TUSK, WOOD } from './tones';

/** each eye (its left): a glowing ball deep in its socket */
const EYE: EyeSeat = { at: [0.049, 0.117, 0.0805], r: 0.0195, turn: [0, 0.2, 0] };
export const eye = (): Geometry => eyeball({
  r: EYE.r, iris: 1.25, pupil: 0, parts: emberParts([0.62, 0.72, 0.12], [0.36, 0.5, 0.02]), glint: 0.16,
}).rotateY(0.2).translate(...EYE.at);

/** the smile, low at the middle, well up into the cheeks at its corners */
const smile = (x: number): number => 0.0475 + 0.032 * (x / 0.085) ** 2 + x * 0.03;
const HALVES = parted({ line: smile, corner: { y: 0.079, z: 0.046 }, back: 1.1, reach: 0.17 }, 0.0014, 0.0025);

/** Where the skull's surface is, `turn` round from ahead and `up` over its middle (rad), `off` m out. */
function onSkull(turn: number, up: number, off = 0): Vec3Tuple {
  const [across, high, deep] = [0.114 + off, 0.107 + off, 0.107 + off];
  return [Math.sin(turn) * Math.cos(up) * across, 0.117 + Math.sin(up) * high, -0.006 + Math.cos(turn) * Math.cos(up) * deep];
}

/** The gourd, the head's and the jaw's alike. */
function gourd(b: Brush): void {
  b.in(WOOD).hide(ellipsoid(0, 0.117, -0.006, 0.12, 0.105, 0.107), 0.02);
  b.hide(ellipsoid(0, 0.075, 0.006, 0.117, 0.066, 0.095), 0.03);
  b.hide(ellipsoid(0, 0.032, 0.036, 0.078, 0.034, 0.06), 0.03);
  // its lower lip, a smooth roll along the smile, and a knot on its chin
  const lip = [-0.078, -0.05, -0.02, 0.02, 0.05, 0.078].map((x): Vec3Tuple => [x, smile(x) - 0.012, 0.1035 - (Math.abs(x) / 0.085) ** 2.2 * 0.042]);
  b.in(PALE).hide(strand(smoothed(lip, 2), [0.0095, 0.0095]), 0.009);
  for (const [r, thick] of [[0.0135, 0.0036], [0.0062, 0.0036]]) {
    const ring = Array.from({ length: 11 }, (_, i): Vec3Tuple => {
      const turn = (i / 10) * Math.PI * 2;
      const y = 0.021 + Math.sin(turn) * r;
      return [Math.cos(turn) * r, y, 0.0365 + 0.0595 * Math.sqrt(1 - ((y - 0.032) / 0.034) ** 2)];
    });
    b.in(DARK).hide(strand(ring, [thick, thick]), 0.0025);
  }
}

/** The carved head, its jaw's side of it and its own alike: the gourd, its grain and its cheeks, `at` on `node`'s joint.
 *  (What lies over the parting is laid on both: on the head alone, the jaw was a plate of plain wood under it.) */
function carved(b: Brush, form: BodyForm, node: Node, at: Vec3Tuple): void {
  gourd(b);
  // grain over the crown and down the back of it, strand by strand
  for (let k = 0; k < 13; k++) {
    const turn = 0.42 + (k / 12) * (Math.PI * 2 - 0.84);
    const line = [1.32, 0.95, 0.5, 0.05, -0.4, -0.8].map((up, i) => onSkull(turn + Math.sin(k * 3 + i) * 0.07 + (i - 2) * 0.05, up, 0.001));
    b.in([WOOD, DARK, WOOD, PALE][k % 4]).hide(strand(smoothed(line, 2), [0.011, 0.0135, 0.0145, 0.0145, 0.014, 0.0135, 0.013, 0.012, 0.011, 0.009, 0.007]), 0.006);
  }
  form.pair(node, node, (side) => cheeks(side.placed(at)), WOOD);
}

/** Its left cheek, pushed up by the smile, the grain curling round its corner. */
function cheeks(b: Brush): void {
  b.in(PALE).hide(ellipsoid(0.066, 0.085, 0.066, 0.031, 0.02, 0.028), 0.012);
  b.in(WOOD).hide(strand(smoothed([[0.022, 0.072, 0.1], [0.052, 0.0765, 0.0905], [0.083, 0.092, 0.058], [0.094, 0.077, 0.037], [0.09, 0.056, 0.044]], 3), [0.0078, 0.0068]), 0.004);
  b.in(PALE).hide(strand(smoothed([[0.014, 0.0615, 0.1025], [0.05, 0.066, 0.0935], [0.078, 0.082, 0.0655]], 3), [0.0062, 0.005]), 0.004);
}

export function headOf(form: BodyForm, j: Joints): void {
  const b = form.on(j.head, WOOD);
  carved(b, form, j.head, [0, 0, 0]);
  // the nose: a snapped twig
  b.in(PALE).hide(strand([[0, 0.112, 0.09], [0.001, 0.1, 0.119], [0.004, 0.099, 0.139]], [0.0165, 0.0135, 0.0115]), 0.009);
  for (const side of [1, -1]) b.in(WOOD).hide(ellipsoid(side * 0.0125, 0.0925, 0.108, 0.0095, 0.0085, 0.0105), 0.006);
  form.pair(j.head, j.head, (s) => faceSide(s), WOOD);
  b.cut(HALVES.room, 0.002);
  b.stain(HALVES.roof, INSIDE, 0.0015);
  for (const shape of braid({ along: [[0, 0.055, 0], [0, -0.03, -0.004], [0, -0.1, -0.006]], radii: [0.05, 0.043, 0.055], count: 6, turns: 0.4, thick: 0.42 })) {
    form.on(j.neck, WOOD).hide(shape, 0.004);
  }
}

function faceSide(b: Brush): void {
  // the eye deep in a round socket, the wood grown round it in rings, a lid leaning in over it
  socket(b, EYE, {
    wide: [1.62, 1.62], inside: INSIDE, lie: (x, y) => 0.0165 - x * 0.42 - x * x * 4 - y * 0.05 - y * y * 3,
    folds: [[0.12, 0.0056, DARK], [0.5, 0.006, WOOD]],
  });
  // a brow like a log, leaning in over the eye, its grain along it
  const brow: Vec3Tuple[] = [[0.0125, 0.133, 0.108], [0.042, 0.1555, 0.108], [0.08, 0.17, 0.084], [0.112, 0.16, 0.036]];
  b.in(WOOD).hide(strand(smoothed(brow, 3), [0.0165, 0.0185, 0.0195, 0.0195, 0.019, 0.0175, 0.0155, 0.013, 0.01, 0.007]), 0.004);
  for (const [up, out] of [[0.013, 0.009], [0.0, 0.0155], [-0.012, 0.0115]]) {
    const grain = brow.map(([x, y, z], i): Vec3Tuple => {
      const slim = 1 - i * 0.2;
      return [x + out * slim * 0.2, y + up * slim, z + out * slim];
    });
    b.in(PALE).hide(strand(smoothed(grain, 3), [0.0062, 0.0035]), 0.003);
  }
  b.in(DARK).hide(strand(smoothed([[0.018, 0.166, 0.092], [0.05, 0.186, 0.078], [0.098, 0.182, 0.035]], 3), [0.0098, 0.007]), 0.005);
  // a knot where its ear would be
  for (const [r, thick] of [[0.0225, 0.0062], [0.0115, 0.0056]]) {
    const ring = Array.from({ length: 11 }, (_, i): Vec3Tuple => {
      const turn = (i / 10) * Math.PI * 2;
      return [0.1105 - r * r * 1.5, 0.088 + Math.sin(turn) * r * 1.15, -0.012 + Math.cos(turn) * r];
    });
    b.in(PALE).hide(strand(ring, [thick, thick]), 0.004);
  }
}

export function jawForm(j: Joints, jaw: Node): BodyForm {
  const form = new BodyForm(j.root, [jaw]);
  form.size = 0.7;
  const b = form.on(jaw, WOOD).placed([-JAW_AT[0], -JAW_AT[1], -JAW_AT[2]]);
  carved(b, form, jaw, [-JAW_AT[0], -JAW_AT[1], -JAW_AT[2]]);
  b.cut(HALVES.rest, 0.002);
  b.stain(HALVES.lips, INSIDE, 0.0015);
  return form;
}

/** A little tusk at either end of the smile, and two pegs of teeth, on the jaw. */
export const tusks = (): Geometry => spikes(bothSides([
  { at: [0.0545, -0.018, 0.0705], way: [0.12, 1, 0.18], long: 0.039, r: 0.0098, hook: [0.001, 0, -0.004], sides: 7, segments: 4, taper: 0.6 },
]), ...TUSK);

/** Thorns for ears. */
export const ears = (): Geometry => spikes(bothSides([
  { at: [0.088, 0.158, 0.0], way: [1, 0.72, -0.05], long: 0.1, r: 0.0215, hook: [-0.004, 0.022, 0], sides: 7, segments: 4, taper: 0.75 },
]), ...THORN);

/** A leaf in `tone`: pale down its middle, darker to its edge, yellower to its tip (made with its uv across and along). */
function veined(blade: Geometry, tone: Tone): Geometry {
  const { uv, position } = blade.attributes;
  const colours = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const [edge, along] = [Math.abs(uv.getX(i) - 0.5) * 2, uv.getY(i)];
    const light = 1.45 - 0.8 * edge;
    colours.set([tone[0] * light * (1 + along * 0.5), tone[1] * light, tone[2] * light], i * 3);
  }
  blade.setAttribute('color', new Attribute(colours, 3));
  return blade;
}

/** The sprig on its crown, on the crown's joint: six forked twigs and the big curled leaves at their ends. */
export function sprig(): Geometry {
  const random = mulberry(17);
  const parts: Geometry[] = [];
  const flat = (geometry: Geometry): Geometry => (geometry.index ? geometry.toNonIndexed() : geometry);
  const twig = (points: Vec3[], r: number): void => {
    parts.push(tinted(flat(taperTube(points, (t) => r * (1 - t * 0.68), 5, 5)), THORN[0]));
  };
  const leafAt = (at: Vec3, long: number, aside: number, back: number, shade: number): void => {
    parts.push(placed(veined(flat(leaf(long, long * 0.5, 0.22, 0.75, 6)), LEAVES[shade]), at.toArray() as Vec3Tuple, [back, aside * 0.6, -aside]));
  };
  for (const [i, aside] of [-1, -0.62, -0.18, 0.2, 0.66, 1.02].entries()) {
    const long = 0.13 + random() * 0.05;
    const lean = i % 2 ? 0.3 : -0.42;
    const points = [0, 0.35, 0.7, 1].map((t) => new Vec3(
      aside * (0.052 + long * 0.55 * t ** 1.25), -0.014 - aside * aside * 0.02 + long * t * (1 - Math.abs(aside) * 0.22),
      lean * long * t * 0.7 + Math.sin(i * 5 + t * 6) * 0.007,
    ));
    twig(points, 0.0125);
    const fork = points[1].clone().add(new Vec3((i % 2 ? 1 : -1) * 0.04, 0.045, -lean * 0.05));
    twig([points[1], points[1].clone().lerp(fork, 0.5).add(new Vec3(0, -0.006, 0)), fork], 0.0072);
    const yellow = i === 0 || i === 1;
    leafAt(points[3], 0.142 + random() * 0.035, aside * 0.9 + (i % 2 ? 0.5 : -0.4), lean > 0 ? 0.5 : -0.6, yellow ? 2 : i % 2);
    leafAt(fork, 0.1 + random() * 0.025, (i % 2 ? 1 : -1) * 1.2, lean > 0 ? -0.4 : 0.4, i === 0 ? 2 : (i + 1) % 2);
  }
  return mergeGeometries(parts)!;
}

/** Moss over its crown and down the back of its head: the skull's own surface there, for the sprigs to grow on. */
export function mossCap(): Geometry {
  const cap = shapes.sphere(1, 22, 9, 0, Math.PI * 2, 0, 1.12);
  const at = cap.attributes.position;
  const ragged = noise3(29);
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    // (lower at the back than over the brow, its edge ragged, sunk into the wood there)
    const down = Math.acos(Math.min(1, y)) / 1.12;
    const reach = down * (z > 0 ? 0.78 : 1.0) * (0.86 + ragged(x * 3 + 7, y * 3, z * 3) * 0.32) * 1.12;
    const turn = Math.atan2(x, z);
    const off = 0.0125 * (1 - down ** 6) - 0.004 * down ** 6 + (ragged(x * 5, y * 5, z * 5) - 0.5) * 0.009;
    at.setXYZ(i, ...onSkull(turn, Math.PI / 2 - reach, off));
  }
  cap.computeVertexNormals();
  return cap;
}
