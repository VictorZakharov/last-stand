// `lab decor --pieces`' views of each piece where a player meets it: on its own display spot in the house, and on a
// stand of its kind in Odo's shop (a grand piece on a grand spot), close up and from the floor as one walking in
// sees it. `piecesSheet` (decorRecords.ts) pictures each on the mantel alone, and Kenneth found the crown in the shop
// "a thin glowing gold hoop", which no picture had shown.
import { Box3, Vec3, boundsOf, type Node } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { DECOR, SHOP_SPOT_DEFS, type DecorId } from '../../../src/data/decor';
import { shopDecor } from '../../../src/world/shopDecor';
import { curioPiece, homeDecor, showHomeDecor } from '../../../src/world/homeDecor';
import { disposeGeometries } from '../../../src/entities/models/rig';
import { shot } from './decorShots';
import { goInto, SETTLE, type Findings } from './decorStand';

/** how far off the close view stands, by the piece's size, and at least (m); its field of view (deg) */
const CLOSE = { perSize: 2.2, least: 0.4, fov: 35 };
/** the floor's view: how far off and how high over the piece it stands (m), its field of view (deg) */
const FLOOR = { distance: 2.4, rise: 0.9, fov: 50 };

/** The first shop spot that takes piece `id` (a grand piece a grand spot, the rest any other). */
function spotFor(id: DecorId): number {
  const spot = SHOP_SPOT_DEFS.findIndex((def) => !!def.grand === !!DECOR[id].grand);
  if (spot < 0) throw new Error(`lab: decor: no shop spot takes the ${id}`);
  return spot;
}

/** The way from a spot toward where the hero came in (level), so its views face it as one walking in does. */
function towardDoor(at: Vec3): Vec3 {
  const toward = G.player.pos.clone().sub(at).setY(0);
  if (toward.lengthSq() < 1e-6) throw new Error('lab: decor: the hero stands on the shop spot');
  return toward.normalize();
}

/** Each of `ids` on a shop stand of its kind, pictured close up from three-quarters and from the shop's floor. */
export async function piecesInShop(lab: Lab, f: Findings, ids: readonly DecorId[]): Promise<void> {
  await goInto(lab, 'merchant');
  const shop = shopDecor();
  if (!shop) throw new Error('lab: decor: the shop has no curios');
  for (const id of ids) {
    const spot = spotFor(id);
    shop.show(spot, id);
    await lab.step(SETTLE);
    const piece = shop.holderAt(spot).children.find((child) => child.userData.curio === id);
    if (!piece) throw new Error(`lab: decor: the ${id} never came onto shop spot ${spot}`);
    piece.updateMatrixWorld(true);
    const box = boundsOf(piece, new Box3(), true);
    const at = box.getCenter(new Vec3());
    const size = box.getSize(new Vec3());
    const door = towardDoor(at);
    const quarter = door.clone().applyAxisAngle(new Vec3(0, 1, 0), Math.PI / 4).setY(0.5);
    const close = Math.max(CLOSE.least, Math.max(size.x, size.y, size.z) * CLOSE.perSize);
    f.moments.push(shot(lab, `shop-${id}`, [`${DECOR[id].name} on shop spot ${spot}`], {
      close: { at, from: quarter, distance: close, fov: CLOSE.fov },
      'from the floor': { at, from: door.clone().setY(FLOOR.rise / FLOOR.distance), distance: FLOOR.distance,
        fov: FLOOR.fov },
    }));
  }
  f.lines.push(`${ids.length} pieces pictured on the shop's stands`);
}

/** Piece `node`'s middle and its largest side (m). */
function middleOf(node: Node): { at: Vec3; most: number } {
  node.updateMatrixWorld(true);
  const box = boundsOf(node, new Box3(), true);
  const size = box.getSize(new Vec3());
  return { at: box.getCenter(new Vec3()), most: Math.max(size.x, size.y, size.z) };
}

/** Each of `ids` alone on its own display spot in the house (`DecorDef.spot`), close up from three-quarters and
 *  from the floor, facing where the hero came in. */
export async function piecesSetOut(lab: Lab, f: Findings, ids: readonly DecorId[]): Promise<void> {
  await goInto(lab, 'home');
  for (const id of ids) {
    const spot = DECOR[id].spot;
    showHomeDecor(new Map([[spot, id]]));
    await lab.step(SETTLE);
    // (the curios menu's picture of it made and finished (ui/guide/portraits.ts's `finished`, as a player opens
    // the menu): it frees what its model holds that isn't marked
    // shared, under the piece standing in the room: the circlet drew as a green blob, from Kenneth)
    const made = curioPiece(id);
    if (made) disposeGeometries(made);
    await lab.step(SETTLE);
    const shown = homeDecor().find((piece) => piece.id === id && piece.shown);
    if (!shown) throw new Error(`lab: decor: the ${id} never came onto its spot ${spot}`);
    const { at, most } = middleOf(shown.piece);
    const door = towardDoor(at);
    const quarter = door.clone().applyAxisAngle(new Vec3(0, 1, 0), Math.PI / 4).setY(0.5);
    f.moments.push(shot(lab, `home-${id}`, [`${DECOR[id].name} on its spot ${spot}`], {
      close: { at, from: quarter, distance: Math.max(CLOSE.least, most * CLOSE.perSize), fov: CLOSE.fov },
      'from the floor': { at, from: door.clone().setY(FLOOR.rise / FLOOR.distance), distance: FLOOR.distance,
        fov: FLOOR.fov },
    }));
  }
  f.lines.push(`${ids.length} pieces pictured on their own spots in the house`);
}
