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

/** What's drawn of `piece` between a shin's and a head's height, seen from above in `frame`'s floor, and its top. */
function drawnOf(piece: Node, frame: Node, floor = 0): { points: FloorPoint[]; top: number } {
  const low = floor + SOLID_BAND.low;
  const high = floor + SOLID_BAND.high;
  // (the piece's own and those over it alone: the frame's whole tree, the village, was gone over for every prop)
  frame.updateWorldMatrix(true, false);
  piece.updateWorldMatrix(true, true);
  const toFrame = new Mat4().copy(frame.matrixWorld).invert();
  const points: FloorPoint[] = [];
  let top = -Infinity;
  const corner = new Vec3();
  piece.traverse((node: Node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || mesh.userData.notSolid) return;
    const toPiece = new Mat4().multiplyMatrices(toFrame, mesh.matrixWorld);
    const position = mesh.geometry.attributes.position;
    if (mesh.geometry.boundingBox === null) mesh.geometry.computeBoundingBox();
    // (each of an instanced mesh's instances where it stands: read as its mesh alone, a bookcase's books were a box
    // a metre across at the room's middle)
    for (const matrix of placementsOf(mesh, toPiece)) {
      const outside: FloorPoint[] = [];
      for (let i = 0; i < position.count; i++) {
        corner.fromBufferAttribute(position, i).applyMatrix4(matrix);
        top = Math.max(top, corner.y);
        if (corner.y >= low && corner.y <= high) points.push({ x: corner.x, z: corner.z });
        else outside.push({ x: corner.x, z: corner.z });
      }
      // (a part reaching from under the band to over it, a leg or a post, is in it whatever its corners)
      const box = mesh.geometry.boundingBox!.clone().applyMatrix4(matrix);
      if (box.min.y < high && box.max.y > low) points.push(...outside);
    }
  });
  return { points, top };
}

/** Where `mesh`'s geometry is drawn, `matrix` taking it into the frame: once, or once for each of its instances. */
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

/** The convex hull of `points`, round in turn (Andrew's monotone chain). */
export function hullOf(points: readonly FloorPoint[]): FloorPoint[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.z - b.z);
  if (sorted.length < 3) return sorted;
  const turn = (o: FloorPoint, a: FloorPoint, b: FloorPoint) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const lower: FloorPoint[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && turn(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: FloorPoint[] = [];
  for (const p of [...sorted].reverse()) {
    while (upper.length >= 2 && turn(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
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
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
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
  const local = hull.map((p) => turned(p, yaw));
  const minX = Math.min(...local.map((p) => p.x));
  const maxX = Math.max(...local.map((p) => p.x));
  const minZ = Math.min(...local.map((p) => p.z));
  const maxZ = Math.max(...local.map((p) => p.z));
  const middle = unturned({ x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 }, yaw);
  const alongX = maxX - minX >= maxZ - minZ;
  const half = (alongX ? maxX - minX : maxZ - minZ) / 2;
  const across = (alongX ? maxZ - minZ : maxX - minX) / 2;
  return { x: middle.x, z: middle.z, yaw: alongX ? yaw : yaw - Math.PI / 2, half, across };
}

/** The circles covering a footprint whose outline is `hull`: one round it where it's small and near as wide as it's
 *  long (or `one` asks for it), else its least box cut into strips along its length no wider than `ACROSS_MOST`,
 *  each a row of circles, as few as cover it, each round its share of the length and its strip's width. */
export function circlesOfHull(hull: readonly FloorPoint[], h: number, pad = 0, one = false): Obstacle[] {
  const box = leastBoxOf(hull);
  if (one || (box.half <= box.across * ROUND_MOST && box.across <= ACROSS_MOST)) {
    const r = Math.max(...hull.map((p) => Math.hypot(p.x - box.x, p.z - box.z)));
    return [{ x: box.x, z: box.z, r: r + pad, h }];
  }
  const strips = Math.max(1, Math.ceil(box.across / ACROSS_MOST));
  const across = box.across / strips;
  const reach = 2 * across * Math.sqrt(OVERREACH * OVERREACH - 1);
  const count = Math.max(1, Math.ceil((2 * box.half) / reach));
  const share = (2 * box.half) / count;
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
  return drawnOf(piece, frame, floor).points.length >= 3;
}

/**
 * `piece` stood round: its circles, read from what's drawn of it in `frame` (the room's group, whose floor the
 * obstacles are in), pushed into `obstacles` and returned. Built where it stands: the piece is placed before this.
 */
export function standing(piece: Node, frame: Node, obstacles: Obstacle[], how: Standing = {}): Obstacle[] {
  const { points, top } = drawnOf(piece, frame, how.floor);
  if (points.length < 3) throw new Error(`${piece.name || 'a piece'} stood round has nothing drawn at a body's height`);
  // (a piece on a floor of its own is as high as it stands over it, as the walk's grid reads an obstacle's height)
  const circles = circlesOfHull(hullOf(points), how.h ?? top - (how.floor ?? 0), how.pad, how.one);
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
  if (room) piece.userData.walkedPastHull = hullOf(drawnOf(piece, room).points);
}
