// What fills the library out (from Kenneth: "need more detail... add some more detail around"): the woven night sky over
// its door, paintings and velvet curtains by the front windows, the trolley of books to go back; up on the
// gallery its orrery, its tall clock, its telescope at the rose window, a rack of scrolls and the pennants on its rail; and candles
// up the tower's stair. Its pieces are world/libraryThings.ts, the cloths and paintings the Ember & Oak's.
import { Node } from '../engine/api/index.ts';
import { HOUSES } from '../data/houses';
import { LIBRARY_GALLERY, LIBRARY_TOWER } from '../data/houses/library';
import { orrery, pennant, sconce, scrollRack, skyCloth, tallClock, telescope, trolley } from './libraryThings';
import { onWall, type Build } from './rooms';
import { Cloths, curtains } from './tavernCloth';
import { Pictures } from './tavernPictures';
import { potted } from './tavernThings';

const [hx, hz] = HOUSES.library.half, { top, back, side } = LIBRARY_GALLERY;
/** a pennant's top over the gallery's floor (m): over its rail's top bar */
const PENNANT_TOP = 0.93;

/** A frame at (x, y, z) turned `turn`, in `into`. */
function at(into: Node, x: number, y: number, z: number, turn: number): Node {
  const g = new Node();
  g.position.set(x, y, z);
  g.rotation.y = turn;
  into.add(g);
  return g;
}

/** The lower room's: before the gallery is built, so what stands is the lower floor's. */
export function dressRoom(b: Build, cloths: Cloths, pictures: Pictures): void {
  const { g, M } = b, front = onWall(g, 'library', 'front');
  skyCloth(front, M, 2.7, 1.9, 4.4);
  pictures.hang(front, 'valley', -2.45, 4.3, 1.05, 0.8, true);
  pictures.hang(front, 'lake', 2.25, 4.3, 1.05, 0.8, true);
  const velvet = cloths.of('#6a1a26');
  for (const opening of HOUSES.library.windows ?? []) {
    if (opening.side === 'front' && Math.abs(opening.x) < 3) curtains(front, M, velvet, opening.x, opening.low, opening.high + 0.04, 0.12);
  }
  trolley(at(g, 1.12, 0, -hz + 0.05, 0), M, cloths);
  for (const x of [0.94, 1.3]) b.obstacles.push({ x, z: -hz + 0.2, r: 0.19, h: 0.9 });
}

/** The gallery's, into its group `loft`. */
export function dressGallery(b: Build, loft: Node, cloths: Cloths): void {
  const { M } = b, up = (x: number, z: number, r: number): void => {
    b.obstacles.push({ x, z, r, h: top + 1.5, aloft: true });
  };
  orrery(at(loft, 4.5, top, 3.42, 0), M, cloths);
  up(4.5, 3.42, 0.45);
  // (down by the door it closed the way past the chess table to the study corner)
  tallClock(at(loft, 5.25, top, hz, Math.PI), M);
  up(5.25, hz - 0.12, 0.25);
  telescope(at(loft, -5.24, top, 0.1, -Math.PI / 2), M);
  up(-5.24, 0.1, 0.24);
  scrollRack(at(loft, hx, top, 2.82, -Math.PI / 2), M, cloths, 0.8, 1.6);
  for (const z of [2.6, 3.04]) up(hx - 0.17, z, 0.22);
  // (between the chimney's breast and the case beside it)
  potted(at(loft, hx, top, -1.24, -Math.PI / 2), M, cloths);
  up(hx - 0.2, -1.24, 0.17);
  const rail = top + PENNANT_TOP;
  for (const [x, dye] of [[-2.9, '#6e1c22'], [-1.5, '#22365e'], [1.5, '#22365e'], [2.9, '#6e1c22']] as const) {
    pennant(at(loft, x, rail, back + 0.075, 0), cloths, dye);
  }
  for (const [s, z, dye] of [[-1, -1.3, '#2c4a34'], [-1, 0.7, '#6e1c22'], [1, -1.3, '#2c4a34'], [1, 0.7, '#6e1c22'], [1, 2.7, '#22365e']] as const) {
    pennant(at(loft, s * (side - 0.075), rail, z, (-s * Math.PI) / 2), cloths, dye);
  }
}

/** Candles on brackets up the tower's wall, `y` over the stair's foot by the turn `turn` round it. */
export function dressTower(b: Build, stairs: readonly { turn: number; y: number }[]): void {
  const { x, z, out } = LIBRARY_TOWER;
  for (const { turn, y } of stairs) {
    const [sx, sz] = [Math.cos(turn), Math.sin(turn)];
    // (its back to the wall: facing the tower's middle)
    sconce(at(b.g, x + sx * (out - 0.02), y, z + sz * (out - 0.02), Math.atan2(-sx, -sz)), b.M);
  }
}
