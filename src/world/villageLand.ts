// The village's land where it isn't level (from Kenneth: "have library separate on a small hill... add river flowing
// through somewhere"): the hill the library stands on with its court, the river's bed cut through the west of the
// village, and what crosses it. One height for all who ask (`landHeight`: the ground's mesh, the grass, the feet, the
// trees, the houses), and one for who walks the roads (`wayHeight`: the bridges' decks over it).
import { CatmullRom3, Vec3 } from '../engine/api/index.ts';
import { COTTAGES, ROADS, yardClearance, type Spot } from '../data/village';
import { DRAW_STEP } from '../data/farmWater';
import { HOUSES } from '../data/houses';

/** The library's hill: its flat top's middle and half sides in the library's own frame (across its face, out of its
 *  door), how round its corners are, how far its slope runs out, and its height (m). */
export const HILL = { across: -0.7, out: 2.8, halfAcross: 4.9, halfOut: 3.6, round: 2.2, slope: 4.6, high: 1.25 };
/** The river, square across the Thornwood's road and well off every house (from Kenneth, of its first line: "have river
 *  perpendicular to road, no diagonal. Also houses too close to river"): its line from the wood over the north fence to the wood past the south one, half its bed's width, how far
 *  each bank slopes (cut steep on the outside of a bend, a long gravel bar on its inside), its bed, its water's height (a wade, knee deep) and how far from either end it rises to the
 *  ground (m). */
export const RIVER = {
  points: [
    [-38, -46], [-36.5, -38], [-35, -30], [-34.2, -22], [-34, -14], [-34.6, -6], [-35.2, 1], [-34.2, 6.6], [-31.2, 11],
    [-28.1, 14.1], [-24.9, 17.3], [-23.6, 21.5], [-24, 26], [-25, 32], [-27, 38], [-30, 46],
  ] as readonly Spot[],
  half: 1.2, bank: { cut: 0.75, straight: 1.2, bar: 1.9 }, bed: -0.56, water: -0.18, rises: 3,
};
/** The river on past either end of that line, out where nobody walks: down from the hills to the north fence, and away
 *  from the south one round a bend behind the wood and under the hills (from Kenneth, through its arch: "river should
 *  still continue beyond"). Each from its far end the way it runs. */
const COMES: readonly Spot[] = [[-36, -99], [-31, -86], [-30.5, -75], [-35, -64], [-38.6, -54], [-38, -46], [-36.5, -38]];
const GOES: readonly Spot[] = [[-27, 38], [-30, 46], [-33.5, 55], [-38.2, 64], [-39.6, 74], [-36.4, 85], [-34, 99]];
/** Where the river comes in under the palisade and where it goes out (world/places/waterGates.ts): the middle of each
 *  gate and the way the palisade runs there; a gate's half length and how high its wall stands, the logs on it (m). */
export const WATER_GATES: readonly { x: number; z: number; way: Spot }[] = [
  { x: -36.77, z: -39.42, way: [0.9969, 0.0787] },
  { x: -24.37, z: 28.64, way: [-0.8776, -0.4794] },
];
export const WATER_GATE = { half: 2.66, thick: 0.62, top: 2.1, pier: { out: 2.82, half: 0.48, top: 2.62 } };
/** How high the top of a water gate's wall is at (x, z), or of the pier at either end of it, a log's foot on the
 *  palisade's line; null off them all. */
export function onWaterGate(x: number, z: number): number | null {
  const { half, top, pier } = WATER_GATE;
  for (const { x: gx, z: gz, way } of WATER_GATES) {
    if (Math.abs((z - gz) * way[0] - (x - gx) * way[1]) >= 1) continue;
    const along = Math.abs((x - gx) * way[0] + (z - gz) * way[1]);
    if (Math.abs(along - pier.out) < pier.half) return pier.top;
    if (along < half) return top;
  }
  return null;
}
/** how far from its middle the river's banks reach (m) */
export const RIVER_REACH = RIVER.half + RIVER.bank.bar;
/** how far the land that isn't level may reach from the village's middle, across and up and down the river (m) */
const HALF = 58, LONG = 100;
const CELL = 0.25;
const SIDE = Math.round(HALF * 2 / CELL) + 1, ROWS = Math.round(LONG * 2 / CELL) + 1;

