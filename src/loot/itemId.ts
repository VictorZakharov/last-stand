// The fight server gives each drop an id of 32 random digits (headless/fightPeer.ts): the largest part of an item in a
// save, as random digits don't pack. A hero's save and his book of rewards (server/saves/odo.mjs) tell only his own
// few hundred items apart by it, so both keep its first 10. Every kept item would have to be drawn again to clash: one
// drop in some three thousand million, where an id the game makes itself (`newItemId`) is one of a million. Nothing
// rests on an id being hard to guess: a reward is proven by the server's signed receipt, and spent once. Pure, with no
// import, so the saves service runs it.

const KEPT = 10;
const FROM_SERVER = /^o[0-9a-f]{32}$/;

/** An item's id as saves keep it: the fight server's cut to its first digits, any other as it is. */
export const shortId = (id: string): string => (FROM_SERVER.test(id) ? id.slice(0, 1 + KEPT) : id);
