// What a piece of a room's furniture is to a body, as a fact, and what follows from it (#1634, after `footprint.ts`
// and `propRows.ts`): a piece is stood round (`standing`), its circles read from what's drawn of it between a
// shin's and a head's height, or walked past (`walkedPast`: a room's stools). Nothing about its footprint is typed:
// a table made longer, a bookcase moved out from its wall, a chest turned, and its circles follow. Typed by hand,
// the rooms' circles left drawn furniture outside them where bodies walked through it (a hearth's stones, a bar's
// end, a war table's corners: `npm run lab -- solids`), and kept bodies off floor nothing stood on.
import { Mat4, Node, Vec3, type Mesh } from '../engine/api/index.ts';
import type { Obstacle } from '../types';

/** what's drawn under this (m) is stepped over, and what's over a head's height hangs over a body (the walk's grid
 *  leaves out an obstacle lower than `low`: `stands` in walkPath.ts) */
export const SOLID_BAND = { low: 0.3, high: 1.7 };

/** a piece no longer than this times its width is stood round by one circle (a barrel, a chair, a lectern)... */
const ROUND_MOST = 1.35;
/** ...and no wider than this (m, its half-width): a wider one is cut into strips along its length, each a row of
 *  circles, as one circle round a 2.2 by 1.5 m table reached 58 cm past its long sides */
const ACROSS_MOST = 0.45;
/** how far past its half-width a circle of a row may reach: they're then 1.5 half-widths apart at most */
const OVERREACH = 1.25;

/** how far apart (m) a drawn face is read for `asDrawn`, and how small a circle it leaves (m) */
const READ_EVERY = 0.08;
const LEAST = 0.12;

/** A point of a piece's outline seen from above, in its frame's floor (x, z). */
interface FloorPoint {
  x: number;
  z: number;
}

/** How a piece is stood round: its circles' height where it isn't its drawn top (a hearth's chimney breast), and
 *  how far they keep bodies off past what's drawn (m: 0 by default, a body's own radius keeping it off). */
export interface Standing {
  h?: number;
  pad?: number;
  /** one circle round it whatever its shape (a chair, whose seat is its one circle: `chairSeat` in seatKit.ts) */
  one?: boolean;
  /** how far its trim stands proud of it (m), brushed against by who stands right by it at his work: its circles' edge
   *  is kept between that and half of it in from what's drawn, by more of them, each smaller. By default none of it is,
   *  and they reach past it by a quarter of a strip's half-width (`OVERREACH`: 9 cm for the widest) */
  trim?: number;
  /** each circle drawn in round what's drawn within it, one with nothing there left out: a thing of parts standing
   *  apart (a washing line's poles, a hay cart and its shafts), whose outline takes in open ground */
  asDrawn?: boolean;
  /** how high (m, in its frame) the floor it stands on is, where it isn't the frame's own: a sunken stair's landing */
  floor?: number;
}

/** A piece of furniture or a prop built into a node of its own under `g`, named, so it's stood round as one
 *  (`standing`). */
export function piece(g: Node, name: string): Node {
  const node = new Node();
  node.name = name;
  g.add(node);
  return node;
}

function placementsOf(mesh: Mesh, matrix: Mat4): Mat4[] {
  const instanced = mesh as unknown as { isInstancedMesh?: boolean; count: number;
    getMatrixAt(i: number, m: Mat4): void };
  if (!instanced.isInstancedMesh) return [matrix];
  const placements: Mat4[] = [];
  for (let i = 0; i < instanced.count; i++) {
    const instance = new Mat4();
    instanced.getMatrixAt(i, instance);
    placements.push(new Mat4().multiplyMatrices(matrix, instance));
  }
  return placements;
}

/** Reusable flat buffers for `drawnOf` and `hullOf` so standing() allocates no per-vertex `{ x, z }` objects. */
let _ptsX = new Float64Array(4096);
let _ptsZ = new Float64Array(4096);
let _outX = new Float64Array(4096);
let _outZ = new Float64Array(4096);
let _ord = new Int32Array(4096);
let _lo = new Int32Array(4096);
let _hi = new Int32Array(4096);
const _toFrame = new Mat4();
const _toPiece = new Mat4();
const _instMat = new Mat4();
const _instCombined = new Mat4();

