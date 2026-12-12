// Glacial Nova. Each instance erupts as a pair of slanted crystals, their blue roots
// below the ground. Five faces on the spire, four on the broken shard, 27 triangles total.
import { floats, Geometry } from '../engine/api/index.ts';
import { TAU } from '../util';

export function iceCluster(): Geometry {
  const points: number[] = [], colours: number[] = [], index: number[] = [];
  function shard(n: number, radius: number, height: number, lean: number, start: number) {
    const base = points.length / 3;
    for (let i = 0; i < n; i++) {
      const a = TAU * i / n + start, x = Math.sin(a), z = Math.cos(a);
      const r = radius * (1 + 0.12 * Math.sin(3 * a));
      points.push(x * r, -0.18, z * r);
      colours.push(0.05, 0.16, 0.46);
      // Each face meets the tip at a different height. The narrow facet catches the light.
      points.push(x * r * 0.68 + lean * 0.72, height * (0.71 + 0.14 * x - 0.065 * z), z * r * 0.65);
      const light = i % 2 ? 0.68 : 1;
      colours.push(0.44 * light, 0.9 * light, 1.3 * light);
      const p = base + i * 2, q = base + ((i + 1) % n) * 2;
      index.push(p, q, p + 1, q, q + 1, p + 1, p + 1, q + 1, base + 2 * n);
    }
    points.push(lean, height, -radius * 0.35);
    colours.push(1.8, 1.55, 1.25);
  }
  shard(5, 0.225, 1.62, -0.14, 0.27);
  shard(4, 0.15, 0.84, 0.38, 0.8);
  const g = new Geometry();
  g.setAttribute('position', floats(points, 3));
  g.setAttribute('color', floats(colours, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
