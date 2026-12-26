// What the royal garden grows (garden.ts lays it out): clipped hedges and topiary, flowers and grass, each kind an
// instanced mesh for the whole garden, and leaves laid into plain ones (`Planting`), so thousands of them draw as a few
// calls.
import {
  Attribute, CanvasTexture, Color, DoubleSide, Euler, InstancedMesh, LitMaterial, Mat4, mergeGeometries, Mesh, Node, Quat,
  RepeatWrapping, SRGBColorSpace, Vec2, Vec3, type Geometry,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { meshOf } from '../../engine/api/shapes/build.ts';
import { seeThrough } from '../../core/seeThrough';
import type { WardSpot } from '../../data/castle';
import { mulberry, TAU } from '../../util';
import { leafClusterTexture } from '../foliage';
import { setInstance } from '../propKit';
import { walkedPast } from '../solids';
import { bloomClump, roseHead, type Bloom, type Dye } from './blooms';

/** the clipped leaves' picture: its side (px) and how much hedge it covers (m) */
const CLIPPED = { side: 512, metres: 0.9, leaves: 5200 };

/** Small leaves lying every way, dark between them, tiling. */
function clippedMap(): CanvasTexture {
  const { side } = CLIPPED;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const g = canvas.getContext('2d')!;
  const rng = mulberry(23);
  g.fillStyle = 'rgb(38,52,24)';
  g.fillRect(0, 0, side, side);
  for (let k = 0; k < CLIPPED.leaves; k++) {
    const light = 0.4 + 0.6 * (k / CLIPPED.leaves) * (0.6 + 0.4 * rng());
    const x = rng() * side, y = rng() * side, turn = rng() * TAU, long = 6 + rng() * 5;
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

/** how many flowers a cluster of blossom has */
const BLOOMS = 30;
/** A cluster of open blossom, cut out, for a tree in flower. */
function blossomMap(): CanvasTexture {
  const side = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const g = canvas.getContext('2d')!;
  const rng = mulberry(5);
  // (few enough that the sky shows between them, the under ones in the upper ones' shade: packed to a solid patch, each
  // card read as a scrap of paper)
  for (let k = 0; k < BLOOMS; k++) {
    const way = k * 2.39996 + rng() * 0.5, out = Math.sqrt((k + 0.5) / BLOOMS) * side * 0.4, r = side * (0.058 + rng() * 0.02);
    const x = side / 2 + Math.cos(way) * out, y = side / 2 + Math.sin(way) * out;
    const light = 0.62 + 0.38 * rng();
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
    tuft: seeThrough(new LitMaterial({ map: leafClusterTexture(), alphaTest: 0.5, side: DoubleSide, roughness: 0.85, vertexColors: true }), 'prop'),
    /** the tufts again, in white: a blossom tree's crown takes its own colour */
    blossom: seeThrough(new LitMaterial({ map: blossomMap(), alphaTest: 0.5, side: DoubleSide, roughness: 0.85, vertexColors: true }), 'prop'),
    petal: seeThrough(new LitMaterial({ color: 0xffffff, side: DoubleSide, roughness: 0.75 }), 'prop'),
    /** blooms.ts's flowers, coloured corner by corner */
    bloom: seeThrough(new LitMaterial({ color: 0xffffff, vertexColors: true, side: DoubleSide, roughness: 0.8 }), 'prop'),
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
  // (up its outside, over and down within: the other way about, its faces look inward and only its far sides are drawn)
  const ring = shapes.lathe([[r + thick / 2, 0], [r + thick * 0.46, high], [r - thick * 0.46, high], [r - thick / 2, 0]]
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

/** a metre's clump of grass: five blades arching out of one root, each two bends to its tip */
function grassShape(): Geometry {
  const blades = Array.from({ length: 6 }, (_, k) => {
    const [lean, high, wide] = [0.2 + (k % 3) * 0.17, 1 - (k % 4) * 0.13, 0.065];
    const at = (share: number): [number, number] => [lean * share * share, high * share * (1 - 0.2 * lean * share)];
    const positions = [0, 0.55].flatMap((share) => {
      const [out, up] = at(share), half = wide * (1 - share * 0.35);
      return [-half, up, out, half, up, out];
    });
    const [out, up] = at(1);
    positions.push(0, up, out);
    const blade = meshOf([0, 1, 2, 1, 3, 2, 2, 3, 4], positions, positions.map((_n, i) => [0, 0.86, 0.5][i % 3]), Array.from({ length: 10 }, () => 0));
    return blade.translate(0, 0, 0.04).rotateY((TAU * k) / 6 + (k % 2) * 0.4);
  });
  return mergeGeometries(blades)!;
}

/** an open flower a metre across, looking up: five broad round petals, cupped, and three small ones over its heart */
function flowerShape(): Geometry {
  const positions: number[] = [], index: number[] = [];
  /** how far out each point of a petal is, how far across, and how high it's cupped, by shares */
  const ROUND = [[0.02, 0, 0], [0.55, -0.62, 0.3], [0.88, -0.42, 0.85], [1, 0, 0.75], [0.88, 0.42, 0.85], [0.55, 0.62, 0.3]];
  for (const [petals, long, cup, turn] of [[5, 0.5, 0.13, 0], [3, 0.24, 0.2, 0.5]]) {
    for (let k = 0; k < petals; k++) {
      const start = positions.length / 3, [s, c] = [Math.sin((TAU * k) / petals + turn), Math.cos((TAU * k) / petals + turn)];
      for (const [out, across, up] of ROUND) positions.push((s * out + c * across) * long, up * cup + (turn ? 0.03 : 0), (c * out - s * across) * long);
      for (let n = 1; n < 5; n++) index.push(start, start + n + 1, start + n);
    }
  }
  const flower = meshOf(index, positions, positions.map(() => 0), Array.from({ length: (positions.length / 3) * 2 }, () => 0));
  flower.computeVertexNormals();
  return flower;
}

/** one thing planted: where, how big, how it's turned and its colour */
interface Planted { at: [number, number, number]; size: number; turn: [number, number, number]; colour: number; middle?: readonly [number, number, number]; shades?: boolean }

const _placed = new Mat4(), _turned = new Quat(), _angles = new Euler(), _spot = new Vec3(), _scaled = new Vec3();

/** The colour of the `k`th of a kind, no two quite alike. */
function ownColour({ colour }: Planted, k: number, into: Color): Color {
  return into.set(colour).multiplyScalar(0.82 + 0.36 * ((k * 0.618) % 1));
}

/** A sheaf's normals turned away from the middle of the crown it's in: turned every way, each card had a light of its
 *  own, and a crown of them read as crumpled paper. */
function roundFrom(sheaf: Geometry, [x, y, z]: readonly [number, number, number]): void {
  const { normal, position } = sheaf.attributes;
  const away = new Vec3(), across = new Vec3(), down = new Vec3();
  // (and each card's face turned outward: seen from behind it takes the light of its other side, and stood out brown)
  const { index } = sheaf;
  for (let i = 0; index && i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    away.fromBufferAttribute(position, a);
    across.fromBufferAttribute(position, b).sub(away);
    down.fromBufferAttribute(position, c).sub(away);
    away.set(away.x - x, away.y - y, away.z - z);
    if (across.cross(down).dot(away) >= 0) continue;
    index.setX(i + 1, c);
    index.setX(i + 2, b);
  }
  for (let i = 0; i < normal.count; i++) {
    away.set(position.getX(i) - x, position.getY(i) - y, position.getZ(i) - z).normalize();
    normal.setXYZ(i, away.x, away.y, away.z);
  }
}

/** how wide the squares are that leaves are laid as one mesh in (m) */
const LEAVES_CELL = 6.5;

/**
 * Leaves as plain meshes, one to a square of ground, which join the place's still parts as it's merged. As instances
 * the engine culled each of the ward's 21,000 on its own every frame, some 5 ms of it, for six triangles apiece. Those
 * of a crown dapple the ground under it, the rest cast nothing: what they grow on does.
 */
function leavesLaid(list: readonly Planted[], material: LitMaterial): Mesh[] {
  const cells = new Map<string, Geometry[]>();
  const shape = tuftShape();
  const tint = new Color();
  list.forEach((plant, k) => {
    const [x, y, z] = plant.at;
    _placed.compose(_spot.set(x, y, z), _turned.setFromEuler(_angles.set(...plant.turn)), _scaled.setScalar(plant.size));
    const sheaf = shape.clone().applyMatrix4(_placed);
    const { count } = sheaf.attributes.position;
    if (plant.middle) roundFrom(sheaf, plant.middle);
    ownColour(plant, k, tint);
    const colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colours.set([tint.r, tint.g, tint.b], i * 3);
    sheaf.setAttribute('color', new Attribute(colours, 3));
    const cell = `${Math.floor(x / LEAVES_CELL)},${Math.floor(z / LEAVES_CELL)}${plant.shades ? ' shades' : ''}`;
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell)!.push(sheaf);
  });
  return [...cells].map(([cell, sheaves]) => {
    const mesh = new Mesh(mergeGeometries(sheaves)!, material);
    mesh.name = 'garden leaves';
    trodden(mesh);
    // (never baked, which would cast each card whole: the engine cuts its leaves out as it casts them)
    mesh.receiveShadow = mesh.userData.leafShade = cell.endsWith('shades');
    return mesh;
  });
}

/** A plant's mesh: nothing keeps a body off it, and the castle's check takes the floor it grows from for open. */
function trodden(mesh: Mesh): void {
  walkedPast(mesh);
  mesh.userData.trodden = true;
}

/** What's planted over the whole garden, to be built once it's all in. */
export class Planting {
  private readonly tufts: Planted[] = [];
  private readonly flowers: Planted[] = [];
  private readonly blades: Planted[] = [];
  private readonly roses: Planted[] = [];
  private readonly clumps = new Map<string, { kind: Bloom; dye: Dye; list: Planted[] }>();
  private readonly rng: () => number;
  constructor(seed: number) { this.rng = mulberry(seed); }

  tuft(x: number, y: number, z: number, size: number, colour = 0x6d9150, shades = false): void {
    const { rng } = this;
    this.tufts.push({ at: [x, y, z], size: size * (0.85 + 0.3 * rng()), turn: [(rng() - 0.5) * 0.4, rng() * TAU, (rng() - 0.5) * 0.4], colour, shades });
  }

  /** a sheaf of leaves or blossom turned any way, for the thick of a crown: lit as part of it with the crown's `middle`,
   *  and dappling the ground with its shade unless what it grows on does (`shades`) */
  sheaf(x: number, y: number, z: number, size: number, colour: number, middle?: Planted['middle'], shades = true): void {
    const { rng } = this;
    this.tufts.push({ at: [x, y, z], size: size * (0.8 + 0.4 * rng()), turn: [rng() * TAU, rng() * TAU, rng() * TAU], colour, middle, shades });
  }

  /** a clump of grass `size` high, its root at (x, y, z) */
  grass(x: number, y: number, z: number, size: number, colour: number): void {
    const { rng } = this;
    this.blades.push({ at: [x, y, z], size: size * (0.8 + 0.4 * rng()), turn: [(rng() - 0.5) * 0.3, rng() * TAU, (rng() - 0.5) * 0.3], colour });
  }

  /** a flower, its face up, or tipped `tip` (rad) towards `way` */
  flower(x: number, y: number, z: number, size: number, colour: number, tip = 0, way = 0): void {
    const { rng } = this;
    this.flowers.push({ at: [x, y, z], size: size * (0.8 + 0.4 * rng()), colour,
      turn: [Math.cos(way) * tip + (rng() - 0.5) * 0.7, rng() * TAU, -Math.sin(way) * tip + (rng() - 0.5) * 0.7] });
  }

  /** a clump of a kind of flower in a bed, its root at (x, y, z), `size` times its own */
  clump(kind: Bloom, dye: Dye, x: number, y: number, z: number, size = 1): void {
    const { rng, clumps } = this;
    // (three ways of standing to each kind)
    const key = `${kind} ${dye.lip} ${Math.floor(rng() * 3)}`;
    if (!clumps.has(key)) clumps.set(key, { kind, dye, list: [] });
    clumps.get(key)!.list.push({ at: [x, y, z], size: size * (0.88 + 0.24 * rng()), colour: 0xffffff, turn: [(rng() - 0.5) * 0.16, rng() * TAU, (rng() - 0.5) * 0.16] });
  }

  /** a rose, its face tipped `tip` (rad) from up towards `way` */
  rose(x: number, y: number, z: number, size: number, colour: number, tip = 0, way = 0): void {
    const { rng } = this;
    this.roses.push({ at: [x, y, z], size, colour,
      turn: [Math.cos(way) * tip + (rng() - 0.5) * 0.5, rng() * TAU, -Math.sin(way) * tip + (rng() - 0.5) * 0.5] });
  }

  /** where flowers stand, for what comes to them (butterflies.ts) */
  spots(): readonly (readonly [number, number, number])[] { return [...this.flowers, ...this.roses, ...[...this.clumps.values()].flatMap(({ list }) => list.map((one) => ({ at: [one.at[0], one.at[1] + 0.36, one.at[2]] as Planted['at'] })))].map(({ at }) => at); }

  build(parent: Node, mats: GreenMats): void {
    for (const mesh of leavesLaid(this.tufts, mats.tuft)) parent.add(mesh);
    for (const [name, list, geometry, material] of [
      ['flowers', this.flowers, flowerShape(), mats.petal],
      ['roses', this.roses, roseHead(), mats.bloom], ['grass', this.blades, grassShape(), mats.petal],
      ...[...this.clumps.values()].map(({ kind, dye, list }, k) => [kind, list, bloomClump(kind, dye, 31 + k), mats.bloom] as const),
    ] as const) {
      if (!list.length) continue;
      const mesh = new InstancedMesh(geometry, material, list.length);
      mesh.name = `garden ${name}`;
      trodden(mesh);
      const colour = new Color();
      list.forEach((plant, k) => {
        setInstance(mesh, k, ...plant.at, ...plant.turn, plant.size);
        mesh.setColorAt(k, ownColour(plant, k, colour));
      });
      mesh.computeBoundingSphere();
      parent.add(mesh);
    }
  }
}
