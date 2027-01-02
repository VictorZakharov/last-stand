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
  type Euler, Quat, UnsignedByteType, type Vec3,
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
const EDGE_SHARES = new Float64Array(256);

/** The cells, as they're filled: each the lowest solid's height over it, a byte of `SOLID_RANGE`. */
class SolidCells {
  readonly side: number;
  readonly bytes: Uint8Array;
  private readonly invCell = 1 / SOLID_CELL;
  private readonly toByte = OPEN / SOLID_RANGE;
  private readonly grownHas: Uint8Array | null;
  private readonly grownN: number;
  private readonly grownInvCell: number;

  /** `grown`: optional grass-near occupancy grid (null = rasterize everywhere, e.g. in worker patch). */
  constructor(readonly half: number, grown: { has: Uint8Array; n: number; cell: number } | null) {
    this.side = Math.round((half * 2) / SOLID_CELL);
    this.bytes = new Uint8Array(this.side * this.side).fill(OPEN);
    this.grownHas = grown ? grown.has : null;
    this.grownN = grown ? grown.n : 0;
    this.grownInvCell = grown ? 1 / grown.cell : 0;
  }

  /** Whether any grass reaches over the box (x0, z0)..(x1, z1) (none on the paving, the terrace, a house). */
  grows(x0: number, z0: number, x1: number, z1: number): boolean {
    const has = this.grownHas;
    if (!has) return true;
    const n = this.grownN, inv = this.grownInvCell, half = this.half;
    let r0 = Math.floor((z0 + half) * inv); if (r0 < 0) r0 = 0; else if (r0 >= n) r0 = n - 1;
    let r1 = Math.floor((z1 + half) * inv); if (r1 < 0) r1 = 0; else if (r1 >= n) r1 = n - 1;
    let c0 = Math.floor((x0 + half) * inv); if (c0 < 0) c0 = 0; else if (c0 >= n) c0 = n - 1;
    let c1 = Math.floor((x1 + half) * inv); if (c1 < 0) c1 = 0; else if (c1 >= n) c1 = n - 1;
    for (let row = r0; row <= r1; row++) {
      const rOff = row * n;
      for (let col = c0; col <= c1; col++) if (has[rOff + col]) return true;
    }
    return false;
  }

  /** A solid at height `y` (m) over (x, z): kept if it's lower than what the cell has. */
  meet(x: number, z: number, y: number): void {
    if (y >= SOLID_RANGE) return;
    const col = Math.floor((x + this.half) * this.invCell);
    const row = Math.floor((z + this.half) * this.invCell);
    if (col < 0 || row < 0 || col >= this.side || row >= this.side) return;
    const byte = y <= 0 ? 0 : Math.min(OPEN - 1, Math.round(y * this.toByte));
    const at = row * this.side + col;
    if (byte < this.bytes[at]) this.bytes[at] = byte;
  }

  /** The edge from `(ax, ay, az)` to `(bx, by, bz)` over every cell it crosses, at its lowest within that cell. */
  edge(ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
    if ((ay < by ? ay : by) >= SOLID_RANGE || (ay > by ? ay : by) < 0) return;
    const half = this.half, invCell = this.invCell, side = this.side, bytes = this.bytes, toByte = this.toByte;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const minX = ax < bx ? ax : bx, maxX = ax > bx ? ax : bx;
    const minZ = az < bz ? az : bz, maxZ = az > bz ? az : bz;
    const xLow = Math.ceil((minX + half) * invCell), xHigh = Math.floor((maxX + half) * invCell);
    const zLow = Math.ceil((minZ + half) * invCell), zHigh = Math.floor((maxZ + half) * invCell);
    if (xLow > xHigh && zLow > zHigh) {
      const lowest = dy > 0 ? ay : by;
      if (lowest >= SOLID_RANGE) return;
      const col = Math.floor(((ax + bx) * 0.5 + half) * invCell);
      const row = Math.floor(((az + bz) * 0.5 + half) * invCell);
      if (col < 0 || row < 0 || col >= side || row >= side) return;
      const byte = lowest <= 0 ? 0 : Math.min(OPEN - 1, Math.round(lowest * toByte));
      const at = row * side + col;
      if (byte < bytes[at]) bytes[at] = byte;
      return;
    }
    const shares = EDGE_SHARES;
    let n = 2;
    shares[0] = 0;
    shares[1] = 1;
    if (dx !== 0 && xLow <= xHigh) {
      const invDx = 1 / dx;
      for (let k = xLow; k <= xHigh && n < 256; k++) shares[n++] = (k * SOLID_CELL - half - ax) * invDx;
    }
    if (dz !== 0 && zLow <= zHigh) {
      const invDz = 1 / dz;
      for (let k = zLow; k <= zHigh && n < 256; k++) shares[n++] = (k * SOLID_CELL - half - az) * invDz;
    }
    for (let i = 1; i < n; i++) {
      const v = shares[i];
      let j = i - 1;
      while (j >= 0 && shares[j] > v) { shares[j + 1] = shares[j]; j--; }
      shares[j + 1] = v;
    }
    for (let k = 1; k < n; k++) {
      const t0 = shares[k - 1], t1 = shares[k];
      const lowest = ay + dy * (dy > 0 ? t0 : t1);
      if (lowest >= SOLID_RANGE) continue;
      const mid = (t0 + t1) * 0.5;
      const col = Math.floor((ax + dx * mid + half) * invCell);
      const row = Math.floor((az + dz * mid + half) * invCell);
      if (col < 0 || row < 0 || col >= side || row >= side) continue;
      const byte = lowest <= 0 ? 0 : Math.min(OPEN - 1, Math.round(lowest * toByte));
      const at = row * side + col;
      if (byte < bytes[at]) bytes[at] = byte;
    }
  }

