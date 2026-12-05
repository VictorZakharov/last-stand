// Odo's curios on show in the player's house (data/decor.ts; bought in his shop, game/decorShop.ts; arranged by the
// player, ui/screens/curios): on the room's own furniture, its display spots on the hearth's mantel, the bookcases'
// tops and shelves, the round table, the open shelf, the ledgers and the reading desk (`DISPLAY_SPOTS`).
// Every piece is built once with the room, so the room's warm-up draws them all, and moved to the spot it's arranged on,
// or hidden in storage; a second copy of a piece bought is built as it's first set out (its materials the first's, so
// no pipeline is new). game/rooms.ts shows the slot's arrangement as the hero comes in (`writeHome`). A
// piece on a bookcase hangs in the west wall's group, so it goes with its bookcase as the camera cuts that wall away.
// Decor alone: nothing reads them.
import { Mesh, Node, type Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { additive } from '../core/materials';
import { haloMap } from '../fx/effects';
import { DECOR, DECOR_IDS, DISPLAY_SPOTS, GRAND_SCALE, SPECIAL_COLOUR, SPOT_IDS, type DecorId, type SpotId } from '../data/decor';
import { buildPiece } from './decorPieces';
import { shelfBooks } from './homeFurniture';
import { curiosLectern, writeRegister } from './curiosLectern';
import { keepApart, type Mats, type Room } from './rooms';
import { circletOnShow } from './trophies/circlet';

/** a special curio's glow (from Kenneth's review of #1076: "unique colour around it, so you know its special"): a halo
 *  of its colour lying under it, its radius (m), its light and its lift off the spot */
const GLOW = { radius: 0.24, light: 0.7, lift: 0.004 } as const;

/** The glow under a special piece. */
function glowUnder(piece: Node): void {
  const mat = additive(SPECIAL_COLOUR, GLOW.light, 1);
  mat.map = haloMap();
  const glow = new Mesh(shapes.plane(2, 2).rotateX(-Math.PI / 2), mat);
  glow.name = 'special glow';
  glow.scale.setScalar(GLOW.radius);
  glow.position.y = GLOW.lift;
  glow.userData.noMerge = glow.userData.noBake = true;
  piece.add(glow);
}

/** A piece as the room has it: its group (its foot on its spot's top), the spot it stands on (none: in storage, hidden),
 *  and whether it's shown. */
export interface HomePiece { id: DecorId; piece: Node; spot: SpotId | null; shown: boolean }

let pieces: HomePiece[] = [];
/** the room's materials, for a piece built again (the lab reads its parts unmerged) */
let mats: Mats | null = null;
/** the room's group, and what stands against its west wall (the bookcases), which a piece on a bookcase hangs in */
let roomGroup: Node | null = null;
let westWall: Node | null = null;

/** Each piece as the room has it (the lab reads them). */
export const homeDecor = (): readonly HomePiece[] => pieces;

/** Piece `id` built afresh in the room's materials, each part a mesh of its own (the lab's), or none before the
 *  room is built. */
export const unmergedPiece = (id: DecorId): Node | null => (mats ? buildPiece(id, mats, false) : null);
/** Piece `id` built as the room builds it, for its picture in the curios menu (ui/guide/portraits.ts); null before the
 *  room is built. */
export const curioPiece = (id: DecorId): Node | null => (mats ? buildPiece(id, mats) : null);

/** `p` stood on `spot`: in the group its furniture goes with, at the spot's middle, turned to the room. */
function standOn(p: HomePiece, spot: SpotId): void {
  const at = DISPLAY_SPOTS[spot];
  const holder = (at.on === 'bookcase' || at.on === 'caseShelf' || at.on === 'shelf') && westWall ? westWall : roomGroup!;
  // (the wall's holder stands in the room's frame, as everything gathered against a wall does: `finish` in rooms.ts)
  if (p.piece.parent !== holder) holder.add(p.piece);
  p.piece.position.set(at.at[0], at.at[1], at.at[2]);
  p.piece.rotation.set(0, at.turn, 0);
  // (a grand piece on a grand spot stands half as big again; anywhere else its own size)
  p.piece.scale.setScalar('grand' in at && DECOR[p.id].grand ? GRAND_SCALE : 1);
  p.piece.updateMatrixWorld(true);
  p.spot = spot;
}

/** A piece of curio `id` built for the room as the first ones were (a copy set out). */
function pieceOf(id: DecorId): HomePiece {
  const p: HomePiece = { id, piece: buildPiece(id, mats!), spot: null, shown: false };
  keepApart(p.piece, true);
  if (DECOR[id].special) glowUnder(p.piece);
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
 *  written to match; a preview (a curio shown on a spot before it's placed, ui/screens/curioSpot) leaves it. */
export function showHomeDecor(shown: ReadonlyMap<SpotId, DecorId>, register = true): void {
  const spotsOf = new Map<DecorId, SpotId[]>();
  for (const [spot, id] of shown) spotsOf.set(id, [...(spotsOf.get(id) ?? []), spot]);
  for (const [id, spots] of spotsOf) {
    const have = pieces.filter((p) => p.id === id).length;
    for (let k = have; k < spots.length && mats && roomGroup; k++) pieces.push(pieceOf(id));
  }
  for (const p of pieces) {
    const spot = spotsOf.get(p.id)?.shift();
    if (spot) standOn(p, spot);
    else p.spot = null;
    p.shown = !!spot;
    p.piece.visible = p.shown;
  }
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
