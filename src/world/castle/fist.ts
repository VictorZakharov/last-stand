// Wren's fist, where Needle sits: her body moves it (acts.ts), the bird follows it (birds.ts), and the bird coming in
// says when it's held up for her.
import { Vec3 } from '../../engine/api/index.ts';
import { damp } from '../../util';
import type { Doing } from './folk';
import type { Routine } from './routine';

/** where the glove's top is (m, the ward's), which way Wren faces, whether there's a Wren to hold it yet, how far
 *  it's held up for Needle coming in (0 to 1), and whether she's up over the ward */
export const FIST = { at: new Vec3(), facing: 0, held: false, call: 0, away: false, whistle: 0 };

/** where Wren's left wrist is with a falcon on it, before Wren (m) */
export const FIST_HELD = new Vec3(0.3, 1.17, 0.27);

/** how much of a gesture the bearing arm keeps, and where a gesture's hands start from (routine.ts) */
const KEPT = 0.22, REST = new Vec3(0.21, 1.04, 0.18);
/** where the right hand works at the glove and its leash while she's on it, before Wren (m) */
const CUFF = new Vec3(0.09, 1.1, 0.33);
/** where a morsel is held for her, before Wren (m) */
const BEAK = new Vec3(0.12, 1.46, 0.32);
const bearing = new Vec3(), giving = new Vec3();

/** How far Wren's left arm is given to Needle (0 to 1): eased, as she's put up and comes in. */
let bears = 1;
export const bearsFalcon = (): boolean => bears > 0.5;

/** Wren's arms while Needle's about: the left bears her, whatever the work of the moment, and what it would have given
 *  her the right does; both are Wren's own again while she's up. */
export function falconHeld(doing: Doing, { action, u }: Routine, dt: number): void {
  FIST.whistle = action === 'whistle' ? u : 0;
  bears = damp(bears, FIST.away && action && action !== 'falcon' ? 0 : 1, 4, dt);
  if (action === 'falcon') return;
  bearing.copy(FIST_HELD);
  if (doing.left) {
    bearing.addScaledVector(doing.left, KEPT).addScaledVector(REST, -KEPT);
    bearing.lerp(doing.left, 1 - bears);
  }
  doing.left = bearing;
  if ((action === 'glove' || action === 'knot') && doing.right) doing.right = giving.copy(doing.right).lerp(CUFF, bears * Math.min(1, 4 * Math.sin(Math.PI * u)));
  if ((action === 'feed' || action === 'lure') && doing.right) {
    doing.right = giving.copy(doing.right).lerp(BEAK, bears * Math.sin(Math.PI * u) ** 0.6);
  }
}
