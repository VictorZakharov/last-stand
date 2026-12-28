// A seat's height as its builder says it against what's drawn there (`npm run castle -- check`): a body sits by the
// number, so a chair carved anew with a deeper cushion leaves him in the air over it, or sunk in to his belt. And the
// spot beside a chair he steps in from, or by either side of a bed: what's stood there since shuts it, and he walks up
// and gives up (a rider's bed was shut by its own stool, and only the lab found it, by lying on each). And whether the
// game would send him to sit on each at all, a bench as much as a bed: from the place's door, by its own planner.
import { Vec3 } from '../../src/engine/api/index.ts';
import { HERO_RADIUS } from '../../src/data/balance';
import { groundHeight, onStorey, setAloft, upperFloor } from '../../src/world/ground';
import type { Room } from '../../src/world/rooms';
import { SLEEPER_FOOT, type Seat } from '../../src/world/seatKit';
import { seatSpotAt } from '../../src/world/seats';
import { walkLength } from '../../src/world/walkPath';
import type { FloorPoint } from '../lab/page/floorCells';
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

/** how many ways round a seat it's asked for from, and how far off it (m) */
const ASKED = { ways: 8, off: 1.5 };

/** The seat's kind and where it is, for a fault's line. */
function named(seat: Seat): string {
  const kind = seat.bed ? 'bed' : seat.entry ? 'chair' : seat.stool ? 'stool' : 'bench';
  const height = seat.floor ? `, ${seat.floor.toFixed(1)} m up` : '';
  return `the ${kind} at ${((seat.ax + seat.bx) / 2).toFixed(2)}, ${((seat.az + seat.bz) / 2).toFixed(2)}${height}`;
}

/** Every spot a body `wide` may stand on to sit on `seat`, asked for from all round it, at its ends and its middle. */
function standsBefore(seat: Seat, wide: number): FloorPoint[] {
  const stands: FloorPoint[] = [];
  for (const share of [0.5, 0, 1]) {
    const [x, z] = [seat.ax + (seat.bx - seat.ax) * share, seat.az + (seat.bz - seat.az) * share];
    for (let k = 0; k < ASKED.ways; k++) {
      const way = (k / ASKED.ways) * Math.PI * 2;
      const from = new Vec3(x + Math.sin(way) * ASKED.off, 0, z + Math.cos(way) * ASKED.off);
      const spot = seatSpotAt(seat, x, z, from, wide);
      if (spot) stands.push({ x: spot.fx, z: spot.fz });
    }
  }
  return stands;
}

/** Whether a `floor` (m) is the place's upper one: the garden lies 1.2 m up, and is the ground all the same. */
export const isUpstairs = (floor = 0): boolean => floor >= (upperFloor()?.from ?? Infinity);

/** Each seat the game wouldn't sit him on: nowhere before it a body `wide` stands clear, or no way there from `start`,
 *  a spot of open floor on the seat's own floor. */
export function sentCheck(seats: readonly Seat[], start: (seat: Seat) => FloorPoint, wide = HERO_RADIUS): string[] {
  const lines: string[] = [];
  for (const seat of seats) {
    setAloft(isUpstairs(seat.floor));
    const stands = standsBefore(seat, wide);
    const from = start(seat);
    if (stands.some(({ x, z }) => walkLength(from.x, from.z, x, z, wide, seat.floor ?? 0) < Infinity)) continue;
    lines.push(`${named(seat)} can't be sat on: ${stands.length ? 'no way to it' : 'no floor to stand on before it'}`);
  }
  setAloft(false);
  return lines;
}

/** Where he may stand to rest on `seat`, any one of which will do: where a chair is drawn out to, a bed's two sides. */
function waysTo(seat: Seat): { x: number; z: number }[] {
  if (seat.entry) return [seat.entry];
  if (!seat.bed || !seat.faces) return [];
  const { x: alongX, z: alongZ } = seat.faces;
  const out = seat.sit + SLEEPER_FOOT;
  return [1, -1].map((side) => ({ x: seat.ax + side * alongX * out, z: seat.az + side * alongZ * out }));
}

/** Each chair and bed whose way in is shut: where he stands to draw the chair out, or by either side of the bed, a body
 *  `wide` across its middle (a canary's is wider than any gap) meets a wall, or something that stands on the same
 *  floor. */
export function entryCheck(
  { seats, obstacles, wall }: Pick<Room, 'seats' | 'obstacles' | 'wall'>, wide = HERO_RADIUS,
): string[] {
  const lines: string[] = [];
  for (const seat of seats) {
    const upstairs = isUpstairs(seat.floor);
    const shut = waysTo(seat).map(({ x, z }) => {
      if (onStorey(upstairs, () => wall.roomOut(x, z, wide)) <= 0) return 'a wall is in the way';
      for (const obstacle of obstacles) {
        if (!!obstacle.aloft !== upstairs || seat.circles.includes(obstacle)) continue;
        const into = obstacle.r + wide - Math.hypot(obstacle.x - x, obstacle.z - z);
        if (into <= (seat.bed ? 0 : SLID)) continue;
        const stands = `${obstacle.x.toFixed(2)}, ${obstacle.z.toFixed(2)}`;
        return `what stands at ${stands} is ${(into * 100).toFixed(0)} cm in the way`;
      }
      return '';
    });
    if (!shut.length || shut.includes('')) continue;
    const what = seat.bed ? 'bed' : 'chair';
    lines.push(`the ${what} at ${seat.ax.toFixed(2)}, ${seat.az.toFixed(2)} can't be come to: ${shut.join('; ')}`);
  }
  return lines;
}
