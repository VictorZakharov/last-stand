// What's wrong with a prop, read from its rows alone (`propRows.ts`), with nothing drawn: a part that touches nothing
// that stands on the floor, a prop that would tip, a seat too low or high to sit on, and two faces in one plane, which
// flicker as the view moves. A harness's (`tools/lab/test/propFaults.test.mjs`, `npm run lab:test`): the game never asks.
import { Vec3 } from '../engine/api/index.ts';
import { endsOf, partsOf, shapeOf, type Prop, type RodShape, type Row, type TurnedShape } from './propRows.ts';

/** how near two parts are to touch, and how near the floor a part is to stand on it (m) */
const TOUCH = 0.002;
/** the tops a body sits on (m): `SEAT` in seatKit.ts, which reaches the page's floor and isn't read here */
const SAT_BETWEEN = [0.45, 0.95];
/** two faces this near in one plane flicker (m), and the least of a side they share to count (m) */
const ONE_PLANE = 0.0002;
const SHARED = 0.004;
/** how far apart a part's edges are read (m) */
const EVERY = 0.02;

type Point = readonly [number, number, number];

/** How far `p` is outside a box (below 0 inside). */
function offBox({ size: [w, h, d], at: [x, y, z] }: Extract<Row, { size: unknown }>, p: Point): number {
  const dx = Math.abs(p[0] - x) - w / 2, dy = Math.abs(p[1] - y - h / 2) - h / 2, dz = Math.abs(p[2] - z) - d / 2;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0);
}

/** How far `p` is outside a rod, near enough for a slight taper: past its side, or past its ends. */
function offRod(row: RodShape, p: Point): number {
  const from = new Vec3(...row.from), along = new Vec3(...row.to).sub(from), length = along.length();
  along.divideScalar(length);
  const at = new Vec3(...p).sub(from), t = at.dot(along);
  const [foot, top] = endsOf(row), share = Math.min(1, Math.max(0, t / length));
  const side = at.addScaledVector(along, -t).length() - (foot + (top - foot) * share);
  const end = Math.max(-t, t - length);
  return Math.hypot(Math.max(side, 0), Math.max(end, 0)) + Math.min(Math.max(side, end), 0);
}

/** How far `p` is outside a turned piece: past its outline at that height, or past its ends. */
function offTurned({ turned, at }: TurnedShape, p: Point): number {
  const out = Math.hypot(p[0] - at[0], p[2] - at[2]), y = p[1] - at[1];
  let round = 0;
  for (let i = 1; i < turned.length; i++) {
    const [[r0, y0], [r1, y1]] = [turned[i - 1], turned[i]];
    const at0 = Math.min(y0, y1), at1 = Math.max(y0, y1), within = Math.min(at1, Math.max(at0, y));
    if (Math.abs(within - y) > TOUCH) continue;
    round = Math.max(round, y1 === y0 ? Math.max(r0, r1) : r0 + (r1 - r0) * (within - y0) / (y1 - y0));
  }
  const heights = turned.map((point) => point[1]);
  return Math.max(out - round, Math.min(...heights) - y, y - Math.max(...heights));
}

/** How far `p` is outside a part; none for one made by hand, whose own points are read against the others' alone. */
function off(row: Row, p: Point): number {
  if ('size' in row) return offBox(row, p);
  if ('from' in row) return offRod(row, p);
  if ('turned' in row) return offTurned(row, p);
  if ('disc' in row) return offRod({ from: row.at, to: [row.at[0], row.at[1] + 1e-6, row.at[2]], r: row.disc, sides: row.sides }, p);
  if ('ring' in row) return Math.hypot(Math.hypot(p[0] - row.at[0], p[2] - row.at[2]) - row.ring, p[1] - row.at[1]) - row.thick;
  return Infinity;
}

/** Points of a part: its corners, along its edges, and along a rod's middle. */
function pointsOf(row: Row, texel: number): Point[] {
  const geometry = shapeOf(row, texel), position = geometry.getAttribute('position'), index = geometry.index;
  const corner = (i: number): Vec3 => new Vec3().fromBufferAttribute(position, index ? index.getX(i) : i);
  const points: Point[] = [];
  const line = (a: Vec3, b: Vec3): void => {
    const steps = Math.max(1, Math.ceil(a.distanceTo(b) / EVERY));
    for (let i = 0; i <= steps; i++) points.push(a.clone().lerp(b, i / steps).toArray() as unknown as Point);
  };
  const count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 3) for (let k = 0; k < 3; k++) line(corner(i + k), corner(i + (k + 1) % 3));
  if ('from' in row) line(new Vec3(...row.from), new Vec3(...row.to));
  geometry.dispose();
  return points;
}

/** Whether two parts made by hand, faces with no inside to be read against, meet: a point of one at a point of the other. */
function meet(one: readonly Point[], two: readonly Point[]): boolean {
  const cell = (p: Point, dx = 0, dy = 0, dz = 0): string =>
    `${Math.floor(p[0] / TOUCH) + dx},${Math.floor(p[1] / TOUCH) + dy},${Math.floor(p[2] / TOUCH) + dz}`;
  const taken = new Set(one.map((p) => cell(p)));
  const round = [-1, 0, 1];
  return two.some((p) => round.some((dx) => round.some((dy) => round.some((dz) => taken.has(cell(p, dx, dy, dz))))));
}

