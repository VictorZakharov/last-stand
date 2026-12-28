// Use the ordinary seat interaction, including Homestead's reversible roll onto a bed.
// Describe the seat while building the woodwork, then attach its actual collision circles.
import type { Node } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { keepApart } from '../rooms';
import type { Seat } from '../seatKit';
import type { Yard } from './kit';

type Rest = {
  kind: 'bed' | 'chair' | 'bench' | 'stool';
  height: number;
  /** a bed's half width, to its rail's face */
  side?: number;
  depth?: number;
  span?: number;
  yaw?: number;
  slide?: Node;
};
const rests = new WeakMap<Node, Rest>();

/** Only fixed seats can travel without a reference to a moving part. */
export const restSpec = (node: Node): Rest | undefined => rests.get(node);

export function rest(node: Node, spec: Rest): void {
  rests.set(node, spec);
}

export function registerRest(yard: Yard, node: Node, circles: Obstacle[]): void {
  const spec = rests.get(node);
  if (!spec || !yard.seats) return;
  // The local +X end of a Homestead bed is the head. Here the pillows are at -Z.
  const bed = spec.kind === 'bed', stool = spec.kind === 'stool';
  const turn = node.rotation.y + (bed ? Math.PI / 2 : spec.yaw ?? 0);
  const x = Math.sin(turn), z = Math.cos(turn), half = spec.span ?? 0;
  const cx = node.position.x + x * (spec.depth ?? 0), cz = node.position.z + z * (spec.depth ?? 0);
  const height = spec.height * node.scale.y;
  const seat: Seat = {
    ax: cx - z * half, az: cz + x * half, bx: cx + z * half, bz: cz - x * half,
    near: bed ? 0.03 : spec.kind === 'chair' ? 0 : 0.15,
    sit: bed ? (height > 0.65 ? 0.715 : 0.32) : stool ? 0 : 0.046,
    faces: stool ? undefined : { x, z }, stool, floor: yard.group.position.y,
    bed: bed ? height : undefined, side: spec.side, feet: stool ? 0.38 : spec.kind === 'bench' ? 0.56 : 0.52,
    cushion: bed ? undefined : { height, left: -half, right: half },
    tap: true, circles, meshes: [], outline: [{ root: node }],
  };
  if (spec.slide) {
    seat.entry = { x: cx + z * 0.52 - x * 0.62, z: cz - x * 0.52 - z * 0.62, slide: spec.slide, rail: 1.08 * node.scale.y };
  }
  keepApart(spec.slide ?? node, true);
  yard.seats.push(seat);
}
