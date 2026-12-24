// What stands on the meadow, as its grass meets it: over each 12.5 cm cell of the meadow's square, the lowest solid
// above the ground there (m), read once at build from every mesh built but the ground (its triangles laid over the
// cells: their faces' and their edges', so an upright face's foot counts as much as a log's underside). Each blade is
// held under it (`bladeLook` in engine/looks/meadow.ts): one rooted under a log lies under it,
// one beside a post grows up beside it, and one leaning into a post is bent down where it meets it. From play,
// "grass grows through logs" and the lamps' feet; cleared round each prop by hand, the grass stood back from them, as
// grass in life doesn't ("let grass be closer to props, like real life. Just not going through them"). What's built
// later is met the same way, with nothing to add for it.
//
// Its size: one byte a cell, 768 x 768 over the village's 96 m, 576 KB on the GPU and as much in memory while it's
// built, read by every grass ring's vertices (nearest, no mipmaps). Nothing is kept across visits.
import {
  Box3, ClampToEdgeWrapping, DataTexture, Geometry, InstancedMesh, Mat4, Mesh, NearestFilter, Node, RedFormat,
  UnsignedByteType, Vec3,
} from '../engine/api/index.ts';
import { perfClock } from '../core/perfClock';
import { shapesOf } from './simpleTrees';
import type { MeadowMask } from './meadow';
import { HILL, RIVER, landHeight } from './villageLand';

/** a cell's size (m), and the heights a solid is read over (m: from the ground to past the tallest blade's top) */
export const SOLID_CELL = 0.125;
export const SOLID_RANGE = 1.5;
/** the least room a blade needs under a solid (m): with less, none grows there, and any part of one reaching in under
 *  a lower solid narrows to nothing. Pressed flat to the ground under a seat log instead, its blades lay a hair over
 *  the ground and fought it for the depth, a flickering green patch under the log (from review, "z fighting under
 *  log") */
export const BLADE_ROOM = 0.1;
/** where any grass grows, read from the mask in cells of `cell` m, each grown by `margin` (a blade leans that far) */
const GRASS_NEAR = { cell: 0.5, margin: 1 };
/** a cell with nothing solid over it within `SOLID_RANGE` */
const OPEN = 255;

/** scratch array reused by `SolidCells.edge` so walking tens of thousands of triangles allocates nothing */
const EDGE_SHARES: number[] = [];
/** scratch triangle corners reused by `meetMesh` */
const CORNER_A = new Vec3(), CORNER_B = new Vec3(), CORNER_C = new Vec3();
/** scratch: the two ends of the line a triangle meets the ground along (`SolidCells.foot`) */
const FOOT_ENDS = [new Vec3(), new Vec3()];

/** The cells, as they're filled: each the lowest solid's height over it, a byte of `SOLID_RANGE`. */
class SolidCells {
  readonly side: number;
  readonly bytes: Uint8Array;

  /** `grows`: whether any grass reaches over the box (x0, z0)..(x1, z1) (none on the paving, the terrace, a house) */
  constructor(readonly half: number, private readonly grows: (x0: number, z0: number, x1: number, z1: number) => boolean) {
    this.side = Math.round((half * 2) / SOLID_CELL);
    this.bytes = new Uint8Array(this.side * this.side).fill(OPEN);
  }

  /** A solid at height `y` (m) over (x, z): kept if it's lower than what the cell has. */
  meet(x: number, z: number, y: number): void {
    if (y >= SOLID_RANGE) return;
    this.meetCell(Math.floor((x + this.half) / SOLID_CELL), Math.floor((z + this.half) / SOLID_CELL), y);
  }

