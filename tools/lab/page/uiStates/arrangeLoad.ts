// A saved Homestead that fails its check on load (the review of #1463): a later change to the room can leave one
// piece clashing with a fixed box. That piece is put away and the rest of the plan kept; refused whole, every
// placement and the finishes were lost, and the next Save wrote the default house over them.
import { furnishing } from '../../../../src/furniture/data/furniture';
import { hints, position, readLayout, READ_LAYOUT, problem } from '../../../../src/furniture/game/furniture';
import { checkLayouts } from '../arrangeLayouts';
import type { Layout } from '../../../../src/furniture/data/furniture';
import { caught, type Found, type Planted, type Steps } from '../uiKit';

/** The War Table stood on the stairs, where Arrange refuses it; the drawers stored; a finish chosen. */
const CLASHING: Layout = {
  war: { x: -1.4, z: 0, turn: 0 },
  drawers: { x: 4.34, z: -2.3, turn: 0, stored: true },
  palette: { floor: 1 },
};
const LOAD_CANARY: Planted = { name: 'Lost the whole plan', what: 'a failing plan refused whole (READ_LAYOUT off)' };

/** The card table out in a new home and in plans saved before it could move, clear of every other piece (from play:
 *  "table going through another table"), and a seat with no room in front said without refusing the piece. */
function readCardTable(found: Found): void {
  if (problem({}) || position({}, 'wordwatch').stored)
    found.problems.push('A new home has no card table: ' + problem({}));
  if (hints({}).length) found.problems.push('A new home already has: ' + hints({}).join(', '));
  const plans: Layout[] = [
    { drawers: { x: 4.34, z: -2.3, turn: 0, stored: true } },
    { reading: { x: 2.25, z: 1.5, turn: 1 } },
    { war: { x: 1, z: 1.5, turn: 0 } },
  ];
  const cards = furnishing('wordwatch');
  for (const plan of plans) {
    const at = readLayout(plan)?.wordwatch;
    const clash = Object.keys(plan).some((id) => id !== 'drawers');
    if (!at || at.stored) found.problems.push('No card table in a plan saved without it');
    else {
      const moved = at.x !== cards.x || at.z !== cards.z;
      if (moved !== clash) found.problems.push(`Card table at ${at.x}, ${at.z} beside ${Object.keys(plan).join()}`);
      found.lines.push(`card table beside ${Object.keys(plan).join()}: ${at.x}, ${at.z}`);
    }
  }
  const desk = position({}, 'reading'),
    stool = position({}, 'stool');
  const tight: Layout = {
    round: { x: stool.x - 0.75, z: stool.z, turn: 0 },
    wordwatch: { x: 0, z: 4.5, turn: 0, stored: true },
  };
  if (problem(tight)) found.problems.push('A seat with no room refused a table: ' + problem(tight));
  if (!hints(tight).some((hint) => hint.includes('Reading stool'))) found.problems.push('No hint for the seat shut in');
  if (!problem({ round: { x: desk.x, z: desk.z, turn: 0 } })) found.problems.push('A table stood inside the desk');
}

/** Reads the clashing plan back and says what was kept. */
function readClashing(found: Found): void {
  if (!problem(CLASHING)) throw new Error('arrangeLoad: the planted plan passes its check, so tests nothing');
  if (readLayout(CLASHING, 'exact')) found.problems.push('A named layout silently dropped a piece');
  const kept = readLayout(structuredClone(CLASHING));
  if (!kept) {
    found.problems.push('Lost the whole plan for one clashing piece');
    return;
  }
  found.lines.push(`kept: ${Object.keys(kept).sort().join(', ')}`);
  if (kept.war && !kept.war.stored) found.problems.push('Kept the War Table on the stairs');
  if (!kept.drawers?.stored) found.problems.push('Lost the stored drawers');
  if (kept.palette?.floor !== 1) found.problems.push('Lost the chosen floor');
  readCardTable(found);
  if (problem(kept)) found.problems.push('Kept a plan that fails: ' + problem(kept));
}

const STATE: Steps = {
  order: 284,
  open() {},
  check(canary) {
    const found: Found = { lines: [], problems: [] };
    READ_LAYOUT.pieceByPiece = !canary;
    try {
      readClashing(found);
      if (!canary) checkLayouts(found);
    } finally {
      READ_LAYOUT.pieceByPiece = true;
    }
    return found;
  },
  close() {},
  canary: caught(LOAD_CANARY),
};
export default STATE;
