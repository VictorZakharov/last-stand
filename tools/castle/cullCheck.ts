// `npm run castle -- culls`: the ward's frames with what the wall hides left out, or the keep's with what no doorway
// shows, held to the same frames drawn whole.
import { WARD } from '../../src/data/castle';
import { POSTERN } from '../../src/data/castleGarden';
import { UPPER } from '../../src/data/castleKeep';
import { RUST } from '../../src/engine';
import { leftOut } from '../../src/world/castle/leftOut';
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

/** A frame that holds still, and what it was drawn with. */
export interface Settled { image: ImageData; triangles: number; draws: number }

/** `view` drawn till two frames in a row are alike: the engine's light eases in over some frames after the eye jumps. */
export async function settledFrame(look: Eye['look'], view: View): Promise<Settled> {
  let last = await look(view);
  for (let k = 0; k < STILL_MOST; k++) {
    const next = await look(view);
    const apart = framesApart(last.data, next.data);
    last = next;
    if (apart <= CULL_PIXELS) break;
  }
  const { triangles, draws } = RUST.bridge!.stats;
  return { image: last, triangles, draws };
}

/** The frames culled (roomSight.ts) held to the same frames drawn whole: from every view, and from a walk of the eye
 *  through the place, turning. Each view's saving in a line, and where a pixel differs. */
export async function cullCheck(names: string[], keep: boolean, { look, viewOf, pictured }: Eye): Promise<Culled> {
  const pictures: Record<string, string> = {};
  const measured: string[] = [];
  const faults: string[] = [];
  const stands = names.length ? names.map((name) => ({ name, view: viewOf(name) })) : keep ? sightStands() : wardStands();
  const seen = (view: View): Promise<Settled> => settledFrame(look, view);
  let [kept, whole] = [0, 0];
  for (const { name, view } of stands) {
    const cut = await seen(view);
    const out = leftOut.join(', ');
    holdCullsOff(true);
    const all = await seen(view);
    holdCullsOff(false);
    const wrong = framesApart(all.image.data, cut.image.data);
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
  // (the canary: every doorway taken for shut, the rooms seen from the hall, or the garden through its postern, must be
  // missed)
  const through = keep ? viewOf('hall') : THROUGH_POSTERN;
  shutOpenings(true);
  const blind = await seen(through);
  shutOpenings(false);
  const sighted = await seen(through);
  if (framesApart(blind.image.data, sighted.image.data) <= CULL_PIXELS) faults.push('BLIND: its canary passed');
  measured.push(`${stands.length} stands: ${((100 * kept) / whole).toFixed(0)}% of the triangles drawn`);
  return { measured, faults, pictures };
}

/** how many of the stands at fault are pictured, culled and whole */
const FAULTS_SHOWN = 3;
/** how far apart a pixel's channels may be together, and how many pixels may be further, culled and whole */
const CULL_APART = 24, CULL_PIXELS = 4;
/** how many frames a stand is drawn at most till it holds still */
const STILL_MOST = 12;

/** How many pixels of two pictures differ by more than `most`, their channels together. */
export function framesApart(one: Uint8ClampedArray, other: Uint8ClampedArray, most = CULL_APART): number {
  let wrong = 0;
  for (let at = 0; at < one.length; at += 4) {
    let apart = 0;
    for (let channel = at; channel < at + 3; channel++) apart += Math.abs(one[channel] - other[channel]);
    if (apart > most) wrong++;
  }
  return wrong;
}

/** where they stand, as far off the walls as the game's camera keeps, and clear of the stone under the stair (m) */
const STANDS = {
  x: [-14.6, -12.4, -10, -7.9, -3, 0, 3, 7.9, 10, 12.4, 14.6],
  z: [-10.7, -8.6, -6, -3.8, -1.6, 1.6, 3.8, 6, 8.6, 10.7],
};

/** the garden from inside the ward, through the postern */
const THROUGH_POSTERN: View = { from: [10, 1.9, POSTERN.z + 1], to: [30, 1.4, POSTERN.z - 1], fov: 50 };
/** where they stand in the ward and in the garden (m) */
const WARD_STANDS = { x: [-17, -11, -5, 1, 7, 12, 16.5], z: [-13, -7, -1, 6, 11, 16.5] };
const GARDEN_STANDS = { x: [22.5, 27, 33, 39, 45, 50], z: [-9, -3, 3, 7, 13, 20] };

/** Stands all through the ward and the garden, the eye at the height of the views from behind him, each facing the wall
 *  between, a little to one side or the other in turn. */
function wardStands(): { name: string; view: View }[] {
  const stands: { name: string; view: View }[] = [];
  let turn = 0;
  for (const { x: xs, z: zs } of [WARD_STANDS, GARDEN_STANDS]) {
    for (const x of xs) {
      for (const z of zs) {
        const high = 1.7 + 0.9 * (turn % 3);
        const aside = 0.55 * ((turn++ % 5) - 2);
        const toward = x < WARD.half ? 1 : -1;
        const to: View['to'] = [x + toward * 4 * Math.cos(aside), high + 0.2, z + 4 * Math.sin(aside)];
        const name = `${x.toFixed(1)}, ${high.toFixed(1)}, ${z.toFixed(1)}, turned ${((aside * 180) / Math.PI).toFixed(0)}°`;
        stands.push({ name, view: { from: [x, high, z], to, fov: 62 } });
      }
    }
  }
  return stands;
}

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
