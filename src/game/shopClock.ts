// The courier needs the same deadlines as the storefront and the cases,
// without loading the village objects registered by decorShop.
let held: number | null = null;

/** Odo's clock, in whole milliseconds since the epoch. */
export const shopNow = (): number => Math.floor(held ?? Date.now());

/** For holdShopClock. Null puts the storefront back on the browser clock. */
export function setShopClock(now: number | null): void {
  held = now;
}
