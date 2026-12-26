// The ward's trodden earth: one sheet of it tinted by what happens on it (paler where its folk walk their rounds, dark by
// the water, black by the forge, green at the walls' feet), the ruts a cart's wheels pressed, hooves' and boots' prints, and
// what's dropped on it: straw by the horses, chips by the wood, clinker by the forge, stones along the ways' edges.
import { valueNoise3 } from '../../core/patterns';
import { CASTLE_FOLK, CASTLE_HANDS, PLACES, SAND_R, WARD, type WardSpot } from '../../data/castle';
import { Attribute, Bezier2Curve3, Geometry, Vec3, type Node } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid } from './eased';
import type { CastleMats } from './mats';
import { put } from './wallwork';

type Tint = readonly [number, number, number];
/** Whether a spot is paved or sanded over. */
type Covered = (x: number, z: number) => boolean;

const UP = new Vec3(0, 1, 0);
/** the sheet's cell (m) */
const CELL = 0.4;
/** how much ground one tile of the earth's picture covers (m) */
export const TILE = 2;
/** where it's wet: by the well, the trough and its puddle, where the smith quenches and where the kitchen throws its water */
const WET = [[-5.6, 3.4, 3.1], [13.3, -6.3, 1.7], [-14.5, -1.6, 1.0], [13.7, 11.2, 1.3], [16.6, 9.0, 1.0]] as const;
/** where it's black: the forge and its coal, the watch-fire's ring, the kitchen's fire */
const SOOTY = [[-16.2, -5.4, 2.7], [-17.8, -7.2, 1.9], [0, -7.6, 5.4], [12.4, 9.4, 1.5]] as const;
/** the cook's table, from end to end: nothing green under it nor where he stands to it */
const TABLE: readonly [WardSpot, WardSpot] = [[14.8, 9.05], [14.8, 10.55]];
/** the cart's way in, from the road to where the wagon stands, and the hay's to the stable: from, by way of, to */
const DRIVEN: readonly (readonly [WardSpot, WardSpot, WardSpot])[] = [
  [[-1.5, 1.5], [-5.2, 0], [-9.1, -4.5]], [[1.6, -2.6], [6.6, -3.4], [11.6, -5.4]],
];
/** half the way between a cart's wheels (m) */
const GAUGE = 0.8;
/** across a rut: how far out, how high, and how light against the earth there: its lips pressed up, its bottom dark */
const RUT = [[-0.21, 0.003, 1], [-0.12, 0.022, 1.16], [-0.062, 0.005, 0.5], [0.062, 0.005, 0.46], [0.12, 0.02, 1.13], [0.21, 0.003, 1]] as const;

/** What's laid with a colour of its own at every corner. */
class Tinted {
  private readonly laid = new Laid();
  private readonly colours: number[] = [];

  corner(at: Vec3, tint: Tint, way = UP, metres = TILE): number {
    this.colours.push(...tint);
    return this.laid.corner(at, way, at.x / metres, -at.z / metres);
  }

  quad(a: number, b: number, c: number, d: number, out = UP): void { this.laid.quad(a, b, c, d, out); }

  triangle(a: number, b: number, c: number, out = UP): void { this.laid.triangle(a, b, c, out); }

  geometry(): Geometry {
    const made = this.laid.geometry();
    made.setAttribute('color', new Attribute(new Float32Array(this.colours), 3));
    return made;
  }
}

/** The legs of every round walked in the ward, from a stop to the next. */
function trodden(): [WardSpot, WardSpot][] {
  const legs: [WardSpot, WardSpot][] = [];
  for (const { round } of [...CASTLE_FOLK, ...CASTLE_HANDS]) {
    round.forEach(({ at }, k) => {
      const next = round[(k + 1) % round.length].at;
      if (round.length > 1 && Math.hypot(next[0] - at[0], next[1] - at[1]) > 1) legs.push([at, next]);
    });
  }
  // (and the ways everyone takes: from the arch's cobbles to the sand, from the fire to the smithy, the stable and the mews)
  legs.push([[-12.4, 5.2], [-11.6, 7]], [[-3.6, -6.6], [-12.6, -3.8]], [[3.8, -6.2], [11.4, -3.4]], [[3.6, -9.2], [10.4, -11.4]], [[1.8, 9.8], [9.6, 13.2]]);
  return legs;
}

