// A pencil drawing copied from the village board. Time along the pencil
// path determines the ink on the slip, even if a guest first sees it halfway through.
import { Attribute, Geometry, LitMaterial, Vec3, type Node } from '../engine/api/index.ts';
import { part } from '../entities/models/rig';
import type { Resident } from '../data/neighbourTalk';

// Coordinates on the paper in mm. Each row is drawn without lifting the pencil.
const jar = [
  [-17, 37, 17, 37, 13, 20, 34, 6, 36, -9, 22, -33, -22, -33, -36, -9, -34, 6, -13, 20, -17, 37],
  [-30, 2, 30, 2], [31, -6, 16, -17, 0, -6, -16, -17, -31, -6],
];
const apple = [
  [0, 21, 17, 27, 29, 24, 36, 12, 33, -11, 20, -32, 0, -29, -20, -32, -33, -11,
    -36, 12, -29, 24, -17, 27, 0, 21, -4, 38],
  [-1, 27, 10, 39, 28, 40, 17, 30, -1, 27],
];
const comb = [
  [-35, 17, -26, 33, -8, 33, 1, 17, -8, 1, -26, 1, -35, 17],
  [1, 17, 10, 33, 28, 33, 37, 17, 28, 1, 10, 1, 1, 17],
  [-8, 1, 10, 1, 19, -15, 10, -31, -8, -31, -17, -15, -8, 1],
];
const flower = [
  [0, -37, 0, 8, -21, 2, -32, 13, -24, 24, -10, 19, -11, 33, 0, 40,
    11, 33, 10, 19, 24, 24, 32, 13, 21, 2, 0, 8],
  [0, -28, -21, -23, -31, -10, -9, -14, 0, -28, 8, -13, 25, -8, 17, -22, 0, -28],
];
const kitten = [
  [-32, 3, -31, 35, -13, 20, 13, 20, 31, 35, 32, 3, 35, -13, 16, -26, 0, -30,
    -16, -26, -35, -13, -32, 3],
  [-18, 2, -12, 0, -8, 3], [8, 3, 12, 0, 18, 2], [5, -8, 0, -13, -5, -8, 5, -8],
];
const patterns: Record<Resident, number[][]> = {
  bram: jar, ena: flower, fenn: comb, lark: apple, mara: flower, nessa: jar, orrin: apple, pip: kitten,
};

/** Build one ribbon of graphite along the paths, split every millimetre. */
export function noticeSketch(note: Node, id: Resident) {
  const points: Vec3[] = [], counts: number[] = [], vertices: number[] = [];
  for (const path of patterns[id]) {
    for (let i = 0; i < path.length; i += 2) {
      const end = new Vec3(path[i] / 1000 - 0.035, 0.006, path[i + 1] / 1000);
      const prev = points.at(-1);
      if (!prev) {
        points.push(end);
        counts.push(0);
        continue;
      }
      const length = end.distanceTo(prev);
      const dx = (end.z - prev.z) / length * 0.00145, dz = (prev.x - end.x) / length * 0.00145;
      const steps = Math.ceil(length * 1000) + (i ? 0 : 17);
      for (let k = 1; k <= steps; k++) {
        const t = k / steps, p = prev.clone().lerp(end, t);
        if (!i) p.y += 0.011 * Math.sin(t * Math.PI) ** 2;
        else {
          const a = points[points.length - 1];
          for (const [q, s] of [[a, 1], [a, -1], [p, -1], [a, 1], [p, -1], [p, 1]] as const) {
            vertices.push(q.x + s * dx, 0.00645, q.z + s * dz);
          }
        }
        points.push(p);
        counts.push(vertices.length / 3);
      }
    }
  }
  const strip = new Geometry();
  strip.setAttribute('position', new Attribute(new Float32Array(vertices), 3));
  strip.computeVertexNormals();
  const ink = part(strip, new LitMaterial({ color: 0x402925, roughness: 1 }), note);
  ink.castShadow = false;
  const nib = new Vec3();
  function trace(t: number, duration: number, out: Vec3) {
    const f = Math.max(0, Math.min(1, (t - 1.1) / (duration - 2.2))) * (points.length - 1);
    const k = Math.floor(f);
    strip.setDrawRange(0, counts[k]);
    ink.visible = counts[k] > 0;
    return out.copy(nib.lerpVectors(points[k], points[Math.min(k + 1, points.length - 1)], f - k));
  }
  return { ink, nib, trace };
}
