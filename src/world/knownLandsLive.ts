// The chart of the Known Lands on the page (#1506): its picture, Kenneth's map (world/pictures/), fetched and decoded as
// the game loads and written onto the chart its room's builder hung (world/knownLands.ts, which a worker may run), and
// its map let go of on the GPU while another room is shown.
import type { Mesh, Node } from '../engine/api/index.ts';
import { on } from '../events';
import { CHART_NAME, chartMap, KNOWN_LANDS, knownLands } from './knownLands';
import { letMapGo, mapAgain } from './mapLetGo';
import { writingOf, type Writing } from './rooms';

const FILE = new URL('./pictures/known-lands.webp', import.meta.url).href;

/** the picture decoded, once it is and till it's written (null: not yet, written, or it failed) */
let decoded: ImageBitmap | null = null;
/** the chart hung, to write the picture onto as it comes */
let chart: Writing | null = null;

/** `decoded` written onto the chart, where both are here, and the bitmap let go (the canvas keeps its pixels). */
function writePicture(): void {
  if (!chart || !decoded) return;
  const picture = decoded;
  const { w, h } = KNOWN_LANDS;
  chart.write((cx) => cx.drawImage(picture, 0, 0, w, h));
  picture.close();
  decoded = null;
  knownLands.pictured = true;
}

// (fetched and decoded as the module loads, beside the boot: a failure is said and leaves the chart blank parchment)
void (async () => {
  try {
    decoded = await createImageBitmap(await (await fetch(FILE)).blob());
    writePicture();
  } catch (error) {
    console.warn('Known Lands: the chart\'s picture failed to load', error);
  }
})();

/** The chart the library's builder hung in its room's group `g` taken up here, its picture written on it once it's
 *  come. */
export function liveKnownLands(g: Node): void {
  const mesh = g.getObjectByName(CHART_NAME) as Mesh;
  knownLands.mesh = mesh;
  chart = writingOf(mesh);
  writePicture();
}

on('roomShown', (room) => {
  if (room === 'library' && !knownLands.pictured) knownLands.shownBare = true;
  if (room === 'library') mapAgain(chartMap());
  else letMapGo(chartMap());
});
