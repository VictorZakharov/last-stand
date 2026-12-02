// `lab decor`'s new furniture of the house of records (Kenneth's: "a round table", "a bookshelf with no books to put items
// on", "items placeable on top of stacks of books"): the open shelf's books stand on every half-board with nothing on it and
// are cleared from each with a piece (never reaching into it); the small round table under the board of bests is reached
// on foot from the door (`decorWalk.ts`); and the table, the shelf and the stacks are dressed with pieces and pictured,
// bare and dressed. `--canary` leaves the books standing under a piece and rings the table's place round with posts.
import { Box3, Mesh, Node, boundsOf } from './sceneApi.ts';
import type { Lab } from './lab';
import { DISPLAY_SPOTS, RECORDS_TABLE, type DecorId, type SpotId } from '../../../src/data/decor';
import { recordsDecor, showRecordsDecor } from '../../../src/world/recordsDecor';
import { shelfBooks } from '../../../src/world/recordsFurniture';
import { SETTLE, type Findings } from './decorStand';
import { placesReached } from './decorWalk';

/** pieces put out on the new furniture: a grand one on the round table, on three of the shelf's six half-boards, on each
 *  stack of ledgers */
export const OUT: ReadonlyMap<SpotId, DecorId> = new Map<SpotId, DecorId>([
  ['table-centre', 'globe'], ['shelf-1', 'inkwellSet'], ['shelf-3', 'ring'], ['shelf-4', 'sapphireRing'],
  ['stack-1', 'signetRing'], ['stack-2', 'snuffBox'],
]);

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

/** where the hero stands at the round table to look at its piece: before it, on the room's side (the room's frame) */
const TABLE_PLACE = { name: 'the round table', at: [RECORDS_TABLE.x + RECORDS_TABLE.radius + 0.45, RECORDS_TABLE.z] as const };

/** The new furniture read, then dressed with pieces for the pictures (`OUT`) and left so. */
export async function furnitureDressed(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  shelfRead(f, canary);
  placesReached(lab, f, 'records', [TABLE_PLACE], canary, 'decor-records-walk');
  showRecordsDecor(OUT);
  await lab.step(SETTLE);
}

/** Whether every planted fault of the new furniture's checks was caught. */
export function furnitureCanaries(f: Findings): Record<string, boolean> {
  return {
    'books left under a piece': f.problems.some((p) => p.includes('books still stand')),
  };
}
