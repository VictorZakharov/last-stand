// The lone Sword's chain: how its three cuts are timed, and the sword's way
// back to the carry after them. The cuts are keyed in the chain's own file
// (entities/models/swordChain.ts).
import { Vec3 } from '../engine/api/index.ts';
import { curve, type Keys } from '../entities/models/motion.ts';

/** The beat the first cut leaves the carry. A cut lands at 1 and has
 *  settled at 2. One that follows another starts at 0. */
export const HEW_START = -0.75;

type Rows = number[][];
const tracks = (rows: Rows): Keys[] =>
  rows[0].slice(1).map((_, i) => rows.map(row => [row[0], row[i + 1]] as const));
const read = (keys: Keys[], beat: number) => keys.map(track => curve(track, beat));
const flat = (v: Vec3) => [v.x, v.y, v.z].map(n => n * 100);

// Share of the way back | the hand (cm) | the blade's way | the palm's side
// | the elbow. The hilt is drawn back to the right hip, the point following
// low across the front in one arc, and ends on the carry as it's drawn.
const back = [
  [0.24,   14, -34, 36,   47, -32, 82,   85,  40, -32,   -45, -80,  15],
  [0.50,   -8, -41, 27,    2, -34, 94,   97,  10,   2,   -70, -70, -20],
  [0.78,  -23, -46,  2,  -45, -52, 72,   84, -12,  44,   -75, -65, -30],
  [1.00,  -27, -47,-15,  -70, -59, 40,    62, -23,  75,   -10, -98, -20],
];
/** How long the sword takes from the end of the cut to the carry (s). */
export const HEW_BACK = 0.6;

/** A weapon's place and turn as the arm is asked to hold it. */
export type Held = { at: Vec3; blade: Vec3; palm: Vec3; elbow: Vec3 };
/** The weapon on its way back from where a cut left it, by share. */
export function hewBack(from: Held, share: number): Held {
  let way = ways.get(from);
  if (!way) ways.set(from, way = wayBack(from));
  return heldOn(way.keys, evenly(way.turned, 0.5 * (share + share * share * (3 - 2 * share))));
}

interface Way { keys: Keys[]; turned: number[] }
/** Whether a cut left the sword out on his right, where it's carried: it's lowered there. Taken across his belly as from
 *  his left, the arm folded over him and out again. */
const onItsSide = ({ at, blade }: Held): boolean => at.x < -0.15 && blade.x < -0.2;
/** each cut's way back, worked out once as it starts */
const ways = new WeakMap<Held, Way>();
const PARTS = 32;

/** The way back's keys, and how far the sword has turned and moved by each part of them. */
function wayBack(from: Held): Way {
  const keys = tracks([[0, ...[from.at, from.blade, from.palm, from.elbow].flatMap(flat)], ...(onItsSide(from) ? back.slice(-1) : back)]);
  const turned = [0];
  let last = heldOn(keys, 0);
  for (let i = 1; i <= PARTS; i++) {
    const next = heldOn(keys, i / PARTS);
    const turn = Math.max(next.blade.angleTo(last.blade), next.palm.angleTo(last.palm));
    turned.push(turned[i - 1] + turn + 2 * next.at.distanceTo(last.at));
    last = next;
  }
  return { keys, turned };
}

/** Where in its keys a way is at a share of its turning. Read by the keys' own time, a blade left far out at his side came
 *  three quarters of the way round in four frames and crept through the rest. */
function evenly(turned: number[], share: number): number {
  const at = share * turned[PARTS];
  const i = Math.max(1, turned.findIndex(sum => sum >= at));
  const part = turned[i] - turned[i - 1];
  return (i - 1 + (part > 1e-6 ? Math.min(1, (at - turned[i - 1]) / part) : 1)) / PARTS;
}

function heldOn(keys: Keys[], share: number): Held {
  const v = read(keys, share);
  const way = (i: number) => new Vec3(v[i], v[i + 1], v[i + 2]);
  return { at: way(0).multiplyScalar(0.01), blade: way(3).normalize(), palm: way(6).normalize(), elbow: way(9).normalize() };
}