function ensurePts(need: number): void {
  if (need <= _ptsX.length) return;
  let cap = _ptsX.length;
  while (cap < need) cap <<= 1;
  const nx = new Float64Array(cap), nz = new Float64Array(cap);
  nx.set(_ptsX); nz.set(_ptsZ);
  _ptsX = nx; _ptsZ = nz;
}

function ensureOut(need: number): void {
  if (need <= _outX.length) return;
  let cap = _outX.length;
  while (cap < need) cap <<= 1;
  const nx = new Float64Array(cap), nz = new Float64Array(cap);
  nx.set(_outX); nz.set(_outZ);
  _outX = nx; _outZ = nz;
}

function ensureHullScratch(n: number): void {
  if (n <= _ord.length) return;
  let cap = _ord.length;
  while (cap < n) cap <<= 1;
  _ord = new Int32Array(cap);
  _lo = new Int32Array(cap);
  _hi = new Int32Array(cap);
}

/** Update world matrices only along `node`'s ancestor chain (and `node` itself), avoiding a full-scene traversal. */
function updateAncestors(node: Node): void {
  const chain: Node[] = [];
  for (let cur: Node | null = node; cur; cur = cur.parent) chain.push(cur);
  for (let i = chain.length - 1; i >= 0; i--) {
    const n = chain[i];
    if (n.matrixAutoUpdate) n.updateMatrix();
    if (!n.parent) n.matrixWorld.copy(n.matrix);
    else n.matrixWorld.multiplyMatrices(n.parent.matrixWorld, n.matrix);
  }
}

/** What's drawn of `piece` between a shin's and a head's height, into `_ptsX`/`_ptsZ`, returning count and top. */
function drawnFlat(piece: Node, frame: Node, floor = 0): { count: number; top: number } {
  const low = floor + SOLID_BAND.low;
  const high = floor + SOLID_BAND.high;
  // Update only frame's ancestor chain and piece's subtree instead of the entire village tree.
  updateAncestors(frame);
  if (piece !== frame) updateAncestors(piece);
  piece.updateMatrixWorld(true);
  _toFrame.copy(frame.matrixWorld).invert();
  let count = 0;
  let top = -Infinity;
  const stack: Node[] = [piece];
  while (stack.length) {
    const node = stack.pop()!;
    const kids = node.children;
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
    const mesh = node as Mesh;
    if (!mesh.isMesh || mesh.userData.notSolid) continue;
    _toPiece.multiplyMatrices(_toFrame, mesh.matrixWorld);
    const position = mesh.geometry.attributes.position;
    const posArr = position.array;
    const vCount = position.count;
    const instanced = mesh as unknown as { isInstancedMesh?: boolean; count: number;
      getMatrixAt(i: number, m: Mat4): void };
    const instCount = instanced.isInstancedMesh ? instanced.count : 1;
    for (let inst = 0; inst < instCount; inst++) {
      let m: readonly number[];
      if (instanced.isInstancedMesh) {
        instanced.getMatrixAt(inst, _instMat);
        _instCombined.multiplyMatrices(_toPiece, _instMat);
        m = _instCombined.elements;
      } else {
        m = _toPiece.elements;
      }
      const m0 = m[0], m1 = m[1], m2 = m[2];
      const m4 = m[4], m5 = m[5], m6 = m[6];
      const m8 = m[8], m9 = m[9], m10 = m[10];
      const m12 = m[12], m13 = m[13], m14 = m[14];
      ensurePts(count + vCount);
      ensureOut(vCount);
      let outCount = 0;
      let minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < vCount; i++) {
        const b = i * 3;
        const x = posArr[b], y = posArr[b + 1], z = posArr[b + 2];
        const wx = m0 * x + m4 * y + m8 * z + m12;
        const wy = m1 * x + m5 * y + m9 * z + m13;
        const wz = m2 * x + m6 * y + m10 * z + m14;
        if (wy > top) top = wy;
        if (wy < minY) minY = wy;
        if (wy > maxY) maxY = wy;
        if (wy >= low && wy <= high) {
          _ptsX[count] = wx; _ptsZ[count] = wz; count++;
        } else {
          _outX[outCount] = wx; _outZ[outCount] = wz; outCount++;
        }
      }
      // (a part reaching from under the band to over it, a leg or a post, is in it whatever its corners)
      if (outCount > 0 && minY < high && maxY > low) {
        ensurePts(count + outCount);
        for (let i = 0; i < outCount; i++) {
          _ptsX[count] = _outX[i]; _ptsZ[count] = _outZ[i]; count++;
        }
      }
    }
  }
  return { count, top };
}

