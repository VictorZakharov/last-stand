// The keep's floors gathered place by place: what stands in the hall, and in each of the rooms off it, under a node of
// its own, its still parts merged there (`mergeApart`, stillMerge.ts). Merged as wide as the keep, every room's
// furniture was drawn from every one of them; now what no doorway shows is left out (roomSight.ts).
import { UPPER } from '../../data/castleKeep';
import type { FloorPlan, PlanRoom } from '../../data/castlePlans';
import { Box3, boundsOf, Node, type InstancedMesh, type PointLight } from '../../engine/api/index.ts';

/** A room's pieces on one floor (`up`: the upper), and the space each takes. */
export interface Gathered<Id extends string = string> { node: Node; place: Id; up: boolean; pieces: Box3[] }

/** how far into its place's wall a piece may be let (m): what stands in a wall, or through it, is seen from both sides
 *  and is no place's */
const LET_IN = 0.1;

/** The room all of `box` stands in, on a floor; none when it reaches past one. */
function placeOf<Id extends string>(plan: FloorPlan<Id>, { min, max }: Box3, up: boolean): PlanRoom<Id> | null {
  const within = plan.rooms.find((room) => (room.up === up || room.id === plan.through)
    && min.x > room.west - LET_IN && max.x < room.east + LET_IN && min.z > room.north - LET_IN && max.z < room.south + LET_IN);
  return within ?? null;
}

/** Whether `piece` holds an instanced mesh (the shelves' books): the engine culls each of those itself. */
function instanced(piece: Node): boolean {
  let found = false;
  piece.traverse((part) => { found ||= !!(part as InstancedMesh).isInstancedMesh; });
  return found;
}

/** how tall a piece is that may hide him, how low what stands on the floor begins, and how near a wall's face it stands (m) */
const TALL = 1.45, STANDS = 0.5, BY_WALL = 0.45;

function pieceBox(piece: Node): Box3 {
  const bounds = piece.userData.keepBounds;
  if (!bounds) return boundsOf(piece);
  delete piece.userData.keepBounds;
  const box = new Box3();
  box.min.fromArray(bounds);
  box.max.fromArray(bounds, 3);
  return box.translate(piece.parent!.position);
}

/** `piece` one that goes as it hides him wherever in its room it stands, as those against a wall do: a column the camera stands
 *  in behind him (its near faces gone, it was two bright rings across the view). */
export function hidesNobody(piece: Node): void { piece.userData.hidesNobody = true; }

/** The tall pieces straight under `parent` that stand against a wall of their room, and its columns, each kept to itself: it can be
 *  left out alone when it's between the eye and him (innerCut.ts). */
function all<T>(steps: Generator<void, T>): T {
  for (;;) {
    const part = steps.next();
    if (part.done) return part.value;
  }
}

export function tallPieces<Id extends string>(plan: FloorPlan<Id>, parent: Node): Gathered<Id>[] {
  parent.updateMatrixWorld(true);
  return all(tallPiecesSteps(plan, parent, new Map()));
}

/** The keep has already updated both storeys in castingSteps. No transforms
 *  change between that pass and gathering pieces under identity nodes. */
export function* tallPiecesSteps<Id extends string>(plan: FloorPlan<Id>, parent: Node, boxes: Map<Node, Box3>): Generator<void, Gathered<Id>[]> {
  let count = 0;
  yield;
  const found: Gathered<Id>[] = [];
  for (const piece of parent.children) {
    if (++count % 12 === 0) yield;
    const { hidesNobody: anywhere, mergeApart, mergeWithin, noMerge, noBake } = piece.userData;
    // (a bed he can lie on is kept apart for its outline, and stands still all the same)
    if (mergeApart || (noMerge && !mergeWithin) || noBake || (piece as PointLight).isPointLight) continue;
    const box = boxes.get(piece) ?? pieceBox(piece);
    boxes.set(piece, box);
    if (box.isEmpty()) continue;
    const up = box.min.y > UPPER.top - LET_IN / 2;
    const floor = up ? UPPER.top : 0;
    if (box.max.y < floor + TALL || box.min.y > floor + STANDS) continue;
    const room = placeOf(plan, box, up);
    if (!room) continue;
    const { id: place, west, east, north, south } = room;
    if (!anywhere && Math.min(box.min.x - west, east - box.max.x, box.min.z - north, south - box.max.z) > BY_WALL) continue;
    if (!noMerge) piece.userData.mergeApart = true;
    found.push({ node: piece, place, up, pieces: [box] });
  }
  return found;
}

/** The still pieces straight under `parent` put under a node for each place of either floor (what bears the upper floor,
 *  and hangs from it, is the lower's). */
export function gatherPlaces<Id extends string>(plan: FloorPlan<Id>, parent: Node): Gathered<Id>[] {
  parent.updateMatrixWorld(true);
  return all(gatherPlacesSteps(plan, parent, new Map()));
}

export function* gatherPlacesSteps<Id extends string>(plan: FloorPlan<Id>, parent: Node, boxes: Map<Node, Box3>): Generator<void, Gathered<Id>[]> {
  let count = 0;
  yield;
  const places = new Map<string, Gathered<Id>>();
  for (const piece of [...parent.children]) {
    if (++count % 12 === 0) yield;
    const { mergeApart, noMerge, noBake } = piece.userData;
    if (mergeApart || noMerge || noBake || (piece as PointLight).isPointLight || instanced(piece)) continue;
    const box = boxes.get(piece) ?? pieceBox(piece);
    if (box.isEmpty()) continue;
    const up = box.max.y > UPPER.top + LET_IN || box.min.y > UPPER.top - LET_IN / 2;
    const place = placeOf(plan, box, up)?.id;
    if (!place) continue;
    const name = `${up ? 'upper' : 'lower'} ${place}`;
    let gathered = places.get(name);
    if (!gathered) {
      const node = new Node();
      node.name = `${parent.name || 'keep'} ${name}`;
      node.userData.mergeApart = true;
      parent.add(node);
      places.set(name, gathered = { node, place, up, pieces: [] });
    }
    gathered.node.add(piece);
    gathered.pieces.push(box);
  }
  return [...places.values()];
}
