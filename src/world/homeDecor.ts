// Odo's curios on show in the player's house (data/decor.ts; bought in his shop, game/decorShop.ts; arranged by the
// player, ui/screens/curios): on the room's own furniture, its display spots on the hearth's mantel, the bookcases'
// tops and shelves, the round table, the open shelf, the ledgers and the reading desk (`DISPLAY_SPOTS`).
// Every piece is built once with the room, so the room's warm-up draws them all, and moved to the spot it's arranged on,
// or hidden in storage; a second copy of a piece bought is built as it's first set out (its materials the first's, so
// no pipeline is new). game/rooms.ts shows the slot's arrangement as the hero comes in (`writeHome`). A
// piece on a bookcase hangs in the west wall's group, so it goes with its bookcase as the camera cuts that wall away.
// Decor alone: nothing reads them. Each stands turned as the player turned it, a quarter at a time (`Quarter`), only
// where the turn keeps it inside its spot's share of the top (`turnFits`, the share `lab decor` holds it to), and
// its own way otherwise.
import { Box3, Node, boundsOf, type Vec3 } from '../engine/api/index.ts';
import {
  DECOR, DECOR_IDS, DISPLAY_SPOTS, GRAND_SCALE, QUARTER, SPOT_IDS, type DecorId, type Quarter, type SpotId,
} from '../data/decor';
import { buildPiece } from './decorPieces';
import { shelfBooks } from './homeFurniture';
import { curiosLectern, writeRegister } from './curiosLectern';
import { keepApart, type Mats, type Room } from './rooms';
import { circletOnShow } from './trophies/circlet';

/** A piece as the room has it: its group (its foot on its spot's top), the spot it stands on (none: in storage, hidden),
 *  and whether it's shown. */
export interface HomePiece { id: DecorId; piece: Node; spot: SpotId | null; shown: boolean }

let pieces: HomePiece[] = [];
/** the room's materials, for a piece built again (the lab reads its parts unmerged) */
let mats: Mats | null = null;
/** the room's group, and what stands against its west wall (the bookcases), which a piece on a bookcase hangs in */
let roomGroup: Node | null = null;
/** how many arrangements have been shown (the minimap's picture of the rooms is drawn again after one,
 *  ui/roomShot.ts) */
let shownCount = 0;
/** How many arrangements of the curios have been shown, previews among them. */
export const decorShownRevision = (): number => shownCount;
let westWall: Node | null = null;

/** Each piece as the room has it (the lab reads them). */
export const homeDecor = (): readonly HomePiece[] => pieces;

/** Piece `id` built afresh in the room's materials, each part a mesh of its own (the lab's), or none before the
 *  room is built. */
export const unmergedPiece = (id: DecorId): Node | null => (mats ? buildPiece(id, mats, false) : null);
/** Piece `id` built as the room builds it, for its picture in the curios menu (ui/guide/portraits.ts); null before the
 *  room is built. */
export const curioPiece = (id: DecorId): Node | null => (mats ? buildPiece(id, mats) : null);

/** each curio's box in its own frame (unturned, its own size), read as its first piece is built */
const ownBoxes = new Map<DecorId, Box3>();
/** how far past a spot's share a piece may reach (m: `lab decor`'s own slack) */
const SHARE_SLACK = 1e-3;

/** How far curio `id` reaches from its spot's middle along `spot`'s top and into it, each way's farthest (m), turned
 *  `q` quarters from the spot's way: its own box's corners turned and scaled as it would stand. */
function reachOn(id: DecorId, spot: SpotId, q: Quarter): [number, number] | null {
  const box = ownBoxes.get(id);
  if (!box) return null;
  const at = DISPLAY_SPOTS[spot];
  const scale = 'grand' in at && DECOR[id].grand ? GRAND_SCALE : 1;
  const turn = at.turn + q * QUARTER;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const xs: number[] = [], zs: number[] = [];
  for (const x of [box.min.x, box.max.x]) {
    for (const z of [box.min.z, box.max.z]) {
      // (a turn about y as the scene's nodes take it)
      xs.push(Math.abs((x * cos + z * sin) * scale));
      zs.push(Math.abs((-x * sin + z * cos) * scale));
    }
  }
  // (a spot turned off the room's axes reads its farthest both ways, as `lab decor` does)
  if (Math.abs(Math.sin(at.turn * 2)) >= 0.05) return [Math.max(...xs, ...zs), Math.max(...xs, ...zs)];
  return Math.abs(Math.cos(at.turn)) > 0.5 ? [Math.max(...xs), Math.max(...zs)] : [Math.max(...zs), Math.max(...xs)];
}

/** Whether curio `id` turned `q` quarters stands inside `spot`'s share of its top (`DisplaySpot.room`): clear of
 *  its neighbours' shares, the wall behind it and the top's edge. A turn the room can't judge yet (the room not built)
 *  fits only as its own way. */
export function turnFits(id: DecorId, spot: SpotId, q: Quarter): boolean {
  const reach = reachOn(id, spot, q);
  if (!reach) return q === (DECOR[id].facing ?? 0);
  const at = DISPLAY_SPOTS[spot];
  const square = Math.abs(Math.sin(at.turn * 2)) < 0.05;
  const share = square ? [at.room[0] / 2, at.room[1] / 2] : [Math.hypot(...at.room) / 2, Math.hypot(...at.room) / 2];
  return reach[0] <= share[0] + SHARE_SLACK && reach[1] <= share[1] + SHARE_SLACK;
}

