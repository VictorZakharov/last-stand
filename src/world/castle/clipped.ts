// What the royal garden keeps clipped: its hedges, its cones and stacks of balls, and the dark of a tree's crown. All of it
// wears one picture of leaves lying every way, each with a face of its own to the sun (`clippedMaps`), and is lit unevenly
// over its length and height, or a hedge is a green wall.
import { valueNoise3 } from '../../core/patterns';
import type { WardSpot } from '../../data/castle';
import {
  CanvasTexture, floats, mergeGeometries, Mesh, RepeatWrapping, SRGBColorSpace, Vec2, Vec3, type Geometry,
} from '../../engine/api/index.ts';
import { meshOf } from '../../engine/api/shapes/build.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { boxUVs } from '../rockGeo';
import type { GreenMats } from './greenery';

/** the leaves' picture: its side (px), how much hedge it covers (m), and its leaves, the undermost first: how many, how
 *  long (px) and how light */
const CLIPPED = { side: 512, metres: 1.05 };
const LAYERS = [
  { count: 520, long: 33, light: 0.3 }, { count: 460, long: 36, light: 0.52 }, { count: 330, long: 37, light: 0.8 }, { count: 130, long: 33, light: 1.04 },
];

/** Leaves in layers, dark between them, tiling: their colour, and the way each one's face is turned. */
export function clippedMaps(): { map: CanvasTexture; normalMap: CanvasTexture } {
  const { side } = CLIPPED;
  const [colour, relief] = [0, 1].map(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = side;
    return canvas;
  });
  const g = colour.getContext('2d')!, n = relief.getContext('2d')!;
  const rng = mulberry(23);
  g.fillStyle = 'rgb(17,25,11)';
  g.fillRect(0, 0, side, side);
  n.fillStyle = 'rgb(128,128,255)';
  n.fillRect(0, 0, side, side);
  /** the outline of a leaf from its stalk at 0 to its tip at `long`, one side of its rib or both */
  const outline = (brush: CanvasRenderingContext2D, long: number, wide: number, half: boolean): void => {
    brush.beginPath();
    brush.moveTo(0, 0);
    brush.bezierCurveTo(long * 0.22, -wide, long * 0.72, -wide * 0.9, long, 0);
    if (!half) brush.bezierCurveTo(long * 0.72, wide * 0.9, long * 0.22, wide, 0, 0);
    brush.closePath();
  };
  for (const { count, long: usual, light: layer } of LAYERS) {
    for (let k = 0; k < count; k++) {
      const [x, y, turn] = [rng() * side, rng() * side, rng() * TAU];
      const long = usual * (0.75 + rng() * 0.5), wide = long * (0.42 + rng() * 0.1);
      const light = layer * (0.8 + rng() * 0.36), warm = rng();
      const green = [(104 + warm * 46) * light, (152 + warm * 14) * light, (62 + rng() * 20) * light];
      const ink = (by: number): string => `rgb(${green.map((share) => Math.min(255, Math.round(share * by))).join(',')})`;
      const [tipX, tipY] = [(rng() - 0.5) * 0.8, (rng() - 0.5) * 0.8];
      const up = 1 / Math.hypot(tipX, tipY, 1);
      const face = `rgb(${[tipX * up, tipY * up, up].map((share) => Math.round(127.5 + share * 127.5)).join(',')})`;
      for (const dx of [-side, 0, side]) {
        for (const dy of [-side, 0, side]) {
          if (x + dx < -40 || x + dx > side + 40 || y + dy < -40 || y + dy > side + 40) continue;
          for (const brush of [g, n]) {
            brush.save();
            brush.translate(x + dx, y + dy);
            brush.rotate(turn);
          }
          // (its shade on those under it)
          g.save();
          g.translate(1.5, 2.5);
          outline(g, long * 1.06, wide * 1.25, false);
          g.fillStyle = 'rgba(6,12,3,0.42)';
          g.fill();
          g.restore();
          outline(g, long, wide, false);
          g.fillStyle = ink(0.86);
          g.fill();
          outline(g, long, wide, true);
          g.fillStyle = ink(1.08);
          g.fill();
          g.strokeStyle = ink(1.32);
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(long * 0.92, 0);
          g.stroke();
          outline(n, long, wide, false);
          n.fillStyle = face;
          n.fill();
          for (const brush of [g, n]) brush.restore();
        }
      }
    }
  }
  const map = new CanvasTexture(colour), normalMap = new CanvasTexture(relief);
  for (const one of [map, normalMap]) {
    one.wrapS = one.wrapT = RepeatWrapping;
    one.anisotropy = 8;
  }
  map.colorSpace = SRGBColorSpace;
  return { map, normalMap };
}

/** A geometry's corners pushed about by `by` (m) as leaves would stand, the same wherever two faces meet. */
function uneven(geometry: Geometry, by: number): Geometry {
  const { position } = geometry.attributes;
  const at = new Vec3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    if (at.y < 0.02) continue;
    const wave = (a: number, b: number, c: number): number => Math.sin(at.x * a + at.z * b + at.y * c);
    position.setXYZ(i, at.x + by * wave(5.1, 3.3, 7.7), at.y + by * wave(4.3, 6.1, 1.9), at.z + by * wave(3.7, 5.9, 6.3));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** How light its leaves are over it: dark at the foot where they've died back, new growth yellower at the head and in
 *  patches, `high` (m) from the foot at `from`. */
function sunned(geometry: Geometry, high: number, from = 0): Geometry {
  const { position } = geometry.attributes;
  const tones: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const up = Math.min(1, Math.max(0, (y - from) / high));
    const patch = valueNoise3(x * 0.55, y * 0.7, z * 0.55, 61) - 0.5, near = valueNoise3(x * 2.1, y * 2.3, z * 2.1, 62) - 0.5;
    const light = 0.62 + 0.36 * Math.min(1, up * 2.6) + 0.1 * up ** 4 + 0.34 * patch + 0.22 * near;
    const young = Math.max(0, patch * 0.9 + up ** 4 * 0.16);
    tones.push(light * (1 + young), light * (1 + young * 0.35), light * (1 - young * 0.5));
  }
  geometry.setAttribute('color', floats(tones, 3));
  return geometry;
}

