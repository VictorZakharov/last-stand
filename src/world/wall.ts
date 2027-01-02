// The arena's wall as it is drawn: the crypt's stone sides, buttresses and gates, the Thornwood's thicket, boulders and
// root arches, and what stands beyond it (the trees' trunks, the crypt's tombs). Bodies walk up to its surfaces
// (`keepIn`: kept to a ring at 26.6 m, the hero stopped 1.2 to 3.2 m short of them), and what flies meets them where
// they're drawn (`cast`): an arrow over the wall flies on into the trees or the ground, where with no height to the
// wall it ended in the air over it (#290). Its parts are kept as the builder made them, each with the sphere round
// it (an instanced mesh's culling moves its instances), sorted by the slices of the ring they cross. What bounds the
// floor is read once, with rays out from the middle at a body's heights: the nearest surface along each slice, a
// line round the ring a body's circle is kept off.
import { thinsByBlending } from '../core/seeThroughMarks';
import {
  BackSide, Box3, DoubleSide, Geometry, Hit, InstancedMesh, Mat3, Mat4, Material, Mesh, Node, NormalBlending, Raycaster,
  Sphere, UnlitMaterial, Vec3,
} from '../engine/api/index.ts';
import { TAU } from '../util';
import { perfClock } from '../core/perfClock';
import { faceAt, pastWall } from './edge';
import { WALL_R } from './propKit';
import { entersHull, hullOf } from './hull';
import { entersOutline, facesBefore, outlineOf, pushOff, type FaceMet, type Outline } from './outline';
import { standsAloft } from './ground';
import { wallShape, type PlaceId } from '../data/biomes';

/** the ring's slices (a quarter of a degree, 12 cm apart at the wall: at half a degree, the hero stood 8 cm into a
 *  buttress's corner) */
const BINS = 1440;
/** the slices a step of `sealing` reads at most (a room's 1440 took some 40 ms whole, and 160 by the Homestead's
 *  doorway, where a ray meets most parts, 18; 32 still 14) */
const SEAL_STEP = 12;
/** the time a step of `sealing` reads slices for at most (ms, by `perfClock`): 12 slices by the doorway, their rays
 *  at the room's merged meshes, were still a step of 11 to 14 */
const SEAL_MS = 3;
/** the times over a body is kept off the stretches it comes to, each frame */
const KEEP_PASSES = 4;
/** the heights what bounds the floor is read at (m): a knee, a hip, a head (a banner's hem hangs at 1.5 m) */
const HEIGHTS = [0.4, 1.0, 1.7];
/** where the wall leaves a gap (between the thicket's bushes), how far past its face a body may go (m) */
const PAST_FACE = 0.6;
/** a body past the line is put back on its nearest point within this many slices beyond those its circle spans */
const PAST_BINS = 8;
/** a gate's portal, across its opening (m out from the middle: the gate stands 0.8 m out, its membrane 0.1 m in) */
const GATE_PLANE = WALL_R + 0.7;

/** What a part of the wall is to what moves: a surface both walk up to and fly into, what stands beyond the wall
 *  (flown into: the trees' trunks), foliage (walked into, flown through: the thicket's leaves), or a line a body is
 *  kept off alone, drawn nowhere, which nothing that flies meets and the camera passes (a loft's edge, a piece of
 *  furniture's footprint: world/homeLoft.ts). */
export type WallUse = 'wall' | 'beyond' | 'foliage' | 'keep';

/** What a flight met: where, the face's normal there (turned to the flight), the share of the step it went before it
 *  met it, and whether it's stone (an arrow glances off) or not (it goes in). */
export interface WallHit {
  point: Vec3;
  normal: Vec3;
  t: number;
  stone: boolean;
  /** the name of the mesh it met (`FENCE`: a fence) */
  name: string;
}

export const wallHit = (): WallHit => ({ point: new Vec3(), normal: new Vec3(), t: 0, stone: false, name: '' });

/** The name of a fence's meshes (the village's palisade): hiding the hero, it opens its own hole alone, not the
 *  houses' beside it (`core/heroHidden.ts`). */
export const FENCE = 'fence';

/** The name of a mesh in the wall that stands free (the notice board): hiding the hero, it thins as the props do, not as
 *  what's built. */
export const STANDS_FREE = 'standsFree';
const _standPos = { x: 0, z: 0 };

/** What the name of a part between two rooms begins with (a lodgers' partition upstairs in the tavern, a door shut in it):
 *  nothing is used through one (`Wall.divided`), where a counter, a railing or a table is reached over. */
export const DIVIDER = 'divider';

/** A part of the wall: its geometry where it stands, the sphere round it there, what it's made of and what it is;
 *  met by its convex hull's planes (`hull`, in its own frame: `inverse` takes the world there), else its triangles. */
