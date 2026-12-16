// Keep each floor piece together through the room merge. Its node uses room coordinates,
// its actions, seats and collisions use the joined house's frame after joinHouses.
import { Node } from '../engine/api/index.ts';
import { AHEAD } from '../engine/pipelinesAside';
import { DISPLAY_SPOTS, type SpotId } from '../data/decor';
import { furnishing, STEP_TURN, type FurnitureId, type Layout, type Placement } from '../data/furniture';
import { roomAt, type RoomId } from '../data/houses';
import { fixtures, level, offset, position, support } from '../game/furniture';
import type { Obstacle } from '../types';
import { liveFlames } from './candleFlames';
import { keepApart, type Build, type Room } from './rooms';
import { homeBoard } from './chessTable';
import { finishHome } from './homeFinishes';
import type { Seat } from './seats';

interface Piece {
  unpack?: (node: Node) => void;
  node: Node; shift: number; seat?: Seat;
  circles: { o: Obstacle; x: number; z: number }[];
}

const pieces = new Map<FurnitureId, Piece>();
let actions: ReturnType<typeof fixtures> | undefined;
let current: Layout = {};
export const tableAngle = () => position(current, 'war').turn * STEP_TURN;

export function movable<T>(b: Build, room: RoomId, id: FurnitureId, build: (node: Node) => T,
  unpack?: Piece['unpack']): T {
  const node = new Node(), start = b.obstacles.length, seats = b.seats.length;
  b.g.add(node);
  node.name = furnishing(id).name;
  node.userData.furniture = true;
  const value = build(node);
  // Gather the wax flames here before the room gathers its own. Never merge the moving sand or lid.
  liveFlames(node, new Set(), b.updaters);
  node.traverse(part => {
    if (id !== 'chess' && part.userData.noMerge && !part.parent?.userData.mergeWithin) part.userData.moving = true;
    part.userData.noBake = true;
  });
  keepApart(node, id !== 'chess' && id !== 'chest' && !furnishing(id).stool && !furnishing(id).ordered);
  const shift = roomAt(room), f = furnishing(id);
  const circles = b.obstacles.slice(start).map(o => {
    o.aloft = !!f.loft;
    return { o, x: o.x - f.x, z: o.z + shift - f.z };
  });
  pieces.set(id, { node, unpack, shift, circles, seat: id === 'chess' ? undefined : b.seats[seats] });
  return value;
}

/** Tight rows of circles instead of permanent keeps in the wall, which cannot move after sealing. */
export function cabinet(b: Build, id: FurnitureId): void {
  const { x, z, w, d } = furnishing(id);
  const r = Math.min(w, d) / 2;
  const long = Math.max(w, d) - 2 * r;
  const steps = Math.ceil(long / r);
  for (let i = 0; i <= steps; i++) {
    const t = steps ? long * (i / steps - .5) : 0;
    b.obstacles.push({ x: x + (w > d ? t : 0), z: z + (d > w ? t : 0), r, h: id === 'press' ? 1.85 : .88 });
  }
}

export const furnitureNode = (id: FurnitureId) => pieces.get(id)!.node;

/** Called before capturing a preview's shadow casters and when applying a saved placement. */
export function unpackFurniture(id: FurnitureId): void {
  const piece = pieces.get(id)!;
  if (!piece.unpack) return;
  piece.unpack(piece.node);
  piece.unpack = undefined;
}

/** Move just the model during a drag. The walker, seats and actions stay at the last legal drop. */
export function poseFurniture(id: FurnitureId, p: Placement): void {
  if (!p.stored) unpackFurniture(id);
  const { node, shift } = pieces.get(id)!;
  const f = furnishing(id);
  const [x, z] = offset(p, -f.x, shift - f.z);
  node.position.set(x, level(p) - level(f), z - shift);
  node.rotation.y = p.turn * STEP_TURN;
  node.userData.aloft = !!p.loft;
  node.userData.stored = !!p.stored;
  node.visible = !p.stored;
  for (const child of node.children) {
    if (child.userData.tabletop) child.visible = child.userData.tabletop === p.top;
  }
  node.updateMatrixWorld(true);
}

/** Apply the same cut to free-standing furniture and its display pieces as to the deck itself. */
export function showDeckPieces(visible: boolean): void {
  for (const { node } of pieces.values()) {
    node.visible = !node.userData.stored && (!node.userData.aloft || visible || !!node.userData.fadingLoft);
  }
}

// The chair obstacles have already moved with the set. Their shared third circle
// is the pedestal, so never centre every circle on the seat as for a single stool.
function placeChess(p: Placement) {
  const board = homeBoard();
  if (!board) return;
  board.x = p.x;
  board.z = p.z;
  board.white = -p.turn * STEP_TURN;
  for (const seat of Object.values(board.seats)) {
    const { x, z } = seat.circles[0];
    seat.ax = seat.bx = x;
    seat.az = seat.bz = z;
    const distance = Math.hypot(p.x - x, p.z - z);
    seat.faces!.x = (p.x - x) / distance;
    seat.faces!.z = (p.z - z) / distance;
    [seat.entry!.x, seat.entry!.z] = offset({ ...p, x, z }, 0, .91);
    if (seat.entry!.via) seat.entry!.via = offset(p, -.76, .91);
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
  for (const [id, { circles, seat }] of pieces) {
    const p = position(layout, id);
    poseFurniture(id, p);
    for (const c of circles) {
      c.o.aloft = !!p.loft;
      [c.o.x, c.o.z] = offset(p, c.x, c.z);
      if (p.stored) obstacles.delete(c.o);
      else obstacles.add(c.o);
    }
    if (id === 'chess') placeChess(p);
    if (seat) {
      const [cx, cz] = seat.piano ? offset(p, 0, .96) : [p.x, p.z];
      seat.ax = seat.bx = cx;
      seat.az = seat.bz = cz;
      seat.floor = level(p);
      if (seat.faces) {
        const facing = p.turn * STEP_TURN + (seat.piano ? Math.PI : 0);
        seat.faces.x = Math.sin(facing);
        seat.faces.z = Math.cos(facing);
      }
      if (!seat.piano) for (const circle of seat.circles) { circle.x = cx; circle.z = cz; circle.aloft = !!p.loft; }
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
    if (id === 'kettle') object.away = () => !!p.stored;
    object.at = offset(p, at[0] - f.x, at[1] - f.z);
    object.stand = offset(p, stand[0] - f.x, stand[1] - f.z);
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
