// Where the castle's stones go (data/houses/castle.ts: its sizes): a square curtain wall with a gate in its front, a
// round tower at each corner, a keep in the middle, battlements along every top and boulders strewn round the outside,
// every wall laid course by course in running bond from its kinds of stone (world/castlePieces.ts), each stone placed
// once, turned and tinted. What's behind the stones (the walls' cores, the towers', the keep's and the walks along
// the tops) is plain boxes and cylinders. What holds a body back is circles (the room's obstacles): a room's wall is
// how far a body may go out along each ray from its middle, which a keep in the middle and a ring of walls round it
// can't be, so a wall is a row of circles along its middle, a tower one, the keep a ring of them and a boulder its own.
import { CASTLE } from '../data/houses/castle';
import type { StoneKind } from './castlePieces';
import type { Obstacle } from '../types';
import { HALL, layKeep } from './castleKeep';
import { layVault, VAULT_KINDS } from './castleVault';

/** the height of a course and the joint between stones (m) */
const COURSE = 0.5, JOINT = 0.015;
/** how far a stone's face stands out of the core behind it (m) */
const PROUD = 0.05;
/** a stone's depth into the wall (m) */
const DEPTH = 0.6;
/** the foot of every wall, tower and the keep stepped out course by course (a plinth: how many courses, how far
 *  each steps), and its top course corbelled out under its battlements (m): the shadow lines a wall is read by */
const PLINTH = { courses: 4, step: 0.12 }, CORBEL = 0.22;
/** how far the plinth stands out of a wall's face at its foot (m) */
export const PLINTH_OUT = PLINTH.courses * PLINTH.step;
/** How far the course at `y` stands out of its wall's face, in a wall `high` m high (m). */
function outAt(y: number, high: number): number {
  const course = Math.floor(y / COURSE);
  if (course < PLINTH.courses) return (PLINTH.courses - course) * PLINTH.step;
  return y > high - COURSE ? CORBEL : 0;
}

/** a wall stone of `long` m and its seed: its face alone seen */
const walling = (long: number, seed: number): StoneKind =>
  ({ size: [long, COURSE - JOINT, DEPTH], round: seed % 2 ? 0.012 : 0.01, seed, open: true });
/** The kinds of stone: the walls' three lengths of four seeds each (so no stone's marks repeat every few stones), the
 *  towers', the battlements', the boulders', the gate's lintel and the paving on the tops. */
export const KINDS: StoneKind[] = [
  ...[11, 12, 13, 14].map((seed) => walling(1.2, seed)),
  ...[15, 16, 17, 18].map((seed) => walling(0.9, seed)),
  ...[19, 51, 52, 53].map((seed) => walling(0.65, seed)),
  ...[21, 22, 23].map((seed) => walling(0.8, seed)),
  // (battlements, seen whole from the walk behind them and from no nearer than their foot below: coarser rows; the
  // first, the rest at the list's end)
  { size: [1.1, 0.9, DEPTH], round: 0.014, seed: 31, rows: { across: 0.004, along: 0.008 } },
  // (boulders: limestone broken out in slabs, flatter than they're long, half in the ground)
  { size: [2.4, 1.6, 2], round: 0.04, seed: 41, boulder: { cells: 96 } },
  { size: [1.6, 1.1, 1.3], round: 0.03, seed: 42, boulder: { cells: 96 } },
  { size: [3.0, 1.8, 2.4], round: 0.05, seed: 43, boulder: { cells: 110 } },
  // (the gate's lintel, two courses high and running past each jamb by 0.9 m; and a paving slab)
  { size: [CASTLE.wall.gate.wide + 1.8, 2 * COURSE - JOINT, DEPTH], round: 0.014, seed: 61, open: true,
    rows: { across: 0.004, along: 0.012 } },
  { size: [0.9, 0.14, 0.65], round: 0.004, seed: 71, plain: true, rows: { across: 0.006, along: 0.012 } },
  // (a tower's last course, seen from its top: its back too)
  { ...walling(0.8, 24), open: false },
  { size: [1.0, 0.82, DEPTH], round: 0.014, seed: 32, rows: { across: 0.004, along: 0.008 } },
  { size: [1.2, 0.95, DEPTH], round: 0.014, seed: 33, rows: { across: 0.004, along: 0.008 } },
  // (the keep's door's lintel, two courses high, and a window's, its sill too: each over the opening, its reveals
  // and half a stone more each side)
  { size: [HALL.door.wide + 2 * (DEPTH - PROUD) + 0.6, 2 * COURSE - JOINT, DEPTH], round: 0.014, seed: 62, open: true,
    rows: { across: 0.004, along: 0.012 } },
  { size: [HALL.window.wide + 2 * (DEPTH - PROUD) + 0.6, COURSE - JOINT, DEPTH], round: 0.012, seed: 63, open: true },
  // (the hall's vault's: its columns, pilasters, arches and ribs)
  ...VAULT_KINDS,
];
/** which kinds a wall's courses take (indices into `KINDS`), the towers', the battlements', the boulders', the
 *  lintel's, the paving's and a tower's last course's */