/** A winding line through `points`, as points every `step` m along it. */
export function windingLine(points: readonly Spot[], step = 0.4): Spot[] {
  const curve = new CatmullRom3(points.map(([x, z]) => new Vec3(x, 0, z)), false, 'centripetal');
  const n = Math.max(2, Math.ceil(curve.getLength() / step));
  return curve.getSpacedPoints(n).map((p) => [p.x, p.z]);
}

/** the river's line, every 0.4 m */
export const riverLine: readonly Spot[] = windingLine(RIVER.points);
/** its lines past either end of that, meeting it: down to its beginning, and on from its end */
export const riverComes: readonly Spot[] = (() => { const line = windingLine(COMES), join = nearestOn(line, riverLine[0]); return [...line.slice(0, join), riverLine[0]]; })();
export const riverGoes: readonly Spot[] = (() => { const line = windingLine(GOES), last = riverLine[riverLine.length - 1]; return [last, ...line.slice(nearestOn(line, last) + 1)]; })();
function nearestOn(line: readonly Spot[], [x, z]: Spot): number {
  return line.reduce((best, [ax, az], k) => (Math.hypot(ax - x, az - z) < Math.hypot(line[best][0] - x, line[best][1] - z) ? k : best), 0);
}

/** How the river bends at point `k` of its line: -1 to 1, its inside on the side (-dz, dx) of its way (dx, dz) where over 0. */
export function riverBend(k: number, line = riverLine): number {
  const at = (i: number): Spot => line[Math.min(line.length - 1, Math.max(0, i))];
  const [ax, az] = at(k - 7), [x, z] = at(k), [bx, bz] = at(k + 7);
  const turn = Math.atan2((x - ax) * (bz - z) - (z - az) * (bx - x), (x - ax) * (bx - x) + (z - az) * (bz - z));
  return Math.min(1, Math.max(-1, turn / 0.42));
}
/** How far the bank slopes where the river bends `inside` toward it (1), away from it (-1) or neither (m). */
const bankAt = (inside: number): number => {
  const { cut, straight, bar } = RIVER.bank;
  return inside > 0 ? straight + (bar - straight) * inside : straight + (cut - straight) * -inside;
};

const smooth = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
export const library = COTTAGES[HOUSES.library.cottage!];

/** how far out from the training yard's fence the hill begins, and is whole (m): its slope ran on into the yard's back
 *  corner, the fence buried 0.86 m deep there and the quintain in earth */
const OFF_YARD = { from: 0.5, whole: 3.9 };

/** The hill's height at (x, z) (m). */
function hillAt(x: number, z: number): number {
  const dx = x - library.x, dz = z - library.z, c = Math.cos(library.facing), s = Math.sin(library.facing);
  const across = Math.abs((dx * c - dz * s) / library.size - HILL.across) - HILL.halfAcross;
  const out = Math.abs((dx * s + dz * c) / library.size - HILL.out) - HILL.halfOut;
  const off = Math.hypot(Math.max(0, across), Math.max(0, out)) + Math.min(0, Math.max(across, out));
  // (its foot wanders, as earth lies)
  const wander = 0.45 * Math.sin(x * 0.62 + z * 0.35) + 0.3 * Math.sin(z * 0.91 - x * 0.27 + 2);
  const offYard = smooth((-yardClearance(x, z) - OFF_YARD.from) / (OFF_YARD.whole - OFF_YARD.from));
  return HILL.high * offYard * (1 - smooth((off - HILL.round) / (HILL.slope + wander)));
}

/** How far the nearest of the river's line is, and how far the bank on that side slopes, over the grid (`RIVER_REACH` m and a little
 *  either side of it; Infinity past that). */
