// Crystals: six-sided points broken out of rock, each facet flat and lit on its own, deep at the root and pale at the
// tip; and a hollow lined with them. Their light is read off a ramp of their own (`crystalRamp`) by the uv's v, dim down
// in the cluster and stronger to the tips, so a cluster keeps its form as it glows; across a facet (the uv's u) it's
// bright along the edges and clouded within, as light caught in a stone is.
import { Attribute, CanvasTexture, Geometry, Quat, Vec3, type Vec3Tuple } from '../../../engine/api/index.ts';
import { canvasOf, toTexture } from '../../../core/textures';
import { clamp, mulberry } from '../../../util';
import type { Tone } from './bodyForm';
import { litAt } from './eyes';

export interface Crystal {
  at: Vec3Tuple;
  way: Vec3Tuple;
  long: number;
  /** its radius at its widest (m) */
  r: number;
  /** where along it it's widest, and where its point begins (shares); 0 and 0.62 where it stands in rock */
  foot?: number;
  neck?: number;
}
export interface CrystalLook {
  root: Tone;
  tip: Tone;
  /** its light at the root and at the tip (0 to 1, on the ramp) */
  glow: [number, number];
  seed: number;
  sides?: number;
}

let ramp: CanvasTexture | null = null;

/** The emissive map of crystals: how strongly they glow up it, and a facet's edges and clouds across it. */
export function crystalRamp(): CanvasTexture {
  if (ramp) return ramp;
  const [wide, high] = [128, 128];
  const canvas = canvasOf(wide, high);
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(wide, high);
  const random = mulberry(77);
  const veils = Array.from({ length: 9 }, () => [random(), 1 + Math.floor(random() * 4), random() * 6.3, 0.5 + random()]);
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      const [u, v] = [x / (wide - 1), 1 - y / (high - 1)];
      const edge = Math.exp(-Math.min(u, 1 - u) / 0.035);
      const cloud = veils.reduce((sum, [at, waves, turn, deep]) => (
        sum + deep * Math.exp(-(((u - at + 0.07 * Math.sin(v * waves * 6.3 + turn)) / 0.06) ** 2))
      ), 0) / 4;
      const level = 255 * clamp(v * (0.42 + 0.95 * edge + 0.42 * cloud), 0, 1);
      image.data.set([level, level, level, 255], (y * wide + x) * 4);
    }
  }
  g.putImageData(image, 0, 0);
  return (ramp = toTexture(canvas, false, 1));
}

/** Every crystal of `list` as one geometry, its facets' corners their own. */
export function crystals(list: Crystal[], { root, tip, glow, seed, sides = 6 }: CrystalLook): Geometry {
  const random = mulberry(seed);
  const [positions, normals, colours, uvs]: number[][] = [[], [], [], []];
  /** a facet's three corners, how far up the crystal each is and how far across the facet */
  const face = (points: Vec3[], shares: number[], across: number[]): void => {
    const normal = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
    // (each facet its own depth of colour, as one looks into it)
    const deep = 0.55 + 0.9 * random();
    points.forEach((point, k) => {
      const share = shares[k];
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      colours.push(...root.map((from, axis) => (from + (tip[axis] - from) * share) * deep));
      uvs.push(0.02 + 0.96 * across[k], litAt((glow[0] + (glow[1] - glow[0]) * share) * deep));
    });
  };
  const turn = new Quat();
  for (const { at, way, long, r, foot = 0, neck = 0.62 } of list) {
    turn.setFromUnitVectors(new Vec3(0, 1, 0), new Vec3(...way).normalize());
    const spin = random() * Math.PI;
    const [asideX, asideZ] = [(random() - 0.5) * r * 0.5, (random() - 0.5) * r * 0.5];
    const wide = Array.from({ length: sides }, () => 0.86 + 0.28 * random());
    const cut = Array.from({ length: sides }, () => neck + (random() - 0.5) * 0.12);
    const point = (k: number, up: number, out: number): Vec3 => {
      const angle = spin + (k % sides) / sides * Math.PI * 2;
      return new Vec3(Math.sin(angle) * r * out * wide[k % sides], up * long, Math.cos(angle) * r * out * wide[k % sides])
        .applyQuaternion(turn).add(new Vec3(...at));
    };
    const top = new Vec3(asideX, long, asideZ).applyQuaternion(turn).add(new Vec3(...at));
    const under = new Vec3(...at);
    for (let k = 0; k < sides; k++) {
      const [low, lowNext] = [point(k, foot, foot ? 1 : 0.8), point(k + 1, foot, foot ? 1 : 0.8)];
      const [high, highNext] = [point(k, cut[k], 0.94), point(k + 1, cut[(k + 1) % sides], 0.94)];
      if (foot) face([under, lowNext, low], [0.1, foot * 0.8, foot * 0.8], [0.5, 1, 0]);
      face([low, lowNext, highNext], [foot * 0.8, foot * 0.8, cut[k] * 0.9], [0, 1, 1]);
      face([low, highNext, high], [foot * 0.8, cut[k] * 0.9, cut[k] * 0.9], [0, 1, 0]);
      face([high, highNext, top], [cut[k] * 0.9, cut[k] * 0.9, 1], [0, 1, 0.5]);
    }
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new Attribute(new Float32Array(normals), 3));
  geometry.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array(uvs), 2));
  geometry.setIndex(Array.from({ length: positions.length / 3 }, (_, k) => k));
  return geometry;
}

/** The crystals lining a hollow, a ball's of `half` open towards +z at its middle: rows from its rim to its floor, each
 *  pointing at `to` before it. */
export function lining(half: Vec3Tuple, rows: number, size: number, seed: number): Crystal[] {
  const random = mulberry(seed);
  const list: Crystal[] = [];
  for (let row = 0; row < rows; row++) {
    const down = 0.06 + (row / rows) * 1.32;
    const count = Math.max(3, Math.round((Math.cos(down) * Math.PI * 2 * half[0]) / (size * 0.72)));
    for (let k = 0; k < count; k++) {
      const turn = ((k + random() * 0.6 + (row % 2) * 0.5) / count) * Math.PI * 2;
      const [x, y, z] = [Math.cos(turn) * Math.cos(down), Math.sin(turn) * Math.cos(down), -Math.sin(down)];
      const grown = size * (0.75 + 0.6 * random());
      list.push({
        at: [x * half[0], y * half[1], z * half[2]], way: [-x * 1.2 + (random() - 0.5) * 0.5, -y * 1.2 + (random() - 0.5) * 0.5, -z * 0.7 + 0.12],
        long: grown * 1.5, r: grown * 0.42, neck: 0.42,
      });
    }
  }
  return list;
}