const WALL = [...Array(12).keys()], TOWER = [12, 13, 14], MERLONS = [15, 22, 23], BOULDERS = [16, 17, 18], LINTEL = 19;
const PAVING = 20, TOWER_TOP = 21, DOOR_LINTEL = 24, WINDOW_LINTEL = 25;
/** how far each boulder's middle stands above the ground, of its height: the rest buried */
export const BOULDER_UP = -0.04;
/** a paving slab's joint (m) */
const PAVE_JOINT = 0.012;

/** A stone placed: its kind, its middle (m), its turn about the up axis, its tint's lightness and its warmth (a
 *  little more red and less blue where above 0). */
export interface Placed {
  kind: number; x: number; y: number; z: number; turn: number; shade: number; warm: number;
  /** over the keep's hall: left out from above while he's in it */
  top?: boolean;
  /** turned round its own face's axis after its turn (an arch's stone, along its curve) */
  tilt?: number;
}
/** A plain box behind the stones (m: middle and size), or a cylinder (middle, radius and height). */
export type Core = { box: [number, number, number, number, number, number]; top?: boolean }
  | { cylinder: [number, number, number, number, number]; top?: boolean };

/** A seeded generator in [0, 1). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** how far apart a wall's circles are along it (m) */
const SOLID_STEP = 0.8;