  /** The edge from `a` to `b` over every cell it crosses, at its lowest within that cell (met every so far along it, a
   *  slanted trunk's edge crossing a cell's corner for less than the step left a blade through its bark). */
  edge(a: Vec3, b: Vec3): void {
    if (Math.min(a.y, b.y) >= SOLID_RANGE || Math.max(a.y, b.y) < 0) return;
    const shares = EDGE_SHARES;
    shares.length = 2;
    shares[0] = 0;
    shares[1] = 1;
    const half = this.half;
    const dx = b.x - a.x;
    if (dx !== 0) {
      const low = Math.ceil((Math.min(a.x, b.x) + half) / SOLID_CELL);
      const high = Math.floor((Math.max(a.x, b.x) + half) / SOLID_CELL);
      for (let k = low; k <= high; k++) shares.push((k * SOLID_CELL - half - a.x) / dx);
    }
    const dz = b.z - a.z;
    if (dz !== 0) {
      const low = Math.ceil((Math.min(a.z, b.z) + half) / SOLID_CELL);
      const high = Math.floor((Math.max(a.z, b.z) + half) / SOLID_CELL);
      for (let k = low; k <= high; k++) shares.push((k * SOLID_CELL - half - a.z) / dz);
    }
    // Insertion sort: edges typically cross 0–6 grid lines, avoiding Array.prototype.sort comparator overhead.
    for (let i = 1; i < shares.length; i++) {
      const v = shares[i];
      let j = i - 1;
      while (j >= 0 && shares[j] > v) { shares[j + 1] = shares[j]; j--; }
      shares[j + 1] = v;
    }
    const dy = b.y - a.y;
    for (let k = 1; k < shares.length; k++) {
      const t0 = shares[k - 1];
      const t1 = shares[k];
      const mid = (t0 + t1) * 0.5;
      const lowest = a.y + dy * (dy > 0 ? t0 : t1);
      this.meet(a.x + dx * mid, a.z + dz * mid, lowest);
    }
  }

  /** A solid at height `y` (m) over the cell at (`col`, `row`). */
  meetCell(col: number, row: number, y: number): void {
    if (col < 0 || row < 0 || col >= this.side || row >= this.side) return;
    const byte = Math.min(OPEN - 1, Math.round((Math.max(0, y) / SOLID_RANGE) * OPEN));
    const at = row * this.side + col;
    if (byte < this.bytes[at]) this.bytes[at] = byte;
  }

  /** The line the triangle (a, b, c) meets the ground along, where it goes into it: a wall's foot, whose own edge lies
   *  under the ground and is met by none. A wall stood at 0 has its foot a hair under it once it's turned and placed,
   *  and the cells between its corners had only where it leaned over their next border: the shrine's side wall in the
   *  ruins, 0.32 m up over a foot on the ground, blades up through it. */
  foot(a: Vec3, b: Vec3, c: Vec3): void {
    let ends = 0;
    for (let k = 0; k < 3; k++) {
      const from = k === 0 ? a : k === 1 ? b : c, to = k === 0 ? b : k === 1 ? c : a;
      if (from.y < 0 === to.y < 0) continue;
      FOOT_ENDS[ends++].lerpVectors(from, to, from.y / (from.y - to.y)).y = 0;
    }
    if (ends === 2) this.edge(FOOT_ENDS[0], FOOT_ENDS[1]);
  }

  /** The triangle (a, b, c) over every cell it covers, at its lowest there: a plane's lowest over a cell is at a corner
   *  of what of it the cell holds, so its edges (each in every cell it crosses), its foot on the ground and the cells'
   *  corners inside it. */
  triangle(a: Vec3, b: Vec3, c: Vec3): void {
    if (Math.min(a.y, b.y, c.y) >= SOLID_RANGE || Math.max(a.y, b.y, c.y) < 0) return;
    if (!this.grows(Math.min(a.x, b.x, c.x), Math.min(a.z, b.z, c.z), Math.max(a.x, b.x, c.x), Math.max(a.z, b.z, c.z))) return;
    this.edge(a, b);
    this.edge(b, c);
    this.edge(c, a);
    this.foot(a, b, c);
    const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    // (seen edge on from above: its edges are all it covers)
    if (Math.abs(area) < 1e-9) return;
    const half = this.half;
    const row0 = Math.ceil((Math.min(a.z, b.z, c.z) + half) / SOLID_CELL);
    const row1 = Math.floor((Math.max(a.z, b.z, c.z) + half) / SOLID_CELL);
    const col0 = Math.ceil((Math.min(a.x, b.x, c.x) + half) / SOLID_CELL);
    const col1 = Math.floor((Math.max(a.x, b.x, c.x) + half) / SOLID_CELL);
    for (let row = row0; row <= row1; row++) {
      const z = row * SOLID_CELL - half;
      for (let col = col0; col <= col1; col++) {
        const x = col * SOLID_CELL - this.half;
        const u = ((b.x - x) * (c.z - z) - (c.x - x) * (b.z - z)) / area;
        const v = ((c.x - x) * (a.z - z) - (a.x - x) * (c.z - z)) / area;
        const w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        const y = a.y * u + b.y * v + c.y * w;
        if (y >= SOLID_RANGE) continue;
        this.meetCell(col - 1, row - 1, y);
        this.meetCell(col, row - 1, y);
        this.meetCell(col - 1, row, y);
        this.meetCell(col, row, y);
      }
    }
  }
}