const LEGS = trodden();

/** How far (x, z) is from the leg between two spots (m). */
function legAway(x: number, z: number, [[ax, az], [bx, bz]]: readonly [WardSpot, WardSpot]): number {
  const [dx, dz] = [bx - ax, bz - az];
  const share = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * share, z - az - dz * share);
}

/** what's roofed over or matted, where nothing grows: x and z from and to (m) */
export const COVERED = [[-19, -13.4, -8.6, 0.6], [10.4, 19, -7.2, 5.0], [13.0, 17.4, -17.2, -13.9], [-13.2, -9.2, -14.4, -11.4], [13, 18, 12, 18]] as const;

/** How green the ward's floor is at a spot, 0 to 1: turf in ragged islands, away from where its folk walk and work. */
export function turfAt(x: number, z: number): number {
  if (COVERED.some(([x0, x1, z0, z1]) => x > x0 - 0.5 && x < x1 + 0.5 && z > z0 - 0.5 && z < z1 + 0.5)) return 0;
  const away = LEGS.reduce((least, leg) => Math.min(least, legAway(x, z, leg)), Infinity);
  const hot = SOOTY.reduce((least, [sx, sz, r]) => Math.min(least, Math.hypot(x - sx, z - sz) - r), Infinity);
  const patch = valueNoise3(x * 0.3, 9.2, z * 0.3, 11) * 0.7 + valueNoise3(x * 1.1, 4.4, z * 1.1, 12) * 0.3;
  return eased((patch - 0.42) * 5) * eased((away - 0.75) / 0.9) * eased(hot / 1.2 + 0.4) * eased((legAway(x, z, TABLE) - 0.5) / 0.6);
}

const eased = (share: number): number => { const at = Math.min(1, Math.max(0, share)); return at * at * (3 - 2 * at); };

/** The earth's colour at a spot, by what's done there. */
function tintOf(legs: readonly (readonly [WardSpot, WardSpot])[], covered: Covered): (x: number, z: number) => Tint {
  return (x, z) => {
    const [broad, near, fine] = [valueNoise3(x * 0.23, 3.1, z * 0.23, 5), valueNoise3(x * 0.95, 7.7, z * 0.95, 6), valueNoise3(x * 2.6, 1.3, z * 2.6, 7)];
    const ragged = (near - 0.5) * 0.7 + (fine - 0.5) * 0.3;
    let value = 0.62 + 0.26 * (broad - 0.5) + 0.2 * (near - 0.5) + 0.12 * (fine - 0.5);
    const worn = legs.reduce((most, leg) => Math.max(most, 1 - (legAway(x, z, leg) + ragged) / 0.95), 0);
    value += 0.26 * eased(worn);
    const turf = turfAt(x, z);
    const beside = [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].some(([dx, dz]) => covered(x + dx, z + dz));
    if (beside) value *= 0.84;
    const within = (spots: readonly (readonly [number, number, number])[]): number => (
      spots.reduce((most, [sx, sz, r]) => Math.max(most, eased((1 - (Math.hypot(x - sx, z - sz) + ragged) / r) * 2.2)), 0)
    );
    const [wet, soot] = [within(WET), within(SOOTY)];
    value *= (1 - 0.4 * wet) * (1 - 0.42 * soot);
    // (nor does anything green over under a roof)
    const roofed = COVERED.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1) ? 0 : 1;
    // (green only where the blades close over it: as green under the thin of it, it read as paint)
    const foot = Math.max(turf ** 1.8, roofed * eased(1 - (WARD.half - Math.max(Math.abs(x), Math.abs(z)) + ragged * 1.4) / 1.9)) * (1 - soot);
    // (the walls' feet green over, and soot is greyer than earth)
    return [value * (1 - 0.47 * foot), value * (0.99 - 0.2 * foot), value * (0.95 - 0.47 * foot + 0.1 * soot)];
  };
}

