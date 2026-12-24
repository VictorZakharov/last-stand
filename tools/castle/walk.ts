// The floor walked, as plain numbers (its unit tests run in Node): where a body can get to by what's drawn, where it
// gets to by what the game keeps it off, and where the two differ. A floor the eye says is open and the game won't let
// him onto is an unseen wall; the hero standing where something is drawn walks through it.
import {
  cellAt, gridOver, grown, markTriangle, middleOf, patchesOf, type FloorPoint, type Grid,
} from '../lab/page/floorCells.ts';

/** a cell of what's drawn (m) */
const CELL = 0.05;
/** a step of the walk (m) */
const STEP = 0.1;
/** how much wider than the body a gap must look to be one it should pass (m) */
const SPARE = 0.15;
/** how far from where he got to a floor that looks open may be (m): a circle round a square corner keeps him off this */
const NEAR = 0.3;
/** a smaller patch than this (m²), half of what he stands on, is a corner cut, not a floor closed */
const PATCH = 0.32;
/** how near his middle something drawn may come before he's in it (m) */
const INTO = 0.12;

/** Moves a body that has stepped to `at` off what stands there, as the game does. */
export type Resolve = (at: FloorPoint) => void;

/** A place to be walked. */
export interface Ground {
  /** what's drawn at a body's height, each a triangle seen from above */
  drawn: [FloorPoint, FloorPoint, FloorPoint][];
  /** as much again of what's drawn that he may walk past by its builder's word: no floor promised, none denied */
  past?: [FloorPoint, FloorPoint, FloorPoint][];
  /** how far the place reaches from its middle (m) */
  half: FloorPoint;
  /** where he comes in */
  from: FloorPoint;
  radius: number;
  resolve: Resolve;
}

/** A patch of floor at fault: how big (m²) and its middle. */
export interface Patch extends FloorPoint {
  area: number;
}

/** What a walk found. */
export interface Walked {
  /** the floor that looks open (m²), and how much of it he got to */
  open: number;
  reached: number;
  /** what looks open and he can't get to */
  closed: Patch[];
  /** what's drawn where he stood */
  through: Patch[];
  /** whether he gets within `near` (m) of a spot */
  comesTo(spot: FloorPoint, near: number): boolean;
}

/** The cells joined to the one holding `from`, among those `open` says. */
function joined(grid: Grid, from: FloorPoint, open: Uint8Array): Uint8Array {
  const out = new Uint8Array(open.length);
  const start = cellAt(grid, from.x, from.z);
  const patch = patchesOf(grid, open).find((cells) => cells.includes(start));
  if (!patch) throw new Error('walk: where he comes in is itself drawn on');
  for (const cell of patch) out[cell] = 1;
  return out;
}

/** The cells he gets to from `from`, a step at a time. */
function walkedOver(ground: Ground, grid: Grid): Uint8Array {
  const been = new Uint8Array(grid.columns * grid.rows);
  const queue = [cellAt(grid, ground.from.x, ground.from.z)];
  been[queue[0]] = 1;
  while (queue.length) {
    const cell = queue.pop()!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const column = (cell % grid.columns) + dx;
      const row = Math.floor(cell / grid.columns) + dz;
      const next = row * grid.columns + column;
      if (column < 0 || row < 0 || column >= grid.columns || row >= grid.rows || been[next]) continue;
      const wanted = middleOf(grid, next);
      const at = { ...wanted };
      ground.resolve(at);
      if (Math.hypot(at.x - wanted.x, at.z - wanted.z) > STEP / 4) continue;
      been[next] = 1;
      queue.push(next);
    }
  }
  return been;
}

/** The patches of `cells` worth telling, the largest first. */
function told(grid: Grid, cells: Uint8Array): Patch[] {
  return patchesOf(grid, cells).map((patch) => {
    const middles = patch.map((cell) => middleOf(grid, cell));
    const centre = {
      x: middles.reduce((sum, at) => sum + at.x, 0) / middles.length,
      z: middles.reduce((sum, at) => sum + at.z, 0) / middles.length,
    };
    const { x, z } = middles.reduce((best, at) =>
      (Math.hypot(at.x - centre.x, at.z - centre.z) < Math.hypot(best.x - centre.x, best.z - centre.z) ? at : best));
    return { x, z, area: patch.length * grid.size ** 2 };
  }).filter(({ area }) => area >= PATCH).sort((one, other) => other.area - one.area);
}

/** `ground` walked all over. */
export function walkOver(ground: Ground): Walked {
  const { half, from, radius } = ground;
  const fine = gridOver({ x: -half.x, z: -half.z }, half, CELL);
  const marks = new Int32Array(fine.columns * fine.rows);
  for (const [a, b, c] of ground.drawn) markTriangle(fine, marks, a, b, c, 1);
  const drawn = Uint8Array.from(marks);
  for (const [a, b, c] of ground.past ?? []) markTriangle(fine, marks, a, b, c, 1);
  const clear = grown(fine, Uint8Array.from(marks), radius + SPARE).map((taken) => (taken ? 0 : 1));
  const open = joined(fine, from, clear);

  const coarse = gridOver({ x: -half.x, z: -half.z }, half, STEP);
  const been = walkedOver(ground, coarse);
  const stood = new Uint8Array(fine.columns * fine.rows);
  been.forEach((yes, cell) => {
    if (!yes) return;
    const at = middleOf(coarse, cell);
    stood[cellAt(fine, at.x, at.z)] = 1;
  });
  const got = grown(fine, stood, NEAR);
  const into = grown(fine, stood, INTO);
  const count = (cells: Uint8Array): number => cells.reduce((sum, yes) => sum + yes, 0) * CELL ** 2;
  return {
    open: count(open),
    reached: count(open.map((yes, cell) => yes & got[cell])),
    closed: told(fine, open.map((yes, cell) => (yes && !got[cell] ? 1 : 0))),
    through: told(fine, drawn.map((yes, cell) => yes & into[cell])),
    comesTo: ({ x, z }, near) => been.some((yes, cell) => {
      const at = middleOf(coarse, cell);
      return !!yes && Math.hypot(at.x - x, at.z - z) <= near;
    }),
  };
}
