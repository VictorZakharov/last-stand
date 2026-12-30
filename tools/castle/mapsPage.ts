// The page's side of `npm run castle -- maps` (maps.mjs): a floor of one of the castle's maps painted on a canvas,
// or the large map (M) as it's unfolded with him on that floor.
import * as bulwark from '../../src/engine/pkg/bulwark.js';
import { rustCallsReady } from '../../src/engine/rustCalls';
import { cellarMap, highMap, keepMap } from '../../src/world/castle/map/keepMaps';
import { wardMap } from '../../src/world/castle/map/wardMap';
import { drawSheetSteps, wordsOf } from '../../src/ui/mapSheetArt';
import { madeAtOnce } from '../../src/ui/sheetTold';
import { drawWays } from '../../src/ui/wayBadge';
import type { PlaceMap } from '../../src/world/placeMap';

/** px a metre, the most the minimap keeps a floor at (src/ui/placeMinimap.ts) */
const METRE = 16;
/** how far past what's walked it paints, and a badge's reach on the picture (m) */
const PAINTED = 1.08;
const BADGE = 1.3;
const MAPS: Record<string, PlaceMap> = {
  ward: wardMap([]),
  keep: keepMap({}),
  high: highMap({}),
  cellars: cellarMap({}),
};

/** A floor as painted: its picture, how far across it is (px), and how long each of its steps took (ms). */
interface MapPainted { png: string; side: number; steps: number[] }

/** Each step of `painting` on `context` run and timed (ms). */
function timed(context: CanvasRenderingContext2D, painting: Generator<void, void, undefined>): number[] {
  const steps: number[] = [];
  for (let done = false; !done;) {
    const from = performance.now();
    done = Boolean(painting.next().done);
    // (a canvas keeps what's drawn on it as a list and draws it once it's read: read here, each step pays for its own)
    context.getImageData(0, 0, 1, 1);
    steps.push(performance.now() - from);
  }
  return steps;
}

/** Floor `nth` of the place called `name` painted whole on a canvas of its own, with nothing marked on it. */
function floorOf(name: string, nth: number): { context: CanvasRenderingContext2D; steps: number[] } {
  const { round: { x, z, r }, floors } = MAPS[name];
  const reach = r * PAINTED;
  const side = Math.ceil(reach * 2 * METRE);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.scale(METRE, METRE);
  context.translate(reach - x, reach - z);
  const painting = floors[nth].paint!(context, { metre: METRE, reach, pictured: false, lay: () => undefined });
  return { context, steps: timed(context, painting) };
}

/** Floor `nth` of the place called `name` painted whole, its ways out marked. */
function paintMap(name: string, nth: number): MapPainted {
  const { context, steps } = floorOf(name, nth);
  drawWays(context, MAPS[name].floors[nth].ways, BADGE);
  return { png: context.canvas.toDataURL('image/png'), side: context.canvas.width, steps };
}

/** The engine's module, `base64` its wasm: the large map's letters are outlined by it. It draws nothing here. */
function loadEngine(base64: string): void {
  const { memory } = bulwark.initSync({ module: Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0)) });
  rustCallsReady(bulwark, memory);
}

/** how light each channel looks (its share of a grey), as the engine has it */
const LIGHT = [0.3, 0.59, 0.11];

/** The tone the game gives what's kept as shapes (engine/shapeCalls.ts), given a canvas's pixels. */
function tone(this: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, gamma: number, rich: number): void {
  const { width, height } = this.canvas;
  const pixels = this.getImageData(0, 0, width, height);
  const { data } = pixels;
  for (let at = 0; at < data.length; at += 4) {
    const lifted = LIGHT.map((_, part) => (data[at + part] / 255) ** gamma);
    const grey = LIGHT.reduce((sum, share, part) => sum + share * lifted[part], 0);
    lifted.forEach((value, part) => { data[at + part] = (grey + (value - grey) * rich) * 255; });
  }
  this.putImageData(pixels, 0, 0);
}
Object.assign(CanvasRenderingContext2D.prototype, { tone });
Object.assign(OffscreenCanvasRenderingContext2D.prototype, { tone });

/** the large map's size (px): about what a desktop's window shows it at */
const SHEET = { w: 1258, h: 1016 };

/** The large map with him on floor `nth` of the place called `name`. */
function paintSheet(name: string, nth: number): MapPainted {
  const { sheet, round, floors } = MAPS[name];
  const laid = sheet!.indoors && floors[nth].paint;
  const floor = laid ? { floor: nth, picture: floorOf(name, nth).context.canvas, reach: round.r * PAINTED } : null;
  const canvas = document.createElement('canvas');
  canvas.width = SHEET.w;
  canvas.height = SHEET.h;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const painted = sheet!.painted(floor);
  const steps = timed(context, drawSheetSteps(context, SHEET.w, SHEET.h, painted, madeAtOnce(wordsOf(painted))));
  return { png: canvas.toDataURL('image/png'), side: SHEET.w, steps };
}

Object.assign(window, { loadEngine, paintMap, paintSheet });
