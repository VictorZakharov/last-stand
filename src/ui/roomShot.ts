// The Homestead's rooms as the minimap shows them: the scene drawn by the engine from straight above, cut at a
// man's height over a floor as an architect's plan is (the camera's near plane), so its floors, rugs, furniture and
// what stands on it show as they are, lit as they are. A plan a floor (from the owner: "we have 2 floors in the living
// room, we need a 1st floor view and a 2nd floor view"): the ground floor's cut under the loft, its deck, the
// chandelier and the beams left out, and the loft's cut over its deck. Drawn as the hero comes in, a plan a frame,
// beside a frame of the game's and never in its place (`frameApart` in core/renderer.ts: the player's view doesn't
// change), the heroes, the particles and the fog left out, and kept only from a draw that left nothing out for a
// pipeline still compiling (asked again the next frame otherwise); drawn again a moment after a curio is placed or
// moved (`decorShownRevision`), the pictures before kept till then. Kept till he leaves the house; till the first is
// taken the minimap draws its plan (roomMinimap.ts), for a frame or two.
import { PerspectiveCamera } from '../engine/api/index.ts';
import { frameApart } from '../core/renderer';
import { withHeroesHidden } from '../entities/models/heroAsOne';
import { particles } from '../fx/particles';
import { G } from '../state';
import { roomsOfScene, type RoomId } from '../data/houses';
import { LOFT } from '../data/houses/home';
import { decorShownRevision } from '../world/homeDecor';

/** how high over the floor the camera stands (m): far enough that the walls' sides hardly show */
const HIGH = 150;
/** where each floor's plan is cut (m over the room's floor): the ground floor's under the loft's deck and beams,
 *  the loft's a man's height over its deck */
const CUTS = { ground: 2.0, loft: LOFT.top + 2.0 } as const;
/** how long the house stands as it is after a curio moves before it's drawn again (s of the game's time), the picture
 *  before kept meanwhile. The first is asked at once: waited for as he came in too, the minimap showed the plan's
 *  bare planks for 0.6 s and more each time (from play: "when homestead map initially loads it loads blank") */
const SETTLE = 0.6;
/** how the picture is lifted for the map (a canvas filter): lit by its candles alone, the rooms read near black
 *  on it */
const LIFT = 'brightness(2.2) contrast(1.08)';
/** the largest the picture is kept (px a side) */
const MOST_PX = 1024;

/** A floor of the house a plan is drawn of. */
export type Storey = keyof typeof CUTS;
/** The pictures of a scene's floors, each null till it's taken. */
export type RoomShots = Record<Storey, HTMLCanvasElement | null>;

/** The ask a frame has been handed. */
type Ask = NonNullable<typeof frameApart.take>;

/** the pictures taken, which scene they're of, and the curios' arrangement each shows */
const shots: RoomShots = { ground: null, loft: null };
const shotShows: Record<Storey, number> = { ground: -1, loft: -1 };
let shotOf = '';
/** the ask waiting for a frame, if one is */
let pending: Ask | null = null;
/** the curios' arrangement last seen, and when the house last changed (the game's time: he came in, a curio moved) */
let shownSeen = -1;
let changedAt = 0;
/** bumped as a picture comes, so the minimap's backdrop is painted again */
let revision = 0;

/** a harness's: `bodies` true leaves the heroes in a picture (`lab ui --states castleMapZoom`); and `lab minimap --shot
 *  --canary`'s: `whole` false takes a picture from a draw that left a pipeline
 *  still compiling out, and `atOnce` false waits `SETTLE` for the first too, as both were */
export const ROOM_SHOT = { bodies: false, whole: true, atOnce: true };

/** How many pictures have come: in the minimap's backdrop's key. */
export const roomShotRevision = (): number => revision;

/** The pictures taken so far, as the minimap draws them (a harness reads them). */
export const roomShotsShown = (): Readonly<RoomShots> => shots;

/** The floors room `room`'s scene has: the loft's only where the living room is in it. */
const storeysOf = (room: RoomId): Storey[] => (roomsOfScene(room).includes('home') ? ['ground', 'loft'] : ['ground']);