/** The castle's stones, cores and the circles that hold a body back. */
export function castleLayout(): { stones: Placed[]; cores: Core[]; solid: Obstacle[] } {
  const random = seeded(CASTLE.seed);
  const stones: Placed[] = [];
  const cores: Core[] = [];
  const solid: Obstacle[] = [];
  /** A row of circles of radius `r` from (x0, z0) to (x1, z1). */
  const row = (x0: number, z0: number, x1: number, z1: number, r: number, h: number): void => {
    const count = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / SOLID_STEP));
    for (let i = 0; i <= count; i++) {
      solid.push({ x: x0 + (x1 - x0) * i / count, z: z0 + (z1 - z0) * i / count, r, h });
    }
  };
  // (a stone's tint: a cool grey or a warm ochre, one in eight weathered darker)
  const shade = (): number => random() < 0.1 ? 0.74 + random() * 0.06 : 0.82 + random() * 0.2;
  const warmth = (): number => random() < 0.45 ? -(0.01 + random() * 0.03) : 0.02 + random() * 0.05;
  const pick = (from: number[]): number => from[Math.floor(random() * from.length)];
  /** A run of a course from (x0, z0) along the unit (dx, dz) for `length` m, the stones' faces toward (nx, nz):
   *  past its end where it runs on into a tower (`fit` false), or its last stone's end flush with it (`fit`, a corner
   *  of the keep: that stone then laid over the one before it by what it's too long, never a hole). */
  const run = (x0: number, z0: number, dx: number, dz: number, nx: number, nz: number, length: number, y: number,
    offset: number, fit = false, out = 0): void => {
    let along = -offset;
    const back = DEPTH / 2 - PROUD - out;
    const lay = (kind: number, middle: number): void => {
      stones.push({
        kind, x: x0 + dx * middle - nx * back, y, z: z0 + dz * middle - nz * back,
        turn: Math.atan2(nx, nz), shade: shade(), warm: warmth(),
      });
    };
    while (along < length) {
      let kind = pick(WALL);
      let long = KINDS[kind].size[0];
      if (fit && along + long > length) {
        // (the shortest stone as long as what's left, or the longest; its end on the run's)
        const left = length - along;
        kind = WALL.reduce((best, k) => {
          const size = KINDS[k].size[0], bestSize = KINDS[best].size[0];
          return (size >= left && (bestSize < left || size < bestSize)) || (bestSize < left && size > bestSize)
            ? k : best;
        }, WALL[0]);
        long = KINDS[kind].size[0];
        lay(kind, length - long / 2);
        return;
      }
      const middle = along + long / 2;
      along += long + JOINT;
      if (middle + long / 2 < 0) continue;
      lay(kind, middle);
    }
  };
  const { half, thick, high, gate } = CASTLE.wall;
  const tower = CASTLE.tower;
  // --- the curtain wall: each side's two faces, from tower to tower, the front's split by its gate ---
  const reach = half - tower.radius + 1.5;
  const sides = [
    { cx: 0, cz: -half, dx: 1, dz: 0, nx: 0, nz: -1, front: true },
    { cx: 0, cz: half, dx: -1, dz: 0, nx: 0, nz: 1, front: false },
    { cx: half, cz: 0, dx: 0, dz: 1, nx: 1, nz: 0, front: false },
    { cx: -half, cz: 0, dx: 0, dz: -1, nx: -1, nz: 0, front: false },
  ];
  for (const side of sides) {
    for (const facing of [1, -1]) {
      const nx = side.nx * facing, nz = side.nz * facing;
      const fx = side.cx + nx * thick / 2, fz = side.cz + nz * thick / 2;
      for (let course = 0; course * COURSE < high; course++) {
        const y = course * COURSE + COURSE / 2;
        const offset = course % 2 ? 0.45 : 0;
        if (side.front && y < gate.high + 2 * COURSE) {
          // (from each jamb out to the towers, so the gate's edges are whole stones; over it from the lintel's ends)
          const from = y < gate.high ? gate.wide / 2 : KINDS[LINTEL].size[0] / 2 + JOINT;
          run(fx + from, fz, 1, 0, nx, nz, reach - from, y, 0, false, outAt(y, high));
          run(fx - from, fz, -1, 0, nx, nz, reach - from, y, 0, false, outAt(y, high));
          if (y > gate.high && y < gate.high + COURSE) {
            stones.push({ kind: LINTEL, x: fx, y: gate.high + COURSE, z: fz - nz * (DEPTH / 2 - PROUD),
              turn: Math.atan2(nx, nz), shade: shade(), warm: warmth() });
          }
        } else {
          run(fx - side.dx * reach, fz - side.dz * reach, side.dx, side.dz, nx, nz, reach * 2, y, offset, false,
            outAt(y, high));
        }
      }
    }
    const length = half * 2, core = thick - 2 * (DEPTH - PROUD);
    const wide = side.dx ? length : core, deep = side.dz ? length : core;
    const r = thick / 2 + PLINTH_OUT;
    if (side.front) {
      // (each side of the gate to its jamb, the jamb's corners by small circles of their own, and the plinth's ends
      // beside it)
      for (const sign of [-1, 1]) {
        row(sign * (gate.wide / 2 + r), side.cz, sign * half, side.cz, r, high);
        for (const face of [-1, 1]) {
          row(sign * (gate.wide / 2 + 0.3), side.cz + face * (thick / 2 + 0.15), sign * (gate.wide / 2 + r),
            side.cz + face * (thick / 2 + 0.15), 0.35, high);
        }
        for (const dz of [-r + 0.4, -0.5, 0.5, r - 0.4]) {
          solid.push({ x: sign * (gate.wide / 2 + 0.4), z: side.cz + dz, r: 0.4, h: high });
        }
      }
      const part = (length - gate.wide) / 2;
      cores.push({ box: [-(gate.wide + part) / 2, high / 2, side.cz, part, high, core] });
      cores.push({ box: [(gate.wide + part) / 2, high / 2, side.cz, part, high, core] });
      cores.push({ box: [0, (high + gate.high) / 2, side.cz, gate.wide, high - gate.high, core] });
    } else {
      cores.push({ box: [side.cx, high / 2, side.cz, wide, high, deep] });
      row(side.cx - side.dx * half, side.cz - side.dz * half, side.cx + side.dx * half, side.cz + side.dz * half, r,
        high);
    }
    // (the walk along its top, level with the courses' tops and paved over, the paving's edge its coping, and the
    // battlements on it along its outer edge)
    cores.push({ box: [side.cx, high - 0.1, side.cz, side.dx ? length : thick, 0.2, side.dz ? length : thick] });
    pave(side.cx, side.cz, side.dx ? length : thick, side.dz ? length : thick, high);
    battlements(side.cx + side.nx * (thick / 2 - 0.3 + CORBEL), side.cz + side.nz * (thick / 2 - 0.3 + CORBEL),
      side.dx, side.dz,
      side.nx, side.nz, reach * 2, high);
    if (side.front) {
      // (the gate's jambs: dressed stones through the wall's thickness, their faces toward the way through)
      for (const sign of [-1, 1]) {
        for (let course = 0; course * COURSE < gate.high; course++) {
          run(sign * gate.wide / 2, side.cz - thick / 2, 0, 1, -sign, 0, thick, course * COURSE + COURSE / 2, 0,
            true);
        }
      }
    }
  }
  // --- the towers: courses of stones round each, every other turned half a stone ---
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const cx = sx * half, cz = sz * half;
    for (let course = 0; course * COURSE < tower.high; course++) {
      const y = course * COURSE + COURSE / 2;
      const out = outAt(y, tower.high);
      const count = Math.round(2 * Math.PI * (tower.radius + out) / (KINDS[TOWER[0]].size[0] + JOINT));
      for (let i = 0; i < count; i++) {
        const angle = (i + (course % 2) * 0.5) / count * Math.PI * 2;
        const nx = Math.sin(angle), nz = Math.cos(angle);
        const r = tower.radius - DEPTH / 2 + PROUD + out;
        stones.push({
          kind: y > tower.high - COURSE ? TOWER_TOP : pick(TOWER), x: cx + nx * r, y, z: cz + nz * r, turn: angle,
          shade: shade(), warm: warmth(),
        });
      }
    }
    // (its core up to under its paving)
    const under = tower.high - KINDS[PAVING].size[1];
    cores.push({ cylinder: [cx, under / 2, cz, tower.radius - DEPTH + PROUD, under] });
    // (its top paved level with its last course's tops, every slab whole within the ring of its stones)
    pave(cx, cz, tower.radius * 2, tower.radius * 2, tower.high - 0.1,
      (x, z) => Math.hypot(Math.abs(x - cx) + 0.36, Math.abs(z - cz) + 0.29) < tower.radius - DEPTH + PROUD);
    solid.push({ x: cx, z: cz, r: tower.radius + PROUD + PLINTH_OUT, h: tower.high });
    const ring = Math.round(2 * Math.PI * tower.radius / 2.2);
    for (let i = 0; i < ring; i++) {
      const angle = i / ring * Math.PI * 2;
      const r = tower.radius - 0.3 + CORBEL;
      const kind = pick(MERLONS);
      stones.push({
        kind, x: cx + Math.sin(angle) * r, y: tower.high + KINDS[kind].size[1] / 2,
        z: cz + Math.cos(angle) * r, turn: angle, shade: shade(), warm: warmth(),
      });
    }
  }
  // --- the keep: its hall (world/castleKeep.ts), and battlements on its top; all over the hall left out from above
  // while he's in it ---
  const keep = CASTLE.keep;
  const keepFrom = stones.length;
  layKeep({
    stones, cores, solid, course: COURSE, depth: DEPTH, proud: PROUD, joint: JOINT, outAt, run, row, pave, shade,
    warmth, lintels: { door: DOOR_LINTEL, window: WINDOW_LINTEL }, plinthOut: PLINTH_OUT,
  });
  for (const [nx, nz] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) {
    battlements(nx * (keep.half - 0.3 + CORBEL), nz * (keep.half - 0.3 + CORBEL), -nz, nx, nx, nz, keep.half * 2,
      keep.high + 0.2);
  }
  for (let i = keepFrom; i < stones.length; i++) if (stones[i].y > HALL.high) stones[i].top = true;
  layVault({ stones, cores, solid, shade, warmth, random, first: KINDS.indexOf(VAULT_KINDS[0]) });
  // --- boulders strewn round the outside, none on the way to the gate ---
  // (in heaps where the rock broke out, a few strays between)
  const heaps = Array.from({ length: CASTLE.boulders.heaps }, () => {
    const angle = random() * Math.PI * 2, distance = half + tower.radius + 10 + random() * 34;
    return [Math.sin(angle) * distance, Math.cos(angle) * distance];
  });
  for (let i = 0; i < CASTLE.boulders.count; i++) {
    const [hx, hz] = heaps[i % heaps.length];
    const angle = random() * Math.PI * 2, spread = Math.pow(random(), 1.5) * (i % 9 ? 2.4 : 16);
    const x = hx + Math.sin(angle) * spread, z = hz + Math.cos(angle) * spread;
    if (Math.max(Math.abs(x), Math.abs(z)) < half + thick) continue;
    if (z < -half && Math.abs(x) < 8) continue;
    const kind = pick(BOULDERS);
    solid.push({ x, z, r: Math.min(KINDS[kind].size[0], KINDS[kind].size[2]) * 0.45, h: KINDS[kind].size[1] * 0.8 });
    stones.push({
      kind, x, y: KINDS[kind].size[1] * BOULDER_UP, z, turn: random() * Math.PI * 2, shade: shade() * 0.72,
      warm: warmth(),
    });
  }
  return { stones, cores, solid };

  /** Paving over a top `wide` by `deep` m round (x, z), its surface at `y`: slabs in rows across x, each row
   *  laid half a slab on from the last, those whose middle `keep` refuses left out. */
  function pave(x: number, z: number, wide: number, deep: number, y: number,
    keep: (x: number, z: number) => boolean = () => true): void {
    const [long, high, across] = KINDS[PAVING].size;
    const columns = Math.floor(wide / (long + PAVE_JOINT)), rows = Math.floor(deep / (across + PAVE_JOINT));
    for (let j = 0; j < rows; j++) {
      const shift = j % 2 ? 0.5 : 0, count = columns - (j % 2);
      for (let i = 0; i < count; i++) {
        const px = x + (i + shift - (columns - 1) / 2) * (long + PAVE_JOINT);
        const pz = z + (j - (rows - 1) / 2) * (across + PAVE_JOINT);
        if (!keep(px, pz)) continue;
        stones.push({ kind: PAVING, x: px, y: y + high / 2 - 0.04, z: pz, turn: 0, shade: 0.86 + random() * 0.08,
          warm: 0.02 + random() * 0.02 });
      }
    }
  }

  /** Battlements along a top from its middle (x, z): merlons every 2.2 m, their faces toward (nx, nz). */
  function battlements(x: number, z: number, dx: number, dz: number, nx: number, nz: number, length: number,
    y: number): void {
    const count = Math.floor(length / 2.2);
    for (let i = 0; i < count; i++) {
      const along = (i - (count - 1) / 2) * 2.2;
      const kind = pick(MERLONS);
      stones.push({
        kind, x: x + dx * along, y: y + KINDS[kind].size[1] / 2, z: z + dz * along,
        turn: Math.atan2(nx, nz), shade: shade(), warm: warmth(),
      });
    }
  }
}
