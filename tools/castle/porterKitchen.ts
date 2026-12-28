// The lift follows the half-hour clock while the cook walks his own round.
// The cook can be at any point along his route as the men return to the lift.
import { Node } from '../../src/engine/api/index.ts';
import { serviceAt } from '../../src/world/castle/cellarDeliveryService';
import { GOODS, ISSUE, type Goods } from '../../src/world/castle/dayBook';
import type { CastleMats } from '../../src/world/castle/mats';
import { porters } from '../../src/world/castle/porter';
import { passage } from './porterPassage';

/** Save the space the crew use, then compare every cook pose against it. */
export async function kitchenPassage(baker: Node, mats: CastleMats, hz: number) {
  const build = porters(new Node(), mats, 'kitchen');
  let work = build.next();
  while (!work.done) {
    await work.value;
    work = build.next();
  }
  const crossing = passage('Cook to crew', work.value.crew, baker, 4, 5.65);
  const lifted = new Set<Goods>(), returned = new Set<Goods>();
  for (let i = 15 * hz; i <= 96 * hz; i++) {
    const t = ISSUE + i / hz;
    const service = serviceAt(t);
    const { job } = service;
    work.value.pose(1 / hz, t, job);
    if (job.grip === 1 && job.lift === 1) lifted.add(job.load);
    if (service.active && service.t > 14 && !job.grip) returned.add(job.load);
    crossing.north(t);
  }
  for (const load of GOODS) {
    if (!lifted.has(load) || !returned.has(load)) throw Error('Missing trip past cook for ' + load);
  }
  return crossing;
}
