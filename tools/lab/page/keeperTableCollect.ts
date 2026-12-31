// A dirty mug left at the sides of every table in turn, for `lab tavern`: each collected by the keeper, his middle
// past the top's edge all the while (Kenneth's notes on him, #704).
import { Vec3 } from './sceneApi.ts';
import { pastEdge } from '../../../src/world/tavernTables';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { aroundTables, sideSpot, type Found } from './keeperKit';

/** a mug collected from a table: his middle at least this far past its top's edge all the while (m) */
export const STAND_OFF_LEAST = 0.15;
const RATE = 60;

/** A mug left dirty at the sides of every table in turn: each collected, his middle past the top's edge all the
 *  while (his body against the tops is the watch's, `BodyClear`). `forget` has the watch forget the lab's move,
 *  `places` where they're left. */
export async function tablePickups(tv: TavernKeeper, frames: (most: number, done?: () => boolean) => Promise<number>,
  forget: () => void, wait: number, places = aroundTables()): Promise<Found> {
  const lines: string[] = [], problems: string[] = [];
  for (const { top, toward } of places) {
    const spot = sideSpot(top, toward);
    const id = tv.mugs.mugs.find(m => m.place.at === 'shelf')?.id;
    if (id === undefined) {
      problems.push('collecting: no clean mug on the shelf to leave on a table');
      break;
    }
    tv.mugs.move(id, { at: 'table', x: spot.x, z: spot.z, y: top.top }, { full: 0.03, dirty: true });
    forget();
    // (one at a time: each washed, dried and shelved before the next is left)
    let nearest = Infinity;
    const keeper = tv.keeper()!, room = keeper.root.parent!, at = new Vec3();
    const took = await frames(wait, () => {
      if (tv.doing().step === 'collect' && tv.doing().job === 'clear') {
        room.worldToLocal(keeper.root.getWorldPosition(at));
        nearest = Math.min(nearest, pastEdge(top, at.x, at.z));
      }
      return tv.mugs.get(id).place.at === 'keeper';
    });
    const where = `the ${top.name} at ${spot.x.toFixed(2)}, ${spot.z.toFixed(2)}`;
    lines.push(
      `collecting: a mug at ${where}: ${
        took < 0
          ? 'NEVER collected'
          : `collected in ${(took / RATE).toFixed(1)} s, his middle at least ${
              (nearest * 100).toFixed(0)
            } cm past its edge`
      }`
    );
    await frames(wait, () => tv.mugs.get(id).place.at === 'shelf');
    if (took < 0)
      problems.push(`collecting: a mug at ${where} was never collected (${tv.doing().job}: ${tv.doing().step})`);
    else if (nearest < STAND_OFF_LEAST)
      problems.push(
        `collecting: he stood in the ${top.name}'s top collecting a mug: his middle ${
          (nearest * 100).toFixed(0)
        } cm past its edge at ${
          where
        }`
      );
  }
  return { lines, problems };
}
