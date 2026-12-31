// `lab runes`: every rune laid on a stone (a mesh marked `userData.runesOnStone`: the sunken stair's, the tunnel
// portal's threads, the Deep's shrines') read against the stone under it, as drawn (Kenneth's round 17: "Some simbols
// are floating thought the crack, attention to detail please"; the stair's runes ran in one strip across the blocks'
// joints). Points every centimetre along each of its triangles' edges and at their middles are cast at the place's
// opaque stone from either side of the mark, along its face's normal: each must find stone within `LIMIT` of it, no
// further off and no deeper in. A point over a joint, a gap or past a worn edge finds stone far off or none, and a
// mark hovering finds it too far. Its canary lays a copy of a rune across a joint and another standing off its face.
import type { Lab, Report } from './lab';
import { floats, Geometry, Mesh, Raycaster, Vec3, type Material, type Node } from './sceneApi.ts';
import { G } from '../../../src/state';
import { drawnInShadowsOnly } from '../../../src/world/culling';
import { MeshBoxes, rayChunks } from './rayChunks';

/** What `lab runes` is asked. */
export interface RunesOptions { canary: boolean }

/** how far a point of a mark may stand off its stone, and how far into it (m) */
const LIMIT = { off: 0.006, into: 0.003 } as const;
/** a ray's start off the mark either way (m), and how far a point is sought along it */
const CAST = { from: 0.05, reach: 0.12 } as const;
/** the step between points along an edge, and how far in from it they're read (m) */
const STEP = 0.01;
const INSET = 0.0005;
/** two pieces of marks closer than this (m, between their boxes) are one rune */
const ONE_RUNE = 0.04;
/** how far round a mark's box the stone that may be under it is looked for (m) */
const AROUND = 0.3;
/** the meshes every place must have runes on, as named where they're built */
const EXPECTED = ['stair glyphs', 'tunnel portal glyphs', 'trial shrine glyphs'] as const;

/** A triangle of a mark, in the world: its corners and its face's normal. */
interface Triangle { corners: [Vec3, Vec3, Vec3]; normal: Vec3 }

/** A rune as read: its middle, the points read, and its worst point (how far off its stone, or none found). */
interface RuneRead {
  middle: Vec3;
  points: number;
  bad: number;
  worst: number | null;
  worstAt: Vec3 | null;
  /** the mesh met at its worst point (none where no stone was found) */
  worstOn: string;
}

/** How far a point stands off its stone (m, into it below 0) and the mesh it was read on. */
interface Reading { off: number; on: string }

/** The triangles `mesh` draws, placed in the world. */
function trianglesOf(mesh: Mesh): Triangle[] {
  const position = mesh.geometry.attributes.position, index = mesh.geometry.index;
  const corner = (i: number): Vec3 => new Vec3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
  const count = index ? index.count : position.count;
  const found: Triangle[] = [];
  for (let k = 0; k + 2 < count; k += 3) {
    const at = (j: number): number => (index ? index.getX(k + j) : k + j);
    const corners: [Vec3, Vec3, Vec3] = [corner(at(0)), corner(at(1)), corner(at(2))];
    const normal = new Vec3().subVectors(corners[1], corners[0]).cross(new Vec3().subVectors(corners[2], corners[0]));
    if (normal.lengthSq() < 1e-12) continue;
    found.push({ corners, normal: normal.normalize() });
  }
  return found;
}

/** The points of a triangle read: every `STEP` along its edges, `INSET` in from them (on an edge a ray may pass
 *  between the triangle a mark lies on and its neighbour: a thread's end flush with its cut's read the stone behind),
 *  and its middle. */
function pointsOf(triangle: Triangle): Vec3[] {
  const [a0, b0, c0] = triangle.corners;
  const middle = a0.clone().add(b0).add(c0).multiplyScalar(1 / 3);
  const points: Vec3[] = [middle];
  for (let e = 0; e < 3; e++) {
    const a = triangle.corners[e], b = triangle.corners[(e + 1) % 3];
    const steps = Math.max(1, Math.ceil(a.distanceTo(b) / STEP));
    for (let s = 0; s < steps; s++) {
      const point = a.clone().lerp(b, s / steps);
      const toMiddle = middle.distanceTo(point);
      points.push(point.lerp(middle, toMiddle > 0 ? Math.min(1, INSET / toMiddle) : 0));
    }
  }
  return points;
}

