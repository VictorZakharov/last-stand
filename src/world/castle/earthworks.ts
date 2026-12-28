// The ward's trodden earth: a sheet of it on either court, tinted by what happens on it (paler where its folk walk their rounds, dark by
// the water, black by the forge, green at the walls' feet), the ruts a cart's wheels pressed, hooves' and boots' prints, and
// what's dropped on it: straw by the horses, chips by the wood, clinker by the forge, stones along the ways' edges.
import { valueNoise3 } from '../../core/patterns';
import { PLACES, SAND_R, type WardSpot } from '../../data/castle';
import { COURT, fromWalls, inFrame, insideRing, KEEP, RAMP_GATE, STEPS, terraceAt, type Frame } from '../../data/castlePlan';
import { Attribute, Bezier2Curve3, Geometry, Vec3 } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid } from './eased';
import { DELIVERY } from './freightRoute';
import { impress, wheelTracks } from './freightRuts';
import type { CastleMats } from './mats';
import { BAY, PIT } from './unload';
import { eased, floorOf, isBuilt, isCovered, isPaved, LEGS, pavedByOne, SOOTY, turfAt, walkDistance, type Leg } from './wardWays';

type Tint = readonly [number, number, number];
/** Whether a spot is paved, sanded or built over: nothing's laid on it. */
const covered = (x: number, z: number): boolean => isPaved(x, z) || isBuilt(x, z);

const UP = new Vec3(0, 1, 0);
/** the sheets' cell, and the box they're laid over: x and z from and to (m) */
const CELL = 0.4;
const SHEET = [-34.4, 34.4, -56.8, 25.6] as const;
/** how much ground one tile of the earth's picture covers (m) */
export const TILE = 2;
/** where it's wet: by the well, the trough and its puddle, where the smith quenches and where the kitchen throws its water */
const WET: readonly (readonly [number, number, number])[] = [
  [DELIVERY.x, DELIVERY.z - 0.98, 0.84],
  [PLACES.well.x, PLACES.well.z, 3.1], [...inFrame(PLACES.stable, -4.8, 6.4), 1.7], [...inFrame(PLACES.smithy, -2.6, 4.5), 1.0],
  [...inFrame(PLACES.cauldron, 1.8, -1.6), 1.3], [...inFrame(PLACES.oven, 1.6, 1.4), 1.0],
];
/** the carts' ways in: from the gate's road to the ramp's foot and to the stable's hay: from, by way of, to */
const DRIVEN: readonly (readonly [WardSpot, WardSpot, WardSpot])[] = [
  [[5.4, 15.4], [-2, 4.2], [-9.6, 3.4]], [[8, 17.8], [14, 13], inFrame(PLACES.stable, 1.5, 7.4)], [[-24.3, -3.4], [-24.6, -6], [-26.6, -8.4]],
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
    // (what's laid is told how far over the ground it is, not how high)
    return this.laid.corner(at.setY(at.y + floorOf(at.x, at.z)), way, at.x / metres, -at.z / metres);
  }

  quad(a: number, b: number, c: number, d: number, out = UP): void { this.laid.quad(a, b, c, d, out); }

  triangle(a: number, b: number, c: number, out = UP): void { this.laid.triangle(a, b, c, out); }

  geometry(): Geometry {
    const made = this.laid.geometry();
    made.setAttribute('color', new Attribute(new Float32Array(this.colours), 3));
    return made;
  }
}

