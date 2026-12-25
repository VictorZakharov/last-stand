// Loose stones set down on what's under them, as a heap is laid (round 23, Kenneth: "some rocks seem floaty"): each
// piece dropped straight down, or raised out, till the highest point under its foot meets it, lowest piece first, each
// one laid becoming ground for the next. Laid by a height worked out from its own size (the ruins' fallen stones at
// half their smaller side whatever way they were turned, the rubble's slabs stacked by a step a slab), a stone turned
// onto its side hung 10 to 20 cm over the court, and a slab hung over the stones it was meant to lie on.
import { Attribute, BackSide, Geometry, boundsOf, DoubleSide, type Box3, type Material, Mesh, type Node, Vec3 } from '../../engine/api/index.ts';

/** a piece's foot: its points within this of its lowest (m), at most `FOOT_POINTS` of them, and how far over a point a
 *  ray down starts (m: under what overhangs it, over what it's sunk into) */
const FOOT = 0.04, FOOT_POINTS = 24, OVER = 0.6;

/** Cached world-space AABB for one ground mesh, checked in O(1) before baking its triangles. */
interface GroundBounds {
  minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number;
  mat: Float32Array;
  geometry: Mesh['geometry'];
}

const boundsCache = new WeakMap<Mesh, GroundBounds>();

function groundBoundsOf(mesh: Mesh): GroundBounds {
  const mat = mesh.matrixWorld.elements;
  const geo = mesh.geometry;
  const prev = boundsCache.get(mesh);
  if (prev && prev.geometry === geo && sameMat(prev.mat, mat)) return prev;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const bx0 = bb.min.x, by0 = bb.min.y, bz0 = bb.min.z;
  const bx1 = bb.max.x, by1 = bb.max.y, bz1 = bb.max.z;
  const m0 = mat[0], m1 = mat[1], m2 = mat[2];
  const m4 = mat[4], m5 = mat[5], m6 = mat[6];
  const m8 = mat[8], m9 = mat[9], m10 = mat[10];
  const m12 = mat[12], m13 = mat[13], m14 = mat[14];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let c = 0; c < 8; c++) {
    const x = (c & 1) ? bx1 : bx0;
    const y = (c & 2) ? by1 : by0;
    const z = (c & 4) ? bz1 : bz0;
    const wx = m0 * x + m4 * y + m8 * z + m12;
    const wy = m1 * x + m5 * y + m9 * z + m13;
    const wz = m2 * x + m6 * y + m10 * z + m14;
    if (wx < minX) minX = wx; if (wx > maxX) maxX = wx;
    if (wy < minY) minY = wy; if (wy > maxY) maxY = wy;
    if (wz < minZ) minZ = wz; if (wz > maxZ) maxZ = wz;
  }
  const b: GroundBounds = { minX, maxX, minY, maxY, minZ, maxZ, mat: new Float32Array(mat), geometry: geo };
  boundsCache.set(mesh, b);
  return b;
}

/** Baked world-space vertical-ray triangles + XZ/Y bounding box for one ground mesh, reused across all foot rays. */
interface BakedGround {
  minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number;
  /** 12 floats per triangle: ax, ay, az, e1x, e1y, e1z, e2x, e2y, e2z, invDet, minX.. (packed 10 floats: ax,ay,az, e1x,e1y,e1z, e2x,e2y,e2z, invDet) */
  tris: Float32Array;
  triCount: number;
  /** world matrix snapshot (16 floats) to detect any transform change automatically */
  mat: Float32Array;
  geometry: Mesh['geometry'];
  side: number;
}

const groundCache = new WeakMap<Mesh, BakedGround>();