  /** A solid at height `y` (m) over the cell at (`col`, `row`). */
  meetCell(col: number, row: number, y: number): void {
    if (col < 0 || row < 0 || col >= this.side || row >= this.side) return;
    const byte = y <= 0 ? 0 : Math.min(OPEN - 1, Math.round(y * this.toByte));
    const at = row * this.side + col;
    if (byte < this.bytes[at]) this.bytes[at] = byte;
  }

  /** The line the triangle (a, b, c) meets the ground along, where it goes into it. */
  foot(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number): void {
    const ab = (ay < 0) !== (by < 0);
    const bc = (by < 0) !== (cy < 0);
    const ca = (cy < 0) !== (ay < 0);
    if (!ab && !bc && !ca) return;
    let e0x = 0, e0z = 0, e1x = 0, e1z = 0, ends = 0;
    if (ab) {
      const t = ay / (ay - by);
      e0x = ax + (bx - ax) * t; e0z = az + (bz - az) * t; ends = 1;
    }
    if (bc) {
      const t = by / (by - cy);
      const x = bx + (cx - bx) * t, z = bz + (cz - bz) * t;
      if (ends === 0) { e0x = x; e0z = z; } else { e1x = x; e1z = z; }
      ends++;
    }
    if (ca && ends < 2) {
      const t = cy / (cy - ay);
      const x = cx + (ax - cx) * t, z = cz + (az - cz) * t;
      if (ends === 0) { e0x = x; e0z = z; } else { e1x = x; e1z = z; }
      ends++;
    }
    if (ends === 2) this.edge(e0x, 0, e0z, e1x, 0, e1z);
  }

