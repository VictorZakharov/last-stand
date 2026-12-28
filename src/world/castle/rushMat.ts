// A mat of plaited rushes: one long plait wound round and sewn, so its rows run round it in rings. Laid as squares or as
// strips it read as tiles, or as decking.
import { Attribute, Vec3, type Node } from '../../engine/api/index.ts';
import { Laid } from './eased';
import { add } from './kit';
import type { CastleMats } from './mats';

/** how broad a plait is, how high it stands over the seam between two (m), and how dark the seam is */
const PLAIT = { broad: 0.052, seam: 0.005, crest: 0.015, dark: 0.42 };
/** the corners round each end */
const ROUND = 9;
const UP = new Vec3(0, 1, 0);

/** Where a ring `out` from the mat's middle line goes, `half` that line's half length: right round and back to its start. */
function ringAt(half: number, out: number): { at: Vec3; way: Vec3 }[] {
  const ring: { at: Vec3; way: Vec3 }[] = [];
  for (const side of [1, -1]) {
    for (let k = 0; k <= ROUND; k++) {
      const angle = (k / ROUND - 0.5) * Math.PI;
      const way = new Vec3(side * Math.cos(angle), 0, side * Math.sin(angle));
      ring.push({ at: new Vec3(side * half, 0, 0).addScaledVector(way, out), way });
    }
  }
  return [...ring, ring[0]];
}

/** The mat, `wide` by `deep`, its longer way along x. */
export function rushMat(node: Node, mats: CastleMats, wide: number, deep: number): void {
  const rows = Math.round(deep / 2 / PLAIT.broad);
  const half = (wide - deep) / 2;
  const laid = new Laid();
  const shades: number[] = [];
  let inner: number[] | null = null;
  // (a seam, a crest, a seam: the last lies on the floor)
  for (let step = 0; step <= rows * 2; step++) {
    const seam = step % 2 === 0;
    const out = Math.max(0.001, (step / 2) * (deep / 2 / rows));
    const high = step === rows * 2 ? 0 : seam ? PLAIT.seam : PLAIT.crest;
    let along = 0;
    let last: Vec3 | null = null;
    const ring = ringAt(half, out).map(({ at, way }) => {
      along += last ? last.distanceTo(at) : 0;
      last = at.clone();
      // (each row a little lighter or darker than the next, as rushes dry)
      const shade = seam ? PLAIT.dark : 0.86 + 0.14 * Math.sin(step * 2.3);
      shades.push(shade, shade, shade);
      return laid.corner(at.setY(high), way.clone().multiplyScalar(seam ? 0.25 : 0).add(UP).normalize(), along, out);
    });
    if (inner) for (let k = 1; k < ring.length; k++) laid.quad(inner[k - 1], inner[k], ring[k], ring[k - 1], UP);
    inner = ring;
  }
  const mat = laid.geometry();
  mat.setAttribute('color', new Attribute(new Float32Array(shades), 3));
  add(node, mat, mats.rushes);
}
