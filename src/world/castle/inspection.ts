// All marks use the delayed supply clock. A late arrival must get its own
// docket back before the next one comes up the lane.
import { armouryLoad, armouryStock, manifest, RECEIPT, SENT, type Goods } from './dayBook.ts';
import { merchantFor } from './freightOrigins.ts';
import { BAY, easeIn } from './unload.ts';

export const MASS = { chest: 24, sack: 13, barrel: 17, basket: 9 };
const TARE = { chest: 4, sack: 1, barrel: 7, basket: 3 };

/** Gross weight includes the vessel, even on a part order. Spilt grain
 * remains on the pan for weighing. A broken seal is discovered afterwards. */
export function grossWeight(index: number, goods: Goods) {
  const { kit, sent } = manifest(index, goods);
  return kit ? MASS.chest : TARE[goods] + (MASS[goods] - TARE[goods]) * sent / SENT[goods];
}
export const DESK = { x: BAY.x - 1.54, z: BAY.z - 0.03, wide: 1.26, deep: 0.44 };
export const CLERK = { x: DESK.x - 0.485, z: DESK.z + 0.155 };
export const WRITING = { x: DESK.x - 0.05, z: DESK.z + 1.025, top: 0.923 };
const east = Math.PI / 2;
const home = { ...CLERK, yaw: east };
const desk = { x: WRITING.x - 0.45, z: WRITING.z - 0.073, yaw: east };
const meet = { x: -22.01, z: -27.18, yaw: 2.75 };
const lane = -22.78;
type Mark = typeof home;

/** One line per weighing, plus discrepancy notes in the margin. */
export function docket(index: number) {
  const source = merchantFor(index).town;
  const entry = (load: Goods, what: string) => what + ' ' + grossWeight(index, load) + ' kg';
  const grain = manifest(index, 'sack');
  const kit = armouryLoad(index);
  const accepted = kit ? kit + ' lot ' + armouryStock(index, RECEIPT.basket.weigh)[kit] : 'Good order';
  return [
    'From ' + source,
    entry('chest', kit ?? 'Roots'),
    entry('sack', 'Flour'),
    grain.split ? 'torn  lost ' + grain.loss : '',
    entry('barrel', 'Salt meat'),
    entry('basket', 'Oil'),
    manifest(index, 'basket').rejected ? 'Refused  broken seal' : accepted,
  ];
}

/** Start and finish the pen movement clear of the walk between stations. */
export const SESSIONS = [
  { first: 0, last: 0, start: 70.7, end: 77.8 },
  { first: 1, last: 1, start: RECEIPT.chest.weigh + 11, end: 106 },
  { first: 2, last: 3, start: RECEIPT.sack.weigh + 11, end: 172 },
  { first: 4, last: 4, start: RECEIPT.barrel.weigh + 11, end: 228 },
  { first: 5, last: 6, start: RECEIPT.basket.weigh + 11, end: 287.64 },
];

/** After the last entry, point out any refusal and turn the board for the merchant. */
export const SHOW_BILL = { start: 287.47, point: 287.98, lift: 288.28, turn: 288.84, stop: 290.12, end: 290.69 };

type Leg = [start: number, end: number, x: number, z: number, yaw: number];

/** Spread the two strides around a corner over the turn itself. Never
 * borrow time from a stationary pickup, weighing or transfer. */
function turnTime(legs: Leg[], i: number) {
  if (i <= 0 || i + 1 >= legs.length) return 0;
  const before = legs[i - 1], after = legs[i + 1];
  const [start, end, x, z] = legs[i];
  if (before[1] !== start || end !== after[0] || before[2] !== x || before[3] !== z) return 0;
  return (end - start) * 0.78;
}

function walk(t: number, from: Mark, ...legs: Leg[]): Mark {
  let { x, z, yaw } = from;
  for (let i = 0; i < legs.length; i++) {
    const [start, end, tx, tz, face] = legs[i];
    const entry = start - turnTime(legs, i - 1);
    if (t < entry) break;
    if (t >= end) yaw = face;
    else if (t >= start) {
      const delta = face - yaw;
      yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * easeIn(t, start, end);
    }
    const ax = i ? legs[i - 1][2] : from.x, az = i ? legs[i - 1][3] : from.z;
    if (tx === ax && tz === az) continue;
    const exit = end + turnTime(legs, i + 1);
    if (t >= exit) { x = tx; z = tz; }
    else {
      const stride = easeIn(t, entry, exit);
      x += (tx - ax) * stride;
      z += (tz - az) * stride;
    }
  }
  return { x, z, yaw };
}