/** The sheet itself, left out where paving covers it whole. */
function sheet(tint: (x: number, z: number) => Tint, covered: Covered): Geometry {
  const laid = new Tinted();
  const count = Math.ceil((WARD.half * 2 + 0.4) / CELL);
  const at = (k: number): number => (k / count - 0.5) * (WARD.half * 2 + 0.4);
  const corners = Array.from({ length: (count + 1) ** 2 }, (_, k) => {
    const [x, z] = [at(k % (count + 1)), at(Math.floor(k / (count + 1)))];
    return laid.corner(new Vec3(x, 0, z), tint(x, z));
  });
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if ([[0, 0], [1, 0], [1, 1], [0, 1]].every(([right, down]) => covered(at(column + right), at(row + down)))) continue;
      const first = row * (count + 1) + column;
      laid.quad(corners[first], corners[first + 1], corners[first + count + 2], corners[first + count + 1]);
    }
  }
  return laid.geometry();
}

const darker = (tint: Tint, by: number): Tint => [Math.min(1, tint[0] * by), Math.min(1, tint[1] * by), Math.min(1, tint[2] * by)];

/** A wheel's rut along `line`, `side` of its middle, gone where the ground's hard. */
function rut(laid: Tinted, line: Bezier2Curve3, side: number, tint: (x: number, z: number) => Tint, covered: Covered): void {
  const steps = Math.round(line.getLength() / 0.24);
  let last: number[] | null = null;
  for (let k = 0; k <= steps; k++) {
    const ahead = line.getTangentAt(k / steps), at = line.getPointAt(k / steps);
    const beside = new Vec3(-ahead.z, 0, ahead.x);
    at.addScaledVector(beside, side * GAUGE + 0.025 * Math.sin(k * 0.8 + side));
    const deep = Math.min(1, Math.max(0, 0.72 + 0.6 * Math.sin(k * 0.29 + side * 1.4))) * Math.min(1, k / 3, (steps - k) / 3);
    const wide = 0.9 + 0.22 * Math.sin(k * 0.53 + side * 2);
    const row = RUT.map(([out, high, light]) => {
      const spot = at.clone().addScaledVector(beside, out * wide).setY(0.003 + (high - 0.003) * deep);
      return laid.corner(spot, darker(tint(spot.x, spot.z), 1 + (light - 1) * deep));
    });
    if (last && !covered(at.x, at.z)) for (let c = 1; c < row.length; c++) laid.quad(last[c - 1], last[c], row[c], row[c - 1]);
    last = row;
  }
}

/** Whether a mark at a spot is clear (m) of every one made before it, which it then joins: two in one plane flicker. */
function clearMarks(): (mark: readonly WardSpot[], clear: number) => boolean {
  const made: WardSpot[] = [];
  return (mark, clear) => {
    if (mark.some(([x, z]) => made.some(([mx, mz]) => Math.hypot(x - mx, z - mz) < clear))) return false;
    made.push(...mark);
    return true;
  };
}

/** A shoe's or a sole's print at (x, z) facing `turn`: a strip round an arc, or an oval dark in its middle and the earth's
 *  own `tint` at its rim (dark to a hard rim, it read as a stain). */
function print(laid: Tinted, x: number, z: number, turn: number, tint: Tint, hoof: boolean, y = 0.0045): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const spot = (across: number, along: number, by = 0.5): number => (
    laid.corner(new Vec3(x + across * c + along * s, y, z - across * s + along * c), darker(tint, by))
  );
  if (hoof) {
    let last: [number, number] | null = null;
    for (let k = 0; k <= 9; k++) {
      const angle = -0.7 + (k / 9) * (Math.PI + 1.4);
      const pair: [number, number] = [spot(Math.cos(angle) * 0.038, Math.sin(angle) * 0.046), spot(Math.cos(angle) * 0.064, Math.sin(angle) * 0.075)];
      if (last) laid.quad(last[0], last[1], pair[1], pair[0]);
      last = pair;
    }
    return;
  }
  for (const [middle, wide, long] of [[0.045, 0.043, 0.085], [-0.1, 0.034, 0.038]]) {
    const heart = spot(0, middle, 0.56);
    const round = Array.from({ length: 10 }, (_, k) => spot(Math.cos((k / 10) * TAU) * wide * 1.15, middle + Math.sin((k / 10) * TAU) * long * 1.15, 1));
    for (let k = 0; k < 10; k++) laid.triangle(heart, round[k], round[(k + 1) % 10]);
  }
}

