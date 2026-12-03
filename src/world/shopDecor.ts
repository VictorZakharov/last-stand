// Odo's curios for sale in his shop (data/decor.ts; what's shown and sold is game/decorShop.ts): two display stands
// either side of the way from his door to his counter, each a little table on turned legs, a velvet cloth over its
// top hanging over its front, a brass gallery along its back, and three spots on it; three on the runner of the shop's
// display table by the door (merchant.ts), each stocked with the goods that stood there (`ShopSpotDef.shows`); and grand
// spots for the big pieces, two plinths on the floor (half as big again) and two on the hearth's mantel (a little
// larger, to keep to its depth):
// each showing a piece or bare, with a paper tag by it saying its price ("4 rares", "2 legendaries").
import { Material, Mesh, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import {
  DECOR, priceTag, SHOP_PLINTH, SHOP_SPOT_DEFS, SHOP_SPOTS, SHOP_STAND, SHOP_STANDS, type DecorId, type ShopOn, type ShopSpotDef,
} from '../data/decor';
import { RARITIES } from '../data/items';
import { buildPiece } from './decorPieces';
import { fineMats } from './decorKit';
import { BODY, box, drum, keepApart, writing, type Build, type Mats } from './rooms';

/** the velvet cloth's thickness over a stand's top (m): what a piece stands on is the top and this */
export const CLOTH = SHOP_STAND.cloth;

/** A spot's price tag: its mesh, and its words set for the piece shown (none: the tag hidden). */
interface TagOf { mesh: Mesh; set(id: DecorId | null): void }

/** A spot as built: the group its piece goes into (its foot at the spot's top), the piece shown, if any, and its tag. */
interface Spot { holder: Node; id: DecorId | null; piece: Node | null; tag: TagOf }

/** The shop's curios as built: each spot's piece shown or taken away, and what each shows. */
export interface ShopDecor {
  /** piece `id` shown on spot `i` (built afresh), or the spot left bare */
  show(i: number, id: DecorId | null): void;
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
  for (const def of SHOP_SPOT_DEFS) if (def.on === 'plinth') plinth(b, def);
  const spots: Spot[] = Array.from({ length: SHOP_SPOTS }, (_, i) => {
    const spot = SHOP_SPOT_DEFS[i];
    const holder = new Node();
    holder.name = `curio spot ${i}`;
    holder.position.set(...spot.at);
    holder.rotation.y = spot.turn;
    b.g.add(holder);
    keepApart(holder, true);
    return { holder, id: null, piece: null, tag: priceTagFor(b.M, holder, spot) };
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
        spot.piece.scale.setScalar(SHOP_SPOT_DEFS[i].scale ?? 1);
        spot.holder.add(spot.piece);
        keepApart(spot.piece, true);
      }
      spot.tag.set(id);
      spot.holder.updateMatrixWorld(true);
    },
    shownAt: (i) => spots[i].id,
    holderAt: (i) => spots[i].holder,
    tagAt: (i) => spots[i].tag.mesh,
  };
}

/** A grand spot's plinth: a block of dark stone on a timber foot, an oak cap, a brass band (its top the spot's height). */
function plinth(b: Build, def: ShopSpotDef): void {
  const frame = new Node();
  frame.name = 'curio plinth';
  frame.position.set(def.at[0], 0, def.at[2]);
  frame.rotation.y = def.turn;
  b.g.add(frame);
  const w = SHOP_PLINTH.wide, top = SHOP_PLINTH.top;
  box(frame, w + 0.08, 0.08, w + 0.08, 0, 0, 0, b.M.timber);
  box(frame, w - 0.06, top - 0.13, w - 0.06, 0, 0.08, 0, b.M.panel);
  box(frame, w, 0.03, w, 0, top - 0.05, 0, b.M.brass);
  box(frame, w + 0.04, 0.025, w + 0.04, 0, top - 0.025, 0, b.M.oak);
  b.obstacles.push({ x: def.at[0], z: def.at[2], r: w * 0.62, h: top });
}

/** the tag's place before a piece on the display table's runner (m out from the spot's middle; a grand spot's further) */
const TABLE_TAG = { plain: 0.13, grand: 0.2 };

/** The tag on a spot (paper, as his other wares' were: "3 rares"): its price, a gem of its rarity's colour before the
 *  words (on paper a magic's yellow or an ascendant's orange as ink didn't read), lying on the cloth before
 *  the piece, or on a grand piece's plinth, leaning on its front; shown with the piece. */
function priceTagFor(M: Mats, holder: Node, spot: ShopSpotDef): TagOf {
  const on: ShopOn = spot.on;
  const big = on === 'plinth' || on === 'mantel';
  const w = big ? 192 : 160, h = big ? 64 : 56;
  const tag = writing(M, w, h, big ? 0.15 : 0.075, big ? 0.05 : 0.026);
  // (on a plinth leaning on its front; on the mantel hung from its front edge; else lying on the cloth before the piece)
  if (on === 'plinth') tag.mesh.position.set(0, -0.2, SHOP_PLINTH.wide / 2 + 0.036);
  else if (on === 'mantel') tag.mesh.position.set(0, -0.035, 0.17);
  else {
    // (lying on the cloth, its far edge propped a little on the piece's foot; on the display table's runner short of
    // its edge)
    const out = on === 'table' ? (spot.grand ? TABLE_TAG.grand : TABLE_TAG.plain) : 0.17;
    tag.mesh.rotation.set(-Math.PI / 2 + 0.25, 0, 0.12);
    tag.mesh.position.set(0.02, 0.004, out);
  }
  tag.mesh.visible = false;
  tag.mesh.name = 'curio price tag';
  holder.add(tag.mesh);
  return {
    mesh: tag.mesh,
    set(id) {
      tag.mesh.visible = !!id;
      if (!id) return;
      tag.write((cx, cw, ch) => {
        cx.fillStyle = '#e8d8b0'; cx.fillRect(0, 0, cw, ch);
        cx.strokeStyle = '#6a4a2a'; cx.lineWidth = 3; cx.strokeRect(3, 3, cw - 6, ch - 6);
        cx.fillStyle = '#3a2210'; cx.font = `italic 600 ${Math.round(ch * 0.46)}px ${BODY}`;
        cx.textAlign = 'left'; cx.textBaseline = 'middle';
        const words = priceTag(id), gem = ch * 0.17;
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
