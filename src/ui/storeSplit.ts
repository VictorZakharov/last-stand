// The divider between the inventory and the stash at the chest (from play: "we should also add resizable divider
// between stash/inventory... keep minimum of 1 row of item visible from each storage"): the stash's title is the
// handle of a split (`kit/split.ts`), each grid keeping exactly a row of its items. The page's own layout of a short
// screen, out of sight, takes the share as its grid rows' (`--inv-fr`, `--stash-fr`).
import { splitPanes, type Split } from './kit/split';
import { heldHeights } from './storeZoom';

let split: Split | null = null;

/** The inventory's share of the room the two grids have at the chest (0 to 1), the stash's the rest. */
export const inventoryShare = (): number => split?.share() ?? 0.5;

/** The share set as a lab measure sets it (as a drag would end there). */
export const setInventoryShare = (to: number): void => split?.set(to);

/** The stash's title made the handle that shares the room between the two grids. */
export function initStoreSplit(): void {
  const grip = document.querySelector<HTMLElement>('#menu .vault-head');
  const [inventory, stash] = [document.getElementById('inventory'), document.getElementById('stash')];
  const page = grip?.closest<HTMLElement>('.tab-page');
  if (!grip || !inventory || !stash || !page) return;
  split = splitPanes(grip, inventory, stash, 'last-stand-store-split', (share) => {
    page.style.setProperty('--inv-fr', `${share * 2}fr`);
    page.style.setProperty('--stash-fr', `${(1 - share) * 2}fr`);
  }, heldHeights);
}