const said = (row: Row, k: number): string => {
  const at = 'at' in row ? row.at : 'from' in row ? row.from : null;
  return `the ${row.role} ${k}${at ? ` at ${at.map((n) => n.toFixed(2)).join(', ')}` : ''}`;
};

/** Whether (0, 0)'s offset `x`, `z` is inside the hull of the points a prop stands on. */
function heldUp(feet: readonly Point[], x: number, z: number): boolean {
  // (outside it if every foot lies to one side of some line through it: the widest gap between their directions is half a turn)
  const turns = feet.map((foot) => Math.atan2(foot[2] - z, foot[0] - x)).sort((a, b) => a - b);
  let gap = turns.length ? turns[0] + 2 * Math.PI - turns[turns.length - 1] : Infinity;
  for (let i = 1; i < turns.length; i++) gap = Math.max(gap, turns[i] - turns[i - 1]);
  return gap < Math.PI;
}

/** The flat faces of a part that may lie in another's plane: across which axis, where, looking which way, and its sides. */
interface Face { axis: number; at: number; way: number; from: [number, number]; to: [number, number] }

function facesOf(row: Row): Face[] {
  if (!('size' in row)) return [];
  const low = [row.at[0] - row.size[0] / 2, row.at[1], row.at[2] - row.size[2] / 2];
  const high = low.map((n, k) => n + row.size[k]);
  return [0, 1, 2].flatMap((axis) => {
    const [a, b] = [0, 1, 2].filter((k) => k !== axis);
    const sides = { axis, from: [low[a], low[b]] as [number, number], to: [high[a], high[b]] as [number, number] };
    return [{ ...sides, at: low[axis], way: -1 }, { ...sides, at: high[axis], way: 1 }];
  });
}

const flicker = (one: Face, two: Face): boolean => one.axis === two.axis && one.way === two.way
  && Math.abs(one.at - two.at) < ONE_PLANE
  && [0, 1].every((k) => Math.min(one.to[k], two.to[k]) - Math.max(one.from[k], two.from[k]) > SHARED);

/** Whether any of the patch two faces share is in sight: a point of it with no other part just before it, and off the floor's own plane. */
function inSight(one: Face, two: Face, others: readonly Row[]): boolean {
  const [a, b] = [0, 1, 2].filter((k) => k !== one.axis);
  const low = [0, 1].map((k) => Math.max(one.from[k], two.from[k])), high = [0, 1].map((k) => Math.min(one.to[k], two.to[k]));
  if (one.axis === 1 && one.way < 0 && one.at <= TOUCH) return false;
  for (let i = 1; i < 8; i++) for (let k = 1; k < 8; k++) {
    const p: [number, number, number] = [0, 0, 0];
    p[one.axis] = one.at + one.way * TOUCH / 2;
    p[a] = low[0] + (high[0] - low[0]) * i / 8;
    p[b] = low[1] + (high[1] - low[1]) * k / 8;
    if (others.every((row) => off(row, p) > 0)) return true;
  }
  return false;
}

/** What's wrong with `prop`, a line each; none where it's sound. */
export function faultsOf(prop: Prop): string[] {
  const parts = partsOf(prop.rows), points = parts.map((row) => pointsOf(row, prop.texel));
  const touching = (i: number, k: number): boolean =>
    'made' in parts[i] && 'made' in parts[k] ? meet(points[i], points[k])
      : points[i].some((p) => off(parts[k], p) <= TOUCH) || points[k].some((p) => off(parts[i], p) <= TOUCH);
  const faults: string[] = [];
  const feet = points.flat().filter((p) => p[1] <= TOUCH);
  const all = parts.map((_, i) => i);
  const held = new Set(all.filter((i) => points[i].some((p) => p[1] <= TOUCH)));
  for (const i of held) for (const k of all) if (!held.has(k) && touching(i, k)) held.add(k);
  if (!feet.length) faults.push('nothing of it stands on the floor');
  else parts.forEach((row, i) => { if (!held.has(i)) faults.push(`${said(row, i)} floats: it touches nothing that stands on the floor`); });
  // (its weight taken as over the middle of what it's drawn over)
  const xs = points.flat().map((p) => p[0]), zs = points.flat().map((p) => p[2]);
  const middle = (all: number[]): number => (all.reduce((a, b) => Math.min(a, b)) + all.reduce((a, b) => Math.max(a, b))) / 2;
  if (feet.length && !heldUp(feet, middle(xs), middle(zs))) faults.push('it tips over: its middle is past its feet');
  const sat = points.filter((_, i) => parts[i].role === 'seat').flat().map((p) => p[1]);
  const top = sat.reduce((a, b) => Math.max(a, b), -Infinity);
  if (sat.length && (top < SAT_BETWEEN[0] || top > SAT_BETWEEN[1])) faults.push(`its seat at ${top.toFixed(2)} m can't be sat on`);
  const faces = parts.map(facesOf);
  for (let i = 0; i < parts.length; i++) for (let k = i + 1; k < parts.length; k++) {
    for (const one of faces[i]) for (const two of faces[k]) {
      if (flicker(one, two) && inSight(one, two, parts.filter((_, n) => n !== i && n !== k))) faults.push(`${said(parts[i], i)} and ${said(parts[k], k)} share a face's plane (${'xyz'[one.axis]} ${one.at.toFixed(4)}): it flickers`);
    }
  }
  return faults;
}
