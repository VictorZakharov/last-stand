// Keep each floor piece together through the room merge. Its node uses room coordinates,
// its actions, seats and collisions use the joined house's frame after joinHouses.
import { Node } from '../../engine/api/index.ts';
import { furnishing, type FurnitureId } from '../data/furniture';
import { roomAt, type RoomId } from '../../data/houses';
import type { Obstacle } from '../../types';
import { keepApart, type Build } from '../../world/rooms';
import { drawnAtHeight, standing } from '../../world/solids';
import type { Seat } from '../../world/seatKit';

interface Piece {
  unpack?: (node: Node) => void;
  /** its unpack as built, kept so a piece let go (`packFurniture`) is built again as it's next needed */
  again?: (node: Node) => void;
  node: Node; shift: number; seat?: Seat;
  circles: { o: Obstacle; x: number; z: number }[];
}

export const pieces = new Map<FurnitureId, Piece>();

// Only the original room pieces cross from a worker. Orders acquire their
// lazy unpack functions on the page after the room has arrived.
export const piecesKept = () => [...pieces.entries()];
export function keepPieces(kept: ReturnType<typeof piecesKept>): void {
  for (const [id, piece] of kept) pieces.set(id, piece);
}

export function movable<T>(b: Build, room: RoomId, id: FurnitureId, build: (node: Node) => T,
  unpack?: Piece['unpack']): T {
  const node = new Node(), start = b.obstacles.length, seats = b.seats.length;
  b.g.add(node);
  node.name = furnishing(id).name;
  node.userData.furniture = true;
  const value = build(node);
  node.traverse(part => {
    if (id !== 'chess' && part.userData.noMerge && !part.parent?.userData.mergeWithin) part.userData.moving = true;
    part.userData.noBake = true;
  });
  keepApart(node, id !== 'chess' && id !== 'wordwatch' && id !== 'chest' && !furnishing(id).stool && !furnishing(id).ordered);
  const shift = roomAt(room), f = furnishing(id);
  const circles = b.obstacles.slice(start).map(o => {
    o.aloft = !!f.loft;
    return { o, x: o.x - f.x, z: o.z + shift - f.z };
  });
  pieces.set(id, { node, unpack, again: unpack, shift, circles, seat: id === 'chess' ? undefined : b.seats[seats] });
  return value;
}

/** Circles instead of permanent keeps in the wall, which cannot move after sealing: round `drawn` as it's drawn
 *  (`standing`, world/solids.ts), or, where it has nothing drawn yet (a piece built as it's first placed), a tight row
 *  along its footprint. Typed by its footprint, a chest of drawers' and the stash's ends were 11 to 16 cm outside
 *  every circle, a bookcase's crown 26 cm (`lab solids`). */
export function cabinet(b: Build, id: FurnitureId, height = id === 'press' ? 1.85 : .88, room: RoomId = 'home',
  drawn?: Node): void {
  if (drawn && drawnAtHeight(drawn, b.g)) {
    standing(drawn, b.g, b.obstacles);
    return;
  }
  const { x, z, w, d } = furnishing(id);
  const r = Math.min(w, d) / 2;
  const long = Math.max(w, d) - 2 * r;
  const steps = Math.ceil(long / r);
  for (let i = 0; i <= steps; i++) {
    const t = steps ? long * (i / steps - .5) : 0;
    b.obstacles.push({ x: x + (w > d ? t : 0), z: z - roomAt(room) + (d > w ? t : 0), r, h: height });
  }
}
