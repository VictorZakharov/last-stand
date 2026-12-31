// A hero putting his mug down by every table's sides and the bar's front, for `lab tavern`: on the nearest top, its
// edge on his side, a hand's width in (Kenneth's notes, #704).
import { Node, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { BAR, MUG_COUNT } from '../../../src/data/tavern';
import { edgeNear, pastEdge, TABLE_TOPS, type TableTop } from '../../../src/world/tavernTables';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { drinkChoice } from '../../../src/game/drinkChoice';
import type { Stepper } from './takeAle';
import { aroundTables, type Found } from './keeperKit';

/** a mug put down: on its top within this of its edge (m), and within this along it of the edge nearest the hero (m) */
export const DOWN_IN_MOST = 0.18, DOWN_ALONG_MOST = 0.6;

/** A hero putting his mug down (F) by every table's sides and the bar's
 * front: on the nearest top, its edge on his side,
 *  a hand's width in. `myId`: this game's hero's id in the ledger. */
export async function putDowns(
  tv: TavernKeeper,
  run: Stepper,
  frames: (most: number, done?: () => boolean) => Promise<number>,
  forget: () => void,
  roomOf: () => Node,
  myId: string
): Promise<Found> {
  const lines: string[] = [],
    problems: string[] = [];
  const bar: TableTop = {
    name: 'bar',
    x: BAR.x,
    z: (BAR.from + BAR.to) / 2,
    top: BAR.top,
    hx: BAR.half,
    hz: (BAR.to - BAR.from) / 2,
  };
  const stands = [...aroundTables(), { top: bar, toward: { x: BAR.x - 3, z: -1.5 } }];
  const putBack: number[] = [];
  for (const { top, toward } of stands) {
    const e = edgeNear(top, toward.x, toward.z);
    // (where a hero stands to put it down: out from that side by his body and a bench's room)
    const out = top.hx !== undefined && top.name !== 'bar' && Math.abs(e.nx) > 0.5 ? 0.6 : 0.4;
    const standAt = { x: e.x + e.nx * out, z: e.z + e.nz * out };
    G.player.walkTo = null;
    G.player.place(roomOf().localToWorld(new Vec3(standAt.x, 0, standAt.z)), Math.atan2(-e.nx, -e.nz));
    await run(20, () => ({}));
    const id = tv.mugs.mugs.find(m => m.place.at === 'shelf')?.id;
    if (id === undefined) {
      problems.push('put-down: no mug to put down');
      break;
    }
    tv.mugs.move(id, { at: 'hero', who: myId }, { full: 1, dirty: false, held: true });
    forget();
    if ((await frames(60, () => drinkChoice.shown)) < 0) {
      problems.push(`put-down: by the ${top.name}, the mug in his hand never offered its choice`);
      continue;
    }
    const from = roomOf().worldToLocal(G.player.pos.clone());
    await run(1, () => ({ keys: ['f'] }));
    await frames(30, () => tv.mugs.get(id).place.at !== 'hero');
    forget();
    const place = tv.mugs.get(id).place;
    // (each put back on the shelf after: left on the tops, the next fixtures had no mug)
    putBack.push(id);
    if (place.at === 'hero') {
      G.player.standDown();
      await run(10, () => ({}));
    }
    const where = `by the ${top.name} at ${from.x.toFixed(2)}, ${from.z.toFixed(2)}`;
    if (place.at !== 'table' && place.at !== 'bar') {
      problems.push(`put-down: put down ${where}, the mug went to ${place.at}`);
      lines.push(`put-down: put down ${where}: NOT on a top (${place.at})`);
      continue;
    }
    const onTop =
      place.at === 'bar'
        ? bar
        : TABLE_TOPS.reduce((a, b) => (pastEdge(b, place.x, place.z) < pastEdge(a, place.x, place.z) ? b : a));
    const inside = -pastEdge(onTop, place.x, place.z);
    const heroEdge = edgeNear(onTop, from.x, from.z), mugEdge = edgeNear(onTop, place.x, place.z);
    const along = Math.hypot(heroEdge.x - mugEdge.x, heroEdge.z - mugEdge.z);
    lines.push(
      `put-down: put down ${where}: on the ${onTop.name}, ${(inside * 100).toFixed(0)} cm in from its edge, ` +
      `${(along * 100).toFixed(0)} cm along it from his side's nearest point`
    );
    if (onTop.name !== top.name) problems.push(`put-down: put down ${where}, it went on the ${onTop.name}`);
    if (inside < 0 || inside > DOWN_IN_MOST)
      problems.push(
        `put-down: put down ${where}, it stood ${(inside * 100).toFixed(0)} cm in from the ${onTop.name}'s edge`
      );
    if (along > DOWN_ALONG_MOST)
      problems.push(
        `put-down: put down ${where}, it went ${(along * 100).toFixed(0)} cm round the ${onTop.name} from his side`
      );
  }
  const counts = tv.mugs.counts();
  if (counts.total !== MUG_COUNT)
    problems.push(`put-down: after the put-downs, ${counts.total} of ${MUG_COUNT} mugs counted`);
  for (const id of putBack) tv.mugs.move(id, { at: 'shelf', slot: id }, { full: 0, dirty: false, held: false });
  forget();
  return { lines, problems };
}
