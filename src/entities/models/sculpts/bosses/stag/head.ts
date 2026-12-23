// The Stag of Ash's head (m, its head joint's space, +z ahead): a red deer's, long and fine from a broad brow to a dark
// wet nose, calm amber eyes at its sides under a soft brow, great cupped ears, and the pedicles its antlers stand on.
import { Attribute, floats, Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { BodyForm, type Brush } from '../../../form/bodyForm';
import { eyeball, eyeParts } from '../../../form/eyes';
import { lid, socket, type EyeSeat } from '../../../form/sockets';
import { DEAD } from '../../../form/staves';
import { smoothed, strand } from '../../../form/strand';
import { ellipsoid } from '../../../sdf';
import type { StagRig } from './rig';
import { PEDICLE } from './tines';
import { BURNT, CHAR, COAL, DRIED, NOSE } from './tones';

const EYE: EyeSeat = { at: [0.222, 0.155, 0.44], r: 0.082, turn: [0, 0.82, 0] };

export const eye = (): Geometry => eyeball({
  r: EYE.r, iris: 1.12, pupil: 0.4, parts: eyeParts([0.56, 0.15, 0.005], 0.34, [0.035, 0.022, 0.016]), glint: 0.2,
}).rotateY(0.72).translate(...EYE.at);

export function headOf(form: BodyForm, node: Node): void {
  form.on(node, CHAR)
    .hide(ellipsoid(0, 0.1, 0.1, 0.29, 0.31, 0.4), 0.08)
    // the bridge from its brow to its nose, and the muzzle round it
    .hide(strand([[0, 0.2, 0.4], [0, 0.09, 0.72], [0, -0.03, 1.06]], [0.165, 0.12, 0.1]), 0.1)
    .hide(strand([[0, 0.0, 0.42], [0, -0.065, 0.78], [0, -0.125, 1.1]], [0.225, 0.145, 0.118]), 0.09)
    // its under jaw, its chin short of its nose
    .hide(strand([[0, -0.14, 0.2], [0, -0.22, 0.62], [0, -0.265, 1.02]], [0.165, 0.095, 0.064]), 0.06);
  form.pair(node, node, (b) => sideOf(b), CHAR);
}

/** Its left side. */
function sideOf(b: Brush): void {
  // the round of the jaw, the cheekbone running forward from under the eye
  b.hide(ellipsoid(0.15, -0.07, 0.17, 0.13, 0.23, 0.24), 0.08);
  b.hide(strand([[0.245, 0.03, 0.28], [0.2, 0.01, 0.56], [0.125, -0.02, 0.86]], [0.075, 0.06, 0.04]), 0.07);
  // the brow over the eye, level and soft: it slopes away behind, never down to the nose
  b.hide(strand(smoothed([[0.12, 0.255, 0.56], [0.19, 0.268, 0.47], [0.235, 0.235, 0.34],
    [0.245, 0.16, 0.24]], 2), [0.045, 0.05, 0.046, 0.036]), 0.06);
  socket(b, EYE, {
    wide: [1.12, 1.06], inside: COAL, lie: (x) => 0.045 - x * 0.1 - x * x * 1.6, folds: [[0.16, 0.02, BURNT], [0.6, 0.018, CHAR]],
  });
  lid(b, EYE, { edge: (round) => 0.55 - 0.2 * round * round, over: 1, tone: CHAR, thick: 0.026, rows: 2 });
  lid(b, EYE, { edge: (round) => -0.8 + 0.34 * round * round, over: -1, tone: CHAR, thick: 0.024, rows: 2 });
  // the lips: closed, a line running back along the muzzle, up a little at its corner
  // (a wide shallow groove over whole flesh: narrower than its net's cells and cut deep, it tore through)
  const lips = smoothed([[0, -0.2, 1.232], [0.07, -0.192, 1.176], [0.13, -0.174, 0.99], [0.152, -0.142, 0.8]], 3);
  b.hide(ellipsoid(0.02, -0.18, 1.02, 0.09, 0.1, 0.17), 0.03);
  b.in(BURNT).hide(strand(smoothed([[0, -0.238, 1.11], [0.045, -0.234, 1.07], [0.08, -0.22, 0.94]], 2), [0.042, 0.038]), 0.03);
  b.cut(strand(lips, [0.027, 0.025, 0.022, 0.012]), 0.012);
  b.stain(strand(lips, [0.036, 0.034, 0.03, 0.02]), [0.006, 0.006, 0.006], 0.014);
  // the pedicle, a ring of burr round its top
  const [x, y, z] = PEDICLE;
  b.in(CHAR).hide(strand([[x * 0.85, y - 0.14, z + 0.02], [x, y + 0.02, z]], [0.135, 0.115]), 0.05);
  const burr = Array.from({ length: 13 }, (_, i): Vec3Tuple => {
    const turn = (i / 12) * Math.PI * 2;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    return [x + 0.02 + 0.115 * c, y + 0.045 - 0.03 * c, z + 0.115 * s];
  });
  b.in(DRIED).hide(strand(burr, [0.036, 0.036]), 0.018);
}

/** Its nose: a smooth wet pad round its two nostrils, a groove down its middle (a net of its own: its hide's cracks
 *  stop short of it). */
export function noseForm({ root, head: node }: Pick<StagRig, 'root' | 'head'>): BodyForm {
  const form = Object.assign(new BodyForm(root, [node]), { size: 1.6, darkest: 0.5 });
  form.mapped = () => [0.3, DEAD];
  form.on(node, NOSE)
    .hide(ellipsoid(0, -0.04, 1.13, 0.112, 0.078, 0.1), 0.03)
    .hide(ellipsoid(0, -0.11, 1.13, 0.045, 0.05, 0.07), 0.05);
  form.pair(node, node, (b) => {
    b.hide(ellipsoid(0.074, -0.055, 1.12, 0.056, 0.064, 0.085), 0.035);
    // (each a comma: round ahead, a slit running back and up along its side)
    const nostril = strand(smoothed([[0.066, -0.066, 1.23], [0.104, -0.056, 1.185], [0.128, -0.024, 1.12]], 2), [0.036, 0.029, 0.011]);
    b.cut(nostril, 0.012);
    b.stain(nostril, [0.0015, 0.0015, 0.0015], 0.006);
    b.cut(strand([[0, -0.06, 1.24], [0, -0.17, 1.21]], [0.007, 0.007]), 0.01);
  }, NOSE);
  return form;
}

/** its ear: how long, how wide, and how far it's cupped (rad each side of its back) */
const EAR = { long: 0.82, wide: 0.19, cup: 1.15, thick: 0.022 };

/** Its left ear: a cup of bark open ahead and out, coming to a point, dark within. */
export function ear(): Geometry {
  const [rows, cols] = [10, 10];
  const [positions, colours, uvs, index]: number[][] = [[], [], [], []];
  const across = (t: number): number => EAR.wide * Math.sin(Math.PI * (0.16 + 0.84 * t ** 0.85)) ** 0.72 * (1 - 0.12 * t);
  for (const inside of [false, true]) {
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const r = Math.max(0.004, across(t) - (inside ? EAR.thick : 0));
      for (let col = 0; col <= cols; col++) {
        const share = (col / cols) * 2 - 1;
        const turn = share * EAR.cup * (1 - 0.25 * t);
        // (its edges turned in at its foot, where it is a tube)
        const back = r * (Math.cos(turn) - 0.35) * (1.25 - 0.55 * t);
        positions.push(Math.sin(turn) * r, t * EAR.long, -back + 0.1 * t * t);
        const edge = Math.abs(share) ** 4;
        const tone = inside ? COAL.map((c, i) => c + (CHAR[i] - c) * edge * 0.8) : CHAR.map((c) => c * (0.8 + 0.35 * edge));
        colours.push(...tone);
        // (a thread of ember far down in it)
        uvs.push(inside ? -0.9 + 1.0 * Math.max(0, 1 - Math.abs(t - 0.45) * 4) * (1 - Math.abs(share)) : -1, 0);
      }
    }
  }
  const wide = cols + 1;
  const sheet = (rows + 1) * wide;
  const quad = (a: number, b: number, c: number, d: number): void => { index.push(a, b, c, b, d, c); };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const a = row * wide + col;
      quad(a, a + wide, a + 1, a + wide + 1);
      quad(sheet + a, sheet + a + 1, sheet + a + wide, sheet + a + wide + 1);
    }
    for (const [col, turned] of [[0, false], [cols, true]] as const) {
      const a = row * wide + col;
      if (turned) quad(a, a + wide, sheet + a, sheet + a + wide);
      else quad(a, sheet + a, a + wide, sheet + a + wide);
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(positions, 3));
  geometry.setAttribute('color', floats(colours, 3));
  geometry.setAttribute('uv', floats(uvs, 2));
  geometry.setIndex(new Attribute(new Uint32Array(index), 1));
  geometry.computeVertexNormals();
  return geometry;
}

/** The ear stood on its head: out to the side, a little back and up, its cup turned ahead. */
export function standEar(geometry: Geometry): Geometry {
  return geometry.rotateY(0.35).rotateX(-0.42).rotateZ(-0.98).rotateY(0.3).translate(0.22, 0.2, -0.12);
}
