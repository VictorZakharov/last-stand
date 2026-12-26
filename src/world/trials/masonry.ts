// Laid masonry (Kenneth's round 19, his picture 372 of the tunnel portal: "Fix blocks here"; its voussoirs leaned off
// the ring, the courses beside it ran crooked into it, and worn back 7 cm at their edges the joints read as dark
// wedges and the blocks as floating): a wall is laid out first as the shapes its stones show on its face, each cell
// of the layout one stone, the cells meeting edge to edge; then each stone is that cell drawn in by half a joint, and
// mortar fills the joints a little behind the face. The stones are drawn from their shapes (`laidStone`), so what the
// layout says is what is drawn, and `lab masonry` holds both: the layout's stones never overlapping and leaving no
// hole wider than a joint, and the wall as drawn, cast at from in front, flush where its stones are (or standing
// proud only where a stone is laid proud) and nowhere open past its mortar.
import { floats, Geometry, type Vec3 } from '../../engine/api/index.ts';
import { dressedBlock } from './dressed';

/** A point on a wall's face (m): across it and up it. */
export type FacePoint = readonly [number, number];

/** One stone of a wall as laid: its face's outline (drawn in by half a joint from its cell), how far its face stands
 *  out before the wall's (m), and its name in a report. */
export interface LaidBlock { outline: FacePoint[]; proud: number; name: string }

/** A wall as laid (`userData.masonry` on its mesh, a list): its face's place and axes in the mesh's frame, its joint
 *  (m), how far back its mortar stands, its stones, and the face it must cover (inside it, no hole wider than a joint
 *  may show). */
export interface LaidWall {
  name: string;
  origin: [number, number, number];
  across: [number, number, number];
  up: [number, number, number];
  /** out of the face, toward whoever looks at it */
  out: [number, number, number];
  joint: number;
  mortarBack: number;
  blocks: LaidBlock[];
  /** the face it covers: a shape registered by name (`coverShape`) and its numbers, so it crosses from a room's
   *  worker to the page as data (#1506) */
  covers: Covers;
}

/** A wall's face as covered: the shape's name (`coverShape`) and the numbers its test is given. */
export interface Covers { shape: string; at: number[] }

/** each shape a wall's face may cover, by name: registered by the module that lays it, as it loads */
const COVER_SHAPES = new Map<string, (at: readonly number[], x: number, y: number) => boolean>();

/** Shape `name` registered (whether (x, y) on a face lies in it, given a wall's numbers), and a wall's covers made of
 *  it. */
export function coverShape(name: string, test: (at: readonly number[], x: number, y: number) => boolean):
  (...at: number[]) => Covers {
  COVER_SHAPES.set(name, test);
  return (...at) => ({ shape: name, at });
}

/** Whether (x, y) on `wall`'s face lies in the face it must cover. */
export function coversAt(wall: LaidWall, x: number, y: number): boolean {
  const test = COVER_SHAPES.get(wall.covers.shape);
  if (!test) throw new Error(`no shape "${wall.covers.shape}" is registered: its module isn't loaded`);
  return test(wall.covers.at, x, y);
}

/** A stone's two long sides as chains of points on the face, side by side along it (each the same count, `a` the
 *  first across): its outline is `a` up and `b` back down. */
export interface Sides { a: FacePoint[]; b: FacePoint[] }

/** The masonry's faults planted by `lab masonry --canary` (a stone slid off its cell by `slide` m across the face,
 *  over its neighbour; another, `leftOut`, left out as drawn, its cell still laid): off in the game. */
export const MASONRY_CANARY = { slide: 0, leaveOut: false, leftOut: 'west spandrel 2' };

/** Where `t` (0 to 1) falls along `chain`, by its points' count. */
function along(chain: FacePoint[], t: number): FacePoint {
  const at = Math.max(0, Math.min(1, t)) * (chain.length - 1), i = Math.min(chain.length - 2, Math.floor(at));
  const f = at - i, p = chain[i], q = chain[i + 1];
  return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
}

/** The length of a chain (m). */
const lengthOf = (chain: FacePoint[]): number =>
  chain.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - chain[i][0], p[1] - chain[i][1]), 0);

/** A stone's outline from its sides. */
export const outlineOf = (sides: Sides): FacePoint[] => [...sides.a, ...[...sides.b].reverse()];

/** How a stone is drawn: its seed, its depth from the face back (m: past the face where it stands proud), its wear and
 *  tint (`dressedBlock`'s), its edge's rounding (m). */
export interface StoneLook { seed: number; deep: number; proud?: number; wear: number; tint: number; round?: number;
  /** a row of its faces every so many metres (`dressedBlock`'s own otherwise): coarser for a wall seen from further off */
  spacing?: number;
  /** skip `paintDressed` when the caller immediately repaints colours (e.g. `aged` in `ruinWall.ts`) */
  skipPaint?: boolean }

