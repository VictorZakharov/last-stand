// The page's side of `npm run castle -- maps` (maps.mjs): a floor of one of the castle's maps painted on a canvas.
import { cellarMap, highMap, keepMap } from '../../src/world/castle/map/keepMaps';
import { wardMap } from '../../src/world/castle/map/wardMap';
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

/** Floor `nth` of the place called `name` painted whole. */
function paintMap(name: string, nth: number): MapPainted {
  const { round: { x, z, r }, floors } = MAPS[name];
  const reach = r * PAINTED;
  const side = Math.ceil(reach * 2 * METRE);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.scale(METRE, METRE);
  context.translate(reach - x, reach - z);
  const painting = floors[nth].paint!(context, { metre: METRE, reach, pictured: false, lay: () => undefined });
  const steps: number[] = [];
  for (let done = false; !done;) {
    const from = performance.now();
    done = Boolean(painting.next().done);
    // (a canvas keeps what's drawn on it as a list and draws it once it's read: read here, each step pays for its own)
    context.getImageData(0, 0, 1, 1);
    steps.push(performance.now() - from);
  }
  drawWays(context, floors[nth].ways, BADGE);
  return { png: canvas.toDataURL('image/png'), side, steps };
}

Object.assign(window, { paintMap });
