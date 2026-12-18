// Odo's curios on show in the player's house (data/decor.ts; bought in his shop, game/decorShop.ts; arranged by the
// player, ui/screens/curios): on the room's own furniture, its display spots on the hearth's mantel, the bookcases'
// tops and shelves, the round table, the open shelf, the ledgers and the reading desk (`DISPLAY_SPOTS`).
// Every piece is built once with the room, so the room's warm-up draws them all, and moved to the spot it's arranged on,
// or hidden in storage; a second copy of a piece bought is built as it's first set out (its materials the first's, so
// no pipeline is new). game/rooms.ts shows the slot's arrangement as the hero comes in (`writeHome`). A
// piece on a bookcase hangs in the west wall's group, so it goes with its bookcase as the camera cuts that wall away.
// Decor alone: nothing reads them. Each stands turned as the player turned it, to any angle (degrees: loot/decor.ts
// `Turns`), only where the turn keeps it inside its spot's share of the top (`turnFits`, the share `lab decor` holds
// it to), and its own way otherwise; a turn dragged past what fits stops at the last angle that does (`turnToward`).
import { type Box3, Node, type Vec3 } from '../engine/api/index.ts';
import {
  DECOR, DECOR_IDS, DISPLAY_SPOTS, GRAND_SCALE, SPOT_IDS, type DecorId, type SpotId,
} from '../data/decor';
import { buildPiece, buildPieceSteps, ON_PAGE } from './decorPieces';
import { asKept, ownBoxOf, ownBoxSteps, ownStone, takeCurio } from './curiosBuilt';
// (the Marble Bust's model, the page's alone: decorPieces.ts `ON_PAGE`)
import './decor/bust';
import { dressTabletops, placedSpot, spotAvailable } from '../furniture/world/furniture';
import { shelfBooks } from './homeFurniture';
import { curiosLectern, writeRegister, writeRegisterSteps } from './curiosLectern';
import type { Mats, Room } from './rooms';
import { circletOnShow } from './trophies/circlet';
import { medallionOnShow } from './trophies/medallion';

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

/** a degree (rad) */
const DEGREE = Math.PI / 180;
/** the largest step a turn is tried in, walking toward where it's dragged (degrees) */
const TURN_STEP = 1;

/** Curio `id`'s own way on a spot, in degrees (`DecorDef.facing`). */
const ownWay = (id: DecorId): number => (DECOR[id].facing ?? 0) * 90;

/** How far curio `id` reaches from its spot's middle along `spot`'s top and into it, each way's farthest (m), turned
 *  `degrees` from the spot's way: its own box's corners turned and scaled as it would stand. */
