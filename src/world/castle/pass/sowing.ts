// What of the plants round the castle is sown before he's let in and what after. From the yard the walls hide all of them but
// what the gate shows (`../pastWalls.ts`), and to be up on a wall takes him ten seconds and more: sown all at once under the
// opening's bar, the grass and the scrub made it a second longer. They're planted in pieces round the ring, each drawn, left
// out and sown whole.
import { GATE } from '../../../data/castlePlan';
import { TAU } from '../../../util';
import { LAND } from './lie';

/** Which of a planting's pieces are sown now. */
export type Pieces = (piece: number) => boolean;

/** how wide the gate's way is let be, and how much wider the further out (m, m a metre): what a sight slantwise through it takes in */
const SHOWS = { half: 3, wider: 0.7 };

/** The piece (x, z) is in, of `count` round the castle. */
export const pieceAt = (x: number, z: number, count: number): number => Math.floor(((Math.atan2(x - LAND.x, z - LAND.z) / TAU + 1) % 1) * count);

/** Whether the gate shows any of a piece from the yard. */
export function gateShows(piece: number, count: number): boolean {
  for (let far = 42; far < 120; far += 6) for (let k = 0; k <= 8; k++) {
    const way = ((piece + k / 8) / count) * TAU;
    const [left, out] = [LAND.x + Math.sin(way) * far - GATE.x, LAND.z + Math.cos(way) * far - GATE.z];
    if (out > 0 && Math.abs(left) < SHOWS.half + SHOWS.wider * out) return true;
  }
  return false;
}
