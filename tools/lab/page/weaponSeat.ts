// What a hero carries against the seat he sits on (tools/lab `sit`): the frames any of it passes into the seat, and
// the deepest. A seat is read as solid from its top down to its underside (its meshes met from above and from
// below), and what's carried as points spread over its meshes. From
// play: the greatsword swept down through the log he sat on, and no measure said so (they read the weapon against his
// body and the floor alone).
import { Mat4, Mesh, Node, Raycaster, Vec3, type InstancedMesh } from './sceneApi.ts';
import type { Lab } from './lab';
import { seatTopAt, type Seat } from '../../../src/world/seats';

/** into the seat by this much a point counts (m): a blade laid on a log's bark, a bow's tip in an armchair's
 *  leather (as much as `sitClipping.ts`'s `SEAT_GIVES`) */
export const SEAT_INTO_FROM = 0.03;
/** the points read of a piece */
const POINTS = 48;
/** how far over and under a point the rays for a part's surface start (m): past any seat's height */
const FAR = 3;
/** the canary is caught when a piece moved into the seat reads at least this deep (m) */
export const SEAT_CANARY_CAUGHT = 0.05;

/** A piece's point deepest in the seat: how deep (m), the frame, and how far along it from its grip (m). */
interface IntoSeat {
  depth: number;
  at: string;
  along: number;
}

const _point = new Vec3();
const _scale = new Vec3();
const _placed = new Mat4();
const _copy = new Mat4();
const _ray = new Raycaster();
const UP = new Vec3(0, 1, 0);
const DOWN = new Vec3(0, -1, 0);

/** The frames a carried piece was in the seat, and the deepest. */
export class WeaponSeat {
  private frames = 0;
  private deepest: IntoSeat | null = null;

  constructor(private readonly seat: Seat, private readonly pieceOf: (lab: Lab) => Node | null | undefined) {}

  /** Notes how far into the seat the piece is this frame (`frame`: the frame as the report names it). */
  observe(lab: Lab, frame: string): void {
    const piece = this.pieceOf(lab);
    if (!piece || this.seat.ground) return;
    const into = deepestIn(this.seat, piece, frame);
    if (!into || into.depth < SEAT_INTO_FROM) return;
    this.frames++;
    if (!this.deepest || into.depth > this.deepest.depth) this.deepest = into;
  }

  /** The frames in the seat as words, or none if it never was. */
  describe(): string {
    if (!this.deepest) return '';
    const { depth, at, along } = this.deepest;
    return `the weapon through the seat on ${this.frames} frames, the deepest ${cm(depth)} into it (${at}, `
      + `${cm(along)} along it from the grip)`;
  }

  /** how deep it was at its deepest (m) */
  get depth(): number {
    return this.deepest?.depth ?? 0;
  }
}

/** The canary: `piece` moved, by its corner nearest its middle, to `into` m under the seat's top at its middle for one
 *  read, and back. Returns how deep it read (m). (Moved by its grip, an
 * axe hung on his back lay clear of the stone.) */
export function seatCanary(seat: Seat, piece: Node, into: number): number {
  const was = piece.position.clone();
  const x = (seat.ax + seat.bx) / 2, z = (seat.az + seat.bz) / 2;
  const target = new Vec3(x, seatTopAt(seat, x, z) - into, z);
  const points = pointsOf(piece);
  const middle = points.reduce((sum, point) => sum.add(point), new Vec3()).divideScalar(points.length);
  const corner = points.reduce((near, point) => (point.distanceTo(middle) < near.distanceTo(middle) ? point : near));
  target.sub(corner).add(piece.getWorldPosition(new Vec3()));
  piece.position.copy(piece.parent ? piece.parent.worldToLocal(target) : target);
  piece.updateWorldMatrix(true, true);
  const depth = deepestIn(seat, piece, 'canary')?.depth ?? 0;
  piece.position.copy(was);
  piece.updateWorldMatrix(true, true);
  return depth;
}

