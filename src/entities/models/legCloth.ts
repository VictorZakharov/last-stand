// Cloth hung stiff from the hips (the tavern's keeper's leather apron, models/keeper.ts) pushed out by the legs under it
// each frame: its points kept outside a capsule round each thigh and shin, the push spread over its neighbours so the
// leather bends rather than dents, and what's sewn onto it (a pocket, its stitching) carried with the face it lies on.
// Hung rigid on the hips, the apron's skirt had his thighs through it as he bent and walked (from play: "it goes
// through his legs when he bends and walks"), where the library's Hollis has his robe pushed by his legs.
import { Attribute, Mesh, Node, Vec3 } from '../../engine/api/index.ts';

/** A leg's part as a capsule: a joint to the next, how thick round it the cloth keeps (m), and whether it ends at the
 *  foot. */
export interface LegPart { from: Node; to: Node; r: number; foot?: boolean }

/** How many times the push is spread over each point's neighbours, and how much of a neighbour's it takes each time. */
const SPREAD = { passes: 6, share: 0.7 };

/** One mesh carried by the cloth, or by the piece `under` it: each of its points moved with the face it lies on, its three
 *  corners by their shares, and how far (`moved`, m). (Moved as the mean of the points nearest it, a pocket's thread sank
 *  into the leather wherever that bent, and showed as white slivers.) */
interface Rider {
  mesh: Mesh; rest: Float32Array; near: Int32Array; weight: Float32Array; radius: number; under: Rider | null; moved: Float32Array;
}

/** The face of a surface under a point: its corners, their shares of the point, how high the face is there, and how
 *  squarely it faces ahead (1: wholly). */
export interface FaceUnder { corners: [number, number, number]; shares: [number, number, number]; z: number; ahead: number }

/** The face of the surface `at` (x, y, z a point, `index` three points a face) that (`x`, `y`) lies over seen from ahead,
 *  or beside it the one it's least outside of. */
export function faceUnder(at: ArrayLike<number>, index: ArrayLike<number>, x: number, y: number): FaceUnder {
  let best = -Infinity, first = 0, s0 = 0, s1 = 0;
  for (let f = 0; f < index.length; f += 3) {
    const a = index[f] * 3, b = index[f + 1] * 3, c = index[f + 2] * 3;
    const across = (at[b + 1] - at[c + 1]) * (at[a] - at[c]) + (at[c] - at[b]) * (at[a + 1] - at[c + 1]);
    if (Math.abs(across) < 1e-12) continue;
    const u = ((at[b + 1] - at[c + 1]) * (x - at[c]) + (at[c] - at[b]) * (y - at[c + 1])) / across;
    const v = ((at[c + 1] - at[a + 1]) * (x - at[c]) + (at[a] - at[c]) * (y - at[c + 1])) / across;
    const least = Math.min(u, v, 1 - u - v);
    if (least > best) { best = least; first = f; s0 = u; s1 = v; }
    if (least >= 0) break;
  }
  const corners: [number, number, number] = [index[first], index[first + 1], index[first + 2]];
  const [a, b, c] = corners.map(k => new Vec3(at[k * 3], at[k * 3 + 1], at[k * 3 + 2]));
  const z = a.z * s0 + b.z * s1 + c.z * (1 - s0 - s1);
  return { corners, shares: [s0, s1, 1 - s0 - s1], z, ahead: Math.abs(b.sub(a).cross(c.sub(a)).normalize().z) };
}

export class LegCloth {
  private readonly rest: Float32Array;
  private readonly moved: Float32Array;
  private readonly spread: Float32Array;
  private readonly capsules: Float32Array;
  private readonly lastCapsules: Float32Array;
  /** each point's depth under it as it falls back against the legs (m) */
  private readonly back: Float32Array;
  private laid = false;
  /** the cloth's bounding sphere's radius at rest (m) */
  private readonly radius: number;
  private readonly riders: Rider[] = [];
  private readonly a = new Vec3();
  private readonly b = new Vec3();

