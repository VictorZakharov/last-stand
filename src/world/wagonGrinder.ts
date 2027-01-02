// Chisel clamped against a wet wheel on the woodcutter's porch.
import { GRINDER } from '../data/wagonStops';
import { LitMaterial, Vec3, type Material, type Node } from '../engine/api/index.ts';
import { framed } from './castle/joinery';
import { drum, pole } from './castle/kit';
import { block } from './castle/wallwork';
import { CRANK } from './wagonStick';

export const RIM = 0.205;

export function grindstone(parent: Node, wood: Material, brass: Material) {
  const stand = framed(parent, GRINDER.x, 0, GRINDER.z);
  stand.name = 'Woodcutter’s wet grindstone';
  const iron = new LitMaterial({ color: 0x433934, metalness: 0.53, roughness: 0.64 });
  const stone = new LitMaterial({ color: 0x9c9181, roughness: 0.85 });
  const steel = new LitMaterial({ color: 0xaaa9a3, metalness: 0.65, roughness: 0.32 });
  const water = new LitMaterial({ color: 0x465656, roughness: 0.21 });
  const y = GRINDER.y;
  // The lower rim runs through a shallow trough. The bearings sit outside it.
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      block(stand, 0.067, 0.783, 0.068, 0.192 * side, 0, 0.119 * s, wood);
    }
    block(stand, 0.47, 0.049, 0.054, 0, 0.23, 0.119 * s, wood);
    block(stand, 0.48, 0.123, 0.045, 0, 0.766, 0.123 * s, wood);
    block(stand, 0.051, 0.123, 0.206, 0.214 * s, 0.766, 0, wood);
    block(stand, 0.069, 0.219, 0.059, 0, 0.882, 0.119 * s, wood);
    block(stand, 0.083, 0.088, 0.071, 0, y - 0.044, 0.119 * s, iron);
  }
  block(stand, 0.393, 0.024, 0.205, 0, 0.766, 0, wood);
  block(stand, 0.393, 0.074, 0.205, 0, 0.79, 0, water);
  // Fixed tool rest and screw clamp. The bright bevel touches the crown.
  block(stand, 0.056, 0.43, 0.159, 0.236, 0.78, 0, wood);
  block(stand, 0.119, 0.05, 0.142, 0.219, y + RIM - 0.05, 0, iron);
  block(stand, 0.28, 0.016, 0.068, 0.14, y + RIM, 0, steel);
  block(stand, 0.085, 0.016, 0.136, 0.218, y + RIM + 0.016, 0, iron);
  for (const s of [-1, 1]) drum(stand, 0.01, 0.01, 0.041, 0.215, y + RIM, s * 0.05, brass, 6);
  pole(stand, new Vec3(0.29, y + RIM + 0.008, 0), new Vec3(0.45, y + RIM + 0.008, 0), 0.027, wood, 10);
  pole(stand, new Vec3(0.27, y + RIM + 0.008, 0), new Vec3(0.29, y + RIM + 0.008, 0), 0.03, brass, 10);
  const wheel = framed(stand, 0, y, 0);
  wheel.name = 'Whetstone and hand crank';
  const spindle = (r: number, x: number, a: number, b: number, mat: Material, sides = 12) =>
    pole(wheel, new Vec3(x, 0, a), new Vec3(x, 0, b), r, mat, sides);
  spindle(RIM, 0, -0.066, 0.066, stone, 48);
  spindle(0.058, 0, -0.076, 0.076, iron);
  spindle(0.02, 0, -0.173, 0.204, brass);
  block(wheel, CRANK.throw + 0.033, 0.031, 0.03, CRANK.throw / 2, -0.0155, 0.199, iron);
  spindle(0.012, CRANK.throw, 0.197, CRANK.out + 0.10, iron);
  spindle(CRANK.radius, CRANK.throw, CRANK.out - 0.095, CRANK.out + 0.095, wood).name = 'Crank grip';
  spindle(0.022, CRANK.throw, CRANK.out + 0.093, CRANK.out + 0.106, brass);
  return wheel;
}
