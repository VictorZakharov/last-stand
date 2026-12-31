// The receiving hatch, its pallet and the four issuing racks. A timber
// shutter conceals the transfer to the west-wall shaft on either trip.
import { InstancedMesh, Mat4, Node, Vec3 } from '../../engine/api/index.ts';
import { sphere, torus } from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { keepApart, mergeRoom } from '../rooms';
import { BINS, palletAt, RAIL, type Run } from './cellarDeliveryPath';
import { reserveDrawer } from './cellarDrawer';
import { GOODS, type Goods } from './dayBook';
import { board, framed, stud } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

function moving(part: Node) {
  mergeRoom(part);
  keepApart(part);
  return part;
}

/** An opening facing east. Its leaves slide vertically in two grooves. */
export function hatch(parent: Node, m: CastleMats, x: number, z: number, high: number) {
  const frame = framed(parent, x, 0, z);
  frame.name = 'stores hatch';
  board(frame, 0.96, 0.088, 0.86, 0, high + 0.56, 0, m.timber);
  board(frame, 0.89, 0.064, 0.72, 0, high + 1.08, 0, m.planks);
  board(frame, 0.036, high + 1.08, 0.75, -0.476, 0, 0, m.darkWood);
  for (const side of [-1, 1]) {
    const face = framed(frame, 0, 0, side * 0.36);
    for (let k = 0; k < 6; k++) board(face, 0.146, high + 1.08, 0.04, (k - 2.5) * 0.15, 0, 0, m.planks);
    for (const end of [-1, 1]) board(face, 0.066, high + 1.11, 0.11, end * 0.438, 0, 0, m.timber);
    for (const y of [0.16, high, high + 0.98]) {
      board(face, 0.86, 0.052, 0.024, 0, y, side * 0.032, m.iron);
      for (const end of [-1, 1]) stud(face, end * 0.34, y + 0.026, side * 0.046, 0.01, m.copper)
        .rotation.y = side < 0 ? Math.PI : 0;
    }
  }
  board(frame, 0.055, high - 0.105, 0.63, 0.435, 0, 0, m.timber);
  // The lower lip passes outside the lintel on its way up.
  const door = framed(frame, 0.51, high, 0);
  door.name = 'stores shutter';
  for (let k = 0; k < 5; k++) board(door, 0.032, 0.13, 0.696, 0, k * 0.132, 0, m.planks);
  for (const side of [-1, 1]) board(door, 0.014, 0.646, 0.038, 0.022, 0, side * 0.254, m.iron);
  board(door, 0.048, 0.044, 0.698, 0, -0.044, 0, m.timber);
  add(door, torus(0.052, 0.009, 6, 18).rotateY(Math.PI / 2), m.copper, 0.022, 0.266, 0);
  board(door, 0.03, 0.042, 0.062, 0.026, 0.301, 0, m.iron);
  moving(door);
  return door;
}

/** Two flat skids slide along the first pair of rails. The iron bed at
 * the corner carries both until their ends engage the transverse rails. */
export function channel(parent: Node, m: CastleMats, obstacles: Obstacle[]) {
  const { from, x, z, high, stop } = RAIL;
  const door = hatch(parent, m, from, z, high);
  const table = framed(parent, x, 0, z);
  table.name = 'larder transfer';
  const right = stop - z;
  const surface = high - 0.067;
  const skid = 0.116, corner = 0.447, lip = 0.151;
  const back = from - x - 0.44;
  board(table, 0.507 - back, 0.092, 0.54, (back + 0.507) / 2, surface - 0.102, 0, m.timber);
  board(table, 2 * corner, 0.01, 2 * lip, 0, surface - 0.01, 0, m.iron, { ease: 0.001 });
  // Recess the end a hand's breadth for bent knees. The moving load
  // overhangs only the pickup edge, with both runners still on the rails.
  board(table, 1.02, 0.092, right - 0.12, 0, surface - 0.102, right / 2 + 0.208, m.timber);
  for (const s of [-1, 1]) {
    board(table, 0.082, surface - 0.096, 0.082, back + 0.11, 0, s * 0.19, m.timber);
    for (const front of [-0.19, right + 0.09]) {
      board(table, 0.082, surface - 0.096, 0.082, s * 0.416, 0, front, m.timber);
    }
    board(table, -corner - back, 0.01, 0.037, (back - corner) / 2, surface - 0.01, s * skid, m.iron, { ease: 0.001 });
    const end = right + 0.138;
    board(table, 0.037, 0.01, end - lip, s * 0.397, surface - 0.01, (end + lip) / 2, m.iron, { ease: 0.001 });
  }
  for (const [a, b, r] of [[from, z, 0.49], [from + 0.68, z, 0.35],
    [x - 0.25, z, 0.355], [x + 0.25, z, 0.355], [x - 0.25, stop, 0.305], [x + 0.25, stop, 0.305]]) {
    obstacles.push({ x: a, z: b, r, h: high, aloft: false });
  }
  const sled = framed(parent, from, high, z);
  sled.name = 'larder pallet';
  // A full board beneath the axle. With an even number the hoops
  // straddled two bevels, suspended above the gap between the planks.
  for (let k = -2; k <= 2; k++) board(sled, 0.9, 0.057, 0.096, 0, -0.057, k * 0.099, m.planks, { ease: 0.002 });
  for (const s of [-1, 1]) {
    board(sled, 0.024, 0.066, 0.49, s * 0.434, -0.062, 0, m.iron);
    board(sled, 0.83, 0.012, 0.053, 0, -0.067, s * skid, m.cast);
  }
  moving(sled);
  return (t: number) => {
    const at = palletAt(t);
    door.position.y = high + 0.574 * at.shutter;
    sled.position.set(at.x, high, at.z);
  };
}

