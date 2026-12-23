// What the tavern does as it runs, set up as its room is finished on the page (`finishSteps` in world/roomFinish.ts):
// its keeper behind the bar, his cask, his mugs and his ale (world/tavernKeeper.ts), from the room as its builder left
// it (world/houses/tavern.ts, which may not load him: he talks, is heard, is outlined and is told of over the network).
import type { Built, Room } from '../rooms';
import type { TavernBuilt } from '../houses/tavern';
import { liveTavernLoft } from '../tavernLoftLive';
import { keeperTalk, tavernKeeper } from '../tavernKeeper';
import { finchFlight } from '../hearthfinch';
import { KEEPER_HEAD } from '../../entities/models/keeper';
import { readyHead } from '../../entities/models/head';
import { heroDetail } from '../../entities/models/armor';
import { readyFace } from '../../core/textures';

/** The keeper's head and face asked of their workers as the hero nears the door (`beginAhead` in roomFinish.ts,
 *  `aheadNear` in game/roomsAhead.ts): asked as he was first seated, a first visit's bar waited 1.8 s on their sculpt
 *  in Chrome (`tools/stalls/walks/house.js`), a return's 0.14 s, where they're kept (#1506). */
export const ahead = (): void => {
  void readyHead(KEEPER_HEAD, heroDetail());
  void readyFace('keeper');
};

/** The tavern's keeper set to work in its room as built. */
export function life(made: Built<TavernBuilt>): Partial<Room> {
  made.b.updaters.push(finchFlight(made.life.finch, () => keeperTalk.talking));
  liveTavernLoft(made.b);
  const keep = tavernKeeper(made.b, () => keeperTalk.talking, made.life.shelved);
  return {
    *seatFolk() { yield* keep.seatSteps(); },
    keeper: keep.keeper, serveAle: keep.serve, always: keep.always, tavern: () => keep,
  };
}
