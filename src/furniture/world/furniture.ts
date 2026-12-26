// Keep each floor piece together through the room merge. Its node uses room coordinates,
// its actions, seats and collisions use the joined house's frame after joinHouses.
import { AHEAD } from '../../engine/pipelinesAside';
import { clockwork } from '../../core/sounds/clockwork';
import { DISPLAY_SPOTS, tableSpots, type SpotId } from '../../data/decor';
import { furnishing, furnitureIds, STEP_TURN, type FurnitureId, type Layout, type Placement } from '../data/furniture';
import { fixtures, fourSeatsFit, level, offset, position, STOOL_FEET, stoolFront, support } from '../game/furniture';
import type { Room } from '../../world/rooms';
import { pieces } from './furnitureKit';
import { mechanisms, type Mechanism } from '../data/joinery';
import { queueLayers, releaseLayers } from '../game/filigree';
import { placeHomeWatch } from '../../world/wordwatchSeats';
import { homeBoard } from '../../world/chessTable';
import { finishHome } from './homeFinishes';
import { disposeGeometries } from '../../entities/models/rig';
import { joinStillFurniture, showLoftAsOne } from './furnitureAsOne';

let actions: ReturnType<typeof fixtures> | undefined;
let current: Layout = {};
// Separate overlapping woven surfaces by a millimetre in a stable order.
const rugs = furnitureIds.filter(id => furnishing(id).rug);
export const tableAngle = () => position(current, 'war').turn * STEP_TURN;

export const furnitureNode = (id: FurnitureId) => pieces.get(id)!.node;

/** Whether `id`'s piece has nothing left to build (or the room isn't built): `furniture/game/furnitureAhead.ts` builds the rest. */
export const unpacked = (id: FurnitureId): boolean => !pieces.get(id)?.unpack;

/** Called before capturing a preview's shadow casters and when applying a saved placement. */
export function unpackFurniture(id: FurnitureId): void {
  const piece = pieces.get(id)!;
  if (!piece.unpack) return;
  piece.unpack(piece.node);
  piece.unpack = undefined;
  if (Object.hasOwn(mechanisms, id)) queueLayers(id as Mechanism);
}

/** `id`'s built parts let go, geometry and all, its piece to be built again as it's next needed (a design sold,
 *  traded or another slot's, as the Homestead's room is let go: furniture/game/furnitureAhead.ts `letFurnitureGo`). */
export function packFurniture(id: FurnitureId): boolean {
  const piece = pieces.get(id);
  if (!piece || piece.unpack || !piece.again) return false;
  for (const child of [...piece.node.children]) {
    piece.node.remove(child);
    disposeGeometries(child);
  }
  piece.unpack = piece.again;
  if (Object.hasOwn(mechanisms, id)) {
    releaseLayers(id as Mechanism);
    clockwork[id as Mechanism].release();
  }
  return true;
}

/** Move just the model during a drag. The walker, seats and actions stay at the last legal drop. */
export function poseFurniture(id: FurnitureId, p: Placement): void {
  if (!p.stored) {
    unpackFurniture(id);
    if (Object.hasOwn(mechanisms, id)) clockwork[id as Mechanism].prepare();
  }
  const { node, shift } = pieces.get(id)!;
  const f = furnishing(id);
  const [x, z] = offset(p, -f.x, shift - f.z);
  node.position.set(x, level(p) - level(f) + (f.rug ? rugs.indexOf(id) * .001 : 0), z - shift);
  node.rotation.y = p.turn * STEP_TURN;
  node.userData.aloft = !!p.loft;
  node.userData.stored = !!p.stored;
  node.visible = !p.stored;
  for (const child of node.children) {
    if (child.userData.tabletop) child.visible = !node.userData.curio && child.userData.tabletop === p.top;
  }
  node.updateMatrixWorld(true);
}

/** Apply the same cut to free-standing furniture and its display pieces as to the deck itself. */
export function showDeckPieces(visible: boolean): void {
  for (const { node } of pieces.values()) {
    node.visible = !node.userData.stored && (!node.userData.aloft || visible);
  }
  showLoftAsOne(visible);
}

// The chair obstacles have already moved with the set. Their shared third circle
// is the pedestal, so never centre every circle on the seat as for a single stool.
function placeChess(p: Placement, seats: Set<Room['seats'][number]>, obstacles: Set<Room['obstacles'][number]>) {
  const board = homeBoard();
  if (!board) return;
  board.x = p.x;
  board.z = p.z;
  board.white = -p.turn * STEP_TURN;
  board.fourReady = fourSeatsFit(current);
  for (const seat of board.wings ?? []) {
    seat.entry!.slide!.parent!.visible = board.fourReady;
    if (board.fourReady) {
      seats.add(seat);
      obstacles.add(seat.circles[0]);
    } else {
      seats.delete(seat);
      obstacles.delete(seat.circles[0]);
    }
  }
  for (const seat of [...Object.values(board.seats), ...board.wings ?? []]) {
    const { x, z } = seat.circles[0];
    seat.ax = seat.bx = x;
    seat.az = seat.bz = z;
    const distance = Math.hypot(p.x - x, p.z - z);
    seat.faces!.x = (p.x - x) / distance;
    seat.faces!.z = (p.z - z) / distance;
    if (board.fourReady) {
      const f = seat.faces!;
      seat.entry!.x = p.x - 1.07 * (f.x - f.z);
      seat.entry!.z = p.z - 1.07 * (f.z + f.x);
      seat.entry!.via = undefined;
      continue;
    }
    [seat.entry!.x, seat.entry!.z] = offset({ ...p, x, z }, 0, .91);
    seat.entry!.via = seat === board.seats.w ? offset(p, -.76, .91) : undefined;
  }
}

