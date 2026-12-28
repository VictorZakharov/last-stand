// A small cart shed beside the bowyer, tucked between the smith's path
// and the cobbled road. Both the arrival and departure end inside it.
import { inFrame } from '../../data/castlePlan';
import { Node, Vec3, type Mesh } from '../../engine/api/index.ts';
import { torus } from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { keepApart, mergeRoom } from '../rooms';
import { openShed, SHED } from './freightRoute';
import { board, framed, stud } from './joinery';
import { add, block, pole } from './kit';
import type { CastleMats } from './mats';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const { depth, half } = SHED;
const high = 2.326, slope = 0.43;

function shell(node: Node, m: CastleMats): void {
  const centre = -depth / 2;
  // A backing closes the cracks between boards from every camera angle.
  for (const side of [-1, 1]) {
    const x = side * (half + 0.03);
    block(node, 0.04, high + 0.1, depth, x, -0.04, centre, m.darkWood);
    for (let i = 0; i < 11; i++) {
      block(node, 0.034, 0.211, depth, x + side * 0.026, i * 0.214, centre, m.planks);
    }
    for (let k = 0; k < 4; k++) {
      const z = -0.086 - (depth - 0.18) * k / 3;
      board(node, 0.132, high + 0.11, 0.155, x + side * 0.045, -0.02, z, m.timber);
      board(node, 0.15, 0.27, 0.175, x + side * 0.045, 0, z, m.rubble);
    }
    for (const y of [0.22, high - 0.108]) {
      board(node, 0.074, 0.094, depth, x + side * 0.083, y, centre, m.timber);
    }
    for (let k = 0; k < 3; k++) {
      const z = -k * depth / 3;
      pole(node, V(x + side * 0.08, 0.31, z - 0.074), V(x + side * 0.08, 2.19, z - 1.57), 0.046, m.beams, 6);
    }
    const roof = framed(node, 0, high + 0.626, centre);
    roof.rotation.z = -side * Math.atan(slope);
    block(roof, 1.45, 0.067, depth + 0.51, side * 0.725, -0.075, 0, m.timber);
    for (let k = 0; k < 6; k++) {
      const row = framed(roof, side * (0.138 + k * 0.237), 0, 0);
      row.rotation.z = -side * 0.065;
      block(row, 0.282, 0.042, depth + 0.52, 0, -0.009, 0, m.slate);
    }
  }
  block(node, 2 * half + 0.089, high + 0.1, 0.07, 0, -0.035, -depth, m.planks);
  for (const z of [-depth, 0]) {
    board(node, 2.365, 0.13, 0.14, 0, high + 0.04, z, m.timber);
    for (let k = 0; k < 5; k++) {
      const y = high + 0.17 + k * 0.084;
      block(node, 2 * (1.025 - k * 0.19), 0.085, 0.068, 0, y, z, m.planks);
    }
    for (const s of [-1, 1]) {
      pole(node, V(0, high + 0.6, z), V(s * 1.215, high + 0.08, z), 0.068, m.timber, 6);
      stud(node, s * 1.1, high + 0.1, z + 0.08, 0.025, m.iron);
    }
  }
  pole(node, V(0, high + 0.633, 0.29), V(0, high + 0.633, -depth - 0.29), 0.061, m.slate);
}

/** A roll of striped canvas kept taut by its weighted bottom rail. The
 * small drums on the same spindle lift two iron weights as the blind falls. */
function shutter(node: Node, m: CastleMats) {
  const drum = framed(node, 0, high, -0.04);
  drum.name = 'shed roller';
  pole(drum, V(-1.203, 0, 0), V(1.203, 0, 0), 0.084, m.canvas, 16);
  const curtain = framed(node, 0, high, 0.043);
  block(curtain, 2.134, 1, 0.016, 0, -1, 0, m.canvas);
  const rail = framed(node, 0, 0, 0.043);
  rail.name = 'shed bottom rail';
  board(rail, 2.17, 0.067, 0.048, 0, -0.035, 0, m.beams);
  add(rail, torus(0.06, 0.01, 5, 16), m.iron, 0, 0.029, 0.027);
  const weights = framed(node, 0, 0, 0);
  const ropes: Mesh[] = [];
  for (const side of [-1, 1]) {
    for (const x of [0.802, 0.87]) block(curtain, 0.046, 1, 0.006, side * x, -1, 0.01, m.madder);
    const x = side * 1.139;
    board(drum, 0.056, 0.078, 0.227, x, -0.039, 0, m.iron);
    stud(rail, side * 0.823, 0, 0.026, 0.018, m.iron);
    const line = pole(node, V(x, 0, 0.108), V(x, 1, 0.108), 0.011, m.straw, 6);
    keepApart(line);
    ropes.push(line);
    pole(weights, V(x, 0, 0.108), V(x, -0.215, 0.108), 0.048, m.iron, 8);
    pole(weights, V(x, -0.032, 0.108), V(x, -0.066, 0.108), 0.054, m.copper, 8);
    pole(node, V(x, high, -0.04), V(x, high, 0.106), 0.027, m.beams);
  }
  for (const part of [drum, curtain, rail, weights]) {
    mergeRoom(part);
    keepApart(part);
  }
  let last = -1;
  return (t: number) => {
    const open = openShed(t);
    if (open === last) return;
    last = open;
    const rise = open * (high - 0.173);
    drum.rotation.x = -rise / 0.084;
    curtain.scale.y = high - rise;
    rail.position.y = rise;
    weights.position.y = high - 0.17 - rise * 0.84;
    for (const line of ropes) {
      line.scale.y = high - weights.position.y;
      line.position.y = high - line.scale.y / 2;
    }
  };
}

/** A storage bay, like the other stalls, with a permanently reserved floor. */
export function freightShed(parent: Node, mats: CastleMats, obstacles?: Obstacle[]) {
  const node = framed(parent, SHED.x, 0, SHED.z, SHED.turn);
  node.name = 'wagon shed';
  shell(node, mats);
  const raise = shutter(node, mats);
  mergeRoom(node);
  keepApart(node);
  raise(-1);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const [x, z] = inFrame(SHED, side * 0.555, -0.48 - (depth - 0.96) * k / 6);
      obstacles?.push({ x, z, r: 0.6, h: high, aloft: false });
    }
  }
  return raise;
}