function sameMat(a: Float32Array, b: readonly number[]): boolean {
  for (let i = 0; i < 16; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** World-space triangles for downward `(0, -1, 0)` rays against `mesh`, cached by geometry + world matrix. */
function bakedGroundOf(mesh: Mesh): BakedGround {
  const mat = mesh.matrixWorld.elements;
  const side = Array.isArray(mesh.material) ? 0 : (mesh.material as Material).side;
  const prev = groundCache.get(mesh);
  if (prev && prev.geometry === mesh.geometry && prev.side === side && sameMat(prev.mat, mat)) return prev;

  const geo = mesh.geometry;
  const pos = geo.attributes.position.array;
  const idx = geo.index ? geo.index.array : null;
  const start = geo.drawRange.start;
  const total = idx ? idx.length : geo.attributes.position.count;
  const end = Math.min(total, start + geo.drawRange.count);
  const m0 = mat[0], m1 = mat[1], m2 = mat[2];
  const m4 = mat[4], m5 = mat[5], m6 = mat[6];
  const m8 = mat[8], m9 = mat[9], m10 = mat[10];
  const m12 = mat[12], m13 = mat[13], m14 = mat[14];
  const flipSide = mesh.matrixWorld.determinant() < 0;
  const wantSide = side === DoubleSide ? 2 : (flipSide ? (side === BackSide ? 0 : 1) : (side === BackSide ? 1 : 0));

  const maxTris = Math.max(0, ((end - start) / 3) | 0);
  const tris = new Float32Array(maxTris * 10);
  let triCount = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;

  for (let i = start; i + 2 < end; i += 3) {
    const i0 = (idx ? idx[i] : i) * 3;
    const i1 = (idx ? idx[i + 1] : i + 1) * 3;
    const i2 = (idx ? idx[i + 2] : i + 2) * 3;
    const x0 = pos[i0], y0 = pos[i0 + 1], z0 = pos[i0 + 2];
    const x1 = pos[i1], y1 = pos[i1 + 1], z1 = pos[i1 + 2];
    const x2 = pos[i2], y2 = pos[i2 + 1], z2 = pos[i2 + 2];
    const ax = m0 * x0 + m4 * y0 + m8 * z0 + m12;
    const ay = m1 * x0 + m5 * y0 + m9 * z0 + m13;
    const az = m2 * x0 + m6 * y0 + m10 * z0 + m14;
    const bx = m0 * x1 + m4 * y1 + m8 * z1 + m12;
    const by = m1 * x1 + m5 * y1 + m9 * z1 + m13;
    const bz = m2 * x1 + m6 * y1 + m10 * z1 + m14;
    const cx = m0 * x2 + m4 * y2 + m8 * z2 + m12;
    const cy = m1 * x2 + m5 * y2 + m9 * z2 + m13;
    const cz = m2 * x2 + m6 * y2 + m10 * z2 + m14;
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    // Normal.y = e1z * e2x - e1x * e2z; positive faces +Y (hit by downward ray on FrontSide).
    const det = e1z * e2x - e1x * e2z;
    if (wantSide === 0 ? det <= 1e-12 : wantSide === 1 ? det >= -1e-12 : Math.abs(det) <= 1e-12) continue;
    if (ax < minX) minX = ax; if (ax > maxX) maxX = ax;
    if (bx < minX) minX = bx; if (bx > maxX) maxX = bx;
    if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
    if (ay < minY) minY = ay; if (ay > maxY) maxY = ay;
    if (by < minY) minY = by; if (by > maxY) maxY = by;
    if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
    if (az < minZ) minZ = az; if (az > maxZ) maxZ = az;
    if (bz < minZ) minZ = bz; if (bz > maxZ) maxZ = bz;
    if (cz < minZ) minZ = cz; if (cz > maxZ) maxZ = cz;
    const o = triCount * 10;
    tris[o] = ax; tris[o + 1] = ay; tris[o + 2] = az;
    tris[o + 3] = e1x; tris[o + 4] = e1y; tris[o + 5] = e1z;
    tris[o + 6] = e2x; tris[o + 7] = e2y; tris[o + 8] = e2z;
    tris[o + 9] = 1 / det;
    triCount++;
  }
  const baked: BakedGround = {
    minX, maxX, minY, maxY, minZ, maxZ,
    tris: triCount === maxTris ? tris : tris.subarray(0, triCount * 10),
    triCount,
    mat: new Float32Array(mat),
    geometry: geo,
    side,
  };
  groundCache.set(mesh, baked);
  return baked;
}

/** Whether `object` is a solid surface a stone may lie on: a plain mesh, opaque, not grass or a tree. */
export function isSolid(object: Node): object is Mesh {
  const mesh = object as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || Array.isArray(mesh.material)) return false;
  if (mesh.userData.grass || mesh.userData.tree || mesh.userData.noSettle) return false;
  const material = mesh.material as Material;
  return !material.transparent && material.depthWrite;
}

/** a mesh of more triangles than this is cut to those over the area before rays are sent at it */
const CUT_OVER = 3000;

/** The triangles of `mesh` over `area` seen from above, as a mesh of the world's (a ray straight down in `area` meets
 *  the same as on the whole). The village's land is one mesh of the hills and the river's banks round it: met whole by
 *  every ray under every stone, the ruins took twice as long to lay as on flat ground (`npm run stalls -- --scenario
 *  boot --cpu-slowdown 4 --js`, 10.2 s of the walls' step to main's 4.7). */
function cutTo(mesh: Mesh, area: Box3): Mesh {
  const { position } = mesh.geometry.attributes, { index } = mesh.geometry;
  const seen = new Float32Array(position.count * 3), p = new Vec3();
  for (let i = 0; i < position.count; i++) p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray(seen, i * 3);
  const kept: number[] = [], corners = index ? index.count : position.count;
  for (let i = 0; i < corners; i += 3) {
    const a = (index ? index.getX(i) : i) * 3, b = (index ? index.getX(i + 1) : i + 1) * 3, c = (index ? index.getX(i + 2) : i + 2) * 3;
    if (Math.max(seen[a], seen[b], seen[c]) < area.min.x || Math.min(seen[a], seen[b], seen[c]) > area.max.x) continue;
    if (Math.max(seen[a + 2], seen[b + 2], seen[c + 2]) < area.min.z || Math.min(seen[a + 2], seen[b + 2], seen[c + 2]) > area.max.z) continue;
    for (const at of [a, b, c]) kept.push(seen[at], seen[at + 1], seen[at + 2]);
  }
  return new Mesh(new Geometry().setAttribute('position', new Attribute(new Float32Array(kept), 3)), mesh.material);
}

/** The solids under `place` whose boxes reach into `area` (the world's), but `leave`'s; of a big one, what lies over or
 *  under `area` alone, so a ray that isn't straight down needs an area as wide as it goes. */
export function solidsIn(place: Node, area: Box3, leave: ReadonlySet<Node>): Mesh[] {
  const found: Mesh[] = [];
  place.updateWorldMatrix(true, true);
  place.traverse((object) => {
    if (leave.has(object) || !isSolid(object) || !object.visible) return;
    const box = boundsOf(object);
    if (!box.intersectsBox(area)) return;
    const { index, attributes } = object.geometry;
    found.push((index ?? attributes.position).count > CUT_OVER * 3 ? cutTo(object, area) : object);
  });
  return found;
}

/** Flat scratch arrays for `footOf` / `gapUnder` to avoid allocating per-vertex Vec3 objects. */
let _wx = new Float64Array(1024);
let _wy = new Float64Array(1024);
let _wz = new Float64Array(1024);
let _footIdx = new Int32Array(1024);

function ensureScratch(n: number): void {
  if (n <= _wx.length) return;
  let cap = _wx.length;
  while (cap < n) cap <<= 1;
  _wx = new Float64Array(cap);
  _wy = new Float64Array(cap);
  _wz = new Float64Array(cap);
  _footIdx = new Int32Array(cap);
}

/** Extract `piece`'s foot points into `_wx/_wy/_wz/_footIdx`, returning foot count and lowest Y. */
function footFlat(piece: Mesh): { count: number; lowest: number } {
  piece.updateWorldMatrix(true, false);
  const pos = piece.geometry.attributes.position;
  const arr = pos.array;
  const n = pos.count;
  ensureScratch(n);
  const m = piece.matrixWorld.elements;
  const m0 = m[0], m1 = m[1], m2 = m[2];
  const m4 = m[4], m5 = m[5], m6 = m[6];
  const m8 = m[8], m9 = m[9], m10 = m[10];
  const m12 = m[12], m13 = m[13], m14 = m[14];
  let lowest = Infinity;
  for (let i = 0; i < n; i++) {
    const b = i * 3;
    const x = arr[b], y = arr[b + 1], z = arr[b + 2];
    const wx = m0 * x + m4 * y + m8 * z + m12;
    const wy = m1 * x + m5 * y + m9 * z + m13;
    const wz = m2 * x + m6 * y + m10 * z + m14;
    _wx[i] = wx; _wy[i] = wy; _wz[i] = wz;
    if (wy < lowest) lowest = wy;
  }
  const cutoff = lowest + FOOT;
  let fCount = 0;
  for (let i = 0; i < n; i++) {
    if (_wy[i] <= cutoff) _footIdx[fCount++] = i;
  }
  const every = Math.max(1, Math.floor(fCount / FOOT_POINTS));
  if (every > 1) {
    let write = 0;
    for (let i = 0; i < fCount; i += every) _footIdx[write++] = _footIdx[i];
    fCount = write;
  }
  return { count: fCount, lowest };
}

/** A piece's foot: up to `FOOT_POINTS` of its points (the world's) within `FOOT` of its lowest. */
export function footOf(piece: Mesh): Vec3[] {
  const { count } = footFlat(piece);
  const out = new Array<Vec3>(count);
  for (let i = 0; i < count; i++) {
    const k = _footIdx[i];
    out[i] = new Vec3(_wx[k], _wy[k], _wz[k]);
  }
  return out;
}

/** How far `piece`'s foot stands over what's under it (m: its least gap; under 0 sunk in), or null over nothing. */
export function gapUnder(piece: Mesh, grounds: readonly Mesh[]): number | null {
  const { count } = footFlat(piece);
  if (count === 0 || grounds.length === 0) return null;
  // Compute XZ bounds of all foot points once to reject distant ground meshes in O(1).
  let fMinX = Infinity, fMaxX = -Infinity, fMinZ = Infinity, fMaxZ = -Infinity, fMaxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const k = _footIdx[i];
    const x = _wx[k], y = _wy[k], z = _wz[k];
    if (x < fMinX) fMinX = x; if (x > fMaxX) fMaxX = x;
    if (z < fMinZ) fMinZ = z; if (z > fMaxZ) fMaxZ = z;
    if (y > fMaxY) fMaxY = y;
  }
  const fromMaxY = fMaxY + OVER;
  const active: BakedGround[] = [];
  for (let g = 0; g < grounds.length; g++) {
    const gm = grounds[g];
    // Reject non-overlapping ground meshes via O(1) world AABB BEFORE baking their triangles.
    const gb = groundBoundsOf(gm);
    if (gb.maxX < fMinX || gb.minX > fMaxX || gb.maxZ < fMinZ || gb.minZ > fMaxZ || gb.minY > fromMaxY) continue;
    const baked = bakedGroundOf(gm);
    if (baked.triCount === 0) continue;
    if (baked.maxX < fMinX || baked.minX > fMaxX || baked.maxZ < fMinZ || baked.minZ > fMaxZ || baked.minY > fromMaxY) continue;
    active.push(baked);
  }
  if (active.length === 0) return null;

  let least: number | null = null;
  for (let i = 0; i < count; i++) {
    const k = _footIdx[i];
    const px = _wx[k], py = _wy[k], pz = _wz[k];
    const rayTop = py + OVER;
    let bestY = -Infinity;
    for (let g = 0; g < active.length; g++) {
      const b = active[g];
      if (px < b.minX || px > b.maxX || pz < b.minZ || pz > b.maxZ || b.maxY <= bestY || b.minY > rayTop) continue;
      const tris = b.tris;
      const len = b.triCount * 10;
      for (let o = 0; o < len; o += 10) {
        const dx = px - tris[o], dz = pz - tris[o + 2];
        const e1x = tris[o + 3], e1z = tris[o + 5];
        const e2x = tris[o + 6], e2z = tris[o + 8];
        const inv = tris[o + 9];
        // Solve dx = u*e1x + v*e2x, dz = u*e1z + v*e2z where det = e1z*e2x - e1x*e2z.
        const u = (dz * e2x - dx * e2z) * inv;
        if (u < -1e-7 || u > 1 + 1e-7) continue;
        const v = (e1z * dx - e1x * dz) * inv;
        if (v < -1e-7 || u + v > 1 + 1e-7) continue;
        const hitY = tris[o + 1] + u * tris[o + 4] + v * tris[o + 7];
        if (hitY <= rayTop && hitY > bestY) bestY = hitY;
      }
    }
    if (bestY > -Infinity) {
      const gap = py - bestY;
      if (least === null || gap < least) least = gap;
    }
  }
  return least;
}

/** Each of `pieces` set down onto `grounds` (and the pieces laid before it), lowest first, yielding per piece so boot's
 *  "Raising the walls" keeps painting. Each piece's parent is level (turned about the upright alone), so its place's
 *  height is the world's less its parent's. */
export function* settleOntoSteps(pieces: readonly Mesh[], grounds: readonly Mesh[]): Generator<void, void, undefined> {
  const laid = [...grounds];
  const ordered = pieces.map((piece) => ({ piece, low: footFlat(piece).lowest })).sort((a, b) => a.low - b.low);
  for (const { piece } of ordered) {
    const gap = gapUnder(piece, laid);
    if (gap !== null) {
      piece.position.y -= gap;
      piece.updateMatrix();
      piece.updateWorldMatrix(false, false);
    }
    laid.push(piece);
    yield;
  }
}

/** Each of `pieces` set down onto `grounds` synchronously. */
export function settleOnto(pieces: readonly Mesh[], grounds: readonly Mesh[]): void {
  for (const _ of settleOntoSteps(pieces, grounds)) { /* run synchronously */ }
}
