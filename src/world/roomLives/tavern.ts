// What the tavern does as it runs, set up as its room is finished on the page (`finishSteps` in world/roomFinish.ts):
// its keeper behind the bar, his cask, his mugs and his ale (world/tavernKeeper.ts), from the room as its builder left
// it (world/houses/tavern.ts, which may not load him: he talks, is heard, is outlined and is told of over the network).
import type { Built, Room } from '../rooms';
import type { TavernBuilt } from '../houses/tavern';
import { liveTavernLoft } from '../tavernLoftLive';
import { keeperTalk, tavernKeeper } from '../tavernKeeper';
import { finchFlight } from '../hearthfinch';
import { grownAhead, PuttingOn } from '../../entities/models/person/puttingOn';

/** The keeper's head grown as the hero nears the door (`beginAhead` in roomFinish.ts, `aheadNear` in
 *  game/roomsAhead.ts), so his bar has nothing of it to wait for. */
export const ahead = (): void => grownAhead('bertram');

/** The tavern's keeper set to work in its room as built. */
export function life(made: Built<TavernBuilt>): Partial<Room> {
  made.b.updaters.push(finchFlight(made.life.finch, () => keeperTalk.talking));
  liveTavernLoft(made.b);
  const keep = tavernKeeper(made.b, () => keeperTalk.talking, made.life.shelved);
  const head = new PuttingOn('bertram');
  made.b.updaters.push((dt) => {
    const him = keep.keeper();
    if (him) head.frame(dt, him);
  });
  return {
    *seatFolk() {
      yield* keep.seatSteps();
      const him = keep.keeper();
      if (him) yield* head.beforeShown(him);
    },
    keeper: keep.keeper, serveAle: keep.serve, always: keep.always, tavern: () => keep,
  };
}
