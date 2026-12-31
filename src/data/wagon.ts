// Distances in the ridge road's frame. Wardenhollow is south (+Z).
export const ROAD_HALF = 5.6;
const ease = (u: number) => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
export const WAGON_START = 139;
export const WAGON_END = -11;
// These two straight approaches share the direction of the real cobbles
// and the bridge deck. Match the value and tangent through both bends.
export const EAST_SILL = 143;
// The cart starts 7.79 m inside the arch. Release control as the player
// clears the posts, with the cart still moving at its original pace.
export const PARKED = EAST_SILL + 4.673;
export const GATE_WALK = 6.35;
export const leavingZ = (time: number) => PARKED - Math.min(time, GATE_WALK) * 1.225 * 0.6;
/** Metres of paving outside the village before the last broken stones. */
export const PAVED_APRON = 3.4;
export const BANK = 45.28;
/** Footprint shared by the forest floor, the meadow cutout and the bridge approach. */
export const roadLimits = { left: -55, right: 55, near: EAST_SILL + 3, far: WAGON_END };
export const roadCut = (x: number) => Math.min(roadLimits.near, EAST_SILL + (x - roadX(EAST_SILL)) * 4 / 3);

// The driver steers by the tangent and the donkey leans by the curvature.
// Match both at each end of a bend so neither snaps when the axle passes it.
type Station = [z: number, x: number, slope: number, second: number];
function bend([z0, x0, v0, a0]: Station, [z1, x1, v1, a1]: Station) {
  const span = z1 - z0, linear = v0 * span, square = 0.5 * a0 * span * span;
  const x = x1 - x0 - linear - square, v = v1 * span - linear - 2 * square, a = (a1 - a0) * span * span;
  const cubic = 10 * x - 4 * v + 0.5 * a, fourth = -15 * x + 7 * v - a, fifth = 6 * x - 3 * v + 0.5 * a;
  return (z: number) => {
    const t = (z - z0) / span;
    return x0 + t * (linear + t * (square + t * (cubic + t * (fourth + t * fifth))));
  };
}
const straight = (z: number) => (WAGON_START - z) * (4 / 3);
// North to south. Keep the bridge level and straight, skirt the scree on
// the west, then pass between the fallen tree and the woodcutter's porch.
const apron = 140;
const stations: Station[] = [
  [-5, -3, 0, 0],
  [10, -8.9, -0.18, 0.035],
  [16, -9.35, 0.13, 0.098],
  [26, -2.1, 1.04, 0],
  [39, 5.6, 0, -0.042],
  [50, 3.86, -0.32, -0.043],
  [64, -2.85, 0, 0.11],
  // A sustained diagonal past the ruined halt, opening out on the ridge.
  [72, 0.45, 0.59, 0],
  [84, 7.53, 0.59, 0],
  [92, 9.45, 0, -0.038],
  // Hold the eastern shelf past the first marker before the turn to town.
  [106, 3.45, -0.3, 0.064],
  [117, 3.9, 0.14, 0],
  [130, 5.1, 0, -0.07],
  [apron, straight(apron), -4 / 3, 0],
];
// All stations fall on whole metres. Terrain sampling can reuse the
// same polynomial for every vertex between two successive stations.
const bends = stations.slice(1).flatMap((end, i) =>
  Array<(z: number) => number>(end[0] - stations[i][0]).fill(bend(stations[i], end)));
export function roadX(z: number): number {
  if (z >= apron) return straight(z);
  if (z <= stations[0][0]) return stations[0][1];
  return bends[Math.floor(z) - stations[0][0]](z);
}
export const roadSlope = (z: number) => (roadX(z + 0.001) - roadX(z - 0.001)) * 500;

// The forest is open on both sides. Only the village arch and the far
// rock cutting narrow the walk. The cart follows the centre independently.
export function roadHalf(z: number) {
  const open = ease((z - WAGON_END) / 14) * ease((144 - z) / 13);
  return ROAD_HALF + open * (14.7 + 2.15 * Math.cos(0.091 * z + 1.32));
}

export const RAIDS = [
  { z: 94, name: 'The toll collectors', melee: 2, bows: 0 },
  { z: 65, name: 'Archers on the ridge', melee: 2, bows: 1 },
  { z: 43, name: 'The forest ambush', melee: 3, bows: 2 },
] as const;

