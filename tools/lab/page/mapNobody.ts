// Who is in a floor's picture as it's taken for the maps (`floorAlone`, src/ui/floorShot.ts): none of the castle's
// folk, whoever seated them. From a review of the large map brought closer: the lift's crew stood by the kitchen's
// range and the door's watch by the front door, as if painted on the floor.
import { G } from '../../../src/state';
import { floorAlone } from '../../../src/ui/floorShot';
import { floorHere } from '../../../src/ui/placeSheets';
import { placeMapHere } from '../../../src/ui/placeMinimap';
import type { Node } from '../../../src/engine/api/index.ts';

/** The castle's folk under `node` that are drawn, by name. */
function folkDrawn(node: Node, names: string[] = []): string[] {
  if (!node.visible) return names;
  if (node.userData.folk) names.push(node.name || 'one with no name');
  else for (const child of node.children) folkDrawn(child, names);
  return names;
}

/** Who is in the picture of the floor he's on, against who is there: a line, and what's wrong. `plant`, the canary's:
 *  they are left in it. */
export function readFolk(name: string, plant = false): { line: string; problem: string | null } {
  const map = placeMapHere();
  const place = G.arena.room && G.arena.rooms[G.arena.room];
  if (!map || !place) throw new Error('lab: mapNobody: no place that describes its map');
  const there = folkDrawn(place.group);
  let left: string[] = [];
  const look = (): void => { left = folkDrawn(place.group); };
  if (plant) look();
  else floorAlone(map, floorHere(map), look);
  const line = `  ${name}: ${left.length} of the ${there.length} folk there in its floor's picture`;
  if (left.length) return { line, problem: `${name}: folk in its floor's picture (${left.join(', ')})` };
  return { line, problem: there.length ? null : `${name}: no folk there to be left out: nothing read` };
}
