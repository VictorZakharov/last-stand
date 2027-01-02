// What a doorway hides, for every building walked into whose walls and roof stand whole round it: each declares its
// doorway as data (`Doorway`, the hall of heroes' in `hallPortal.ts`), and one cull runs through all of them. With the
// camera inside one, what stands outside is drawn only where the doorway shows it: each of the village's parts lying
// wholly outside the building (a part holding a light or an unculled or instanced mesh gone into part by part), each
// foe (the yard's dummies), the meadow's tiles as they're listed (`hiddenByDoorway`) and the trees' cells
// (`hideCellsWhere`), each tested against the cone from the eye through the doorway. What's left out casts no shadow in
// that frame, so a part or a foe goes only where its shadow neither shows through the doorway nor falls on the
// building (in through its windows: `shadowFall.ts`). From outside it's the other way round: with the camera before the
// doorway, the walls whole and nothing that blends thinning, what lies wholly inside (the village's parts, and what
// stands on the floor of the scene's own: the heroes on the hall's dais) is drawn only where it meets the cone from the
// camera through the doorway, opening inside.
//
// Before it was data, the hall's cull was code of its own (looking out of the hall at the square, 555 draws to 427;
// facing the hall from the square, its room and heroes 128 of 429 draws whatever the doorway showed of them): a new
// building walked into declares its doorway (`addDoorway`) and is culled with no code of its own, held to the frame
// drawn whole from every stand by `lab village --only sweepWithinBudgets` (`registerCull` below).
import {
  Box3, Camera, type DirectionalLight, InstancedMesh, Light, Mesh, Node, Sphere, Vec3, World,
} from '../engine/api/index.ts';
import { blendedSolid } from '../core/seeThrough';
import { hideCellsWhere, isDrawingStill } from './culling';
import { hideStreetActors } from './streetActors';
import { registerCull } from './culls';
import { type Behind, collectBehind, doorwayBounds, isMoving, movesTold, partsBehind, whenMoved } from './behindWalls';
import {
  boxThroughDoor, conesFrom, conesOut, DOORWAY_SPARE, dropCones, fromSill, seenThroughDoor, shutOpenings,
} from './doorCones';
import { fallOf, type ShadowFall, withShadow } from './shadowFall';
import { hideDepths } from './underGround';
import { G } from '../state';
import type { Doorway } from './doorwayShape';

export type { Doorway, Opening } from './doorwayShape';

/** a foe's sphere round its feet: how high its middle is, and its radius (m) */
const FOE_ROUND = { up: 1, radius: 1.5 };
/** how deep the village's groups are gone into for what lies wholly inside a building */
const INSIDE_DEPTH = 2;

/** How the cull runs: by the doorways, not at all, or leaving out all it may whether a doorway shows it or not (the
 *  lab's: `lab village` reads a frame with it and without, and plants the last as its canary). */
export type DoorCull = 'door' | 'off' | 'all';
let mode: DoorCull = 'door';
/** The cull run as `how` says from now on (the lab). */
export function setDoorCull(how: DoorCull): void {
  mode = how;
  shutOpenings(how === 'all');
}
registerCull('what doorways hide', (off) => setDoorCull(off ? 'off' : 'door'));

/** How a part is culled: by its sphere and its box, not at all (meeting the building's box, empty, or kept always), or
 *  part by part under it (it holds what's kept always beside what isn't: a brazier's light, a cottage's lit lamp). */
type Culled = { round: Sphere; box: Box3 } | 'never' | 'children';

/** A doorway as the cull keeps it: how each part outside is culled, and what lies inside, found as first needed
 *  (what the village builds stands still). */
interface Kept {
  door: Doorway;
  culled: WeakMap<Node, Culled>;
  inside: { part: Node; round: Sphere }[] | null;
}
const doorways: Kept[] = [];
whenMoved((part) => { for (const kept of doorways) kept.culled.delete(part); });

/** `door` culled from now on, as the frame is drawn from inside its building or before it. */
export function addDoorway(door: Doorway): void {
  doorways.push({ door, culled: new WeakMap(), inside: null });
  if (door.behind) solids.push({ solid: door.behind, door });
}

/** what hides what's behind it: a building walked into, by its `door`, or one closed all round */
const solids: { solid: Behind; door?: Doorway }[] = [];

/** `solid` hides what stands behind it from now on: a building nothing is seen through. */
export function addSolid(solid: Behind): void {
  solids.push({ solid });
}

/** A place's own cull of its frames: leaves out what `camera` can't see of it, and says what shows it again after. */
export type FrameCull = (camera: Camera) => () => void;
const frameCulls: FrameCull[] = [];

