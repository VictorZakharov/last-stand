// `lab trialtunnel`'s dark over what he can't see from above: the chamber's fog hides whole what he can't see
// (`src/world/trials/chamberSight.ts`), so no pixel of the frame that shows a thing he can't see may be lit (from
// play, "fix some odd light in top left corner": a teal glow in the black from the steps' head). The frame is drawn
// with the world alone (the UI's panels and labels left out), and a ray sent through every few pixels names the thing
// it meets first and where (through what's seen through, a ghost: its own colour goes black in the fog, the light
// behind it shows): a pixel lit on a thing whose place he can't see for a metre round is a fault, named by its mesh.
// The island's floor is said apart and not judged: within 32 m of him the shader reads the fog off a map of its own
// (`SIGHT_GROUND_HALF`), wider round the mouth than the page's reading of the rays (`seenShareAt`), and the floor
// 6.7 m aside of the mouth read lit from the steps' head, as the frames show it; the fog's spots read the floor
// (`trialFog.ts`). Read off the floor alone at points of a grid, a thing he sees standing tall over floor he can't
// (the arch's ghost at the mouth) read as that floor lit, and the quest's card over the top corner as 0.63 of white.
import type { Lab } from './lab';
import { type Mesh, Raycaster, Vec2 } from './sceneApi.ts';
import { drawFrame, pixelLight, type Canvas } from './light';
import { rayChunks } from './rayChunks';
import { UNSEEN_MOST } from './trialFog';
import * as renderer from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { seenShareAt } from '../../../src/core/sight';
import type { Room } from '../../../src/world/rooms';

/** every how many of the frame's pixels across and down a ray is sent */
const EVERY = 10;
/** how far a ray reaches (m): past the cavern's far wall from the top view's highest eye */
const RAY_REACH = 200;
/** how bright a pixel of what he can't see must be to be a glow (linear): the fog's black reads 0.003, and on its
 *  edge the dark caps by the mouth, which the shader's map has seen, 0.01 to 0.03; the canary's grey fog 0.3 to 0.65 */
const GLOW_LEAST = 0.05;
/** the island's floor, said apart */
const FLOOR: readonly string[] = ['island', 'flagstones'];
/** how far round a place he can't see it must be unseen too to be judged (m): past the fog's soft edge */
const DEEP = 1;

/** Whether he can't see (x, z), nor anywhere `DEEP` round it. */
function deepUnseen(x: number, z: number): boolean {
  for (const [dx, dz] of [[0, 0], [DEEP, 0], [-DEEP, 0], [0, DEEP], [0, -DEEP]]) {
    if (seenShareAt(x + dx, z + dz) > UNSEEN_MOST) return false;
  }
  return true;
}

/** What the frame shows of what he can't see: the pixels read, those lit, and the brightest and what it is. */
export interface UnseenLit {
  points: number;
  lit: number;
  /** the island's floor's pixels he can't see by the page's reading, lit (not judged) */
  floorLit: number;
  brightest: number;
  /** the brightest lit pixel's thing, its name and where it stands (x, z) */
  what: string | null;
}

/** The world alone drawn, the UI's panels and the world's labels left out. */
function worldAlone(lab: Lab): Canvas {
  renderer.showPanels(false);
  renderer.showOverlays(false);
  try {
    return drawFrame(lab);
  } finally {
    renderer.showPanels(true);
    renderer.showOverlays(true);
  }
}

/** The room's meshes drawn now, cut into chunks for rays. */
function shownMeshes(room: Room): Mesh[] {
  const meshes: Mesh[] = [];
  room.group.traverseVisible((node) => {
    if ((node as Mesh).isMesh) meshes.push(node as Mesh);
  });
  return rayChunks(meshes);
}

/** Whether what's behind `mesh` shows through it (a ghost, a veil: blended, writing no depth). */
function seenThrough(mesh: Mesh): boolean {
  const material = mesh.material as { transparent?: boolean; depthWrite?: boolean };
  return !!material.transparent && material.depthWrite === false;
}

/** A mesh's name, or its parent's where it has none (a chunk's is its mesh's). */
function nameOf(mesh: Mesh): string {
  return mesh.name || mesh.parent?.name || mesh.type;
}

/**
 * Every `EVERY`th pixel of the world drawn alone: the thing a ray through it meets first, and whether he can't see
 * that thing's place (the fog's own answer, `seenShareAt`) while the pixel is lit.
 */
export function unseenLit(lab: Lab, room: Room): UnseenLit {
  const frame = worldAlone(lab);
  const meshes = shownMeshes(room);
  const ray = new Raycaster();
  ray.far = RAY_REACH;
  const read: UnseenLit = { points: 0, lit: 0, floorLit: 0, brightest: 0, what: null };
  const through = new Vec2();
  for (let row = EVERY / 2; row < frame.height; row += EVERY) {
    for (let column = EVERY / 2; column < frame.width; column += EVERY) {
      // (the canvas reads from its bottom row up)
      through.set((column / frame.width) * 2 - 1, (row / frame.height) * 2 - 1);
      ray.setFromCamera(through, G.camera);
      // (a ghost's own colour goes black in the fog, and the light behind it still shows through it: what's judged
      // is the first thing met that hides what's past it, the arch's ghost over the lit floor read 0.03 of white)
      const hit = ray.intersectObjects(meshes, false).find((met) => !seenThrough(met.object as Mesh));
      if (!hit || !deepUnseen(hit.point.x, hit.point.z)) continue;
      read.points++;
      const light = pixelLight(frame, (row * frame.width + column) * 4);
      if (light < GLOW_LEAST) continue;
      if (FLOOR.includes(nameOf(hit.object as Mesh))) {
        read.floorLit++;
        continue;
      }
      read.lit++;
      if (light <= read.brightest) continue;
      read.brightest = light;
      const at = `(${hit.point.x.toFixed(1)}, ${hit.point.y.toFixed(1)}, ${hit.point.z.toFixed(1)})`;
      read.what = `${nameOf(hit.object as Mesh)} at ${at}`;
    }
  }
  return read;
}

/** Its line. */
export function unseenLine(read: UnseenLit): string {
  const what = read.what ? `, the brightest ${read.brightest.toFixed(3)} of white, on ${read.what}` : '';
  const floor = read.floorLit ? `; of the island's floor ${read.floorLit}, not judged` : '';
  return `what he can't see, on screen: ${read.lit} of ${read.points} pixels read lit${what} (a glow from ${GLOW_LEAST})`
    + floor;
}

/** What's wrong in it, or null. */
export function unseenWrong(read: UnseenLit): string | null {
  if (read.points === 0) return 'read nothing he can\'t see on screen';
  if (read.lit === 0) return null;
  return `lit ${read.lit} pixels of what he can't see, the brightest ${read.brightest.toFixed(3)} of white, `
    + `on ${read.what}`;
}
