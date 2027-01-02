// `lab tavernloft --parts offers`: where each bed, stool and window seat of the Ember & Oak's upper floor is offered
// to a hero looking at it, from everywhere he can stand near it: from every side of it in its own room, and never
// through a wall (from Victor's review, 1 Jan 2027: "no prompt here?", "works on one bed, but not another", "not
// supposed to lie down on bed in another room, option should not be offered (any prop through a wall)").
import { Ray, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { setAloft } from '../../../src/world/ground';
import type { Seat } from '../../../src/world/seatKit';
import { stands } from '../../../src/world/walkPath';
import { PARTITIONS } from '../../../src/world/tavernLoft';
import { DOORWAY } from '../../../src/world/tavernDoors';
import { TAVERN_LOFT } from '../../../src/data/houses/tavern';
import { stand, viewAs } from './houses';
import { type Found, nameOf } from './tavernSeats';

const { top, corridor, rooms } = TAVERN_LOFT;
/** how far apart he's stood (m), how far off a seat's middle at most, and within what of its line it must be offered */
const APART = 0.15;
const AROUND = 2.4;
const WITHIN = 1.5;
/** where he looks from over the floor, and where on a seat along its length and how high (m) */
const EYE = 1.7;
const ALONG = [-0.6, 0, 0.6];
const HIGH = { bed: 0.6, seat: 0.45 };
/** the least share of the places near a seat it must be offered from, and the least places, or nothing was read */
const LEAST_SHARE = 0.97;
const LEAST_PLACES = 3;

/** Whether a partition stands between (x, z) and (tx, tz), its open doorways not counted. */
function wallBetween(x: number, z: number, tx: number, tz: number): boolean {
  return PARTITIONS.some(({ along, at, from, to }) => {
    const [a, b] = along === 'x' ? [z - at, tz - at] : [x - at, tx - at];
    if (a * b >= 0) return false;
    const share = a / (a - b);
    const across = along === 'x' ? x + (tx - x) * share : z + (tz - z) * share;
    if (across < from || across > to) return false;
    return along !== 'x'
      || !rooms.some(({ side, door }) => corridor[side] === at && Math.abs(across - door) < DOORWAY.half);
  });
}

/** Whether `seat` is offered to him stood at (x, z), looking at any part of it. */
function offeredAt(seat: Seat, x: number, z: number): boolean {
  const { player } = G;
  player.pos.x = x;
  player.pos.z = z;
  const eye = new Vec3(x, top + EYE, z);
  const [mx, mz] = [(seat.ax + seat.bx) / 2, (seat.az + seat.bz) / 2];
  const long = Math.hypot(seat.bx - seat.ax, seat.bz - seat.az) || 1;
  const [ux, uz] = [(seat.bx - seat.ax) / long, (seat.bz - seat.az) / long];
  const ray = new Ray();
  return (seat.bed ? ALONG : [0]).some((along) => {
    const to = new Vec3(mx + ux * along, top + (seat.bed ? HIGH.bed : HIGH.seat), mz + uz * along);
    ray.origin.copy(eye);
    ray.direction.copy(to).sub(eye).normalize();
    player.sitting.point(player as never, ray, 0, true);
    return player.sitting.pointed;
  });
}

/** Every seat upstairs looked at from everywhere near it; with `canary`, its walls passed for nothing. */
export async function offersUp(lab: Lab, only = '', canary = false): Promise<Found> {
  const found: Found = { lines: [], problems: [], moments: [] };
  const { player, arena } = G;
  await viewAs(lab, 'first');
  setAloft(true);
  await stand(lab, [0.3, 0.3], 0);
  const wall = arena.wall as { divided?: unknown };
  if (canary) wall.divided = () => false;
  for (const seat of arena.seats.filter((each) => (each.floor ?? 0) >= top && nameOf(each).startsWith(only))) {
    const [mx, mz] = [(seat.ax + seat.bx) / 2, (seat.az + seat.bz) / 2];
    const near = { places: 0, offered: 0 };
    let through = 0;
    const missed: string[] = [];
    for (let x = mx - AROUND; x <= mx + AROUND; x += APART) {
      for (let z = mz - AROUND; z <= mz + AROUND; z += APART) {
        if (!stands(x, z, player.radius, true)) continue;
        // (the point of its line nearest him)
        const long2 = (seat.bx - seat.ax) ** 2 + (seat.bz - seat.az) ** 2;
        const share = long2 ? ((x - seat.ax) * (seat.bx - seat.ax) + (z - seat.az) * (seat.bz - seat.az)) / long2 : 0;
        const held = Math.max(0, Math.min(1, share));
        const [nx, nz] = [seat.ax + (seat.bx - seat.ax) * held, seat.az + (seat.bz - seat.az) * held];
        const offered = offeredAt(seat, x, z);
        if (wallBetween(x, z, nx, nz)) {
          if (offered) through++;
        } else if (Math.hypot(x - nx, z - nz) < WITHIN) {
          near.places++;
          if (offered) near.offered++;
          else missed.push(`${x.toFixed(2)}, ${z.toFixed(2)}`);
        }
      }
    }
    const name = nameOf(seat), { places, offered } = near;
    found.lines.push(`${name}: offered from ${offered} of ${places} places near it, ${through} through a wall`);
    if (places < LEAST_PLACES) found.problems.push(`tavernloft: ${places} places by the ${name}: nothing read`);
    else if (offered < places * LEAST_SHARE) {
      found.problems.push(`tavernloft: the ${name} isn't offered from ${places - offered} of ${places} places near it: `
        + missed.slice(0, 4).join('; '));
    }
    if (through) found.problems.push(`tavernloft: the ${name} is offered through a wall from ${through} places`);
  }
  player.sitting.point(player as never, null, 0, false);
  if (canary) delete wall.divided;
  await stand(lab, [0.3, 0.3], 0);
  return found;
}
