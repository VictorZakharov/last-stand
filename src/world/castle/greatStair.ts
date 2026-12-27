// The great stair at the hall's head (data/castleKeep.ts `STAIR`, `SWEEP`): one wide flight of pale stone up to a landing,
// where the Marshal's seat stands empty under its canopy, and from either side of it a flight that sweeps round against
// the walls to the galleries. Flared steps at its foot, a carpet held by gilt rods, stone balustrades, two stone knights on
// the piers at the foot and two fires on the landing's. Its frame: the keep's; each piece is made for the east side and
// its x turned over by `side` for the west.
import { HALL, INSIDE, STAIR, SWEEP, UPPER } from '../../data/castleKeep';
import { Mat4, Node, Outline, PointLight, Vec3, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { buildFire } from '../fire';
import { standing, walkedPast } from '../solids';
import { balustrade, carried, plate, RAIL, RUN, STRING, type KeepOff } from './balustrade';
import { bowlOfCoals } from './hearths';
import { board, fine, frieze, panel, pull, relief, SECTIONS, strap, trim } from './joinery';
import { add, at, block, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { rug, stairRunner, type Row } from './rugs';
import { flightPanels, sweepPanels } from './stairPanels';
import { EDGE, FOOT, INNER, LANDING, LONG, onSweep, ribbon, RISE, sweepEdge, TREAD, TURN } from './sweepLine';
import { stoneKnight } from './warden';
import { bent, vessel } from './wares';

/** how far back the flared steps run round the balustrades' ends (z) */
const FLARED = FOOT - (STAIR.flare.length + 0.2) * STAIR.run;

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

/** how far from the turn's middle the walls are, `along` the flight (a little into them) */
function toWall(along: number): number {
  const reach = HALL.half - SWEEP.x + 0.03;
  if (along > TURN) return reach;
  const angle = along / SWEEP.r;
  return Math.min(reach / Math.max(1e-4, Math.sin(angle)), (INSIDE.z + SWEEP.z + 0.03) / Math.max(1e-4, Math.cos(angle)));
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

/** the carpet: its half width on the great flight and on a sweep, and how far off the stone it lies (m) */
const CARPET = { half: 0.9, sweep: 0.75, off: 0.007 } as const;
/** how far past the carpet's edge its rods reach, to the eye each end is held in (m) */
const ROD = 0.05;

/** A stair rod across the carpet's foot, each end through an eye and stopped with a knob. */
function rod(node: Node, mats: CastleMats, from: Vec3, to: Vec3): void {
  pole(node, from, to, 0.0125, mats.gold, 8).castShadow = false;
  for (const end of [from, to]) fine(add(node, shapes.sphere(0.024, 9, 7), mats.gold, end.x, end.y, end.z));
}

/** The great flight: its steps, the lowest flared and rounded, and the carpet up them. */
function* flight(node: Node, mats: CastleMats): Generator<void> {
  const rows: Row[] = [];
  for (let k = 1; k <= STAIR.steps; k++) {
    if (k > 1) yield;
    const flare = STAIR.flare[k - 1];
    const front = FOOT - (k - 1) * STAIR.run + 0.03;
    const back = flare ? FLARED - k * 0.004 : front - STAIR.run - (k < STAIR.steps ? 0.13 : 0.06);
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
    // (the last laps the landing by a hair: met edge to edge, the landing's own face showed in the joint as a row of dots)
    add(node, slab, mats.marble, 0, top - RISE - 0.02 + (k < STAIR.steps ? 0 : 0.0018), 0);
    // (the carpet up its face and in over it, to under the next one's nosing)
    const far = k < STAIR.steps ? front - STAIR.run : STAIR.head;
    const line = (y: number, z: number): Row => ({ left: new Vec3(-CARPET.half, y, z), right: new Vec3(CARPET.half, y, z) });
    rows.push(line(top - RISE + CARPET.off, front + CARPET.off), line(top + CARPET.off, front + CARPET.off), line(top + CARPET.off, far + CARPET.off));
    rod(node, mats, new Vec3(-CARPET.half - ROD, top - RISE + 0.024, front + 0.02), new Vec3(CARPET.half + ROD, top - RISE + 0.024, front + 0.02));
  }
  stairRunner(node, mats, rows, CARPET.half * 2);
  // --- its strings, solid to the floor, and the balustrades on them ---
  const foot = FOOT - 2.4 * STAIR.run;
  const edgeAt = (z: number): number => Math.min(LANDING, RISE + ((FOOT - z) / STAIR.run) * RISE);
  const line = new Outline();
  line.moveTo(STAIR.head, 0);
  line.lineTo(foot, 0);
  line.lineTo(foot, edgeAt(foot) + STRING.over);
  line.lineTo(STAIR.head, LANDING + RISE + STRING.over);
  for (const side of [-1, 1]) {
    yield;
    add(node, plate(line, STRING.thick).rotateY(-Math.PI / 2), mats.marble, side * EDGE, 0, 0);
    const a = new Vec3(side * EDGE, edgeAt(foot) + STRING.over + 0.02, foot);
    const b = new Vec3(side * EDGE, LANDING + RISE + STRING.over + 0.02, STAIR.head);
    carried(node, [a, b], RUN.coping, mats.marble);
    balustrade(node, mats, a.setY(a.y + 0.04), b.setY(b.y + 0.04));
    // (a moulded collar where the rail and its course run into the fire's pier, or they read as sawn off short of it)
    const meets = STAIR.head + 0.15;
    const at = a.clone().lerp(b, (foot - meets) / (foot - STAIR.head));
    for (const [y, high] of [[at.y + RAIL.high - 0.15, 0.22], [at.y - 0.11, 0.2]] as const) {
      board(node, 0.27, high, 0.036, side * EDGE, y, meets + 0.014, mats.marble, { ease: 0.013 });
      board(node, 0.225, high - 0.045, 0.02, side * EDGE, y + 0.0225, meets + 0.04, mats.marble, { ease: 0.009 });
    }
  }
  yield;
  flightPanels(node, mats);
}

/** One of the two sweeping flights: its steps to the wall, its carpet, the round wall under its inner edge, its balustrade. */
function* sweep(node: Node, mats: CastleMats, side: number): Generator<void> {
  const rows: Row[] = [];
  for (let k = 1; k <= SWEEP.steps; k++) {
    const front = (k - 1) * TREAD - (k > 1 ? 0.03 : 0);
    const back = Math.min(LONG, k * TREAD + 0.1);
    const top = LANDING + k * RISE;
    wedge(node, side, front, back, SWEEP.inner - 0.05, null, top - RISE - 0.02, RISE + 0.02, mats.marble);
    // (the carpet up its face and round over it)
    const line = (along: number, y: number): Row => {
      const [near, far] = [SWEEP.r - CARPET.sweep, SWEEP.r + CARPET.sweep].map((from) => {
        const p = onSweep(along, from);
        return new Vec3(p.x * side, y, p.z);
      });
      return side > 0 ? { left: far, right: near } : { left: near, right: far };
    };
    const [begins, ends] = [front - CARPET.off, k < SWEEP.steps ? k * TREAD - 0.03 - CARPET.off : LONG];
    rows.push(line(begins, top - RISE + CARPET.off));
    for (let step = 0; step <= 3; step++) rows.push(line(begins + ((ends - begins) * step) / 3, top + CARPET.off));
    // (a rod before it, along the riser)
    const turned = Math.min(front, TURN) / SWEEP.r;
    const [from, to] = [SWEEP.r - CARPET.sweep - ROD, SWEEP.r + CARPET.sweep + ROD].map((r) => {
      const p = onSweep(front, r).sub(new Vec3(Math.cos(turned) * 0.026, 0, Math.sin(turned) * 0.026));
      return new Vec3(p.x * side, top - RISE + 0.024, p.z);
    });
    rod(node, mats, from, to);
    yield;
  }
  stairRunner(node, mats, rows, CARPET.sweep * 2);
  yield;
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
  const over = (up: number): Vec3[] => Array.from({ length: 31 }, (_, k) => {
    const p = onSweep((k / 30) * LONG, INNER);
    return new Vec3(p.x * side, sweepEdge((k / 30) * LONG) + STRING.over + up, p.z);
  });
  carried(node, over(0.02), RUN.coping, mats.marble);
  carried(node, over(0.06), RUN.course, mats.marble);
  carried(node, over(0.06 + RAIL.high - 0.06), RUN.rail, mats.marble);
  yield;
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
  yield;
  sweepPanels(node, mats, side);
  yield;
  const count = Math.round(LONG / RAIL.gap);
  for (let k = 0; k < count; k++) {
    if (k && k % 2 === 0) yield;
    const along = ((k + 0.5) / count) * LONG;
    if (along < 0.2) continue;
    const p = onSweep(along, INNER);
    const turned = RAIL.turned().rotateY(-side * (Math.min(along, TURN) / SWEEP.r));
    add(node, turned, mats.marble, p.x * side, sweepEdge(along) + STRING.over + 0.062, p.z);
  }
  // --- under its head, a door to what's kept there ---
  const middle = side * (SWEEP.x + SWEEP.inner + HALL.half) / 2;
  block(node, HALL.half - SWEEP.x - SWEEP.inner + 0.24, UPPER.top - 0.24, 0.12, middle, 0, UPPER.north - 0.07, mats.plaster);
  const door = new Node();
  door.position.set(middle, 0, UPPER.north);
  node.add(door);
  for (const end of [-1, 1]) {
    board(door, 0.15, 2.12, 0.13, end * 0.61, 0, 0.03, mats.trim, { ease: 0.02 });
    board(door, 0.19, 0.2, 0.17, end * 0.61, 0.0025, 0.045, mats.trim, { ease: 0.014 });
  }
  board(door, 1.42, 0.2, 0.14, 0, 2.12, 0.032, mats.trim, { ease: 0.02 });
  trim(door, SECTIONS.cornice, 1.42, 0.1, 0.07, 0.11, 0, 2.31, 0, mats.trim);
  frieze(door, mats, 'palmette', 1.3, 0.13, 0, 2.22, 0.1025, { material: mats.carvedStone });
  board(door, 1.06, 2.06, 0.05, 0, 0, 0.01, mats.timber);
  board(door, 0.86, 1.94, 0.05, 0, 0.01, 0.03, mats.planks);
  panel(door, mats, 'linen', 0.76, 0.92, 0, 0.12, 0.056, { wide: 0.08 });
  panel(door, mats, 'tracery', 0.76, 0.8, 0, 1.1, 0.056, { wide: 0.08 });
  for (const y of [0.24, 1.72]) strap(door, 0.62, -0.42, y, 0.084, 1, mats.iron);
  pull(door, mats, 0.35, 1.1, 0.086, 0.04);
}

/** A stone pier with its base and its cap, from the floor at `y`. */
function* pier(node: Node, mats: CastleMats, x: number, y: number, z: number, side: number, high: number): Generator<void> {
  trim(node, SECTIONS.foot, side, side, 0.07, 0.2, x, y, z - side / 2, mats.marble, false);
  board(node, side, high - 0.01, side, x, y + 0.01, z, mats.marble, { ease: 0.012 });
  trim(node, SECTIONS.cornice, side, side, 0.075, 0.13, x, y + high - 0.1, z - side / 2, mats.marble, false);
  board(node, side + 0.13, 0.03, side + 0.13, x, y + high + 0.02, z, mats.marble);
  // (her arms on a broad one, a band of leaves on a slender)
  for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    yield;
    const [out, sideways] = [Math.cos(turn) * side / 2, Math.sin(turn) * side / 2];
    if (side > 0.5) relief(node, mats, 'device', side * 0.62, side * 0.91, x + sideways, y + high * 0.56, z + out, { turn, material: mats.carvedStone });
    frieze(node, mats, 'palmette', side - 0.05, 0.09, x + sideways, y + high - 0.18, z + out, { turn, material: mats.carvedStone });
  }
}

/** The great stair built: gives what keeps a body on it. */
export function* greatStair(yard: Yard): Generator<void, KeepOff[]> {
  const { group, mats, obstacles, updaters } = yard;
  const node = new Node();
  node.name = 'great stair';
  group.add(node);
  yield* flight(node, mats);
  yield;
  block(node, SWEEP.x * 2 + 0.1, LANDING, INSIDE.z + STAIR.head + 0.03, 0, 0, (STAIR.head - INSIDE.z - 0.03) / 2, mats.marble);
  // (the landing's carpet, from wall flight to wall flight, and the great flight's on to the seat)
  const landing = new Node();
  landing.position.set(0, LANDING, 0);
  node.add(landing);
  rug(landing, mats, 0, STAIR.head - 0.86, 2.9, 1.62, 'indigo');
  walkedPast(node);
  yield;
  for (const side of [-1, 1]) {
    const turn = new Node();
    turn.name = 'sweeping stair';
    group.add(turn);
    yield* sweep(turn, mats, side);
    walkedPast(turn);
    yield;
    // --- a knight on the pier at its foot, a fire on the one at the landing ---
    // (each pier tall and broad enough for its rails, their coping and all, to end in its shaft)
    const [kx, kz] = [side * (EDGE + 0.09), FOOT - 2.1 * STAIR.run];
    const foot = at(yard, 'stone knight', kx, kz);
    yield* pier(foot, mats, 0, 0, 0, 0.56, 2);
    yield;
    const knight = new Node();
    knight.position.y = 2.05;
    foot.add(knight);
    stoneKnight(knight, mats);
    yield;
    standing(foot, group, obstacles, { one: true });
    const [fx, fz] = [side * (EDGE + 0.06), STAIR.head - 0.1];
    const fire = at(yard, 'stair fire', fx, fz);
    yield* pier(fire, mats, 0, LANDING - 0.4, 0, 0.5, 2);
    yield;
    vessel(fire, [[0.08, 0], [0.05, 0.08], [0.2, 0.2], [0.28, 0.32], [0.255, 0.31], [0.16, 0.22], [0, 0.21]], 0, LANDING + 1.65, 0, mats.gold, 28);
    // (chased: gadroons up from its foot, a rolled lip and a row of bosses under it)
    for (let k = 0; k < 20; k++) {
      const round = (k / 20) * TAU, [out, along] = [Math.sin(round), Math.cos(round)];
      const rib = [[0.075, 0.105], [0.142, 0.15], [0.196, 0.2]].map(([r, y]) => new Vec3(out * r, LANDING + 1.65 + y, along * r));
      fine(bent(fire, rib, 0.0125, mats.gold, 6, 6));
      fine(add(fire, shapes.sphere(0.012, 8, 6), mats.gold, out * 0.25, LANDING + 1.65 + 0.265, along * 0.25));
    }
    for (const [r, y, thick] of [[0.274, 0.318, 0.011], [0.215, 0.218, 0.006], [0.054, 0.082, 0.009]]) {
      fine(add(fire, shapes.torus(r, thick, 7, 40).rotateX(Math.PI / 2), mats.gold, 0, LANDING + 1.65 + y, 0));
    }
    bowlOfCoals(fire, mats, 0.198, LANDING + 1.935, side < 0 ? 5 : 9);
    yield;
    walkedPast(fire);
    buildFire(group, {
      at: new Vec3(fx, LANDING + 1.94, fz), radius: 0.2, height: 0.9, dish: 0.03, light: new PointLight(0xff9148, 0, 1, 2), intensity: 0,
      smoke: 0.15, smokeColour: 0x3a3634, embers: 1.6, glow: 0.9, bowl: [[-0.1, 0.05], [0, 0.2], [0.08, 0.27]],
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
