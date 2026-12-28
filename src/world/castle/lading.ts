// Blocking for the receiving crew. Start and finish every empty-handed walk
// at the exact marks used by the grip solver, including the return of sealed goods.
import { COURT } from '../../data/castlePlan';
import { GOODS, type Goods } from './dayBook';
import { carryHeight, porterMark, type Portage, type PorterMark } from './porter';
import { BAY, carryAt, easeIn, unloading } from './unload';

type Mark = Pick<PorterMark, 'x' | 'z' | 'yaw'>;
const south = 0, east = Math.PI / 2, north = Math.PI, west = -east;
const reserve: Mark = { x: -18.79, z: -29.14, yaw: west };
const rest: Mark[] = [{ x: -19.72, z: -24.95, yaw: west }, { x: -18.83, z: -25.24, yaw: west }];
export const YARD_POSTS = rest.map(mark => ({ ...mark, floor: COURT }));

function follow(t: number, a: Mark, ...legs: [number, number, Mark][]): Mark {
  for (const [from, to, b] of legs) {
    if (t <= from) break;
    if (t >= to) { a = b; continue; }
    const f = easeIn(t, from, to);
    const turn = b.yaw - a.yaw;
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f,
      yaw: a.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * f };
  }
  return a;
}

function start(load: Goods, i: number) {
  const a = carryAt(load, 0);
  return porterMark(load, a.x, a.z, a.yaw, i);
}

function approach(load: Goods, u: number, i: number): Mark {
  const spot = start(load, i);
  if (load === 'chest') {
    const mark = { ...spot, x: spot.x + (i ? 0.105 : -0.105), z: -25.07 };
    return follow(u, rest[i], [-5.8, -2.5, { ...mark, yaw: west }],
      [-2.5, -1.45, mark], [-1.45, -0.08, spot]);
  }
  return follow(u, rest[i],
    [-5.8, -2, { x: spot.x, z: -25.07, yaw: west }],
    [-2, -1.3, { x: spot.x, z: -25.07, yaw: north }],
    [-1.3, -0.05, spot]);
}

function returning(t: number, i: number, spot: Mark, load: Goods): Mark {
  const away = { x: spot.x, z: spot.z + 0.25, yaw: south };
  const clear = { x: spot.x, z: -30.55, yaw: south };
  if (i) return follow(t, spot, [25.5, 26.7, away], [26.7, 30.4, clear], [30.4, 32.7, reserve]);
  const empty = follow(t, spot, [25.5, 26.7, away], [26.7, 30.4, clear],
    [30.45, 32.4, { x: -19.48, z: -29.95, yaw: south }],
    [32.4, 39.15, { x: -19.48, z: -25.26, yaw: south }], [39.15, 40.2, rest[0]]);
  if (t < 54 || load === 'basket') return empty;
  return approach(GOODS[GOODS.indexOf(load) + 1], t - 60, i);
}

/** Come through on the open side of the bar. Turn to face the pan before
 * taking its grip, then follow the bearer out when the weighing is done. */
function attendPan(u: number): Mark {
  const gate = { x: BAY.x + 0.815, z: -30.23, yaw: north };
  const pan = { x: BAY.x + 0.855, z: BAY.z - 0.04, yaw: west };
  return follow(u, reserve, [16.7, 18.35, gate],
    [18.45, 22.1, { ...pan, yaw: north }], [22.1, 23.05, pan],
    [30.6, 31.6, { ...pan, yaw: south }], [31.6, 35.14, { ...gate, yaw: south }],
    [35.14, 36.85, reserve]);
}

function marks(job: ReturnType<typeof unloading>, i: number): PorterMark {
  const { action: a, u, rejected, phase } = job;
  const at = porterMark(a.load, a.x, a.z, a.yaw, i);
  let mark = at;
  if (a.load === 'sack' && i) mark = attendPan(u);
  else if (a.load !== 'chest' && i) mark = reserve;
  else if (u < 0) mark = approach(a.load, u, i);
  else if (rejected && phase < 0) {
    const back = { ...at, z: rest[0].z };
    mark = follow(-phase, at, [0.12, 1.1, back], [1.1, 2.25, { ...back, yaw: east }],
      [2.25, 4.64, { ...rest[0], yaw: east }], [4.88, 7.25, rest[0]]);
  }
  else if (u > 25.35 && !rejected) mark = returning(u, i, at, a.load);
  // The second man stays to watch the weighing, then walks back with his partner.
  if (a.load === 'basket' && i) mark = follow(u, reserve,
    [67, 68, { ...reserve, yaw: south }], [68, 73, { ...rest[1], yaw: south }], [73, 74, rest[1]]);
  return { ...mark, floor: COURT };
}

/** One continuous solve. The platform starts to descend only after release. */
export function lading(job: ReturnType<typeof unloading>): Portage {
  const { action: a, brokenSeal, surface, damage, down, phase } = job;
  const seat = surface - 2.88 * down;
  const y = COURT + seat + (carryHeight[a.load] - seat) * a.lift;
  const slope = phase < 12 && (a.load === 'sack' || a.load === 'basket');
  const pitch = slope ? -Math.atan(0.06) * easeIn(a.lift, 0.08, 0) : 0;
  return { ...a, y, pitch, damage, split: job.split && job.spillAge >= 0.51,
    spillAge: job.spillAge, spillY: y + 0.014 + 0.046 * job.caught, brokenSeal,
    overWheel: a.load === 'chest' && phase < 12, crew: [marks(job, 0), marks(job, 1)] };
}