/** Whether `mesh` is solid to the grass: shown, its colour and depth drawn whole (not a fire's flames, water, a glow,
 *  a ghost's twin or leaf cards cut out by their picture). Not by `transparent`: what thins as it hides him (`seeThrough`)
 *  blends but stands solid, the seat logs among it, and left out by it they stood out of the map, blades up through their
 *  tops (from review, "Not fixed"). */
export function solid(mesh: Mesh): boolean {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return materials.every((m) => m.depthWrite && m.colorWrite && m.visible && m.alphaTest === 0);
}

/** `mesh`'s triangles placed by `matrix`, met by `cells`. */
function meetMesh(cells: SolidCells, geometry: Geometry, matrix: Mat4): void {
  const position = geometry.attributes.position;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  for (let i = 0; i + 2 < count; i += 3) {
    CORNER_A.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
    CORNER_B.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1).applyMatrix4(matrix);
    CORNER_C.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2).applyMatrix4(matrix);
    for (const at of [CORNER_A, CORNER_B, CORNER_C]) at.y -= landHeight(at.x, at.z);
    cells.triangle(CORNER_A, CORNER_B, CORNER_C);
  }
}

/** `solidsOver` in time-sliced steps (~12 ms per slice) so village boot never blocks the loading screen. */
export function* solidsOverSteps(root: Node, ground: ReadonlySet<Node>, mask: MeadowMask): Generator<void, DataTexture, undefined> {
  const grown = mask.grassCells(GRASS_NEAR.cell, GRASS_NEAR.margin);
  const at = (v: number): number => Math.max(0, Math.min(grown.n - 1, Math.floor((v + mask.half) / grown.cell)));
  const grows = (x0: number, z0: number, x1: number, z1: number): boolean => {
    for (let row = at(z0); row <= at(z1); row++) {
      for (let col = at(x0); col <= at(x1); col++) if (grown.has[row * grown.n + col]) return true;
    }
    return false;
  };
  const cells = new SolidCells(mask.half, grows);
  const box = new Box3();
  const placed = new Mat4();
  const instance = new Mat4();
  root.updateMatrixWorld(true);
  const stack: Node[] = [root];
  let sliceBegan = perfClock.now();
  while (stack.length) {
    const object = stack.pop()!;
    if (ground.has(object) || !object.visible) continue;
    const mesh = object as Mesh;
    if (mesh.isMesh && mesh.geometry.attributes.position && solid(mesh)) {
      // (a tree's trunk in both its shapes, grown and simple: a level switches them live)
      for (const geometry of shapesOf(mesh)) {
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        const instanced = mesh as InstancedMesh;
        const count = instanced.isInstancedMesh ? instanced.count : 1;
        for (let i = 0; i < count; i++) {
          placed.copy(mesh.matrixWorld);
          if (instanced.isInstancedMesh) placed.multiply(instanced.getMatrixAt(i, instance) as unknown as Mat4);
          box.copy(geometry.boundingBox!).applyMatrix4(placed);
          if (box.min.y < SOLID_RANGE + HILL.high && box.max.y >= RIVER.bed && grows(box.min.x, box.min.z, box.max.x, box.max.z)) {
            meetMesh(cells, geometry, placed);
            if (perfClock.now() - sliceBegan >= 12) {
              yield;
              sliceBegan = perfClock.now();
            }
          }
        }
      }
    }
    const kids = object.children;
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
  }
  const texture = new DataTexture(cells.bytes, cells.side, cells.side, RedFormat, UnsignedByteType);
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/**
 * The lowest solid over each cell of `mask`'s square (-half..half m on x and z) as a texture a byte a cell
 * (`SOLID_RANGE` at 1, rows running with z), from every mesh under `root` but those under `ground` (what the grass
 * grows on), its instances each where they stand, where any grass grows near.
 */
export function solidsOver(root: Node, ground: ReadonlySet<Node>, mask: MeadowMask): DataTexture {
  const gen = solidsOverSteps(root, ground, mask);
  for (;;) {
    const step = gen.next();
    if (step.done) return step.value;
  }
}