/** A round shape clipped: its picture wrapped as its own is, `about` (m) round it and `along` (m) up it. */
function clippedRound(geometry: Geometry, about: number, along: number, by: number): Geometry {
  const { uv } = geometry.attributes;
  // (whole pictures round it, so it meets itself)
  const across = Math.max(1, Math.round(about / CLIPPED.metres));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * across, (uv.getY(i) * along) / CLIPPED.metres);
  return uneven(geometry, by);
}

/** A ring of low hedge round (x, z). */
export function hedgeRing(x: number, z: number, r: number, high: number, thick: number): Geometry {
  // (up its outside, over and down within: the other way about, its faces look inward and only its far sides are drawn)
  const ring = shapes.lathe([[r + thick / 2, 0], [r + thick * 0.46, high], [r - thick * 0.46, high], [r - thick / 2, 0]]
    .map(([out, y]) => new Vec2(out, y)), 36);
  return sunned(clippedRound(ring.translate(x, 0, z), TAU * r, high * 2 + thick, 0.015), high);
}

/** A clipped hedge along `line` on the ground, round to its start again if `closed`: its two faces, its top and its ends. */
export function hedgeAlong(line: readonly WardSpot[], high: number, thick: number, closed = false): Geometry {
  const count = line.length;
  const rows = Array.from({ length: closed ? count + 1 : count }, (_, k) => {
    const [bx, bz] = line[closed ? (k + count - 1) % count : Math.max(0, k - 1)];
    const [ax, az] = line[closed ? (k + 1) % count : Math.min(count - 1, k + 1)];
    const long = Math.hypot(ax - bx, az - bz) || 1;
    return { x: line[k % count][0], z: line[k % count][1], out: [(az - bz) / long, -(ax - bx) / long] };
  });
  const up = Math.max(1, Math.round(high / 0.45)), half = thick / 2, top = half * 0.86;
  const strip = (across: readonly (readonly [out: number, y: number])[]): Geometry => {
    const positions: number[] = [], uvs: number[] = [], index: number[] = [];
    let along = 0;
    rows.forEach(({ x, z, out }, k) => {
      if (k) along += Math.hypot(x - rows[k - 1].x, z - rows[k - 1].z);
      let round = 0;
      across.forEach(([off, y], i) => {
        if (i) round += Math.hypot(off - across[i - 1][0], y - across[i - 1][1]);
        positions.push(x + out[0] * off, y, z + out[1] * off);
        uvs.push(along / CLIPPED.metres, round / CLIPPED.metres);
        if (!k || !i) return;
        const here = k * across.length + i, before = here - across.length;
        index.push(before - 1, here - 1, before, before, here - 1, here);
      });
    });
    return meshOf(index, positions, positions.map(() => 0), uvs);
  };
  const face = (side: number): (readonly [number, number])[] => Array.from({ length: up + 1 }, (_, i) => {
    const y = side > 0 ? 1 - i / up : i / up;
    return [side * (half + (top - half) * y * y), y * high] as const;
  });
  const parts = [strip(face(-1)), strip([[-top, high], [0, high + 0.02], [top, high]]), strip(face(1))];
  return mergeGeometries(parts.map((part) => sunned(uneven(part, high > 1 ? 0.045 : 0.016), high).toNonIndexed()))!;
}

/** A clipped tree in a spiral of balls or a cone, `high` (m), its foot at (x, z). */
export function topiary(x: number, z: number, high: number, kind: 'cone' | 'balls'): Geometry {
  const shape = (made: Geometry, r: number, along: number, from: number): Geometry =>
    sunned(clippedRound(made.translate(x, 0, z), TAU * r, along, 0.02), along * 0.8, from).toNonIndexed();
  if (kind === 'cone') return shape(shapes.cone(high * 0.24, high, 18, 7).translate(0, high / 2, 0), high * 0.15, high, 0);
  return mergeGeometries([[0.2, 0.24], [0.56, 0.185], [0.84, 0.13]].map(([y, r]) =>
    shape(shapes.sphere(high * r, 16, 10).translate(0, high * y, 0), high * r, Math.PI * high * r, high * (y - r))))!;
}

/** The dark of a tree's crown, under the leaves standing out of it: `lump` in the clipped leaves, `metres` to a picture. */
export function crownDark(lump: Geometry, high: number, from: number, metres = 2.2): Geometry {
  const shape = lump.index ? lump.toNonIndexed() : lump;
  boxUVs(shape);
  const { uv } = shape.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / metres, uv.getY(i) / metres);
  return sunned(shape, high, from);
}

/** Every hedge as one mesh a material draws. */
export function clippedMesh(parts: Geometry[], mats: GreenMats): Mesh {
  const mesh = new Mesh(mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!, mats.hedge);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
