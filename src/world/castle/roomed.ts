// The keep's floors gathered place by place: what stands in the hall, and in each of the rooms off it, under a node of
// its own, its still parts merged there (`mergeApart`, stillMerge.ts). Merged as wide as the keep, all eight rooms'
// furniture was drawn from every one of them; now what no doorway shows is left out (roomSight.ts).
import { HALL, INSIDE, UPPER } from '../../data/castleKeep';
import { Box3, boundsOf, Node, type InstancedMesh, type PointLight } from '../../engine/api/index.ts';

/** Where in the keep: the hall, or a room off it by its side of the hall and its end. */
export type Place = { side: 0 } | { side: -1 | 1; south: boolean };
/** A place's pieces on one floor (`up`: the upper), and the room each takes. */
export interface Gathered { node: Node; place: Place; up: boolean; pieces: Box3[] }

/** how far into its place's wall a piece may be let (m): what stands in a wall, or through it, is seen from both sides
 *  and is no place's */
const LET_IN = 0.1;

/** The place all of `box` stands in; none when it reaches past one. */
function placeOf({ min, max }: Box3): Place | null {
  if (min.x > -HALL.half - LET_IN && max.x < HALL.half + LET_IN) return { side: 0 };
  const [wall, between] = [HALL.half + INSIDE.thick - LET_IN, INSIDE.thick / 2 - LET_IN];
  const side = max.x < -wall ? -1 : min.x > wall ? 1 : 0;
  if (!side || (min.z < between && max.z > -between)) return null;
  return { side, south: min.z > 0 };
}

/** Whether `piece` holds an instanced mesh (the shelves' books): the engine culls each of those itself. */
function instanced(piece: Node): boolean {
  let found = false;
  piece.traverse((part) => { found ||= !!(part as InstancedMesh).isInstancedMesh; });
  return found;
}

const nameOf = (place: Place): string =>
  place.side ? `${place.south ? 'south' : 'north'} ${place.side < 0 ? 'west' : 'east'} room` : 'hall';

/** The still pieces straight under `parent` put under a node for each place of either floor (what bears the upper floor,
 *  and hangs from it, is the lower's). */
export function gatherPlaces(parent: Node): Gathered[] {
  parent.updateMatrixWorld(true);
  const places = new Map<string, Gathered>();
  for (const piece of [...parent.children]) {
    const { mergeApart, noMerge, noBake } = piece.userData;
    if (mergeApart || noMerge || noBake || (piece as PointLight).isPointLight || instanced(piece)) continue;
    const box = boundsOf(piece);
    const place = box.isEmpty() ? null : placeOf(box);
    if (!place) continue;
    const up = box.max.y > UPPER.top + LET_IN || box.min.y > UPPER.top - LET_IN / 2;
    const name = `${up ? 'upper' : 'lower'} ${nameOf(place)}`;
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