/** The top node of the place `mesh` stands in (its group under the scene). */
function placeOf(mesh: Node): Node {
  let at: Node = mesh;
  while (at.parent && at.parent !== G.scene) at = at.parent;
  return at;
}

/** Whether `material` is stone a mark can lie on: drawn, opaque, writing its depth. */
function isStone(material: Material): boolean {
  const m = material as Material & { transparent?: boolean; depthWrite?: boolean; colorWrite?: boolean };
  return !m.transparent && m.depthWrite !== false && m.colorWrite !== false;
}

/** The stone round `marks` in their place: its meshes near them, cut into chunks, boxed for the rays. */
function stoneNear(marks: Mesh, place: Node, box: { min: Vec3; max: Vec3 }): MeshBoxes {
  const meshes: Mesh[] = [];
  place.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || mesh === marks || mesh.userData.runesOnStone || drawnInShadowsOnly(mesh)) return;
    if (Array.isArray(mesh.material) || !isStone(mesh.material as Material)) return;
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const own = geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
    const apart = own.min.x > box.max.x + AROUND || own.max.x < box.min.x - AROUND
      || own.min.y > box.max.y + AROUND || own.max.y < box.min.y - AROUND
      || own.min.z > box.max.z + AROUND || own.max.z < box.min.z - AROUND;
    if (!apart) meshes.push(mesh);
  });
  return new MeshBoxes(rayChunks(meshes));
}

/** How far `point` stands off the stone along `normal` (into it below 0), cast from either side; null where no stone
 *  is found within `CAST.reach`. */
function offStone(point: Vec3, normal: Vec3, stone: MeshBoxes, caster: Raycaster): Reading | null {
  let best: Reading | null = null;
  for (const side of [1, -1]) {
    const way = normal.clone().multiplyScalar(-side);
    const from = point.clone().addScaledVector(normal, side * CAST.from);
    caster.set(from, way);
    caster.near = 0;
    caster.far = CAST.reach;
    const hits = caster.intersectObjects(stone.along(from, way, CAST.reach), false);
    if (!hits.length) continue;
    const off = hits[0].distance - CAST.from;
    if (best === null || Math.abs(off) < Math.abs(best.off))
      best = { off, on: hits[0].object.name || 'a mesh unnamed' };
  }
  return best;
}

