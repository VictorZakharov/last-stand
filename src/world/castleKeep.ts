// The castle's keep (world/castleLayout.ts lays the rest): a tower of stone 20 m square and 32 high whose ground floor
// is a hall the hero walks into, lit by daylight alone. Its walls 2 m thick, their courses on both faces, the inner
// face's corners bonded as the outer's; a door 3 m wide and 4.5 high in its front, under a lintel through the wall's
// thickness, and a window in each bay of each face but the door's, their sills, reveals and lintels of whole stones
// so no core shows in an opening; a floor of flags, and over it a vault of nine bays on four columns
// (world/castleVault.ts), crowning under 8 m, the rest of the keep solid over it. What's over the hall (`top`) is
// left out from above while he's in it, as a house's ceiling is.
import { CASTLE } from '../data/houses/castle';
import type { Obstacle } from '../types';
import type { Core, Placed } from './castleLayout';

/** the hall: its walls' thickness, its height (to the ceiling's boards), its door and its windows (m: how wide and
 *  high, a window's sill above the floor, how far each stands from its face's middle) */
export const HALL = {
  wall: 2, high: 8,
  door: { wide: 3, high: 4.5 },
  window: { wide: 1.7, sill: 2, high: 3.2, from: 16 / 3 },
  /** the floor's flags' top */
  floor: 0.02,
};
/** the hall's inner half (m): its walls' inner faces */
export const HALL_HALF = CASTLE.keep.half - HALL.wall;

/** What a keep's laying is given (the castle's own: castleLayout.ts' measures and its helpers). */
export interface KeepKit {
  stones: Placed[];
  cores: Core[];
  solid: Obstacle[];
  course: number;
  depth: number;
  proud: number;
  joint: number;
  /** how far the course at `y` stands out of the outer face (its plinth and corbel) */
  outAt: (y: number, high: number) => number;
  /** a run of courses, as castleLayout's `run` (its last stone's end flush with `length` where `fit`) */
  run: (x0: number, z0: number, dx: number, dz: number, nx: number, nz: number, length: number, y: number,
    offset: number, fit?: boolean, out?: number) => void;
  row: (x0: number, z0: number, x1: number, z1: number, r: number, h: number) => void;
  pave: (x: number, z: number, wide: number, deep: number, y: number, keep?: (x: number, z: number) => boolean) => void;
  shade: () => number;
  warmth: () => number;
  /** the kinds of the door's lintel and a window's (its sill too) */
  lintels: { door: number; window: number };
  /** the plinth's reach out of the face at its foot (m) */
  plinthOut: number;
}

/** An opening in a face: where along it (from its middle), how wide, from and to what height, and how much wider
 *  each side it opens into the hall than out of the wall (m: its reveals splayed, to let the light spread). */
interface Opening { at: number; wide: number; low: number; high: number; lintel: number; splay: number }
/** how far a window's and the door's reveals open each side into the hall (m; the door's no further than the
 *  pilasters beside it allow) */
const SPLAY = { window: 0.6, door: 0.2 };

/** The openings in the face toward (nx, nz): the door in the front's middle, a window either side in every face. */
function openingsOf(nz: number, kit: KeepKit): Opening[] {
  const { window, door } = HALL;
  // (one in the middle of each bay's wall, under its wall arch, but where the door is)
  const windows = (nz === -1 ? [-1, 1] : [-1, 0, 1]).map((side) => ({
    at: side * window.from, wide: window.wide, low: window.sill, high: window.sill + window.high,
    lintel: kit.lintels.window, splay: SPLAY.window,
  }));
  return nz === -1
    ? [{ at: 0, wide: door.wide, low: 0, high: door.high, lintel: kit.lintels.door, splay: SPLAY.door }, ...windows]
    : windows;
}