export function showFurniture(room: Room, layout: Layout): void {
  // noBake skips the room's contact bake, but its chandelier and hearth keep separate depth maps.
  if ([...pieces.keys()].some(id => {
    const a = position(current, id), b = position(layout, id);
    return a.x !== b.x || a.z !== b.z || a.turn !== b.turn || a.top !== b.top || a.stored !== b.stored || !!a.loft !== !!b.loft;
  })) AHEAD.propsRev++;
  current = layout;
  finishHome(room, layout.palette);
  const obstacles = new Set(room.obstacles), seats = new Set(room.seats);
  for (const [id, piece] of pieces) {
    const { circles, node } = piece;
    // Original furniture and Odo's orders arrive from different workers.
    // Keep a single seat per bed here, where both have their collision rows.
    if (!piece.seat && (id === 'bed' || id.endsWith('Bed'))) {
      piece.seat = { ax: 0, az: 0, bx: 0, bz: 0, sit: .32, near: .21, bed: id === 'bed' ? .5 : .636,
        faces: { x: 0, z: 1 }, circles: circles.map(c => c.o), meshes: [], outline: [{ root: node }] };
    }
    const { seat } = piece;
    const p = position(layout, id);
    poseFurniture(id, p);
    for (const c of circles) {
      c.o.aloft = !!p.loft;
      [c.o.x, c.o.z] = offset(p, c.x, c.z);
      if (p.stored) obstacles.delete(c.o);
      else obstacles.add(c.o);
    }
    if (id === 'wordwatch') {
      const chairs: Room['seats'] = [];
      placeHomeWatch(chairs, p.x, p.z, p.turn * STEP_TURN);
      for (const chair of chairs) {
        if (p.stored) seats.delete(chair);
        else seats.add(chair);
      }
    }
    if (id === 'chess') {
      placeChess(p, seats, obstacles);
      for (const chair of Object.values(homeBoard()?.seats ?? {})) {
        if (p.stored) seats.delete(chair);
        else seats.add(chair);
      }
    }
    if (seat) {
      const [cx, cz] = seat.piano ? offset(p, 0, .96) : [p.x, p.z];
      seat.ax = seat.bx = cx;
      seat.az = seat.bz = cz;
      seat.floor = level(p);
      if (seat.cushion) {
        [seat.ax, seat.az] = offset(p, seat.cushion.left, 0);
        [seat.bx, seat.bz] = offset(p, seat.cushion.right, 0);
      }
      if (furnishing(id).stool) {
        const [x, z] = stoolFront(p);
        seat.stool = true;
        seat.feet = STOOL_FEET;
        seat.faces = { x: (x - cx) / STOOL_FEET, z: (z - cz) / STOOL_FEET };
      } else if (seat.faces) {
        const facing = p.turn * STEP_TURN + (seat.piano ? Math.PI : 0);
        seat.faces.x = Math.sin(facing);
        seat.faces.z = Math.cos(facing);
      }
      if (!seat.piano && !seat.bed && !seat.cushion) for (const circle of seat.circles) { circle.x = cx; circle.z = cz; circle.aloft = !!p.loft; }
      if (p.stored) seats.delete(seat);
      else seats.add(seat);
    }
  }
  // A new array invalidates the walker's cached grid even for a rotation about the same centre.
  room.obstacles = [...obstacles];
  room.seats = [...seats];
  actions ??= fixtures();
  for (const { object, id, at, stand } of actions) {
    const f = furnishing(id), p = position(layout, id);
    object.floor = level(p);
    if (f.store || id === 'kettle' || object.use === 'flight') object.away = () => !!p.stored;
    object.at = offset(p, at[0] - f.x, at[1] - f.z);
    object.stand = id === 'chess' && homeBoard()?.fourReady
      ? offset(p, 1.07, 1.07) : offset(p, stand[0] - f.x, stand[1] - f.z);
  }
  // (the still pieces drawn as one a look across them, as the room's merge drew them before they could move)
  joinStillFurniture(layout);
}

export function spotAvailable(spot: SpotId): boolean {
  const id = support(spot);
  return !id || !position(current, id).stored;
}

// A real curio takes the place of the optional preset until removed.
export function dressTabletops(shown: ReadonlyMap<SpotId, unknown>): void {
  for (const spot of tableSpots) {
    const id = support(spot)!;
    const node = pieces.get(id)?.node;
    if (!node) continue;
    node.userData.curio = shown.has(spot);
    const top = position(current, id).top;
    for (const child of node.children) {
      if (child.userData.tabletop) child.visible = !node.userData.curio && child.userData.tabletop === top;
    }
  }
}

/** The placement book and turn limits use the original surface. The model, marker and inspection use this pose. */
export function placedSpot(spot: SpotId) {
  const base = DISPLAY_SPOTS[spot];
  const id = support(spot);
  if (!id) return base;
  const p = position(current, id);
  const f = furnishing(id);
  const [x, z] = offset(p, base.at[0] - f.x, base.at[2] - f.z);
  return { ...base, at: [x, base.at[1] + level(p) - level(f), z] as const, turn: base.turn + p.turn * STEP_TURN };
}