function riverFrom(): { from: Float32Array; slope: Float32Array } {
  const from = new Float32Array(SIDE * ROWS).fill(Infinity), slope = new Float32Array(SIDE * ROWS), reach = RIVER_REACH + 1.2;
  for (const line of [riverLine, riverComes, riverGoes]) line.forEach(([x, z], k) => {
    const i0 = Math.max(0, Math.floor((x - reach + HALF) / CELL)), i1 = Math.min(SIDE - 1, Math.ceil((x + reach + HALF) / CELL));
    const j0 = Math.max(0, Math.floor((z - reach + LONG) / CELL)), j1 = Math.min(ROWS - 1, Math.ceil((z + reach + LONG) / CELL));
    const [bx, bz] = line[Math.min(line.length - 1, k + 1)], dx = bx - x, dz = bz - z, long2 = dx * dx + dz * dz || 1, bend = riverBend(k, line);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i * CELL - HALF - x, pz = j * CELL - LONG - z, t = Math.min(1, Math.max(0, (px * dx + pz * dz) / long2));
      const off = Math.hypot(px - dx * t, pz - dz * t), at = j * SIDE + i;
      if (off >= from[at]) continue;
      from[at] = off;
      slope[at] = bankAt(dx * pz - dz * px > 0 ? bend : -bend);
    }
  });
  return { from, slope };
}

/** how much of the river's depth is left near its far ends, at (x, z) */
function runs(x: number, z: number): number {
  const [ax, az] = riverComes[0], [bx, bz] = riverGoes[riverGoes.length - 1];
  return smooth(Math.min(Math.hypot(x - ax, z - az), Math.hypot(x - bx, z - bz)) / RIVER.rises - 0.2);
}

/** the Thornwood's road, which the stone bridge carries over the river: which of `ROADS` */
const CARRIED = 1;
const roadLine = windingLine(ROADS[CARRIED].points);
/** The stone bridge: half its length along the road, how high its deck rises over the ground, how far out from the
 *  road's middle its deck reaches (its curbs on it), its walls' thickness, their height over the deck, and its arch: half
 *  its width at the water and its crown under the deck (m). */
export const BRIDGE = { half: 4.1, rise: 0.82, wide: ROADS[CARRIED].width / 2 + 0.2, wall: 0.34, parapet: 0.62, arch: 1.5, crown: 0.3 };
/** The bridge's middle, on the road over the river, which way the road runs there, and how far along the road it is. */
export const bridgeAt = (() => {
  let best = { off: Infinity, k: 0 };
  roadLine.forEach(([x, z], k) => {
    const off = Math.min(...riverLine.map(([rx, rz]) => Math.hypot(rx - x, rz - z)));
    if (off < best.off) best = { off, k };
  });
  const [x, z] = roadLine[best.k], [ax, az] = roadLine[best.k - 5], [bx, bz] = roadLine[best.k + 5];
  const long = Math.hypot(bx - ax, bz - az);
  return { x, z, way: [(bx - ax) / long, (bz - az) / long] as Spot };
})();

/** (x, z) in the frame of something at `at` going `way`: how far along it and how far across. */
const inFrame = (x: number, z: number, at: { x: number; z: number; way: Spot }): Spot => {
  const dx = x - at.x, dz = z - at.z;
  return [dx * at.way[0] + dz * at.way[1], -dx * at.way[1] + dz * at.way[0]];
};

/** How much of the land under the bridge's road is filled at (x, z): between its walls from its arch's feet on, and a bank
 *  under the road past them, or the paving sank into the river's bank at either end. */
export function filled(x: number, z: number): number {
  const [a, b] = inFrame(x, z, bridgeAt), along = Math.abs(a), across = Math.abs(b), past = along > BRIDGE.half + 0.3;
  const edge = BRIDGE.wide + (past ? 0.35 : 0.05);
  return smooth((along - BRIDGE.arch - 0.1) / 0.4) * (1 - smooth((across - edge) / (past ? 0.9 : 0.4))) * (1 - smooth((along - 9) / 2));
}

const { from: river, slope: banks } = riverFrom();
const heights = (() => {
  const grid = new Float32Array(SIDE * ROWS);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < SIDE; i++) {
    const x = i * CELL - HALF, z = j * CELL - LONG, hill = Math.abs(z) < HALF ? hillAt(x, z) : 0, off = river[j * SIDE + i];
    // (each bank its own steepness, wandering a little)
    const wander = off < Infinity ? 0.18 * Math.sin(x * 1.7 + z * 0.9) : 0;
    const cut = off < Infinity ? (1 - smooth((off - RIVER.half - wander) / banks[j * SIDE + i])) * runs(x, z) * (1 - filled(x, z)) : 0;
    grid[j * SIDE + i] = hill + (RIVER.bed - hill) * cut;
  }
  return grid;
})();

