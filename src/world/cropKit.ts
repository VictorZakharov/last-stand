// What grows in the kitchen garden's beds (world/places/garden.ts), as real leaves: each blade folded along a pale rib
// and curled over at its tip, its edge waved where the plant's is; the soil earthed up in furrows under the rows.
import { Color, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Blocks, HouseMats } from './houseKit';

/** How a plant's leaf is shaped: how far its sides fold up from its rib and its tip curls over (shares of its width
 *  and length), how deep its edge waves (a share of its width), and how much paler its rib is (0 to 1). */
export interface LeafLook { fold: number; curl: number; wave: number; rib: number }
export const LEAVES = {
  plain: { fold: 0.22, curl: 0.18, wave: 0, rib: 0.35 },
  cabbage: { fold: 0.16, curl: -0.34, wave: 0.07, rib: 0.75 },
  lettuce: { fold: 0.2, curl: 0.2, wave: 0.14, rib: 0.5 },
  vine: { fold: 0.26, curl: 0.22, wave: 0.1, rib: 0.3 },
} as const satisfies Record<string, LeafLook>;

/** how wide a blade is along itself (a share of its widest), foot to tip, its rows of points */
const OUTLINE = [0.16, 0.86, 1, 0.12];

/** A blade `long` by `wide` standing at its foot, both its sides drawn (its material shows one). */
function blade(long: number, wide: number, look: LeafLook) {
  const g = shapes.plane(1, 1, 2, OUTLINE.length - 1), at = g.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const side = at.getX(k) * 2, up = at.getY(k) + 0.5, row = Math.round(up * (OUTLINE.length - 1));
    const wave = side ? look.wave * wide * (row % 2 ? 1 : -1) * side : 0;
    at.setXYZ(k, side * OUTLINE[row] * wide / 2, up * long * (side ? 0.94 : 1), -Math.abs(side) * look.fold * wide * OUTLINE[row] + look.curl * long * up * up + wave);
  }
  const face = g.toNonIndexed(), points = face.attributes.position, n = points.count;
  const both = shapes.plane(1, 1, 2, (OUTLINE.length - 1) * 2).toNonIndexed(), into = both.attributes.position;
  // (the back is the same triangles turned over)
  for (let k = 0; k < n; k++) {
    into.setXYZ(k, points.getX(k), points.getY(k), points.getZ(k));
    const turned = k - (k % 3) + (2 - (k % 3));
    into.setXYZ(n + k, points.getX(turned), points.getY(turned), points.getZ(turned) - 0.0015);
  }
  both.computeVertexNormals();
  return both;
}

/** A leaf standing at `at`, leant `lean` out toward `way`, its rib pale and its foot in shade. */
export function leaf(b: Blocks, H: HouseMats, at: Vec3, long: number, wide: number, way: number, lean: number, tone: number,
  look: LeafLook = LEAVES.plain): void {
  const green = new Color(tone), pale = green.clone().lerp(new Color(0xe6efc8), look.rib);
  const mesh = b.mesh(blade(long, wide, look), H.dressed, (x, y, _z, into) => {
    const up = Math.min(1, Math.max(0, y / long));
    return into.copy(Math.abs(x) < wide * 0.02 ? pale : green).multiplyScalar(0.58 + 0.5 * up);
  });
  mesh.position.copy(at);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(lean, way, 0);
  mesh.castShadow = false;
}

/** A bed's soil, `long` by `deep`, its top at `y` earthed up in `rows` ridges along it, crumbled a little. */
export function furrows(b: Blocks, H: HouseMats, long: number, deep: number, y: number, rows: number, tone: number, rng: () => number): void {
  const g = shapes.plane(long, deep, 14, rows * 4).rotateX(-Math.PI / 2), at = g.attributes.position, ridge = 0.035;
  for (let k = 0; k < at.count; k++) {
    const row = (at.getZ(k) / deep + 0.5) * rows;
    at.setY(k, ridge * (0.5 - 0.5 * Math.cos(row * Math.PI * 2)) + rng() * 0.012);
  }
  g.computeVertexNormals();
  const earth = new Color(tone);
  const mesh = b.mesh(g, H.dressed, (_x, high, _z, into) => into.copy(earth).multiplyScalar(0.62 + 0.75 * Math.min(1, high / ridge)));
  mesh.position.y = y;
  mesh.castShadow = false;
}
