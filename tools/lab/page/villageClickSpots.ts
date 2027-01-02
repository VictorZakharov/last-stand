// The spots on the village's ground `leftClickWalks` (`villageClickWalk.ts`) clicks, drags between and runs along: open
// to walk to straight, clear of what a click would use, and on the game's view, not under a panel.
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { PagePoint } from './lab';
import { G } from '../../../src/state';
import { overPanels } from '../../../src/core/input';
import { inYard, VILLAGE_OBJECTS } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { lineClear } from '../../../src/world/navigation';
import { stands, walkLength } from '../../../src/world/walkPath';

/** how far off the clicked ground is (m), and the ways round him tried for it (a way is kept if he can walk there
 *  straight and the click lands on the game's view, not on the bag's panel) */
const CLICK_OFF = 4;
const WAYS = 16;
/** how far a clicked spot keeps from the village's objects out of doors (m): a click on one walks him to it to use it,
 *  and the training yard made larger put the first open way's spot 0.6 m from the ghost by its gate */
const OFF_OBJECTS = 2;
/** a way to the clicked spot no longer than this share of the straight line counts as straight */
const STRAIGHT = 1.15;
/** how far a way he runs along must be open (m): the second he's timed over, the pointer before him, and the 2.8 m he
 *  slows over before a wall. A wall 7 m along the first way tried read as a held pointer slowing him */
const HELD_ROOM = 10;

/** Where `point` of the world is on the page (css px). */
export function onPage(point: Vec3): PagePoint {
  const ndc = point.clone().project(G.camera);
  return { x: (ndc.x + 1) / 2 * innerWidth, y: (1 - ndc.y) / 2 * innerHeight };
}

/** Whether a click at `at` lands on the game's view (not on a panel over it: the page's, or one the engine draws on
 *  its canvas, as the bag's are, which the page's own lookup takes for the canvas). */
function onTheView(at: PagePoint): boolean {
  const inside = at.x > 0 && at.y > 0 && at.x < innerWidth && at.y < innerHeight;
  const canvas = inside && document.elementFromPoint(at.x, at.y) === G.renderer.domElement;
  return canvas && !overPanels.at(at.x, at.y);
}

/** Whether (x, z) is clear of every object of the village out of doors, by `OFF_OBJECTS`. */
export function clearOfObjects(x: number, z: number): boolean {
  const outdoors = VILLAGE_OBJECTS.filter((object) => !object.room);
  return outdoors.every((object) => Math.hypot(object.at[0] - x, object.at[1] - z) >= OFF_OBJECTS);
}

/** The spots `off` m from him, in the yard or out of it as he stands, that he walks to straight, in the order of their
 *  ways round him. */
function openSpots(off: number): Vec3[] {
  const hero = G.player;
  const yard = inYard(hero.pos.x, hero.pos.z);
  const spots: Vec3[] = [];
  for (let way = 0; way < WAYS; way++) {
    const round = (way / WAYS) * Math.PI * 2;
    const x = hero.pos.x + Math.sin(round) * off;
    const z = hero.pos.z + Math.cos(round) * off;
    if (inYard(x, z) !== yard || !stands(x, z, hero.radius) || !clearOfObjects(x, z)) continue;
    if (walkLength(hero.pos.x, hero.pos.z, x, z, hero.radius) > off * STRAIGHT) continue;
    spots.push(new Vec3(x, groundHeight(x, z), z));
  }
  return spots;
}

/** The spots `CLICK_OFF` m from him a click on the view reaches. */
function groundsToClick(): Vec3[] {
  const spots = openSpots(CLICK_OFF).filter((spot) => onTheView(onPage(spot)));
  if (!spots.length) throw new Error('clickWalk: no open ground round him that a click on the view reaches');
  return spots;
}

/** Whether he could run straight to `to`: no wall and nothing standing in the way, the yard and all to use off it. */
function straightTo(to: Vec3): boolean {
  const { pos, radius } = G.player;
  const way = to.clone().sub(pos).setY(0);
  const far = way.length();
  way.normalize();
  const face = { along: 0, off: 0, nx: 0, nz: 0 };
  if (G.arena.wall.faceAhead(pos.x, pos.z, way.x, way.z, radius, far, face)) return false;
  if (!lineClear(pos.x, pos.z, to.x, to.z, radius)) return false;
  return [0.25, 0.5, 0.75].map((share) => new Vec3().lerpVectors(pos, to, share))
    .every((spot) => !inYard(spot.x, spot.z) && clearOfObjects(spot.x, spot.z));
}

/** A way he can run `HELD_ROOM` m straight: a unit along the ground. */
export function openWay(): Vec3 {
  const free = openSpots(HELD_ROOM).find(straightTo);
  if (!free) throw new Error(`clickWalk: no way open for ${HELD_ROOM} m from the square`);
  return free.sub(G.player.pos).setY(0).normalize();
}

/** The first spot of `groundsToClick`. */
export const groundToClick = (): Vec3 => groundsToClick()[0];

/** A drag's two spots: where the button goes down, and one at least `CLICK_OFF` m from it that it's dragged to. */
export function dragSpots(): [Vec3, Vec3] {
  const spots = groundsToClick();
  const to = spots.find((spot) => spot.distanceTo(spots[0]) >= CLICK_OFF);
  if (!to) throw new Error('clickWalk: no two spots round him far enough apart to drag between');
  return [spots[0], to];
}