/** Where they rode and walked: hooves along the way to the stable, soles along the folk's rounds. */
function prints(laid: Tinted, legs: readonly (readonly [WardSpot, WardSpot])[], tint: (x: number, z: number) => Tint, covered: Covered): void {
  const rng = mulberry(607);
  const clear = clearMarks();
  const mark = (x: number, z: number, turn: number, hoof: boolean): void => {
    if (!covered(x, z) && clear([[x, z]], hoof ? 0.17 : 0.27)) print(laid, x, z, turn, tint(x, z), hoof);
  };
  for (const [from, by, to] of DRIVEN) {
    const line = new Bezier2Curve3(new Vec3(from[0], 0, from[1]), new Vec3(by[0], 0, by[1]), new Vec3(to[0], 0, to[1]));
    const strides = Math.round(line.getLength() / 0.34);
    for (let k = 1; k < strides; k++) {
      const at = line.getPointAt(k / strides), ahead = line.getTangentAt(k / strides);
      const off = (k % 2 ? 0.17 : -0.17) + (rng() - 0.5) * 0.14;
      mark(at.x - ahead.z * off, at.z + ahead.x * off, Math.atan2(ahead.x, ahead.z) + (rng() - 0.5) * 0.4, true);
    }
  }
  for (const [[ax, az], [bx, bz]] of legs) {
    const long = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    for (let k = 1; k * 0.4 < long; k++) {
      if (rng() < 0.4) continue;
      const off = (k % 2 ? 0.1 : -0.1) + (rng() - 0.5) * 0.3;
      mark(ax + dx * k * 0.4 - dz * off, az + dz * k * 0.4 + dx * off, Math.atan2(dx, dz) + (rng() - 0.5) * 0.3, false);
    }
  }
}

/** the recruits' sand: how much of it one tile of its picture covers (m), and its tint, which leaves room for a lighter lip */
export const SAND_TILE = 3;
const SAND_TINT: Tint = [0.86, 0.86, 0.86];

/** The sand's tint at a spot: damp where it's shaded and by its kerb, pale and dry where it's kicked over most. */
export function sandTint(x: number, z: number): Tint {
  const out = Math.hypot(x - PLACES.sand[0], z - PLACES.sand[1]) / SAND_R;
  const [broad, near] = [valueNoise3(x * 0.45, 3.3, z * 0.45, 61), valueNoise3(x * 1.1, 8.1, z * 1.1, 62)];
  const damp = Math.min(1, Math.max(0, (out - 0.72) * 2.1 + (broad - 0.52) * 2.2)), light = 1.02 + 0.2 * (near - 0.5) - 0.3 * damp;
  return [SAND_TINT[0] * light, SAND_TINT[1] * light * (1 - 0.05 * damp), SAND_TINT[2] * light * (1 - 0.12 * damp)];
}

