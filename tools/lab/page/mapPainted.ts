// The large map's painting waited for: it's painted by a worker in the browser's own time, which the lab's still clock
// steps past. A state that let every painting go (`mapOpening`, `castleMapOpening`) left the next one's map bare
// parchment for as long as the worker took, and `villageMap` read it so.
import type { Lab } from './lab';

/** the large maps' painting, where the tree has it aside (main's side of an `--ab` may not) */
interface PlaceSheets { PLACE_SHEET_WORK: { idle: boolean } }
const [sheets] = Object.values(import.meta.glob<PlaceSheets>('../../../src/ui/placeSheets.ts', { eager: true }));

/** Stepped till the map of where he is is painted, `most` ms of the browser's time at most: whether it is. */
export async function mapPainted(lab: Lab, most: number): Promise<boolean> {
  if (!sheets) return true;
  const { realNow, realFrame } = window.__labClock;
  const from = realNow();
  do {
    await lab.step(1);
    await realFrame();
  } while (!sheets.PLACE_SHEET_WORK.idle && realNow() - from < most);
  return sheets.PLACE_SHEET_WORK.idle;
}
