// The shell of the hall's attic, on the slates' own pitch: boarded gables, trusses every two metres with their braces
// and pegs, purlins and boards up both slopes, the round window in the front gable, and the hatch where the hall's
// ladder comes up through the boards. Each wall and slope is a side of its own, left out where the camera stands past
// it (`Build.sides`).
import { Mesh, type Node } from '../engine/api/index.ts';
import { HOUSE } from '../data/houses/attic';
import { ATTIC_FLOOR, HALL_LADDER, HATCH } from '../data/ladders';
import { HALL } from '../data/village';
import { holeAt, roundWindow, shutters } from './atticWindow';
import { ladder } from './ladder';
import { box, drum, piece, type Build, type Mats } from './rooms';

/** the slates' fall for a metre out from the ridge, and its slope (rad) */
const PITCH = HALL.roofRise / HALL.half, SLOPE = Math.atan(PITCH);
/** the underside of the roof's boards over the attic's floor, `x` out from under the ridge (m) */
export const roofOver = (x: number): number => HOUSE.high - PITCH * Math.abs(x);

/** The hatch's hole cut out of the boards, its frame, and the shaft and ladder seen down through it, lit from the
 *  hall. */
function hatch(g: Node, M: Mats): Build['door'] {
  const { x, z, half, back } = HATCH;
  const floor = g.children.find((child) => child.userData.roomSurface) as Mesh;
  const { index, attributes: { position } } = floor.geometry;
  if (index) {
    const kept: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const mx = (position.getX(a) + position.getX(b) + position.getX(c)) / 3;
      const mz = (position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3;
      if (Math.abs(mx - x) < half && mz > z && mz < z + back) continue;
      kept.push(a, b, c);
    }
    floor.geometry.setIndex(kept);
  }
  const group = piece(g, 'attic hatch');
  group.position.set(x, 0, z + back / 2);
  // the frame, over the cut boards' edges, and the joists' depth down the hole
  for (const side of [-1, 1]) {
    box(group, 0.17, 0.045, back + 0.34, side * (half + 0.02), 0, 0, M.timber);
    box(group, 0.05, 0.32, back + 0.1, side * (half - 0.05), -0.32, 0, M.oak);
    box(group, half * 2 - 0.1, 0.045, 0.17, 0, 0, side * (back / 2 + 0.02), M.timber);
    box(group, half * 2, 0.32, 0.05, 0, -0.32, side * (back / 2 - 0.02), M.oak);
  }
  // (what shows down the hole: the hall's floor a long way under, its candles on it)
  const below = box(group, 3.4, 0.05, 4.4, 0, -ATTIC_FLOOR - 0.05, 0.4, M.floor);
  below.castShadow = false;
  // the lid, thrown back against the gable's side on its straps
  const lid = piece(group, 'attic hatch lid');
  lid.position.set(half + 0.1, 0.05, 0);
  lid.rotation.z = -0.32;
  for (let k = 0; k < 5; k++) box(lid, 0.035, half * 2 - 0.04, back / 5 - 0.008, 0, 0, (k - 2) * (back / 5), k % 2 ? M.oak : M.panel);
  for (const at of [-0.36, 0.36]) {
    box(lid, 0.016, half * 1.7, 0.05, -0.026, 0.02, at, M.iron);
    drum(lid, 0.02, 0.02, 0.09, -0.02, 0, at, M.iron, 8).rotation.x = Math.PI / 2;
  }
  // the ladder's own last two metres, its poles standing over the boards to hold by
  ladder(g, { ...HALL_LADDER, y: -ATTIC_FLOOR, z: HATCH.z + Math.tan(HALL_LADDER.lean) * ATTIC_FLOOR },
    { pole: M.timber, rung: M.oak, iron: M.iron }, 0, HALL_LADDER.top + HALL_LADDER.over);
  return { group, top: 0.1 };
}

/** A gable's boards, upright, cut to the slope and round the window's hole. */
function gable(end: Node, M: Mats, glazed: boolean): void {
  const half = HOUSE.half[0], boards = 36, width = (half * 2) / boards, thick = 0.1;
  const put = (x: number, low: (x: number) => number, high: (x: number) => number, m: Build['M']['oak']): void => {
    const board = box(end, width - 0.004, 1, thick, x, 0, -thick / 2, m);
    const p = board.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const at = x + p.getX(i);
      p.setY(i, (p.getY(i) > 0 ? high(at) : low(at)) - 0.5);
    }
    board.geometry.computeVertexNormals();
  };
  for (let k = 0; k < boards; k++) {
    const x = (k + 0.5) * width - half, m = k % 5 === 2 ? M.oak : M.panel;
    if (!glazed || holeAt(Math.abs(x) - width / 2) === 0 || Math.abs(x) - width / 2 >= 0.6) {
      put(x, () => 0, roofOver, m);
      continue;
    }
    put(x, () => 0, (at) => 1.44 - holeAt(at), m);
    put(x, (at) => 1.44 + holeAt(at), roofOver, m);
  }
  box(end, 2 * half, 0.16, 0.09, 0, 0, 0.045, M.timber);
}