interface Part {
  geometry: Geometry;
  matrix: Mat4;
  sphere: Sphere;
  /** the box round it where it stands, the world's axes (what a ray enters first: `entersAt`) */
  box: Box3;
  stone: boolean;
  use: WallUse;
  /** the mesh it came from (what bounds the floor, as `boundAt` says it) */
  name: string;
  hull?: Float32Array;
  inverse?: Mat4;
  /** a hulled part's outline on the floor, which a body is kept off (`outline.ts`), and its hull's geometry */
  outline?: Outline | null;
  hullGeometry?: Geometry;
  /** the last cast that looked at it (each part once a cast) */
  seen: number;
  /** the floor of two a body is kept off it on (`Relief.upper`, world/ground.ts): true the upper, false the lower;
   *  unset, both */
  aloft?: boolean;
  /** whether a cast passes it now (Homestead's loft's floor, while the hero stands under it: the camera rises through
   *  it, the loft cut away over him, world/homeLoft.ts, where pressed under it the camera sat on his head); or the
   *  name its test is set by on the page (`letPass`: a room built in a worker, #1506), met till then */
  passes?: Passes;
  /** whether it's away now (a door's leaf, where it isn't standing: `Wall.swing`), and whether it's away to a body
   *  planning its way, where that's another matter: a shut door is opened as he comes to it (`Wall.standsOnWay`) */
  away?: boolean;
  awayOnWay?: boolean;
}

/** A part's test of whether a cast passes it now, or the name it's set by on the page (`Wall.letPass`). */
export type Passes = (() => boolean) | string;

/** A surface a ray met: how far along it, where, its face's normal there (in the world), and the part it's on. */
interface Met {
  distance: number;
  point: Vec3;
  normal: Vec3;
  part: Part;
}

const _m = new Mat4(), _v = new Vec3(), _d = new Vec3(), _c = new Vec3();
const ray = new Raycaster();
const hits: Hit[] = [];
/** the nearest surface a cast has met so far (`nearest`) */
const met: Met = { distance: 0, point: new Vec3(), normal: new Vec3(), part: null! };
const _from = new Vec3(), _along = new Vec3(), _normal = new Mat3();
const _enters = new Vec3();
/** how much nearer a part's box is taken to be entered than worked out (m): a surface on the box's face is met no
 *  nearer than the box, and rounding mustn't put it a hair past a surface met on another part at that distance */
const ENTERS_SLACK = 1e-6;
/** a stretch of the line round the floor (`stretch`, `nearestOn`) */
const _stretch = { ax: 0, az: 0, dx: 0, dz: 0, nx: 0, nz: 0, cx: 0, cz: 0 };

/** the parts a ray enters the spheres of, and how far along it (`nearest`) */
const near: { part: Part; enters: number }[] = [];
/** a mesh each part is cast against as (its geometry and matrix put on it) */
const proxy = new Mesh(undefined, new UnlitMaterial({ side: DoubleSide }));

const binOf = (angle: number): number => {
  const k = Math.floor((((angle % TAU) + TAU) % TAU) / TAU * BINS);
  return Math.min(BINS - 1, k);
};
const angleOf = (bin: number): number => ((bin + 0.5) / BINS) * TAU;

/** Whether a material draws a surface: opaque (cut out only for foliage, its leaf cards), seen from outside. */
function drawsSurface(material: Material | Material[], use: WallUse): boolean {
  const m = Array.isArray(material) ? material[0] : material;
  // (what thins by blending stands as solid as ever: taken for glass, from play, "can walk through buildings too")
  const thinned = thinsByBlending(m);
  if (m.side === BackSide || (!thinned && (m.transparent || m.blending !== NormalBlending))) return false;
  return use === 'foliage' || m.alphaTest === 0;
}

/** How far out a gate's portal is along `angle` (m): a plane across its opening. */
const portalAt = (angle: number): number => {
  const gate = Math.round(angle / (TAU / 4)) * (TAU / 4);
  return GATE_PLANE / Math.cos(angle - gate);
};

export class Wall {
  private parts: Part[] = [];
  private bins: Part[][] = Array.from({ length: BINS }, () => []);
  /** the parts with an outline a body is kept off, by the slices they cross */
  private outlined: Part[][] = Array.from({ length: BINS }, () => []);
  /** each slice's point (x, z) on the line a body is kept inside of (what bounds the floor but the outlined parts),
   *  at its middle angle */
  private edge = new Float32Array(BINS * 2);
  /** how far out each slice's point on that line is (m) */
  private limit = new Float32Array(BINS);
  /** how far out each slice's point is (m) */
  private reach = new Float32Array(BINS);
  /** the part that bounds each slice, and the height it was met at (m), if one does */
  private bounds: ({ part: Part; y: number } | null)[] = new Array(BINS).fill(null);
  /** the nearest any part comes to the middle (m): a step nearer than that meets nothing */
  private inner = Infinity;
  /** the furthest what bounds the floor reaches (m), cached in `sealing` so `most` is O(1) */
  private furthest = 0;
  /** the nearest the line a body is kept inside of, or an outline, comes to the middle (m) */
  private least = Infinity;
  private innerRadius = 0;
  private casts = 0;
  /** the parts nothing is used through (`DIVIDER`) */
  private dividers: Part[] = [];
  private onWay = false;

