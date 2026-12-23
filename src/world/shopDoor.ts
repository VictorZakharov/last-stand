// Odo's shop's door from the village, the one that opens (from Kenneth: "Odo comes out"): its leaf told by the house as
// it's built (village.ts `houseDoor`), swung as he goes out and in on his errand (odoErrand.ts), the dark of his shop
// shown behind it only then. Every other door stands shut, a hero's own way in included.
import { Mesh, type Node, UnlitMaterial } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';

/** how far it opens (rad) */
export const SHOP_DOOR = { opens: 1.45 };
let leaf: Node | null = null, dark: Mesh | null = null;

/** Its leaf, on its hinges in `frame`, `wide` and `high` within its frame (m). */
export function shopDoorBuilt(frame: Node, swings: Node, wide: number, high: number): void {
  leaf = swings;
  swings.traverse((part) => { part.userData.noMerge = true; });
  dark = new Mesh(shapes.plane(wide, high), new UnlitMaterial({ color: 0x0d0906 }));
  dark.name = 'shop doorway';
  dark.position.set(0, high / 2, 0.012);
  dark.visible = false;
  dark.userData.noMerge = true;
  frame.add(dark);
}

/** It stood `open` (0 shut to 1). */
export function swingShopDoor(open: number): void {
  if (!leaf || !dark) return;
  leaf.rotation.y = -SHOP_DOOR.opens * open;
  dark.visible = open > 0.002;
}
