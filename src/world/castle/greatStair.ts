// The great stair at the hall's head (data/castleKeep.ts `STAIR`, `SWEEP`): one wide flight of pale stone up to a landing,
// where the Marshal's seat stands empty under its canopy, and from either side of it a flight that sweeps round against
// the walls to the galleries. Flared steps at its foot, a carpet held by gilt rods, stone balustrades, two stone knights on
// the piers at the foot and two fires on the landing's. Its frame: the keep's; each piece is made for the east side and
// its x turned over by `side` for the west.
import { Attribute, Geometry, Mat4, Node, Outline, PointLight, Vec3, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HALL, INSIDE, STAIR, SWEEP, UPPER } from '../../data/castleKeep';
import { buildFire } from '../fire';
import { standing, walkedPast } from '../solids';
import { balustrade, beam, plate, RAIL, STRING, type KeepOff } from './balustrade';
import { add, at, block, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { vessel } from './furniture';

/** a step's rise, and the landing's height (m) */
const RISE = UPPER.top / (STAIR.steps + SWEEP.steps);
export const LANDING = STAIR.steps * RISE;
/** the great flight's foot (z) */
const FOOT = STAIR.head + STAIR.steps * STAIR.run;
/** how far back the flared steps run round the balustrades' ends (z) */
const FLARED = FOOT - (STAIR.flare.length + 0.2) * STAIR.run;
/** a sweeping flight's line: its quarter turn's length, all of it, and a step's share of it (m) */
const TURN = (SWEEP.r * Math.PI) / 2;
const LONG = TURN + UPPER.north - SWEEP.z;
const TREAD = LONG / SWEEP.steps;
/** the middle of the balustrades, from the hall's middle on the flight and from the turn's on the sweep (m) */
const EDGE = STAIR.half + 0.17;
const INNER = SWEEP.inner - STRING.thick / 2;

/** The floor's height on the great stair at (x, z), or null where it isn't. */
export function stairHeight(x: number, z: number): number | null {
  const out = Math.abs(x);
  if (z >= FOOT || z > UPPER.north && out > STAIR.half + STAIR.flare[0] || z < -INSIDE.z - 1 || out > HALL.half + 0.2) return null;
  if (z <= STAIR.head && out <= SWEEP.x) return LANDING;
  const step = Math.min(STAIR.steps, Math.ceil((FOOT - z) / STAIR.run - 1e-6));
  if (z > STAIR.head && out <= STAIR.half + 0.05) return step * RISE;
  if (z > FLARED) {
    for (let k = Math.min(step, STAIR.flare.length); k > 0; k--) if (out <= STAIR.half + STAIR.flare[k - 1]) return k * RISE;
  }
  const dx = out - SWEEP.x, dz = SWEEP.z - z;
  if (dx < 0) return null;
  let along: number;
  if (dz > 0) {
    if (Math.hypot(dx, dz) < SWEEP.inner) return null;
    along = Math.atan2(dx, dz) * SWEEP.r;
  } else {
    if (dx < SWEEP.inner || z > UPPER.north) return null;
    along = TURN - dz;
  }
  return LANDING + Math.max(1, Math.min(SWEEP.steps, Math.ceil(along / TREAD - 1e-6))) * RISE;
}

/** The way up it to the gallery on `side`, for whoever walks there. */
export function stairWay(side: number): [number, number][] {
  const way: [number, number][] = [[0, FOOT + 0.6], [0, STAIR.head - 0.45]];
  for (let k = 0; k <= 6; k++) {
    const [x, , z] = onSweep((k / 6) * TURN, SWEEP.r - (k ? 0 : 0.35)).toArray();
    way.push([side * x, z]);
  }
  way.push([side * (SWEEP.x + SWEEP.r), UPPER.north + 0.6]);
  return way;
}

/** The point `along` a sweeping flight's line, `from` the turn's middle (m), on the floor. */
function onSweep(along: number, from: number): Vec3 {
  if (along > TURN) return new Vec3(SWEEP.x + from, 0, SWEEP.z + along - TURN);
  const angle = along / SWEEP.r;
  return new Vec3(SWEEP.x + from * Math.sin(angle), 0, SWEEP.z - from * Math.cos(angle));
}
/** how far from the turn's middle the walls are, `along` the flight (a little into them) */
function toWall(along: number): number {
  const reach = HALL.half - SWEEP.x + 0.03;
  if (along > TURN) return reach;
  const angle = along / SWEEP.r;
  return Math.min(reach / Math.max(1e-4, Math.sin(angle)), (INSIDE.z + SWEEP.z + 0.03) / Math.max(1e-4, Math.cos(angle)));
}
/** how high the steps' edges are `along` a sweeping flight */
const sweepEdge = (along: number): number => LANDING + RISE * Math.min(SWEEP.steps, along / TREAD + 1);

/** A surface between two lines of points, its stones laid by its length, facing `way`. */
function ribbon(one: readonly Vec3[], other: readonly Vec3[], way: Vec3): Geometry {
  const n = one.length;
  const [position, uv, index]: [number[], number[], number[]] = [[], [], []];
  let run = 0;
  for (let k = 0; k < n; k++) {
    if (k) run += one[k].distanceTo(one[k - 1]);
    position.push(...one[k].toArray(), ...other[k].toArray());
    uv.push(run * 0.5, one[k].y * 0.5, run * 0.5, one[k].y * 0.5 + one[k].distanceTo(other[k]) * 0.5);
  }
  const middle = n >> 1;
  const facing = one[middle].clone().sub(one[middle - 1]).cross(other[middle].clone().sub(one[middle])).dot(way) > 0;
  for (let k = 0; k + 1 < n; k++) {
    const [a, b, c, d] = [k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 3];
    index.push(...(facing ? [a, b, d, a, d, c] : [a, d, b, a, c, d]));
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(position), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A moulding run `up` over the sweep's inner edge: its section (across, up) carried along the flight. */
function moulded(parent: Node, side: number, section: readonly (readonly [number, number])[], up: number, material: Material): void {
  const steps = 26;
  const line = ([across, high]: readonly [number, number]): Vec3[] => Array.from({ length: steps + 1 }, (_, k) => {
    const along = (k / steps) * LONG;
    const p = onSweep(along, INNER + across);
    return new Vec3(p.x * side, sweepEdge(along) + up + high, p.z);
  });
  const middle = onSweep(TURN / 2, 1).sub(onSweep(TURN / 2, 0));
  section.forEach((from, k) => {
    const to = section[(k + 1) % section.length];
    // (out of the section: across it by its edge's turned-over way)
    const [ox, oy] = [to[1] - from[1], from[0] - to[0]];
    const sign = ox * ((from[0] + to[0]) / 2) + oy * ((from[1] + to[1]) / 2 - section.reduce((sum, p) => sum + p[1], 0) / section.length) < 0 ? -1 : 1;
    add(parent, ribbon(line(from), line(to), new Vec3(side * middle.x * ox * sign, oy * sign, middle.z * ox * sign)), material);
  });
}

/** A piece of a sweeping flight's floor from `s0` to `s1` along it, `high` thick, its foot at `y`. */
function wedge(parent: Node, side: number, s0: number, s1: number, inner: number, outer: number | null, y: number, high: number, material: Material): void {
  const points: Vec3[] = [];
  const n = 5;
  for (let k = 0; k <= n; k++) points.push(onSweep(s0 + ((s1 - s0) * k) / n, inner));
  const corner = TURN / 2;
  for (let k = n; k >= 0; k--) {
    const along = s0 + ((s1 - s0) * k) / n;
    points.push(onSweep(along, outer ?? toWall(along)));
    const next = s0 + ((s1 - s0) * (k - 1)) / n;
    if (outer === null && k && along > corner + 1e-6 && next < corner - 1e-6) points.push(onSweep(corner, toWall(corner)));
  }
  const outline = new Outline();
  points.forEach((p, k) => (k ? outline.lineTo(p.x * side, -p.z) : outline.moveTo(p.x * side, -p.z)));
  const geometry = shapes.extrude(outline, { depth: high, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
  add(parent, geometry, material, 0, y, 0);
}

/** the carpet: its half width, its gilt edge's, and how thick each is (m) */
const CARPET = { half: 1.0, sweep: 0.75, layers: [[0.07, 0.008], [0, 0.014]] } as const;

/** The great flight: its steps, the lowest flared and rounded, and the carpet up them. */
function flight(node: Node, mats: CastleMats): void {
  for (let k = 1; k <= STAIR.steps; k++) {
    const flare = STAIR.flare[k - 1];
    const front = FOOT - (k - 1) * STAIR.run + 0.03;
    const back = flare ? FLARED - k * 0.004 : front - STAIR.run - (k < STAIR.steps ? 0.13 : 0.028);
    const half = STAIR.half + (flare ?? 0.06 + (k % 2) * 0.003);
    const round = flare ? 0.24 : 0;
    const outline = new Outline();
    outline.moveTo(-half, -back);
    outline.lineTo(half, -back);
    for (let c = 0; c <= (round ? 6 : 0); c++) {
      const angle = (c / 6) * (Math.PI / 2);
      outline.lineTo(half - round + Math.cos(angle) * round, -front + round - Math.sin(angle) * round);
    }
    for (let c = round ? 6 : 0; c >= 0; c--) {
      const angle = (c / 6) * (Math.PI / 2);
      outline.lineTo(-half + round - Math.cos(angle) * round, -front + round - Math.sin(angle) * round);
    }
    const top = k * RISE;
    // (a nosing over the step's face)
    const slab = shapes.extrude(outline, { depth: RISE + 0.02, bevelEnabled: false }).rotateX(-Math.PI / 2);
    add(node, slab, mats.marble, 0, top - RISE - 0.02, 0);
    const next = k < STAIR.steps ? 0.03 : 0;
    CARPET.layers.forEach(([more, thick], layer) => {
      const material = layer ? mats.blue : mats.gold;
      const tread = STAIR.run + thick - next + more * 0.06;
      const wide = (CARPET.half + more) * 2;
      add(node, shapes.box(wide, thick, tread), material, 0, top + thick / 2, front + thick - tread / 2).castShadow = false;
      add(node, shapes.box(wide, RISE - 0.004 - more * 0.04, thick), material, 0, top - RISE / 2 - 0.002, front + thick / 2).castShadow = false;
    });
    pole(node, new Vec3(-1.14, top - RISE + 0.024, front + 0.024), new Vec3(1.14, top - RISE + 0.024, front + 0.024), 0.014, mats.gold, 8).castShadow = false;
  }
  // --- its strings, solid to the floor, and the balustrades on them ---
  const foot = FOOT - 2.4 * STAIR.run;
  const edgeAt = (z: number): number => Math.min(LANDING, RISE + ((FOOT - z) / STAIR.run) * RISE);
  const line = new Outline();
  line.moveTo(STAIR.head, 0);
  line.lineTo(foot, 0);
  line.lineTo(foot, edgeAt(foot) + STRING.over);
  line.lineTo(STAIR.head, LANDING + RISE + STRING.over);
  for (const side of [-1, 1]) {
    add(node, plate(line, STRING.thick).rotateY(-Math.PI / 2), mats.marble, side * EDGE, 0, 0);
    const a = new Vec3(side * EDGE, edgeAt(foot) + STRING.over + 0.03, foot);
    const b = new Vec3(side * EDGE, LANDING + RISE + STRING.over + 0.03, STAIR.head);
    beam(node, a, b, STRING.thick + 0.1, 0.08, mats.marble);
    balustrade(node, mats, a.setY(a.y + 0.03), b.setY(b.y + 0.03));
  }
}

/** One of the two sweeping flights: its steps to the wall, its carpet, the round wall under its inner edge, its balustrade. */
function sweep(node: Node, mats: CastleMats, side: number): void {
  for (let k = 1; k <= SWEEP.steps; k++) {
    const front = (k - 1) * TREAD - (k > 1 ? 0.03 : 0);
    const back = Math.min(LONG, k * TREAD + 0.1);
    const top = LANDING + k * RISE;
    wedge(node, side, front, back, SWEEP.inner - 0.05, null, top - RISE - 0.02, RISE + 0.02, mats.marble);
    CARPET.layers.forEach(([more, thick], layer) => {
      const material = layer ? mats.blue : mats.gold;
      const end = k < SWEEP.steps ? k * TREAD - 0.045 - more * 0.06 : LONG;
      const half = CARPET.sweep + more;
      wedge(node, side, front - thick, end, SWEEP.r - half, SWEEP.r + half, top + 0.0005 + layer * 0.003, thick - layer * 0.003, material);
      const face = onSweep(front - thick / 2, SWEEP.r);
      const riser = add(node, shapes.box(half * 2, RISE - 0.004 - more * 0.04, thick), material, face.x * side, top - RISE / 2 - 0.002, face.z);
      riser.rotation.y = -side * (Math.min(front, TURN) / SWEEP.r) + Math.PI / 2;
      riser.castShadow = false;
    });
    // (a rod before it, along the riser)
    const turned = Math.min(front, TURN) / SWEEP.r;
    const [from, to] = [SWEEP.r - CARPET.sweep - 0.13, SWEEP.r + CARPET.sweep + 0.13].map((r) => {
      const p = onSweep(front, r).sub(new Vec3(Math.cos(turned) * 0.026, 0, Math.sin(turned) * 0.026));
      return new Vec3(p.x * side, top - RISE + 0.024, p.z);
    });
    pole(node, from, to, 0.014, mats.gold, 8).castShadow = false;
  }
  // --- the round wall under it: its face to the hall, the string's back over the steps ---
  const lines = [INNER - STRING.thick / 2, INNER + STRING.thick / 2].map((from) => {
    const foot: Vec3[] = [], head: Vec3[] = [];
    for (let k = 0; k <= 26; k++) {
      const along = (k / 26) * LONG;
      const p = onSweep(along, from);
      foot.push(new Vec3(p.x * side, from < INNER ? 0 : sweepEdge(along) - RISE * 1.6, p.z));
      head.push(new Vec3(p.x * side, sweepEdge(along) + STRING.over, p.z));
    }
    return { foot, head };
  });
  const outward = onSweep(TURN / 2, 1).sub(onSweep(TURN / 2, 0)).multiply(new Vec3(side, 1, 1));
  add(node, ribbon(lines[0].foot, lines[0].head, outward.clone().negate()), mats.marble);
  add(node, ribbon(lines[1].foot, lines[1].head, outward), mats.marble);
  const wide = STRING.thick / 2 + 0.05;
  moulded(node, side, [[-wide, 0], [wide, 0], [wide, 0.05], [wide - 0.04, 0.09], [-wide + 0.04, 0.09], [-wide, 0.05]], STRING.over - 0.01, mats.marble);
  moulded(node, side, [[-0.05, -0.1], [0.05, -0.1], [0.1, -0.03], [0.1, 0.02], [0.05, 0.05], [-0.05, 0.05], [-0.1, 0.02], [-0.1, -0.03]],
    STRING.over + 0.94, mats.marble);
  // (a plinth along its foot, and a moulding under its string)
  const band = (out: number, low: (along: number) => number, high: (along: number) => number): void => {
    const line = (from: number, y: (along: number) => number): Vec3[] => Array.from({ length: 27 }, (_, k) => {
      const p = onSweep((k / 26) * LONG, from);
      return new Vec3(p.x * side, y((k / 26) * LONG), p.z);
    });
    const face = INNER - STRING.thick / 2;
    add(node, ribbon(line(face - out, low), line(face - out, high), outward.clone().negate()), mats.marble);
    add(node, ribbon(line(face - out, high), line(face, high), new Vec3(0, 1, 0)), mats.marble);
    add(node, ribbon(line(face - out, low), line(face, low), new Vec3(0, -1, 0)), mats.marble);
  };
  band(0.07, () => 0, () => 0.34);
  band(0.045, () => 0.34, () => 0.4);
  band(0.05, (along) => sweepEdge(along) - 0.3, (along) => sweepEdge(along) - 0.22);
  const count = Math.round(LONG / RAIL.gap);
  for (let k = 0; k < count; k++) {
    const along = ((k + 0.5) / count) * LONG;
    if (along < 0.2) continue;
    const p = onSweep(along, INNER);
    add(node, RAIL.turned(), mats.marble, p.x * side, sweepEdge(along) + STRING.over + 0.07, p.z);
  }
  // --- under its head, a door to what's kept there ---
  const middle = side * (SWEEP.x + SWEEP.inner + HALL.half) / 2;
  block(node, HALL.half - SWEEP.x - SWEEP.inner + 0.24, UPPER.top - 0.24, 0.12, middle, 0, UPPER.north - 0.07, mats.plaster);
  const door = new Node();
  door.position.set(middle, 0, UPPER.north);
  node.add(door);
  block(door, 0.98, 2.0, 0.05, 0, 0, 0.01, mats.timber);
  block(door, 0.82, 1.9, 0.05, 0, 0.02, 0.03, mats.planks);
  for (const y of [0.35, 1.5]) block(door, 0.74, 0.07, 0.03, 0.03, y, 0.055, mats.iron);
  add(door, shapes.torus(0.06, 0.012, 6, 14), mats.iron, 0.28, 1.0, 0.065);
}

/** A stone pier with its base and its cap, from the floor at `y`. */
function pier(node: Node, mats: CastleMats, x: number, y: number, z: number, side: number, high: number): void {
  block(node, side + 0.12, 0.14, side + 0.12, x, y, z, mats.marble);
  block(node, side, high - 0.01, side, x, y + 0.01, z, mats.marble);
  block(node, side + 0.09, 0.07, side + 0.09, x, y + high - 0.09, z, mats.marble);
  block(node, side + 0.16, 0.07, side + 0.16, x, y + high - 0.02, z, mats.marble);
}

/** A knight in stone, his hands on his sword's hilt, his face to +z, his foot at 0. */
export function stoneKnight(node: Node, mats: CastleMats): void {
  const stone = mats.marble;
  vessel(node, [[0.25, 0], [0.25, 0.06], [0.2, 0.08], [0.24, 0.12], [0.2, 0.5], [0.155, 0.82], [0.2, 1.05], [0.215, 1.17], [0.13, 1.28], [0.07, 1.31]], 0, 0, 0, stone, 18);
  add(node, shapes.sphere(0.115, 16, 12), stone, 0, 1.42, 0).scale.set(0.92, 1.2, 1);
  add(node, shapes.cone(0.12, 0.13, 16), stone, 0, 1.59, 0);
  block(node, 0.15, 0.022, 0.02, 0, 1.425, 0.108, mats.dark);
  block(node, 0.022, 0.13, 0.03, 0, 1.31, 0.105, stone);
  for (const s of [-1, 1]) {
    add(node, shapes.sphere(0.09, 12, 10), stone, s * 0.22, 1.18, 0);
    pole(node, new Vec3(s * 0.235, 1.16, 0), new Vec3(s * 0.24, 0.93, 0.1), 0.055, stone, 10);
    pole(node, new Vec3(s * 0.24, 0.93, 0.1), new Vec3(s * 0.035, 0.96, 0.29), 0.047, stone, 10);
  }
  add(node, shapes.sphere(0.065, 10, 8), stone, 0, 0.965, 0.29);
  block(node, 0.05, 0.84, 0.022, 0, 0.09, 0.29, stone);
  block(node, 0.28, 0.035, 0.04, 0, 0.88, 0.29, mats.gold);
  add(node, shapes.sphere(0.035, 10, 8), mats.gold, 0, 1.05, 0.29);
}

/** The canopy over the Marshal's seat: a gilt crown on the wall and her blue drawn back from under it. */
export function canopy(wall: Node, mats: CastleMats, y: number): void {
  add(wall, shapes.cylinder(0.62, 0.56, 0.16, 28, 1, false, -Math.PI / 2, Math.PI), mats.gold, 0, y + 3.35, 0.02);
  for (let k = 0; k < 7; k++) {
    const angle = -Math.PI / 2 + ((k + 0.5) / 7) * Math.PI;
    add(wall, shapes.cone(0.05, 0.2, 4), mats.gold, Math.sin(angle) * 0.58, y + 3.53, Math.cos(angle) * 0.58 + 0.02);
  }
  for (const side of [-1, 1]) {
    // (gathered at the crown, drawn in where it's tied, let fall beside the seat)
    const near: Vec3[] = [], far: Vec3[] = [];
    for (let k = 0; k <= 14; k++) {
      const share = k / 14;
      const tied = Math.exp(-(((share - 0.62) / 0.16) ** 2));
      const across = 0.12 + 0.78 * Math.min(1, share * 1.55) ** 0.7;
      near.push(new Vec3(side * (across - 0.1 - 0.12 * (1 - tied) * share), y + 3.27 - share * 3.2, 0.5 - 0.3 * share - tied * 0.05));
      far.push(new Vec3(side * (across + 0.12 + 0.22 * (1 - tied) * share), y + 3.27 - share * 3.2, 0.06));
    }
    add(wall, ribbon(near, far, new Vec3(-side, 0, 0.4)), mats.blue);
    add(wall, shapes.torus(0.12, 0.022, 6, 18), mats.gold, side * 0.83, y + 1.3, 0.15).rotation.y = Math.PI / 2;
  }
}

/** The great stair built: gives what keeps a body on it. */
export function greatStair(yard: Yard): KeepOff[] {
  const { group, mats, obstacles, updaters } = yard;
  const node = new Node();
  node.name = 'great stair';
  group.add(node);
  flight(node, mats);
  block(node, SWEEP.x * 2 + 0.1, LANDING, INSIDE.z + STAIR.head + 0.03, 0, 0, (STAIR.head - INSIDE.z - 0.03) / 2, mats.marble);
  // (the landing's carpet, from wall flight to wall flight, and the great flight's on to the seat)
  for (const [more, thick, material] of [[0.07, 0.008, mats.gold], [0, 0.014, mats.blue]] as const) {
    const lift = more ? 0.001 : 0.004;
    const [z0, z1] = [STAIR.head + 0.02 - more * 0.06, STAIR.head - 1.95 - more];
    add(node, shapes.box((CARPET.half + more) * 2, thick, z0 - z1), material, 0, LANDING + thick / 2 + lift, (z0 + z1) / 2).castShadow = false;
  }
  walkedPast(node);
  for (const side of [-1, 1]) {
    const turn = new Node();
    turn.name = 'sweeping stair';
    group.add(turn);
    sweep(turn, mats, side);
    walkedPast(turn);
    // --- a knight on the pier at its foot, a fire on the one at the landing ---
    const [kx, kz] = [side * (EDGE + 0.113), FOOT - 2.1 * STAIR.run];
    const foot = at(yard, 'stone knight', kx, kz);
    pier(foot, mats, 0, 0, 0, 0.56, 1.75);
    const knight = new Node();
    knight.position.y = 1.8;
    foot.add(knight);
    stoneKnight(knight, mats);
    standing(foot, group, obstacles, { one: true });
    const [fx, fz] = [side * (EDGE + 0.093), STAIR.head - 0.1];
    const fire = at(yard, 'stair fire', fx, fz);
    pier(fire, mats, 0, LANDING - 0.4, 0, 0.36, 1.75);
    vessel(fire, [[0.08, 0], [0.05, 0.08], [0.2, 0.2], [0.28, 0.32], [0.255, 0.31], [0.16, 0.22], [0, 0.21]], 0, LANDING + 1.4, 0, mats.gold, 20);
    walkedPast(fire);
    buildFire(group, {
      at: new Vec3(fx, LANDING + 1.62, fz), radius: 0.2, height: 0.5, dish: 0.05, light: new PointLight(0xff9148, 0, 1, 2), intensity: 0,
      smoke: 0.15, smokeColour: 0x3a3634, embers: 1.2, glow: 0.6, bowl: [[-0.1, 0.05], [0, 0.2], [0.08, 0.27]],
    }, updaters);
  }
  return offs();
}

/** What holds a body to the steps, on whichever floor he is, and out from under the flights. */
function offs(): KeepOff[] {
  const found: KeepOff[] = [];
  const wall = (name: string, a: Vec3, b: Vec3, thick: number, aloft?: boolean): void => {
    const long = a.distanceTo(b);
    const turn = Math.atan2(b.x - a.x, b.z - a.z);
    const at = new Mat4().makeRotationY(turn).setPosition((a.x + b.x) / 2, HALL.high / 2, (a.z + b.z) / 2);
    found.push({ name, aloft, geometry: shapes.box(thick, HALL.high, long + 0.04), at });
  };
  for (const side of [-1, 1]) {
    const flip = (p: Vec3): Vec3 => p.setX(p.x * side);
    wall("the great stair's side", new Vec3(side * EDGE, 0, FOOT - 2.4 * STAIR.run), new Vec3(side * EDGE, 0, STAIR.head - 0.2), STRING.thick);
    const parts = 8;
    for (let k = 0; k < parts; k++) {
      wall("the sweeping stair's side", flip(onSweep((k / parts) * LONG, INNER)), flip(onSweep(((k + 1) / parts) * LONG, INNER)), STRING.thick);
    }
    const z = UPPER.north - 0.06;
    wall("under the stair's head", new Vec3(side * (SWEEP.x + SWEEP.inner - 0.2), 0, z), new Vec3(side * (HALL.half + 0.3), 0, z), 0.12, false);
  }
  return found;
}
