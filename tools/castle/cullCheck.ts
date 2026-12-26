// `npm run castle -- culls`: the keep's frames with what no doorway shows left out, held to the same frames drawn
// whole.
import { UPPER } from '../../src/data/castleKeep';
import { RUST } from '../../src/engine';
import { leftOut } from '../../src/world/castle/roomSight';
import { holdCullsOff } from '../../src/world/culls';
import { shutOpenings } from '../../src/world/doorCones';
import type { View } from './views';

/** The studio's camera: a view by its name, its frame's pixels, and pixels as a picture's data URL. */
export interface Eye {
  viewOf(name: string): View;
  look(view: View): Promise<ImageData>;
  pictured(image: ImageData): string;
}
/** What the check says: each view's saving, what's wrong, and the frames at fault, by name. */
export interface Culled { measured: string[]; faults: string[]; pictures: Record<string, string> }

/** The frames culled (roomSight.ts) held to the same frames drawn whole: from every view, and from a walk of the eye
 *  through the place, turning. Each view's saving in a line, and where a pixel differs. */
export async function cullCheck(names: string[], { look, viewOf, pictured }: Eye): Promise<Culled> {
  const pictures: Record<string, string> = {};
  const measured: string[] = [];
  const faults: string[] = [];
  const stands = names.length ? names.map((name) => ({ name, view: viewOf(name) })) : sightStands();
  // (drawn till two in a row are alike: the engine's light eases in over some frames after the eye jumps)
  const seen = async (view: View): Promise<{ image: ImageData; triangles: number; draws: number }> => {
    let last = await look(view);
    for (let k = 0; k < STILL_MOST; k++) {
      const next = await look(view);
      const apart = pixelsApart(last.data, next.data);
      last = next;
      if (apart <= CULL_PIXELS) break;
    }
    const { triangles, draws } = RUST.bridge!.stats;
    return { image: last, triangles, draws };
  };
  let [kept, whole] = [0, 0];
  for (const { name, view } of stands) {
    const cut = await seen(view);
    const out = leftOut.join(', ');
    holdCullsOff(true);
    const all = await seen(view);
    holdCullsOff(false);
    const wrong = pixelsApart(all.image.data, cut.image.data);
    kept += cut.triangles;
    whole += all.triangles;
    if (names.length) {
      const triangles = `${cut.triangles} of ${all.triangles} triangles`;
      measured.push(`${name}: ${cut.draws} of ${all.draws} draws, ${triangles}`);
    }
    if (wrong <= CULL_PIXELS) continue;
    faults.push(`${wrong} pixels differ from ${name}, without ${out}`);
    if (faults.length <= FAULTS_SHOWN) {
      pictures[`culls-${faults.length}-culled`] = pictured(cut.image);
      pictures[`culls-${faults.length}-whole`] = pictured(all.image);
    }
  }
  // (the canary: every doorway taken for shut, the rooms seen from the hall must be missed)
  shutOpenings(true);
  const blind = await seen(viewOf('hall'));
  shutOpenings(false);
  const sighted = await seen(viewOf('hall'));
  if (pixelsApart(blind.image.data, sighted.image.data) <= CULL_PIXELS) faults.push('BLIND: its canary passed');
  measured.push(`${stands.length} stands: ${((100 * kept) / whole).toFixed(0)}% of the triangles drawn`);
  return { measured, faults, pictures };
}

/** how many of the stands at fault are pictured, culled and whole */
const FAULTS_SHOWN = 3;
/** how far apart a pixel's channels may be together, and how many pixels may be further, culled and whole */
const CULL_APART = 24, CULL_PIXELS = 4;
/** how many frames a stand is drawn at most till it holds still */
const STILL_MOST = 12;

/** How many pixels of two pictures differ by more than `CULL_APART`. */
function pixelsApart(one: Uint8ClampedArray, other: Uint8ClampedArray): number {
  let wrong = 0;
  for (let at = 0; at < one.length; at += 4) {
    let apart = 0;
    for (let channel = at; channel < at + 3; channel++) apart += Math.abs(one[channel] - other[channel]);
    if (apart > CULL_APART) wrong++;
  }
  return wrong;
}

/** where they stand, as far off the walls as the game's camera keeps, and clear of the stone under the stair (m) */
const STANDS = {
  x: [-14.6, -12.4, -10, -7.9, -3, 0, 3, 7.9, 10, 12.4, 14.6],
  z: [-10.7, -8.6, -6, -3.8, -1.6, 1.6, 3.8, 6, 8.6, 10.7],
};

/** Stands all through the keep's two floors, the eye at the height of the views from behind him, facing eight ways in
 *  turn from one to the next. */
function sightStands(): { name: string; view: View }[] {
  const stands: { name: string; view: View }[] = [];
  let turn = 0;
  for (const up of [false, true]) {
    for (const x of STANDS.x) {
      for (const z of STANDS.z) {
        const high = (up ? UPPER.top : 0) + 1.7 + 0.9 * (turn % 2);
        const facing = (turn++ * 3 * Math.PI) / 8;
        const degrees = ((facing * 180) / Math.PI % 360).toFixed(0);
        const name = `${x.toFixed(1)}, ${high.toFixed(1)}, ${z.toFixed(1)} facing ${degrees}°`;
        const to: View['to'] = [x + Math.sin(facing) * 4, high - 0.5 + 1.1 * (turn % 3), z + Math.cos(facing) * 4];
        stands.push({ name, view: { from: [x, high, z], to, fov: 62, up } });
      }
    }
  }
  return stands;
}
