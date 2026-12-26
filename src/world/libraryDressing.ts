// What fills the library out (from Kenneth: "need more detail... add some more detail around"): the woven night sky over
// its door, paintings and velvet curtains by the front windows, the trolley of books to go back; up on the
// gallery its orrery, its tall clock, its telescope at the rose window, a rack of scrolls and the pennants on its rail; and candles
// up the tower's stair. Its pieces are world/libraryThings.ts, the cloths and paintings the Ember & Oak's.
import { Node } from '../engine/api/index.ts';
import { HOUSES } from '../data/houses';
import { LOFT } from '../data/houses/home';
import { LIBRARY_GALLERY, LIBRARY_TOWER } from '../data/houses/library';
import { RAIL } from './homeLoft';
import { curtains, curtainsReach, libraryCloth, pennant } from './libraryCloth';
import { LibraryPictures } from './libraryPictures';
import { orrery, sconce, scrollRack, tallClock, TELESCOPE, telescope, trolley } from './libraryThings';
import { ROSE, STONE, T } from './libraryTowerPlan';
import { onWall, type Build } from './rooms';
import { tapestry } from './libraryTapestry';
import type { Cloths } from './tavernCloth';
import { potted } from './tavernThings';

const [hx, hz] = HOUSES.library.half, { top, back, side } = LIBRARY_GALLERY;
/** how far off the wall's middle the two paintings hang either side of its tapestry (m) */
const HUNG = 2.12;
/** where the telescope stands (m), at the rose window it looks out by: its tube's end clear of the glass and its stones,
 *  and a body's room between it and the gallery's rail (74 cm out, it shut the gallery: `lab librarygallery`) */
const LOOKS_OUT = { x: -hx + 0.58, z: 0.02 };

/** A frame at (x, y, z) turned `turn`, in `into`, named `name` (`lab roomfaults` holds it clear of the rest by it). */
function at(into: Node, name: string, x: number, y: number, z: number, turn: number): Node {
  const g = new Node();
  g.name = `library ${name}`;
  g.position.set(x, y, z);
  g.rotation.y = turn;
  into.add(g);
  return g;
}

/** The middle of the `k`th bay of a rail from `from` to `to`, between two of its posts (`railing` in homeLoft.ts): a
 *  pennant hung over one had a post through it. */
function bay(from: number, to: number, k: number): number {
  const each = (to - from) / Math.max(1, Math.ceil(Math.abs(to - from) / RAIL.apart));
  return from + (k + 0.5) * each;
}

/** The lower room's: before the gallery is built, so what stands is the lower floor's. */
export function dressRoom(b: Build, cloths: Cloths): void {
  const { g, M } = b, front = onWall(g, 'library', 'front');
  // (each in the middle of the wall between the tapestry and the tower's stone, whose blocks the lake's frame ran into)
  const pictures = new LibraryPictures(M);
  pictures.hang(front, 'vale', -HUNG, 4.36, 0.98);
  pictures.hang(front, 'lake', HUNG, 4.36, 0.98);
  // (velvet on the windows with room for it either side: the one by the study corner is close under the gallery's beam)
  const velvet = libraryCloth(M);
  tapestry(front, M, velvet, 2.5, 1.76, 4.4);
  for (const { side: wall, x, half, high } of HOUSES.library.windows ?? []) {
    const reach = curtainsReach(half ?? 0);
    if (wall === 'front' && -x + reach < side) curtains(at(front, 'curtains', x, 0, 0, 0), M, velvet, '#560c18', 0, half ?? 0, high);
  }
  // (clear of the wainscot's rail and the window's stones)
  trolley(at(g, 'trolley', 1.12, 0, -hz + 0.14, 0), M, cloths);
  for (const x of [0.94, 1.3]) b.obstacles.push({ x, z: -hz + 0.29, r: 0.19, h: 0.9 });
}

/** The gallery's, into its group `loft`. */
export function dressGallery(b: Build, loft: Node, cloths: Cloths): void {
  const { M } = b, up = (x: number, z: number, r: number): void => {
    b.obstacles.push({ x, z, r, h: top + 1.5, aloft: true });
  };
  orrery(at(loft, 'orrery', 4.5, top, 3.42, 0), M, cloths);
  up(4.5, 3.42, 0.45);
  // (down by the door it closed the way past the chess table to the study corner; clear of the corner's post and plate)
  tallClock(at(loft, 'clock', 5.1, top, hz - 0.006, Math.PI), M);
  up(5.1, hz - 0.12, 0.25);
  const { x, z } = LOOKS_OUT, sight = Math.atan2(ROSE - top - TELESCOPE.head, x + hx);
  telescope(at(loft, 'telescope', x, top, z, -Math.PI / 2), M, sight);
  up(x - 0.06, z, 0.22);
  // (its top clear under the lantern on the wall there, which stood on it)
  scrollRack(at(loft, 'scroll rack', hx - 0.03, top, 2.82, -Math.PI / 2), M, cloths, 0.8, 1.3);
  for (const along of [2.6, 3.04]) up(hx - 0.2, along, 0.22);
  // (between the chimney's breast and the case beside it, small enough for its leaves to clear both and the wall)
  const plant = at(loft, 'plant', hx - 0.08, top, -1.22, -Math.PI / 2);
  plant.scale.setScalar(0.8);
  potted(plant, M, cloths);
  up(hx - 0.22, -1.22, 0.17);
  // (over the rail, its middle the pennant's own)
  const cloth = libraryCloth(M), rail = top + LOFT.rail, [red, blue, green] = ['#5e0f1a', '#1c3360', '#21452a'];
  const hung = (x: number, z: number, turn: number, dye: string): void => pennant(at(loft, 'pennant', x, rail, z, turn), cloth, dye);
  for (const [k, dye] of [[0, red], [1, blue], [4, blue], [5, red]] as const) hung(bay(-side, side, k), back, 0, dye);
  for (const [k, dye] of [[1, green], [3, red]] as const) hung(-side, bay(back, T.z - T.out - STONE / 2, k), Math.PI / 2, dye);
  for (const [k, dye] of [[1, green], [3, red], [5, blue]] as const) hung(side, bay(back, hz, k), -Math.PI / 2, dye);
}

/** Candles on brackets up the tower's wall, `y` over the stair's foot by the turn `turn` round it. */
export function dressTower(b: Build, stairs: readonly { turn: number; y: number }[]): void {
  const { x, z, out } = LIBRARY_TOWER;
  for (const { turn, y } of stairs) {
    const [sx, sz] = [Math.cos(turn), Math.sin(turn)];
    // (its back to the wall: facing the tower's middle)
    sconce(at(b.g, 'sconce', x + sx * (out - 0.02), y, z + sz * (out - 0.02), Math.atan2(-sx, -sz)), b.M);
  }
}
