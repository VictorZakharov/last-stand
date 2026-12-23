// Odo's shop's door from the village, the one that opens (from Kenneth: "Odo comes out"): its leaf told by the house as
// it's built (village.ts `houseDoor`), swung as he goes out and in on his errand (odoErrand.ts), the dark of his shop
// shown behind it only then. Every other door stands shut, a hero's own way in included.
import { Mesh, Node, UnlitMaterial } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { SHOP_LEAF } from './shopLeaf';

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

/** the shop's room as it was last swung in, and its door's leaf there */
let within: { room: Node; leaf: Node | null; beyond: Mesh } | null = null;
/** Its door as the shop's room has it (world/rooms.ts), stood `open` too: the dusk beyond it, no village drawn there. */
export function swingRoomDoor(room: Node, open: number): void {
  if (within?.room !== room) {
    if (open <= 0) return;
    const leaf = room.getObjectByName(SHOP_LEAF) ?? null;
    const beyond = new Mesh(shapes.plane(3.2, 3), new UnlitMaterial({ color: 0x1a2230 }));
    beyond.name = 'beyond the shop door';
    beyond.position.set(0, 1.3, -0.9);
    leaf?.parent?.add(beyond);
    leaf?.traverse((part) => { part.matrixAutoUpdate = true; });
    beyond.userData.noMerge = true;
    within = { room, leaf, beyond };
  }
  const { leaf, beyond } = within;
  if (!leaf) return;
  leaf.rotation.y = -OPENS * open;
  leaf.updateMatrixWorld(true);
  beyond.visible = open > 0.002;
}
