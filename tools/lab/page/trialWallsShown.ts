// `lab trialtunnel`'s tunnel walls from above: the rock round him drawn, never black. The chamber's fog hides whole
// what he can't see (`src/world/trials/chamberSight.ts`), its walls the tunnel's as lines on the floor; at the arch's
// half width (1.6 m) its rock, pushed out by up to 0.75 m, stood past them, and from the steps' head the wall beside
// the steps went black (from play: "not sure why this hides half the wall in front of him"). A ray sent through every
// few pixels names the first thing it meets that hides what's past it: on the tunnel's walls within `NEAR` of
// him, a pixel lit with the fog told no lines must have some light with its own. Read against black alone, the stair
// up's wall in its own shade (the fog had it seen) read as hidden. Its canary (`--canary walls`) tells the fog the
// old lines (`chamberSight(OLD_WALL)`): 30% of the pixels black at the steps' head, none with the room's. A wall's
// point whose line from him runs through the bend's inner post (`TUNNEL_BOUNDS.inner`) is round the corner from him
// and left out: he can't see it, and the fog is right to keep it (from the steps' head the west leg's south wall, 23%
// of what was read, once the fog's line through that post kept the west leg from seeing out of the mouth).
import type { Lab } from './lab';
import { type Mesh, Raycaster, Vec2, Vec3 } from './sceneApi.ts';
import { type Canvas, topLight } from './light';
import { PlacedMeshes } from './placedMeshes';
import { rayChunks } from './rayChunks';
import { meshesUnder, seenThrough } from './trialSightline';
import { worldAlone } from './trialUnseen';
import { G } from '../../../src/state';
import { type SightWall, sightWalls } from '../../../src/core/sight';
import { chamberSight } from '../../../src/world/trials/chamberSight';
import type { Room } from '../../../src/world/rooms';
import { TUNNEL_BOUNDS } from '../../../src/world/trials/shape';

/** every how many of the frame's pixels across and down a ray is sent */
const EVERY = 12;
/** how far from him a wall's point is read (m, on the floor) */
const NEAR = 6;
/** how far a ray reaches past him (m): a wall near him lies within `NEAR` of him, and the rest of the cavern isn't
 *  met (sent through all of it, a read took over a minute) */
const PAST_HIM = NEAR + 4;
/** the light under which a pixel is black (its brightest channel, linear): what the fog hides reads 0 */
const BLACK = 0.0005;
/** the light over which a pixel is read at all, with no fog: lit rock, not rock in its own shade */
const LIT = 0.002;
/** the share of the walls' pixels near him that may be black */
const BLACK_MOST = 0.02;
/** the tunnel's fog lines as they were, either side of its middle (m): the canary's */
const OLD_WALL = 1.6;
/** the frames the fog is given to settle after its lines are told (its rays are cast as it steps) */
const SETTLE_FRAMES = 20;

/** The walls near him on screen: the pixels read, those black, and where the first black one is (x, y, z, and on
 *  the screen from its top left). */
export interface WallsShown {
  read: number;
  black: number;
  first: { at: Vec3; screen: [number, number] } | null;
}

/** Whether a mesh is the tunnel's walls (a chunk's name is its mesh's). */
function isWalls(mesh: Mesh): boolean {
  return (mesh.name || mesh.parent?.name || '').startsWith('tunnel walls');
}

/** The tunnel's walls near him as the frame draws them, the fog's old lines told first where the canary asks. */
export async function wallsShown(lab: Lab, room: Room, canary: boolean): Promise<WallsShown> {
  try {
    const fogged = await drawnWithLines(lab, room, chamberSight(canary ? OLD_WALL : undefined).walls);
    const clear = await drawnWithLines(lab, room, []);
    return wallsNow(room, fogged, clear);
  } finally {
    await drawnWithLines(lab, room, chamberSight().walls);
  }
}

/** The world drawn alone with the fog told these lines (none: nothing hidden). */
async function drawnWithLines(lab: Lab, room: Room, lines: readonly SightWall[]): Promise<Canvas> {
  sightWalls(lines, null, [], [], room.sight?.floorAt);
  await lab.step(SETTLE_FRAMES);
  return worldAlone(lab);
}