/**
 * A stone drawn from its sides on a wall's face: a dressed block of its size, every point laid from the block's
 * frame onto the face between its sides (across from `a` to `b`, along them by their points) and back from the
 * face (`faceAt`: the face's depth, toward -`back`), so its outline on the face is its cell's as laid.
 * The wall's face lies in the plane z = `face` of the frame given, its depth toward +z when `back` is 1, -z when -1.
 */
export function laidStone(sides: Sides, look: StoneLook, face: number, back: 1 | -1): Geometry {
  // (laid toward -z the frame is mirrored: its sides swapped keep its faces turned out)
  const { a, b } = back === 1 ? sides : { a: sides.b, b: sides.a };
  const wide = (lengthOf([along(a, 0), along(b, 0)]) + lengthOf([along(a, 1), along(b, 1)])) / 2;
  const long = (lengthOf(a) + lengthOf(b)) / 2, proud = look.proud ?? 0, deep = look.deep + proud;
  return dressedBlock(look.seed, Math.max(0.05, wide), Math.max(0.05, long), deep, look.wear, look.tint,
    (v: Vec3) => {
      const blockW = Math.max(0.05, wide), blockH = Math.max(0.05, long);
      const u = v.x / blockW + 0.5, t = v.y / blockH + 0.5, s = v.z / deep + 0.5;
      const p = along(a, t), q = along(b, t);
      v.set(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, face + back * (-proud + s * deep));
    }, look.round, look.spacing, look.skipPaint);
}

/** A wall's mortar: its joint (m), how far back from the face it stands (m), its grey. */
export interface Mortar { joint: number; back: number; grey: number }

/** The mortar's sheet across a stone's joints: its cell's outline (the stone's sides pushed out by half a joint and
 *  a little more), flat, `mortar.back` behind the face at z = `face` (deeper toward `back`), turned out of it, in its
 *  grey; laid by the same strips as a stone's face. */
export function mortarSheet(sides: Sides, face: number, back: 1 | -1, mortar: Mortar): Geometry {
  const HALF = mortar.joint / 2;
  const out = (p: FacePoint, q: FacePoint): [FacePoint, FacePoint] => {
    // (a strip's two ends pushed apart along it by half a joint and a bit, so the sheets overlap behind the joints)
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1, k = (HALF * 3) / len;
    return [[p[0] - dx * k, p[1] - dy * k], [q[0] + dx * k, q[1] + dy * k]];
  };
  // (each chain's ends pushed on along it, so the sheet reaches under the joints at the stone's two ends too)
  const onAlong = (chain: FacePoint[]): FacePoint[] => {
    const n = chain.length, grown = [...chain];
    const push = (p: FacePoint, from: FacePoint): FacePoint => {
      const dx = p[0] - from[0], dy = p[1] - from[1], len = Math.hypot(dx, dy) || 1, k = (HALF * 3) / len;
      return [p[0] + dx * k, p[1] + dy * k];
    };
    grown[0] = push(chain[0], chain[1]);
    grown[n - 1] = push(chain[n - 1], chain[n - 2]);
    return grown;
  };
  const a = onAlong(sides.a), b = onAlong(sides.b);
  const positions: number[] = [];
  const z = face + back * mortar.back;
  for (let i = 0; i + 1 < a.length; i++) {
    const [a0, b0] = out(a[i], b[i]), [a1, b1] = out(a[i + 1], b[i + 1]);
    // (turned toward -z, out of the face)
    positions.push(a0[0], a0[1], z, a1[0], a1[1], z, b0[0], b0[1], z);
    positions.push(b0[0], b0[1], z, a1[0], a1[1], z, b1[0], b1[1], z);
  }
  const g = new Geometry();
  const count = positions.length / 3;
  const normals = new Float32Array(count * 3), colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    normals.set([0, 0, -back], i * 3);
    colours.set([mortar.grey, mortar.grey * 0.97, mortar.grey * 0.92], i * 3);
  }
  g.setAttribute('position', floats(new Float32Array(positions), 3));
  g.setAttribute('normal', floats(normals, 3));
  g.setAttribute('color', floats(colours, 3));
  g.setAttribute('uv', floats(new Float32Array(count * 2), 2));
  // (each triangle turned out of the face by its own corners)
  return turnedOut(g, back);
}

/** Every triangle of `g` turned to face -`back` along z. */
function turnedOut(g: Geometry, back: 1 | -1): Geometry {
  const p = g.attributes.position;
  for (let i = 0; i + 2 < p.count; i += 3) {
    const ax = p.getX(i), ay = p.getY(i), bx = p.getX(i + 1), by = p.getY(i + 1), cx = p.getX(i + 2), cy = p.getY(i + 2);
    const z = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (z * back <= 0) continue;
    const x1 = p.getX(i + 1), y1 = p.getY(i + 1), z1 = p.getZ(i + 1);
    p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
    p.setXYZ(i + 2, x1, y1, z1);
  }
  return g;
}