/** `triangles` grouped into runes: pieces that share corners, then pieces within `ONE_RUNE` of each other. */
function runesOf(triangles: Triangle[]): Triangle[][] {
  const parent = triangles.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const join = (a: number, b: number): void => {
    parent[root(a)] = root(b);
  };
  const boxes = triangles.map((t) => {
    const min = t.corners[0].clone().min(t.corners[1]).min(t.corners[2]);
    const max = t.corners[0].clone().max(t.corners[1]).max(t.corners[2]);
    return { min, max };
  });
  for (let i = 0; i < triangles.length; i++) {
    for (let j = i + 1; j < triangles.length; j++) {
      const a = boxes[i], b = boxes[j];
      const gap = Math.max(a.min.x - b.max.x, b.min.x - a.max.x, a.min.y - b.max.y, b.min.y - a.max.y,
        a.min.z - b.max.z, b.min.z - a.max.z);
      if (gap < ONE_RUNE) join(i, j);
    }
  }
  const groups = new Map<number, Triangle[]>();
  triangles.forEach((t, i) => {
    const r = root(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(t);
  });
  return [...groups.values()];
}

/** One rune read against `stone`. */
function readRune(rune: Triangle[], stone: MeshBoxes, caster: Raycaster): RuneRead {
  const middle = new Vec3();
  let points = 0, bad = 0, worst: number | null = 0, corners = 0, worstAt: Vec3 | null = null, worstOn = '';
  for (const triangle of rune) {
    for (const corner of triangle.corners) {
      middle.add(corner);
      corners++;
    }
    for (const point of pointsOf(triangle)) {
      points++;
      const read = offStone(point, triangle.normal, stone, caster);
      const off = read ? read.off : null;
      const fault = off === null || off > LIMIT.off || off < -LIMIT.into;
      if (fault) bad++;
      if (off === null) {
        if (worst !== null) worstAt = point;
        worst = null;
      } else if (worst !== null && Math.abs(off) > Math.abs(worst)) {
        worst = off;
        worstAt = point;
        worstOn = read!.on;
      }
    }
  }
  return { middle: middle.multiplyScalar(1 / corners), points, bad, worst, worstAt, worstOn };
}

/** Where a point is, in a few words. */
const where = (at: Vec3): string => `(${at.x.toFixed(3)}, ${at.y.toFixed(3)}, ${at.z.toFixed(3)})`;

/** A rune's worst as words. */
const worstWords = (read: RuneRead): string => (read.worst === null ? 'no stone under part of it'
  : `${Math.abs(read.worst * 1000).toFixed(1)} mm ${read.worst >= 0 ? 'off' : 'into'} its stone`)
  + (read.worstAt ? ` at ${where(read.worstAt)}` : '') + (read.worstOn ? `, on "${read.worstOn}"` : '');


/** The canary's marks: a copy of `marks`' first rune slid 0.2 m along its face (across a joint) and one 3 cm off its
 *  face, laid beside it as marks of their own. */
function plantCanaries(marks: Mesh): Mesh[] {
  const first = runesOf(trianglesOf(marks))[0];
  const normal = first[0].normal;
  const along = new Vec3(0, 1, 0).cross(normal);
  if (along.lengthSq() < 1e-6) along.set(1, 0, 0);
  along.normalize();
  const copy = (shift: Vec3, name: string): Mesh => {
    const positions: number[] = [];
    for (const t of first) for (const c of t.corners) positions.push(c.x + shift.x, c.y + shift.y, c.z + shift.z);
    const geometry = new Geometry();
    geometry.setAttribute('position', floats(new Float32Array(positions), 3));
    const mesh = new Mesh(geometry, marks.material as Material);
    mesh.name = name;
    mesh.userData.runesOnStone = true;
    G.scene.add(mesh);
    mesh.updateMatrixWorld(true);
    return mesh;
  };
  return [copy(along.multiplyScalar(0.2), 'canary: across a joint'), copy(normal.clone().multiplyScalar(0.03),
    'canary: off its face')];
}

/** `lab runes`: every rune on a stone, built where it stands (the Deep built if it isn't), read against its stone. */
export async function runesOnStone(lab: Lab, options: RunesOptions): Promise<Report> {
  await G.arena.buildRoom('trialsDeep');
  await lab.step(2);
  G.scene.updateMatrixWorld(true);
  const found: Mesh[] = [];
  G.scene.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh && mesh.userData.runesOnStone) found.push(mesh);
  });
  const problems: string[] = [];
  for (const name of EXPECTED) {
    if (!found.some((mesh) => mesh.name === name)) problems.push(`runes: no "${name}" marked as runes on stone`);
  }
  const planted = options.canary ? plantCanaries(found.find((mesh) => mesh.name === 'stair glyphs')!) : [];
  const lines: string[] = [];
  const caster = new Raycaster();
  for (const marks of [...found, ...planted]) {
    marks.updateMatrixWorld(true);
    const triangles = trianglesOf(marks);
    const box = { min: new Vec3(Infinity, Infinity, Infinity), max: new Vec3(-Infinity, -Infinity, -Infinity) };
    for (const t of triangles)
      for (const c of t.corners) {
        box.min.min(c);
        box.max.max(c);
      }
    const place = planted.includes(marks)
      ? placeOf(found.find(mesh => mesh.name === 'stair glyphs')!)
      : placeOf(marks);
    const stone = stoneNear(marks, place, box);
    const reads = runesOf(triangles).map((rune) => readRune(rune, stone, caster));
    const faulty = reads.filter((read) => read.bad > 0);
    const points = reads.reduce((sum, read) => sum + read.points, 0);
    const worst = reads.reduce(
      (most, read) => Math.max(most, read.worst === null ? Infinity : Math.abs(read.worst)),
      0
    );
    lines.push(
      `${marks.name}: ${reads.length} runes, ${points} points read, ${faulty.length} off their stone; the ` +
        `furthest ${worst === Infinity ? 'over no stone' : `${(worst * 1000).toFixed(1)} mm`} from it`
    );
    for (const read of faulty.slice(0, 12)) {
      lines.push(`  at ${where(read.middle)}: ${read.bad} of ${read.points} points, ${worstWords(read)}`);
    }
    if (!planted.includes(marks) && faulty.length) {
      problems.push(
        `runes: ${faulty.length} of the ${reads.length} runes of "${marks.name}" aren't whole on their stone`
      );
    }
    if (planted.includes(marks) && !faulty.length)
      problems.push(`runes: the canary "${marks.name}" read as on its stone`);
  }
  for (const mesh of planted) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  return { text: lines.join('\n'), problems };
}
