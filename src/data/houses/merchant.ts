// Odo's Wares, the merchant's shop (its room built by world/houses/merchant.ts): its cottage, its room's size and what
// stands in it to use. Read by data/houses.ts with every other house's file in this folder.
import { boardObject } from '../../chess/villagers';
import type { House } from '../houses';
import { SHOP_DELIVERY, shopDecorObjects } from '../decor';

declare module '../village' {
  interface VillageUses { delivery: true }
}

declare module '../houses' {
  interface RoomIds { merchant: true }
}

export const HOUSE: House = {
  // (the cottage on the Thornwood's road by the campfire, where a party passes on its way to the portal and back: from
  // play, "add merchant in another house... sell gear in exchange for other gear")
  id: 'merchant', cottage: 3, name: "Odo's Wares", half: [4.6, 3.8], high: 3.2,
  // (a shop's door, open to all: its straps scrolled, its latch lifted by the grip)
  door: 'strapped',
  objects: ([, mz]) => [
    boardObject('merchant'),
    // (the merchant behind his counter across the back of his shop: talked to, he trades gear for gear and sells his
    // curios, data/talk.ts `ODO`)
    { id: 'shopCounter', use: 'talk', at: [0, -mz + 1.5], reach: 2.0, stand: [0, -mz + 2.6], label: 1.9,
      tall: 2.0, name: 'Odo the Merchant', verb: 'Talk to Odo' },
    // (his curios on their stands, each bought for gear: data/decor.ts)
    ...shopDecorObjects(),
    { id: 'odoDelivery', use: 'delivery', at: [SHOP_DELIVERY.x, SHOP_DELIVERY.z], reach: 1.7,
      stand: [SHOP_DELIVERY.x + 1.25, SHOP_DELIVERY.z], label: 1.7,
      tall: 1.55, name: 'Furniture delivery', verb: 'Collect furniture' },
  ],
};
