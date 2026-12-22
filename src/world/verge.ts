// Little islands of scree and broad leaves against the curb. A single static mesh, seeded
// separately from the trees and houses, with no collision or per-frame work.
import { Color, DoubleSide, floats, Geometry, LitMaterial, Mesh } from '../engine/api/index.ts';
import type { Spot } from '../data/village';
import { mulberry, TAU } from '../util';
import { pavedAt, solidAt } from './villagePlan';
import { walkedPast } from './solids';

type Point = [number, number, number];

export function verge(runs: readonly { line: Spot[]; out: number }[]): Mesh {
  const random = mulberry(4587);
  const positions: number[] = [], colours: number[] = [];
  const triangle = (a: Point, b: Point, c: Point, colour: Color) => {
    positions.push(...a, ...b, ...c);
    for (const p of [a, b, c]) {
      const light = Math.min(1, 0.48 + p[1] * 4);
      colours.push(colour.r * light, colour.g * light, colour.b * light);
    }
  };
  function stone(x: number, z: number, r: number) {
    const colour = new Color(random() < 0.5 ? 0x92816c : 0x797675);
    const top: Point = [x + r * 0.26, r * (0.5 + random() * 0.5), z];
    const foot = Array.from({ length: 5 }, (_, i): Point => {
      const a = (i + random() * 0.45) * TAU / 5;
      return [x + Math.cos(a) * r, -0.012, z + Math.sin(a) * r * 0.85];
    });
    for (let i = 0; i < foot.length; i++) triangle(foot[(i + 1) % 5], foot[i], top, colour);
  }
  function clump(x: number, z: number) {
    const h = 0.26 + random() * 0.28;
    const bloom = random() < 0.34;
    const base: Point = [x, -0.02, z];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, dx = Math.cos(a), dz = Math.sin(a);
      const height = h * (1 - i * 0.078), w = 0.025 + random() * 0.04, spread = i * 0.046;
      const colour = new Color(random() < 0.5 ? 0x81853c : 0x526438);
      const side = (s: number): Point => [x + dx * spread * 0.42 + dz * s, height * 0.74, z + dz * spread * 0.42 - dx * s];
      const tip: Point = [x + dx * spread, height, z + dz * spread];
      const left = side(-w), right = side(w);
      triangle(base, left, right, colour);
      triangle(left, tip, right, colour);
      if (bloom && i < 3) {
        const [tx, ty, tz] = tip;
        const gold = new Color(0xf2bc56);
        triangle([tx - 0.05, ty, tz], [tx, ty + 0.06, tz], [tx + 0.05, ty, tz], gold);
        triangle([tx, ty, tz - 0.05], [tx, ty + 0.06, tz], [tx, ty, tz + 0.05], gold);
      }
    }
  }
  for (const { line, out } of runs) {
    let next = random() * 4;
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1], dx = line[i][0] - x, dz = line[i][1] - z;
      const len = Math.hypot(dx, dz);
      for (; next < len; next += 1.7 + random() * 5.4) {
        for (let k = 0; k < 4; k++) {
          const along = (next + random() * 0.7) / len, across = out * (0.3 + random() * 0.22) / len;
          const px = x + dx * along - dz * across, pz = z + dz * along + dx * across;
          if (pavedAt(px, pz) || solidAt(px, pz)) continue;
          if (k === 0) clump(px, pz);
          else stone(px, pz, 0.05 + random() * 0.13);
        }
      }
      next -= len;
    }
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(positions, 3));
  geo.setAttribute('color', floats(colours, 3));
  geo.computeVertexNormals();
  const mesh = new Mesh(geo, new LitMaterial({ roughness: 0.93, vertexColors: true, side: DoubleSide }));
  mesh.receiveShadow = true;
  // (leaves a body brushes through: `lab solids` counts them apart from what's walked through)
  mesh.name = 'verge';
  walkedPast(mesh);
  return mesh;
}