/** The keep's stones, cores and circles, added to the kit's lists. */
export function layKeep(kit: KeepKit): void {
  const keep = CASTLE.keep;
  const { course: COURSE, depth: DEPTH, proud: PROUD } = kit;
  const reveal = DEPTH - PROUD;
  for (const [nx, nz] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) {
    const dx = -nz, dz = nx;
    const openings = openingsOf(nz, kit);
    /** the stretches of a course at `y` from `low` to `high` along its face, its openings' reveals and lintels left
     *  out: each from where to where */
    const stretches = (y: number, low: number, high: number, inside = false): [number, number][] => {
      const cuts = openings.flatMap((o) => {
        const over = lintelOver(o, kit);
        // (a window's sill, the opening's reveals, its lintel)
        const sill = o.low > 0 && y > o.low - COURSE && y < o.low;
        if (sill || (y > o.high && y < o.high + over.high)) return [[o.at - over.long / 2, o.at + over.long / 2]];
        const reach = o.wide / 2 + DEPTH + (inside ? o.splay : 0);
        if (y > o.low && y < o.high) return [[o.at - reach, o.at + reach]];
        return [];
      }).sort((a, b) => a[0] - b[0]);
      const out: [number, number][] = [];
      let from = low;
      for (const [a, b] of cuts) {
        if (a > from) out.push([from, a]);
        from = Math.max(from, b);
      }
      if (from < high) out.push([from, high]);
      return out;
    };
    for (let course = 0; course * COURSE < keep.high; course++) {
      const y = course * COURSE + COURSE / 2;
      // (its corners bonded: a course's stones on two opposite faces run out to the corners, the other two's stop
      // short where those end, and the next course the other way round)
      const out = (course + (nx ? 1 : 0)) % 2 === 0;
      const lift = kit.outAt(y, keep.high);
      const reachOf = (out ? keep.half + PROUD : keep.half - DEPTH + PROUD) + lift;
      const fx = nx * (keep.half + lift), fz = nz * (keep.half + lift);
      const whole: [number, number][] = [[-reachOf, reachOf]];
      for (const [a, b] of y > HALL.high ? whole : stretches(y, -reachOf, reachOf)) {
        kit.run(fx + dx * a, fz + dz * a, dx, dz, nx, nz, b - a, y, 0, true);
      }
      // (the hall's face, its courses up to the ceiling: within its corners where the outer's run out, out to the
      // backs of the stones round the corner where they don't, its end hidden behind them)
      if (y > HALL.high) continue;
      const inner = HALL_HALF + PROUD, reach = out ? HALL_HALF + DEPTH - PROUD : HALL_HALF;
      for (const [a, b] of stretches(y, -reach, reach, true)) {
        kit.run(nx * inner + dx * a, nz * inner + dz * a, dx, dz, -nx, -nz, b - a, y, 0, true);
      }
    }
    for (const o of openings) opening(o, nx, nz, kit);
    // (the hall's wall's core behind its two faces: round its openings)
    const coreAt = keep.half - reveal - (keep.half - HALL.wall + DEPTH - PROUD);
    const middle = (keep.half - reveal + HALL_HALF + DEPTH - PROUD) / 2, span = keep.half * 2 - 2 * reveal;
    const holes = openings.map((o) => {
      const half = o.wide / 2 + PROUD + o.splay * 0.75;
      return [o.at - half, o.at + half, o.low, o.high];
    });
    const box = (a: number, b: number, low: number, high: number): void => {
      if (b - a <= 0 || high - low <= 0) return;
      const along = (a + b) / 2;
      kit.cores.push({ box: [nx * middle + dx * along, (low + high) / 2, nz * middle + dz * along,
        dx ? b - a : coreAt, high - low, dz ? b - a : coreAt] });
    };
    let from = -span / 2;
    for (const [a, b, low, high] of holes.sort((p, q) => p[0] - q[0])) {
      box(from, a, 0, HALL.high);
      box(a, b, 0, low);
      box(a, b, high, HALL.high);
      from = b;
    }
    box(from, span / 2, 0, HALL.high);
    walls(nx, nz, openings, kit);
  }
  // (the floor's flags, the hall's and the door's way through; the solid keep over its ceiling)
  const flag = 0.14;
  kit.pave(0, 0, HALL_HALF * 2, HALL_HALF * 2, HALL.floor - flag + 0.04);
  kit.pave(0, -(keep.half + HALL_HALF) / 2 - 0.25, HALL.door.wide, HALL.wall + 0.5, HALL.floor - flag + 0.04);
  const over = keep.half * 2 - 2 * reveal;
  kit.cores.push({ box: [0, (HALL.high + keep.high) / 2, 0, over, keep.high - HALL.high, over], top: true });
  kit.cores.push({ box: [0, keep.high + 0.1, 0, keep.half * 2, 0.2, keep.half * 2], top: true });
  kit.pave(0, 0, keep.half * 2, keep.half * 2, keep.high + 0.2);
}

