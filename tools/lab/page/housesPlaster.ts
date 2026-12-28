// `lab houses`' plaster (`shell` in `src/world/rooms.ts`): each room's walls read for seams, and each wall pictured as
// the player sees it over his shoulder. A wall's plaster is built in pieces round its door and windows; each piece
// once began its own texture, so its edges showed as hard bands up the wall (from the owner, #1076: "and lets fix wall
// texture stitching"). Read here off the merged meshes as drawn: every face of a wall's plaster facing into the room
// maps its place on the wall to the texture by the same plane (the same scale, and the same offset but for whole
// tiles), and the plaster of every wall of a room is one material with no colour of its own a piece.
import { Mat4, Vec3 } from './sceneApi.ts';
import type { Geometry, Material, Mesh, Node } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { faceCamera, lookBy, settleCamera } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { HOUSES, roomAt, type RoomId } from '../../../src/data/houses';
import { DOOR_FRAMES, stand, viewAs } from './houses';
import { ghostOf } from '../../../src/world/roomGhosts';
import { builtRoom } from './roomFrame';

/** the plaster's material by its name (`makeMats` in `src/world/rooms.ts`) */
const PLASTER = 'room plaster';
/** the shell's walls by their groups' names */
const WALLS = ['back', 'front', 'west', 'east'] as const;
/** how far two faces' maps may differ, in tiles a metre (scale) or tiles (offset), and how near the face's plane a
 *  face must lie to be the wall's inner face (m) */
const SAME = 1e-3, ON_FACE = 1e-3;
/** the canary's plants: one face's texture slid along the wall, one face's colour tinted */
const SLID = 0.37, TINT = 0xd89a9a;
/** how far in from the front wall he stands to picture it (m), and the frames a stand is let settle */
const WALL_SEEN_FROM = 1.5;
const SETTLE = 30;
/** how far over the level the camera looks for the picture (rad) */
const WALL_LOOK_UP = 0.08;

/** A face of a wall's plaster facing into the room: its map from the wall (x along it, y up, m) to the texture
 *  (u = ux x + uy y + u0, v = vx x + vy y + v0), and its colour (its material's, times any colour of its own). */
interface Face { map: number[]; colour: string; material: Material }

/** The map from (x, y) to (u, v) of a triangle of three points `p` and their texture's `t`. */
function planeOf(p: Vec3[], t: number[][]): number[] {
  const [ax, ay] = [p[1].x - p[0].x, p[1].y - p[0].y], [bx, by] = [p[2].x - p[0].x, p[2].y - p[0].y];
  const det = ax * by - ay * bx;
  const solve = (k: number): number[] => {
    const du = t[1][k] - t[0][k], dv = t[2][k] - t[0][k];
    const gx = (du * by - dv * ay) / det, gy = (dv * ax - du * bx) / det;
    return [gx, gy, t[0][k] - gx * p[0].x - gy * p[0].y];
  };
  return [...solve(0), ...solve(1)];
}

/** The faces of `mesh` (a wall's plaster, merged) lying on the wall's inner face, read in the wall's own frame. */
function facesOf(mesh: Mesh, wall: Node): Face[] {
  const geometry: Geometry = mesh.geometry;
  const pos = geometry.attributes.position, uv = geometry.attributes.uv, tint = geometry.attributes.color;
  const toWall = new Mat4().copy(wall.matrixWorld).invert().multiply(mesh.matrixWorld);
  const material = mesh.material as Material & { color: { getHexString(): string } };
  const index = geometry.index;
  const count = index ? index.count : pos.count;
  const faces: Face[] = [];
  for (let i = 0; i + 2 < count; i += 3) {
    const at = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    const p = at.map((v) => new Vec3(pos.getX(v), pos.getY(v), pos.getZ(v)).applyMatrix4(toWall));
    const normal = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
    // (the inner face alone: facing into the room, at z = 0; its reveals, its top and its back are cut by no seam
    // the player sees across a wall)
    if (normal.z <= 0 || Math.abs(normal.x) + Math.abs(normal.y) > SAME * normal.z) continue;
    if (p.some((q) => Math.abs(q.z) > ON_FACE)) continue;
    const own = tint ? at.map((v) => [tint.getX(v), tint.getY(v),
      tint.getZ(v)].map((c) => c.toFixed(3)).join(',')) : [];
    faces.push({
      map: planeOf(p, at.map((v) => [uv.getX(v), uv.getY(v)])),
      colour: `${material.color.getHexString()}${own.length ? ` x ${[...new Set(own)].join('/')}` : ''}`,
      // (a wall's ghost's copy counted as what it copies: each wall is a kind of its own, world/roomGhosts.ts)
      material: ghostOf(material),
    });
  }
  return faces;
}