/** One truss at `z`: a rafter down each slope to a post at the eave, a collar high over the heads, its braces. The
 *  parts by the eaves go with their slope, the rest with the roof. */
function truss(roof: Node, slopes: Record<-1 | 1, Node>, M: Mats, z: number): void {
  const half = HOUSE.half[0];
  const beam = (into: Node, side: number, from: number, to: number): void => {
    const x = (from + to) / 2;
    box(into, (to - from) / Math.cos(SLOPE) + 0.03, 0.17, 0.15, side * x, roofOver(x) - 0.265, z, M.timber).rotation.z = -side * SLOPE;
  };
  for (const side of [-1, 1] as const) {
    beam(slopes[side], side, half - 0.9, half);
    beam(roof, side, 0, half - 0.9);
    box(slopes[side], 0.16, roofOver(half) - 0.06, 0.16, side * (half - 0.1), 0, z, M.timber);
    box(slopes[side], 0.09, 0.62, 0.09, side * (half - 0.4), 0.78, z, M.oak).rotation.z = side * 0.92;
    drum(slopes[side], 0.014, 0.014, 0.19, side * (half - 0.16), 0.92, z - 0.095, M.oak, 6).rotation.x = Math.PI / 2;
  }
  box(roof, 1.5, 0.13, 0.11, 0, 2.13, z, M.oak);
  for (const side of [-1, 1]) drum(roof, 0.013, 0.013, 0.16, side * 0.6, 2.195, z - 0.08, M.panel, 6).rotation.x = Math.PI / 2;
}

export function atticRoof(g: Node, M: Mats, wall: Build['wall']): Pick<Build, 'sides' | 'door'> {
  const { half: [half, deep], high } = HOUSE, knee = roofOver(half);
  const sides: Build['sides'] = [];
  for (const way of [-1, 1] as const) {
    const end = piece(g, way === -1 ? 'back wall' : 'front wall');
    end.position.z = deep * way;
    if (way === 1) end.rotation.y = Math.PI;
    gable(end, M, way === 1);
    if (way === 1) {
      roundWindow(end, M);
      shutters(end, M);
    } else {
      box(end, 0.17, high - 0.1, 0.13, 0, 0, 0.065, M.timber);
      for (const side of [-1, 1]) box(end, 0.11, 1.5, 0.1, side * 0.62, 0.62, 0.05, M.timber).rotation.z = side * 0.72;
    }
    wall.add(end, false);
    sides.push({ group: end, outside: { axis: 'z', way, beyond: deep + 0.05 } });
  }
  const roof = piece(g, 'ceiling');
  const slopes = { [-1]: piece(g, 'west wall'), 1: piece(g, 'east wall') } as Record<-1 | 1, Node>;
  const run = half / Math.cos(SLOPE), rows = 11;
  for (const way of [-1, 1] as const) {
    const side = slopes[way];
    box(side, 0.12, knee, 2 * deep, way * (half + 0.06), 0, 0, M.panel);
    box(side, 0.09, 0.15, 2 * deep, way * (half - 0.045), 0, 0, M.timber);
    // (the roof's own boards, along it, lapped)
    for (let k = 0; k < rows; k++) {
      const x = ((k + 0.5) / rows) * half;
      box(roof, run / rows + 0.02, 0.035, 2 * deep + 0.1, way * x, roofOver(x) - 0.018, 0, k % 4 === 1 ? M.oak : M.panel)
        .rotation.z = -way * (SLOPE - 0.03);
    }
    for (const x of [half * 0.36, half * 0.74]) {
      box(x > half - 0.9 ? side : roof, 0.12, 0.13, 2 * deep, way * x, roofOver(x) - 0.17, 0, M.timber).rotation.z = -way * SLOPE;
    }
  }
  for (const z of [-4.1, -2.05, 0, 2.05]) truss(roof, slopes, M, z);
  box(roof, 0.16, 0.2, deep * 2, 0, high - 0.24, 0, M.timber);
  for (const way of [-1, 1] as const) {
    wall.add(slopes[way], false);
    sides.push({ group: slopes[way], outside: { axis: 'x', way, beyond: half + 0.05 } });
  }
  wall.add(roof, false);
  sides.push({ group: roof, outside: { axis: 'y', way: 1, beyond: 2.4 } });
  return { sides, door: hatch(g, M) };
}
