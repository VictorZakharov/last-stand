// What every part of `lab keeperday` reads as he goes (its canary `--parts drawn`): the keeper as he's drawn, his legs, his clothes and his sleeves, against
// the room as it's drawn. The other measures follow points on him (his fingertips, wrists, elbows and ankles) and the
// boxes the furniture is planned by, so a knee went 14 cm into the back counter and his sleeve into the bottles' shelf
// with every one of them passing (seen by the owner in a clip of #1714).
import { InstancedMesh, Mat4, Mesh, Vec3, type Node } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';

/** how big a cell of the floor the room's triangles are sorted into (m), and how high over the floor they begin */
const CELL = 0.2, OVER_FLOOR = 0.02;
/** the furthest any of him may be drawn into the room (m): a cloth's own thickness and a fold of it */
const INTO_MOST = 0.02;
/** the most points read of one of his meshes a frame */
const POINTS_MOST = 160;
/** the parts of him not read: his hands (read by their own points), what they hold, his head's own */
const NOT_READ = /rag|broom|poker|mug|hair|beard|crop|face|eye|ear|mouth|finger|hand|flask/i;
/** which of his parts goes by which of his bones */
const LEG = /boot|trouser(?! seat)/i, ARM = /sleeve|upper arm|forearm/i;
/** what stands in the room that he may go through: his own tools, and what moves */
const NOT_ROOM = /broom|poker|mug|rag|suds|water|smoke|flame|glow|pool|shaft|label/i;

/** A triangle of the room: a corner, its two edges and its normal (room m). */
interface Triangle { a: Vec3; ab: Vec3; ac: Vec3; n: Vec3; of: string }

/** The deepest one of his parts went into something, and where. */
export interface Drawn { depth: number; at: Vec3; into: string; doing: string }

/** The room's triangles sorted by the floor under them. */
class RoomFaces {
  private readonly cells = new Map<number, Triangle[]>();
  count = 0;

  constructor(room: Node, him: Node) {
    const toRoom = room.matrixWorld.clone().invert();
    room.traverse((thing) => {
      if (!(thing instanceof Mesh) || within(thing, him) || !shown(thing, room) || NOT_ROOM.test(named(thing))) return;
      const each = thing instanceof InstancedMesh ? thing.count : 1;
      for (let i = 0; i < each; i++) {
        const placed = new Mat4().multiplyMatrices(toRoom, thing.matrixWorld);
        if (thing instanceof InstancedMesh) {
          const own = new Mat4();
          thing.getMatrixAt(i, own);
          placed.multiply(own);
        }
        this.take(thing, placed);
      }
    });
  }

  private take(mesh: Mesh, placed: Mat4): void {
    const { position } = mesh.geometry.attributes, index = mesh.geometry.index;
    const corners = index ? index.count : position.count;
    const corner = (k: number) => new Vec3().fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(placed);
    for (let k = 0; k + 2 < corners; k += 3) {
      const a = corner(k), b = corner(k + 1), c = corner(k + 2);
      if (Math.max(a.y, b.y, c.y) < OVER_FLOOR) continue;
      const ab = b.clone().sub(a), ac = c.clone().sub(a), n = ab.clone().cross(ac);
      if (n.lengthSq() < 1e-14) continue;
      const face: Triangle = { a, ab, ac, n: n.normalize(), of: named(mesh) };
      this.count++;
      for (let x = cellOf(Math.min(a.x, b.x, c.x)); x <= cellOf(Math.max(a.x, b.x, c.x)); x++) {
        for (let z = cellOf(Math.min(a.z, b.z, c.z)); z <= cellOf(Math.max(a.z, b.z, c.z)); z++) {
          const key = keyOf(x, z), had = this.cells.get(key);
          if (had) had.push(face);
          else this.cells.set(key, [face]);
        }
      }
    }
  }

  /** How far past the first face it meets the line from `from` (within him) to `to` (his skin or cloth) goes (m), and
   *  what the face is of. */
  depth(from: Vec3, to: Vec3): { depth: number; into: string } {
    const wx = to.x - from.x, wy = to.y - from.y, wz = to.z - from.z;
    let first = 1, deep = 0, into = '';
    for (let x = cellOf(Math.min(from.x, to.x)); x <= cellOf(Math.max(from.x, to.x)); x++) {
      for (let z = cellOf(Math.min(from.z, to.z)); z <= cellOf(Math.max(from.z, to.z)); z++) {
        const faces = this.cells.get(keyOf(x, z));
        if (!faces) continue;
        for (const face of faces) {
          const along = meets(from, wx, wy, wz, face);
          if (along < 0 || along >= first) continue;
          first = along;
          deep = Math.abs(wx * face.n.x + wy * face.n.y + wz * face.n.z) * (1 - along);
          into = face.of;
        }
      }
    }
    return { depth: deep, into };
  }
}

/** Him read against the room, a frame at a time. */
export class DrawnClear {
  /** the worst of each of his parts */
  readonly worst = new Map<string, Drawn>();
  private faces: RoomFaces | null = null;
  private meshes: Mesh[] = [];
  /** how far off where he is he's read, and nothing else: the canary's */
  readonly nearer = new Vec3();
  private frames = 0;