/** The recruits' sand scuffed: where a foot slid round, and where one stood. */
function scuffed(laid: Tinted): void {
  const rng = mulberry(4021);
  const clear = clearMarks();
  const [sx, sz] = PLACES.sand;
  const spot = (): [number, number] => {
    const [angle, out] = [rng() * TAU, Math.sqrt(rng()) * (SAND_R - 0.4)];
    return [sx + Math.cos(angle) * out, sz + Math.sin(angle) * out];
  };
  for (let k = 0; k < 40; k++) {
    const [x, z] = spot();
    const [r, from, arc] = [0.3 + rng() * 0.6, rng() * TAU, 0.35 + rng() * 0.75];
    const deep = 0.35 + rng() * 0.65;
    const along = [0, 0.2, 0.4, 0.6, 0.8, 1].map((share): WardSpot => [x + Math.cos(from + arc * share) * r, z + Math.sin(from + arc * share) * r]);
    if (!clear(along, 0.21)) continue;
    let last: number[] | null = null;
    for (let step = 0; step <= 7; step++) {
      // (faint, deepest in its middle, and what the boot pushed out heaped along its outer side)
      const share = step / 7, press = deep * Math.sin(Math.PI * share) ** 0.7;
      const [angle, wide] = [from + arc * share, 0.02 + 0.035 * Math.sin(Math.PI * Math.min(1, share * 1.25))];
      const across = [[-wide - 0.07, 0, 0], [-wide * 0.5, 0, -0.5], [wide * 0.6, 0, -0.42], [wide + 0.025, 0.009, 0.15], [wide + 0.1, 0, 0]] as const;
      const row = across.map(([off, high, light]) => {
        const at = new Vec3(x + Math.cos(angle) * (r + off), 0.0185 + high * press, z + Math.sin(angle) * (r + off));
        return laid.corner(at, darker(sandTint(at.x, at.z), 1 + light * press), UP, SAND_TILE);
      });
      if (last) for (let c = 1; c < row.length; c++) laid.quad(last[c - 1], last[c], row[c], row[c - 1]);
      last = row;
    }
  }
}

/** what's dropped about the ward: how many of it, the box it's in (x, z from and to), the colours it comes in, and how long
 *  and wide a piece is (m) */
interface Dropped { count: number; box: readonly [number, number, number, number]; colours: readonly Tint[]; long: number; wide: number }
const STRAWS: readonly Tint[] = [[0.62, 0.45, 0.17], [0.72, 0.56, 0.25], [0.5, 0.35, 0.12]];
const CHIPS: readonly Tint[] = [[0.6, 0.37, 0.17], [0.7, 0.47, 0.25], [0.42, 0.24, 0.1]];
const LITTER: readonly Dropped[] = [
  { count: 330, box: [10.2, 13.2, -7.2, 7.4], colours: STRAWS, long: 0.17, wide: 0.007 },
  { count: 120, box: [11.2, 15, 5.2, 7.2], colours: STRAWS, long: 0.19, wide: 0.008 },
  { count: 90, box: [10.6, 14.6, -14.6, -10.6], colours: STRAWS, long: 0.14, wide: 0.007 },
  { count: 60, box: [-10.6, -6.4, -5.8, -2], colours: STRAWS, long: 0.15, wide: 0.007 },
  { count: 120, box: [1.8, 4.6, -11.2, -8.6], colours: CHIPS, long: 0.06, wide: 0.022 },
  { count: 110, box: [-8.2, -5.2, 13.8, 15.8], colours: CHIPS, long: 0.05, wide: 0.013 },
];

/** Straw and chips, each a sliver lying as it fell, one end a little up. */
function litter(laid: Tinted, covered: Covered): void {
  const rng = mulberry(919);
  for (const { count, box: [x0, x1, z0, z1], colours, long, wide } of LITTER) {
    for (let k = 0; k < count; k++) {
      // (thickest in the middle of where it's dropped)
      const [x, z] = [x0 + (x1 - x0) * (rng() + rng()) / 2, z0 + (z1 - z0) * rng()];
      const [turn, size, up] = [rng() * TAU, 0.6 + rng() * 0.7, covered(x, z) ? 0.024 : 0.008];
      const [ax, az] = [Math.cos(turn) * long * size / 2, Math.sin(turn) * long * size / 2];
      const [wx, wz] = [-Math.sin(turn) * wide * size / 2, Math.cos(turn) * wide * size / 2];
      const [tint, lift] = [darker(colours[k % colours.length], 0.8 + rng() * 0.4), rng() * 0.012];
      const corner = (end: number, side: number): number => laid.corner(new Vec3(x + ax * end + wx * side, up + (end > 0 ? lift : 0), z + az * end + wz * side), tint);
      laid.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1));
    }
  }
}

