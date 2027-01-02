// Odo's curios for sale in his shop (data/decor.ts; what's shown and sold is game/decorShop.ts): four at a time, each
// in a place of its own (`SHOP_SPOT_DEFS`): a table and a plinth (both show their piece half as big again and can take
// the grand pieces), and two slim stands for smaller pieces, each showing a piece or
// bare, with a paper tag by it saying its price ("4 rares", "2 legendaries"). (Two velvet stands of three, a second plinth and the mantel's two
// stood there too, till Victor's review of #1076: "should be fewer at a time... to give more value, like 3-4".)
import { Mesh, type Node } from '../engine/api/index.ts';
import { DECOR, priceTag, SHOP_PLINTH, SHOP_SPOT_DEFS, SHOP_SPOTS, SHOP_STAND, type DecorId, type ShopOn, type ShopSpotDef } from '../data/decor';
import { RARITIES } from '../data/items';
import { buildPiece } from './decorPieces';
import { takeCurio } from './curiosBuilt';
// (the Marble Bust's model, the page's alone: decorPieces.ts `ON_PAGE`)
import './decor/bust';
import { spotName } from './shopSpots';
import { BODY, keepApart, writing, type Build, type Mats } from './rooms';

/** A spot's price tag: its mesh, and its words set for the piece shown (none: the tag hidden). */
interface TagOf { mesh: Mesh; set(id: DecorId | null, price?: string): void }

/** A spot as built: the group its piece goes into (its foot at the spot's top), the piece shown, if any, and its tag. */
interface Spot { holder: Node; id: DecorId | null; piece: Node | null; tag: TagOf }

/** The shop's curios as built: each spot's piece shown or taken away, and what each shows. */
export interface ShopDecor {
  /** A separate model for a card, even before the Homestead has loaded. */
  portrait(id: DecorId): Node;
  /** piece `id` shown on spot `i` (built afresh), or the spot left bare */
  show(i: number, id: DecorId | null, price?: string): void;
  /** what spot `i` shows (none: bare) */
  shownAt(i: number): DecorId | null;
  /** spot `i`'s holder (the lab reads where it stands and what's on it) */
  holderAt(i: number): Node;
  /** spot `i`'s price tag (shown with its piece) */
  tagAt(i: number): Mesh;
}

let built: ShopDecor | null = null;
/** The shop's curios, once its room is built. */
export const shopDecor = (): ShopDecor | null => built;

/** what's done each frame while the shop is shown (game/decorShop.ts: the spots stocked as he comes in) */
let whileShown: (dt: number) => void = () => undefined;
/** `fn` run each frame the shop's room is shown, before it's drawn. */
export function whileShopShown(fn: (dt: number) => void): void { whileShown = fn; }

/** The shop's spots, as `dressShopDecor` laid them, set to show and sell (from Odo's life, world/roomLives/merchant.ts):
 *  each spot's price tag written here, as it's rewritten for each piece. */
export function liveShopDecor(b: Build): void {
  const spots: Spot[] = Array.from({ length: SHOP_SPOTS }, (_, i) => {
    const holder = b.g.getObjectByName(spotName(i))!;
    return { holder, id: null, piece: null, tag: priceTagFor(b.M, holder, SHOP_SPOT_DEFS[i]) };
  });
  b.updaters.push((dt) => whileShown(dt));
  built = {
    portrait: id => buildPiece(id, b.M),
    show(i, id, price) {
      const spot = spots[i];
      // The host's pieces can stay the same while this slot's price changes.
      spot.tag.set(id, price);
      if (spot.id === id) return;
      if (spot.piece) {
        spot.holder.remove(spot.piece);
        spot.piece.traverse((part) => (part as Mesh).geometry?.dispose());
      }
      spot.id = id;
      // (as his room's build made it, the day's stock told it: curiosBuilt.ts; else built here)
      spot.piece = id ? takeCurio(b.g, id)?.piece ?? buildPiece(id, b.M) : null;
      if (spot.piece) {
        spot.piece.visible = true;
        spot.piece.scale.setScalar(SHOP_SPOT_DEFS[i].scale ?? 1);
        spot.holder.add(spot.piece);
        keepApart(spot.piece, true);
      }
      spot.holder.updateMatrixWorld(true);
    },
    shownAt: (i) => spots[i].id,
    holderAt: (i) => spots[i].holder,
    tagAt: (i) => spots[i].tag.mesh,
  };
}

/** the tag's place before a piece on the display table's runner (m out from the spot's middle; a grand spot's further) */
const TABLE_TAG = { plain: 0.13, grand: 0.2 };

/** The tag on a spot (paper, as his other wares' were: "3 rares"): its price, a gem of its rarity's colour before the
 *  words (on paper a magic's yellow or an ascendant's orange as ink didn't read), lying on the table's cloth before
 *  the piece, or leaning on the front of its plinth or stand; shown with the piece. */
function priceTagFor(M: Mats, holder: Node, spot: ShopSpotDef): TagOf {
  const on: ShopOn = spot.on;
  const big = on === 'plinth';
  const floor = on !== 'table';
  const w = floor ? 192 : 160, h = floor ? 64 : 56;
  const tag = writing(M, w, h, floor ? 0.15 : 0.075, floor ? 0.05 : 0.026);
  // (on a plinth or a stand leaning on its front; else lying on the runner before the piece)
  if (floor) tag.mesh.position.set(0, big ? -0.2 : -0.14, (big ? SHOP_PLINTH : SHOP_STAND).wide / 2 + 0.036);
  else {
    // (lying on the cloth, its far edge propped a little on the piece's foot; on the display table's runner short of
    // its edge)
    const out = spot.grand ? TABLE_TAG.grand : TABLE_TAG.plain;
    tag.mesh.rotation.set(-Math.PI / 2 + 0.25, 0, 0.12);
    tag.mesh.position.set(0.02, 0.004, out);
  }
  tag.mesh.visible = false;
  tag.mesh.name = 'curio price tag';
  holder.add(tag.mesh);
  let last: string | undefined;
  return {
    mesh: tag.mesh,
    set(id, price) {
      tag.mesh.visible = !!id;
      if (!id) return;
      const words = price ?? priceTag(id);
      const key = id + '/' + words;
      if (key === last) return;
      last = key;
      tag.write((cx, cw, ch) => {
        cx.fillStyle = '#e8d8b0'; cx.fillRect(0, 0, cw, ch);
        cx.strokeStyle = '#6a4a2a'; cx.lineWidth = 3; cx.strokeRect(3, 3, cw - 6, ch - 6);
        cx.fillStyle = '#3a2210'; cx.font = `italic 600 ${Math.round(ch * 0.46)}px ${BODY}`;
        cx.textAlign = 'left'; cx.textBaseline = 'middle';
        const gem = ch * 0.17;
        const wide = Math.min(cx.measureText(words).width, cw - 30 - gem * 3);
        const from = (cw - wide - gem * 3) / 2;
        cx.beginPath(); cx.arc(from + gem, ch / 2, gem, 0, Math.PI * 2);
        cx.fillStyle = RARITIES.find((r) => r.id === DECOR[id].cost[1])!.color; cx.fill();
        cx.strokeStyle = '#3a2210'; cx.lineWidth = 2; cx.stroke();
        cx.fillStyle = '#3a2210';
        cx.fillText(words, from + gem * 3, ch / 2 + 1, wide);
      });
    },
  };
}