  /** The triangle (a, b, c) over every cell it covers, at its lowest there. */
  triangle(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number): void {
    const minY = ay < by ? (ay < cy ? ay : cy) : (by < cy ? by : cy);
    const maxY = ay > by ? (ay > cy ? ay : cy) : (by > cy ? by : cy);
    if (minY >= SOLID_RANGE || maxY < 0) return;
    const minX = ax < bx ? (ax < cx ? ax : cx) : (bx < cx ? bx : cx);
    const maxX = ax > bx ? (ax > cx ? ax : cx) : (bx > cx ? bx : cx);
    const minZ = az < bz ? (az < cz ? az : cz) : (bz < cz ? bz : cz);
    const maxZ = az > bz ? (az > cz ? az : cz) : (bz > cz ? bz : cz);
    if (!this.grows(minX, minZ, maxX, maxZ)) return;
    this.edge(ax, ay, az, bx, by, bz);
    this.edge(bx, by, bz, cx, cy, cz);
    this.edge(cx, cy, cz, ax, ay, az);
    if (minY < 0 && maxY >= 0) this.foot(ax, ay, az, bx, by, bz, cx, cy, cz);
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 1e-9) return;
    const half = this.half, invCell = this.invCell, invArea = 1 / area;
    const row0 = Math.ceil((minZ + half) * invCell);
    const row1 = Math.floor((maxZ + half) * invCell);
    const col0 = Math.ceil((minX + half) * invCell);
    const col1 = Math.floor((maxX + half) * invCell);
    if (row0 > row1 || col0 > col1) return;
    for (let row = row0; row <= row1; row++) {
      const z = row * SOLID_CELL - half;
      const czZ = cz - z, bzZ = bz - z, azZ = az - z;
      for (let col = col0; col <= col1; col++) {
        const x = col * SOLID_CELL - half;
        const u = ((bx - x) * czZ - (cx - x) * bzZ) * invArea;
        if (u < 0) continue;
        const v = ((cx - x) * azZ - (ax - x) * czZ) * invArea;
        if (v < 0 || u + v > 1) continue;
        const y = ay * u + by * v + cy * (1 - u - v);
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

/** A stone moved aside when the ruins open can rest on the grass in a second place.
 *  The meadow is built only once, so include both poses without moving the stone. */
const secondPlace = new WeakMap<Mesh, Mat4>();
export function alsoOnGrass(mesh: Mesh, at: Vec3, turn: Euler): void {
  secondPlace.set(mesh, new Mat4().compose(at, new Quat().setFromEuler(turn), mesh.scale));
}

function meetSecondPlace(cells: SolidCells, mesh: Mesh, placed: Mat4): void {
  const local = secondPlace.get(mesh);
  if (local && mesh.parent) meetMesh(cells, mesh.geometry, placed.multiplyMatrices(mesh.parent.matrixWorld, local));
}

/** `mesh`'s triangles placed by `matrix`, met by `cells`. Computes world Y first so tall trunks/walls skip 66% of
 *  the matrix multiplies for triangles outside the sampled range. Grass needs clearance over local
 *  terrain, including the riverbed. Rain collects at absolute world heights, even on a hillside. */
export function meetMesh(cells: Pick<SolidCells, 'triangle'>, geometry: Geometry, matrix: Mat4,
  ceiling = SOLID_RANGE + HILL.high, space: 'land' | 'world' = 'land'): void {
  const floor = space === 'land' ? RIVER.bed : 0;
  const position = geometry.attributes.position;
  const pArr = position.array;
  const index = geometry.index;
  const iArr = index ? index.array : null;
  const count = iArr ? iArr.length : position.count;
  const m = matrix.elements;
  const m0 = m[0], m1 = m[1], m2 = m[2];
  const m4 = m[4], m5 = m[5], m6 = m[6];
  const m8 = m[8], m9 = m[9], m10 = m[10];
  const m12 = m[12], m13 = m[13], m14 = m[14];
  for (let i = 0; i + 2 < count; i += 3) {
    const i0 = (iArr ? iArr[i] : i) * 3;
    const i1 = (iArr ? iArr[i + 1] : i + 1) * 3;
    const i2 = (iArr ? iArr[i + 2] : i + 2) * 3;
    const x0 = pArr[i0], y0 = pArr[i0 + 1], z0 = pArr[i0 + 2];
    const ay = m1 * x0 + m5 * y0 + m9 * z0 + m13;
    const x1 = pArr[i1], y1 = pArr[i1 + 1], z1 = pArr[i1 + 2];
    const by = m1 * x1 + m5 * y1 + m9 * z1 + m13;
    const x2 = pArr[i2], y2 = pArr[i2 + 1], z2 = pArr[i2 + 2];
    const cy = m1 * x2 + m5 * y2 + m9 * z2 + m13;
    if ((ay >= ceiling && by >= ceiling && cy >= ceiling) || (ay < floor && by < floor && cy < floor)) continue;
    const ax = m0 * x0 + m4 * y0 + m8 * z0 + m12, az = m2 * x0 + m6 * y0 + m10 * z0 + m14;
    const bx = m0 * x1 + m4 * y1 + m8 * z1 + m12, bz = m2 * x1 + m6 * y1 + m10 * z1 + m14;
    const cx = m0 * x2 + m4 * y2 + m8 * z2 + m12, cz = m2 * x2 + m6 * y2 + m10 * z2 + m14;
    if (space === 'world') cells.triangle(ax, ay, az, bx, by, bz, cx, cy, cz);
    else cells.triangle(ax, ay - landHeight(ax, az), az, bx, by - landHeight(bx, bz), bz, cx, cy - landHeight(cx, cz), cz);
  }
}

/** Compact cropped height-grid patch rasterized off-thread for a subtree (e.g. `ruins`, `yard`). */
export interface SolidsPatch {
  half: number;
  side: number;
  col0: number;
  row0: number;
  cols: number;
  rows: number;
  bytes: Uint8Array;
}

/** Rasterize every solid mesh under `root` into a compact `SolidsPatch` covering `root`'s world XZ bounds (worker-safe). */
export function rasterizeSubtree(root: Node, half: number): SolidsPatch {
  const cells = new SolidCells(half, null);
  const box = new Box3();
  const placed = new Mat4();
  const instance = new Mat4();
  root.updateMatrixWorld(true);
  const stack: Node[] = [root];
  while (stack.length) {
    const object = stack.pop()!;
    if (!object.visible) continue;
    const mesh = object as Mesh;
    if (mesh.isMesh && mesh.geometry.attributes.position && solid(mesh)) {
      meetSecondPlace(cells, mesh, placed);
      for (const geometry of shapesOf(mesh)) {
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        const instanced = mesh as InstancedMesh;
        const count = instanced.isInstancedMesh ? instanced.count : 1;
        for (let i = 0; i < count; i++) {
          placed.copy(mesh.matrixWorld);
          if (instanced.isInstancedMesh) placed.multiply(instanced.getMatrixAt(i, instance) as unknown as Mat4);
          box.copy(geometry.boundingBox!).applyMatrix4(placed);
          if (box.min.y < SOLID_RANGE + HILL.high && box.max.y >= RIVER.bed) meetMesh(cells, geometry, placed);
        }
      }
    }
    const kids = object.children;
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
  }
  const side = cells.side;
  const raw = cells.bytes;
  let minCol = side, maxCol = -1, minRow = side, maxRow = -1;
  for (let row = 0; row < side; row++) {
    const rOff = row * side;
    for (let col = 0; col < side; col++) {
      if (raw[rOff + col] !== OPEN) {
        if (col < minCol) minCol = col;
        if (col > maxCol) maxCol = col;
        if (row < minRow) minRow = row;
        if (row > maxRow) maxRow = row;
      }
    }
  }
  if (maxCol < minCol) return { half, side, col0: 0, row0: 0, cols: 0, rows: 0, bytes: new Uint8Array(0) };
  const cols = maxCol - minCol + 1;
  const rows = maxRow - minRow + 1;
  const cropped = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const srcOff = (minRow + r) * side + minCol;
    cropped.set(raw.subarray(srcOff, srcOff + cols), r * cols);
  }
  return { half, side, col0: minCol, row0: minRow, cols, rows, bytes: cropped };
}

/** `solidsOver` in time-sliced steps (~12 ms per slice) so village boot never blocks the loading screen. */
export function* solidsOverSteps(root: Node, ground: ReadonlySet<Node>, mask: MeadowMask): Generator<void, DataTexture, undefined> {
  const grown = mask.grassCells(GRASS_NEAR.cell, GRASS_NEAR.margin);
  const cells = new SolidCells(mask.half, grown);
  const box = new Box3();
  const placed = new Mat4();
  const instance = new Mat4();
  root.updateMatrixWorld(true);
  const stack: Node[] = [root];
  let sliceBegan = perfClock.now();
  while (stack.length) {
    const object = stack.pop()!;
    if (ground.has(object) || !object.visible) continue;
    // Subtrees already rasterized in a worker carry their compact height patch and skip per-triangle traversal.
    const patch = object.userData.solidsPatch as SolidsPatch | undefined;
    if (patch && patch.side === cells.side && patch.half === cells.half) {
      const dst = cells.bytes, src = patch.bytes, side = cells.side;
      for (let r = 0; r < patch.rows; r++) {
        const dOff = (patch.row0 + r) * side + patch.col0;
        const sOff = r * patch.cols;
        for (let c = 0; c < patch.cols; c++) {
          const v = src[sOff + c];
          if (v < dst[dOff + c]) dst[dOff + c] = v;
        }
      }
      continue;
    }
    const mesh = object as Mesh;
    if (mesh.isMesh && mesh.geometry.attributes.position && solid(mesh)) {
      meetSecondPlace(cells, mesh, placed);
      // (a tree's trunk in both its shapes, grown and simple: a level switches them live)
      for (const geometry of shapesOf(mesh)) {
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        const instanced = mesh as InstancedMesh;
        const count = instanced.isInstancedMesh ? instanced.count : 1;
        for (let i = 0; i < count; i++) {
          placed.copy(mesh.matrixWorld);
          if (instanced.isInstancedMesh) placed.multiply(instanced.getMatrixAt(i, instance) as unknown as Mat4);
          box.copy(geometry.boundingBox!).applyMatrix4(placed);
          if (box.min.y < SOLID_RANGE + HILL.high && box.max.y >= RIVER.bed && cells.grows(box.min.x, box.min.z, box.max.x, box.max.z)) {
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
