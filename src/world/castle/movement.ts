// The gestures are authored in the actor's frame. A gesture travels through its own sequence
// of landmarks. Repeat a landmark to rest on it before reversing direction or following through.
import type { Vec3 } from '../../engine/api/index.ts';
import type { Doing } from './folk';
import type { Action } from './jobs';

// Forward bend, twist, rib-cage roll, chin and gaze in degrees. The remaining channels
// are the left and right wrists' offsets in centimetres from the job's contact pose.
type Key = readonly [number, number, number, number, number, number, number, number, number, number, number];
const KEYS = {
  //                                  left         right
  rise:    [-7, 0, 0, -8, 0,        0, 8, -4,    0, 8, -4],
  tuck:    [3, 0, 1, 9, 0,         -5, 4, -8,    5, 4, -8],
  peer:    [8, -2, 0, -3, 0,        0, 1, 5,     0, 1, 5],
  bow:     [12, 0, 0, 8, 0,         1, -5, 3,   -1, -5, 3],
  press:   [7, 0, 0, 5, 0,         -2, -6, 3,    2, -6, 3],
  lift:    [-3, 1, 0, 0, 0,         0, 13, -3,   0, 13, -3],
  spread:  [-2, 0, 0, -1, 0,       11, 2, 3,   -11, 2, 3],
  close:   [2, 0, 0, 6, 0,         -8, 1, -2,    8, 1, -2],
  left:    [2, 13, -4, 0, 13,       7, 0, 2,     5, 1, 4],
  right:   [2, -13, 4, 0, -13,     -5, 1, 4,    -7, 0, 2],
  downL:   [6, 10, -6, 9, 7,        7, -5, 4,    6, -4, 3],
  downR:   [6, -10, 6, 9, -7,      -6, -4, 3,   -7, -5, 4],
  highL:   [-5, 12, -4, -12, 15,    7, 10, 2,    1, 0, -4],
  highR:   [-5, -12, 4, -12, -15,  -1, 0, -4,   -7, 10, 2],
  reachL:  [6, -7, 3, 2, 10,        2, 1, 11,    0, -3, -7],
  reachR:  [6, 7, -3, 2, -10,       0, -3, -7,  -2, 1, 11],
  pullL:   [-3, 9, -4, 5, 4,        3, 6, -12,   0, 0, 2],
  pullR:   [-3, -9, 4, 5, -4,       0, 0, 2,    -3, 6, -12],
  cockL:   [0, 4, -7, -4, 18,       2, 4, -1,    0, 2, 0],
  cockR:   [0, -4, 7, -4, -18,      0, 2, 0,    -2, 4, -1],
  followL: [1, 16, 4, 2, 6,         2, 3, 6,     8, 1, 4],
  followR: [1, -16, -4, 2, -6,     -8, 1, 4,    -2, 3, 6],
  nod:     [2, 0, 0, 14, 1,         1, -1, 0,   -1, -1, 0],
  still:   [0, 0, 0, 0, 0,          0, 0, 0,     0, 0, 0],
} as const satisfies Record<string, Key>;
type Mark = keyof typeof KEYS;
export type Gesture = readonly [Mark, Mark, ...Mark[]];

const rest = KEYS.still;
const degrees = Math.PI / 180;

// The centre of a stroke must stay on its workpiece even as the body transfers its weight.
const fixed = new Set<Action>(['hammer', 'write', 'fold', 'stir', 'polish', 'prune', 'snip', 'level', 'clean', 'serve', 'knead', 'groom', 'brush']);
const bench = new Set<Action>(['press', 'roll', 'smooth', 'pin', 'wipe', 'dust', 'snip', 'stamp', 'trace']);

export function perform(marks: Gesture, phase: number, action: Action, doing: Doing): void {
  const f = Math.min(phase, 1) * (marks.length + 1);
  const k = Math.floor(f), u = f - k, mix = u * u * (3 - 2 * u);
  const a = KEYS[marks[k - 1]] ?? rest, b = KEYS[marks[k]] ?? rest;
  const value = (i: number) => a[i] + (b[i] - a[i]) * mix;
  const contact = fixed.has(action);
  const weight = contact ? 0.51 : 1;
  doing.lean += degrees * value(0) * weight;
  doing.turn += degrees * value(1) * weight;
  doing.roll = degrees * value(2) * weight;
  doing.nod = degrees * value(3);
  doing.glance = degrees * value(4);
  if (contact) return;
  const y = bench.has(action) ? 0.0012 : 0.008;
  if (doing.left) {
    doing.left.x += value(5) * 0.009;
    doing.left.y += value(6) * y;
    doing.left.z += value(7) * 0.009;
  }
  if (doing.right) {
    doing.right.x += value(8) * 0.009;
    doing.right.y += value(9) * y;
    doing.right.z += value(10) * 0.009;
  }
}

// Guard signals use absolute landmarks. The marked point is the individual post's sight line.
const stations = {
  belt: [0.16, 1.01, 0.15], pouch: [0.29, 1.02, 0.04], heart: [-0.07, 1.36, 0.21],
  clasp: [0.12, 1.43, 0.16], spear: [-0.19, 1.22, 0.22], chest: [0.07, 1.23, 0.25],
  brow: [0.085, 1.67, 0.22], ear: [0.2, 1.58, 0.05], lips: [0.09, 1.52, 0.24],
  near: [0.23, 1.28, 0.34], far: [0.24, 1.37, 0.54], across: [-0.16, 1.39, 0.37],
  outward: [0.59, 1.33, 0.24], wide: [0.54, 1.52, 0.19], crest: [0.31, 1.8, 0.17],
  low: [0.36, 1.07, 0.35], high: [0.34, 1.61, 0.37], shoulder: [0.34, 1.42, 0.13],
} as const;
type Station = keyof typeof stations | 'mark';
export type SignalPath = readonly [Station, Station, ...Station[]];

export function signalPath(path: SignalPath, p: number, mark: Vec3, wrist: Vec3, doing: Doing): void {
  const f = p * (path.length + 1);
  const k = Math.floor(f), u = f - k, mix = u * u * (3 - 2 * u);
  const from = path[k - 1], to = path[k];
  const a = from && from !== 'mark' ? stations[from] : null;
  const b = to && to !== 'mark' ? stations[to] : null;
  const ax = a ? a[0] : from ? mark.x : wrist.x, bx = b ? b[0] : to ? mark.x : wrist.x;
  const ay = a ? a[1] : from ? mark.y : wrist.y, by = b ? b[1] : to ? mark.y : wrist.y;
  const az = a ? a[2] : from ? mark.z : wrist.z, bz = b ? b[2] : to ? mark.z : wrist.z;
  wrist.set(ax + (bx - ax) * mix, ay + (by - ay) * mix, az + (bz - az) * mix);
  const lift = 4 * u * (1 - u);
  wrist.y += lift * 0.12 * Math.abs(bx - ax);
  wrist.z += lift * 0.11 * Math.abs(by - ay);
  doing.roll = (0.18 - wrist.x) * 0.21;
  doing.nod = (1.36 - wrist.y) * 0.29;
  doing.glance = (bx - wrist.x) * 0.48;
}
