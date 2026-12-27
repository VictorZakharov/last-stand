// The light and moving flame stay on the page even for a worker-built hearth.
import { Vec3, type Node, type PointLight } from '../../engine/api/index.ts';
import { buildFire } from '../fire';
import { hearth, type Mantel } from './hearths';
import type { Yard } from './kit';

export { breast, GREAT_HEARTH, OVEN_HEARTH } from './hearths';

export function fireplace(yard: Yard, name: string, x: number, z: number, turn: number, wide: number, lit: PointLight, bright: number, what: Mantel): Node {
  const node = hearth(yard, name, x, z, turn, wide, what);
  igniteHearth(yard, node, lit, bright);
  return node;
}

export function igniteHearth(yard: Yard, node: Node, lit: PointLight, bright: number): void {
  buildFire(yard.group, {
    at: new Vec3(0, 0.26, 0.46).applyMatrix4(node.matrix), radius: 0.36, height: 0.8, dish: 0.04, clearance: 1.05, light: lit,
    intensity: bright, smoke: 0.3, smokeColour: 0x4a443e, embers: 2.5, glow: 0.8,
  }, yard.updaters);
}