// Start in the road clearing, ahead of whoever reached the bend first.
// Ordinary traffic draws smaller bands, with no looter targeting cargo.
export function raidPositions(index: number, heroZ: number, escort = true, returning = false) {
  const raid = RAIDS[index];
  // Stage the party beyond the next bend on both verges. Even a scout
  // moving faster than the wagon should see the charge, not its first pose.
  const front = returning ? Math.max(raid.z, heroZ) + 24 : Math.min(raid.z, heroZ) - 24;
  const melee = escort ? raid.melee : 1;
  const bows = escort ? raid.bows : Math.min(raid.bows, 1);
  return Array.from({ length: melee + bows }, (_, i) => {
    const z = front + (returning ? 1 : -1) * [0, 0.8, 1.9, 2.95, 4][i];
    const flank = (index % 2 ? -1 : 1) * [4.1, -4.35, 4.7, -4.6, 3.75][i];
    return { x: roadX(z) + flank, z, bow: i >= melee, looting: escort && i === 0 };
  });
}

const bridgeHalf = 1.99, archHalf = 2.55, crossing = 0.5;
// The curved stockade beside the left jamb stands 0.50 m beyond the
// plane of the opening, plus the thickness of its pointed logs.
const stockadeDepth = 0.78;
const gateX = roadX(EAST_SILL), bridgeX = roadX(WAGON_END);
const riverEdge = (x: number) => Math.abs(x - bridgeX) > bridgeHalf ? WAGON_END : WAGON_END - 1.5;

function span(z: number) {
  const width = Math.min(roadHalf(z), bridgeHalf + Math.max(0, z - WAGON_END - 1) * 0.71,
    (archHalf + Math.max(0, EAST_SILL - z - 1) * 0.72) / 0.6);
  // Each bank has its own slope. Fade to the lane's slope where the
  // bridge and arch take over, to keep both edges continuous.
  const slope = roadSlope(z);
  const taper = (roadHalf(z + 0.1) - roadHalf(z - 0.1)) * 5
    * ease((EAST_SILL - z - 1) / 4) * ease(z - WAGON_END - 1);
  return { width, left: Math.hypot(1, slope - taper), right: Math.hypot(1, slope + taper) };
}

/** The largest body the navigation grid can stand here without the
 * correction below, including the walk through each open end. */
export function roadClearance(x: number, z: number): number {
  if (z < WAGON_END - 1.5 || z > roadLimits.near || Math.abs(x) > 30) return -1;
  const dx = x - gateX, dz = z - EAST_SILL;
  const outside = 0.8 * dx - 0.6 * dz, across = 0.6 * dx + 0.8 * dz;
  if (outside < -crossing) return -1;
  const offset = x - roadX(z), section = span(z);
  return Math.min(z - riverEdge(x), Math.max(1 - dz, archHalf - across),
    Math.max(outside - stockadeDepth, archHalf + across),
    (section.width - Math.abs(offset)) / (offset < 0 ? section.left : section.right));
}

export function keepOnRoad(p: { x: number; z: number }, radius: number) {
  // The east post is farther south than the centre of the opening. Allow
  // the whole width to cross the sill before the village takes the walk.
  const dx = p.x - gateX, slit = Math.max(0, archHalf - radius);
  const through = Math.min((slit - 0.6 * dx) / 0.8, (crossing + 0.8 * dx) / 0.6);
  p.z = Math.min(EAST_SILL + Math.max(1 - radius, through), Math.max(riverEdge(p.x) + radius, p.z));
  const centre = roadX(p.z), section = span(p.z);
  const dz = p.z - EAST_SILL;
  const left = Math.max(0, section.width - radius * section.left);
  const right = Math.max(0, section.width - radius * section.right);
  // At this z the hero may stand outside the posts (including their
  // depth), or within the arch. Do not let the west bend pass behind them.
  const edge = gateX + 0.75 * dz;
  const shoulder = edge + (radius + stockadeDepth) / 0.8;
  const opening = gateX + (-slit - 0.8 * dz) / 0.6;
  p.x = Math.min(centre + right, Math.max(centre - left, p.x,
    Math.min(shoulder, opening), edge - crossing / 0.8));
}
