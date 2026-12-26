// What parts the lower ward from the court over it (data/castlePlan.ts): a low wall buttressed on the side it holds up, the
// broad steps through it under the inner gate, and the carts' ramp along its foot to a gate of its own.
import { alongLine, COURT, inFrame, RAMP, RAMP_GATE, STEP, STEPS, STEPS_FOOT, TERRACE, TERRACE_WALL, terraceAt, type Frame, type Spot,
} from '../../data/castlePlan';
import type { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { cage } from './fittings';
import { board, fine, framed, frieze, SECTIONS, stud, trim, turned } from './joinery';
import type { CastleMats } from './mats';
import { tintedRows, type Row } from './paving';
import { kept, meetBox, type Raising } from './raising';
import { block, put, TEXEL } from './wallwork';
import { shield } from './wares';

const { thick, over } = TERRACE_WALL;
/** how high its coping is over the lower ward (m) */
const TOP = COURT + over;
/** the wall's gaps, x from and to: the inner gate's and the ramp's */
const GAPS: readonly Spot[] = [[RAMP_GATE.x - RAMP_GATE.half - 0.35, RAMP_GATE.x + RAMP_GATE.half + 0.35], [STEPS.x - STEPS.half - 0.65, STEPS.x + STEPS.half + 0.65]];

/** the wall's straight lengths, broken at its corners and its gaps */
function lengths(): [Spot, Spot][] {
  const stops = [...TERRACE.map(([x]) => x), ...GAPS.flat()].sort((a, b) => a - b);
  return stops.slice(1).flatMap((x, k): [Spot, Spot][] => {
    const [from, middle] = [stops[k], (stops[k] + x) / 2];
    return GAPS.some(([a, b]) => middle > a && middle < b) || x - from < 0.05 ? [] : [[[from, terraceAt(from)], [x, terraceAt(x)]]];
  });
}

/** where the ramp climbs along the terrace's foot (x) */
const RAMP_BURIES = [-27, -11.5];
/** the lengths lap at the wall's corners, every other one's stones a hair lower and thinner (m) */
const LAP = 0.004;

/** One length of it: its courses, a string at the court's height, its parapet under a coping, a buttress every few metres. */
function length(raising: Raising, [[ax, az], [bx, bz]]: [Spot, Spot], nth: number): void {
  const { mats } = raising;
  const long = Math.hypot(bx - ax, bz - az);
  // (its frame: +z over the lower ward, +x along it to the east)
  const frame: Frame = { x: (ax + bx) / 2, z: (az + bz) / 2, turn: -Math.atan2(bz - az, bx - ax) };
  const node = kept(raising, 'castle terrace', frame);
  const less = (nth % 2) * LAP;
  block(node, long + 0.12, COURT + 0.06 - less, thick - less, 0, -0.04, 0, mats.wall);
  board(node, long + 0.1, 0.3 - less, thick + 0.18 - less, 0, -0.02, 0, mats.wall, { ease: 0.05, texel: TEXEL });
  trim(node, SECTIONS.cornice, long + 0.06, 0.08, 0.09, 0.15, 0, COURT + 0.06 - less, thick / 2 - less, mats.trim);
  block(node, long + 0.08, over - 0.12, thick - 0.36 - less, 0, COURT, 0.06, mats.wall);
  board(node, long + 0.1, 0.13 - less, thick - 0.2 - less, 0, TOP - 0.13 + less / 2, 0.06, mats.trim, { ease: 0.03, texel: TEXEL });
  const bays = Math.max(1, Math.round(long / 3.4));
  for (let k = 0; k < bays; k++) {
    const x = ((k + 0.5) / bays - 0.5) * long;
    // (none in the ramp's way, which would bury it to its cap)
    const [bayX] = inFrame(frame, x, 0);
    if (bayX > RAMP_BURIES[0] && bayX < RAMP_BURIES[1]) continue;
    board(node, 0.62, COURT - 0.1, 0.3, x, 0, thick / 2 + 0.1, mats.trim, { ease: 0.04, texel: TEXEL });
    board(node, 0.7, 0.13, 0.38, x, COURT - 0.105, thick / 2 + 0.1, mats.trim, { ease: 0.05, texel: TEXEL });
    board(node, 0.5, over + 0.02, thick - 0.1, x, COURT - 0.03, 0.056, mats.trim, { ease: 0.03, texel: TEXEL });
    board(node, 0.6, 0.12, thick + 0.02, x, TOP - 0.02, 0.05, mats.trim, { ease: 0.045, texel: TEXEL });
  }
  meetBox(raising, frame, 'castle terrace', { x: [-long / 2 - 0.05, long / 2 + 0.05], y: [0, TOP], z: [-thick / 2, thick / 2 + 0.05] }, { aloft: false });
}

/** A gate's pier at the frame's middle, its foot at y = 0: stepped courses under a moulded cap, a shield on its face, and what
 *  stands on it: a ball on a gilt cup. */
function pier(node: Node, mats: CastleMats, wide: number, high: number): void {
  board(node, wide + 0.18, 0.42, wide + 0.18, 0, -0.02, 0, mats.trim, { ease: 0.05, texel: TEXEL });
  board(node, wide, high - 0.4, wide, 0, 0.4, 0, mats.wall, { ease: 0.03, texel: TEXEL });
  for (let side = 0; side < 4; side++) {
    const face = framed(node, 0, 0, 0, (side * Math.PI) / 2);
    // (those of its sides a hair in and under the others', which run on over their ends)
    const under = side % 2 ? 0.004 : 0;
    trim(face, SECTIONS.cornice, wide + (under ? 0 : 0.16), 0.08, 0.08, 0.14, 0, high - 0.02 - under, wide / 2 - under, mats.trim);
    frieze(face, mats, 'braid', wide + 0.014, 0.13, 0, high - 0.16, wide / 2 + 0.008, { material: mats.carvedStone });
  }
  board(node, wide + 0.24, 0.14, wide + 0.24, 0, high, 0, mats.trim, { ease: 0.045, texel: TEXEL });
  board(node, wide - 0.02, 0.12, wide - 0.02, 0, high + 0.14, 0, mats.trim, { ease: 0.05, texel: TEXEL });
  turned(node, 'finial', wide * 0.27, 0.34, 0, high + 0.25, 0, mats.trim, 12);
  put(node, shapes.sphere(wide * 0.3, 16, 11), mats.trim, 0, high + 0.6 + wide * 0.18, 0);
}

/** A gate's leaf hung at the frame's middle and running to +x, `long` and `high`: framed planks, its head swept up to its post. */
function leaf(node: Node, mats: CastleMats, long: number, high: number): void {
  const planks = Math.round(long / 0.21);
  for (let k = 0; k < planks; k++) {
    const share = (k + 0.5) / planks;
    board(node, long / planks - 0.01, high * (0.86 + 0.14 * (1 - share) ** 2) - 0.08, 0.045, share * long, 0.08, 0, mats.planks, { ease: 0.01 });
  }
  for (const y of [0.24, high * 0.62]) {
    board(node, long, 0.13, 0.05, long / 2, y, -0.045, mats.timber, { ease: 0.01 });
    fine(board(node, long * 0.7, 0.07, 0.014, long * 0.36, y + 0.03, 0.03, mats.iron, { ease: 0.004 }));
    for (let k = 0; k < 4; k++) stud(node, long * (0.1 + k * 0.18), y + 0.065, 0.039, 0.016, mats.iron);
  }
  board(node, 0.13, high + 0.02, 0.1, 0.02, 0.05, 0, mats.timber, { ease: 0.014 });
}

/** The steps up to the court, a cheek each side of them, and the piers of the inner gate with its leaves stood open. */
function steps(raising: Raising): void {
  const { mats } = raising;
  const { x, half, head, going, risers } = STEPS;
  const frame: Frame = { x, z: head, turn: 0 };
  const node = kept(raising, 'castle steps', frame);
  for (let k = 1; k < risers; k++) {
    const y = COURT - k * STEP.rise;
    // (each a row of long stones, their joints dealt so none runs on)
    const stones = 4 + (k % 2);
    for (let nth = 0; nth < stones; nth++) {
      const wide = (half * 2) / stones;
      board(node, wide - 0.006, STEP.rise + 0.02, going + 0.05, (nth + 0.5) * wide - half, y - STEP.rise - 0.02 - (nth % 2) * 0.0015, (k - 0.5) * going, mats.trim,
        { ease: 0.026, texel: TEXEL });
    }
  }
  // (down past the top of the step under it, or the light comes through between them)
  board(node, half * 2, 0.26, 0.62, 0, COURT - 0.258, -0.3, mats.trim, { ease: 0.02, texel: TEXEL });
  const long = STEPS_FOOT - head;
  for (const side of [-1, 1]) {
    // (a cheek stepped down in three)
    for (let k = 0; k < 3; k++) {
      const high = COURT + 0.62 - k * 0.4;
      const [z, deep] = [((k + 0.5) / 3) * (long + 0.3), (long + 0.3) / 3];
      block(node, 0.42, high, deep, side * (half + 0.2), 0, z, mats.wall);
      board(node, 0.54, 0.11, deep + 0.05, side * (half + 0.2), high, z, mats.trim, { ease: 0.03, texel: TEXEL });
    }
    meetBox(raising, frame, 'castle steps', { x: [side * half + Math.min(0, side * 0.42), side * half + Math.max(0, side * 0.42)], y: [0, COURT + 0.7], z: [0.2, long + 0.3] },
      { aloft: false });
    const at: Frame = { x: x + side * (half + 0.65), z: 0.9, turn: 0 };
    const post = kept(raising, 'castle inner gate', at);
    pier(post, mats, 0.95, 3.1);
    shield(framed(post, 0, 0, 0.475), mats, side * 0.12, 2.34, 0.03, 0.26, side < 0 ? 'quarters' : 'star');
    cage(framed(post, -side * 0.2, 0, 0.7), mats, 0, 1.4, 0);
    meetBox(raising, at, 'castle inner gate', { x: [-0.5, 0.5], y: [0, 3.2], z: [-0.5, 0.5] }, { aloft: false });
    const hung: Frame = { x: at.x - side * 0.5, z: 0.5, turn: side > 0 ? Math.PI / 2 + 0.12 : Math.PI / 2 - 0.12 };
    leaf(framed(kept(raising, 'castle inner gate leaf', hung), 0, COURT, 0), mats, 2.3, 2.0);
    meetBox(raising, hung, 'castle inner gate leaf', { x: [0, 2.32], y: [0, COURT + 2], z: [-0.08, 0.06] }, { aloft: false });
  }
}

/** The ramp's rows of setts, from its foot to where it's level with the court. */
function rampRows(): Row[] {
  const { line, half } = RAMP;
  const long = alongLine(line, ...line[line.length - 1]).along;
  const steps = Math.round(long / 0.5);
  const at = (along: number): Spot => {
    let gone = 0;
    for (let k = 1; k < line.length; k++) {
      const [[ax, az], [bx, bz]] = [line[k - 1], line[k]];
      const each = Math.hypot(bx - ax, bz - az);
      if (along <= gone + each || k === line.length - 1) {
        const share = (along - gone) / each;
        return [ax + (bx - ax) * share, az + (bz - az) * share];
      }
      gone += each;
    }
    throw new Error('no line');
  };
  // (turned through a bend over a couple of metres, or its rows cross each other on the inside of it)
  const wayAt = (along: number): Spot => {
    const [[ax, az], [bx, bz]] = [Math.max(0, along - 1.2), Math.min(long, along + 1.2)].map(at);
    const far = Math.hypot(bx - ax, bz - az);
    return [(bx - ax) / far, (bz - az) / far];
  };
  return Array.from({ length: steps + 1 }, (_, k) => {
    const along = (k / steps) * long;
    const [[x, z], [dx, dz]] = [at(along), wayAt(along)];
    return Array.from({ length: 9 }, (_corner, column) => {
      const off = (column / 4 - 1) * (half + 0.25);
      return { at: [x + dz * off, z - dx * off] as const, edge: Math.abs(off) / half };
    });
  });
}
/** how high the ramp is by how far along it (m) */
const rampHigh = (x: number, z: number): number => COURT * Math.min(1, alongLine(RAMP.line, x, z).along / RAMP.level);

/** The carts' ramp: its setts, the wall that holds it up with a low parapet, and its gate. */
function ramp(raising: Raising): void {
  const { mats, group } = raising;
  const rows = rampRows();
  put(group, tintedRows(rows, 2.4, (x, z, edge) => {
    const light = 0.86 + 0.16 * Math.sin(x * 3.1) * Math.sin(z * 2.3) - 0.14 * edge ** 3;
    return [light * 1.04, light * 0.98, light * 0.88];
  }, rampHigh), mats.cobbles, 0, 0.012, 0).castShadow = false;
  // (its outer side, the south's: a wall under it that comes up over it by a kerb)
  const { line, half } = RAMP;
  for (let k = 1; k < 2; k++) {
    const [[ax, az], [bx, bz]] = [line[k - 1], line[k]];
    const long = Math.hypot(bx - ax, bz - az);
    const pieces = 5;
    const frame: Frame = { x: ax, z: az, turn: -Math.atan2(bz - az, bx - ax) };
    // (its +x up the ramp; the terrace is on its +z, the ward's south on its -z)
    const node = kept(raising, 'castle ramp', frame);
    for (let nth = 0; nth < pieces; nth++) {
      const [from, to] = [(nth / pieces) * long, ((nth + 1) / pieces) * long];
      const [middle, high] = [(from + to) / 2, COURT * (to / RAMP.level) + 0.34];
      block(node, to - from, high, 0.4, middle, 0, -half - 0.12, mats.wall);
      board(node, to - from + 0.05, 0.1, 0.52, middle, high, -half - 0.12, mats.trim, { ease: 0.03, texel: TEXEL });
    }
    meetBox(raising, frame, 'castle ramp', { x: [0.2, long + 0.4], y: [0, COURT + 0.45], z: [-half - 0.32, -half + 0.08] }, { aloft: false });
  }
  // (round its bend to the gate)
  const bend: readonly Spot[] = [inFrame({ x: line[1][0], z: line[1][1], turn: 0 }, 0.4, half + 0.1), [-24.4, 2.9], [-26.4, 1.0], [-26.3, -0.4]];
  for (let k = 1; k < bend.length; k++) {
    const [[ax, az], [bx, bz]] = [bend[k - 1], bend[k]];
    const long = Math.hypot(bx - ax, bz - az);
    const frame: Frame = { x: (ax + bx) / 2, z: (az + bz) / 2, turn: -Math.atan2(bz - az, bx - ax) };
    const node = kept(raising, 'castle ramp', frame);
    block(node, long + 0.3, COURT + 0.5 + k * 0.002, 0.4, 0, 0, 0, mats.wall);
    board(node, long + 0.34, 0.1, 0.52, 0, COURT + 0.5 + k * 0.002, 0, mats.trim, { ease: 0.03, texel: TEXEL });
    meetBox(raising, frame, 'castle ramp', { x: [-long / 2 - 0.1, long / 2 + 0.1], y: [0, COURT + 0.6], z: [-0.2, 0.2] }, { aloft: false });
  }
  for (const side of [-1, 1]) {
    const at: Frame = { x: RAMP_GATE.x + side * (RAMP_GATE.half + 0.4), z: RAMP_GATE.z, turn: 0 };
    const post = kept(raising, 'castle ramp gate', at);
    pier(post, mats, 0.72, COURT + 1.9);
    meetBox(raising, at, 'castle ramp gate', { x: [-0.38, 0.38], y: [0, 3.2], z: [-0.38, 0.38] }, { aloft: false });
    const hung: Frame = { x: at.x - side * 0.36, z: RAMP_GATE.z - 0.2, turn: side > 0 ? Math.PI / 2 - 0.2 : Math.PI / 2 + 0.2 };
    leaf(framed(kept(raising, 'castle ramp gate leaf', hung), 0, COURT, 0), mats, 1.6, 1.7);
    meetBox(raising, hung, 'castle ramp gate leaf', { x: [0, 1.62], y: [0, COURT + 1.6], z: [-0.08, 0.06] }, { aloft: false });
  }
}

/** The terrace, its steps and its ramp. */
export function terrace(raising: Raising): void {
  lengths().forEach((each, nth) => length(raising, each, nth));
  steps(raising);
  ramp(raising);
}
