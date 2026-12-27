// One forewing and its scalloped hindwing, mirrored on each body. All butterflies share one draw.
import { FLOCK } from '../data/foes/lunaveil.ts';
import { floats, Geometry, type InstancedMesh, type Node } from '../engine/api/index.ts';
import { TAU } from '../util.ts';

export function butterflyWing(): Geometry {
  const points: number[] = [], colors: number[] = [], indices: number[] = [];
  function lobe(cx: number, cz: number, outline: number[][]): void {
    const base = points.length / 3;
    points.push(cx, 0, cz);
    colors.push(0.14, 0.41, 0.06);
    for (const [x, z] of outline) {
      points.push(cx + (x - cx) * 0.74, 0, cz + (z - cz) * 0.74, x, 0, z);
      colors.push(0.38, 1.72, 0.07, 0.03, 0.14, 0.18);
    }
    for (let i = 0; i < outline.length; i++) {
      const a = base + 1 + 2 * i, b = base + 1 + 2 * ((i + 1) % outline.length);
      indices.push(base, a, b, a, a + 1, b, b, a + 1, b + 1);
    }
  }
  lobe(0.19, -0.09, [[0, 0], [0.07, -0.13], [0.24, -0.25], [0.42, -0.28], [0.39, -0.12], [0.31, 0], [0.14, 0.05]]);
  lobe(0.14, 0.12, [[0, 0], [0.22, 0.03], [0.31, 0.1], [0.27, 0.18], [0.21, 0.19], [0.15, 0.31], [0.07, 0.2]]);
  const k = points.length / 3;
  points.push(0, 0, -0.17, 0.041, 0, -0.02, 0, 0, 0.23);
  colors.push(2, 3, 0.5, 1.6, 2, 0.44, 0.4, 0.8, 0.25);
  indices.push(k, k + 1, k + 2);
  const geo = new Geometry();
  geo.setAttribute('position', floats(points, 3));
  geo.setAttribute('color', floats(colors, 3));
  geo.setIndex(indices);
  return geo;
}

// A soft pool with a narrow bright lip at the actual radius. The centre stays translucent under the hero.
export function venomPool(): Geometry {
  const xyz = [0, 0, 0], rgb = [0.08, 0.34, 0.04], faces: number[] = [];
  for (let i = 0; i <= 56; i++) {
    const x = Math.sin(i * TAU / 56), z = Math.cos(i * TAU / 56), k = xyz.length / 3;
    xyz.push(0.86 * x, 0, 0.86 * z, 0.95 * x, 0, 0.95 * z, x, 0, z);
    rgb.push(0.03, 0.13, 0.05, 0.61, 1.8, 0.12, 0, 0, 0);
    if (i) faces.push(0, k - 3, k, k - 3, k - 2, k, k, k - 2, k + 1, k - 2, k - 1, k + 1, k + 1, k - 1, k + 2);
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(xyz, 3));
  geo.setAttribute('color', floats(rgb, 3));
  geo.setIndex(faces);
  return geo;
}

export function flyFlock(wings: InstancedMesh, wing: Node, time: number,
  ox: number, oy: number, oz: number, x: number, y: number, z: number): void {
  const n = wings.count / 2;
  const yaw = Math.atan2(x - ox, z - oz), dx = Math.cos(yaw), dz = Math.sin(yaw);
  const u = Math.min(1, time / FLOCK.flight), arrive = u * u * (3 - 2 * u);
  const fade = Math.min(1, time * 7, 1 - (time - FLOCK.flight - (FLOCK.pulses - 1) * FLOCK.every) / FLOCK.recover);
  for (let i = 0; i < n; i++) {
    const phase = TAU * i / n, angle = phase + time * 2.55;
    const r = (1.45 + 0.4 * Math.sin(3 * phase + 4 * time)) * arrive;
    const wingSide = i % 2 ? 1 : -1;
    const side = (1 - arrive) * wingSide * (1.15 + 0.65 * Math.sin(phase + u * Math.PI));
    wing.position.set(ox + (x - ox) * arrive + r * Math.cos(angle) + side * dx,
      oy + (y - oy) * arrive + 2.15 - 1.08 * arrive + 0.52 * Math.sin(phase * 3 + 4.1 * time) + Math.sin(u * Math.PI),
      oz + (z - oz) * arrive + r * Math.sin(angle) - side * dz);
    const flap = 0.34 + 0.72 * Math.sin(24 * time + i * 2.4);
    const size = (0.89 + 0.13 * Math.cos(phase * 5)) * Math.max(0, fade);
    for (let j = 0; j < 2; j++) {
      const sign = j ? 1 : -1;
      wing.scale.set(size * sign, size, size);
      wing.rotation.set(0, Math.PI - angle, sign * flap);
      wing.updateMatrix();
      wings.setMatrixAt(2 * i + j, wing.matrix);
    }
  }
  wings.instanceMatrix.needsUpdate = true;
}
