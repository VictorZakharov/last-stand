// A horse's muscle over its barrel and its neck: each a soft mound or a groove, pushed out of the plain form or into it, and
// lighter or darker by as much, so the breast, the shoulder, the flank and the quarter are told apart in the stable's shade.
import { Vec3, type Mesh, type Node } from '../../engine/api/index.ts';

/** a muscle or the groove between two: where it is (x the off side's, mirrored), its reach each way, and how far it
 *  stands out (m) */
interface Muscle { at: readonly [number, number, number]; reach: readonly [number, number, number]; out: number }

const MUSCLES: readonly Muscle[] = [
  // the breast: two of it, the cleft between them and the line up to the throat
  { at: [0.12, 1.08, 0.76], reach: [0.1, 0.15, 0.16], out: 0.081 }, { at: [0, 1.06, 0.8], reach: [0.03, 0.17, 0.14], out: -0.065 },
  { at: [0, 1.34, 0.84], reach: [0.05, 0.1, 0.12], out: -0.029 },
  // the point of the shoulder, its blade's spine, the groove behind it, and the arm under it
  { at: [0.24, 1.14, 0.62], reach: [0.09, 0.1, 0.09], out: 0.06 }, { at: [0.27, 1.34, 0.45], reach: [0.12, 0.13, 0.06], out: 0.031 },
  { at: [0.3, 1.2, 0.25], reach: [0.13, 0.2, 0.05], out: -0.036 }, { at: [0.28, 1.05, 0.41], reach: [0.12, 0.1, 0.1], out: 0.044 },
  { at: [0.27, 1.2, 0.53], reach: [0.1, 0.06, 0.05], out: -0.029 },
  // the ribs' swell, the hollow of the flank, the hip and the stifle
  { at: [0.34, 1.14, -0.04], reach: [0.14, 0.17, 0.15], out: 0.018 }, { at: [0.3, 1.24, -0.38], reach: [0.12, 0.13, 0.07], out: -0.047 },
  { at: [0.22, 1.44, -0.45], reach: [0.08, 0.07, 0.08], out: 0.036 }, { at: [0.25, 1.0, -0.45], reach: [0.12, 0.12, 0.1], out: 0.047 },
  // the croup's furrow, the quarter's two muscles and the line down between them
  { at: [0, 1.58, -0.66], reach: [0.03, 0.12, 0.24], out: -0.034 }, { at: [0.26, 1.2, -0.64], reach: [0.13, 0.16, 0.09], out: 0.029 },
  { at: [0.24, 1.12, -0.78], reach: [0.12, 0.24, 0.035], out: -0.031 },
  // the neck: its crest, the furrow along the windpipe and the muscle over it
  { at: [0.15, 1.52, 0.78], reach: [0.09, 0.16, 0.05], out: -0.026 }, { at: [0.14, 1.68, 0.76], reach: [0.09, 0.15, 0.06], out: 0.021 },
];
/** how much lighter a metre's swell makes the coat */
const LIT = 12;

const STILL = new Vec3(), _at = new Vec3(), _way = new Vec3();

/** How far the muscle stands out at a spot in the horse's own frame (m). */
function muscleAt(x: number, y: number, z: number): number {
  let out = 0;
  for (const { at, reach, out: by } of MUSCLES) {
    const far = ((Math.abs(x) - at[0]) / reach[0]) ** 2 + ((y - at[1]) / reach[1]) ** 2 + ((z - at[2]) / reach[2]) ** 2;
    if (far < 6) out += by * Math.exp(-far);
  }
  return out;
}

/** How much lighter or darker the coat is there for it. */
export const muscleLight = (x: number, y: number, z: number): number => Math.max(-0.62, Math.min(0.42, muscleAt(x, y, z) * LIT));

/** The hides of a horse's trunk and of the `neck` on it, given their muscle. */
export function muscled(hides: readonly Mesh[], root: Node, neck: Node): void {
  for (const mesh of hides) {
    if (mesh.parent !== root && mesh.parent !== neck) continue;
    const { position, normal } = mesh.geometry.attributes;
    const by = mesh.parent === neck ? neck.position : STILL;
    for (let k = 0; k < position.count; k++) {
      _at.fromBufferAttribute(position, k);
      _way.fromBufferAttribute(normal, k);
      _at.addScaledVector(_way, muscleAt(_at.x + by.x, _at.y + by.y, _at.z + by.z));
      position.setXYZ(k, _at.x, _at.y, _at.z);
    }
    mesh.geometry.computeVertexNormals();
  }
}
