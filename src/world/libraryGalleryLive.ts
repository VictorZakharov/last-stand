// The library's gallery and tower as they run, on the page (world/libraryTower.ts builds them): the gallery is the
// upper floor's life (world/upperFloorLive.ts); each of the tower's outer faces is cut away as the eye is past it, and
// each of those within the room is seen through while it stands between the eye and the hero.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { LIBRARY_GALLERY, LIBRARY_TOWER } from '../data/houses/library';
import { GALLERY_DECK, GALLERY_NAME, GALLERY_PASSES } from './libraryTower';
import { FACE_HALF, faceName, faceTurn, WITHIN } from './libraryTowerPlan';
import { RoomGhost } from './roomGhosts';
import type { Build } from './rooms';
import { liveUpperFloor } from './upperFloorLive';

/** how far past a face's ends the line from the eye to him still counts as crossing it (m) */
const PAST_END = 0.5;
const _eye = new Vec3(), _him = new Vec3();

/** Whether tower face `k` stands between `eye` and `him` (the room's frame). */
function between(k: number, eye: Vec3, him: Vec3): boolean {
  const { x, z, out } = LIBRARY_TOWER, nx = Math.sin(faceTurn(k)), nz = Math.cos(faceTurn(k));
  const past = (p: Vec3): number => (p.x - x) * nx + (p.z - z) * nz - out;
  const along = (p: Vec3): number => (p.x - x) * nz - (p.z - z) * nx;
  const [e, h] = [past(eye), past(him)];
  return e * h < 0 && Math.abs(along(eye) + (along(him) - along(eye)) * (e / (e - h))) < FACE_HALF + PAST_END;
}

/** The gallery and tower built in room `b` made live. */
export function liveLibraryGallery(b: Build): void {
  const { x, z, out } = LIBRARY_TOWER;
  for (let k = 0; k < 8; k++) {
    const side = b.sides.find((s) => s.group.name === faceName(k));
    // (the arch and the way out keep the rule they're built with, near the gate alone: by their planes the arch was gone
    // from anywhere in the room)
    if (!side || side.gone) continue;
    const nx = Math.sin(faceTurn(k)), nz = Math.cos(faceTurn(k));
    side.outside = (eye) => {
      const at = b.g.worldToLocal(_eye.copy(eye));
      return (at.x - x) * nx + (at.z - z) * nz > out;
    };
  }
  const ghosts = WITHIN.map((k) => {
    const ghost = new RoomGhost();
    ghost.take(b.g.getObjectByName(faceName(k))!, new Set());
    return { k, ghost };
  });
  b.updaters.push((dt) => {
    if (!G.player) return;
    b.g.worldToLocal(_him.copy(G.player.pos));
    b.g.worldToLocal(_eye.copy(G.camera.position));
    for (const { k, ghost } of ghosts) {
      ghost.toward = between(k, _eye, _him) ? 1 : 0;
      ghost.ease(dt);
    }
  });
  b.updaters.push(liveUpperFloor(b, { name: GALLERY_NAME, top: LIBRARY_GALLERY.top, passes: GALLERY_PASSES, deck: GALLERY_DECK }));
}