/** In-place iterative quicksort + insertion sort on `ord[0..n)` ordered by `(xs[i], zs[i])` without comparator closures. */
function sortPointsByXZ(ord: Int32Array, xs: Float64Array, zs: Float64Array, n: number): void {
  const stackL = _lo, stackR = _hi;
  let sp = 0;
  stackL[0] = 0;
  stackR[0] = n - 1;
  sp = 1;
  while (sp > 0) {
    sp--;
    const lo = stackL[sp], hi = stackR[sp];
    if (hi - lo <= 16) {
      for (let i = lo + 1; i <= hi; i++) {
        const key = ord[i], kx = xs[key], kz = zs[key];
        let j = i - 1;
        while (j >= lo) {
          const oj = ord[j], ox = xs[oj];
          if (ox > kx || (ox === kx && zs[oj] > kz)) { ord[j + 1] = oj; j--; }
          else break;
        }
        ord[j + 1] = key;
      }
      continue;
    }
    const mid = (lo + hi) >> 1;
    const pivot = ord[mid], px = xs[pivot], pz = zs[pivot];
    let i = lo, j = hi;
    while (i <= j) {
      while (true) {
        const oi = ord[i], ox = xs[oi];
        if (ox < px || (ox === px && zs[oi] < pz)) i++;
        else break;
      }
      while (true) {
        const oj = ord[j], ox = xs[oj];
        if (ox > px || (ox === px && zs[oj] > pz)) j--;
        else break;
      }
      if (i <= j) {
        const t = ord[i]; ord[i] = ord[j]; ord[j] = t;
        i++; j--;
      }
    }
    if (j - lo > hi - i) {
      if (lo < j) { stackL[sp] = lo; stackR[sp] = j; sp++; }
      if (i < hi) { stackL[sp] = i; stackR[sp] = hi; sp++; }
    } else {
      if (i < hi) { stackL[sp] = i; stackR[sp] = hi; sp++; }
      if (lo < j) { stackL[sp] = lo; stackR[sp] = j; sp++; }
    }
  }
}

