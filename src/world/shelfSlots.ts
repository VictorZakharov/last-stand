// The library's shelf books one can take out (world/houses/library.ts shelves them as instanced meshes): which stand
// upright at a height a hand reaches, where one stands to take each, a book hidden on its shelf while it's out and shown
// again as it's put back, and who is at which books now. Brother Hollis's rounds (world/scholarRounds.ts) and a hero's
// studies (game/study.ts) take their books by it alike, and keep out of each other's way by its claims (from Kenneth:
// "Hollis must not go to a spot or book a hero is reading at, and the hero is never sent to one Hollis is at").
import { Mat4, Quat, Vec2, Vec3 } from '../engine/api/index.ts';
import type { ShelfMesh, ShelfRow } from './books';

/** One spine's books on the shelves: its covers' instanced mesh, every book's pages' mesh and where this spine's begin
 *  in it, each book's matrix and colour, and the rows the wall's books stand in. */
export type Shelving = ShelfMesh;

/** A book on a shelf: its spine's mesh and instance, where it stands, how it's turned, its size, the way its spine faces
 *  (out of the case) and where one stands to take it (the room's frame); the room over it to the shelf above (m); how
 *  far its case's sides are from its middle, to its left and its right as one faces it (m); and how far its case's front
 *  is out past its spine (m): a book round the wall's post stands 8 cm nearer it than the rest of its row. */
export interface ShelfSlot {
  shelf: number; index: number; at: Vec3; turn: Quat; size: Vec3; out: Vec3; stand: Vec2; over: number; beside: [number, number]; front: number;
}

/** the board of a shelf, and its lip under it (m: `bookcase` in world/houses/library.ts) */
const BOARD = 0.032;
/** the least room there is over a book on its shelf (m: `shelfOfBooks` in world/books.ts) */
const ROOM_LEAST = 0.028;
/** how far from its row's line a book of it may be (m: its depth) */
const ROW_DEEP = 0.4;

/** Every book standing upright on `shelves` between heights `low` and `high` (m), each with where one stands `off` m
 *  past its spine to take it, in the shelves' own order (Hollis's rounds draw from them by index). */
export function shelfSlots(shelves: readonly Shelving[], low: number, high: number, off: number): ShelfSlot[] {
  const slots: ShelfSlot[] = [], feet: { x: number; z: number; y: number }[] = [];
  shelves.forEach(({ matrices }, shelf) => matrices.forEach((m, index) => {
    const at = new Vec3(), turn = new Quat(), size = new Vec3();
    m.decompose(at, turn, size);
    const up = new Vec3(0, 1, 0).applyQuaternion(turn), out = new Vec3(0, 0, 1).applyQuaternion(turn).setY(0).normalize();
    if (up.y > 0.999) feet.push({ x: at.x, z: at.z, y: at.y - size.y / 2 });
    if (up.y < 0.95 || at.y < low || at.y > high) return;
    const stand = new Vec2(at.x + out.x * (off + size.z / 2), at.z + out.z * (off + size.z / 2));
    slots.push({ shelf, index, at, turn, size, out, stand, over: ROOM_LEAST, beside: [0, 0], front: 0 });
  }));
  for (const slot of slots) {
    const top = slot.at.y + slot.size.y / 2;
    let above = Infinity;
    for (const { x, y, z } of feet) if (y >= top && y < above && Math.hypot(x - slot.at.x, z - slot.at.z) <= 0.6) above = y;
    if (above < Infinity) slot.over = Math.max(ROOM_LEAST, above - BOARD - top);
    Object.assign(slot, inItsRow(slot, shelves[slot.shelf].rows));
  }
  return slots;
}

/** How far the sides of the case `slot`'s book stands in are from its middle, to its left and its right, and its front
 *  from its spine (m): by the one of `rows` it stands in. */
function inItsRow(slot: ShelfSlot, rows: readonly ShelfRow[]): Pick<ShelfSlot, 'beside' | 'front'> {
  const right = rightAlong(slot), foot = slot.at.y - slot.size.y / 2;
  for (const { from, to, front } of rows) {
    if (Math.abs(from.y - foot) > BOARD || Math.abs(from.clone().sub(slot.at).dot(slot.out)) > ROW_DEEP) continue;
    const [left, far] = [from, to].map((end) => end.clone().sub(slot.at).dot(right)).sort((a, b) => a - b);
    if (left > 0 || far < 0) continue;
    return { beside: [-left, far], front: front - slot.at.clone().sub(from).dot(slot.out) - slot.size.z / 2 };
  }
  return { beside: [0, 0], front: 0 };
}