/** Sides of a straight-sided stone: `n` points up each of its left and right edges, from (x0, y0) to (x1, y1) on the
 *  left and (x2, y0') to (x3, y1') on the right (a parallelogram's or a trapezium's). */
export function quadSides(left: [FacePoint, FacePoint], right: [FacePoint, FacePoint], n = 2): Sides {
  const chain = ([p, q]: [FacePoint, FacePoint]): FacePoint[] =>
    Array.from({ length: n }, (_, i) => [p[0] + ((q[0] - p[0]) * i) / (n - 1), p[1] + ((q[1] - p[1]) * i) / (n - 1)]);
  return { a: chain(left), b: chain(right) };
}

/** A rectangle's sides, (x0, y0) to (x1, y1), drawn in by `inset` all round. */
export const boxSides = (x0: number, y0: number, x1: number, y1: number, inset: number): Sides =>
  quadSides([[x0 + inset, y0 + inset], [x0 + inset, y1 - inset]], [[x1 - inset, y0 + inset], [x1 - inset, y1 - inset]]);

/** Whether a point lies inside an outline (even-odd). */
export function insideOutline(outline: FacePoint[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i], [xj, yj] = outline[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** What a wall's layout was found to be: its stones' overlap (cm² and the worst pair), and its holes (cells on the
 *  face it covers that no stone covers, in a run wider than a joint across and up it). */
export interface LayoutRead {
  stones: number;
  overlap: number;
  overlapAt: string;
  holes: number;
  holeAt: FacePoint | null;
}

/** A wall's layout read on a grid of `cell` m (`lab masonry`'s, the canary's too). */
export function readLayout(wall: LaidWall, cell = 0.01): LayoutRead {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const block of wall.blocks) for (const [x, y] of block.outline) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const nx = Math.ceil((maxX - minX) / cell) + 1, ny = Math.ceil((maxY - minY) / cell) + 1;
  const count = new Uint8Array(nx * ny), owner = new Int16Array(nx * ny).fill(-1);
  const pairs = new Map<string, number>();
  wall.blocks.forEach((block, b) => {
    const xs = block.outline.map((p) => p[0]), ys = block.outline.map((p) => p[1]);
    const i0 = Math.floor((Math.min(...xs) - minX) / cell), i1 = Math.ceil((Math.max(...xs) - minX) / cell);
    const j0 = Math.floor((Math.min(...ys) - minY) / cell), j1 = Math.ceil((Math.max(...ys) - minY) / cell);
    for (let j = Math.max(0, j0); j <= Math.min(ny - 1, j1); j++) {
      for (let i = Math.max(0, i0); i <= Math.min(nx - 1, i1); i++) {
        if (!insideOutline(block.outline, minX + i * cell, minY + j * cell)) continue;
        const k = j * nx + i;
        if (count[k] && owner[k] !== b) {
          const key = `${wall.blocks[owner[k]].name} and ${block.name}`;
          pairs.set(key, (pairs.get(key) ?? 0) + 1);
        }
        count[k] = Math.min(255, count[k] + 1);
        owner[k] = b;
      }
    }
  });
  let overlap = 0;
  for (let k = 0; k < count.length; k++) if (count[k] > 1) overlap++;
  const worst = [...pairs.entries()].sort((p, q) => q[1] - p[1])[0];
  // (a hole: a cell of the face it covers that no stone covers, its open run across and up both wider than a joint)
  const most = Math.ceil((wall.joint * 1.75) / cell);
  const open = (i: number, j: number): boolean =>
    i >= 0 && j >= 0 && i < nx && j < ny && !count[j * nx + i] && coversAt(wall, minX + i * cell, minY + j * cell);
  const run = (i: number, j: number, di: number, dj: number): number => {
    let n = 1;
    for (let s = 1; s <= most && open(i + di * s, j + dj * s); s++) n++;
    for (let s = 1; s <= most && open(i - di * s, j - dj * s); s++) n++;
    return n;
  };
  let holes = 0, holeAt: FacePoint | null = null;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      if (!open(i, j) || run(i, j, 1, 0) <= most || run(i, j, 0, 1) <= most) continue;
      if (run(i, j, 1, 1) <= most || run(i, j, 1, -1) <= most) continue;
      holes++;
      holeAt ??= [minX + i * cell, minY + j * cell];
    }
  }
  return {
    stones: wall.blocks.length, overlap: overlap * cell * cell * 1e4,
    overlapAt: worst ? `${worst[0]} (${(worst[1] * cell * cell * 1e4).toFixed(0)} cm²)` : '', holes, holeAt,
  };
}