function reachOn(id: DecorId, spot: SpotId, degrees: number): [number, number] | null {
  const box = ownBoxes.get(id);
  if (!box) return null;
  const at = DISPLAY_SPOTS[spot];
  const scale = 'grand' in at && DECOR[id].grand ? GRAND_SCALE : 1;
  const turn = at.turn + degrees * DEGREE;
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

/** Whether curio `id` turned `degrees` stands inside `spot`'s share of its top (`DisplaySpot.room`): clear of its
 *  neighbours' shares, the wall behind it and the top's edge. A turn the room can't judge yet (the room not built)
 *  fits only as its own way. */
export function turnFits(id: DecorId, spot: SpotId, degrees: number): boolean {
  const reach = reachOn(id, spot, degrees);
  if (!reach) return Math.abs(degrees - ownWay(id)) < 1e-6;
  const at = DISPLAY_SPOTS[spot];
  const square = Math.abs(Math.sin(at.turn * 2)) < 0.05;
  const share = square ? [at.room[0] / 2, at.room[1] / 2] : [Math.hypot(...at.room) / 2, Math.hypot(...at.room) / 2];
  return reach[0] <= share[0] + SHARE_SLACK && reach[1] <= share[1] + SHARE_SLACK;
}

/** Curio `id` on `spot` turned from `from` toward `to` (degrees, `to` not held to a turn round), as far as it
 *  fits: tried in steps of a degree at most, it stops at the last that keeps it inside its spot's share, so a piece
 *  dragged into its neighbour's share stands at the edge of its own (`from` itself where it doesn't fit). */
export function turnToward(id: DecorId, spot: SpotId, from: number, to: number): number {
  const steps = Math.ceil(Math.abs(to - from) / TURN_STEP);
  let last = from;
  for (let k = 1; k <= steps; k++) {
    const next = from + ((to - from) * k) / steps;
    if (!turnFits(id, spot, next)) return last;
    last = next;
  }
  return last;
}

/** The turns of a quarter curio `id` may take on `spot` (degrees), its own way first: where a turn may come to rest
 *  near a right angle (`lab decor --turn` reads them; the drag rests there by itself within a few degrees). */
export function quartersThatFit(id: DecorId, spot: SpotId): number[] {
  const own = ownWay(id);
  return [0, 1, 2, 3].map((k) => own + k * 90).filter((a, k) => k === 0 || turnFits(id, spot, a));
}

/** `p` stood on `spot`: in the group its furniture goes with, at the spot's middle, turned to the room and then
 *  `degrees` more (its own way where `degrees` doesn't fit there). */
function standOn(p: HomePiece, spot: SpotId, degrees: number = ownWay(p.id)): void {
  const at = placedSpot(spot);
  if (p.piece.parent !== roomGroup) roomGroup!.add(p.piece);
  p.piece.position.set(at.at[0], at.at[1], at.at[2]);
  const turned = turnFits(p.id, spot, degrees) ? degrees : ownWay(p.id);
  p.piece.rotation.set(0, at.turn + turned * DEGREE, 0);
  // (a grand piece on a grand spot stands half as big again; anywhere else its own size)
  p.piece.scale.setScalar('grand' in at && DECOR[p.id].grand ? GRAND_SCALE : 1);
  p.piece.updateMatrixWorld(true);
  p.spot = spot;
}

/** The piece shown on `spot` turned `degrees` from the spot's way where it stands, at once, as it's dragged round
 *  (ui/screens/curioSpot/spotTurn.ts): nothing else in the room moves, and nothing is kept till the drag ends. The
 *  turn as it stands (`turnFits`, `turnToward`) is the caller's. */
export function turnShown(spot: SpotId, degrees: number): void {
  const p = pieces.find((piece) => piece.spot === spot && piece.shown);
  if (!p) return;
  p.piece.rotation.y = placedSpot(spot).turn + degrees * DEGREE;
  p.piece.updateMatrixWorld(true);
}

/** A piece of curio `id` built for the room as the first ones were (a copy set out). */
function pieceOf(id: DecorId): HomePiece {
  const p: HomePiece = { id, piece: buildPiece(id, mats!), spot: null, shown: false };
  // (read as built, in its own frame: its foot at 0, facing +z, its own size)
  if (!ownBoxes.has(id)) ownBoxes.set(id, ownBoxOf(p.piece));
  asKept(p.piece, true);
  return p;
}

/** Curio `id`'s first piece: as the room's build made it (curiosBuilt.ts: in its worker), else built here a step
 *  at a time (its model, its merge, its box). One built on the page alone (`ON_PAGE`, the Marble Bust) is left
 *  unmerged, each part on a copy of its stone of its own made a step (`ownStone`): merged whole it was 174 thousand
 *  vertices in a piece of 11 to 13 ms as the door was held, for 11 draws saved; on the stone every build shares
 *  (`madeParts` in decor/bust.ts), which a room's dispose keeps, the Homestead let go kept 12 MB on the GPU. */
function* firstPieceOf(id: DecorId, group: Node): Generator<void, HomePiece, undefined> {
  const taken = takeCurio(group, id);
  if (taken) {
    ownBoxes.set(id, taken.box);
    return { id, piece: taken.piece, spot: null, shown: false };
  }
  yield;
  const merged = !ON_PAGE.has(id);
  const piece = yield* buildPieceSteps(id, mats!, merged);
  if (!merged) yield* ownStone(piece);
  yield;
  if (!ownBoxes.has(id)) ownBoxes.set(id, yield* ownBoxSteps(piece));
  asKept(piece, merged);
  return { id, piece, spot: null, shown: false };
}


/** A point in the player's house's room frame (`DISPLAY_SPOTS`) in the world's, moved in place (the spot dialog's
 *  camera, ui/screens/curioSpot/spotShot.ts); as it is before the room is built. */
export function homeToWorld(v: Vec3): Vec3 {
  if (!roomGroup) return v;
  // (its own matrix alone, made as it's read: the whole room's made again, every spot's halo a frame, was some 350 ms
  // of `lab decor --frames`'s card; the owner's review of #1321)
  roomGroup.updateWorldMatrix(true, false);
  return roomGroup.localToWorld(v);
}

/** The slot's arrangement shown: each piece on the spot it's on (a copy for each spot a curio stands on, built as it's
 *  first needed), the rest hidden in storage. An empty spot shows nothing. `register`: the register by the lectern
 *  written to match; a preview (a curio shown on a spot before it's placed, ui/screens/curioSpot) leaves it. `turns`:
 *  how the player turned each spot's curio, in degrees (loot/decor.ts `turnsOf`; a spot not in it, its curio's own
 *  way). */
export function showHomeDecor(shown: ReadonlyMap<SpotId, DecorId>, register = true,
  turns: ReadonlyMap<SpotId, number> = new Map()): void {
  dressTabletops(shown);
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
    p.piece.visible = !!spot && spotAvailable(spot);
  }
  shownCount++;
  if (register) writeRegister(shown);
  // (Hollis's Circlet out on a spot leaves its cushion in the Hall of Records' cabinet bare)
  circletOnShow([...shown.values()].includes('circlet'));
  // (and the Marshal's Medallion its easel on the cabinet's top shelf)
  medallionOnShow([...shown.values()].includes('medallion'));
  // (the open shelf's books, and a bookcase's on a spot's part of its shelf, stand there till a piece takes it, when
  // they leave it)
  for (const spot of SPOT_IDS) {
    const standing = shelfBooks(spot);
    if (standing) standing.visible = !shown.has(spot);
  }
}

/** Every piece set into the player's house's room (after its build: world/houses/home.ts, which built every piece
 *  but the page's own, `buildCurios`), each on its own spot and hidden till the slot shows it; shown by the room's
 *  warm-up with the rest. A step a piece built here, none for one taken up. */
export function* dressHomeDecor(room: Room, M: Mats): Generator<void, void, undefined> {
  mats = M;
  roomGroup = room.group;
  // (the lectern the curios are arranged at, by the mantel, and its register's pages written empty, a piece each: in
  // one, 10 ms of a piece as the door was held)
  curiosLectern(room, M);
  yield;
  yield* writeRegisterSteps(new Map());
  yield;
  pieces = [];
  for (const id of DECOR_IDS) {
    const p = yield* firstPieceOf(id, room.group);
    standOn(p, DECOR[id].spot);
    pieces.push(p);
  }
  // (every piece shown for the warm-up's draw, as the trophies are: a hidden mesh compiles nothing)
  const showAll = room.showAll;
  room.showAll = () => {
    showAll();
    for (const p of pieces) p.piece.visible = true;
  };
}
