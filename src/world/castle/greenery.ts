// What the royal garden grows (garden.ts lays it out): clipped hedges and topiary, and tufts of leaves, flowers and
// blossom, each of these an instanced mesh for the whole garden (`Planting`), so thousands of them draw as a few calls
// and cost the way in next to nothing.
import {
  CanvasTexture, Color, DoubleSide, InstancedMesh, LitMaterial, mergeGeometries, Mesh, Node, RepeatWrapping, SRGBColorSpace,
  Vec2, Vec3, type Geometry,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { meshOf } from '../../engine/api/shapes/build.ts';
import { seeThrough } from '../../core/seeThrough';
import type { WardSpot } from '../../data/castle';
import { mulberry, TAU } from '../../util';
import { leafClusterTexture } from '../foliage';
import { setInstance } from '../propKit';

/** the clipped leaves' picture: its side (px) and how much hedge it covers (m) */
const CLIPPED = { side: 256, metres: 0.9 };

/** Small leaves lying every way, dark between them, tiling. */
function clippedMap(): CanvasTexture {
  const { side } = CLIPPED;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const g = canvas.getContext('2d')!;
  const rng = mulberry(23);
  g.fillStyle = 'rgb(38,52,24)';
  g.fillRect(0, 0, side, side);
  for (let k = 0; k < 1500; k++) {
    const light = 0.45 + 0.55 * (k / 1500) * (0.6 + 0.4 * rng());
    const x = rng() * side, y = rng() * side, turn = rng() * TAU, long = 5 + rng() * 4;
    g.fillStyle = `rgb(${Math.round((120 + rng() * 40) * light)},${Math.round(168 * light)},${Math.round(76 * light)})`;
    for (const dx of [-side, 0, side]) {
      for (const dy of [-side, 0, side]) {
        if (x + dx < -10 || x + dx > side + 10 || y + dy < -10 || y + dy > side + 10) continue;
        g.beginPath();
        g.ellipse(x + dx, y + dy, long, long * 0.45, turn, 0, TAU);
        g.fill();
      }
    }
  }
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  return map;
}

/** A cluster of open blossom, cut out, for a tree in flower. */
function blossomMap(): CanvasTexture {
  const side = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const g = canvas.getContext('2d')!;
  const rng = mulberry(5);
  for (let k = 0; k < 90; k++) {
    const way = rng() * TAU, out = Math.sqrt(rng()) * side * 0.38, r = side * (0.045 + rng() * 0.02);
    const x = side / 2 + Math.cos(way) * out, y = side / 2 + Math.sin(way) * out;
    const light = 0.62 + 0.38 * (k / 90);
    g.fillStyle = `rgb(${Math.round(255 * light)},${Math.round(250 * light)},${Math.round(250 * light)})`;
    for (let p = 0; p < 5; p++) {
      const turn = (TAU * p) / 5 + k;
      g.beginPath();
      g.ellipse(x + Math.cos(turn) * r * 0.8, y + Math.sin(turn) * r * 0.8, r * 0.75, r * 0.55, turn, 0, TAU);
      g.fill();
    }
    g.fillStyle = `rgb(${Math.round(225 * light)},${Math.round(120 * light)},${Math.round(130 * light)})`;
    g.beginPath();
    g.arc(x, y, r * 0.3, 0, TAU);
    g.fill();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

/** The garden's own materials. */
export function greenMats() {
  const clipped = clippedMap();
  return {
    hedge: seeThrough(new LitMaterial({ map: clipped, color: 0x8fa878, roughness: 0.95 }), 'prop'),
    tuft: seeThrough(new LitMaterial({ map: leafClusterTexture(), alphaTest: 0.5, side: DoubleSide, roughness: 0.85 }), 'prop'),
    /** the tufts again, in white: a blossom tree's crown takes its own colour */
    blossom: seeThrough(new LitMaterial({ map: blossomMap(), alphaTest: 0.5, side: DoubleSide, roughness: 0.85 }), 'prop'),
    petal: seeThrough(new LitMaterial({ color: 0xffffff, side: DoubleSide, roughness: 0.75 }), 'prop'),
  };
}
export type GreenMats = ReturnType<typeof greenMats>;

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
  const ring = shapes.lathe([[r - thick / 2, 0], [r - thick * 0.46, high], [r + thick * 0.46, high], [r + thick / 2, 0]]
    .map(([out, y]) => new Vec2(out, y)), 36);
  return clippedRound(ring.translate(x, 0, z), TAU * r, high * 2 + thick, 0.015);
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
  return mergeGeometries(parts.map((part) => uneven(part, high > 1 ? 0.045 : 0.016).toNonIndexed()))!;
}

/** A clipped tree in a spiral of balls or a cone, `high` (m), its foot at (x, z). */
export function topiary(x: number, z: number, high: number, kind: 'cone' | 'balls'): Geometry {
  const shape = (made: Geometry, r: number, along: number): Geometry =>
    clippedRound(made.translate(x, 0, z), TAU * r, along, 0.02).toNonIndexed();
  if (kind === 'cone') return shape(shapes.cone(high * 0.24, high, 18, 7).translate(0, high / 2, 0), high * 0.15, high);
  return mergeGeometries([[0.2, 0.24], [0.56, 0.185], [0.84, 0.13]].map(([y, r]) =>
    shape(shapes.sphere(high * r, 16, 10).translate(0, high * y, 0), high * r, Math.PI * high * r)))!;
}

/** Every hedge as one mesh a material draws. */
export function clippedMesh(parts: Geometry[], mats: GreenMats): Mesh {
  const mesh = new Mesh(mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!, mats.hedge);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** three crossed sheets of leaves, lit as the ground is */
function tuftShape(): Geometry {
  const sheets = [0, 1, 2].map((k) => shapes.plane(1, 1).rotateX(-0.85).rotateY((k * TAU) / 3 + 0.2));
  const tuft = mergeGeometries(sheets)!;
  const { normal, position } = tuft.attributes;
  const out = new Vec3();
  for (let i = 0; i < normal.count; i++) {
    out.set(position.getX(i), position.getY(i) + 0.7, position.getZ(i)).normalize();
    normal.setXYZ(i, out.x, out.y, out.z);
  }
  return tuft;
}

/** an open flower a metre across, looking up: two rounds of petals, cupped */
function flowerShape(): Geometry {
  const rounds = [[5, 0.5, 0.12, 0], [4, 0.3, 0.24, 0.6]].flatMap(([petals, long, cup, turn]) =>
    Array.from({ length: petals }, (_, k) => {
      const petal = shapes.circle(long / 2, 4).rotateX(-Math.PI / 2).scale(0.95, 1, 1).translate(0, 0, long / 2);
      const { position } = petal.attributes;
      for (let i = 0; i < position.count; i++) position.setY(i, cup * (position.getZ(i) / long) ** 2 + cup * 0.4 * (turn ? 1 : 0));
      return petal.rotateY((TAU * k) / petals + turn);
    }));
  const flower = mergeGeometries(rounds)!;
  flower.computeVertexNormals();
  return flower;
}

/** one thing planted: where, how big, how it's turned and its colour */
interface Planted { at: [number, number, number]; size: number; turn: [number, number, number]; colour: number }

/** What's planted over the whole garden, to be built once it's all in. */
export class Planting {
  private readonly tufts: Planted[] = [];
  private readonly flowers: Planted[] = [];
  private readonly rng: () => number;
  constructor(seed: number) { this.rng = mulberry(seed); }

  tuft(x: number, y: number, z: number, size: number, colour = 0x6d9150): void {
    const { rng } = this;
    this.tufts.push({ at: [x, y, z], size: size * (0.85 + 0.3 * rng()), turn: [(rng() - 0.5) * 0.4, rng() * TAU, (rng() - 0.5) * 0.4], colour });
  }

  /** a flower, its face up, or tipped `tip` (rad) towards `way` */
  flower(x: number, y: number, z: number, size: number, colour: number, tip = 0, way = 0): void {
    const { rng } = this;
    this.flowers.push({ at: [x, y, z], size: size * (0.8 + 0.4 * rng()), colour,
      turn: [Math.cos(way) * tip + (rng() - 0.5) * 0.7, rng() * TAU, -Math.sin(way) * tip + (rng() - 0.5) * 0.7] });
  }

  /** where flowers stand, for what comes to them (butterflies.ts) */
  spots(): readonly (readonly [number, number, number])[] { return this.flowers.map(({ at }) => at); }

  build(parent: Node, mats: GreenMats): void {
    for (const [name, list, geometry, material] of [
      ['leaves', this.tufts, tuftShape(), mats.tuft], ['flowers', this.flowers, flowerShape(), mats.petal],
    ] as const) {
      const mesh = new InstancedMesh(geometry, material, list.length);
      mesh.name = `garden ${name}`;
      const colour = new Color();
      list.forEach(({ at, size, turn, colour: hex }, k) => {
        setInstance(mesh, k, ...at, ...turn, size);
        // (no two quite alike)
        mesh.setColorAt(k, colour.set(hex).multiplyScalar(0.82 + 0.36 * ((k * 0.618) % 1)));
      });
      mesh.receiveShadow = true;
      mesh.castShadow = name === 'leaves';
      mesh.computeBoundingSphere();
      parent.add(mesh);
    }
  }
}
