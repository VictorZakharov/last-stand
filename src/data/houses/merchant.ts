// Odo's Wares, the merchant's shop (its room built by world/houses/merchant.ts): its cottage, its room's size and what
// stands in it to use. Read by data/houses.ts with every other house's file in this folder.
import { boardObject } from '../../chess/villagers';
import type { House } from '../houses';
import { shopDecorObjects } from '../decor';

declare module '../houses' {
  interface RoomIds { merchant: true }
}

export const HOUSE: House = {
  // (the cottage on the Thornwood's road by the campfire, where a party passes on its way to the portal and back: from
  // play, "add merchant in another house... sell gear in exchange for other gear")
  id: 'merchant', cottage: 3, name: "Odo's Wares", half: [4.6, 3.8], high: 3.2,
  // (where the house has them outside, world/merchantHouse.ts: a broad shop window of three lights either side of the
  // door, a pair at the back past his shelves, one in the end away from the road)
  ownFront: true,
  windows: [
    { side: 'front', x: -2.98, low: 1.2, high: 2.35, half: 0.9, lights: 3 },
    { side: 'front', x: 2.98, low: 1.2, high: 2.35, half: 0.9, lights: 3 },
    { side: 'back', x: -2.93, low: 1.3, high: 2.25, half: 0.52 }, { side: 'back', x: 2.93, low: 1.3, high: 2.25, half: 0.52 },
    { side: 'west', x: -0.3, low: 1.3, high: 2.25, half: 0.5 },
  ],
  // (a shop's door, open to all: its straps scrolled, its latch lifted by the grip)
  door: 'strapped',
  // (Merchant's Cozy Satchel, Kenneth's: the village's tune paused while he shops, from the owner: "turn off regular
  // village music when entering Odo's house and turn it back on (from same spot) when you exit")
  music: 'merchants-cozy-satchel',
  objects: ([, mz]) => [
    boardObject('merchant'),
    // (the merchant behind his counter across the back of his shop, met wherever he is, game/folkPlaces.ts: talked to, he trades gear for gear and sells his
    // curios, data/talk.ts `ODO`)
    { id: 'shopCounter', use: 'talk', at: [0.1, -mz + 0.85], reach: 2.6, stand: [0, -mz + 2.6], label: 1.9,
      tall: 2.0, name: 'Odo the Merchant', verb: 'Talk to Odo' },
    // (his curios on their stands, each bought for gear: data/decor.ts)
    ...shopDecorObjects(),
  ],
};
