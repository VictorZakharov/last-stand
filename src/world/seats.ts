// What a hero idle long enough sits on (`entities/sitting.ts`): a fallen log or column along its length, a stone of
// a seat's height at its rim, the floor round a fire, facing it. Each biome lists its own (`Biome.seats`); a broken
// prop is no seat.
import { Hit, Ray, Raycaster, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { aloftAt, standsAloft } from './ground';
import {
  chairSeat, fireSeat, lengthSeat, nearOf, SEAT, seatTopAt, stoneSeat, stoolSeat, type Relaxed, type Seat, type SeatSpot,
  SLEEPER_FOOT,
} from './seatKit';
// (what a seat is and how each is made, which a room's builder loads: world/seatKit.ts)
export {
  chairSeat, fireSeat, lengthSeat, nearOf, SEAT, seatTopAt, stoneSeat, stoolSeat, type Relaxed, type Seat, type SeatSpot,
};

export const SIT_REACH = 2.25;

/** A seat the cursor points at: where its ray met it. */
export interface Pointed { seat: Seat; x: number; y: number; z: number }

const _pointer = new Raycaster(), _met: Hit[] = [];
const pointedNow: Pointed = { seat: null as unknown as Seat, x: 0, y: 0, z: 0 };
/** how much further off than all that's solid a fire's flames count as met (m) */
const BEHIND_ALL = 1e6;

/** The seat of `seats` that `ray` (the cursor's) meets first, where it meets it within `reach` (m) of `from` (and
 *  `from` within the seat's own `Seat.reach` of its circles, where it has one), or none. A fire's flames are met last:
 *  they're drawn in a box of mostly air 2.6 m tall, and a log seen past it was never offered. Read again by the next
 *  call. */
export function seatPointed(ray: Ray, seats: readonly Seat[], from: Vec3, reach: number): Pointed | null {
  _pointer.ray.copy(ray);
  let nearest = Infinity;
  for (const seat of seats) {
    if (!seatStands(seat)) continue;
    const mx = (seat.ax + seat.bx) / 2, mz = (seat.az + seat.bz) / 2;
    if (Math.hypot(mx - from.x, mz - from.z) > reach + Math.hypot(seat.bx - seat.ax, seat.bz - seat.az)) continue;
    if (seat.reach !== undefined && fromCircles(seat, from.x, from.z) > seat.reach) continue;
    for (const target of seat.outline) {
      _met.length = 0;
      _pointer.intersectObject(target.root, true, _met);
      // A high rail can hide the nearer seat under the pointer. If only
      // the rail is out of reach, offer the matching spot on the plank.
      // Keep that same point for E's reach check a frame later.
      let x = 0, z = 0;
      const backed = seat.faces && !seatsOne(seat);
      const ofSeat = (each: Hit) => {
        if (target.instance !== undefined && each.instanceId !== target.instance) return false;
        ({ x, z } = each.point);
        if (!backed || Math.hypot(x - from.x, z - from.z) <= reach) return true;
        ({ cx: x, cz: z } = nearestOn(seat, x, z));
        return Math.hypot(x - from.x, z - from.z) <= reach;
      };
      const hit = _met.find((each) => ofSeat(each) && !each.object.userData.fireFlames) ?? _met.find(ofSeat);
      if (!hit) continue;
      const away = hit.distance + (hit.object.userData.fireFlames ? BEHIND_ALL : 0);
      if (away >= nearest) continue;
      if (Math.hypot(x - from.x, z - from.z) > reach) continue;
      nearest = away;
      pointedNow.seat = seat;
      pointedNow.x = x;
      pointedNow.y = hit.point.y;
      pointedNow.z = z;
    }
  }
  return nearest < Infinity ? pointedNow : null;
}

/** How far along `ray` (the cursor's) it first meets `seat` as it's drawn, or Infinity. */
export function seatMet(ray: Ray, seat: Seat): number {
  _pointer.ray.copy(ray);
  let nearest = Infinity;
  for (const { root, instance } of seat.outline) {
    _met.length = 0;
    _pointer.intersectObject(root, true, _met);
    const hit = _met.find((each) => instance === undefined || each.instanceId === instance);
    if (hit && hit.distance < nearest) nearest = hit.distance;
  }
  return nearest;
}

/** How far (`x`, `z`) stands from the nearest of a seat's circles (m: under none, inside one). */
export function fromCircles(seat: Seat, x: number, z: number): number {
  return Math.min(...seat.circles.map((o) => Math.hypot(x - o.x, z - o.z) - o.r));
}

/** Where on `seat` a hero coming from `from` sits for a point of it (`x`, `z`: where the cursor met it): there along
 *  it, on his side of it (or the other, his own taken). */
export function seatSpotAt(seat: Seat, x: number, z: number, from: Vec3, radius: number): SeatSpot | null {
  const { cx, cz } = nearestOn(seat, x, z);
  const dx = from.x - cx, dz = from.z - cz, d = Math.hypot(dx, dz) || 1;
  const near = 0.01 / d;
  return seatSpot(seat, cx + dx * near, cz + dz * near, radius) ?? seatSpot(seat, cx - dx * near, cz - dz * near, radius);
}

/** how near a partner sat round a fire may be to a spot before it's taken (m: a body's width and a little), and how far
 *  past where a body sat on a seat reaches a partner may stand and count as sat on it (m) */
const TAKEN = { round: 0.9, past: 0.2 };

/** Whether a partner sits on `spot`'s seat (going down onto it, sat or getting up, as his game reports it): a seat
 *  holds one, the floor round a fire one a spot (from the owner: "need to check if another player is already sitting,
 *  if yes, then cannot use an object", in co-op too). `me`: the hero asking, left out. */
export function seatTaken(spot: SeatSpot, me: object): boolean {
  if (spot.seat.reserved) return true;
  return G.players.some((p) => {
    // (not one in another house or the village: `away`)
    if (p === me || p.local || p.away) return false;
    if (G.arena.room === 'castleKeep' && spot.seat.floor !== undefined && aloftAt(spot.seat.floor) !== !!p.remote.upper) return false;
    // (a chess chair he's drawing out, stood 0.7 m beside it)
    if (p.chair.at === spot.seat) return true;
    const sat = p.remote.sit;
    if (sat.w <= 0 && sat.before <= 0) return false;
    if (spot.seat.ground) return Math.hypot(p.pos.x - spot.x, p.pos.z - spot.z) < TAKEN.round;
    // A long tap-to-sit bench has room for several people. Only reserve
    // the occupied stretch, so another player can sit at the far end.
    if (spot.seat.tap && (spot.seat.ax !== spot.seat.bx || spot.seat.az !== spot.seat.bz)) {
      return Math.hypot(p.pos.x - spot.x, p.pos.z - spot.z) < TAKEN.round;
    }
    const { cx, cz } = nearestOn(spot.seat, p.pos.x, p.pos.z);
    return Math.hypot(p.pos.x - cx, p.pos.z - cz) < spot.seat.sit + Math.abs(spot.foot) + TAKEN.past;
  });
}

/** Whether the seat's prop still stands, and on the floor he's on (Highwarden's garden is 1.2 m up and no upper floor: taken
 *  for one, its benches were never offered him). */
export function seatStands(s: Seat): boolean {
  return (s.floor === undefined || aloftAt(s.floor) === standsAloft()) && !s.circles.some((o) => o.prop?.broken);
}

/** how far a room's wall may put him off where he'd stand to sit and he's there still (m) */
const WALL_GIVES = 0.08;

/** how much further from a seat than his own depth he stands to sit (m), the first there's room for */
const STANDS_OFF = [0.06, 0.02];

/** The spot on `seat` nearest (`px`, `pz`) on his side of it, or none: its top out of a seat's heights there, or the
 *  floor he'd stand on to sit taken by another prop or the wall (`radius` his). */
export function seatSpot(seat: Seat, px: number, pz: number, radius: number): SeatSpot | null {
  if (!seatStands(seat)) return null;
  const { cx, cz, nx, nz } = nearestOn(seat, px, pz);
  if (seat.bed) {
    // Try the nearer long edge first, then the other if that side is against a wall.
    const side = seat.into ?? ((px - cx) * nx + (pz - cz) * nz < 0 ? -1 : 1);
    const foot = SLEEPER_FOOT, out = seat.sit + foot;
    const fx = cx + side * nx * out, fz = cz + side * nz * out;
    if (!floorFree(seat, fx, fz, radius)) return null;
    return { seat, x: cx + side * nx * seat.sit, z: cz + side * nz * seat.sit, fx, fz,
      yaw: Math.atan2(side * nx, side * nz), hip: seat.bed + SEAT.hipOver, foot };
  }
  const x = cx + nx * seat.sit, z = cz + nz * seat.sit;
  if (seat.ground) {
    // (by a fire, his feet towards it, where he sits down behind them clear too)
    const fx = x - nx * SEAT.ground.foot, fz = z - nz * SEAT.ground.foot;
    if (!floorFree(seat, fx, fz, radius) || !floorFree(seat, x, z, radius)) return null;
    return { seat, x, z, fx, fz, yaw: Math.atan2(-nx, -nz), hip: SEAT.ground.hip, foot: SEAT.ground.foot };
  }
  if (seat.piano) {
    const foot = .295, fx = x + nx * foot, fz = z + nz * foot;
    if (!floorFree(seat, x, z, radius) || !floorFree(seat, fx, fz, radius)) return null;
    return { seat, x, z, fx, fz, yaw: Math.atan2(nx, nz), hip: .578, foot };
  }
  const top = seatTopAt(seat, x, z);
  const height = top - (seat.floor ?? 0);
  if ((!seat.cushion && height < SEAT.low) || height > SEAT.high) return null;
  if (seat.entry) return { seat, x, z, fx: seat.entry.x, fz: seat.entry.z,
    yaw: Math.atan2(nx, nz), hip: height + SEAT.hipOver, foot: 0.27 };
  const nearest = Math.max(...seat.circles.map((o) => o.r)) + nearOf(seat);
  // (a step back where there's room, or a staff's foot brushed the seat; between a stool and its bar there's none)
  const steps = seat.feet ? [seat.feet] : STANDS_OFF.map((off) => nearest + off);
  const out = steps.find((step) => floorFree(seat, cx + nx * step, cz + nz * step, radius));
  if (!out) return null;
  const fx = cx + nx * out, fz = cz + nz * out;
  return { seat, x, z, fx, fz, yaw: Math.atan2(nx, nz), hip: height + SEAT.hipOver, foot: out - seat.sit };
}

/** `spot` by a fire moved out from it by `by` (m), or as it was where the floor there isn't free. */
export function furtherOut(spot: SeatSpot, radius: number, by: number): SeatSpot {
  const [x, z] = [Math.sin(spot.yaw) * by, Math.cos(spot.yaw) * by];
  const out = { ...spot, x: spot.x - x, z: spot.z - z, fx: spot.fx - x, fz: spot.fz - z };
  const free = floorFree(spot.seat, out.x, out.z, radius) && floorFree(spot.seat, out.fx, out.fz, radius);
  return free ? out : spot;
}

/** The point on the seat's line nearest (`px`, `pz`), and the way out from it to his side (across a log's line, not
 *  along it: off its end he still sits on its side). */
function nearestOn(s: Seat, px: number, pz: number): { cx: number; cz: number; nx: number; nz: number } {
  const lx = s.bx - s.ax, lz = s.bz - s.az, len2 = lx * lx + lz * lz;
  const u = len2 > 1e-6 ? Math.max(0, Math.min(1, ((px - s.ax) * lx + (pz - s.az) * lz) / len2)) : 0;
  const cx = s.ax + lx * u, cz = s.az + lz * u;
  let nx = px - cx, nz = pz - cz;
  // A backed bench has a whole line of seats but only one direction, like a chair.
  if (s.faces) {
    nx = s.faces.x;
    nz = s.faces.z;
  } else if (len2 > 1e-6) {
    const len = Math.sqrt(len2), side = Math.sign(nx * -lz / len + nz * lx / len) || 1;
    nx = -lz / len * side;
    nz = lx / len * side;
  } else {
    const d = Math.hypot(nx, nz) || 1;
    nx /= d;
    nz /= d;
  }
  return { cx, cz, nx, nz };
}

/** Whether (`x`, `z`) is within `reach` (m) of where a body sat on one of `seats` is: a biome keeps its plants off it
 *  (from the owner: "lots clipping near fire", the grass and ferns grown through him sat by a bonfire). */
export function whereSat(seats: readonly Seat[], x: number, z: number, reach: number): boolean {
  return seats.some((s) => {
    const { cx, cz } = nearestOn(s, x, z), d = Math.hypot(x - cx, z - cz);
    const from = s.ground ? s.sit - SEAT.ground.foot - SEAT.body.feet : 0;
    const to = s.sit + (s.ground ? SEAT.ground.further + SEAT.body.back : SEAT.body.legs);
    return d > from - reach && d < to + reach;
  });
}

/** Whether `seat` is a chair with a high back (the chessboards' in the shop, the library and the Homestead): what he
 *  carries isn't drawn while he sits there (from the owner: "for high back chair weapons would just disappear"). Hung on
 *  his back it went through the chair's, a wand stuck up over his shoulder behind it. */
export const highBacked = (seat: Seat): boolean => seat.entry?.rail !== undefined;

/** Whether a body sat on `seat` needs both hands there, so what he holds is hung on his back first: at a board, a card
 *  table, the spinet or in a bed, and on any seat of the tavern, where a mug is served (`room`: the room he's in).
 *  Anywhere else he keeps a one-hander alone (`entities/models/sit.ts` and the heroes'), and puts by what's long
 *  (`Stowed.long`) and two things together. */
export const handsNeeded = (seat: Seat, room: string | null): boolean =>
  room === 'tavern' || !!seat.entry || !!seat.piano || !!seat.bed;

/** Whether `seat` has room for one body alone: a stool, a stone, an armchair. */
const seatsOne = (seat: Seat): boolean => Math.hypot(seat.bx - seat.ax, seat.bz - seat.az) < 0.1;

/** how far inside a seat's circle, wider than the seat, a thing's foot may stand (m) */
const LEANS_INTO = 0.02;

/** Whether what a body about to sit on `seat` stands beside him, at (`x`, `z`) on the floor, leans on the seat: a bed, an
 *  armchair's arm, or a log or a bench that runs on that far. A stool or a stone doesn't, nor a chair drawn to a table. */
export function leansOn(seat: Seat, x: number, z: number): boolean {
  if (seat.ground || seat.entry || seat.piano || seat.stool) return false;
  const long = Math.hypot(seat.bx - seat.ax, seat.bz - seat.az);
  if (seat.bed || (seat.faces && seatsOne(seat))) return true;
  if (seatsOne(seat)) return false;
  // (a log's thick end stood out past his heels, and a bow's lower limb 24 cm into it)
  if (seat.circles.some((circle) => Math.hypot(x - circle.x, z - circle.z) < circle.r - LEANS_INTO)) return false;
  const along = ((x - seat.ax) * (seat.bx - seat.ax) + (z - seat.az) * (seat.bz - seat.az)) / long;
  return along > 0 && along < long;
}

/** The seat nearest (`x`, `z`), within `reach` (m), or none. */
export function seatNear(seats: readonly Seat[], x: number, z: number, reach: number): Seat | null {
  let near: Seat | null = null, least = reach;
  for (const seat of seats) {
    const { cx, cz } = nearestOn(seat, x, z), away = Math.hypot(x - cx, z - cz);
    if (away < least) [near, least] = [seat, away];
  }
  return near;
}

/** Whether a hero of `radius` stands clear at (`x`, `z`) of every prop but the seat, and of the wall. */
export function floorFree(s: Seat, x: number, z: number, radius: number): boolean {
  if (G.arena.wall.roomOut(x, z, radius) <= 0) return false;
  // (nor in a wall between two rooms: a rider's bed against the gallery's wall was offered from the gallery, and he went
  // to stand inside it)
  if (G.arena.room && !G.arena.wall.standsIn(x, z, radius, WALL_GIVES)) return false;
  return G.arena.obstacles.every((o) => (o.aloft !== undefined && o.aloft !== standsAloft())
    || s.circles.includes(o) || o.prop?.broken || Math.hypot(x - o.x, z - o.z) >= o.r + radius);
}
