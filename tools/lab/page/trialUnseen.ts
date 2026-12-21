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
import { type Hit, type Mesh, Raycaster, Vec2, type Vec3 } from './sceneApi.ts';
import { drawFrame, topLight, type Canvas } from './light';
import { rayChunks } from './rayChunks';
import { ScreenTiles } from './rayTiles';
import { UNSEEN_MOST } from './trialFog';
import { meshesUnder, seenThrough } from './trialSightline';
import * as renderer from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { seenShareAt } from '../../../src/core/sight';
import type { Room } from '../../../src/world/rooms';

/** every how many of the frame's pixels across and down a ray is sent */
const EVERY = 10;
/** of those, every how many across and down a ray is sent through a dark pixel (under `GLOW_LEAST`), which can never
 *  be a glow: read so that a frame whose fog hides all it should still reads what he can't see. Sent through every
 *  one, the rays through the dark were most of `lab trialtunnel`'s time */
const DARK_EVERY = 4;
/** how far a ray reaches (m): past the cavern's far wall from the top view's highest eye */
const RAY_REACH = 200;
/** how bright a pixel of what he can't see must be to be a glow (linear, its brightest channel): what the fog hides
 *  reads 0, and a chamber crystal's light in the air fading out over the hidden chamber as the view rose from the
 *  tunnel read 0.001 to 0.004, a blue blob on the player's screen (from play: "some lights flicker in the fog of war
 *  when changing views"); the canary's grey fog 0.3 to 0.65 */
const GLOW_LEAST = 0.0005;
/** the island's floor, judged only further from what he sees (`FLOOR_DEEP`) */
const FLOOR: readonly string[] = ['island', 'flagstones'];
/** how far round a place he can't see it must be unseen too to be judged (m): past the fog's soft edge */
const DEEP = 3;
/** as `DEEP`, for the island's floor: near him the shader reads the fog off a ground map of its own, wider round
 *  the mouth than the page's reading of the rays, and the floor 6.7 m aside of it read lit by a metre's margin; left
 *  unjudged, a crystal's light in the air over the floor round it went unread; at 3, one pixel of the floor by the
 *  mouth from the steps' head, lit as the shader sees it */
const FLOOR_DEEP = 4;

