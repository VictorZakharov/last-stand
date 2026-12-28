// The household stair joins the kitchen and the ale cellar. The cold larder
// has no door into the ale cellar, so its bearers go round by the great vault.
import { archOf, TURRETS } from '../../data/castleStairs.ts';
import { clamp, smooth, TAU } from '../../util.ts';
import type { PorterMark } from './porter.ts';

export type Station = 'cellar' | 'kitchen';
type Spot = readonly [number, number];
type Post = Pick<PorterMark, 'x' | 'z' | 'yaw'>;
export interface Walk extends PorterMark {
  stair?: number;
  shown: boolean;
}

// From turretStair.ts. The first stone overlaps the landing by .04 radians.
export const arch = archOf('southwest');
export const going = (TAU - 0.84) / 22;
export const radius = 1.455;
export const rise = 0.19;
const first = -2.5, approach = 0.55;
const landing = Math.hypot(TURRETS.x + arch.x, TURRETS.z - arch.z) - radius - approach;
const edge = (sign: number) => 0.42 - (sign > 0 ? 0.04 : 0);
const ease = (t: number) => smooth(clamp(t, 0, 1));
const turn = (a: number, b: number, u: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * ease(u);
const mix = (a: Spot, b: Spot, u: number): Spot => [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])];
const distance = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Follow a tangent curve from the arch onto the spiral. Offset both
 * boots normal to it so the inside boot travels the shorter arc. */
export function onStone(sign: number, step: number, r = radius) {
  if (step < 0) {
    const u = clamp(1 - step / first, 0, 1), v = 1 - u;
    const a = edge(sign) - going / 2;
    const reach = -first * radius * going / 3;
    const x3 = radius * Math.sin(a), z3 = radius * Math.cos(a);
    const x2 = x3 - reach * Math.cos(a), z2 = z3 + reach * Math.sin(a);
    const z0 = radius + approach, z1 = z0 - reach;
    const x = sign * u * u * (3 * v * x2 + u * x3);
    const z = v ** 3 * z0 + 3 * v * u * (v * z1 + u * z2) + u ** 3 * z3;
    const dx = sign * (2 * v * u * x2 + u * u * (x3 - x2));
    const dz = -v * v * reach + 2 * v * u * (z2 - z1) + u * u * (z3 - z2);
    const yaw = arch.turn + Math.atan2(dx, dz);
    const out = sign * (r - radius), s = Math.sin(arch.turn), c = Math.cos(arch.turn);
    return { x: -TURRETS.x + x * c + z * s - out * Math.cos(yaw),
      z: TURRETS.z - x * s + z * c + out * Math.sin(yaw), yaw };
  }
  const a = arch.turn + sign * (edge(sign) + going * (step - 0.5));
  return { x: -TURRETS.x + r * Math.sin(a), z: TURRETS.z + r * Math.cos(a), yaw: a + sign * Math.PI / 2 };
}

// Keep north of the working cook and pass the far end of the table. Leave
// the page's post (-8,3.7) clear on the way to the south-west corner.
function path(room: Station, post: Post, second: boolean): Spot[] {
  const bend: Spot[] = room === 'cellar'
    ? [...(second ? [] : [[-12.88, 0.34] as Spot]), [-12.88, -1.54], [-9.25, -1.54],
      [-7.35, -1.15], [-4.14, -1.15], [-4.14, 6.7], [-8.45, 6.7], [-9.3, 5.4],
      [-13.72, 5.4], [-13.86, 9.86]]
    : [...(second ? [] : [[-13.55, 4.21], [-13.55, 2.53]] as Spot[]),
      [-9.22, 2.53], [-9.22, 8.15], [-12.15, 8.15]];
  return [[post.x, post.z], ...bend, [arch.x - landing * Math.sin(arch.turn), arch.z - landing * Math.cos(arch.turn)]];
}

/** Round the corners at walking speed. Measure the arc once so going
 * back to the station follows the same line without any backward strides. */
function route(way: Spot[]) {
  const line = [{ at: way[0], d: 0 }];
  function add(at: Spot) {
    const last = line[line.length - 1];
    line.push({ at, d: last.d + distance(last.at, at) });
  }
  for (let i = 1; i + 1 < way.length; i++) {
    const prev = way[i - 1], p = way[i], next = way[i + 1];
    const before = distance(prev, p), after = distance(p, next);
    const span = Math.min(before * 0.48, after * 0.48, 0.8);
    const a = mix(p, prev, span / before), b = mix(p, next, span / after);
    for (let k = 0; k <= 24; k++) {
      const u = k / 24;
      add(mix(mix(a, p, u), mix(p, b, u), u));
    }
  }
  add(way[way.length - 1]);
  const length = line[line.length - 1].d;
  function at(d: number) {
    let lo = 0, hi = line.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (line[mid].d > d) hi = mid;
      else lo = mid;
    }
    const a = line[lo], b = line[hi];
    return mix(a.at, b.at, clamp((d - a.d) / (b.d - a.d), 0, 1));
  }
  return { length, at };
}

/** At dawn the cellar crew use the turret first. At closing the kitchen
 * staff go first. The landings are empty before the other pair arrive. */
export function indoorRoute(room: Station, posts: readonly Post[]) {
  const sign = room === 'cellar' ? 1 : -1;
  const routes = posts.map((p, i) => route(path(room, p, i === 1)));
  const start = room === 'cellar' ? 0 : 54;
  const speed = 1.06, ramp = 0.55, pivot = 1.45, stride = 0.58;
  const around = radius * going / stride;
  const climb = (9.5 - first) * stride;
  const duration = (length: number) => length / speed + ramp * (1 - around / speed / 2);
  const span = duration(routes[0].length) + pivot + climb + 3.4;
  return {
    start, span, close: room === 'cellar' ? 54 : 0,
    at(i: number, seconds: number, leaving: boolean): Walk {
      const post = posts[i], { length, at } = routes[i];
      const t = (leaving ? seconds : span - seconds) - (i ? 0 : 3.4);
      const stairs = t - pivot - duration(length);
      const reverse = leaving ? 0 : Math.PI;
      if (stairs >= 0) {
        const stair = first + stairs / stride;
        const point = onStone(sign, stair);
        return { x: point.x, z: point.z, yaw: point.yaw + reverse, floor: Math.max(stair, 0) * sign * rise,
          shown: stairs < climb, stair };
      }
      // Slow to the first step's pace without ever stopping in the arch.
      const u = Math.max(0, t - pivot);
      const s = u < ramp ? speed * u * u / (2 * ramp) : -stairs < ramp
        ? length + stairs * (around - (speed - around) * stairs / (2 * ramp)) : speed * (u - ramp / 2);
      const [x, z] = at(s), a = at(s - 0.22), b = at(s + 0.22);
      const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + reverse;
      return { x, z, yaw: turn(post.yaw, yaw, t / pivot), floor: 0, shown: true };
    },
  };
}
