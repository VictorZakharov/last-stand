import { FACES, faceY, mouthY } from '../../../src/entities/models/face';
import { HEAD_MM as mm, heroFace } from '../../../src/entities/models/head';
import { wholeGeometryOf } from '../../../src/entities/models/wholeGeometry';
import type { Node } from './sceneApi.ts';

// Measure the original painted vertices, not a child mesh drawn over the mouth.
// The split adds paired vertices at the end of the skin for the two edges of the gap.
export function emoteLips(head: Node) {
  const { head: { face }, who } = heroFace(head)!;
  const rest = wholeGeometryOf(face).attributes.position;
  const shape = FACES[who], lips: number[] = [];
  for (let i = 0; i < rest.count; i++) {
    const x = rest.getX(i) / mm, y = rest.getY(i) / mm, z = rest.getZ(i) / mm + 5;
    if (Math.abs(x) > 16 || z < 72) continue;
    const h = 114 - (114 - faceY(y, shape, x, z)) / shape.long;
    if (Math.abs(h - mouthY(Math.abs(x) / (shape.mouthW ?? 1))) < 7) lips.push(i);
  }
  if (!lips.length) throw Error('No painted lip vertices found');
  return () => {
    const p = face.geometry.attributes.position;
    let travel = 0, inward = 0, gap = 0;
    for (const i of lips) {
      const dx = p.getX(i) - rest.getX(i);
      travel = Math.max(travel, Math.hypot(dx, p.getY(i) - rest.getY(i), p.getZ(i) - rest.getZ(i)) / mm);
      inward = Math.max(inward, -Math.sign(rest.getX(i)) * dx / mm);
    }
    for (let i = rest.count; i + 1 < p.count; i += 2)
      gap = Math.max(gap, (p.getY(i) - p.getY(i + 1)) / mm);
    return { travel, inward, gap, restored: p === rest && !head.getObjectByName('Emote mouth interior') };
  };
}