/** How far two maps differ: their scales' most, and their offsets' but for whole tiles. */
function apart(a: number[], b: number[]): number {
  const offset = (k: number): number => {
    const d = Math.abs(a[k] - b[k]) % 1;
    return Math.min(d, 1 - d);
  };
  return Math.max(...[0, 1, 3, 4].map((k) => Math.abs(a[k] - b[k])), offset(2), offset(5));
}

/** What a room's plaster read: its line and its problems. */
interface RoomPlaster { line: string; problems: string[] }

/** Room `id`'s walls read; `canary` slides one face's texture along its wall and tints another, both read as faults. */
function roomPlaster(id: RoomId, canary: boolean): RoomPlaster {
  const room = builtRoom(id).group;
  room.updateMatrixWorld(true);
  const problems: string[] = [];
  const parts: string[] = [];
  const colours = new Set<string>(), materials = new Set<Material>();
  for (const name of WALLS) {
    const wall = room.getObjectByName(`${name} wall`);
    // (a commit before the walls were named, an A/B's other side: read where they stand, its plaster unnamed)
    if (!wall) return { line: `plaster: the ${id}'s walls aren't named: unread`, problems: canary
      ? [`plaster: canary: the ${id}'s walls unread`] : [] };
    const meshes: Mesh[] = [];
    wall.traverse((o) => { if ((o as Mesh).isMesh && (o as Mesh).material
      && ((o as Mesh).material as Material).name === PLASTER) meshes.push(o as Mesh); });
    const faces = meshes.flatMap((mesh) => facesOf(mesh, wall));
    if (!faces.length) throw new Error(`lab: houses: the ${id}'s ${name} wall has no plaster facing in to read`);
    if (canary && name === 'front') {
      faces[faces.length - 1].map[2] += SLID;
      faces[0].colour = TINT.toString(16);
    }
    const off = faces.map((face) => apart(face.map, faces[0].map));
    const seams = off.filter((d) => d > SAME).length;
    for (const face of faces) {
      colours.add(face.colour);
      materials.add(face.material);
    }
    parts.push(`${name} ${faces.length} faces, ${seams} off its plane${seams
      ? ` (by up to ${Math.max(...off).toFixed(3)})` : ''}`);
    if (seams && !canary) problems.push(`plaster: the ${id}'s ${name} wall starts its texture again on ${
      seams} of its ${faces.length} faces (by up to ${Math.max(...off).toFixed(3)})`);
    if (canary && name === 'front'
      && !seams) problems.push(`plaster: canary: the ${id}'s front wall's slid face went unseen`);
  }
  const tints = `${colours.size} colour(s) (${[...colours].join('; ')}), ${materials.size} material(s)`;
  if (!canary && (colours.size > 1
    || materials.size > 1)) problems.push(`plaster: the ${id}'s walls are not one plaster: ${tints}`);
  if (canary && colours.size < 2) problems.push(`plaster: canary: the ${id}'s tinted face went unseen`);
  return { line: `plaster: the ${id}'s walls: ${parts.join('; ')}; ${tints}${canary
    ? ' (canary: one face slid, one tinted)' : ''}`, problems };
}

/** The walls of each of `ids` read for seams and tints (`canary`: a slid face and a tinted one planted in each, all
 *  caught). */
export function plasterSeams(ids: readonly RoomId[],
  canary: boolean): { lines: string[]; problems: string[]; caught: boolean } {
  const read = ids.map((id) => roomPlaster(id, canary));
  const lines = read.map((r) => r.line);
  const problems = read.flatMap((r) => r.problems);
  if (!canary) return { lines, problems, caught: false };
  return { lines, problems: [], caught: problems.length === 0 };
}

/** Each of `ids`' front walls (its door and the two windows beside it, the beams over them) pictured over his
 *  shoulder from inside, as the owner saw the seams. */
export async function wallPictures(lab: Lab, ids: readonly RoomId[], moments: Pictured[]): Promise<void> {
  await viewAs(lab, 'third');
  for (const id of ids) {
    if (G.arena.room) leaveRoom();
    await lab.step(2);
    enterRoom(id);
    await lab.until(() => G.arena.room === id, DOOR_FRAMES, `${id} never opened`);
    const [, hz] = HOUSES[id].half;
    await stand(lab, [0, roomAt(id) + hz - WALL_SEEN_FROM], 0);
    faceCamera(0);
    settleCamera(G.player.pos);
    await lab.step(SETTLE);
    // (looking level, as the owner did: the plaster over the openings up to the beams fills the frame)
    lookBy(0, -(CAMERA.third.pitch + WALL_LOOK_UP) / CAMERA.lookSpeed);
    await lab.step(SETTLE);
    builtRoom(id).cutAway(G.camera.getWorldPosition(new Vec3()));
    moments.push(await lab.screen(`houses-${id}-front-wall`));
    lookBy(0, (CAMERA.third.pitch + WALL_LOOK_UP) / CAMERA.lookSpeed);
  }
  if (G.arena.room) leaveRoom();
  await lab.step(SETTLE);
}
