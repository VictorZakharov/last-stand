// What the royal garden grows (garden.ts lays it out; what it clips is clipped.ts'): flowers and grass, each kind an
// instanced mesh for the whole garden, and leaves laid into plain ones (`Planting`), so thousands of them draw as a few
// calls.
import { seeThrough } from '../../core/seeThrough';
import { GARDEN } from '../../data/castleGarden';
import {
  Attribute, CanvasTexture, Color, DoubleSide, Euler, InstancedMesh, LitMaterial, Mat4, mergeGeometries, Mesh, Node, Quat,
  SRGBColorSpace, Vec3, Geometry,
} from '../../engine/api/index.ts';
import { meshOf } from '../../engine/api/shapes/build.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { leafClusterTexture } from '../foliage';
import { setInstance } from '../propKit';
import { walkedPast } from '../solids';
import { bloomClump, roseHead, type Bloom, type Dye } from './blooms';
import { clippedMaps } from './clipped';
import { turfMat } from './turf';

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
  return {
    hedge: seeThrough(new LitMaterial({ ...clippedMaps(), color: 0xa9bf8c, roughness: 0.9, vertexColors: true }), 'prop'),
    tuft: seeThrough(new LitMaterial({ map: leafClusterTexture(), alphaTest: 0.5, side: DoubleSide, roughness: 0.85, vertexColors: true }), 'prop'),
    /** the tufts again, in white: a blossom tree's crown takes its own colour */
    blossom: seeThrough(new LitMaterial({ map: blossomMap(), alphaTest: 0.5, side: DoubleSide, roughness: 0.85, vertexColors: true }), 'prop'),
    /** the short grass, for `turf` */
    turf: turfMat(),
    petal: seeThrough(new LitMaterial({ color: 0xffffff, side: DoubleSide, roughness: 0.75 }), 'prop'),
    /** blooms.ts's flowers, coloured corner by corner */
    bloom: seeThrough(new LitMaterial({ color: 0xffffff, vertexColors: true, side: DoubleSide, roughness: 0.8 }), 'prop'),
  };
}
export type GreenMats = ReturnType<typeof greenMats>;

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

