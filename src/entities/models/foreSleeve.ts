// The gambeson's sleeve below the elbow, worn without gloves: cut to the forearm under it, full over the muscle by the
// elbow and narrow at the wrist, its cloth in soft folds where the arm bends and where the cuff gathers it. (A round tube
// of one width, it filled the first-person view as a plain blue pipe.)
import type { Geometry } from '../../engine/api/index.ts';
import { armSection, type ArmBuild } from './build';
import { ovalTube } from './wrist';

/** how much looser than at the cuff it hangs over the muscle (m), and its rings and the sides of each */
const LOOSE = 0.006, RINGS = 26, SIDES = 20;
/** the folds: how deep by the elbow and by the cuff (m), and how far apart */
const DEEP = { elbow: 0.0034, cuff: 0.0026 }, APART = 0.031;

const near = (y: number, at: number, wide: number) => Math.exp(-(((y - at) / wide) ** 2));

/** The sleeve from its cuff (`cuff`, m from the elbow, below 0) up to the elbow, `ease` off a forearm `length` long. */
export function foreSleeve(arm: ArmBuild, length: number, cuff: number, ease: number): Geometry {
  const rings = Array.from({ length: RINGS }, (_, i): [number, number, number] => {
    const y = cuff * (1 - i / (RINGS - 1)), [wide, deep] = armSection(arm, length, length + y);
    const off = ease + LOOSE * Math.sin(Math.PI * Math.min(1, 1.15 * (1 - y / cuff)) / 2);
    return [y, wide + off, deep + off];
  });
  const sleeve = ovalTube(rings, SIDES), at = sleeve.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), round = Math.atan2(z, x), out = Math.hypot(x, z) || 1;
    const deep = DEEP.elbow * near(y, cuff * 0.28, 0.05) + DEEP.cuff * near(y, cuff * 0.86, 0.028);
    // (each fold winds a little round the arm, and dies away on its far side)
    const fold = Math.sin(2 * Math.PI * y / APART + 1.3 * Math.sin(round) + 0.7 * Math.sin(2 * round + 1)) * (0.65 + 0.35 * Math.cos(round - 0.6));
    const grown = 1 + deep * fold / out;
    at.setXYZ(i, x * grown, y, z * grown);
  }
  sleeve.computeVertexNormals();
  return sleeve;
}