/** Whether he can't see (x, z), nor anywhere `by` round it. */
function deepUnseen(x: number, z: number, by = DEEP): boolean {
  for (const [dx, dz] of [[0, 0], [by, 0], [-by, 0], [0, by], [0, -by]]) {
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
  /** the pixels lit beside something he sees, on its silhouette (not judged) */
  edgeLit: number;
  brightest: number;
  /** the most light of any pixel read, a glow or under one */
  most: number;
  /** the brightest lit pixel's thing, its name and where it stands (x, z) */
  what: string | null;
  /** where the brightest lit pixel is on screen, shares of its width and height from its top left */
  shownAt: { across: number; down: number } | null;
}

/** The world alone drawn, the UI's panels and the world's labels left out. */
export function worldAlone(lab: Lab): Canvas {
  renderer.showPanels(false);
  renderer.showOverlays(false);
  try {
    return drawFrame(lab);
  } finally {
    renderer.showPanels(true);
    renderer.showOverlays(true);
  }
}

/** The room's meshes drawn now, cut into chunks for rays, and the hero's, which he sees. */
function shownMeshes(room: Room): { meshes: Mesh[]; hero: Set<Mesh> } {
  const hero = new Set(meshesUnder(G.player.model.root));
  return { meshes: [...rayChunks(meshesUnder(room.group)), ...hero], hero };
}

/** how far round a lit pixel (px) another ray must meet something he can't see too for it to be judged: a pixel on
 *  the silhouette of something he sees takes its light by the samples on it (MSAA 4), while the ray through its
 *  middle meets what's past it, and the steps' head read the water 58 m down lit 0.012 beside the floor's edge */
const EDGE = 2;

/** what a pixel that meets nothing of the room is called: the room's black round what's shown */
const THE_DARK = 'the dark round what\'s shown';

/** What a pixel shows that he can't see, judged: the first thing met that hides what's past it, or the dark past
 *  everything (the room's black, where the chamber's light in the air stood as blobs as the view switched: from play,
 *  "some lights flicker in the fog of war when changing views", in the tunnel; a pixel of nothing was passed over,
 *  and read nothing there); null where it shows something he sees. */
function judgedAt(hits: Hit[], hero: Set<Mesh>): { name: string; point: Vec3 | null } | null {
  if (hits.length === 0) return { name: THE_DARK, point: null };
  // (a ghost's own colour goes black in the fog, and the light behind it still shows through it: what's judged
  // is the first thing met that hides what's past it, the arch's ghost over the lit floor read 0.03 of white;
  // and only where everything seen through before it is unseen too: the stair up's mist, which he sees, glowed
  // over a tower past it, read as the tower lit, 0.49 of white)
  const solid = hits.findIndex((met) => !seenThrough(met.object as Mesh));
  if (solid < 0) return null;
  if (hero.has(hits[solid].object as Mesh)) return null;
  // (the tunnel's own stone is shown whole all round him: its walls are the fog's walls, as lines on the floor, and a
  // point on one, lit by the lantern, read as past them)
  if (nameOf(hits[solid].object as Mesh).startsWith('tunnel')) return null;
  if (!hits.slice(0, solid + 1).every((met) => deepUnseen(met.point.x, met.point.z))) return null;
  const hit = hits[solid];
  return { name: nameOf(hit.object as Mesh), point: hit.point };
}

/** A mesh's name, or its parent's where it has none (a chunk's is its mesh's). */
function nameOf(mesh: Mesh): string {
  return mesh.name || mesh.parent?.name || mesh.type;
}

/**
 * Every `every`th pixel (`EVERY` unless given) of the world drawn alone: the thing a ray through it meets first,
 * and whether he can't see that thing's place (the fog's own answer, `seenShareAt`) while the pixel is lit.
 */
export function unseenLit(lab: Lab, room: Room, every = EVERY): UnseenLit {
  const frame = worldAlone(lab);
  const { meshes, hero } = shownMeshes(room);
  const tiles = new ScreenTiles(meshes, G.camera);
  const ray = new Raycaster();
  ray.far = RAY_REACH;
  const read: UnseenLit = {
    points: 0, lit: 0, floorLit: 0, edgeLit: 0, brightest: 0, most: 0, what: null, shownAt: null,
  };
  /** Whether the ray through the pixel (column, row) shows something he sees. */
  const seenAt = (column: number, row: number): boolean => {
    through.set((column / frame.width) * 2 - 1, (row / frame.height) * 2 - 1);
    ray.setFromCamera(through, G.camera);
    return judgedAt(tiles.hits(ray, through.x, through.y), hero) === null;
  };
  /** Whether a pixel stands on the silhouette of something he sees (a ray `EDGE` px round it shows it). */
  const besideSeen = (column: number, row: number): boolean =>
    seenAt(column + EDGE, row) || seenAt(column - EDGE, row)
    || seenAt(column, row + EDGE) || seenAt(column, row - EDGE);
  const through = new Vec2();
  for (let row = every / 2, down = 0; row < frame.height; row += every, down++) {
    for (let column = every / 2, across = 0; column < frame.width; column += every, across++) {
      // (its brightest channel: a crystal's blue glow is a fourteenth of its light in luminance)
      const light = topLight(frame, (row * frame.width + column) * 4);
      const dark = light < GLOW_LEAST;
      if (dark && (down % DARK_EVERY !== 0 || across % DARK_EVERY !== 0)) continue;
      // (the canvas reads from its bottom row up)
      through.set((column / frame.width) * 2 - 1, (row / frame.height) * 2 - 1);
      ray.setFromCamera(through, G.camera);
      const hit = judgedAt(tiles.hits(ray, through.x, through.y), hero);
      if (!hit) continue;
      read.points++;
      read.most = Math.max(read.most, light);
      if (dark) continue;
      const point = hit.point;
      if (point && FLOOR.includes(hit.name) && !deepUnseen(point.x, point.z, FLOOR_DEEP)) {
        read.floorLit++;
        continue;
      }
      if (besideSeen(column, row)) {
        read.edgeLit++;
        continue;
      }
      read.lit++;
      if (light <= read.brightest) continue;
      read.brightest = light;
      read.shownAt = { across: column / frame.width, down: 1 - row / frame.height };
      const at = point ? ` at (${point.x.toFixed(1)}, ${point.y.toFixed(1)}, ${point.z.toFixed(1)})` : '';
      read.what = `${hit.name}${at}`;
    }
  }
  return read;
}

/** Its line. */
export function unseenLine(read: UnseenLit): string {
  const what = read.what ? `, the brightest ${read.brightest.toFixed(3)} of white, on ${read.what}` : '';
  const floor = read.floorLit
    ? `; of the island's floor within ${FLOOR_DEEP} m of what he sees ${read.floorLit}, not judged`
    : '';
  const edge = read.edgeLit ? `; on the edge of what he sees ${read.edgeLit}, not judged` : '';
  const lit = `${read.lit} of ${read.points} pixels read lit${what}${edge}`;
  return `what he can't see, on screen: ${lit} (a glow from ${GLOW_LEAST})${floor}`;
}

/** What's wrong in it, or null. */
export function unseenWrong(read: UnseenLit): string | null {
  if (read.points === 0) return 'read nothing he can\'t see on screen';
  if (read.lit === 0) return null;
  return `lit ${read.lit} pixels of what he can't see, the brightest ${read.brightest.toFixed(3)} of white, `
    + `on ${read.what}`;
}