/** how many blades a clump of grass has */
const BLADES = 11;
/** a metre's clump of grass: blades arching out of one root, long and short, each two bends to its tip */
function grassShape(): Geometry {
  const blades = Array.from({ length: BLADES }, (_, k) => {
    const [lean, high, wide] = [0.12 + ((k * 0.618) % 1) * 0.5, 1 - ((k * 0.382) % 1) * 0.62, 0.034 + (k % 3) * 0.006];
    const at = (share: number): [number, number] => [lean * share * share, high * share * (1 - 0.2 * lean * share)];
    const positions = [0, 0.55].flatMap((share) => {
      const [out, up] = at(share), half = wide * (1 - share * 0.35);
      return [-half, up, out, half, up, out];
    });
    const [out, up] = at(1);
    positions.push(0, up, out);
    const blade = meshOf([0, 1, 2, 1, 3, 2, 2, 3, 4], positions, positions.map((_n, i) => [0, 0.86, 0.5][i % 3]), Array.from({ length: 10 }, () => 0));
    return blade.translate(0, 0, 0.02 + (k % 4) * 0.035).rotateY(k * 2.39996);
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
interface Planted { at: [number, number, number]; size: number; turn: [number, number, number]; colour: number; middle?: readonly [number, number,
  number]; shades?: boolean }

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
function* leavesLaid(list: readonly Planted[], material: LitMaterial): Generator<Mesh> {
  if (!list.length) return;
  const cells = new Map<string, number[]>();
  list.forEach(({ at: [x, , z], shades }, k) => {
    const cell = `${Math.floor(x / LEAVES_CELL)},${Math.floor(z / LEAVES_CELL)}${shades ? ' shades' : ''}`;
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell)!.push(k);
  });
  // Lay each cell directly into its final buffers. Keep one scratch tuft for the crown's winding
  // and normals instead of cloning and merging thousands of short-lived geometries.
  const shape = tuftShape(), sheaf = shape.clone();
  const vertices = shape.attributes.position.count, indices = shape.index!.count;
  const tint = new Color();
  for (const [cell, plants] of cells) {
    const count = plants.length * vertices;
    const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3);
    const colours = new Float32Array(count * 3), uv = new Float32Array(count * 2);
    const index = count > 65535 ? new Uint32Array(plants.length * indices) : new Uint16Array(plants.length * indices);
    plants.forEach((k, slot) => {
      const plant = list[k], base = slot * vertices;
      _placed.compose(_spot.set(...plant.at), _turned.setFromEuler(_angles.set(...plant.turn)), _scaled.setScalar(plant.size));
      sheaf.attributes.position.array.set(shape.attributes.position.array);
      sheaf.attributes.normal.array.set(shape.attributes.normal.array);
      sheaf.index!.array.set(shape.index!.array);
      sheaf.applyMatrix4(_placed);
      if (plant.middle) roundFrom(sheaf, plant.middle);
      positions.set(sheaf.attributes.position.array, base * 3);
      normals.set(sheaf.attributes.normal.array, base * 3);
      uv.set(shape.attributes.uv.array, base * 2);
      ownColour(plant, k, tint);
      for (let i = base * 3; i < (base + vertices) * 3; i += 3) {
        colours[i] = tint.r;
        colours[i + 1] = tint.g;
        colours[i + 2] = tint.b;
      }
      for (let i = 0; i < indices; i++) index[slot * indices + i] = base + sheaf.index!.array[i];
    });
    const geometry = new Geometry();
    geometry.setAttribute('position', new Attribute(positions, 3));
    geometry.setAttribute('normal', new Attribute(normals, 3));
    geometry.setAttribute('uv', new Attribute(uv, 2));
    geometry.setAttribute('color', new Attribute(colours, 3));
    geometry.setIndex(new Attribute(index, 1));
    const mesh = new Mesh(geometry, material);
    mesh.name = 'garden leaves';
    trodden(mesh);
    mesh.receiveShadow = mesh.userData.leafShade = cell.endsWith('shades');
    yield mesh;
  }
}

/** A plant's mesh: nothing keeps a body off it, and the castle's check takes the floor it grows from for open. */
function trodden(mesh: Mesh): void {
  walkedPast(mesh);
  mesh.userData.trodden = true;
}

/** `list`'s plants of one shape, one instanced mesh under `parent`. */
function bed(parent: Node, name: string, list: readonly Planted[], shape: Geometry, material: LitMaterial): void {
  if (!list.length) return;
  const mesh = new InstancedMesh(shape, material, list.length);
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

/** how wide a patch of the garden's flowers is (m) */
const PATCH = 13;
/** `list`'s plants in patches, each an instanced mesh of its own, drawn as `afar` from across the garden (`roomLadder.ts`). */
function patches(parent: Node, name: string, list: readonly Planted[], shape: Geometry, afar: Geometry, material: LitMaterial): void {
  shape.userData.afar = afar;
  const cells = new Map<string, Planted[]>();
  for (const plant of list) {
    const cell = `${Math.floor((plant.at[0] - GARDEN.x) / PATCH)},${Math.floor((plant.at[2] - GARDEN.z) / PATCH)}`;
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell)!.push(plant);
  }
  for (const planted of cells.values()) bed(parent, name, planted, shape, material);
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
    clumps.get(key)!.list.push({ at: [x, y, z], size: size * (0.88 + 0.24 * rng()), colour: 0xffffff, turn: [(rng() - 0.5) * 0.16, rng() * TAU,
      (rng() - 0.5) * 0.16] });
  }

  /** a rose, its face tipped `tip` (rad) from up towards `way` */
  rose(x: number, y: number, z: number, size: number, colour: number, tip = 0, way = 0): void {
    const { rng } = this;
    this.roses.push({ at: [x, y, z], size, colour,
      turn: [Math.cos(way) * tip + (rng() - 0.5) * 0.5, rng() * TAU, -Math.sin(way) * tip + (rng() - 0.5) * 0.5] });
  }

  /** where flowers stand, for what comes to them (butterflies.ts) */
  spots(): readonly (readonly [number, number, number])[] { return [...this.flowers, ...this.roses,
    ...[...this.clumps.values()].flatMap(({ list }) => list.map((one) => ({ at: [one.at[0], one.at[1] + 0.36, one.at[2]] as Planted['at'] })))].map(({ at }) => at); }

  build(parent: Node, mats: GreenMats): void {
    // Individual trees are already one step each.
    for (const _ of this.steps(parent, mats)) { /* finish this tree */ }
  }

  *steps(parent: Node, mats: GreenMats): Generator<void> {
    for (const mesh of leavesLaid(this.tufts, mats.tuft)) {
      parent.add(mesh);
      yield;
    }
    yield;
    if (this.flowers.length) bed(parent, 'flowers', this.flowers, flowerShape(), mats.petal);
    if (this.blades.length) bed(parent, 'grass', this.blades, grassShape(), mats.petal);
    if (this.roses.length) patches(parent, 'roses', this.roses, roseHead(), roseHead(true), mats.bloom);
    let seed = 31;
    for (const { kind, dye, list } of this.clumps.values()) {
      yield;
      patches(parent, kind, list, bloomClump(kind, dye, seed), bloomClump(kind, dye, seed, true), mats.bloom);
      seed++;
    }
  }
}