/** The way to one's right along the case `slot`'s book stands in, as one faces it. */
export const rightAlong = (slot: ShelfSlot): Vec3 => new Vec3().crossVectors(new Vec3(0, 1, 0), slot.out).normalize();

/** The books of `slots` in one row with `slot`'s, itself among them, no further along it than `wide` (m), in order
 *  `along` it: how far each is from `slot`'s that way (m). */
export function rowBeside(slots: readonly ShelfSlot[], slot: ShelfSlot, along: Vec3, wide: number): { book: ShelfSlot; far: number }[] {
  const foot = slot.at.y - slot.size.y / 2;
  return slots
    .filter((book) => Math.abs(book.at.y - book.size.y / 2 - foot) < BOARD && book.out.dot(slot.out) > 0.99)
    .map((book) => ({ book, far: book.at.clone().sub(slot.at).dot(along), deep: Math.abs(book.at.clone().sub(slot.at).dot(slot.out)) }))
    .filter(({ far, deep }) => Math.abs(far) < wide && deep < slot.size.z)
    .sort((a, b) => a.far - b.far);
}

/** The books left standing out of line, by the shelves they're on: how far out each stands (m), by its place in its
 *  mesh. What Brother Hollis finds to square; a book taken and put back is in line again. */
const outOfLine = new WeakMap<Shelving, Map<number, number>>();
/** of how many books one is left out of line, and how far out the least and the most (m) */
const UNEVEN = { oneIn: 2.5, least: 0.028, most: 0.05 };

/** How far `slot`'s book stands out of line (m). */
export const standsOut = (shelves: readonly Shelving[], slot: ShelfSlot): number => outOfLine.get(shelves[slot.shelf])?.get(slot.index) ?? 0;

/** `slot`'s book on its shelf, `by` m out of line (0: in line). */
export function setOut(shelves: readonly Shelving[], slot: ShelfSlot, by: number): void {
  const shelving = shelves[slot.shelf], out = outOfLine.get(shelving) ?? new Map<number, number>();
  if (by > 0) out.set(slot.index, by); else out.delete(slot.index);
  outOfLine.set(shelving, out);
  showSlot(shelves, slot, true);
}

/** Some of `slots`' books left out of line, as readers leave them: the same ones each time. */
export function leaveUneven(shelves: readonly Shelving[], slots: readonly ShelfSlot[]): void {
  slots.forEach((slot, n) => {
    const [which, how] = [Math.sin((n + 1) * 12.9898) * 43758.5453, Math.sin((n + 1) * 78.233) * 9631.7].map((x) => x - Math.floor(x));
    const upright = new Vec3(0, 1, 0).applyQuaternion(slot.turn).y > 0.999;
    if (upright && which < 1 / UNEVEN.oneIn) setOut(shelves, slot, UNEVEN.least + (UNEVEN.most - UNEVEN.least) * how);
  });
}

const HIDDEN = new Mat4().makeScale(0, 0, 0);

/** `slot`'s book shown on its shelf, or hidden (out of it: in someone's hands, or lying elsewhere). */
export function showSlot(shelves: readonly Shelving[], slot: ShelfSlot, on: boolean): void {
  const { mesh, pages, offset, matrices } = shelves[slot.shelf], by = standsOut(shelves, slot);
  const at = !on ? HIDDEN : by ? new Mat4().makeTranslation(slot.out.x * by, 0, slot.out.z * by).multiply(matrices[slot.index]) : matrices[slot.index];
  mesh.setMatrixAt(slot.index, at);
  pages.setMatrixAt(offset + slot.index, at);
  mesh.instanceMatrix.needsUpdate = pages.instanceMatrix.needsUpdate = true;
}

/** Who's at the shelves now (the room's frame): the place Brother Hollis last went to for a book (none: at his table),
 *  and each hero studying there, by his slot, where he takes his book or reads it. */
export const shelfClaims = {
  hollis: null as Vec2 | null,
  heroes: new Map<number, Vec2>(),
};

/** how near a place another is at counts as taken (m): two bodies' breadth and an arm between */
export const CLAIM_NEAR = 1.2;

/** a harness's planted fault (`lab insights --canary`): Brother Hollis heedless of where heroes are at the shelves */
export const claimPlant = { hollisHeedless: false };

/** Whether a place (the room's frame) is near where a hero is at the shelves, but `except` (a hero's own slot). */
export function heroNear(at: Vec2, except = -1): boolean {
  for (const [slot, claim] of shelfClaims.heroes) if (slot !== except && claim.distanceTo(at) < CLAIM_NEAR) return true;
  return false;
}