  read(keeper: Keeper, doing: string): void {
    const him = keeper.root, room = him.parent!, j = keeper.joints;
    room.updateMatrixWorld(true);
    this.frames++;
    if (!this.faces) {
      this.faces = new RoomFaces(room, him);
      him.traverse((part) => {
        if (part instanceof Mesh && !NOT_READ.test(named(part))) this.meshes.push(part);
      });
    }
    const at = (joint: Node) => room.worldToLocal(joint.getWorldPosition(new Vec3())).add(this.nearer);
    const legs = [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]].map((bones) => bones.map(at));
    const arms = [[j.shoulderL, j.elbowL, j.handL], [j.shoulderR, j.elbowR, j.handR]].map((bones) => bones.map(at));
    const middle = (i: number) => legs[0][i].clone().add(legs[1][i]).multiplyScalar(0.5);
    const trunk = [middle(2), middle(1), middle(0), at(j.neck)];
    for (const mesh of this.meshes) {
      if (!shown(mesh, room)) continue;
      const name = named(mesh);
      const lines = LEG.test(name) ? [nearestLine(legs, mesh, j)] : ARM.test(name) ? [nearestLine(arms, mesh, j)] : [trunk];
      const deepest = this.deepest(mesh, room, lines[0]);
      if (deepest.depth > (this.worst.get(name)?.depth ?? 0)) this.worst.set(name, { ...deepest, doing });
    }
  }

  /** What was read since the last time: how deep the deepest part went, and each part too deep. Begins again. */
  take(): { lines: string[]; problems: string[] } {
    const parts = [...this.worst].sort(([, a], [, b]) => b.depth - a.depth);
    const said = ([part, { depth, into, at, doing }]: [string, Drawn]) =>
      `${part.replace('keeper ', '')} ${(depth * 100).toFixed(1)} cm into ${into} at ${at.toArray().map((v) => v.toFixed(2)).join(', ')}, ${doing}`;
    const lines = [`as drawn, ${this.frames} frames: ${parts.length ? said(parts[0]) : 'clear of the room'}`];
    const problems = parts.filter(([, { depth }]) => depth > INTO_MOST).slice(0, 4).map((part) => `as he's drawn, his ${said(part)}`);
    this.worst.clear();
    this.frames = 0;
    return { lines, problems };
  }

  private deepest(mesh: Mesh, room: Node, line: Vec3[]): { depth: number; at: Vec3; into: string } {
    const { position } = mesh.geometry.attributes, stride = Math.max(1, Math.floor(position.count / POINTS_MOST));
    const point = new Vec3(), found = { depth: 0, at: new Vec3(), into: '' };
    for (let i = 0; i < position.count; i += stride) {
      point.fromBufferAttribute(position, i);
      if ('applyBoneTransform' in mesh) (mesh as unknown as { applyBoneTransform(i: number, at: Vec3): void }).applyBoneTransform(i, point);
      room.worldToLocal(mesh.localToWorld(point)).add(this.nearer);
      const { depth, into } = this.faces!.depth(nearestOn(line, point), point);
      if (depth <= found.depth) continue;
      found.depth = depth;
      found.into = into;
      found.at.copy(point);
    }
    return found;
  }
}

const cellOf = (v: number): number => Math.floor(v / CELL);
const keyOf = (x: number, z: number): number => (x + 500) * 1000 + z + 500;
/** What a mesh is called: its own name, or the nearest thing's it hangs from that has one. */
function named(thing: Node): string {
  for (let up: Node | null = thing; up; up = up.parent) if (up.name) return up.name;
  return 'something unnamed';
}

function within(thing: Node, root: Node): boolean {
  for (let up: Node | null = thing; up; up = up.parent) if (up === root) return true;
  return false;
}

function shown(thing: Node, room: Node): boolean {
  for (let up: Node | null = thing; up && up !== room; up = up.parent) if (!up.visible) return false;
  return true;
}

/** The one of two limbs' bones that `mesh` hangs from. */
function nearestLine(limbs: Vec3[][], mesh: Mesh, j: Keeper['joints']): Vec3[] {
  const left = [j.thighL, j.shoulderL].some((bone) => within(mesh, bone));
  return limbs[left ? 0 : 1];
}

/** The point of a chain of bones nearest `point`. */
function nearestOn(line: Vec3[], point: Vec3): Vec3 {
  let best = line[0], nearest = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const way = line[i + 1].clone().sub(line[i]);
    const along = Math.min(1, Math.max(0, point.clone().sub(line[i]).dot(way) / Math.max(way.lengthSq(), 1e-9)));
    const on = line[i].clone().addScaledVector(way, along), off = on.distanceTo(point);
    if (off >= nearest) continue;
    nearest = off;
    best = on;
  }
  return best;
}

/** How far along the way from `from` to `to` (0 to 1) it meets `face`, or -1. In plain numbers: some million of these
 *  are read a run, and a vector made for each took minutes. */
function meets(from: Vec3, wx: number, wy: number, wz: number, { a, ab, ac }: Triangle): number {
  const px = wy * ac.z - wz * ac.y, py = wz * ac.x - wx * ac.z, pz = wx * ac.y - wy * ac.x;
  const det = ab.x * px + ab.y * py + ab.z * pz;
  if (Math.abs(det) < 1e-12) return -1;
  const sx = from.x - a.x, sy = from.y - a.y, sz = from.z - a.z;
  const u = (sx * px + sy * py + sz * pz) / det;
  if (u < 0 || u > 1) return -1;
  const qx = sy * ab.z - sz * ab.y, qy = sz * ab.x - sx * ab.z, qz = sx * ab.y - sy * ab.x;
  const v = (wx * qx + wy * qy + wz * qz) / det;
  if (v < 0 || u + v > 1) return -1;
  const along = (ac.x * qx + ac.y * qy + ac.z * qz) / det;
  return along > 0 && along < 1 ? along : -1;
}
