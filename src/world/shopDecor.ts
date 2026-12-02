// Odo's curios for sale in his shop (data/decor.ts; what's shown and sold is game/decorShop.ts): two display stands
// either side of the way from his door to his counter, each a little table on turned legs, a velvet cloth over its
// top hanging over its front, a brass gallery along its back, and three spots on it; and spots on the shop's own
// furniture (the hearth's mantel, the strongbox's lid, a crate's top): each showing a piece or bare.
import { Material, Mesh, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { SHOP_SPOT_DEFS, SHOP_SPOTS, SHOP_STAND, SHOP_STANDS, type DecorId } from '../data/decor';
import { buildPiece } from './decorPieces';
import { fineMats } from './decorKit';
import { box, drum, keepApart, type Build, type Mats } from './rooms';

/** the velvet cloth's thickness over a stand's top (m): what a piece stands on is the top and this */
export const CLOTH = SHOP_STAND.cloth;

/** A spot as built: the group its piece goes into (its foot at the spot's top) and the piece shown, if any. */
interface Spot { holder: Node; id: DecorId | null; piece: Node | null }

/** The shop's curios as built: each spot's piece shown or taken away, and what each shows. */
export interface ShopDecor {
  /** piece `id` shown on spot `i` (built afresh), or the spot left bare */
  show(i: number, id: DecorId | null): void;
  /** what spot `i` shows (none: bare) */
  shownAt(i: number): DecorId | null;
  /** spot `i`'s holder (the lab reads where it stands and what's on it) */
  holderAt(i: number): Node;
}

let built: ShopDecor | null = null;
/** The shop's curios, once its room is built. */
export const shopDecor = (): ShopDecor | null => built;

/** what's done each frame while the shop is shown (game/decorShop.ts: the spots stocked as he comes in) */
let whileShown: (dt: number) => void = () => undefined;
/** `fn` run each frame the shop's room is shown, before it's drawn. */
export function whileShopShown(fn: (dt: number) => void): void { whileShown = fn; }

/** A display stand in its frame (its front +z): four turned legs, an apron, an oak top, the cloth over it. */
function stand(g: Node, M: Mats, cloth: Material, brass: Material): void {
  const { w, d, top } = SHOP_STAND;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 - 0.06), z = sz * (d / 2 - 0.06);
    drum(g, 0.022, 0.016, top - 0.12, x, 0.04, z, M.timber, 10);
    drum(g, 0.03, 0.03, 0.04, x, 0, z, M.timber, 10);
    drum(g, 0.028, 0.028, 0.08, x, top - 0.12, z, M.timber, 10);
  }
  for (const sz of [-1, 1]) box(g, w - 0.1, 0.08, 0.02, 0, top - 0.12, sz * (d / 2 - 0.06), M.panel);
  for (const sx of [-1, 1]) box(g, 0.02, 0.08, d - 0.1, sx * (w / 2 - 0.06), top - 0.12, 0, M.panel);
  box(g, w, 0.04, d, 0, top - 0.04, 0, M.oak);
  // (the cloth over the top, hanging down over its front edge)
  box(g, w - 0.04, CLOTH, d - 0.03, 0, top, 0.005, cloth);
  box(g, w - 0.04, 0.07, CLOTH, 0, top + CLOTH - 0.07, d / 2 + 0.005, cloth);
  // (a brass gallery along its back: a rail on three posts)
  for (const x of [-w / 2 + 0.03, 0, w / 2 - 0.03]) drum(g, 0.005, 0.005, 0.07, x, top, -d / 2 + 0.02, brass, 6);
  const rail = new Mesh(shapes.cylinder(0.006, 0.006, w - 0.05, 8).rotateZ(Math.PI / 2), brass);
  rail.position.set(0, top + 0.07, -d / 2 + 0.02);
  g.add(rail);
}

/** The stands built into the shop (world/houses/merchant.ts), each spot bare till the shop is stocked. */
export function dressShopDecor(b: Build): void {
  const F = fineMats();
  for (const p of SHOP_STANDS) {
    const frame = new Node();
    frame.name = 'curio stand';
    frame.position.set(p.x, 0, p.z);
    frame.rotation.y = p.turn;
    b.g.add(frame);
    stand(frame, b.M, F.velvetGreen, b.M.brass);
    b.obstacles.push({ x: p.x, z: p.z, r: Math.hypot(SHOP_STAND.w, SHOP_STAND.d) / 2, h: SHOP_STAND.top + CLOTH });
  }
  const spots: Spot[] = Array.from({ length: SHOP_SPOTS }, (_, i) => {
    const spot = SHOP_SPOT_DEFS[i];
    const holder = new Node();
    holder.name = `curio spot ${i}`;
    holder.position.set(...spot.at);
    holder.rotation.y = spot.turn;
    b.g.add(holder);
    keepApart(holder, true);
    return { holder, id: null, piece: null };
  });
  b.updaters.push((dt) => whileShown(dt));
  built = {
    show(i, id) {
      const spot = spots[i];
      if (spot.id === id) return;
      if (spot.piece) {
        spot.holder.remove(spot.piece);
        spot.piece.traverse((part) => (part as Mesh).geometry?.dispose());
      }
      spot.id = id;
      spot.piece = id ? buildPiece(id, b.M) : null;
      if (spot.piece) {
        spot.holder.add(spot.piece);
        keepApart(spot.piece, true);
        spot.holder.updateMatrixWorld(true);
      }
    },
    shownAt: (i) => spots[i].id,
    holderAt: (i) => spots[i].holder,
  };
}
