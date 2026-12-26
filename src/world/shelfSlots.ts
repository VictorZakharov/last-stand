// The library's shelf books one can take out (world/houses/library.ts shelves them as instanced meshes): which stand
// upright at a height a hand reaches, where one stands to take each, a book hidden on its shelf while it's out and shown
// again as it's put back, and who is at which books now. Brother Hollis's rounds (world/scholarRounds.ts) and a hero's
// studies (game/study.ts) take their books by it alike, and keep out of each other's way by its claims (from Kenneth:
// "Hollis must not go to a spot or book a hero is reading at, and the hero is never sent to one Hollis is at").
import { Color, InstancedMesh, Mat4, Quat, Vec2, Vec3 } from '../engine/api/index.ts';

/** One spine's books on the shelves: its covers' instanced mesh, every book's pages' mesh and where this spine's begin
 *  in it, and each book's matrix and colour. */
export interface Shelving { mesh: InstancedMesh; pages: InstancedMesh; offset: number; matrices: Mat4[]; colours: Color[] }

/** A book on a shelf: its spine's mesh and instance, where it stands, how it's turned, its size, the way its spine faces
 *  (out of the case) and where one stands to take it (the room's frame). */
export interface ShelfSlot { shelf: number; index: number; at: Vec3; turn: Quat; size: Vec3; out: Vec3; stand: Vec2 }

/** Every book standing upright on `shelves` between heights `low` and `high` (m), each with where one stands `off` m
 *  past its spine to take it, in the shelves' own order (Hollis's rounds draw from them by index). */
export function shelfSlots(shelves: readonly Shelving[], low: number, high: number, off: number): ShelfSlot[] {
  const slots: ShelfSlot[] = [];
  shelves.forEach(({ matrices }, shelf) => matrices.forEach((m, index) => {
    const at = new Vec3(), turn = new Quat(), size = new Vec3();
    m.decompose(at, turn, size);
    const up = new Vec3(0, 1, 0).applyQuaternion(turn), out = new Vec3(0, 0, 1).applyQuaternion(turn).setY(0).normalize();
    if (up.y < 0.95 || at.y < low || at.y > high) return;
    const stand = new Vec2(at.x + out.x * (off + size.z / 2), at.z + out.z * (off + size.z / 2));
    slots.push({ shelf, index, at, turn, size, out, stand });
  }));
  return slots;
}

/** the board of a shelf, and its lip under it (m: `bookcase` in world/houses/library.ts) */
const BOARD = 0.032;
/** the least room there is over a book on its shelf (m: `shelfOfBooks` in world/books.ts) */
const ROOM_LEAST = 0.028;

/** How much room there is over `slot`'s book, to the shelf above it (m): the foot of the next row up, less its board. */
export function roomOver(shelves: readonly Shelving[], slot: ShelfSlot): number {
  const top = slot.at.y + slot.size.y / 2;
  const at = new Vec3(), turn = new Quat(), size = new Vec3(), up = new Vec3();
  let above = Infinity;
  for (const { matrices } of shelves) {
    for (const matrix of matrices) {
      matrix.decompose(at, turn, size);
      const foot = at.y - size.y / 2;
      if (foot < top || foot > above || Math.hypot(at.x - slot.at.x, at.z - slot.at.z) > 0.6) continue;
      if (up.set(0, 1, 0).applyQuaternion(turn).y > 0.999) above = foot;
    }
  }
  return above === Infinity ? ROOM_LEAST : Math.max(ROOM_LEAST, above - BOARD - top);
}

/** the widest gap between two books of one row (m: past it is a jar, or a case's side) */
const ROW_GAP = 0.12;

/** How far the row `slot`'s book stands in goes to each side of it along its shelf (m, negative the one way), `along` it:
 *  book beside book, to a gap or its case's side. */
export function rowOf(shelves: readonly Shelving[], slot: ShelfSlot, along: Vec3): [number, number] {
  const beside: [number, number][] = [];
  const at = new Vec3(), turn = new Quat(), size = new Vec3();
  for (const { matrices } of shelves) {
    for (const matrix of matrices) {
      matrix.decompose(at, turn, size);
      const foot = at.y - size.y / 2 - (slot.at.y - slot.size.y / 2), way = at.sub(slot.at);
      if (Math.abs(foot) > BOARD || Math.abs(way.dot(slot.out)) > slot.size.z) continue;
      beside.push([way.dot(along) - size.x / 2, way.dot(along) + size.x / 2]);
    }
  }
  let from = -slot.size.x / 2, to = slot.size.x / 2;
  for (const [left, right] of beside.filter(([start]) => start < 0).sort((a, b) => b[1] - a[1])) {
    if (right > from - ROW_GAP) from = Math.min(from, left);
  }
  for (const [left, right] of beside.filter(([, end]) => end > 0).sort((a, b) => a[0] - b[0])) {
    if (left < to + ROW_GAP) to = Math.max(to, right);
  }
  return [from, to];
}

const HIDDEN = new Mat4().makeScale(0, 0, 0);

/** `slot`'s book shown on its shelf, or hidden (out of it: in someone's hands, or lying elsewhere). */
export function showSlot(shelves: readonly Shelving[], slot: ShelfSlot, on: boolean): void {
  const { mesh, pages, offset, matrices } = shelves[slot.shelf];
  mesh.setMatrixAt(slot.index, on ? matrices[slot.index] : HIDDEN);
  pages.setMatrixAt(offset + slot.index, on ? matrices[slot.index] : HIDDEN);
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