/** The earth's colour at a spot, by what's done there. */
function earthTint(x: number, z: number): Tint {
  const [broad, near, fine] = [valueNoise3(x * 0.23, 3.1, z * 0.23, 5), valueNoise3(x * 0.95, 7.7, z * 0.95, 6), valueNoise3(x * 2.6, 1.3, z * 2.6, 7)];
  const ragged = (near - 0.5) * 0.7 + (fine - 0.5) * 0.3;
  let value = 0.62 + 0.26 * (broad - 0.5) + 0.2 * (near - 0.5) + 0.12 * (fine - 0.5);
  const away = walkDistance(x, z);
  const worn = Math.max(0, 1 - (away + ragged) / 0.95);
  value += 0.26 * eased(worn);
  const turf = turfAt(x, z, away);
  const beside = [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].some(([dx, dz]) => covered(x + dx, z + dz));
  if (beside) value *= 0.84;
  const within = (spots: readonly (readonly [number, number, number])[]): number => (
    spots.reduce((most, [sx, sz, r]) => Math.max(most, eased((1 - (Math.hypot(x - sx, z - sz) + ragged) / r) * 2.2)), 0)
  );
  const [wet, soot] = [within(WET), within(SOOTY)];
  value *= (1 - 0.4 * wet) * (1 - 0.42 * soot);
  // (nor does anything green over under a roof)
  const roofed = isCovered(x, z) ? 0 : 1;
  // (green only where the blades close over it: as green under the thin of it, it read as paint)
  const foot = Math.max(turf ** 1.8, roofed * eased(1 - (fromWalls(x, z) + ragged * 1.4) / 1.9)) * (1 - soot);
  // (the walls' feet green over, and soot is greyer than earth)
  return [value * (1 - 0.47 * foot), value * (0.99 - 0.2 * foot), value * (0.95 - 0.47 * foot + 0.1 * soot)];
}

/** One court's sheet, left out where paving or a building covers it whole: the upper one's (`up`) runs in under the terrace's
 *  wall from behind, the lower one's from before it. */
function* sheet(tint: (x: number, z: number) => Tint, up: boolean): Generator<void, Geometry> {
  const made = new Laid();
  const colours: number[] = [];
  const [x0, x1, z0, z1] = SHEET;
  const [across, down] = [Math.ceil((x1 - x0) / CELL), Math.ceil((z1 - z0) / CELL)];
  // (where its edge under the terrace is at x: the court's stops at the head of its steps, and runs out to the ramp's)
  const edgeAt = (x: number): number => {
    if (!up) return terraceAt(x) - 0.35;
    if (Math.abs(x - STEPS.x) < STEPS.half + 0.4) return STEPS.head;
    return terraceAt(x) + (x > RAMP_GATE.x - RAMP_GATE.half - 0.3 && x < RAMP_GATE.x + 0.4 ? 0.9 : 0.35);
  };
  const spots = Array.from({ length: (across + 1) * (down + 1) }, (_, k): { x: number; z: number; past: boolean } => {
    const [x, z] = [x0 + (k % (across + 1)) * CELL, z0 + Math.floor(k / (across + 1)) * CELL];
    const edge = edgeAt(x);
    return { x, z: up ? Math.min(z, edge) : Math.max(z, edge), past: up ? z > edge : z < edge };
  });
  const corners = new Map<number, number>();
  const cornerOf = (k: number): number => {
    let corner = corners.get(k);
    if (corner === undefined) {
      const { x, z } = spots[k];
      colours.push(...tint(x, z));
      // (its picture pushed about, or the same marks stand in rows over the open yard)
      const [u, v] = [7.3, 2.6].map((seed) => (valueNoise3(x * 0.17, seed, z * 0.17, 23) - 0.5) * 0.62);
      corner = made.corner(new Vec3(x, up ? COURT : 0, z), UP, x / TILE + u, -z / TILE + v);
      corners.set(k, corner);
    }
    return corner;
  };
  const unseen = ({ x, z }: { x: number; z: number }): boolean => !insideRing(x, z, 0.3)
    || (Math.abs(x - KEEP.x) < KEEP.half && Math.abs(z - KEEP.z) < KEEP.deep);
  for (let row = 0; row < down; row++) {
    if (row % 4 === 0) yield;
    for (let column = 0; column < across; column++) {
      const first = row * (across + 1) + column;
      // Leave whole cells out under the lift. The cut edges run beneath
      // the stone apron, including the two rear counterweight pockets.
      const { x, z } = spots[first];
      if (up && x < BAY.x + PIT.side && x + CELL > BAY.x - PIT.side
        && z < BAY.z + PIT.front && z + CELL > BAY.z - PIT.back) continue;
      const four = [first, first + 1, first + across + 2, first + across + 1];
      if (four.every((k) => spots[k].past) || four.every((k) => unseen(spots[k])) || pavedByOne(four.map((k) => spots[k]))) continue;
      const [a, b, c, d] = four.map(cornerOf);
      made.quad(a, b, c, d, UP);
    }
  }
  const geometry = made.geometry();
  geometry.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  return geometry;
}