/** Convex hull of `n` points in `xs`/`zs` (Andrew's monotone chain) with Akl-Toussaint interior cull and zero-closure sort. */
function hullFromFlat(xs: Float64Array, zs: Float64Array, n: number): FloorPoint[] {
  if (n === 0) return [];
  ensureHullScratch(n);
  let kept = 0;
  if (n > 32) {
    // Exact Akl-Toussaint heuristic: points strictly inside the quad of the 4 axis extremes cannot lie on the hull.
    // Walk ties around the box. Picking the bottom left corner for both
    // minima (and top right for both maxima) collapsed the quad to a line
    // on square furniture and sent every vertex of the contents to sort.
    let iMinX = 0, iMaxX = 0, iMinZ = 0, iMaxZ = 0;
    for (let i = 1; i < n; i++) {
      const x = xs[i], z = zs[i];
      if (x < xs[iMinX] || (x === xs[iMinX] && z < zs[iMinX])) iMinX = i;
      if (x > xs[iMaxX] || (x === xs[iMaxX] && z > zs[iMaxX])) iMaxX = i;
      if (z < zs[iMinZ] || (z === zs[iMinZ] && x > xs[iMinZ])) iMinZ = i;
      if (z > zs[iMaxZ] || (z === zs[iMaxZ] && x < xs[iMaxZ])) iMaxZ = i;
    }
    const ax = xs[iMinX], az = zs[iMinX], bx = xs[iMinZ], bz = zs[iMinZ];
    const cx = xs[iMaxX], cz = zs[iMaxX], dx = xs[iMaxZ], dz = zs[iMaxZ];
    const abx = bx - ax, abz = bz - az;
    const bcx = cx - bx, bcz = cz - bz;
    const cdx = dx - cx, cdz = dz - cz;
    const dax = ax - dx, daz = az - dz;
    for (let i = 0; i < n; i++) {
      const px = xs[i], pz = zs[i];
      // CCW quad (minX -> minZ -> maxX -> maxZ): a point strictly to the left (> 0) of all 4 edges is strictly inside.
      if (abx * (pz - az) - abz * (px - ax) > 0
        && bcx * (pz - bz) - bcz * (px - bx) > 0
        && cdx * (pz - cz) - cdz * (px - cx) > 0
        && dax * (pz - dz) - daz * (px - dx) > 0) continue;
      _ord[kept++] = i;
    }
  } else {
    for (let i = 0; i < n; i++) _ord[i] = i;
    kept = n;
  }
  sortPointsByXZ(_ord, xs, zs, kept);
  if (kept < 3) {
    const out: FloorPoint[] = [];
    for (let i = 0; i < kept; i++) out.push({ x: xs[_ord[i]], z: zs[_ord[i]] });
    return out;
  }
  let loLen = 0;
  for (let i = 0; i < kept; i++) {
    const p = _ord[i], px = xs[p], pz = zs[p];
    while (loLen >= 2) {
      const o = _lo[loLen - 2], a = _lo[loLen - 1];
      if ((xs[a] - xs[o]) * (pz - zs[o]) - (zs[a] - zs[o]) * (px - xs[o]) <= 0) loLen--;
      else break;
    }
    _lo[loLen++] = p;
  }
  let hiLen = 0;
  for (let i = kept - 1; i >= 0; i--) {
    const p = _ord[i], px = xs[p], pz = zs[p];
    while (hiLen >= 2) {
      const o = _hi[hiLen - 2], a = _hi[hiLen - 1];
      if ((xs[a] - xs[o]) * (pz - zs[o]) - (zs[a] - zs[o]) * (px - xs[o]) <= 0) hiLen--;
      else break;
    }
    _hi[hiLen++] = p;
  }
  const out = new Array<FloorPoint>(Math.max(0, loLen - 1) + Math.max(0, hiLen - 1));
  let k = 0;
  for (let i = 0; i < loLen - 1; i++) { const id = _lo[i]; out[k++] = { x: xs[id], z: zs[id] }; }
  for (let i = 0; i < hiLen - 1; i++) { const id = _hi[i]; out[k++] = { x: xs[id], z: zs[id] }; }
  return out;
}

/** The convex hull of `points`, round in turn (Andrew's monotone chain). */
export function hullOf(points: readonly FloorPoint[]): FloorPoint[] {
  const n = points.length;
  ensurePts(n);
  for (let i = 0; i < n; i++) { _ptsX[i] = points[i].x; _ptsZ[i] = points[i].z; }
  return hullFromFlat(_ptsX, _ptsZ, n);
}

/** A box on the floor turned `yaw` about its middle (x, z): `half` its half-length along its turned x, `across`
 *  its half-width. */
export interface FloorBox {
  x: number;
  z: number;
  yaw: number;
  half: number;
  across: number;
}

/** The point `p` in a frame turned `yaw` (its x along the turned box). */
const turned = (p: FloorPoint, yaw: number): FloorPoint => {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return { x: p.x * cos - p.z * sin, z: p.x * sin + p.z * cos };
};

/** The point `p` of a frame turned `yaw` back in the floor's. */
const unturned = (p: FloorPoint, yaw: number): FloorPoint => turned(p, -yaw);

/** The least box round the hull, turned along one of its edges (the least box round a convex shape has a side on
 *  one), its longer side along its x. */
