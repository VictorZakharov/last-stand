// Odo's shop's door from the village, the one that opens (from Kenneth: "Odo comes out"): its leaf told by the house as
// it's built (village.ts `houseDoor`), swung as he goes out and in on his errand (odoErrand.ts), the dark of his shop
// shown behind it only then. Every other door stands shut, a hero's own way in included.
import { Mesh, Node, UnlitMaterial } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';

/** how far it opens (rad) */
const OPENS = 1.45;
/** the door as its house was built: its frame, its leaf on its hinges, and the opening's width and height (m) */
let built: { frame: Node; leaf: Node; wide: number; high: number } | null = null;
let dark: Mesh | null = null;

export function shopDoorBuilt(frame: Node, leaf: Node, wide: number, high: number): void {
  leaf.traverse((part) => { part.userData.noMerge = true; });
  built = { frame, leaf, wide, high };
}

/** Its leaf taken from its house, which stands still for good (props.ts `standStill`), to swing in `scene` where it hung. */
export function hangShopDoor(scene: Node): void {
  if (!built || dark) return;
  const { frame, leaf, wide, high } = built, hung = new Node();
  hung.name = 'shop door';
  frame.updateWorldMatrix(true, false);
  frame.matrixWorld.decompose(hung.position, hung.quaternion, hung.scale);
  dark = new Mesh(shapes.plane(wide, high), new UnlitMaterial({ color: 0x0d0906 }));
  dark.name = 'shop doorway';
  dark.position.set(0, high / 2, 0.012);
  dark.visible = false;
  leaf.traverse((part) => { part.matrixAutoUpdate = true; });
  hung.add(dark, leaf);
  hung.traverse((part) => { part.userData.noMerge = true; });
  scene.add(hung);
}

/** It stood `open` (0 shut to 1). */
export function swingShopDoor(open: number): void {
  if (!built || !dark) return;
  built.leaf.rotation.y = -OPENS * open;
  dark.visible = open > 0.002;
}
