// The canopy over the Marshal's seat at the great stair's head: a gilt half-crown out of the wall, a scalloped valance
// under it, her blue velvet fallen behind the seat and drawn back either side of it on gilt cords.
import { Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { Laid, SECTIONS } from './eased';
import { boss, fine, framed, relief, turned, type Paint } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { bent } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** the crown (m): how far out of the wall it comes, its foot over the landing, its rim's height; a curtain's fall */
const CROWN = { r: 0.7, foot: 3.18, high: 0.24 };
const WOVEN = 1.3;

/** Cloth over a grid: `at` says where it is, across it and down it (each 0 to 1). */
function draped(node: Node, material: Paint, across: number, rows: number, wide: number, long: number, at: (across: number, down: number) => Vec3): Mesh {
  const laid = new Laid();
  const point = (column: number, row: number): number => {
    const [u, v] = [column / across, row / rows];
    const step = 0.004;
    const here = at(u, v);
    const way = at(Math.min(1, u + step), v).sub(at(Math.max(0, u - step), v))
      .cross(at(u, Math.max(0, v - step)).sub(at(u, Math.min(1, v + step)))).normalize();
    return laid.corner(here, way, u * wide * WOVEN, (1 - v) * long * WOVEN);
  };
  let before: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const line = Array.from({ length: across + 1 }, (_, column) => point(column, row));
    for (let k = 0; before.length && k < across; k++) laid.quad(before[k], before[k + 1], line[k + 1], line[k], FRONT);
    before = line;
  }
  return add(node, laid.geometry(), material);
}
const FRONT = new Vec3(0, 0, 1);

/** One of the curtains: gathered under the crown, drawn out to its cord and let fall. */
function curtain(node: Node, mats: CastleMats, side: number): void {
  const tie = 0.6;
  const between = (from: number, to: number, share: number): number => from + (to - from) * (3 * share ** 2 - 2 * share ** 3);
  const [top, long] = [CROWN.foot + 0.04, CROWN.foot - 0.02];
  draped(node, mats.velvet, 28, 14, 1.3, long, (across, down) => {
    // (how far out its middle hangs, how wide it is there, how deep its folds are)
    const drawn = down < tie;
    const share = drawn ? down / tie : (down - tie) / (1 - tie);
    const middle = drawn ? between(0.42, 1.02, share ** 0.75) : 1.02 - 0.05 * share;
    const half = drawn ? between(0.27, 0.085, share) : between(0.085, 0.19, Math.sqrt(share));
    const deep = drawn ? between(0.035, 0.05, share) : 0.05 + 0.02 * share;
    const t = 1 - across;
    const [x, folds] = [side * middle - (t - 0.5) * 2 * half, Math.cos(t * Math.PI * 7) * deep];
    const off = drawn ? between(0.36, 0.17, share) : 0.17;
    return new Vec3(x, top - down * long - (drawn ? Math.sin(share * Math.PI) * 0.06 : 0), off + folds);
  });
  // (the cord round it, its tassels, and the hook it's on)
  const cord = framed(node, side * 1.02, top - tie * long, 0.17);
  const ring = fine(add(cord, shapes.torus(0.1, 0.017, 6, 16), mats.gold));
  ring.rotation.x = Math.PI / 2;
  ring.scale.set(1.05, 0.8, 1);
  for (const x of [-0.03, 0.035]) {
    const tassel = [[0.004, 0.13], [0.012, 0.115], [0.02, 0.1], [0.014, 0.088], [0.024, 0.02], [0.026, 0]].reverse();
    // (each on its own end of the cord, down from the ring)
    fine(add(cord, shapes.lathe(tassel.map(([out, up]) => new Vec2(out, up)), 12), mats.gold, x * 1.3, -0.215 + x * 0.5, 0.09));
    fine(bent(cord, [V(x * 0.4, 0.004, 0.09), V(x, -0.04, 0.1), V(x * 1.3, -0.09 + x * 0.5, 0.09)], 0.006, mats.gold, 6, 5));
  }
  boss(node, mats, 'rosette', 0.07, side * 1.15, top - tie * long + 0.02, 0.012);
}

/** The canopy on the wall `wall` draws (its face at z = 0), over a floor at y. */
export function canopy(wall: Node, mats: CastleMats, y: number): void {
  const node = framed(wall, 0, y, 0);
  const { r, foot, high } = CROWN;
  const half = (points: readonly (readonly [number, number])[], sides: number): ReturnType<typeof shapes.lathe> =>
    shapes.lathe(points.map(([out, up]) => new Vec2(out, up)), sides, -Math.PI / 2, Math.PI);
  add(node, half([[0, 0.02], [r - 0.03, 0.02], [r - 0.03, 0], [r, 0], [r, high]], 20), mats.gold, 0, foot, 0);
  add(node, half(SECTIONS.cornice.map(([out, up]) => [r + out * 0.09, up * 0.11] as const), 20), mats.gold, 0, foot + high, 0);
  // (its leaves, tall and short by turns, a ball on each tall one)
  for (let k = 0; k < 9; k++) {
    const angle = -Math.PI / 2 + ((k + 0.5) / 9) * Math.PI;
    const tall = k % 2 === 0;
    const leaf = framed(node, Math.sin(angle) * (r + 0.03), foot + high + 0.1, Math.cos(angle) * (r + 0.03), angle);
    turned(leaf, 'finial', tall ? 0.05 : 0.034, tall ? 0.24 : 0.14, 0, 0, 0, mats.gold, 8);
    fine(add(framed(node, Math.sin(angle) * (r + 0.004), foot + high * 0.52, Math.cos(angle) * (r + 0.004), angle),
      shapes.sphere(tall ? 0.036 : 0.026, 8, 6), tall ? mats.crimson : mats.velvet)).scale.z = 0.5;
  }
  // (the valance: scallops round it, each full in its middle)
  const scallops = 9;
  draped(node, mats.crimson, scallops * 5, 3, 2.2, 0.34, (across, down) => {
    const angle = -Math.PI / 2 + across * Math.PI;
    const fall = 0.2 + 0.12 * Math.abs(Math.sin(across * scallops * Math.PI));
    const out = r - 0.02 + 0.03 * down * Math.abs(Math.sin(across * scallops * Math.PI));
    return new Vec3(Math.sin(angle) * out, foot + 0.02 - fall * down, Math.cos(angle) * out);
  });
  for (let k = 0; k <= scallops; k++) {
    const angle = -Math.PI / 2 + (k / scallops) * Math.PI;
    const tassel = [[0, 0.1], [0.012, 0.09], [0.017, 0.075], [0.01, 0.062], [0.018, 0]].reverse();
    fine(add(node, shapes.lathe(tassel.map(([out, up]) => new Vec2(out, up)), 7), mats.gold, Math.sin(angle) * r, foot - 0.27, Math.max(0.02, Math.cos(angle) * r)));
  }
  // --- the cloth behind the seat, and her arms on it ---
  draped(node, mats.velvet, 30, 4, 1.5, foot, (across, down) =>
    new Vec3((across - 0.5) * 1.5, foot + 0.02 - down * (foot - 0.03), 0.045 + 0.02 * Math.cos(across * Math.PI * 14)));
  relief(node, mats, 'device', 0.62, 0.91, 0, 2.42, 0.09);
  for (const side of [-1, 1]) curtain(node, mats, side);
}
