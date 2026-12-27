// Lunaveil, the Thornwood's crowned dusk moth. Everything here is made in the boss sculpt workers.
import { Color, Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { together } from '../../../form/forged';
import { tinted, type Pieces } from '../../../form/pieces';
import { taperTube } from '../../../shapes';
import { mothRig, type MothRig } from './rig';
import { wing } from './wings';

const ink = 0x19132e, jet = 0x0d1421, marine = 0x13747b, jade = 0x42cabe;
const dusk = 0x584081, honey = 0xc27938, gold = 0xffd382, ivory = 0xfff4d5;
const colour = new Color();

function dye(g: Geometry, hex: number): Geometry {
  colour.setHex(hex);
  return tinted(g, [colour.r, colour.g, colour.b]);
}

function oval(hex: number, at: Vec3Tuple, size: Vec3Tuple, tilt = 0): Geometry {
  return dye(shapes.sphere(1, 14, 9).scale(...size).rotateZ(tilt).translate(...at), hex);
}

function thorn(hex: number, r: number, ...line: Vec3Tuple[]): Geometry {
  return dye(taperTube(line.map(p => new Vec3(...p)), t => r * (1 - t * t) ** 0.8, line.length * 2, 6), hex);
}

/** A satin collar in overlapping tiers, light guard hairs outside longer dark tufts. */
function mantle(): Geometry {
  const tufts: Geometry[] = [];
  for (let i = 0; i < 38; i++) {
    const a = i * 2.4;
    const x = Math.cos(a), z = Math.sin(a);
    const h = 0.2 + 0.07 * Math.cos(5 * a);
    const long = 0.69 + 0.115 * Math.sin(7 * a);
    const y = z > 0 ? -0.015 : 0.15;
    tufts.push(thorn([honey, 0xf0bf86, ivory, 0xe9a66a][i % 4], 0.101,
      [0.32 * x, h, 0.29 * z], [0.55 * x, h + 0.02, 0.48 * z],
      [long * x, h + y - 0.18, long * z * 0.78]));
  }
  return together(tufts);
}

/** A double comb along each arched antenna, following the spine out to the bead of light. */
function feather(): Geometry {
  const centre = (t: number): Vec3Tuple => [0.89 * t, 1.15 * t - 0.6 * t * t, 0.18 * t];
  const parts = [thorn(honey, 0.047, centre(0), centre(0.33), centre(0.67), centre(1))];
  for (let i = 0; i < 13; i++) {
    const t = 0.12 + 0.063 * i, [x, y, z] = centre(t);
    const len = 0.18 * Math.sin(t * Math.PI);
    for (const side of [-1, 1]) {
      parts.push(thorn(i % 3 ? gold : ivory, 0.021, [x, y, z],
        [x + len * (0.5 - 0.32 * side), y + len * side, z + 0.06],
        [x + len * (1.1 - 0.48 * side), y + len * side * 1.22, z + 0.08]));
    }
  }
  return together(parts);
}

/** Each of the six hanging legs bends back at the wrist, then curls the last segment under. */
function legs(): Geometry {
  const parts: Geometry[] = [];
  for (let i = 0; i < 3; i++) {
    const x = 0.54 - 0.12 * i, y = -0.15 - 0.19 * i, z = 0.44 - 0.39 * i;
    parts.push(
      thorn(marine, 0.102, [-0.09, -i * 0.12, z / 2], [x * 0.67, y + 0.13, z], [x + 0.09, y - 0.06, z]),
      oval(gold, [x, y, z], [0.083, 0.11, 0.085], -0.5),
      thorn(ink, 0.085, [x, y, z], [x + 0.075, y - 0.32, z + 0.08], [x - 0.05, y - 0.59, z + 0.19]),
      thorn(ivory, 0.059, [x - 0.018, y - 0.53, z + 0.15], [x - 0.12, y - 0.69, z + 0.25],
        [x - 0.23, y - 0.68, z + 0.38]),
    );
  }
  return together(parts);
}

function abdomen(): Geometry {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6, r = 0.39 * (1 - a * a);
    const y = -0.176 * i, z = -0.16 * i - 0.22 * a * a;
    parts.push(oval(i % 2 ? marine : dusk, [0, y, z], [r, 0.24, r]),
      oval(gold, [0, y - 0.06, z], [r * 0.98, 0.19, r * 1.04]));
  }
  return together(parts);
}

export function sculpt(rig: MothRig = mothRig()): Pieces {
  const { body, head, tail, heart, sides: [l, r] } = rig;
  const piece = (on: Node, make: () => Geometry, mat = 'shell', twin?: Node) => ({ on, make, in: mat, twin });
  return {
    upper: piece(l.upper, () => wing(false), 'silk', r.upper),
    lower: piece(l.lower, () => wing(true), 'silk', r.lower),
    thorax: piece(body, () => oval(ink, [0, -0.04, 0], [0.52, 0.67, 0.48])),
    mantle: piece(body, mantle, 'down'),
    abdomen: piece(tail, abdomen),
    claws: piece(l.claws, legs, 'shell', r.claws),
    mask: piece(head, () => together([
      oval(ink, [0, 0.025, 0.07], [0.45, 0.375, 0.35]),
      oval(marine, [0, 0.065, 0.23], [0.39, 0.34, 0.215]),
      thorn(gold, 0.104, [0, 0.33, 0.29], [0, 0.14, 0.426], [0, -0.11, 0.508]),
      thorn(gold, 0.083, [0, 0.22, 0.23], [0, 0.46, 0.09], [0, 0.67, 0.12]),
    ])),
    brow: piece(head, () => together([
      oval(jet, [0.235, -0.021, 0.336], [0.19, 0.139, 0.132], 0.44),
      thorn(gold, 0.062, [0.05, 0.045, 0.42], [0.28, 0.16, 0.41], [0.52, 0.35, 0.11]),
      thorn(ivory, 0.076, [0.33, -0.073, 0.27], [0.22, -0.217, 0.414], [0.035, -0.26, 0.52]),
      thorn(jade, 0.076, [0.26, 0.12, 0.11], [0.47, 0.205, 0.01], [0.61, 0.4, -0.27]),
    ]), 'shell', head),
    gaze: piece(head, () => oval(ice, [0.23, -0.012, 0.421], [0.127, 0.068, 0.072], 0.44), 'moon', head),
    pupil: piece(head, () => oval(jet, [0.205, -0.02, 0.49], [0.02, 0.055, 0.018], 0.16), 'shell', head),
    crown: piece(head, () => shapes.octahedron(0.077).scale(0.88, 1.7, 1).translate(0, 0.284, 0.416), 'ember'),
    comb: piece(l.feeler, feather, 'down', r.feeler),
    dew: piece(l.feeler, () => shapes.sphere(0.048, 10, 7).translate(0.89, 0.55, 0.18), 'moon', r.feeler),
    cage: piece(l.plate, () => together([
      oval(marine, [0.024, -0.265, -0.06], [0.17, 0.365, 0.135], -0.41),
      thorn(gold, 0.051, [0.15, -0.04, 0.01], [0.12, -0.32, 0.083], [-0.22, -0.65, 0.008]),
      thorn(jade, 0.046, [0.16, -0.18, 0], [0.115, -0.45, 0.055], [-0.17, -0.73, -0.015]),
      thorn(gold, 0.04, [-0.24, -0.03, 0.046], [-0.11, -0.23, 0.117], [-0.23, -0.56, 0.08]),
    ]), 'shell', r.plate),
    heart: piece(heart, () => shapes.octahedron(0.225).scale(1, 1.37, 0.82), 'ember'),
  };
}

const ice = 0xc9ffef;