/** The piece's point deepest in the seat, of `POINTS` spread over the corners of its meshes shown. */
function deepestIn(seat: Seat, piece: Node, at: string): IntoSeat | null {
  piece.updateWorldMatrix(true, true);
  const scale = new Vec3().setFromMatrixScale(piece.matrixWorld).y;
  let deepest: IntoSeat | null = null;
  for (const point of pointsOf(piece)) {
    const depth = depthInSeat(seat, point);
    if (depth <= (deepest?.depth ?? 0)) continue;
    deepest = { depth, at, along: piece.worldToLocal(point.clone()).y * scale };
  }
  return deepest;
}

/** About `POINTS` corners of a piece's meshes shown, spread evenly over them (the world's). Read along the middle of
 *  its box, a bow with an arrow on its string was met where neither is. */
function pointsOf(piece: Node): Vec3[] {
  const meshes: Mesh[] = [];
  piece.traverseVisible((object) => {
    if ((object as Mesh).isMesh) meshes.push(object as Mesh);
  });
  const total = meshes.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count, 0);
  const every = Math.max(1, Math.floor(total / POINTS));
  const points: Vec3[] = [];
  for (const mesh of meshes) {
    const corners = mesh.geometry.attributes.position;
    for (let i = 0; i < corners.count; i += every) {
      points.push(mesh.localToWorld(new Vec3().fromBufferAttribute(corners, i)));
    }
  }
  return points;
}

/** How far inside the seat a point is (m): in whichever of its parts it's deepest, to that part's nearest side, and 0
 *  outside them all. Read as solid down to the floor, the open space under a round log's side was the log, and a bow
 *  stood there 24 cm into it; read by what he sits on alone, an armchair's arms were nothing, and a bow, a staff and
 *  a shield went through one unsaid. */
export function depthInSeat(seat: Seat, point: Vec3): number {
  let deepest = 0;
  for (const [mesh, instance] of solidsOf(seat)) deepest = Math.max(deepest, depthInMesh(mesh, instance, point));
  return deepest;
}

/** The seat's parts: what he sits on, and all of what's outlined as the seat (its arms, its back, its legs), each with
 *  which of its copies it is where one mesh draws many (the forest's stones). */
function solidsOf(seat: Seat): Map<Mesh, number | undefined> {
  const parts = new Map<Mesh, number | undefined>();
  for (const mesh of seat.meshes as Mesh[]) {
    parts.set(mesh, seat.outline.find(({ root }) => root === mesh)?.instance);
  }
  for (const { root, instance } of seat.outline) {
    if (instance !== undefined) continue;
    root.traverseVisible((object) => {
      if ((object as Mesh).isMesh) parts.set(object as Mesh, undefined);
    });
  }
  return parts;
}

/** How far inside a closed mesh, or copy `instance` of it, a point is (m): to its surface over or under it or its box's
 *  nearest side. (Read by the mesh's own place alone, a weapon in any stone of the forest's was nowhere near one.) */
function depthInMesh(mesh: Mesh, instance: number | undefined, point: Vec3): number {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox!;
  mesh.updateWorldMatrix(true, false);
  _placed.copy(mesh.matrixWorld);
  if (instance !== undefined) {
    (mesh as InstancedMesh).getMatrixAt(instance, _copy);
    _placed.multiply(_copy);
  }
  const scale = _scale.setFromMatrixScale(_placed);
  const local = _point.copy(point).applyMatrix4(_placed.invert());
  const side = Math.min(
    Math.min(local.x - min.x, max.x - local.x) * scale.x,
    Math.min(local.y - min.y, max.y - local.y) * scale.y,
    Math.min(local.z - min.z, max.z - local.z) * scale.z,
  );
  if (side <= 0) return 0;
  // (from under it and from over it: a ray meets only the faces turned to it)
  const under = meetsFrom(mesh, point, -FAR);
  const over = meetsFrom(mesh, point, FAR);
  if (under === null || over === null || under > point.y || over < point.y) return 0;
  return Math.min(side, over - point.y, point.y - under);
}

/** The height a ray straight at a point from `off` over it (under it, less than 0) first meets a mesh at, or none. */
function meetsFrom(mesh: Mesh, point: Vec3, off: number): number | null {
  _ray.set(_point.set(point.x, point.y + off, point.z), off > 0 ? DOWN : UP);
  const hits = _ray.intersectObject(mesh, false);
  return hits.length ? hits[0].point.y : null;
}

const cm = (metres: number) => `${(metres * 100).toFixed(1)} cm`;