  /** `outTo`: how far out a body may go at most (m), where it bounds a floor wider than its place's own (the chair
   *  field's room, data/houses/chairs.ts); its place's face otherwise */
  constructor(private readonly biome: PlaceId, private readonly outTo = 0) {}

  /** Every part whose pass test was named `key` given `test` (a room built in a worker: its builder names the test,
   *  the page has it). */
  letPass(key: string, test: () => boolean): void {
    for (const part of this.parts) if (part.passes === key) part.passes = test;
  }

  /** Every part's geometry, once each: what the wall is cast against (the dedicated server keeps their places alone,
   *  src/headless). */
  geometries(): Set<Geometry> {
    return new Set(this.parts.map((part) => part.geometry));
  }

  /** `geometry` placed by `matrix` (in the arena's frame) as a part of the wall (met by `hull`'s planes if given).
   *  When `rayOnly` is true, `hull` accelerates raycasts (`meetHull`) without turning the part into a standalone
   *  `outline`, so outer perimeter walls (e.g. palisade logs) still bound `limit` identically to triangle casts. */
  addGeometry(geometry: Geometry, matrix: Mat4, stone: boolean, use: WallUse = 'wall',
    hull?: Float32Array, name = '', aloft?: boolean, passes?: Passes, rayOnly = false): void {
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const sphere = geometry.boundingSphere!.clone().applyMatrix4(matrix);
    const box = geometry.boundingBox!.clone().applyMatrix4(matrix);
    const inverse = hull && matrix.clone().invert();
    const hullGeometry = hull && !rayOnly ? geometry : undefined;
    this.parts.push({ geometry, matrix: matrix.clone(), sphere, box, stone, use, name, hull, inverse, hullGeometry, seen: -1, aloft, passes });
  }