  /** `cloth` a grid of `rows` by `cols` points (merchant.ts `rowsSurface`'s order), on `hips`; `hinge` how high in
   *  their frame it bends as it falls back (m: the foot of what's stiff round them, which showed through it) */
  constructor(private readonly cloth: Mesh, private readonly cols: number, private readonly hips: Node,
    private readonly legs: readonly LegPart[], private readonly hinge: number) {
    const pos = cloth.geometry.attributes.position as Attribute;
    this.rest = Float32Array.from(pos.array as Float32Array);
    this.radius = restRadius(cloth);
    const points = this.rest.length / 3;
    this.moved = new Float32Array(points);
    this.back = new Float32Array(points);
    this.spread = new Float32Array(points);
    this.capsules = new Float32Array(legs.length * 6);
    this.lastCapsules = new Float32Array(legs.length * 6);
  }

  /** `mesh` (on the same joint) carried from now by the cloth, or by `on`, a piece sewn on it before: each point by the
   *  corners of the face over which it lies */
  carry(mesh: Mesh, on?: Mesh): void {
    const under = on ? this.riders.find(rider => rider.mesh === on) : null;
    if (under === undefined) throw new Error('a piece is sewn on one the cloth carries');
    const rest = Float32Array.from((mesh.geometry.attributes.position as Attribute).array as Float32Array);
    const corners = under?.rest ?? this.rest, index = (on ?? this.cloth).geometry.index!.array;
    const points = rest.length / 3, near = new Int32Array(points * 3), weight = new Float32Array(points * 3);
    for (let i = 0; i < points; i++) {
      const face = faceUnder(corners, index, rest[i * 3], rest[i * 3 + 1]);
      near.set(face.corners, i * 3);
      weight.set(face.shares, i * 3);
    }
    this.riders.push({ mesh, rest, near, weight, radius: restRadius(mesh), under: under ?? null, moved: new Float32Array(points) });
    this.laid = false;
  }

