// The curios built with a room, where its room is built (#1506: in a room's worker): the Homestead's every piece Odo
// sells (world/houses/home.ts), and Odo's own the day's stock the page tells as his room's build begins
// (world/houses/merchant.ts, `curiosTold`: taken up by world/shopDecor.ts as the shop is stocked; built on the page
// as he came in, his four were a frame of 85 ms), each built once, hidden in a holder of the room's (`CURIOS_BUILT`) with its own box, and taken up
// by the page as its life dresses the room (`takeCurio`, world/homeDecor.ts), which stands each on its spot. Built on
// the page as the room was dressed, they were 800 to 900 ms of pieces there as its door was held, a piece of up to
// 140 ms (`lab ui --states roomsHeld --cold --profile`). The Marble Bust is built on the page (`ON_PAGE`): its head
// is the mage's, grown and carved by workers of its own.
import { Box3, Node, Vec3, boundsOf, type Mesh } from '../engine/api/index.ts';
import { DECOR_IDS, type DecorId } from '../data/decor';
import { buildPiece, buildPieceSteps, ON_PAGE } from './decorPieces';
import { keepApart, type Mats } from './rooms';

/** the holder of the curios built with the room, in its group */
export const CURIOS_BUILT = 'curios built';

/** what the page tells a build of the curios Odo's room shows (the day's stock), asked as the build begins */
let toTell: () => readonly DecorId[] = () => [];
/** what a build was told of them */
let told: readonly DecorId[] = [];

/** On the page: the curios Odo's room shows now, as a build is to be told them (game/decorShop.ts). */
export function tellCurios(now: () => readonly DecorId[]): void { toTell = now; }
/** The curios to tell a build now. */
export const curiosToTell = (): DecorId[] => [...toTell()];
/** In the worker: the curios the page told. */
export function hearCurios(ids: readonly DecorId[]): void { told = ids; }
/** The curios the page told this build (none on the page itself: its own stock is shown there). */
export const curiosTold = (): readonly DecorId[] => told;

/** Piece `id` as the room keeps it: kept apart (merged within itself once it's the page's, `within`: the room's
 *  merge left the pieces dressed after it as they were built), out of the baked shadows (which take hidden meshes
 *  too: baked, a piece cast its shadow where it was built for good, shown or not; it casts as it stands), and hidden
 *  till the slot shows it. */
export function asKept(piece: Node, within: boolean): void {
  keepApart(piece, within);
  piece.traverse((part) => { part.userData.noBake = true; });
  piece.visible = false;
}

/** Piece `id`'s box in its own frame (unturned, its own size), read as built. */
export function ownBoxOf(piece: Node): Box3 {
  piece.updateMatrixWorld(true);
  return boundsOf(piece, new Box3(), true);
}

/** `ownBoxOf` a part a step: the Marble Bust's 12 parts, 174 thousand points, read whole were 7 ms of a frame as the
 *  Homestead's door was held (#1506). */
export function* ownBoxSteps(piece: Node): Generator<void, Box3, undefined> {
  piece.updateMatrixWorld(true);
  const box = new Box3();
  const meshes: Mesh[] = [];
  piece.traverse((part) => { if ((part as Mesh).isMesh) meshes.push(part as Mesh); });
  const point = new Vec3();
  for (const mesh of meshes) {
    yield;
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < (position?.count ?? 0); i++) {
      box.expandByPoint(point.fromBufferAttribute(position!, i).applyMatrix4(mesh.matrixWorld));
    }
  }
  return box;
}

/** Curios `ids` (every one) but those built on the page, built into `group` a piece a step, each hidden in its
 *  holder with its own box (`userData.ownBox`: min and max). */
export function* buildCurios(group: Node, M: Mats, ids: readonly DecorId[] = DECOR_IDS): Generator<void, void, undefined> {
  const holder = new Node();
  holder.name = CURIOS_BUILT;
  group.add(holder);
  for (const id of ids) {
    if (ON_PAGE.has(id)) continue;
    yield;
    const piece = buildPiece(id, M);
    const box = ownBoxOf(piece);
    piece.userData.ownBox = [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z];
    asKept(piece, false);
    holder.add(piece);
  }
}

/** Each part of `piece` on a copy of its geometry of its own, let go with the room: a part a step. */
export function* ownStone(piece: Node): Generator<void, void, undefined> {
  const meshes: Mesh[] = [];
  piece.traverse((part) => { if ((part as Mesh).isMesh) meshes.push(part as Mesh); });
  for (const mesh of meshes) {
    yield;
    const own = mesh.geometry.clone();
    // (a clone shares its source's `userData`, and with it the mark that keeps it on a dispose)
    own.userData = {};
    mesh.geometry = own;
  }
}

/** Curio `id`, one built on the page alone (`ON_PAGE`, the Marble Bust), built into `group`'s holder a step at a
 *  time as the room finishes, hidden with its own box as the curios built with the room are, for `takeCurio`: left
 *  unmerged, each part on a copy of its stone of its own (as the Homestead's, homeDecor.ts `firstPieceOf`). Odo's,
 *  built whole by the shop as he came in, held the room's first frame some 113 ms (#1522). */
export function* curioOnPageSteps(group: Node, M: Mats, id: DecorId): Generator<void, void, undefined> {
  let holder = group.getObjectByName(CURIOS_BUILT);
  if (!holder) {
    holder = new Node();
    holder.name = CURIOS_BUILT;
    group.add(holder);
  }
  const piece = yield* buildPieceSteps(id, M, false);
  yield* ownStone(piece);
  const box = yield* ownBoxSteps(piece);
  piece.userData.ownBox = [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z];
  asKept(piece, false);
  holder.add(piece);
}

/** Curio `id` as the room's build left it in `group`, taken out of its holder with its box, merged within itself
 *  from now on; none where it wasn't built there. */
export function takeCurio(group: Node, id: DecorId): { piece: Node; box: Box3 } | null {
  const holder = group.getObjectByName(CURIOS_BUILT);
  const piece = holder?.children.find((child) => child.userData.curio === id);
  if (!holder || !piece) return null;
  holder.remove(piece);
  if (!holder.children.length) holder.removeFromParent();
  piece.userData.mergeWithin = true;
  const [x0, y0, z0, x1, y1, z1] = piece.userData.ownBox as number[];
  const box = new Box3();
  box.min.set(x0, y0, z0);
  box.max.set(x1, y1, z1);
  return { piece, box };
}
