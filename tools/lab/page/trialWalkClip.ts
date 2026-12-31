// `lab trialfight`'s walk: how far a guardian's legs pass through what hangs over them as it walks (round 18, Kenneth
// of 366.png: "no leg clipping through the tabard or plates"). Each frame its thighs' and knees' plates (the meshes on
// those joints, as posed) are read against its tabards and its tassets (the meshes on the joints `models/deepstone.ts`
// names `tabardFront`, `tabardBack`, `tassetL`, `tassetR`), each in that joint's own space:
// - a tabard is a flat plate: a leg's point inside its outline (its vertices' hull, seen face on) and past its face on
//   the body's side is through it, by how far past;
// - a tasset is a shell round the thigh: a leg's point at a height and a way round it the shell covers, further out
//   from its axis than the shell's inside there, is through it, by how much further.
// Its canary holds the tabards and tassets still (`GUARDIAN_WALK.skirts` 0): the thighs must then read through them.
import { Vec3, type Node } from './sceneApi.ts';
import type { Enemy } from '../../../src/entities/enemy';

/** the joints a leg's plates hang on */
const LEG_JOINTS = ['thighL', 'thighR', 'kneeL', 'kneeR'] as const;
/** the most leg points read a frame: every `n`th vertex of the leg's meshes, so a frame reads at most this many */
const LEG_POINTS = 2400;
/** a tasset's shell is binned by the way round (rad) and the height (joint units), its inside the nearest in a bin */
const AROUND_BINS = 16;
const HEIGHT_BINS = 10;

/** A flat plate: its outline (convex, seen face on), its face's two sides (joint space), and which side the body is. */
interface Flat { joint: Node; hull: [number, number][]; near: number; far: number; bodyBelow: boolean }
/** A shell round the thigh: its inside's distance from its axis in each bin it covers (joint space). */
interface Shell { joint: Node; side: 'L' | 'R'; inside: Map<number, number>; top: number; bottom: number }

/** What hangs over a guardian's legs, read once from its model at rest. */
export interface Skirts {
  flats: Flat[];
  shells: Shell[];
  legs: { mesh: Node; joint: string; side: 'L' | 'R'; every: number }[];
}

/** A frame's read: the deepest a leg's point stood through each, in metres of the world. */
export interface ClipFrame { tabard: number; tasset: number; where: string }

const _p = new Vec3();