/** The pictures of room `room`'s scene from above, `half` m from its middle `x`, `z` to each side of their square,
 *  each null while it isn't taken (asked for here, a floor a frame, once the house has stood as it is a moment). */
export function roomShot(room: RoomId, x: number, z: number, half: number): RoomShots {
  const scene = `${roomsOfScene(room).join(',')}|${half.toFixed(3)}`;
  if (scene !== shotOf) {
    forgetRoomShot();
    shotOf = scene;
    changedAt = G.time;
  }
  const shows = decorShownRevision();
  if (shows !== shownSeen) {
    shownSeen = shows;
    changedAt = G.time;
  }
  // (an ask another took the frame's place of, or a frame that drew no picture, is asked again)
  if (pending && frameApart.take !== pending && frameApart.coming !== pending) pending = null;
  const due = storeysOf(room).find((storey) => shotShows[storey] !== shows);
  const settle = (due && shots[due]) || !ROOM_SHOT.atOnce ? SETTLE : 0;
  if (!pending && due && G.time - changedAt >= settle) ask(scene, due, shows, x, z, half);
  return shots;
}

/** The hero has left the house: its pictures let go, taken afresh as he comes back. */
export function forgetRoomShot(): void {
  shots.ground = null;
  shots.loft = null;
  shotShows.ground = -1;
  shotShows.loft = -1;
  shotOf = '';
}

/** Asks the next frame for floor `storey` of the scene from above, its middle square `half` m to a side kept. */
function ask(scene: string, storey: Storey, shows: number, x: number, z: number, half: number): void {
  const asked: Ask = {
    camera: cameraOver(x, z, half, CUTS[storey]),
    around: withoutBodies,
    sceneAlone: true,
    squarePx: MOST_PX,
    squareFilter: LIFT,
    // (a draw that left a pipeline still compiling out is asked again: taken as he comes in, as the room's
    // pipelines may still compile, a blank picture would be kept till a curio moved)
    whole: ROOM_SHOT.whole,
    taken(frame) {
      if (pending === asked) pending = null;
      if (shotOf !== scene) return;
      shots[storey] = frame;
      shotShows[storey] = shows;
      revision++;
    },
  };
  pending = asked;
  frameApart.take = asked;
}

/** A camera straight over (`x`, `z`), north up, seeing `half` m round it on the frame's shorter side of a floor `floor` m
 *  high, what stands over `cut` m left out. */
export function cameraOver(x: number, z: number, half: number, cut: number, floor = 0): PerspectiveCamera {
  const aspect = G.camera.aspect;
  const tall = half / HIGH / Math.min(1, aspect);
  const fov = (2 * Math.atan(tall) * 180) / Math.PI;
  const camera = new PerspectiveCamera(fov, aspect, HIGH + floor - cut, HIGH + floor + 1);
  camera.layers.mask = G.camera.layers.mask;
  camera.position.set(x, HIGH + floor, z);
  camera.up.set(0, 0, -1);
  camera.lookAt(x, 0, z);
  camera.updateMatrixWorld();
  return camera;
}

/** `draw` run with the heroes, their lights and the particles hidden and no fog (seen from far over the house, the fog the
 *  room is lit for would hide it all): the picture is of the house alone. */
export function withoutBodies(draw: () => void): void {
  const heroes = ROOM_SHOT.bodies ? [] : G.players;
  const hidden = [...heroes.map((player) => player.model.root), particles.glow.points, particles.smoke.points];
  const shown = hidden.map((node) => node.visible);
  for (const node of hidden) node.visible = false;
  // (a staff's light left a green patch on the floor where he stood; their count stays, so nothing compiles)
  const lights = heroes.flatMap(({ staffLight, handLight }) => [staffLight, handLight]).filter((light) => light !== null);
  const bright = lights.map(({ intensity }) => intensity);
  for (const light of lights) light.intensity = 0;
  const fog = G.scene.fog;
  G.scene.fog = null;
  try {
    withHeroesHidden(draw, ROOM_SHOT.bodies);
  } finally {
    G.scene.fog = fog;
    hidden.forEach((node, k) => (node.visible = shown[k]));
    lights.forEach((light, k) => (light.intensity = bright[k]));
  }
}
