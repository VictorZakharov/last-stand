// The large maps kept as the shapes they're drawn from (ui/placeSheets.ts), which the GPU draws at whatever size they're seen, a map in
// about 1 MB: told by its painter (sheetTold.ts) in a worker of its place's, one worker a sheet, and made into the engine's words by
// another (engine/shapesMade.ts); or both on the page, a part at a time, where there is none.
import { askedOnce } from '../core/askWorker';
import type { ShapesTold } from '../engine/shapeCalls';
import { wordsAside, wordsHere } from '../engine/shapesMade';
import type { SheetPainted, Words } from './mapSheetArt';
import { painterOf, toldOf, type SheetAsk, type SheetPainter } from './sheetTold';

/** the squares each part of it is told apart by, and how far past one a pixel may reach (those units) */
const CELLS = { cell: 16, margin: 0.75 };
/** how long a worker has before it's drawn on the page instead (ms): one that can't be made says so at once, and a busy
 *  device's late one is worth waiting for, the best there is standing in (given up after 6 s, a loaded PC's page drew four
 *  sheets of five itself) */
const LONGEST_MS = 30000;

/** What `draw` draws of a sheet, as the shapes the engine draws it from, made on the page. */
export function* drawnAsShapes(draw: SheetPainter): Generator<void, Uint32Array, undefined> {
  return yield* wordsHere(yield* toldOf(draw), CELLS);
}

/** The sheet of `painted`, lettered in `words`, as shapes. */
export const sheetAsShapes = (painted: () => SheetPainted, words: Words): Generator<void, Uint32Array, undefined> =>
  drawnAsShapes(painterOf(painted, words));

/** The sheet as the worker `made` draws `ask`; null where no worker can. */
export async function drawnOutside<Ask extends SheetAsk>(made: () => Worker, ask: Ask, handed: Transferable[] = []): Promise<Uint32Array | null> {
  const told = await askedOnce<ShapesTold>(made, ask, LONGEST_MS, handed);
  return told && wordsAside(told, CELLS, LONGEST_MS);
}