/** Every vertex of the meshes hung directly on `joint`, in the joint's own space. */
function pointsOn(joint: Node): Vec3[] {
  const points: Vec3[] = [];
  for (const child of joint.children) {
    const position = (child as { geometry?: { attributes: { position?: { count: number } } } }).geometry?.attributes
      .position as
      | { count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number }
      | undefined;
    if (!position) continue;
    child.updateMatrix();
    for (let i = 0; i < position.count; i++) {
      points.push(new Vec3(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(child.matrix));
    }
  }
  return points;
}

/** The convex hull of points on a plane (Andrew's monotone chain), anticlockwise. */
export function hullOf(points: [number, number][]): [number, number][] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]): number =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]): [number, number][] => {
    const out: [number, number][] = [];
    for (const p of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** Whether (x, y) lies inside an anticlockwise convex hull. */
export function insideHull(hull: [number, number][], x: number, y: number): boolean {
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
    if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false;
  }
  return hull.length > 2;
}

/** A bin's key for a point in a tasset's space. */
function binOf(shell: { top: number; bottom: number }, p: Vec3): number | null {
  if (p.y > shell.top || p.y < shell.bottom) return null;
  const around = Math.floor(((Math.atan2(p.x, p.z) + Math.PI) / (Math.PI * 2)) * AROUND_BINS) % AROUND_BINS;
  const height = Math.min(
    HEIGHT_BINS - 1,
    Math.floor(((p.y - shell.bottom) / (shell.top - shell.bottom)) * HEIGHT_BINS)
  );
  return height * AROUND_BINS + around;
}

/** A joint of the model found by its name, if it has one. */
function named(root: Node, name: string): Node | null {
  let found: Node | null = null;
  root.traverse((n: Node) => {
    if (n.name === name) found = n;
  });
  return found;
}

/** the joints what hangs over the legs hangs on, as `models/deepstone.ts` names them */
const SKIRT_JOINTS = ['tabardFront', 'tabardBack', 'tassetL', 'tassetR'];

/** What hangs over the foe's legs, read off its model as it stands now; null where its model names no such joints
 *  (a commit before round 18, as an A/B's other side). */
export function skirtsOf(foe: Enemy): Skirts | null {
  const root = foe.model.root;
  if (SKIRT_JOINTS.some((name) => !named(root, name))) return null;
  const flats = ['tabardFront', 'tabardBack'].map((name): Flat => {
    const joint = named(root, name)!;
    const points = pointsOn(joint);
    const zs = points.map((p) => p.z);
    // (the body's side: where the hips' middle lies from the joint, its own position's way back)
    return {
      joint, hull: hullOf(points.map((p) => [p.x, p.y])), near: Math.min(...zs), far: Math.max(...zs),
      bodyBelow: joint.position.z > 0,
    };
  });
  const shells = ['tassetL', 'tassetR'].map((name): Shell => {
    const joint = named(root, name)!;
    const points = pointsOn(joint);
    const shell: Shell = {
      joint,
      side: name.endsWith('L') ? 'L' : 'R',
      inside: new Map(),
      top: Math.max(...points.map(p => p.y)),
      bottom: Math.min(...points.map(p => p.y)),
    };
    for (const p of points) {
      const bin = binOf(shell, p);
      if (bin === null) continue;
      const out = Math.hypot(p.x, p.z);
      shell.inside.set(bin, Math.min(shell.inside.get(bin) ?? Infinity, out));
    }
    return shell;
  });
  const joints = foe.model.joints as Record<string, Node> | undefined;
  if (!joints) throw new Error('lab: trialWalkClip: the foe has no joints');
  const meshes = LEG_JOINTS.flatMap(name =>
    joints[name].children
      .filter(c => 'geometry' in c)
      .map(mesh => ({ mesh, joint: name, side: name.endsWith('L') ? ('L' as const) : ('R' as const) }))
  );
  const count = meshes.reduce(
    (sum, { mesh }) =>
      sum +
      (mesh as unknown as { geometry: { attributes: { position: { count: number } } } }).geometry.attributes
        .position.count,
    0
  );
  const every = Math.max(1, Math.ceil(count / LEG_POINTS));
  return { flats, shells, legs: meshes.map((leg) => ({ ...leg, every })) };
}

/** The scale from a joint's space to the world's (its world matrix's first column's length). */
function scaleOf(joint: Node): number {
  const e = joint.matrixWorld.elements;
  return Math.hypot(e[0], e[1], e[2]);
}

/** This frame: the deepest a leg's point stands through a tabard and through a tasset (m). The model's world matrices
 *  must be made for the frame first. */
export function clipNow(skirts: Skirts): ClipFrame {
  const toFlat = skirts.flats.map((f) => f.joint.matrixWorld.clone().invert());
  const toShell = skirts.shells.map((s) => s.joint.matrixWorld.clone().invert());
  let tabard = 0;
  let tasset = 0;
  let where = '';
  const at = (p: Vec3): string => `(${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)})`;
  for (const { mesh, joint, side, every } of skirts.legs) {
    const position = (mesh as unknown as { geometry: { attributes: { position: {
      count: number; getX(i: number): number; getY(i: number): number; getZ(i: number): number;
    } } } }).geometry.attributes.position;
    for (let i = 0; i < position.count; i += every) {
      const world = new Vec3(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(mesh.matrixWorld);
      skirts.flats.forEach((flat, k) => {
        _p.copy(world).applyMatrix4(toFlat[k]);
        if (!insideHull(flat.hull, _p.x, _p.y)) return;
        const through = flat.bodyBelow ? _p.z - flat.near : flat.far - _p.z;
        if (through > 0 && through * scaleOf(flat.joint) > Math.max(tabard, tasset)) {
          where =
            `${flat.joint.name} at ${at(_p)} of its joint, its faces ${flat.near.toFixed(3)} to ` +
            `${flat.far.toFixed(3)}, ` +
            `a point at ${at(new Vec3(position.getX(i), position.getY(i), position.getZ(i)))} of its ${joint}`;
        }
        if (through > 0) tabard = Math.max(tabard, through * scaleOf(flat.joint));
      });
      skirts.shells.forEach((shell, k) => {
        // (a thigh is read against its own side's tasset alone)
        if (shell.side !== side) return;
        _p.copy(world).applyMatrix4(toShell[k]);
        const bin = binOf(shell, _p);
        const inside = bin === null ? undefined : shell.inside.get(bin);
        if (inside === undefined) return;
        const through = Math.hypot(_p.x, _p.z) - inside;
        if (through > 0 && through * scaleOf(shell.joint) > Math.max(tabard, tasset)) {
          where = `${shell.joint.name} at ${at(_p)} of its joint, its inside ${inside.toFixed(3)} out`;
        }
        if (through > 0) tasset = Math.max(tasset, through * scaleOf(shell.joint));
      });
    }
  }
  return { tabard, tasset, where };
}