  /**
   * Every mesh drawing a surface in `object` as it stands now, each instance of an instanced one (before it's culled:
   * its culling moves them); `hulled`, each by its convex hull (a rock: round enough), `'ray'` for convex perimeter
   * meshes that use hull planes for raycasts while still bounding `limit`, or by the hulls of the pieces
   * it's made of, in its frame (a bush's lumps: one hull round all three spanned the hollows between them, and an
   * arrow stood in the air 0.3 m over the leaves). `aloft`: a body is kept off it on that floor of two alone
   * (`Part.aloft`); `passes`: a cast passes it while this says so (`Part.passes`).
   */
  add(object: Node, stone: boolean, use: WallUse = 'wall', hulled: boolean | 'ray' | Geometry[] = false, aloft?: boolean,
    passes?: Passes): void {
    object.updateWorldMatrix(true, true);
    const rayOnly = hulled === 'ray';
    object.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh || !drawsSurface(mesh.material, use)) return;
      const instanced = mesh as InstancedMesh;
      const hulls = Array.isArray(hulled) ? hulled.map(hullOf) : hulled ? [hullOf(mesh.geometry)] : undefined;
      const place = (matrix: Mat4) => {
        if (!hulls) this.addGeometry(mesh.geometry, matrix, stone, use, undefined, mesh.name, aloft, passes);
        else for (const hull of hulls) this.addGeometry(hull.geometry, matrix, stone, use, hull.planes, mesh.name, aloft, passes, rayOnly);
      };
      if (!instanced.isInstancedMesh) {
        place(mesh.matrixWorld);
        return;
      }
      for (let i = 0; i < instanced.count; i++) {
        instanced.getMatrixAt(i, _m);
        place(_m.premultiply(mesh.matrixWorld));
      }
    });
  }

  /** Every part of `other` (unsealed or not) added to this one, moved by `matrix` (in this one's frame): two rooms of
   *  one house joined into one scene (world/houseScene.ts), each built as its own room. */
  take(other: Wall, matrix: Mat4): void {
    for (const _ of this.taking(other, matrix)) { /* each step at once */ }
  }

  /** `take` a step at a time, a step each `SEAL_MS` (a part's hull is made as it's taken: the Homestead's two walls
   *  taken whole were most of a piece of 12 ms on the page, #1506). */
  *taking(other: Wall, matrix: Mat4): Generator<void, void, undefined> {
    let since = perfClock.now();
    for (const part of other.parts) {
      if (perfClock.now() - since >= SEAL_MS) {
        yield;
        since = perfClock.now();
      }
      const placed = new Mat4().multiplyMatrices(matrix, part.matrix);
      this.addGeometry(part.geometry, placed, part.stone, part.use, part.hull, part.name, part.aloft, part.passes);
    }
  }

  /** Its parts sorted into the slices they cross, and what bounds the floor read: once, after the biome is built. */
  seal(): void {
    for (const _ of this.sealing()) { /* each step at once */ }
  }

  /** `seal` a step at a time: its parts sorted, then `SEAL_STEP` of its slices read a step (a house's two rooms
   *  joined on the page, world/houseScene.ts: sealed whole, the Homestead's wall was a piece of 43 ms there). */
  *sealing(partsPerStep = Infinity): Generator<void, void, undefined> {
    this.dividers = this.parts.filter((part) => part.name.startsWith(DIVIDER));
    let nearest = Infinity;
    let sorting = perfClock.now();
    let sorted = 0;
    for (const part of this.parts) {
      // A server clock can stay still for the whole tick. Bound that work by part count too.
      if (sorted === partsPerStep || perfClock.now() - sorting >= SEAL_MS) {
        yield;
        sorting = perfClock.now();
        sorted = 0;
      }
      this.sort(part, this.bins);
      sorted++;
      if (!part.hullGeometry || part.use === 'beyond') continue;
      part.outline = outlineOf(part.hullGeometry, part.matrix, HEIGHTS);
      if (!part.outline) continue;
      this.sort(part, this.outlined);
      nearest = Math.min(nearest, Math.hypot(part.sphere.center.x, part.sphere.center.z) - part.sphere.radius);
    }
    const bounds = (part: Part) => part.use !== 'beyond';
    let since = perfClock.now();
    let maxReach = 0;
    for (let bin = 0; bin < BINS; bin++) {
      if (bin % SEAL_STEP === 0 || perfClock.now() - since >= SEAL_MS) {
        yield;
        since = perfClock.now();
      }
      const angle = angleOf(bin);
      // (the outlined parts' hulls met only short of what else bounds it: the gates' triangles, met one by one, were
      // most of the time it took, and cast twice)
      const limit = this.reachOut(bin, (part) => bounds(part) && !part.outline, this.farthest(bin));
      const r = this.reachOut(bin, (part) => !!part.outline, limit);
      this.reach[bin] = r;
      if (r > maxReach) maxReach = r;
      this.limit[bin] = limit;
      this.edge[bin * 2] = Math.cos(angle) * limit;
      this.edge[bin * 2 + 1] = Math.sin(angle) * limit;
    }
    this.furthest = maxReach;
    this.least = Math.min(nearest, ...this.limit);
    // Even the chord joining two adjacent bins lies outside this circle.
    this.innerRadius = Math.min(...this.limit) * Math.cos(Math.PI / BINS) - 1e-3;
  }

  /** `part` into `bins`, the slices its sphere crosses. */
  private sort(part: Part, bins: Part[][]): void {
    const { center, radius } = part.sphere;
    const d = Math.hypot(center.x, center.z);
    if (part.use !== 'foliage') this.inner = Math.min(this.inner, d - radius);
    if (d <= radius) {
      for (const bin of bins) bin.push(part);
      return;
    }
    const at = Math.atan2(center.z, center.x), span = Math.asin(radius / d);
    const from = binOf(at - span), count = (binOf(at + span) - from + BINS) % BINS;
    for (let k = 0; k <= count; k++) bins[(from + k) % BINS].push(part);
  }

  /** The furthest a body may go out from the middle along a slice (m): a little past the wall's face, and in a gate's
   *  opening to its portal. */
  private farthest(bin: number): number {
    if (this.outTo) return this.outTo;
    const angle = angleOf(bin), face = faceAt(this.biome, angle);
    const gate = pastWall(this.biome, Math.cos(angle) * face, Math.sin(angle) * face, _v).gate;
    return gate ? portalAt(angle) : face + PAST_FACE;
  }

  /** How far out from the middle a body may go along a slice: to the nearest surface of the parts that `count` at a
   *  body's heights, no further than `reach`. */
  private reachOut(bin: number, counts: (part: Part) => boolean, reach: number): number {
    const angle = angleOf(bin);
    const dir = _d.set(Math.cos(angle), 0, Math.sin(angle));
    for (const y of HEIGHTS) {
      ray.set(_c.set(0, y, 0), dir);
      ray.near = 0;
      ray.far = reach;
      if (!this.nearest(this.bins[bin], counts)) continue;
      reach = met.distance;
      this.bounds[bin] = { part: met.part, y };
    }
    return reach;
  }

  /** Whether `ray` meets a surface among those of `parts` that `counts`, the nearest into `met`: the parts taken in
   *  the order the ray enters their spheres, until the next is entered further on than a surface met. */
  private nearest(parts: Part[], counts: (part: Part) => boolean): boolean {
    const stamp = ++this.casts;
    near.length = 0;
    for (const part of parts) {
      if (part.seen === stamp || !counts(part)) continue;
      part.seen = stamp;
      const enters = this.entersAt(part);
      if (enters >= 0) near.push({ part, enters });
    }
    near.sort((a, b) => a.enters - b.enters);
    met.distance = Infinity;
    for (const { part, enters } of near) {
      if (enters > met.distance) break;
      if (part.hull) this.meetHull(part);
      else this.meetTriangles(part);
    }
    return met.distance < Infinity;
  }

  /** `ray` met against `part`'s hull, into `met` if it's the nearest yet. */
  private meetHull(part: Part): void {
    _from.copy(ray.ray.origin).applyMatrix4(part.inverse!);
    _along.copy(ray.ray.origin).addScaledVector(ray.ray.direction, ray.far).applyMatrix4(part.inverse!).sub(_from);
    const share = entersHull(part.hull!, _from, _along, _v);
    if (share < 0 || share * ray.far >= met.distance) return;
    met.distance = share * ray.far;
    met.point.copy(ray.ray.origin).addScaledVector(ray.ray.direction, met.distance);
    if (_v.lengthSq() > 0) met.normal.copy(_v).applyMatrix3(_normal.getNormalMatrix(part.matrix)).normalize();
    else met.normal.copy(ray.ray.direction).negate();
    met.part = part;
  }

  /** `ray` met against `part`'s triangles, into `met` if it's the nearest yet. */
  private meetTriangles(part: Part): void {
    proxy.geometry = part.geometry;
    proxy.matrixWorld.copy(part.matrix);
    hits.length = 0;
    proxy.raycast(ray, hits);
    for (const at of hits) {
      if (at.distance >= met.distance) continue;
      met.distance = at.distance;
      met.point.copy(at.point);
      if (at.face) met.normal.copy(at.face.normal).transformDirection(part.matrix);
      else met.normal.copy(ray.ray.direction).negate();
      met.part = part;
    }
  }

  /**
   * How far along the ray it enters `part`'s box (0 from inside it), or -1 if it doesn't within its reach: its sphere
   * first, which is quicker to miss. By the sphere alone, a room's walls (each run of plaster, panel and rail 11 m
   * long round its middle) were entered at 0 by every ray, each met triangle by triangle: a room's seal was 135 ms
   * at the boot, four rooms 2 to 5 s on a CPU slowed four times (`npm run lab -- seals`). By its box, the wall the ray
   * points at is met first and the others are entered past it.
   */
  private entersAt(part: Part): number {
    const { center, radius } = part.sphere;
    if (ray.ray.distanceSqToPoint(center) > radius * radius) return -1;
    // (from inside the box, at once: three's `intersectBox` says where the ray leaves it then, and an arrow's step
    // begun inside a bush's box took its far side for where it entered, met the leaves no more and stood in the air)
    if (part.box.containsPoint(ray.ray.origin)) return 0;
    const at = ray.ray.intersectBox(part.box, _enters);
    if (!at) return -1;
    const enters = Math.max(0, at.distanceTo(ray.ray.origin) - ENTERS_SLACK);
    return enters <= ray.far ? enters : -1;
  }

  /** How far out from the middle what bounds the floor is towards (x, z) (m), between the slices' points. */
  reachAt(x: number, z: number): number {
    const k = (((Math.atan2(z, x) % TAU) + TAU) % TAU) / TAU * BINS - 0.5;
    const i = Math.floor(k), f = k - i;
    return this.reach[(i + BINS) % BINS] * (1 - f) + this.reach[(i + 1) % BINS] * f;
  }

  /** How far out what a body mustn't push on into is towards (x, z) (m): an arena's rim. Where the layout is free, only
   *  the line that bounds it: read out from the middle, what's built in it passes for a rim to whoever is short of it. */
  rimAt(x: number, z: number): number {
    return this.isFree ? this.limitAt(x, z) : this.reachAt(x, z);
  }

  /** The parts named `name`, to have their use changed for a while (tools/lab: a canary's fault). */
  named(name: string): { use: WallUse }[] {
    return this.parts.filter((part) => part.name === name);
  }

  /** Whether a body on floor `up` is kept off `part` now. */
  private keepsOff(part: Part, up: boolean): boolean {
    if (this.onWay ? part.awayOnWay ?? part.away : part.away) return false;
    return part.aloft === undefined || part.aloft === up;
  }

  /** The parts named `name` away or back (a door's leaf as it opens and shuts), `onWay` what they are to a body
   *  planning its way: the grids it plans on are kept, so that never changes. */
  swing(name: string, away: boolean, onWay: boolean): void {
    for (const part of this.parts) {
      if (part.name !== name) continue;
      part.away = away;
      part.awayOnWay = onWay;
    }
  }

  /** `standsIn` with every door as a body planning its way takes it. */
  standsOnWay(x: number, z: number, radius: number, tolerance: number): boolean {
    this.onWay = true;
    const stands = this.standsIn(x, z, radius, tolerance);
    this.onWay = false;
    return stands;
  }

  /** Whether a wall between two rooms, or a door shut in one, stands between (`x0`, `z0`) and (`x1`, `z1`) on floor
   *  `up`: what's at one isn't used from the other ("not supposed to lie down on bed in another room, option should not
   *  be offered (any prop through a wall)", Victor's, 1 Jan 2027). */
  divided(x0: number, z0: number, x1: number, z1: number, up = standsAloft()): boolean {
    if (!this.dividers.length) return false;
    const long = Math.hypot(x1 - x0, z1 - z0);
    if (long < 1e-6) return false;
    return this.dividers.some((part) => part.outline && !part.away && (part.aloft === undefined || part.aloft === up)
      && entersOutline(part.outline, x0, z0, (x1 - x0) / long, (z1 - z0) / long) < long);
  }

  /** How far out the floor goes at each slice's middle, from +x towards +z (m): what `reachAt` reads between. */
  get reaches(): Readonly<Float32Array> {
    return this.reach;
  }

  /** What bounds the floor towards (x, z): the mesh, what it is to what moves, and the height it was met at (m); null
   *  where the wall's face or a gate's portal does. */
  boundAt(x: number, z: number): { name: string; use: WallUse; y: number } | null {
    const bound = this.bounds[binOf(Math.atan2(z, x))];
    return bound && { name: bound.part.name, use: bound.part.use, y: bound.y };
  }

  /** The nearest any part comes to the middle (m): nearer than that, nothing of it stands. */
  get near(): number {
    return this.inner;
  }

  /** Each part a blow meets (not foliage) whose sphere reaches over the box from (`x0`, `z0`) to (`x1`, `z1`) seen
   *  from above, its geometry and where it stands. */
  solidsOver(x0: number, z0: number, x1: number, z1: number,
    visit: (geometry: Geometry, matrix: Mat4) => void): void {
    for (const part of this.parts) {
      if (part.use === 'foliage' || part.use === 'keep') continue;
      const { center, radius } = part.sphere;
      const dx = Math.max(x0 - center.x, 0, center.x - x1), dz = Math.max(z0 - center.z, 0, center.z - z1);
      if (dx * dx + dz * dz <= radius * radius) visit(part.geometry, part.matrix);
    }
  }

  /** The furthest what bounds the floor reaches (m): the floor a grid over it must cover. */
  get most(): number {
    return this.furthest;
  }

  /** Fast test for whether a body of `radius` at `(x, z)` is moved less than `tolerance` by `keepIn`: rejects points
   *  outside the boundary in one stretch check without running `ontoLine` or multi-pass projection, and accepts points
   *  clear of every stretch and outline on the first pass. Matches `keepIn` + distance `< tolerance` exactly. */
  standsIn(x: number, z: number, radius: number, tolerance: number): boolean {
    const r = Math.hypot(x, z);
    if (r + radius < this.least || r < 1e-6) return true;
    const pos = _standPos;
    pos.x = x;
    pos.z = z;
    if (this.past(pos)) return false;
    const span = Math.ceil((Math.asin(Math.min(1, radius / Math.max(r, radius))) / TAU) * BINS) + 1;
    const middle = binOf(Math.atan2(z, x));
    const r2 = radius * radius;
    const clear = Math.max(0, radius - tolerance);
    const clear2 = clear * clear;
    let borderline = false;
    for (let k = -span; k < span; k++) {
      const s = this.nearestOn(pos, (middle + k + BINS) % BINS);
      const ox = x - s.cx, oz = z - s.cz;
      const d2 = ox * ox + oz * oz;
      if (d2 <= clear2) return false;
      if (d2 < r2) borderline = true;
    }
    const up = standsAloft();
    const stamp = ++this.casts;
    let moved = false;
    for (let k = -span; k <= span; k++) {
      for (const part of this.outlined[(middle + k + BINS) % BINS]) {
        if (part.seen === stamp) continue;
        part.seen = stamp;
        if (!this.keepsOff(part, up)) continue;
        const bx = pos.x, bz = pos.z;
        pushOff(part.outline!, pos, radius);
        if (pos.x !== bx || pos.z !== bz) {
          moved = true;
          const dx = pos.x - x, dz = pos.z - z;
          if (dx * dx + dz * dz >= tolerance * tolerance) return false;
        }
      }
    }
    if (!borderline && !moved) return true;
    pos.x = x;
    pos.z = z;
    this.keepIn(pos, radius);
    return Math.hypot(pos.x - x, pos.z - z) < tolerance;
  }

  /** A body of `radius` at `pos` kept inside what bounds the floor and off it by its radius: back onto the line if
   *  it's past it, then off each stretch of the line its circle comes to (a buttress's side, a bush's flank), away
   *  from the stretch's nearest point. (Judged by each stretch's side alone, a body in a gap between two bushes, past
   *  one stretch's end, was taken for through it and put back on its inner side: thrown up to 1.7 m in a frame, and
   *  held in the gap.) */
  keepIn(pos: { x: number; z: number }, radius: number): void {
    const r = Math.hypot(pos.x, pos.z);
    if (r + radius < this.least || r < 1e-6) return;
    const span = Math.ceil((Math.asin(Math.min(1, radius / Math.max(r, radius))) / TAU) * BINS) + 1;
    const up = standsAloft();
    // (a few times over: in a notch, kept off one side onto the other once a frame, he crept into it for seconds)
    for (let pass = 0; pass < KEEP_PASSES; pass++) {
      const x = pos.x, z = pos.z;
      const middle = binOf(Math.atan2(z, x));
      if (this.past(pos)) this.ontoLine(pos, radius, middle, span + PAST_BINS);
      for (let k = -span; k < span; k++) this.offStretch(pos, radius, (middle + k + BINS) % BINS);
      const stamp = ++this.casts;
      for (let k = -span; k <= span; k++) {
        for (const part of this.outlined[(middle + k + BINS) % BINS]) {
          if (part.seen === stamp) continue;
          part.seen = stamp;
          if (!this.keepsOff(part, up)) continue;
          pushOff(part.outline!, pos, radius);
        }
      }
      // The next pass visits the same stretches and outlines in the same order at this position.
      // Keep iterating even for a tiny correction in a notch. Signed zero also matters to atan2.
      if (Object.is(pos.x, x) && Object.is(pos.z, z)) break;
    }
  }

  /** Braking distance straight out from the middle (m). At an arena rim both shoulders look for the wall too.
   *  Where the layout is free, only the line that bounds it: what's built stands any way round there (`faceAhead`). */
  roomOut(x: number, z: number, radius: number): number {
    const r = Math.hypot(x, z);
    if (r < 1e-6) return Infinity;
    const ux = x / r, uz = z / r;
    let room = this.limitAt(x, z) - radius - r;
    if (this.isFree) return room;
    const span = Math.ceil((Math.asin(Math.min(1, radius / Math.max(r, radius))) / TAU) * BINS) + 1;
    const middle = binOf(Math.atan2(z, x));
    const stamp = ++this.casts, up = standsAloft();
    for (let k = -span; k <= span; k++) {
      for (const part of this.outlined[(middle + k + BINS) % BINS]) {
        if (part.seen === stamp) continue;
        part.seen = stamp;
        if (!this.keepsOff(part, up)) continue;
        for (let side = -1; side <= 1; side++) {
          const sx = x - uz * radius * side, sz = z + ux * radius * side;
          room = Math.min(room, entersOutline(part.outline!, sx, sz, ux, uz) - radius);
        }
      }
    }
    return room;
  }

  /** What's built about a layout of its own (the village, the castle), not a rim round an arena. */
  private get isFree(): boolean { return wallShape(this.biome) === 'free'; }

  /** The first face a body of `radius` going along (ux, uz) meets within `reach` of it, in `met`; false where nothing's
   *  before it, or the wall is an arena's rim (`roomOut`). Read out from the middle as a rim is, the side of the castle's
   *  garden gate stood before whoever walked through it: he was braked and turned aside all the way, his legs thrown. */
  faceAhead(x: number, z: number, ux: number, uz: number, radius: number, reach: number, met: FaceMet): boolean {
    if (!this.isFree) return false;
    const r = Math.hypot(x, z);
    const span = Math.min(BINS / 2, Math.ceil((Math.asin(Math.min(1, (radius + reach) / Math.max(r, radius + reach))) / TAU) * BINS) + 1);
    const middle = binOf(Math.atan2(z, x));
    const stamp = ++this.casts, up = standsAloft();
    met.along = reach;
    for (let k = -span; k < span; k++) {
      for (const part of this.outlined[(middle + k + BINS) % BINS]) {
        if (part.seen === stamp) continue;
        part.seen = stamp;
        if (!this.keepsOff(part, up)) continue;
        facesBefore(part.outline!, x, z, ux, uz, radius, met);
      }
    }
    return met.along < reach;
  }

  /** How far out the line a body is kept inside of is towards (x, z) (m), between the slices' points. */
  private limitAt(x: number, z: number): number {
    const k = (((Math.atan2(z, x) % TAU) + TAU) % TAU) / TAU * BINS - 0.5;
    const i = Math.floor(k), f = k - i;
    return this.limit[(i + BINS) % BINS] * (1 - f) + this.limit[(i + 1) % BINS] * f;
  }

  /** The stretch of the line a point's angle falls in: from slice `bin`'s point to the next's. */
  private stretchAt(x: number, z: number): number {
    const k = Math.floor((((Math.atan2(z, x) % TAU) + TAU) % TAU) / TAU * BINS - 0.5);
    return (k + BINS) % BINS;
  }

  /** Mark cells certainly clear of the boundary and every outline. The planner
   *  still asks standsIn for the cells left undecided and stamps obstacles last. */
  clearInterior(open: Uint8Array, n: number, cell: number, pad: number, up: boolean, undecided: number): void {
    const half = n * cell / 2;
    const radius = this.innerRadius - pad;
    if (radius <= 0) return;
    for (let j = 1; j < n - 1; j++) {
      const z = (j + 0.5) * cell - half;
      if (Math.abs(z) >= radius) continue;
      const width = Math.sqrt(radius * radius - z * z);
      const start = Math.max(1, Math.ceil((half - width) / cell - 0.5));
      open.fill(1, j * n + start, (j + 1) * n - start);
    }
    for (const part of this.parts) {
      if (!part.outline || !this.keepsOff(part, up)) continue;
      const { points } = part.outline;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < points.length; i += 2) {
        x0 = Math.min(x0, points[i]);
        x1 = Math.max(x1, points[i]);
        z0 = Math.min(z0, points[i + 1]);
        z1 = Math.max(z1, points[i + 1]);
      }
      const start = Math.max(1, Math.floor((x0 - pad + half) / cell));
      const end = Math.min(n - 1, Math.ceil((x1 + pad + half) / cell));
      if (end <= start) continue;
      const bottom = Math.min(n - 1, Math.ceil((z1 + pad + half) / cell));
      for (let j = Math.max(1, Math.floor((z0 - pad + half) / cell)); j < bottom; j++) {
        open.fill(undecided, j * n + start, j * n + end);
      }
    }
  }

  /** Whether `pos` is past the line: on the outer side of the stretch its angle falls in (the floor seen from the
   *  middle, the stretches round it, so a point is past the line just where it's past that one). */
  private past(pos: { x: number; z: number }): boolean {
    const stretch = this.stretch(this.stretchAt(pos.x, pos.z));
    return (pos.x - stretch.ax) * stretch.nx + (pos.z - stretch.az) * stretch.nz < 0;
  }

  /** A body past the line put back on its nearest point among the stretches `reach` slices either side of slice
   *  `middle`, and in off it by `radius`. */
  private ontoLine(pos: { x: number; z: number }, radius: number, middle: number, reach: number): void {
    let best = Infinity, bx = pos.x, bz = pos.z;
    for (let k = -reach; k < reach; k++) {
      const stretch = this.nearestOn(pos, (middle + k + BINS) % BINS);
      const off = Math.hypot(pos.x - stretch.cx, pos.z - stretch.cz);
      if (off >= best) continue;
      best = off;
      bx = stretch.cx + stretch.nx * radius;
      bz = stretch.cz + stretch.nz * radius;
    }
    pos.x = bx;
    pos.z = bz;
  }

  /** A body inside the line kept off the stretch from slice `bin`'s point to the next's: away from its nearest point
   *  on it (round a corner, straight away from the corner). */
  private offStretch(pos: { x: number; z: number }, radius: number, bin: number): void {
    const stretch = this.nearestOn(pos, bin);
    const ox = pos.x - stretch.cx, oz = pos.z - stretch.cz, off = Math.hypot(ox, oz);
    if (off >= radius) return;
    const away = off > 1e-6;
    pos.x = stretch.cx + (away ? ox / off : stretch.nx) * radius;
    pos.z = stretch.cz + (away ? oz / off : stretch.nz) * radius;
  }

  /** The stretch from slice `bin`'s point to the next's (`_stretch`): its start and normal into the arena (the slices
   *  run anticlockwise, so it's to their left). */
  private stretch(bin: number): typeof _stretch {
    const next = (bin + 1) % BINS;
    _stretch.ax = this.edge[bin * 2];
    _stretch.az = this.edge[bin * 2 + 1];
    _stretch.dx = this.edge[next * 2] - _stretch.ax;
    _stretch.dz = this.edge[next * 2 + 1] - _stretch.az;
    const length = Math.hypot(_stretch.dx, _stretch.dz) || 1e-9;
    _stretch.nx = -_stretch.dz / length;
    _stretch.nz = _stretch.dx / length;
    return _stretch;
  }

  /** The stretch from slice `bin`'s point to the next's, with its point nearest `pos` (`cx`, `cz`). */
  private nearestOn(pos: { x: number; z: number }, bin: number): typeof _stretch {
    const s = this.stretch(bin);
    const length2 = s.dx * s.dx + s.dz * s.dz || 1e-9;
    const along = Math.min(1, Math.max(0, ((pos.x - s.ax) * s.dx + (pos.z - s.az) * s.dz) / length2));
    s.cx = s.ax + s.dx * along;
    s.cz = s.az + s.dz * along;
    return s;
  }

  /** The first surface of the wall or beyond it the step from `a` to `b` meets, into `hit`; false if none. `foliage`:
   *  the thicket's leaves too (the camera keeps off them; an arrow flies through). A part is passed while its own
   *  `passes` says so, but in a cast `whole` (a staged camera's flight, which the deck it would pass hides). */
  cast(a: Vec3, b: Vec3, hit: WallHit, foliage = false, whole = false): boolean {
    if (Math.max(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z)) < this.inner) return false;
    const length = _d.subVectors(b, a).length();
    if (length < 1e-6) return false;
    ray.set(a, _d.divideScalar(length));
    ray.near = 0;
    ray.far = length;
    const meets = (part: Part): boolean => part.use !== 'keep' && (foliage || part.use !== 'foliage') && (whole || typeof part.passes !== 'function' || !part.passes());
    if (!this.nearest(this.partsAlong(a, b), meets)) return false;
    hit.point.copy(met.point);
    hit.t = met.distance / length;
    hit.stone = met.part.stone;
    hit.name = met.part.name;
    hit.normal.copy(met.normal);
    if (hit.normal.dot(_d) > 0) hit.normal.negate();
    return true;
  }

  /** The parts in the slices the step from `a` to `b` crosses (all of them for a step across the middle). */
  private partsAlong(a: Vec3, b: Vec3): Part[] {
    const from = Math.atan2(a.z, a.x), to = Math.atan2(b.z, b.x);
    const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    if (Math.abs(turn) > 0.5) return this.parts;
    const first = binOf(turn > 0 ? from : to), count = Math.ceil((Math.abs(turn) / TAU) * BINS) + 1;
    const parts: Part[] = [];
    for (let k = 0; k <= count; k++) parts.push(...this.bins[(first + k) % BINS]);
    return parts;
  }
}