/** `cull` run round each frame from now on (the castle's keep, its rooms seen by their doorways alone). */
export function addFrameCull(cull: FrameCull): void {
  frameCulls.push(cull);
}

/** the parts left out of this frame's draw */
const hidden: Node[] = [];
/** the doorway this frame is drawn looking out through (its cone set), if one */
let lookingOutOf: Kept | null = null;

/** how shadows fall this frame (none: the sky's light casts none) */
let fall: ShadowFall | null = null;

const _box = new Box3(), _shaded = new Box3(), _eye = new Vec3();
const _foe = new Sphere();

/** Whether `object` itself must always be drawn: a light (hidden, the frame's lights would change and every lit
 *  program with them), or a mesh whose bounds aren't where it draws (instanced, or unculled: the meadow's tiles). */
function keptAlways(object: Node): boolean {
  const mesh = object as Mesh;
  if ((object as Light).isLight || (object as InstancedMesh).isInstancedMesh) return true;
  return mesh.isMesh === true && !mesh.frustumCulled;
}

/** Cached per-part check for `holdsKept`: the village's static hierarchy never gains lights/instanced meshes, and
 *  walking every child subtree on every frame in `hideBehind` burned ~11 ms/s in third-person view. */
const holdsKeptCache = new WeakMap<Node, boolean>();

/** Whether anything under `part`, itself with it, must always be drawn. */
function holdsKept(part: Node): boolean {
  const cached = holdsKeptCache.get(part);
  if (cached !== undefined) return cached;
  let kept = false;
  part.traverse((object) => {
    if (!kept && keptAlways(object)) kept = true;
  });
  holdsKeptCache.set(part, kept);
  return kept;
}

/** How `part` is culled from inside `kept`'s building, made as it's first read. */
function cullOf(kept: Kept, part: Node): Culled {
  let how = kept.culled.get(part);
  if (how !== undefined) return how;
  how = 'never';
  if (keptAlways(part) || isMoving(part)) how = 'never';
  else if (holdsKept(part)) how = 'children';
  else {
    doorwayBounds(part, _box);
    if (!_box.isEmpty() && !_box.intersectsBox(kept.door.box)) {
      how = { round: _box.getBoundingSphere(new Sphere()), box: _box.clone() };
    }
    // (a group of the village's own meeting the building is gone into: the Trials' ruins reach round the hall's back
    // corners, and their cells, merged apart, were all drawn from inside it)
    else if (!_box.isEmpty() && part.userData.mergeApart) how = 'children';
  }
  kept.culled.set(part, how);
  return how;
}

/** Whether the eye stands in the doorway's opening, through the wall's thickness: walked in, the camera trails him
 *  4.5 m and stood there for his first steps, and with nothing culled the grass, the trees and the village behind the
 *  hall's walls were drawn and lit unseen (the meadow 35 ms of the 4080's 63 at 20.7 Mpx, from a perf report "village
 *  needs to be 144 fps"). From there too the village is seen through the door alone. */
function inDoorway(door: Doorway, eye: Vec3): boolean {
  const at = fromSill(door, eye);
  return Math.abs(at.x) < door.half && at.y < door.high && at.z >= -door.depth && at.z < -DOORWAY_SPARE;
}

/** Whether `eye` stands inside `door`'s walls, under its roof. */
function eyeInside(door: Doorway, eye: Vec3): boolean {
  const room = door.room;
  const inRoom = eye.x > room.min.x && eye.x < room.max.x && eye.z > room.min.z && eye.z < room.max.z;
  return inRoom || inDoorway(door, eye);
}

/** Whether the grass `box` bounds is out of this frame's sight, the doorway it's drawn looking out through showing
 *  none of it (the meadow's tiles, culled as each is listed: `meadow.ts`). A tile meeting the building's box is culled
 *  as any other: no grass grows in it, so what of it the doorway doesn't show is behind the walls (kept as the merged
 *  parts are, the tiles along the hall's walls were a fifth of the grass of a frame looking in from its doorway, all
 *  of it unseen). */
export function hiddenByDoorway(box: Box3): boolean {
  return lookingOutOf !== null && !boxThroughDoor(box);
}

/** Whether a cell of an instanced mesh outside the building (`sphere`, in the world) is out of this frame's sight,
 *  the doorway showing none of it (`culling.ts`'s cells: the trees round the village, instanced, were never culled by
 *  the hall's doorway, and their leaves cut out behind its walls were 3.8 ms of the 4080's scene pass at 20.7 Mpx). */
function cellHiddenByDoor(sphere: Sphere): boolean {
  return lookingOutOf !== null && !lookingOutOf.door.box.intersectsSphere(sphere) && !seenThroughDoor(sphere);
}

/** Whether the frame drawn by `camera` can be culled by a doorway at all: the game's camera, the village shown,
 *  the still shadows not being drawn, and the cull on. */