/** The turns curio `id` may take on `spot`, in turning order from its own way (`turnFits`): its own way first, always
 *  there. */
export function turnsThatFit(id: DecorId, spot: SpotId): Quarter[] {
  const own = DECOR[id].facing ?? 0;
  const order = [0, 1, 2, 3].map((k) => ((own + k) % 4) as Quarter);
  return order.filter((q, k) => k === 0 || turnFits(id, spot, q));
}

/** `p` stood on `spot`: in the group its furniture goes with, at the spot's middle, turned to the room and then `q`
 *  quarters more (its own way where `q` doesn't fit there). */
function standOn(p: HomePiece, spot: SpotId, q: Quarter = DECOR[p.id].facing ?? 0): void {
  const at = DISPLAY_SPOTS[spot];
  const holder = (at.on === 'bookcase' || at.on === 'caseShelf' || at.on === 'shelf') && westWall ? westWall : roomGroup!;
  // (the wall's holder stands in the room's frame, as everything gathered against a wall does: `finish` in rooms.ts)
  if (p.piece.parent !== holder) holder.add(p.piece);
  p.piece.position.set(at.at[0], at.at[1], at.at[2]);
  const turned = turnFits(p.id, spot, q) ? q : DECOR[p.id].facing ?? 0;
  p.piece.rotation.set(0, at.turn + turned * QUARTER, 0);
  // (a grand piece on a grand spot stands half as big again; anywhere else its own size)
  p.piece.scale.setScalar('grand' in at && DECOR[p.id].grand ? GRAND_SCALE : 1);
  p.piece.updateMatrixWorld(true);
  p.spot = spot;
}

/** A piece of curio `id` built for the room as the first ones were (a copy set out). */
function pieceOf(id: DecorId): HomePiece {
  const p: HomePiece = { id, piece: buildPiece(id, mats!), spot: null, shown: false };
  if (!ownBoxes.has(id)) {
    // (read as built, in its own frame: its foot at 0, facing +z, its own size)
    p.piece.updateMatrixWorld(true);
    ownBoxes.set(id, boundsOf(p.piece, new Box3(), true));
  }
  keepApart(p.piece, true);
  // (kept out of the room's baked shadows, which take hidden meshes too: baked, a piece cast its shadow where it was
  // built for good, shown or not; it casts as it stands)
  p.piece.traverse((part) => { part.userData.noBake = true; });
  p.piece.visible = false;
  return p;
}

/** A point in the player's house's room frame (`DISPLAY_SPOTS`) in the world's, moved in place (the spot dialog's
 *  camera, ui/screens/curioSpot/spotShot.ts); as it is before the room is built. */
export function homeToWorld(v: Vec3): Vec3 {
  if (!roomGroup) return v;
  roomGroup.updateMatrixWorld(true);
  return roomGroup.localToWorld(v);
}

/** The slot's arrangement shown: each piece on the spot it's on (a copy for each spot a curio stands on, built as it's
 *  first needed), the rest hidden in storage. An empty spot shows nothing. `register`: the register by the lectern
 *  written to match; a preview (a curio shown on a spot before it's placed, ui/screens/curioSpot) leaves it. `turns`:
 *  how the player turned each spot's curio (loot/decor.ts `turnsOf`; a spot not in it, its curio's own way). */
export function showHomeDecor(shown: ReadonlyMap<SpotId, DecorId>, register = true,
  turns: ReadonlyMap<SpotId, Quarter> = new Map()): void {
  const spotsOf = new Map<DecorId, SpotId[]>();
  for (const [spot, id] of shown) spotsOf.set(id, [...(spotsOf.get(id) ?? []), spot]);
  for (const [id, spots] of spotsOf) {
    const have = pieces.filter((p) => p.id === id).length;
    for (let k = have; k < spots.length && mats && roomGroup; k++) pieces.push(pieceOf(id));
  }
  for (const p of pieces) {
    const spot = spotsOf.get(p.id)?.shift();
    if (spot) standOn(p, spot, turns.get(spot));
    else p.spot = null;
    p.shown = !!spot;
    p.piece.visible = p.shown;
  }
  shownCount++;
  if (register) writeRegister(shown);
  // (Hollis's Circlet out on a spot leaves its cushion in the Hall of Records' cabinet bare)
  circletOnShow([...shown.values()].includes('circlet'));
  // (the open shelf's books, and a bookcase's on a spot's part of its shelf, stand there till a piece takes it, when
  // they leave it)
  for (const spot of SPOT_IDS) {
    const standing = shelfBooks(spot);
    if (standing) standing.visible = !shown.has(spot);
  }
}

/** Every piece built into the player's house's room (after its build: world/houses/home.ts), each on its own spot
 *  and hidden till the slot shows it; shown by the room's warm-up with the rest. */
export function dressHomeDecor(room: Room, M: Mats): void {
  mats = M;
  roomGroup = room.group;
  // (the lectern the curios are arranged at, by the mantel)
  curiosLectern(room, M);
  westWall = room.group.getObjectByName('against the west wall') ?? null;
  pieces = DECOR_IDS.map((id) => {
    const p = pieceOf(id);
    standOn(p, DECOR[id].spot);
    return p;
  });
  // (every piece shown for the warm-up's draw, as the trophies are: a hidden mesh compiles nothing)
  const showAll = room.showAll;
  room.showAll = () => {
    showAll();
    for (const p of pieces) p.piece.visible = true;
  };
}