export function leastBoxOf(hull: readonly FloorPoint[]): FloorBox {
  let best: FloorBox | null = null;
  let least = Infinity;
  const n = hull.length;
  for (let i = 0; i < n; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % n];
    if (a.x === b.x && a.z === b.z) continue;
    const box = boxAlong(hull, -Math.atan2(b.z - a.z, b.x - a.x));
    const area = box.half * box.across;
    if (area < least - 1e-9) {
      least = area;
      best = box;
    }
  }
  return best ?? boxAlong(hull, 0);
}

/** The box round the hull along `yaw`, its longer side its x. */
function boxAlong(hull: readonly FloorPoint[], yaw: number): FloorBox {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < hull.length; i++) {
    const p = hull[i];
    const lx = p.x * cos - p.z * sin;
    const lz = p.x * sin + p.z * cos;
    if (lx < minX) minX = lx;
    if (lx > maxX) maxX = lx;
    if (lz < minZ) minZ = lz;
    if (lz > maxZ) maxZ = lz;
  }
  const mx = (minX + maxX) * 0.5, mz = (minZ + maxZ) * 0.5;
  const wx = mx * cos + mz * sin, wz = -mx * sin + mz * cos;
  const alongX = maxX - minX >= maxZ - minZ;
  const half = (alongX ? maxX - minX : maxZ - minZ) / 2;
  const across = (alongX ? maxZ - minZ : maxX - minX) / 2;
  return { x: wx, z: wz, yaw: alongX ? yaw : yaw - Math.PI / 2, half, across };
}

/** The circles covering a footprint whose outline is `hull`: one round it where it's small and near as wide as it's
 *  long (or `one` asks for it), else its least box cut into strips along its length no wider than `ACROSS_MOST`,
 *  each a row of circles, as few as cover it, each round its share of the length and its strip's width, its `trim`
 *  left outside them (`Standing.trim`). */
export function circlesOfHull(hull: readonly FloorPoint[], h: number, pad = 0, one = false, trim = 0): Obstacle[] {
  const box = leastBoxOf(hull);
  if (one || (box.half <= box.across * ROUND_MOST && box.across <= ACROSS_MOST)) {
    let r = 0;
    for (let i = 0; i < hull.length; i++) {
      const d = Math.hypot(hull[i].x - box.x, hull[i].z - box.z);
      if (d > r) r = d;
    }
    return [{ x: box.x, z: box.z, r: r + pad, h }];
  }
  const half = box.half - trim, wide = box.across - trim;
  const strips = Math.max(1, Math.ceil(wide / ACROSS_MOST));
  const across = wide / strips;
  const reach = trim ? 2 * Math.sqrt((across + trim / 2) ** 2 - across * across)
    : 2 * across * Math.sqrt(OVERREACH * OVERREACH - 1);
  const count = Math.max(1, Math.ceil((2 * half) / reach));
  const share = (2 * half) / count;
  const r = Math.hypot(across, share / 2) + pad;
  const circles: Obstacle[] = [];
  for (let strip = 0; strip < strips; strip++) {
    const aside = (strip - (strips - 1) / 2) * 2 * across;
    for (let i = 0; i < count; i++) {
      const at = unturned({ x: (i - (count - 1) / 2) * share, z: aside }, box.yaw);
      circles.push({ x: box.x + at.x, z: box.z + at.z, r, h });
    }
  }
  return circles;
}