function cullable(camera: Camera, village: Node): boolean {
  return mode !== 'off' && camera === G.camera && village.visible && !isDrawingStill();
}

/** Why the frame `camera` draws now is or isn't culled by a doorway, each of the conditions it takes in turn (the lab
 *  says it where it read no draw culled: `lab village --only hallCulledByDoor`). */
export function doorwayReport(camera: Camera, village: Node): string {
  const eye = camera.getWorldPosition(new Vec3());
  const said = [`mode ${mode}`, `the game's camera ${camera === G.camera}`, `the village shown ${village.visible}`,
    `still shadows being drawn ${isDrawingStill()}`];
  for (const { door } of doorways) {
    const walls = door.wallsSaid ? ` (${door.wallsSaid()})` : '';
    said.push(`${door.name}: walls whole ${door.whole()}${walls}, the eye inside ${eyeInside(door, eye)}`);
  }
  return said.join(', ');
}

/** Whether the eye at `eye` looks out of `door`'s building through its doorway alone: inside it, its walls whole. */
const lookingOut = (door: Doorway, eye: Vec3): boolean => door.whole() && eyeInside(door, eye);

/** Whether the eye at `eye` looks into `door`'s building through its doorway alone: before it, its walls whole and
 *  nothing that blends thinning (a wall thinned, a hole round him, shows what's past it). */
function lookingIn(door: Doorway, eye: Vec3): boolean {
  if (!door.whole() || !blendedSolid()) return false;
  return fromSill(door, eye).z > DOORWAY_SPARE && !eyeInside(door, eye);
}

/** The village's parts wholly inside `door`'s building, down to its groups' groups, each with its sphere (a part
 *  holding a light never, as hidden the frame's lights would change). */
function insideOf(door: Doorway, village: Node): { part: Node; round: Sphere }[] {
  const found: { part: Node; round: Sphere }[] = [];
  const visit = (group: Node, deep: number): void => {
    for (const part of group.children) {
      if (keptAlways(part)) continue;
      doorwayBounds(part, _box);
      if (_box.isEmpty()) continue;
      if (door.inside.containsBox(_box) && !holdsKept(part)) {
        found.push({ part, round: _box.getBoundingSphere(new Sphere()) });
      } else if (deep < INSIDE_DEPTH && !(part as Mesh).isMesh && _box.intersectsBox(door.inside)) {
        visit(part, deep + 1);
      }
    }
  };
  visit(village, 0);
  return found;
}

/** `part` left out of this frame's draw. */
function hide(part: Node): void {
  part.visible = false;
  hidden.push(part);
}

/** Leaves out of the frame's draw what stands inside `kept`'s building and isn't seen through its doorway: the
 *  village's parts there, and what stands on its floor of the scene's own (a sphere round each one's feet). */
function hideInside(kept: Kept, scene: World, village: Node): void {
  kept.inside ??= insideOf(kept.door, village);
  for (const { part, round } of kept.inside) {
    if (part.visible && !seenThroughDoor(round)) hide(part);
  }
  for (const part of scene.children) {
    if (!part.visible || part === village || keptAlways(part)) continue;
    const at = part.position;
    if (!kept.door.inside.containsPoint(at)) continue;
    _foe.center.copy(at).y += FOE_ROUND.up;
    _foe.radius = FOE_ROUND.radius;
    if (!seenThroughDoor(_foe)) hide(part);
  }
}

/** Whether the shadow of what `box` bounds, outside `kept`'s building, falls on the building (in through its windows)
 *  or where its doorway shows. */
function shadesSeen(kept: Kept, box: Box3): boolean {
  if (!fall) return false;
  withShadow(box, fall, _shaded);
  return _shaded.intersectsBox(kept.door.box) || boxThroughDoor(_shaded);
}

/** `parts` left out of the frame's draw where they stand outside `kept`'s building and aren't seen through its
 *  doorway. */
function hideParts(kept: Kept, parts: readonly Node[]): void {
  for (const part of parts) {
    if (!part.visible) continue;
    const how = cullOf(kept, part);
    if (how === 'children') hideParts(kept, part.children);
    if (how === 'never' || how === 'children' || seenThroughDoor(how.round) || shadesSeen(kept, how.box)) continue;
    hide(part);
  }
}

/** Leaves out of the frame's draw what stands outside `kept`'s building and isn't seen through its doorway. */
function hideOutside(kept: Kept, village: Node): void {
  hideParts(kept, village.children);
  for (const foe of G.enemies) {
    if (!foe.hasRig || !foe.obj.visible) continue;
    _foe.center.copy(foe.obj.position).y += FOE_ROUND.up;
    _foe.radius = FOE_ROUND.radius;
    if (!seenThroughDoor(_foe) && !shadesSeen(kept, _foe.getBoundingBox(_box))) hide(foe.obj);
  }
}

