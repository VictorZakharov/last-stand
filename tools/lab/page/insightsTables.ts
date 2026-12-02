// `lab insights`'s read of the library's six reading tables (#964, world/studyBooks.ts `TABLES`): each by the room's
// sides, near a wall, with the floor round the room's middle clear. From Kenneth's play of the preview: "off placement
// for a table, have it be on the sides, not middle of room" (the one between the rugs and the globe). Pictured from
// straight above, the whole room in the frame.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { HOUSES } from '../../../src/data/houses';
import { study } from '../../../src/world/studyBooks';
import { tableReachable } from '../../../src/game/studyBooks';

/** how far a table's middle may stand from the nearest wall's face (m): a table, its reader's side to the room, and
 *  the bookcases' depth between */
const BY_A_WALL = 1.35;
/** how far above the room's floor the picture's camera looks straight down from (m): the whole room in its field */
const PLAN_HIGH = 30;

/** The nearest wall's face to (x, z) in the room's frame, and how far it is (m). */
function nearestWall(x: number, z: number): { wall: string; off: number } {
  const [halfX, halfZ] = HOUSES.library.half;
  const walls = [
    { wall: 'west', off: x + halfX }, { wall: 'east', off: halfX - x },
    { wall: 'back', off: z + halfZ }, { wall: 'front', off: halfZ - z },
  ];
  return walls.reduce((a, b) => (b.off < a.off ? b : a));
}

/** Each reading table by a wall, its distance said, and a way to its reading place; the canary stands one in the
 *  room's middle, where Kenneth found one. */
export function tablesBySides(lines: string[], problems: string[], canary: boolean): void {
  const spots = study.spots.map((spot) => ({ x: spot.x, z: spot.z }));
  if (canary) spots[0] = { x: 1.15, z: -0.55 };
  const said = spots.map((t, k) => {
    const { wall, off } = nearestWall(t.x, t.z);
    const way = tableReachable(k);
    if (off > BY_A_WALL) problems.push(`table ${k} stands ${off.toFixed(2)} m from the nearest wall: out on the floor`);
    if (!way) problems.push(`table ${k}'s reading place has no way to it from the room's middle`);
    return `${k} ${off.toFixed(2)} m off the ${wall}${way ? '' : ' (no way)'}`;
  });
  lines.push(`the reading tables, each from its nearest wall: ${said.join(', ')}`);
}

/** The library from straight above, the whole room in the frame: where the tables stand. */
export function roomPlan(lab: Lab): Pictured {
  const middle = study.group!.localToWorld(new Vec3(0, 0, 0));
  return lab.picture('insights-room-plan', ['plan'], ['the library from above: its six reading tables by the sides'],
    { at: middle, distance: PLAN_HIGH });
}
