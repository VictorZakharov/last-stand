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