/** What was left out shown again (`on`), or hidden again. */
function showHidden(on: boolean): void {
  for (const part of hidden) part.visible = on;
}

/** What stands behind the buildings from where the eye last stood, asked again only as it moves or a building opens or
 *  shuts: walking the village's tree every frame burned ~12 ms/s in `behindWalls.ts`. */
const behind = {
  /** the village read, how many parts it held, the moves told by then, and the parts */
  village: null as Node | null, count: -1, moves: 0, parts: [] as ReturnType<typeof partsBehind>,
  /** what it was asked for: which solids stood whole (a bit each), the cull's way, how shadows fell, and the eye */
  asked: '', eye: new Vec3(NaN, NaN, NaN), hidden: new Set<Node>(),
};

/** Leaves out of the frame's draw what stands wholly behind a building from `eye`, outside them all. */
function hideBehind(village: Node, eye: Vec3): void {
  if (behind.village !== village || behind.count !== village.children.length || behind.moves !== movesTold()) {
    behind.village = village;
    behind.count = village.children.length;
    behind.moves = movesTold();
    behind.parts = partsBehind(village, holdsKept);
    behind.asked = '';
  }
  let whole = 0;
  solids.forEach(({ solid }, at) => { if (solid.whole()) whole |= 1 << at; });
  const asked = `${mode} ${whole} ${fall ? `${fall.x},${fall.z}` : 'none'}`;
  if (behind.asked !== asked || !behind.eye.equals(eye)) {
    behind.asked = asked;
    behind.eye.copy(eye);
    behind.hidden.clear();
    solids.forEach(({ solid, door }, at) => {
      if (!(whole & (1 << at)) || (door && eyeInside(door, eye))) return;
      if (door) conesOut(door, eye);
      collectBehind(solid, eye, behind.parts, behind.hidden, { seen: door && boxThroughDoor, fall });
    });
  }
  for (const part of behind.hidden) if (part.visible) hide(part);
}

/** The frame about to be drawn by `camera` culled by the first doorway it looks out of, else by the first it looks
 *  into. */
function cullFrame(camera: Camera, scene: World, village: Node): void {
  if (!cullable(camera, village)) return;
  const eye = camera.getWorldPosition(_eye);
  // (the canary leaves out all it may, whatever it shades)
  fall = mode === 'all' || !culled ? null : fallOf(culled.light);
  hideStreetActors(camera, fall, hide);
  hideDepths(camera, eye, hide, mode === 'all');
  const out = doorways.find((kept) => lookingOut(kept.door, eye));
  if (out) {
    conesFrom(out.door, eye, false);
    lookingOutOf = out;
    hideOutside(out, village);
    return;
  }
  const into = doorways.find((kept) => lookingIn(kept.door, eye));
  // (the cone isn't set for the cells and the meadow: they're outside, before the building)
  if (into) {
    conesFrom(into.door, eye, true);
    hideInside(into, scene, village);
  }
  // (what's behind a building is hidden by its walls alone: its roof opened as he sees in through its door, the
  // doorway's own cull above doesn't run)
  hideBehind(village, eye);
}

/** the scene and the village the doorways cull, and the light whose shadows they keep (`cullByDoorways`) */
let culled: { scene: World; village: Node; light: DirectionalLight } | null = null;

/**
 * The frame the Rust engine is about to draw by `camera` culled by the doorways, and what to call once it's drawn
 * (what was left out shown again). The engine runs none of what the game hangs on three's render of the scene
 * (`engine/index.ts`), and without this the heroes on the hall's dais and its room, behind its walls, were 133 of
 * a frame's 558 records from the square, and the whole village was written looking out of the hall. What's left
 * out casts no shadow in the engine's frame: its one walk makes the frame's list and the sun's.
 */
export function cullForEngine(camera: Camera): () => void {
  const shows = frameCulls.map((cull) => cull(camera));
  if (culled) cullFrame(camera, culled.scene, culled.village);
  return () => {
    for (const show of shows) show();
    showHidden(true);
    hidden.length = 0;
    lookingOutOf = null;
    dropCones();
  };
}

/** Culls `village`'s parts, the foes and what stands in a building of the scene's own by every doorway added
 *  (`addDoorway`) as `scene` is drawn: by the engine round its frame (`cullForEngine`), and the culled cells by the
 *  doorway too. `light` is the sky's: what's left out casts nothing, so what it would shade in sight is kept. */
export function cullByDoorways(scene: World, village: Node, light: DirectionalLight): void {
  hideCellsWhere(cellHiddenByDoor);
  culled = { scene, village, light };
}
