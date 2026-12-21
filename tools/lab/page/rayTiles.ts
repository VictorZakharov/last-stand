// Meshes for every ray one camera sends through the screen in one frame, sorted by the tiles of the screen each one's
// sphere covers. `trialUnseen.ts` sends some 20 thousand rays a frame at the Trials' chamber cut into chunks, and each
// ray tested every chunk's sphere in turn (`PlacedMeshes`): `lab trialtunnel` spent 240 s of its 375 there. A ray
// through a point of the screen can only meet a mesh whose sphere's outline on the screen covers that point, so each
// sphere's outline is bounded once a frame, its tiles listed, and a ray tests only its own tile's meshes, by the
// same tests, nearest first: the same hits.
import type { Camera, Hit, Mesh, Raycaster } from './sceneApi.ts';
import { Vec3 } from './sceneApi.ts';
import { type Placed, placedOf } from './placedMeshes';

/** how many tiles across and down the screen is cut into */
const TILES_ACROSS = 48;
const TILES_DOWN = 27;

/** A box of tiles, the first and last across and down, both included. */
interface TileBox {
  left: number;
  right: number;
  bottom: number;
  top: number;
}

/** the whole screen, for a sphere round the camera or cut by its near plane */
const WHOLE: TileBox = { left: 0, right: TILES_ACROSS - 1, bottom: 0, top: TILES_DOWN - 1 };

/** The tile a point of the screen falls in, from its place in normalized device coordinates (-1 to 1). */
function tileOf(ndc: number, tiles: number): number {
  return Math.min(tiles - 1, Math.max(0, Math.floor(((ndc + 1) / 2) * tiles)));
}

/**
 * The tiles a sphere's outline on the screen may cover, or null where it's wholly behind the camera: its middle in
 * the camera's space, its reach across and up divided by its nearest and its farthest depth (the outline's edge
 * lies between the two), with the projection's off-centre terms. A sphere the near plane cuts covers the screen.
 */
function tilesCovered(camera: Camera, middle: Vec3, radius: number): TileBox | null {
  const inView = middle.clone().applyMatrix4(camera.matrixWorldInverse);
  const nearest = -inView.z - radius;
  const farthest = -inView.z + radius;
  if (farthest <= 0) return null;
  const projection = camera.projectionMatrix.elements;
  // (an orthographic camera, or one the sphere stands round: every tile)
  if (projection[15] !== 0 || nearest <= 1e-3) return WHOLE;
  const across = (x: number, depth: number): number => (projection[0] * x) / depth - projection[8];
  const up = (y: number, depth: number): number => (projection[5] * y) / depth - projection[9];
  const lefts = [across(inView.x - radius, nearest), across(inView.x - radius, farthest)];
  const rights = [across(inView.x + radius, nearest), across(inView.x + radius, farthest)];
  const bottoms = [up(inView.y - radius, nearest), up(inView.y - radius, farthest)];
  const tops = [up(inView.y + radius, nearest), up(inView.y + radius, farthest)];
  const left = Math.min(...lefts);
  const right = Math.max(...rights);
  const bottom = Math.min(...bottoms);
  const top = Math.max(...tops);
  if (right < -1 || left > 1 || top < -1 || bottom > 1) return null;
  return {
    left: tileOf(left, TILES_ACROSS),
    right: tileOf(right, TILES_ACROSS),
    bottom: tileOf(bottom, TILES_DOWN),
    top: tileOf(top, TILES_DOWN),
  };
}

/** Meshes for the rays `camera` sends through the screen this frame: build it once the frame's placed. */
export class ScreenTiles {
  private readonly tiles: Placed[][] = Array.from({ length: TILES_ACROSS * TILES_DOWN }, () => []);

  constructor(meshes: readonly Mesh[], camera: Camera) {
    for (const placed of meshes.map(placedOf)) {
      const box = placed.sphere === null ? WHOLE : tilesCovered(camera, placed.sphere.center, placed.sphere.radius);
      if (box === null) continue;
      for (let down = box.bottom; down <= box.top; down++) {
        for (let across = box.left; across <= box.right; across++) {
          this.tiles[down * TILES_ACROSS + across].push(placed);
        }
      }
    }
  }

  /** What `caster`'s ray, sent through (`ndcX`, `ndcY`) of the screen, meets: nearest first, not recursive. */
  hits(caster: Raycaster, ndcX: number, ndcY: number): Hit[] {
    const tile = this.tiles[tileOf(ndcY, TILES_DOWN) * TILES_ACROSS + tileOf(ndcX, TILES_ACROSS)];
    const ray = caster.ray;
    const met: Mesh[] = [];
    for (const { mesh, sphere } of tile) {
      if (sphere === null || ray.intersectsSphere(sphere)) met.push(mesh);
    }
    return caster.intersectObjects(met, false);
  }
}