  /** The cloth laid for the frame, the legs posed and their world matrices up to date. */
  lay(): void {
    const legs = this.legs, caps = this.capsules, last = this.lastCapsules;
    let changed = !this.laid;
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i], base = i * 6;
      const a = this.hips.worldToLocal(leg.from.getWorldPosition(this.a));
      const b = this.hips.worldToLocal(leg.to.getWorldPosition(this.b));
      caps[base] = a.x; caps[base + 1] = a.y; caps[base + 2] = a.z;
      caps[base + 3] = b.x; caps[base + 4] = b.y; caps[base + 5] = b.z;
      if (!changed && (
        Math.abs(a.x - last[base]) + Math.abs(a.y - last[base + 1]) + Math.abs(a.z - last[base + 2])
        + Math.abs(b.x - last[base + 3]) + Math.abs(b.y - last[base + 4]) + Math.abs(b.z - last[base + 5]) > 1e-5
      )) changed = true;
    }
    if (!changed) return;
    this.laid = true;
    last.set(caps);

    const rest = this.rest, points = rest.length / 3;
    let cur = this.moved, next = this.spread;
    cur.fill(0);
    this.fallBack();
    for (let i = 0; i < legs.length; i++) this.drape(i * 6, legs[i].r, cur);
    // --- the push spread over each point's neighbours on the grid, never less than its own ---
    const cols = this.cols, rows = points / cols, share = SPREAD.share;
    for (let pass = 0; pass < SPREAD.passes; pass++) {
      for (let r = 0; r < rows; r++) {
        const rowOff = r * cols;
        for (let q = 0; q < cols; q++) {
          const idx = rowOff + q;
          let sum = 0, count = 0;
          if (r > 0) { sum += cur[idx - cols]; count++; }
          if (r + 1 < rows) { sum += cur[idx + cols]; count++; }
          if (q > 0) { sum += cur[idx - 1]; count++; }
          if (q + 1 < cols) { sum += cur[idx + 1]; count++; }
          const own = cur[idx], avg = count ? (sum / count) * share : 0;
          next[idx] = own > avg ? own : avg;
        }
      }
      const swap = cur; cur = next; next = swap;
    }
    let most = 0;
    for (let i = 0; i < points; i++) {
      cur[i] -= this.back[i];
      most = Math.max(most, Math.abs(cur[i]));
    }
    writeZ(this.cloth, rest, cur);
    widen(this.cloth, this.radius, most);
    // --- the pieces sewn on it carried with it ---
    for (const rider of this.riders) {
      const pos = rider.mesh.geometry.attributes.position as Attribute;
      const arr = pos.array as Float32Array, { rest: rRest, near, weight, moved } = rider, by = rider.under?.moved ?? cur;
      for (let i = 0; i < moved.length; i++) {
        const b = i * 3;
        moved[i] = by[near[b]] * weight[b] + by[near[b + 1]] * weight[b + 1] + by[near[b + 2]] * weight[b + 2];
        arr[b + 2] = rRest[b + 2] + moved[i];
      }
      pos.needsUpdate = true;
      rider.mesh.geometry.computeVertexNormals();
      widen(rider.mesh, rider.radius, most);
    }
  }

  /** How far back each point falls with both feet behind his hips: along the slope of the leg nearer the front. Leaning
   *  over a table his hips go out over the bench and his legs slope back, and the leather stood out ahead of them like a
   *  board, 10 cm into the bench. */
  private fallBack(): void {
    let slope = Infinity;
    for (let i = 0; i < this.legs.length; i++) {
      if (!this.legs[i].foot) continue;
      const y = this.capsules[i * 6 + 4], z = this.capsules[i * 6 + 5];
      slope = Math.min(slope, -z / Math.max(0.1, this.hinge - y));
    }
    const share = Number.isFinite(slope) ? Math.max(0, slope) : 0;
    for (let p = 0; p < this.back.length; p++) this.back[p] = share * Math.max(0, this.hinge - this.rest[p * 3 + 1]);
  }

  /** Lay the leather in front of the whole leg, even where a long stride has
   *  taken the shin completely past a point's rest position. At each centre
   *  along the bone, r - distance²/(2r) rounds over the front of the sphere
   *  and falls away smoothly at the sides. Maximise that depth along the bone
   *  in the hips' frame. Spreading only adds to the resulting clearance. */
  private drape(base: number, r: number, moved: Float32Array): void {
    const caps = this.capsules;
    const ax = caps[base], ay = caps[base + 1], az = caps[base + 2];
    const dx = caps[base + 3] - ax, dy = caps[base + 4] - ay, dz = caps[base + 5] - az;
    const invLenXY2 = 1 / Math.max(1e-12, dx * dx + dy * dy);
    const inv2r = 1 / (2 * r);
    const rdz = r * dz;
    const rest = this.rest;
    for (let i = 0, p = 0; i < rest.length; i += 3, p++) {
      const x = rest[i] - ax, y = rest[i + 1] - ay;
      let t = (x * dx + y * dy + rdz) * invLenXY2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const rx = x - t * dx, ry = y - t * dy;
      const front = az + t * dz + r - (rx * rx + ry * ry) * inv2r;
      const push = front - rest[i + 2] + this.back[p];
      if (push > moved[p]) moved[p] = push;
    }
  }
}

/** `mesh`'s z coordinates set to `rest` moved by `movedZ`, its normals made again */
function writeZ(mesh: Mesh, rest: Float32Array, movedZ: Float32Array): void {
  const pos = mesh.geometry.attributes.position as Attribute, arr = pos.array as Float32Array;
  for (let i = 0, p = 0; i < arr.length; i += 3, p++) arr[i + 2] = rest[i + 2] + movedZ[p];
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

/** `mesh`'s bounding sphere made at rest: its radius (m) */
function restRadius(mesh: Mesh): number {
  mesh.geometry.computeBoundingSphere();
  return mesh.geometry.boundingSphere!.radius;
}

/** `mesh`'s bounding sphere round all of it, no point moved further than `most` from rest: its rest's own, that much
 *  wider (made from every point of every piece again each frame, it was 7% of the keeper's CPU time) */
function widen(mesh: Mesh, radius: number, most: number): void {
  mesh.geometry.boundingSphere!.radius = radius + most;
}
