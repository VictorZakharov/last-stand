// The Bell-Warden's bronze: the bell cast as one skin, in under its lip, round it and up to its dome, with a real split
// from the lip to its waist; and what lies on it bent to its curve. A place on the bell is a turn round it (rad, 0
// ahead) and a share of its height (0 its lip, 1 its crown).
import { floats, Geometry, mergeGeometries, Vec3, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { Tone } from '../../../form/bodyForm';
import { litAt } from '../../../form/eyes';
import { mixed } from '../../../form/robes';
import { together } from '../../../form/forged';
import { smoothed } from '../../../form/strand';
import { noise3, taperTube } from '../../../shapes';
import { BELL } from './rig';

const TURN = Math.PI * 2;
/** the bronze where it's old, where it's worn, down in its hollows, and what the rain has made of it (linear) */
export const OLD: Tone = [0.15, 0.07, 0.02];
export const WORN: Tone = [0.62, 0.35, 0.11];
const DEEP: Tone = [0.05, 0.026, 0.011];
const VERDIGRIS: Tone = [0.055, 0.25, 0.19];
const INSIDE: Tone = [0.05, 0.03, 0.018];

/** the bell's outside from its lip up: a share of the lip's radius at a share of its height */
const OUTSIDE = smoothed([
  [0.93, 0, 0], [1, 0.012, 0], [1.02, 0.034, 0], [0.985, 0.056, 0], [0.915, 0.082, 0], [0.8, 0.15, 0],
  [0.7, 0.23, 0], [0.63, 0.33, 0], [0.585, 0.45, 0], [0.56, 0.58, 0], [0.545, 0.7, 0], [0.535, 0.8, 0],
  [0.51, 0.865, 0], [0.43, 0.925, 0], [0.29, 0.965, 0], [0.12, 0.985, 0], [0.004, 0.99, 0],
], 3).map(([wide, up]) => [wide * BELL.lip, up] as [number, number]);
/** the inside, from under its crown down to the lip */
const WITHIN: [number, number][] = [[0.2, 0.9], [0.42, 0.84], [0.45, 0.6], [0.52, 0.36], [0.67, 0.18], [0.84, 0.06],
  [0.9, 0.012]].map(([wide, up]) => [wide * BELL.lip, up]);

/** The bell's outside radius (m) at a share of its height. */
export function radiusAt(up: number): number {
  const above = OUTSIDE.findIndex((row) => row[1] >= up);
  if (above <= 0) return OUTSIDE[above ? OUTSIDE.length - 1 : 0][0];
  const [[r0, h0], [r1, h1]] = [OUTSIDE[above - 1], OUTSIDE[above]];
  return r0 + ((r1 - r0) * (up - h0)) / Math.max(1e-6, h1 - h0);
}

/** A share of its height in the space of the joint it swings on (m). */
export const heightAt = (up: number): number => BELL.high * (up - 1);

/** The way out of the bell at a place on it. */
export function outward(turn: number, up: number): Vec3 {
  const slope = (radiusAt(up + 0.012) - radiusAt(up - 0.012)) / (0.024 * BELL.high);
  return new Vec3(Math.sin(turn), -slope, Math.cos(turn)).normalize();
}

/** A place on the bell, `off` m out from it. */
export function onBell(turn: number, up: number, off = 0): Vec3 {
  const r = radiusAt(up);
  return new Vec3(Math.sin(turn) * r, heightAt(up), Math.cos(turn) * r).addScaledVector(outward(turn, up), off);
}

/** the split: its middle's turn (rad) at each share of the height, jagged, and where it ends */
const SPLIT: [turn: number, up: number][] = [
  [0.035, -0.02], [0.03, 0.03], [-0.045, 0.075], [0.03, 0.125], [-0.02, 0.165], [0.06, 0.215], [0.005, 0.262],
  [0.045, 0.31], [-0.01, 0.352], [0.03, 0.405], [0.01, 0.45],
];
const SPLIT_TOP = 0.45;

/** The split's middle (its turn) at a height, and half its width there (m). */
function splitAt(up: number): { turn: number; half: number } {
  const next = SPLIT.findIndex(([, height]) => height >= up);
  if (next < 0) return { turn: SPLIT[SPLIT.length - 1][0], half: 0 };
  const [a, b] = [SPLIT[Math.max(0, next - 1)], SPLIT[next]];
  const share = b[1] > a[1] ? (up - a[1]) / (b[1] - a[1]) : 0;
  return { turn: a[0] + (b[0] - a[0]) * share, half: 0.105 * Math.max(0, 1 - up / SPLIT_TOP) ** 0.9 + 0.004 };
}

/** how many columns the bell has round it, and its outside's rows: one at each turn of the split too, or its corners
 *  are cut */
const AROUND = 96;
const OUTER = OUTSIDE.flatMap((row, k): [number, number][] => {
  const next = OUTSIDE[k + 1];
  if (!next) return [row];
  const between = SPLIT.filter(([, up]) => up > row[1] + 0.004 && up < next[1] - 0.004);
  return [row, ...between.map(([, up]): [number, number] => [radiusAt(up), up])];
});

const grain = noise3(5);
const patches = noise3(11);
const own = (i: number, k: number): number => 0.5 + 0.5 * Math.sin(i * 12.9898 + k * 78.233);
/** the runs of verdigris under the shoulder's bands, over the dome and down from the wreath: where round the bell each
 *  starts, how wide it is (rad) and how far down it goes (shares of the height) */
const RUNS = [
  ...Array.from({ length: 26 }, (_, i) => ({
    turn: ((i + own(i, 1) * 0.9) / 26) * TURN, wide: 0.035 + 0.05 * own(i, 2),
    from: 0.79, low: 0.735 - 0.2 * own(i, 3) ** 2,
  })),
  ...Array.from({ length: 8 }, (_, i) => ({
    turn: ((i + own(i, 4) * 0.9) / 8) * TURN, wide: 0.08 + 0.09 * own(i, 5), from: 0.968, low: 0.89 - 0.02 * own(i, 6),
  })),
  ...Array.from({ length: 10 }, (_, i) => ({
    turn: ((i + own(i, 7) * 0.9) / 10) * TURN, wide: 0.03 + 0.035 * own(i, 8),
    from: 0.2, low: 0.165 - 0.045 * own(i, 9),
  })),
];

/** The bronze's colour at a place on the outside. */
export function bronzeAt(turn: number, up: number): Tone {
  const at = onBell(turn, up);
  const rough = grain(at.x * 3.4, at.y * 3.4, at.z * 3.4) * 0.8 + grain(at.x * 8, at.y * 8, at.z * 8) * 0.6;
  let tone = mixed(OLD, WORN, Math.min(1, Math.max(0, 0.32 + rough * 0.62)));
  // (its lip, its waist's swell and its dome are rubbed bright; it's dark under what stands out from it)
  const rubbed = Math.max(0, 1 - Math.abs(up - 0.036) / 0.03) * 0.5 + Math.max(0, 1 - Math.abs(up - 0.93) / 0.05) * 0.35;
  tone = mixed(tone, WORN, Math.min(0.8, rubbed));
  const under = Math.max(0, 1 - Math.abs(up - 0.072) / 0.014, 1 - Math.abs(up - 0.785) / 0.014, 1 - Math.abs(up - 0.832) / 0.022);
  tone = mixed(tone, DEEP, Math.min(0.75, under * 0.75));
  const pooled = patches(at.x * 2.6, at.y * 2.6, at.z * 2.6) + grain(at.x * 6, at.y * 6, at.z * 6) * 0.35;
  /** how green within `reach` of a height, where the rain pools */
  const about = (height: number, reach: number, most: number): number => (
    Math.min(1, Math.max(0, pooled * 2.6 - 0.1)) * Math.max(0, 1 - Math.abs(up - height) / reach) * most);
  const green = Math.max(about(0.015, 0.05, 0.75), about(0.095, 0.03, 0.6), about(0.88, 0.05, 0.5),
    about(0.765, 0.045, 0.6));
  return mixed(tone, VERDIGRIS, Math.min(0.75, Math.max(0, green)));
}

/** the points across a run, and how green each is: fading out to its edges */
const ACROSS: [number, number][] = [[-1, 0], [-0.55, 0.38], [0, 1], [0.55, 0.38], [1, 0]];
/** The bronze's colour as the bell is coloured there: between its own points, which are further apart than a run's. */
function castAt(turn: number, up: number): Tone {
  const next = Math.max(1, OUTER.findIndex((row) => row[1] >= up));
  const [low, high] = [OUTER[next - 1][1], OUTER[next][1]];
  const column = (turn / TURN) * AROUND;
  const from = Math.floor(column);
  const at = (c: number): Tone => {
    const round = (c / AROUND) * TURN;
    return mixed(bronzeAt(round, low), bronzeAt(round, high), Math.min(1, Math.max(0, (up - low) / (high - low))));
  };
  return mixed(at(from), at(from + 1), column - from);
}

/** The runs of verdigris down the bronze, each a thin skin of its own on it that fades into the bronze's colour at its
 *  edges, its top and its foot. (Narrowed to a point, a run was a hard teal triangle, painted on.) */
export function drips(): Geometry {
  const [positions, colours, index]: number[][] = [[], [], []];
  RUNS.forEach(({ turn, wide, from, low }, i) => {
    const steps = 7;
    for (let k = 0; k <= steps; k++) {
      const along = k / steps;
      const up = from + (low - from) * along;
      const half = wide * (1 - 0.6 * along) * (0.8 + 0.4 * own(i * 7 + k, 11));
      const middle = turn + (own(i * 5 + k, 13) - 0.5) * wide * 0.4;
      const wet = Math.min(1, along * 5) * (1 - along) ** 0.8 * (0.55 + 0.45 * own(i * 3 + k, 17));
      for (const [share, green] of ACROSS) {
        const around = middle + share * half;
        positions.push(...onBell(around, up, 0.004).toArray());
        colours.push(...mixed(castAt(around, up), VERDIGRIS, Math.min(0.85, green * wet)));
      }
      if (k === steps) continue;
      for (let c = 0; c < ACROSS.length - 1; c++) {
        const a = (positions.length / 3) - ACROSS.length + c;
        index.push(a, a + ACROSS.length, a + 1, a + 1, a + ACROSS.length, a + ACROSS.length + 1);
      }
    }
  });
  const runs = new Geometry();
  runs.setAttribute('position', floats(positions, 3));
  runs.setAttribute('color', floats(colours, 3));
  runs.setAttribute('uv', floats(new Array((positions.length / 3) * 2).fill(0), 2));
  runs.setIndex(index);
  runs.computeVertexNormals();
  return runs;
}

/** the bell's columns: the ones on the split and either side of it (shares of its half-width) */
const BESIDE = [-5, -2.2, -1.15, -0.8, 0, 0.8, 1.15, 2.2, 5];
/** how far round from its middle they go at most (rad), short of the next column */
const BESIDE_MOST = 0.19;

/** The bell itself: one skin from under its crown, round its lip and up over its dome, split up its front. */
export function castBell(): Geometry {
  const plain = Array.from({ length: AROUND - 7 }, (_, k) => ((k + 4) / AROUND) * TURN);
  const columns = plain.length + BESIDE.length;
  const positions: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const rows = [
    ...WITHIN.map(([r, up]) => ({ r, up, inside: true })), ...OUTER.map(([r, up]) => ({ r, up, inside: false })),
  ];
  for (const { r, up, inside } of rows) {
    const { turn: middle, half } = splitAt(up);
    const reach = inside ? 0.003 : half;
    BESIDE.forEach((share, k) => {
      const beside = (share * Math.max(reach, 0.006)) / Math.max(r, 0.3);
      const turn = middle * Math.min(1, 6 - Math.abs(share)) + Math.sign(beside) * Math.min(BESIDE_MOST, Math.abs(beside));
      // (its edges bent in and its middle gone: the light behind it fills it)
      const sunk = inside || half < 0.006 ? 0 : [0, 0.004, 0.02, 0.09, 0.13, 0.09, 0.02, 0.004, 0][k];
      push(turn, r - sunk, up, inside, sunk > 0.05 ? 1 : sunk > 0.01 ? 0.5 : 0);
    });
    for (const turn of plain) push(turn, r, up, inside, 0);
  }
  function push(turn: number, r: number, up: number, inside: boolean, dark: number): void {
    positions.push(Math.sin(turn) * r, heightAt(up), Math.cos(turn) * r);
    colours.push(...(inside ? INSIDE : mixed(bronzeAt(turn, up), DEEP, dark)));
  }
  for (let row = 0; row < rows.length - 1; row++) {
    for (let k = 0; k < columns; k++) {
      const [a, b] = [row * columns + k, row * columns + ((k + 1) % columns)];
      index.push(a, b, a + columns, b, b + columns, a + columns);
    }
  }
  const bell = new Geometry();
  bell.setAttribute('position', floats(positions, 3));
  bell.setAttribute('color', floats(colours, 3));
  bell.setAttribute('uv', floats(positions.flatMap((_, i) => (i % 3 ? [] : [0, 0])), 2));
  bell.setIndex(index);
  bell.computeVertexNormals();
  return bell;
}

/** The split's two broken edges: thick bronze torn unevenly, dark within and rubbed bright without. */
export function splitEdges(): Geometry {
  return together([1, -1].map((side) => {
    const steps = 46;
    const points = Array.from({ length: steps + 1 }, (_, k) => {
      const up = 0.014 + (k / steps) * (SPLIT_TOP - 0.006);
      const { turn, half } = splitAt(Math.max(0, up));
      const chip = (grain(k * 0.9, side * 4, 2) - 0.5) * 0.05 * (1 - (0.8 * k) / steps);
      return onBell(turn + (side * (half * 1.12 + 0.006) + chip) / radiusAt(Math.max(0.03, up)), up, -0.004);
    });
    const thick = (t: number): number => (0.036 - 0.024 * t) * (0.7 + 0.6 * grain(t * 38, side * 7, 5));
    const edge = taperTube(points, thick, steps, 6);
    const { position } = edge.attributes;
    const colours: number[] = [];
    for (let i = 0; i < position.count; i++) {
      const up = position.getY(i) / BELL.high + 1;
      const off = Math.hypot(position.getX(i), position.getZ(i)) - radiusAt(Math.max(0, up));
      const rubbed = Math.min(1, Math.max(0, (off + 0.012) / 0.035)) * (0.6 + 0.4 * grain(i * 0.37, 3, side));
      colours.push(...mixed(DEEP, WORN, rubbed));
    }
    edge.setAttribute('color', floats(colours, 3));
    return edge;
  }));
}

/** The light in the split: a strip down inside it, soft to its edges, and the thin cracks that run off it. */
export function splitLight(): Geometry {
  const strips = [
    strip(SPLIT.filter(([, up]) => up <= SPLIT_TOP), (up) => splitAt(up).half * 1.05, -0.1, 0.6),
    ...HAIRLINES.map((line) => strip(line, () => 0.006, 0.003, 0.4)),
  ];
  return mergeGeometries(strips)!;
}
const HAIRLINES: [number, number][][] = [
  [[0.06, 0.215], [0.16, 0.235], [0.2, 0.27], [0.3, 0.285]],
  [[-0.045, 0.075], [-0.15, 0.1], [-0.19, 0.145], [-0.27, 0.15]],
  [[-0.01, 0.352], [-0.1, 0.375], [-0.12, 0.42]],
];

/** A strip of light along `line`, `half` m to each side, `off` m out from the bell, thin at its end. */
function strip(line: [number, number][], half: (up: number) => number, off: number, glow: number): Geometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const glows: number[] = [];
  line.forEach(([turn, up], k) => {
    const wide = (half(up) * (1 - 0.9 * (k / (line.length - 1)) ** 3)) / radiusAt(up);
    for (const share of [-1, -0.5, 0, 0.5, 1]) {
      positions.push(...onBell(turn + share * wide, Math.max(0.002, up), off).toArray());
      colours.push(...[0.5, 0.58, 0.72].map((white) => white * (1 - 0.7 * Math.abs(share))));
      glows.push(0, litAt(glow * (1 - Math.abs(share)) ** 1.3 + 0.05));
    }
  });
  const index = line.slice(1).flatMap((_, k) => [0, 1, 2, 3].flatMap((c) => {
    const a = k * 5 + c;
    return [a, a + 1, a + 5, a + 1, a + 6, a + 5];
  }));
  const light = new Geometry();
  light.setAttribute('position', floats(positions, 3));
  light.setAttribute('color', floats(colours, 3));
  light.setAttribute('uv', floats(glows, 2));
  light.setIndex(index);
  light.computeVertexNormals();
  return light.toNonIndexed();
}

/** `flat`, made upright before the bell (x across in m, y up in m from \`foot\`, z out of it), bent onto it round \`turn\`:
 *  its \`wide\` metres across span \`span\` rad. */
export function bentOn(flat: Geometry, turn: number, foot: number, wide: number, span: number): Geometry {
  const { position, normal } = flat.attributes;
  for (let i = 0; i < position.count; i++) {
    const around = turn + (position.getX(i) / wide) * span;
    const up = foot + position.getY(i) / BELL.high;
    const at = onBell(around, up, position.getZ(i));
    position.setXYZ(i, at.x, at.y, at.z);
    const out = outward(around, up);
    const across = new Vec3(Math.cos(around), 0, -Math.sin(around));
    const along = out.clone().cross(across);
    const turned = across.multiplyScalar(normal.getX(i)).addScaledVector(along, normal.getY(i)).addScaledVector(out, normal.getZ(i));
    normal.setXYZ(i, ...turned.normalize().toArray() as Vec3Tuple);
  }
  return flat;
}