/** `grid` read at (x, z), between its points; `past` over its edge. */
function read(grid: Float32Array, x: number, z: number, past: number): number {
  const u = (x + HALF) / CELL, v = (z + LONG) / CELL, i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= SIDE - 1 || j >= ROWS - 1) return past;
  const at = j * SIDE + i, a = u - i, b = v - j;
  return (grid[at] * (1 - a) + grid[at + 1] * a) * (1 - b) + (grid[at + SIDE] * (1 - a) + grid[at + SIDE + 1] * a) * b;
}

/** The land's height at (x, z) (m): 0 but on the hill and in the river's bed. */
export const landHeight = (x: number, z: number): number => read(heights, x, z, 0);

/** Which way up the land lies at (x, z). */
export function landNormal(x: number, z: number, into: Vec3): Vec3 {
  const e = 0.3;
  return into.set(landHeight(x - e, z) - landHeight(x + e, z), 2 * e, landHeight(x, z - e) - landHeight(x, z + e)).normalize();
}

/** Whether (x, z) is in the river or on its banks, `pad` m past them. */
export function inRiver(x: number, z: number, pad = 0): boolean {
  const reach = RIVER_REACH + pad;
  if (pad <= 1) {
    const i = Math.round((x + HALF) / CELL), j = Math.round((z + LONG) / CELL);
    return i >= 0 && j >= 0 && i < SIDE && j < ROWS && river[j * SIDE + i] < reach;
  }
  return [riverLine, riverComes, riverGoes].some((line) => line.some(([rx, rz]) => Math.hypot(rx - x, rz - z) < reach));
}

// --- what crosses the river -----------------------------------------------------------------------------------------

/** The plank footbridge to the farm: its middle, half its length and width (under a metre a side, a clicked walk found
 *  no way on: the walk's grid had no cell between the rails), which way it goes and how high its
 *  planks lie at its ends and rise to in its middle (m). */
export const FOOTBRIDGE = (() => {
  const near = riverLine.reduce((a, b) => (Math.abs(b[1] + 14.4) < Math.abs(a[1] + 14.4) ? b : a));
  const k = riverLine.indexOf(near), [ax, az] = riverLine[k - 3], [bx, bz] = riverLine[k + 3], long = Math.hypot(bx - ax, bz - az);
  return { x: near[0], z: near[1], way: [-(bz - az) / long, (bx - ax) / long] as Spot, half: 2.7, wide: 1.12, low: 0.1, rise: 0.22 };
})();

/** the bridge's deck `along` m from its middle */
export const deckRise = (along: number): number =>
  (Math.abs(along) >= BRIDGE.half ? 0 : BRIDGE.rise * 0.5 * (1 + Math.cos(Math.PI * along / BRIDGE.half)));

/** The first boards slope down from the path. The last metre stays level above the water. */
export function boardHeight(x: number) {
  return (RIVER.water + DRAW_STEP.freeboard) * smooth((x - DRAW_STEP.back) / 1.06);
}

/** The walkable timber or bridge at (x, z), or none. */
export function deckAt(x: number, z: number): number | null {
  if (x >= DRAW_STEP.back && x <= DRAW_STEP.edge && Math.abs(z - DRAW_STEP.z) <= DRAW_STEP.half) return boardHeight(x);
  const [along, across] = inFrame(x, z, bridgeAt);
  if (Math.abs(along) < BRIDGE.half && Math.abs(across) < BRIDGE.wide + BRIDGE.wall) return deckRise(along);
  const [a, b] = inFrame(x, z, FOOTBRIDGE);
  if (Math.abs(a) < FOOTBRIDGE.half && Math.abs(b) < FOOTBRIDGE.wide) {
    return FOOTBRIDGE.low + FOOTBRIDGE.rise * Math.cos((a / FOOTBRIDGE.half) * Math.PI / 2);
  }
  return null;
}

/** What a body walking at (x, z) stands on (m): the bridges' decks, or the land. */
export const wayHeight = (x: number, z: number): number => Math.max(deckAt(x, z) ?? -Infinity, landHeight(x, z));