const darker = (tint: Tint, by: number): Tint => [Math.min(1, tint[0] * by), Math.min(1, tint[1] * by), Math.min(1, tint[2] * by)];

/** A wheel's rut along `line`, `side` of its middle, gone where the ground's hard. */
function rut(laid: Tinted, line: Bezier2Curve3, side: number, tint: (x: number, z: number) => Tint): void {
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
function prints(laid: Tinted, legs: readonly Leg[], tint: (x: number, z: number) => Tint): void {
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
  const out = Math.hypot(x - PLACES.sand.x, z - PLACES.sand.z) / SAND_R;
  const [broad, near] = [valueNoise3(x * 0.45, 3.3, z * 0.45, 61), valueNoise3(x * 1.1, 8.1, z * 1.1, 62)];
  const damp = Math.min(1, Math.max(0, (out - 0.72) * 2.1 + (broad - 0.52) * 2.2)), light = 1.02 + 0.2 * (near - 0.5) - 0.3 * damp;
  return [SAND_TINT[0] * light, SAND_TINT[1] * light * (1 - 0.05 * damp), SAND_TINT[2] * light * (1 - 0.12 * damp)];
}

/** The recruits' sand scuffed: where a foot slid round, and where one stood. */
function scuffed(laid: Tinted): void {
  const rng = mulberry(4021);
  const clear = clearMarks();
  const { x: sx, z: sz } = PLACES.sand;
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

/** what's dropped about the ward: how many of it, about where and how far from there along x and z, the colours it comes in,
 *  and how long and wide a piece is (m) */
interface Dropped { count: number; frame: Frame; at: readonly [left: number, out: number]; reach: readonly [number, number]; colours: readonly Tint[]; long: number;
  wide: number }
const STRAWS: readonly Tint[] = [[0.62, 0.45, 0.17], [0.72, 0.56, 0.25], [0.5, 0.35, 0.12]];
const CHIPS: readonly Tint[] = [[0.6, 0.37, 0.17], [0.7, 0.47, 0.25], [0.42, 0.24, 0.1]];
const LITTER: readonly Dropped[] = [
  { count: 330, frame: PLACES.stable, at: [0, 6.4], reach: [7, 1.3], colours: STRAWS, long: 0.17, wide: 0.007 },
  { count: 120, frame: PLACES.stable, at: [5.4, 7.2], reach: [1.6, 1.4], colours: STRAWS, long: 0.19, wide: 0.008 },
  { count: 90, frame: PLACES.provisions, at: [0, 0.6], reach: [2, 1.8], colours: STRAWS, long: 0.14, wide: 0.007 },
  { count: 60, frame: PLACES.wagon, at: [0, 0], reach: [2.1, 2], colours: STRAWS, long: 0.15, wide: 0.007 },
  { count: 120, frame: PLACES.fire, at: [3.2, -2], reach: [1.4, 1.3], colours: CHIPS, long: 0.06, wide: 0.022 },
  { count: 110, frame: PLACES.bowyer, at: [0, 0.8], reach: [1.5, 1], colours: CHIPS, long: 0.05, wide: 0.013 },
];

/** Straw and chips, each a sliver lying as it fell, one end a little up. */
function litter(laid: Tinted): void {
  const rng = mulberry(919);
  for (const { count, frame, at: [left, out], reach, colours, long, wide } of LITTER) {
    for (let k = 0; k < count; k++) {
      // (thickest in the middle of where it's dropped)
      const [x, z] = inFrame(frame, left + reach[0] * (rng() + rng() - 1), out + reach[1] * (rng() * 2 - 1));
      const [turn, size, up] = [rng() * TAU, 0.6 + rng() * 0.7, isPaved(x, z) ? 0.024 : 0.008];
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
function* stones(laid: Tinted): Generator<void> {
  const rng = mulberry(337);
  const [x0, x1, z0, z1] = SHEET;
  let left = 1300;
  for (let tries = 0; tries < 34000 && left; tries++) {
    if (tries % 512 === 0) yield;
    const [x, z] = [x0 + rng() * (x1 - x0), z0 + rng() * (z1 - z0)];
    const inside = fromWalls(x, z);
    if (inside < 0.2 || covered(x, z)) continue;
    const angle = rng() * TAU;
    const edge = isPaved(x + Math.cos(angle) * 0.45, z + Math.sin(angle) * 0.45);
    if (!edge && inside > 0.7 && rng() > 0.12) continue;
    left--;
    stone(laid, x, z, 0.009 + rng() ** 4 * 0.05, darker(STONES[left % STONES.length], 0.8 + rng() * 0.4), rng);
  }
  const [fx, fz] = inFrame(PLACES.smithy, -2.4, 3);
  for (let k = 0; k < 70; k++) {
    const [out, angle] = [0.7 + rng() * 1.7, rng() * TAU];
    const [x, z] = [fx + Math.cos(angle) * out, fz + Math.sin(angle) * out];
    stone(laid, x, z, 0.012 + rng() * 0.022, CLINKER[k % 2], rng);
  }
}

/** The same splash patches darken both the soil and its wheel marks. */
export const pressedTracks = () => wheelTracks(WET);

/** The ward's earth, all of it. */
export interface EarthPiece { geometry: Geometry; material: keyof Pick<CastleMats, 'ground' | 'litter' | 'sand'> }
export function* earthworks(): Generator<void, EarthPiece[]> {
  const tint = earthTint;
  const pressed = new Tinted(), dropped = new Tinted(), sand = new Tinted();
  for (const [from, by, to] of DRIVEN) {
    const line = new Bezier2Curve3(new Vec3(from[0], 0, from[1]), new Vec3(by[0], 0, by[1]), new Vec3(to[0], 0, to[1]));
    for (const side of [-1, 1]) rut(pressed, line, side, tint);
  }
  yield;
  // Each lip rises off the same sheet, its normal following the slope
  // where the tyre pushed mud up. The flattened centre stays under the iron.
  for (const strip of pressedTracks()) {
    let last: number[] | undefined;
    for (const [i, mark] of strip.entries()) {
      const section = impress(mark, eased(Math.min(i, strip.length - i - 1) / 2));
      const row = section.map(({ x, y, z, light }, j) => {
        const a = section[Math.max(0, j - 1)], b = section[Math.min(section.length - 1, j + 1)];
        const slope = (a.y - b.y) / Math.hypot(a.x - b.x, a.z - b.z);
        const normal = new Vec3(slope * mark.nx, 1, slope * mark.nz).normalize();
        return pressed.corner(new Vec3(x, y, z), darker(tint(x, z), light), normal);
      });
      if (last) for (let k = 1; k < row.length; k++) pressed.quad(last[k - 1], last[k], row[k], row[k - 1]);
      last = row;
    }
    yield;
  }
  prints(pressed, LEGS, tint);
  yield;
  scuffed(sand);
  yield;
  litter(dropped);
  yield* stones(dropped);
  return [
    { geometry: yield* sheet(tint, false), material: 'ground' },
    { geometry: yield* sheet(tint, true), material: 'ground' },
    { geometry: pressed.geometry(), material: 'ground' },
    { geometry: dropped.geometry(), material: 'litter' },
    { geometry: sand.geometry(), material: 'sand' },
  ];
}