/** Points over `piece`'s faces between a shin's and a head's height, `READ_EVERY` apart, seen from above in `frame`. */
function facesOf(piece: Node, frame: Node, floor = 0): FloorPoint[] {
  const low = floor + SOLID_BAND.low;
  const high = floor + SOLID_BAND.high;
  const toFrame = new Mat4().copy(frame.matrixWorld).invert();
  const [a, b, c] = [new Vec3(), new Vec3(), new Vec3()];
  const seen = new Map<string, FloorPoint>();
  piece.traverse((node: Node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || mesh.userData.notSolid) return;
    const { index, attributes: { position } } = mesh.geometry;
    const corner = (k: number): number => (index ? index.getX(k) : k);
    for (const matrix of placementsOf(mesh, new Mat4().multiplyMatrices(toFrame, mesh.matrixWorld))) {
      for (let i = 0; i < (index ?? position).count; i += 3) {
        a.fromBufferAttribute(position, corner(i)).applyMatrix4(matrix);
        b.fromBufferAttribute(position, corner(i + 1)).applyMatrix4(matrix);
        c.fromBufferAttribute(position, corner(i + 2)).applyMatrix4(matrix);
        if (Math.max(a.y, b.y, c.y) < low || Math.min(a.y, b.y, c.y) > high) continue;
        const longest = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
        const n = Math.max(1, Math.ceil(longest / READ_EVERY));
        for (let u = 0; u <= n; u++) {
          for (let v = 0; v <= n - u; v++) {
            const [s, t] = [u / n, v / n];
            const y = a.y + (b.y - a.y) * s + (c.y - a.y) * t;
            if (y < low || y > high) continue;
            const x = a.x + (b.x - a.x) * s + (c.x - a.x) * t;
            const z = a.z + (b.z - a.z) * s + (c.z - a.z) * t;
            seen.set(`${Math.round(x / READ_EVERY * 2)},${Math.round(z / READ_EVERY * 2)}`, { x, z });
          }
        }
      }
    }
  });
  return [...seen.values()];
}

/** `circles` each drawn in round the `points` nearest it, one with none left out. */
function drawnIn(circles: readonly Obstacle[], points: readonly FloorPoint[]): Obstacle[] {
  const held = circles.map((): FloorPoint[] => []);
  for (const p of points) {
    const off = circles.map((o) => Math.hypot(p.x - o.x, p.z - o.z));
    held[off.indexOf(Math.min(...off))].push(p);
  }
  return circles.flatMap((o, k) => {
    if (!held[k].length) return [];
    const box = leastBoxOf(hullOf(held[k]));
    const r = Math.max(LEAST, ...held[k].map((p) => Math.hypot(p.x - box.x, p.z - box.z)));
    return r < o.r ? [{ ...o, x: box.x, z: box.z, r }] : [o];
  });
}

/** Whether `piece` has anything drawn at a body's height yet (a piece built later, as it's first placed, has none). */
export function drawnAtHeight(piece: Node, frame: Node, floor = 0): boolean {
  return drawnFlat(piece, frame, floor).count >= 3;
}

/**
 * `piece` stood round: its circles, read from what's drawn of it in `frame` (the room's group, whose floor the
 * obstacles are in), pushed into `obstacles` and returned. Built where it stands: the piece is placed before this.
 */
export function standing(piece: Node, frame: Node, obstacles: Obstacle[], how: Standing = {}): Obstacle[] {
  const { count, top } = drawnFlat(piece, frame, how.floor);
  if (count < 3) throw new Error(`${piece.name || 'a piece'} stood round has nothing drawn at a body's height`);
  // (a piece on a floor of its own is as high as it stands over it, as the walk's grid reads an obstacle's height)
  const circles = circlesOfHull(hullFromFlat(_ptsX, _ptsZ, count), how.h ?? top - (how.floor ?? 0), how.pad, how.one,
    how.trim);
  const kept = how.asDrawn ? drawnIn(circles, facesOf(piece, frame, how.floor)) : circles;
  piece.userData.solid = true;
  obstacles.push(...kept);
  return kept;
}

/** `piece` walked past as it stands: no circle keeps bodies off it (a room's stools, `stoolSeat` in seatKit.ts), or
 *  none past its own (a leaning ladder's foot). The lab (`lab solids`) counts what's drawn of it apart from what's
 *  walked through: by its flag where it's kept apart, and where the room's merge takes its meshes, by its outline seen
 *  from above in `room`'s floor (the room's group), kept on it (`userData.walkedPastHull`) as its node stays. */
export function walkedPast(piece: Node, room?: Node): void {
  piece.userData.walkedPast = true;
  if (room) {
    const { count } = drawnFlat(piece, room);
    piece.userData.walkedPastHull = hullFromFlat(_ptsX, _ptsZ, count);
  }
}