// Clear the west end of the counterweight on the way to the drover.
function visit(t: number, returning = false): Mark {
  // With the signed bill in hand walk a little faster on the straight,
  // so the clerk has already turned to the merchant when he looks down.
  const arrive = returning ? 9.25 : 10.29;
  return walk(t, desk, [0, 1.55, desk.x, desk.z, -0.95],
    [1.55, 3.2, lane, -31.72, -0.76], [3.2, 3.95, lane, -31.72, 0],
    [3.95, arrive, lane, meet.z, 0], [arrive, arrive + 1.01, lane, meet.z, east],
    [arrive + 1.01, arrive + 2.26, meet.x, meet.z, east], [arrive + 2.26, arrive + 3.05, meet.x, meet.z, meet.yaw]);
}

function back(t: number): Mark {
  return walk(t, meet, [0, 1.21, meet.x, meet.z, -east],
    [1.21, 2.4, lane, meet.z, -east], [2.4, 3.2, lane, meet.z, -Math.PI],
    [3.2, 8.32, lane, -31.72, Math.PI], [8.32, 8.86, lane, -31.72, 2.22],
    [8.86, 10.35, desk.x, desk.z, 2.22], [10.35, 10.76, desk.x, desk.z, east]);
}

/** Step to the supply desk, then back to the scales between loads. */
export function inspectorAt(t: number): Mark {
  const check = millVisit(t);
  if (check) return walk(check, home,
    [0, 1.9, home.x, home.z, -0.62], [1.9, 4.6, lane, -31.69, -0.48],
    [4.6, 5.1, lane, -31.69, 0], [5.1, 11.34, lane, -27.38, 0],
    [11.34, 12.4, lane, -27.38, -east], [12.4, 15, -24.57, -27.38, -east],
    [15, 16, -24.57, -27.38, 0], [32, 33, -24.57, -27.38, -east],
    [33, 35.4, -26.24, -27.38, -east], [35.4, 36.6, -26.24, -27.38, 0],
    [51, 52, -26.24, -27.38, east], [52, 57.1, lane, -27.38, east],
    [57.1, 58.2, lane, -27.38, Math.PI], [58.2, 64.56, lane, -31.69, Math.PI],
    [64.56, 65, lane, -31.69, 2.56], [65, 67.6, home.x, home.z, 2.56],
    [67.6, 68.5, home.x, home.z, east]);
  if (t < 38 || t > 330) return home;
  if (t < 41) return toDesk(t - 38);
  if (t < 57.9) return visit(t - 41);
  if (t < 78) return back(t - 57.9);
  if (t < 292.6) {
    const phase = (t - 78) % 60;
    if (phase < 12.5) return t < 90.5 ? toScale(phase) : home;
    const wait = phase - 12.5;
    if (wait < 27.5 || t > 270) return toDesk(wait);
    return toScale(wait - 27.5);
  }
  if (t < 311.7) return visit(t - 292.6, true);
  if (t < 323) return back(t - 311.7);
  return toScale(t - 323);
}

/** The clerk watches each quern in turn after the kitchen has called for stock. */
export function millVisit(t: number) {
  if (t < 660 || t >= 1576) return 0;
  const u = (t - 660) % 282;
  return u < 70 ? u : 0;
}

function toDesk(t: number) {
  return walk(t, home, [0, 0.8, home.x, home.z, 0], [0.8, 2.08, desk.x, desk.z, 0],
    [2.08, 2.93, desk.x, desk.z, east]);
}
function toScale(t: number) {
  return walk(t, desk, [0, 0.8, desk.x, desk.z, Math.PI], [0.8, 2.08, home.x, home.z, Math.PI],
    [2.08, 2.93, home.x, home.z, east]);
}

/** Merchant first, both while stationary, then clerk. Reverse after the last decision. */
export function handover(t: number) {
  const first = t < 200;
  // Leave two seconds to read the signed slip before lowering the board.
  const u = first ? t : 366.6 - t + Math.max(0, Math.min(2, t - 311.24));
  const land = first ? t : 361.3 - t;
  const merchant = easeIn(u, 52.49, 53.62) * easeIn(u, 57.88, 56.78);
  const clerk = easeIn(u, 55.45, 56.53) * easeIn(land, 70.61, 69.58);
  const offer = easeIn(u, 53.68, 55.36);
  const walk = easeIn(u, 57.75, 58.57);
  const rest = easeIn(land, 68.69, 69.54);
  return { merchant, clerk, offer, walk, rest };
}

/** Cross the two grips and the clerk's response once on the delayed clock. */
export function receiptCue(last: number, t: number, brokenSeal: boolean) {
  if (t <= last || t - last > 0.25) return null;
  if (last < 56.53 && t >= 56.53 || last < 309.82 && t >= 309.82) return 'paper';
  if (last < 306 && t >= 306) return brokenSeal ? 'shake' : 'nod';
  return null;
}
