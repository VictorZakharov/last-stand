import { Mat4, type Node, type SkinnedMesh, Triangle, Vec3 } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';

// Follow the outside of the dress at the height and depth of a finger.
// Distance to the nearest vertex alone would miss a hand buried in cloth.
function gap(a: Vec3, b: Vec3, c: Vec3, p: Vec3, s: number): number {
  const y = p.y - a.y, z = p.z - a.z;
  const by = b.y - a.y, bz = b.z - a.z, cy = c.y - a.y, cz = c.z - a.z;
  const area = by * cz - bz * cy;
  if (Math.abs(area) < 1e-10) return Infinity;
  const u = (y * cz - z * cy) / area, v = (z * by - y * bz) / area;
  if (u < 0 || v < 0 || u + v > 1) return Infinity;
  return s * (p.x - a.x - u * (b.x - a.x) - v * (c.x - a.x));
}

/** Probe the full apron and skirt at both palms and each finger. */
export function galleryHands(body: Node, mesh: SkinnedMesh) {
  const { j, hands } = body.userData.motionRig as Body;
  const arms: Node[] = [j.shoulderL, j.shoulderR, j.elbowL, j.elbowR, j.handL, j.handR];
  const { position, skinIndex } = mesh.geometry.attributes;
  const faces = mesh.geometry.index!.array;
  const cloth = (i: number) => position.getY(i) < 1.07 && !arms.includes(mesh.skeleton.bones[skinIndex.getX(i)]);
  const indices: number[] = [];
  for (let k = 0; k < faces.length; k += 3) {
    if (cloth(faces[k]) && cloth(faces[k + 1]) && cloth(faces[k + 2]))
      indices.push(faces[k], faces[k + 1], faces[k + 2]);
  }
  const corners = [...new Set(indices)];
  const points: Vec3[] = [];
  for (const i of corners) points[i] = new Vec3();
  const inverse = new Mat4(), transform = new Mat4();
  const probes = [hands.L, hands.R].flatMap(hand => [
    { joint: hand.vis, radius: 0.025, y: -0.058, side: hand.s, label: 'palm', at: new Vec3() },
    ...[...hand.f, hand.thumb].flatMap((finger, i) => [1, 2].map(k => ({
      joint: finger.j[k], radius: finger.r, y: -finger.len[k], side: hand.s,
      label: (i < 4 ? 'finger ' + i : 'thumb') + (k === 2 ? ' tip' : ' joint'), at: new Vec3(),
    }))),
  ]);
  let nearest = Infinity, where = '', hits = 0;
  const a = new Vec3(), b = new Vec3(), c = new Vec3();
  const face = new Triangle(), closest = new Vec3();
  if (gap(a, b.set(0, 1, 0), c.set(0, 0, 1), new Vec3(-0.02, 0.2, 0.1), 1) >= 0)
    throw Error('Failed to detect a finger inside the apron');
  return {
    sample(pose: ReturnType<SkinnedMesh['poser']>) {
      inverse.copy(body.matrixWorld).invert();
      transform.multiplyMatrices(inverse, mesh.matrixWorld);
      for (const i of corners) pose(i, points[i]).applyMatrix4(transform);
      for (const { at, joint, y } of probes) at.set(0, y, 0).applyMatrix4(joint.matrixWorld).applyMatrix4(inverse);
      for (let k = 0; k < indices.length; k += 3) {
        const a = points[indices[k]], b = points[indices[k + 1]], c = points[indices[k + 2]];
        const lo = Math.min(a.y, b.y, c.y), hi = Math.max(a.y, b.y, c.y);
        if (hi < 0.41) continue;
        const back = Math.min(a.z, b.z, c.z), front = Math.max(a.z, b.z, c.z);
        face.set(a, b, c);
        for (const { at, side, label, radius } of probes) {
          const r = Math.max(0, nearest) + radius;
          if (at.y < lo - r || at.y > hi + r || at.z < back - r || at.z > front + r) continue;
          // A fingertip can graze the top of a pleat before its centre crosses it.
          const near = at.distanceTo(face.closestPointToPoint(at, closest));
          const distance = Math.min(near, gap(a, b, c, at, side)) - radius;
          if (!Number.isFinite(distance)) continue;
          hits++;
          if (distance >= nearest) continue;
          nearest = distance;
          const show = (v: Vec3) => v.toArray().map(n => n.toFixed(3));
          where = (side > 0 ? 'left ' : 'right ') + label + ' at ' + show(body.position)
            + ' hand ' + show(at) + ' cloth ' + show(closest);
        }
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push('Gallery skirt to hand ' + nearest.toFixed(4) + ' m ' + where + ' over ' + hits);
      if (!hits || nearest <= 0) faults.push('Hand through gallery dress');
    },
  };
}
