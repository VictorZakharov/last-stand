// `lab decor`'s new furniture of the house of records (Kenneth's: "a round table", "a bookshelf with no books to put items
// on", "items placeable on top of stacks of books"): the open shelf's books stand on every half-board with nothing on it and
// are cleared from each with a piece (never reaching into it); a hero can walk right round the round table; and the table,
// the shelf and the stacks are dressed with pieces and pictured, bare and dressed. `--canary` leaves the books standing
// under a piece and puts an obstacle on the ring round the table, each of which must be seen.
import { Box3, Mesh, Node, boundsOf } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { DISPLAY_SPOTS, RECORDS_TABLE, type DecorId, type SpotId } from '../../../src/data/decor';
import { HOUSES } from '../../../src/data/houses';
import { recordsDecor, showRecordsDecor } from '../../../src/world/recordsDecor';
import { shelfBooks } from '../../../src/world/recordsFurniture';
import { SETTLE, type Findings } from './decorStand';

/** pieces put out on the new furniture: on the table (five round it, a grand one in its middle), on three of the shelf's six
 *  half-boards, on each stack of ledgers */
export const OUT: ReadonlyMap<SpotId, DecorId> = new Map<SpotId, DecorId>([
  ['table-1', 'pearls'], ['table-2', 'pocketWatch'], ['table-3', 'spyglass'], ['table-4', 'goblet'], ['table-5', 'hourglass'],
  ['table-centre', 'globe'], ['shelf-1', 'inkwellSet'], ['shelf-3', 'ring'], ['shelf-4', 'sapphireRing'],
  ['stack-1', 'signetRing'], ['stack-2', 'snuffBox'],
]);
/** how far the hero's ring round the table is from its edge (m), and a hero's half width: room to walk */
const WALK_ROUND = 0.5;
const HERO_HALF = 0.25;

/** Every mesh's world box under `root`. */
function boxesUnder(root: Node): Box3[] {
  root.updateMatrixWorld(true);
  const boxes: Box3[] = [];
  root.traverse((part) => {
    if ((part as Mesh).isMesh) boxes.push(boundsOf(part));
  });
  return boxes;
}

/** The open shelf's books read: standing on exactly the half-boards with no piece, cleared from those with one, none of
 *  the books left on a half-board reaching into its piece. `canary` leaves the books standing on the first piece. */
export function shelfRead(f: Findings, canary: boolean): void {
  showRecordsDecor(OUT);
  const spots = (Object.keys(DISPLAY_SPOTS) as SpotId[]).filter((spot) => DISPLAY_SPOTS[spot].on === 'shelf');
  if (canary) shelfBooks('shelf-1')!.visible = true;
  let bare = 0, cleared = 0;
  for (const spot of spots) {
    const books = shelfBooks(spot);
    if (!books) {
      f.problems.push(`the shelf has no books for ${spot}`);
      continue;
    }
    const piece = recordsDecor().find((p) => p.spot === spot && p.piece.visible);
    if (piece) {
      cleared++;
      if (books.visible) {
        const pieceBox = boundsOf(piece.piece, new Box3(), true);
        const reaches = boxesUnder(books).some((box) => box.intersectsBox(pieceBox));
        f.problems.push(`books still stand on ${spot} under the ${piece.id}${reaches ? ' and reach into it' : ''}`);
      }
    } else {
      bare++;
      if (!books.visible) f.problems.push(`the bare ${spot} has no books on it`);
    }
  }
  if (canary) shelfBooks('shelf-1')!.visible = false;
  f.lines.push(`the open shelf: ${bare} half-boards bare with books standing, ${cleared} with a piece and the books cleared`);
  showRecordsDecor(new Map());
  const stripped = spots.filter((spot) => !shelfBooks(spot)?.visible).length;
  if (stripped) f.problems.push(`${stripped} half-boards have no books with nothing on them`);
}

/** A hero can walk right round the round table: a ring of points `WALK_ROUND` out from its edge lies in the room and clear
 *  of every obstacle but the table's own by a hero's half width. `canary` plants an obstacle on the ring. */
export function tableWalkable(f: Findings, canary: boolean): void {
  const room = G.arena.rooms!.records;
  const [hx, hz] = HOUSES.records.half;
  const table = room.obstacles.find((o) => Math.hypot(o.x - RECORDS_TABLE.x, o.z - RECORDS_TABLE.z) < 0.01);
  if (!table) {
    f.problems.push('the round table is no obstacle');
    return;
  }
  const radius = table.r + WALK_ROUND;
  const planted = canary ? { x: RECORDS_TABLE.x, z: RECORDS_TABLE.z + radius, r: 0.3, h: 1 } : null;
  if (planted) room.obstacles.push(planted);
  const blocked: string[] = [];
  for (let k = 0; k < 24; k++) {
    const a = k * Math.PI / 12;
    const x = table.x + Math.sin(a) * radius, z = table.z + Math.cos(a) * radius;
    const inside = Math.abs(x) < hx - HERO_HALF && Math.abs(z) < hz - HERO_HALF;
    const hit = room.obstacles.find((o) => o !== table && Math.hypot(o.x - x, o.z - z) < o.r + HERO_HALF);
    if (!inside || hit) blocked.push(`${(a * 180 / Math.PI).toFixed(0)} deg`);
  }
  if (planted) room.obstacles.splice(room.obstacles.indexOf(planted), 1);
  f.lines.push(`the round table at (${table.x.toFixed(2)}, ${table.z.toFixed(2)}), r ${table.r.toFixed(2)}: a ring ${WALK_ROUND} m `
    + `round it is walkable at ${24 - blocked.length} of 24 points`);
  if (blocked.length) f.problems.push(`a hero can't walk round the table at ${blocked.join(', ')}`);
}

/** The new furniture read, then dressed with pieces for the pictures (`OUT`) and left so. */
export async function furnitureDressed(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  shelfRead(f, canary);
  tableWalkable(f, canary);
  showRecordsDecor(OUT);
  await lab.step(SETTLE);
}

/** Whether every planted fault of the new furniture's checks was caught. */
export function furnitureCanaries(f: Findings): Record<string, boolean> {
  return {
    'books left under a piece': f.problems.some((p) => p.includes('books still stand')),
    'the table walked round blocked': f.problems.some((p) => p.includes('walk round the table')),
  };
}
