// A made bed's own: its ticking, its pillows, and a quilt laid over and hanging a little down both sides, its linen
// turned back at the head (furniture.ts' cots, the Marshal's bed).
import { Node, Vec3 } from '../../engine/api/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { Laid, plump } from './eased';
import { fine, type Paint } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

/** how often the wool and the linen repeat (a metre) */
const WOVEN = 1.4;

/** A mattress on y0, about z. */
export function ticking(node: Node, mats: CastleMats, wide: number, high: number, long: number, y0: number, z: number): void {
  const made = plump(wide, high, long);
  const { uv, position } = made.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, position.getX(k) * WOVEN, (position.getZ(k) + position.getY(k)) * WOVEN);
  add(node, made, mats.canvas, 0, y0 + high / 2, z);
}

/** A pillow, its middle at (x, y, z). */
export function pillow(node: Node, mats: CastleMats, wide: number, high: number, deep: number, x: number, y: number, z: number, cover: Paint = mats.canvas): void {
  const made = plump(wide, high, deep);
  const { uv, position } = made.attributes;
  for (let k = 0; k < uv.count; k++) {
    const [px, pz] = [position.getX(k) / wide, position.getZ(k) / deep];
    // (its corners drawn out to points, its sides in between them)
    const out = 1 + 0.1 * (px * px * pz * pz * 16) - 0.05 * (1 - Math.min(1, 4 * (px * px * pz * pz) * 4));
    position.setX(k, position.getX(k) * out);
    position.setZ(k, position.getZ(k) * out);
    uv.setXY(k, px * wide * WOVEN * 1.2, pz * deep * WOVEN * 1.2);
  }
  made.computeVertexNormals();
  add(node, made, cover, x, y, z).rotation.x = -0.16;
}

/** A sheet of cloth over a bed: `wide` across its top at `y`, `long` about `z`, hanging `drop` at both sides, quilted where
 *  `stitched`. */
function laidOver(wide: number, y: number, long: number, z: number, drop: number, stitched: boolean): Laid {
  const laid = new Laid();
  const round = Math.min(0.05, drop * 0.45);
  const half = wide / 2;
  // (across: up one side, over the edge, the top, and down the other)
  const across: [number, number, number][] = [[-half, -drop, -1], [-half, -round, -1], [-half + round * 0.35, -round * 0.3, -0.7], [-half + round, 0, -0.15]];
  const flats = 12;
  for (let k = 1; k < flats; k++) across.push([-half + round + ((wide - round * 2) * k) / flats, 0, 0]);
  for (const [x, up, lean] of across.slice(0, 4).reverse()) across.push([-x, up, -lean]);
  const rows = Math.max(6, Math.round(long / 0.085));
  let before: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const at = z - long / 2 + (long * row) / rows;
    let run = 0;
    const line = across.map(([x, up, lean], k) => {
      if (k) run += Math.hypot(x - across[k - 1][0], up - across[k - 1][1]);
      // (out alone, or its ticking showed through wherever a fold fell in)
      const fold = valueNoise3(x * 5 + 3, at * 5, up * 4, 7) * 0.026;
      const quilted = stitched ? 0.012 * ((k + row) % 2 ? 1 : 0) : 0;
      const way = new Vec3(lean, 1 - Math.abs(lean), 0).normalize();
      return laid.corner(new Vec3(x, y + up, at).add(way.clone().multiplyScalar(fold + quilted)), way, run * WOVEN, at * WOVEN);
    });
    if (before.length) {
      for (let k = 1; k < line.length; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], new Vec3(across[k][2], 1 - Math.abs(across[k][2]), 0));
    }
    before = line;
  }
  return laid;
}

/** The bed's cover from its foot to where its linen is turned back over it. */
export function coverlet(node: Node, mats: CastleMats, cover: Paint, wide: number, y: number, long: number, z: number, drop: number): void {
  const quilt = laidOver(wide, y, long, z, drop, true).geometry();
  quilt.computeVertexNormals();
  add(node, quilt, cover);
  const turned = laidOver(wide + 0.05, y + 0.024, 0.24, z - long / 2 + 0.05, drop, false).geometry();
  turned.computeVertexNormals();
  fine(add(node, turned, mats.canvas));
}