/** The stone over an opening: the door's two courses high, a window's one, each as long as the opening and its
 *  reveals and half a stone more on each side. */
function lintelOver(o: Opening, kit: KeepKit): { long: number; high: number } {
  const reveal = kit.depth - kit.proud;
  return { long: o.wide + 2 * reveal + 0.6, high: (o.lintel === kit.lintels.door ? 2 : 1) * kit.course };
}

/** An opening's reveals (dressed stones through the wall's thickness, their faces toward the way through), its sill
 *  (a window's) and its lintel, stones side by side through the thickness so no core shows. */
function opening(o: Opening, nx: number, nz: number, kit: KeepKit): void {
  const keep = CASTLE.keep, COURSE = kit.course;
  const dx = -nz, dz = nx;
  const turn = Math.atan2(nx, nz);
  for (let course = 0; course * COURSE < o.high; course++) {
    const y = course * COURSE + COURSE / 2;
    if (y < o.low) continue;
    const lift = kit.outAt(y, keep.high);
    const thick = HALL.wall + lift + kit.proud;
    for (const side of [-1, 1]) {
      // (from the outer face in, opening by its splay: each reveal's face turned to the way through)
      const length = Math.hypot(thick, o.splay);
      const wx = (-nx * thick + dx * side * o.splay) / length, wz = (-nz * thick + dz * side * o.splay) / length;
      const [fx, fz] = wz * side * dx - wx * side * dz < 0 ? [wz, -wx] : [-wz, wx];
      const along = o.at + side * o.wide / 2;
      const front = keep.half + lift + kit.proud;
      const x0 = nx * front + dx * along - fx * kit.proud, z0 = nz * front + dz * along - fz * kit.proud;
      kit.run(x0, z0, wx, wz, fx, fz, length, y, 0, true);
    }
  }
  const lintel = lintelOver(o, kit);
  /** stones of `kind` side by side through the wall at `y` (their middle) */
  const through = (kind: number, y: number): void => {
    const lift = kit.outAt(y, keep.high);
    const thick = HALL.wall + lift;
    const count = Math.ceil(thick / kit.depth);
    for (let i = 0; i < count; i++) {
      const back = Math.min(kit.depth / 2 - kit.proud + i * kit.depth, thick - kit.depth / 2);
      const middle = keep.half + lift - back;
      // (the last turned to face the hall: a stone's back is left rough, unseen)
      const last = i === count - 1 && count > 1;
      kit.stones.push({ kind, x: nx * middle + dx * o.at, y, z: nz * middle + dz * o.at,
        turn: turn + (last ? Math.PI : 0), shade: kit.shade(), warm: kit.warmth() });
    }
  };
  through(o.lintel, o.high + lintel.high / 2);
  if (o.low > 0) through(o.lintel, o.low - COURSE / 2);
}

/** The circles round the hall's wall toward (nx, nz): a row along it, broken at the door, the door's reveals by small
 *  circles of their own. */
function walls(nx: number, nz: number, openings: Opening[], kit: KeepKit): void {
  const keep = CASTLE.keep, dx = -nz, dz = nx;
  const door = openings.find((o) => o.low === 0);
  // (one row from the plinth's foot to the hall's face)
  const r = (HALL.wall + kit.plinthOut + kit.proud) / 2, at = keep.half + kit.plinthOut + kit.proud - r;
  const ends = door ? [[-at, door.at - door.wide / 2 - r], [door.at + door.wide / 2 + r, at]] : [[-at, at]];
  for (const [a, b] of ends) {
    kit.row(nx * at + dx * a, nz * at + dz * a, nx * at + dx * b, nz * at + dz * b, r, keep.high);
  }
  if (!door) return;
  for (const side of [-1, 1]) {
    const along = door.at + side * (door.wide / 2 + 0.3);
    kit.row(nx * (keep.half + kit.plinthOut) + dx * along, nz * (keep.half + kit.plinthOut) + dz * along,
      nx * HALL_HALF + dx * along, nz * HALL_HALF + dz * along, 0.3, keep.high);
  }
}
