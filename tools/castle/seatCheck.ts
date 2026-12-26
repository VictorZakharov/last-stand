// A seat's height as its builder says it against what's drawn there (`npm run castle -- check`): a body sits by the
// number, so a chair carved anew with a deeper cushion leaves him in the air over it, or sunk in to his belt. And the spot
// beside a chair he steps in from: a table stood there since shuts the chair, and he walks up to it and gives up.
import { HERO_RADIUS } from '../../src/data/balance';
import type { Obstacle } from '../../src/types';
import { groundHeight, upperFloor } from '../../src/world/ground';
import type { Seat } from '../../src/world/seatKit';
import type { Faces } from './faces';

/** how far a seat's height may be from what's drawn there (m) */
const NEAR = 0.025;
/** how far over a seat's height it's still looked for, under a chair's arms and a bed's curtains (m) */
const OVER = 0.2;
/** where across him a seat is felt (m from his middle): two cushions meet under some, and he's borne by both */
const FELT = [-0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15];

/** how far a circle may reach into him where he steps in: he's slid round it (m) */
const SLID = 0.05;

/** The height a seat's builder gives it over its floor, or none: a fire's floor, a log. */
const said = (seat: Seat): number | undefined => seat.bed ?? seat.cushion?.height;

/** The highest thing drawn at (x, z) no higher than `under`, or -Infinity. */
function topAt({ corners }: Faces, x: number, z: number, under: number): number {
  let top = -Infinity;
  for (let k = 0; k < corners.length; k += 9) {
    const [ax, bx, cx] = [corners[k], corners[k + 3], corners[k + 6]];
    if ((ax < x && bx < x && cx < x) || (ax > x && bx > x && cx > x)) continue;
    const [ay, by, cy] = [corners[k + 1], corners[k + 4], corners[k + 7]];
    const [az, bz, cz] = [corners[k + 2], corners[k + 5], corners[k + 8]];
    const twice = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(twice) < 1e-9) continue;
    const toB = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / twice;
    const toC = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / twice;
    if (toB < 0 || toC < 0 || toB + toC > 1) continue;
    const y = ay + toB * (by - ay) + toC * (cy - ay);
    if (y <= under && y > top) top = y;
  }
  return top;
}

/** Each seat whose height isn't where it's drawn, by `off` more than it says (a canary's), and how many were felt. */
export function seatCheck(seats: readonly Seat[], faces: Faces, off = 0): { lines: string[]; felt: number } {
  const lines: string[] = [];
  let felt = 0;
  for (const seat of seats) {
    const height = said(seat);
    if (height === undefined) continue;
    felt++;
    const [middleX, middleZ] = [(seat.ax + seat.bx) / 2, (seat.az + seat.bz) / 2];
    // (a seat on the great stair's landing stands on what he stands on)
    const floor = seat.floor || groundHeight(middleX, middleZ);
    const ahead = seat.bed ? 0 : seat.sit;
    const way = seat.faces ?? { x: 0, z: 1 };
    const [x, z] = [middleX + way.x * ahead, middleZ + way.z * ahead];
    const tops = FELT.map((off) => topAt(faces, x + way.z * off, z - way.x * off, floor + height + OVER) - floor);
    // (the second highest: one alone may be a button or a hem)
    const top = tops.sort((one, other) => other - one)[1];
    const wrong = height + off - top;
    if (Math.abs(wrong) <= NEAR) continue;
    lines.push(`${(wrong * 100).toFixed(1)} cm ${wrong > 0 ? 'over' : 'into'} what's drawn at `
      + `${x.toFixed(2)}, ${(floor + top).toFixed(2)}, ${z.toFixed(2)} (said ${height.toFixed(3)})`);
  }
  return { lines, felt };
}

/** Each chair whose way in is shut: where he stands to draw it out, a body `wide` across its middle (a canary's is
 *  wider than any gap) meets something that stands on the same floor. */
export function entryCheck(seats: readonly Seat[], obstacles: readonly Obstacle[], wide = HERO_RADIUS): string[] {
  const lines: string[] = [];
  for (const seat of seats) {
    const { entry } = seat;
    if (!entry) continue;
    const upstairs = (seat.floor ?? 0) >= (upperFloor()?.from ?? Infinity);
    for (const obstacle of obstacles) {
      if (!!obstacle.aloft !== upstairs) continue;
      const into = obstacle.r + wide - Math.hypot(obstacle.x - entry.x, obstacle.z - entry.z);
      if (into <= SLID) continue;
      lines.push(`the chair at ${seat.ax.toFixed(2)}, ${seat.az.toFixed(2)} can't be come to: `
        + `what stands at ${obstacle.x.toFixed(2)}, ${obstacle.z.toFixed(2)} is ${(into * 100).toFixed(0)} cm in the way`);
      break;
    }
  }
  return lines;
}