const STONES: readonly Tint[] = [[0.19, 0.175, 0.15], [0.24, 0.22, 0.19], [0.13, 0.125, 0.115], [0.21, 0.17, 0.12]], CLINKER: readonly Tint[] = [[0.03, 0.03,
  0.035], [0.06, 0.05, 0.05]];

/** A stone half in the ground: a rough ring of sides and a top broken out of level. */
function stone(laid: Tinted, x: number, z: number, r: number, tint: Tint, rng: () => number): void {
  const sides = 5, turn = rng() * TAU, long = 0.7 + rng() * 0.6;
  const at = (k: number, out: number, y: number): Vec3 => {
    const angle = turn + (k / sides) * TAU;
    return new Vec3(x + Math.cos(angle) * r * out * long, y, z + Math.sin(angle) * r * out);
  };
  const [high, lean] = [r * (0.45 + rng() * 0.35), (rng() - 0.5) * 0.5];
  const heights = Array.from({ length: sides }, (_, k) => high * (0.8 + Math.sin(k * 2.1 + turn) * lean * 0.5));
  const top = heights.map((y, k) => laid.corner(at(k, 0.62, y), darker(tint, 1.12)));
  for (let k = 1; k < sides - 1; k++) laid.triangle(top[0], top[k], top[k + 1]);
  for (let k = 0; k < sides; k++) {
    const next = (k + 1) % sides;
    const way = at(k + 0.5, 1, 0).sub(new Vec3(x, 0, z)).normalize().setY(0.6).normalize();
    const ring = [at(k, 1, -0.004), at(next, 1, -0.004), at(next, 0.62, heights[next]), at(k, 0.62, heights[k])].map((spot) => laid.corner(spot, tint, way));
    laid.quad(ring[0], ring[1], ring[2], ring[3], way);
  }
}

/** Stones kicked out along the ways' edges and lying at the walls' feet, and what the forge's fire left. */
function stones(laid: Tinted, covered: Covered): void {
  const rng = mulberry(337);
  const reach = WARD.half - 0.3;
  let left = 900;
  for (let tries = 0; tries < 16000 && left; tries++) {
    const [x, z] = [(rng() * 2 - 1) * reach, (rng() * 2 - 1) * reach];
    if (covered(x, z)) continue;
    const angle = rng() * TAU;
    const edge = covered(x + Math.cos(angle) * 0.45, z + Math.sin(angle) * 0.45);
    const foot = reach - Math.max(Math.abs(x), Math.abs(z)) < 0.7;
    if (!edge && !foot && rng() > 0.12) continue;
    left--;
    stone(laid, x, z, 0.009 + rng() ** 4 * 0.05, darker(STONES[left % STONES.length], 0.8 + rng() * 0.4), rng);
  }
  const [fx, fz] = PLACES.forge;
  for (let k = 0; k < 70; k++) {
    const [out, angle] = [0.9 + rng() * 1.7, (rng() - 0.5) * 2.6];
    const [x, z] = [fx + Math.cos(angle) * out, fz + Math.sin(angle) * out];
    stone(laid, x, z, 0.012 + rng() * 0.022, CLINKER[k % 2], rng);
  }
}

/** The ward's earth, all of it. */
export function earthworks(parent: Node, mats: CastleMats, covered: Covered): void {
  const tint = tintOf(LEGS, covered);
  const pressed = new Tinted(), dropped = new Tinted(), sand = new Tinted();
  for (const [from, by, to] of DRIVEN) {
    const line = new Bezier2Curve3(new Vec3(from[0], 0, from[1]), new Vec3(by[0], 0, by[1]), new Vec3(to[0], 0, to[1]));
    for (const side of [-1, 1]) rut(pressed, line, side, tint, covered);
  }
  prints(pressed, LEGS, tint, covered);
  scuffed(sand);
  litter(dropped, covered);
  stones(dropped, covered);
  const laid = [
    [sheet(tint, covered), mats.ground], [pressed.geometry(), mats.ground], [dropped.geometry(), mats.litter], [sand.geometry(), mats.sand],
  ] as const;
  for (const [geometry, material] of laid) {
    put(parent, geometry, material, 0, 0, 0).castShadow = false;
  }
}
