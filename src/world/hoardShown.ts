// A chest's hoard is drawn only while its lid stands open (`chestHoard` in village.ts): shut under it, its heap, gems,
// pearls, goblet, crown and bars were 12 to 13 thousand triangles a chest, drawn from every stand that saw the
// Homestead or the hall of heroes and never showing a pixel. The lab draws each hoard as if its lid were open to
// check that (`registerCull`).
import type { Node } from '../engine/api/index.ts';
import { registerCull } from './culls';

/** each hoard, and whether its lid stands open over anything */
const hoards = new Map<Node, boolean>();
let held = false;

/** `hoard` drawn or not: `seen` as its lid stands open and its stash holds something. */
export function showHoard(hoard: Node, seen: boolean): void {
  hoards.set(hoard, seen);
  hoard.visible = seen || held;
}

registerCull('the hoard under a shut lid', (off) => {
  held = off;
  for (const [hoard, seen] of hoards) hoard.visible = seen || held;
});
