// The large map open as `lab passes --map` times the frame: on its place, so many times closer about its middle, and
// its sheet taken out of the frame and put back: as it lies still, kept by the engine (`shapesKept`), as it's drawn
// from its shapes every frame while it comes closer, and as the two lowest levels bring it closer, a share of it
// painted a frame (`mapPace`). A phone's GPU or a weak laptop's is where that could be too much.
import { G } from '../../../src/state';
import { qualityLevel } from '../../../src/core/quality';
import { render } from '../../../src/core/renderer';
import { QUALITY } from '../../../src/data/quality';
import type { ScenePart } from '../../../src/perf/sceneParts';
import { drawnFor } from '../../../src/ui/kit/press';
import { setVillageMap } from '../../../src/ui/villageMap';
import type { Lab } from './lab';
import { mapPainted } from './mapPainted';

/** what brings it closer, where the tree has it (another side of an `--ab` may not) */
interface MapGestures { MAP_ZOOM: { held: { zoom: number; x: number; y: number } | null } }
const [gestures] = Object.values(
  import.meta.glob<MapGestures>('../../../src/ui/villageMapGestures.ts', { eager: true }));

/** what keeps it as it lies still, where the tree has it */
interface ShapesKept { keepShapes?(on: boolean): void; setShapesPace?(share: number): void }
const [shapes] = Object.values(
  import.meta.glob<ShapesKept>('../../../src/engine/shapePictures.ts', { eager: true }));

/** the frames it's given to unfold, and the longest its place is waited for (ms) */
const OPEN_FRAMES = 150, COMES_MS = 25_000;
/** the share of it painted a frame at the two lowest levels (their `mapPace`); and brought closer, how much a frame,
 *  for how many before it goes as far off again */
const PACE = 1 / 6, CLOSER = 0.018, FRAMES = 14;
/** the sheet, by what it has been on the page */
const SHEET = '#vmap .vm-paper, #vmap .vm-panels';

/** The map of where he is unfolded, `zoom` times closer about its middle. */
export async function mapOpenAt(lab: Lab, zoom: number): Promise<void> {
  G.player.walkTo = null;
  setVillageMap(true);
  await lab.step(OPEN_FRAMES);
  if (!await mapPainted(lab, COMES_MS)) throw new Error('lab: the large map was never drawn');
  if (zoom !== 1 && !gestures) throw new Error('lab: this tree\'s large map comes no closer');
  if (gestures) gestures.MAP_ZOOM.held = { zoom, x: (1 - zoom) / 2, y: (1 - zoom) / 2 };
  await lab.step(OPEN_FRAMES / 5);
}

/** It put away again. */
export function mapPutBack(): void {
  if (gestures) gestures.MAP_ZOOM.held = null;
  setVillageMap(false);
}

/** Its sheet alone, as a part of the frame to be taken out. */
function sheetPart(name: string): ScenePart {
  const sheet = drawnFor(document.querySelector(SHEET)!);
  if (!sheet) throw new Error('lab: the engine draws no large map');
  return { name, change: (on) => sheet.show(on), restore: () => sheet.show(true) };
}

/** What times `parts` of the frame in turns under a `title`, each frame drawn by `draw`. */
type InTurns = (title: string, parts: ScenePart[], draw?: () => void) => Promise<string[]>;

/** The frame drawn with the sheet another size each time, closer and off again, and the sheet put back. */
function comingCloser(): { draw: () => void; back: () => void } {
  const sheet = drawnFor(document.querySelector('#vmap .vm-sheet')!)!;
  const lain = { ...sheet.styled };
  const [width, height] = [lain.width as number, lain.height as number];
  let frame = 0;
  const draw = (): void => {
    const by = 1 + CLOSER * Math.abs((frame++ % (2 * FRAMES)) - FRAMES);
    sheet.style({ ...lain, width: width * by, height: height * by });
    render();
  };
  return { draw, back: () => { sheet.style(lain); } };
}

/** The sheet timed by `turns`: lying still, drawn from its shapes every frame, and a share of it painted a frame. */
export async function mapSheetTimed(turns: InTurns): Promise<string[]> {
  const lines = await turns('the large map lying still', [sheetPart('its sheet')]);
  if (!shapes?.keepShapes || !shapes.setShapesPace) return lines;
  const { draw, back } = comingCloser();
  shapes.setShapesPace(0);
  try {
    lines.push(...await turns('the large map as it comes closer', [sheetPart('its sheet')], draw));
    shapes.setShapesPace(PACE);
    lines.push(...await turns('the same at the two lowest levels', [sheetPart('its sheet')], draw));
  } finally {
    shapes.setShapesPace(QUALITY[qualityLevel()].mapPace);
    back();
  }
  return lines;
}
