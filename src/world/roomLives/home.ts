// What the Homestead's living room does as it runs, set up as its room is finished on the page (`finishSteps` in
// world/roomFinish.ts): its builder (world/houses/home.ts, which a worker may run) lays the room; here the stash's
// chest, the village's own, is stood in it, a curio pointed at names itself, the loft is made live, and the curios on
// display are dressed into the finished room from the save, the Marble Bust's sculpt waited for first (#1506).
import { HOME_CHEST } from '../../data/houses/home';
import { watchCurios } from '../../ui/trophyCard';
import { preloadBust } from '../bustAhead';
import { dressHomeDecor } from '../homeDecor';
import { cabinet, movable } from '../../furniture/world/furnitureKit';
import { furnishOrders } from '../../furniture/world/joinery/joinery';
import { liveLoft } from '../homeLoftLive';
import type { HomeBuilt } from '../houses/home';
import { keepApart, type Built, type Room } from '../rooms';
import type { FinishSteps, RoomLife } from '../roomFinish';
import { takeStashChest } from '../village';

/** The Marble Bust's head begun in its worker as the room's build begins (`beginAhead` in roomFinish.ts). */
export const ahead = (): void => void preloadBust();

export function life(made: Built<HomeBuilt>): ReturnType<RoomLife> {
  const { b, life: built } = made;
  // (the bust's head, begun as the build began: `ahead`)
  const bust = preloadBust();
  const chest = takeStashChest();
  chest.node.position.set(HOME_CHEST.x, 0, HOME_CHEST.z);
  chest.node.rotation.set(0, HOME_CHEST.facing, 0);
  movable(b, 'home', 'chest', node => {
    node.add(chest.node);
    cabinet(b, 'chest', undefined, 'home', node);
  });
  // (kept out of the room's merge: its lid swings and its hoard rises. Not merged within itself either, which is for
  // what stands still: frozen and merged a material, its lid's wood and iron joined the box's and stayed shut while
  // the lining swung up alone, and the gems, goblet and crown stood where they were built, through the shut lid; from
  // Kenneth: "the chest in the house is broken when it opens, also some floating gems on top of it when closed".
  // buildChest has merged its box's and its lid's parts each already, `mergeChildren`)
  keepApart(chest.node);
  // (its lid's swing, and a curio on display pointed at or tapped: its name, small, ui/trophyCard.ts)
  b.updaters.splice(built.updatersAt, 0, (dt) => chest.update(dt), watchCurios());
  liveLoft(b);
  return {
    *finishing(room: Room): FinishSteps<void> {
      yield* furnishOrders(b);
      yield bust;
      yield;
      yield* dressHomeDecor(room, b.M);
    },
  };
}