/** The walls' pixels near him, lit with no fog: those the fog draws black. A pixel dark with no fog is rock the
 *  light doesn't reach (the stair up's wall in its own shade), not the fog's. */
function wallsNow(room: Room, fogged: Canvas, clear: Canvas): WallsShown {
  const him = G.player.pos;
  const meshes = new PlacedMeshes(chunksNear(rayChunks(meshesUnder(room.group)), him));
  const ray = new Raycaster();
  ray.far = G.camera.position.distanceTo(him) + PAST_HIM;
  const through = new Vec2();
  const shown: WallsShown = { read: 0, black: 0, first: null };
  for (let row = EVERY / 2; row < fogged.height; row += EVERY) {
    for (let column = EVERY / 2; column < fogged.width; column += EVERY) {
      // (the canvas reads from its bottom row up)
      through.set((column / fogged.width) * 2 - 1, (row / fogged.height) * 2 - 1);
      ray.setFromCamera(through, G.camera);
      const hit = meshes.hits(ray).find((met) => !seenThrough(met.object as Mesh));
      if (!hit || !isWalls(hit.object as Mesh)) continue;
      if (Math.hypot(hit.point.x - him.x, hit.point.z - him.z) > NEAR) continue;
      if (roundTheBend(him, hit.point)) continue;
      const at = (row * fogged.width + column) * 4;
      if (topLight(clear, at) < LIT) continue;
      shown.read++;
      if (topLight(fogged, at) >= BLACK) continue;
      shown.black++;
      const screen: [number, number] = [column, fogged.height - row];
      shown.first ??= { at: hit.point.clone(), screen };
    }
  }
  return shown;
}

/** Whether the line on the floor from him to `point` runs through the bend's inner post: round the corner from him. */
function roundTheBend(him: Vec3, point: Vec3): boolean {
  const post = TUNNEL_BOUNDS.inner;
  const alongX = point.x - him.x;
  const alongZ = point.z - him.z;
  const length = alongX * alongX + alongZ * alongZ;
  if (length === 0) return false;
  const share = ((post.x - him.x) * alongX + (post.z - him.z) * alongZ) / length;
  const nearest = Math.min(1, Math.max(0, share));
  const offX = him.x + alongX * nearest - post.x;
  const offZ = him.z + alongZ * nearest - post.z;
  return Math.hypot(offX, offZ) < post.r;
}

/** The chunks a ray from the camera to a wall within `NEAR` of him can meet: those whose sphere reaches within
 *  `NEAR` of him and of the camera's place over the floor, across the floor. Every chunk of the cavern sent every
 *  ray, the read took a third of the fog's 200 s. */
function chunksNear(chunks: Mesh[], him: Vec3): Mesh[] {
  const eye = G.camera.position;
  const reach = NEAR + Math.hypot(eye.x - him.x, eye.z - him.z);
  const middle = new Vec3();
  return chunks.filter((chunk) => {
    const geometry = chunk.geometry;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const sphere = geometry.boundingSphere!;
    middle.copy(sphere.center).applyMatrix4(chunk.matrixWorld);
    const radius = sphere.radius * chunk.matrixWorld.getMaxScaleOnAxis();
    return Math.hypot(middle.x - him.x, middle.z - him.z) <= reach + radius;
  });
}

/** Its line. */
export function wallsLine(shown: WallsShown): string {
  const share = shown.read ? ((shown.black / shown.read) * 100).toFixed(1) : '0';
  const first = shown.first;
  const where = first
    ? `, the first at (${[first.at.x, first.at.y, first.at.z].map((v) => v.toFixed(1)).join(', ')}), `
      + `${first.screen.join(', ')} on screen`
    : '';
  return `the tunnel's walls within ${NEAR} m of him: ${shown.black} of ${shown.read} pixels read black (${share}%)` +
    `${where}`;
}

/** What's wrong in it, or null. */
export function wallsWrong(shown: WallsShown): string | null {
  if (shown.read === 0) return `read none of the tunnel's walls within ${NEAR} m of him`;
  if (shown.black <= shown.read * BLACK_MOST) return null;
  return `drew ${shown.black} of ${shown.read} pixels of the tunnel's walls near him black `
    + `(at most ${(BLACK_MOST * 100).toFixed(0)}%)`;
}