/** A tally drawer below each load, with one brass counter for each
 * kitchen measure still in the rack, oldest at the left. */
export function racks(parent: Node, m: CastleMats, obstacles: Obstacle[]) {
  const dials = new Map<Goods, InstancedMesh>();
  const drawers = new Map<Goods, ReturnType<typeof reserveDrawer>>();
  const matrix = new Mat4();
  for (const load of GOODS) {
    const { x } = BINS[load];
    const chest = load === 'chest';
    // Present the heavy pail close to the edge so the bearer can bend his
    // knees to lower it without striking the handles of the drawers.
    const z = BINS[load].z + (chest ? 0 : 0.087);
    const width = chest ? 1.08 : 0.67, d = chest ? 0.54 : 0.47;
    const node = framed(parent, x, 0, z, Math.PI);
    node.name = 'stores rack ' + load;
    for (const side of [-1, 1]) {
      // Leave room for the leading boot under the overhanging shelf.
      for (const end of [-1, 1]) {
        const foot = end < 0 ? -d / 2 + 0.06 : d / 2 - 0.173;
        board(node, 0.062, RAIL.high - 0.047, 0.061, side * (width / 2 - 0.067), 0, foot, m.timber);
      }
      board(node, 0.035, 0.293, d - 0.03, side * (width / 2 - 0.067), 0.274, 0, m.timber);
      obstacles.push({ x: x + width * 0.23 * side, z, r: chest ? 0.316 : 0.24, h: RAIL.high, aloft: false });
    }
    for (const y of [0.219, RAIL.high - 0.055]) board(node, width, 0.055, d, 0, y, 0, m.planks);
    drawers.set(load, reserveDrawer(node, m, load, width, d));
    for (const sign of [-1, 1]) {
      board(node, 0.025, 0.082, 0.056, sign * 0.222, 0.53, d / 2 - 0.048, m.timber);
    }
    for (let row = 0; row < 2; row++) {
      const y = 0.553 + row * 0.044;
      pole(node, V(-0.22, y, d / 2 - 0.04), V(0.22, y, d / 2 - 0.04), 0.003, m.iron);
    }
    const levels = new InstancedMesh(sphere(0.013, 7, 4).scale(0.65, 1.25, 1), m.copper, 32);
    levels.name = 'larder tally ' + load;
    levels.position.z = d / 2 - 0.04;
    levels.frustumCulled = false;
    keepApart(levels);
    node.add(levels);
    dials.set(load, levels);
  }
  function count(load: Goods, count: number) {
    drawers.get(load)!.stock(count);
    const row = dials.get(load)!;
    for (let k = 0; k < row.count; k++) {
      const x = -0.201 + k % 16 * 0.021 + (k < count ? 0 : 0.085);
      row.setMatrixAt(k, matrix.makeTranslation(x, k < 16 ? 0.553 : 0.597, 0));
    }
    row.instanceMatrix.needsUpdate = true;
  }
  function wind(run?: Run) {
    for (const load of GOODS) drawers.get(load)!.wind(run?.load === load ? run.u : -1);
  }
  return { count, wind };
}
