// The village side of an armoury receipt. Use the same round, including any
// delays at the gate, for the team that walks back through the arch empty.
import { VILLAGE_ARCH } from '../../data/castle';
import { ARCH_LANE as lane, ARCH_RETURN, WAITS } from '../../data/swordPickup';
import { clamp, smooth } from '../../util';
import { type Spot, wayThrough } from '../donkeyTeam';
import { armouryLoad, ROUND, RUNS } from './dayBook';
import { DELIVERY } from './freightRoute';

const { x, z } = VILLAGE_ARCH;
const stable: Spot = [WAITS.x, WAITS.z];
const arch: Spot = [x, z];
const step = 0.05;

function route(points: Spot[]) {
  const route = wayThrough(points, step);
  route.push(points[points.length - 1]);
  const last = route.length - 1;
  return (t: number, duration: number) => {
    const f = clamp(t / duration, 0, 1);
    // One second to get under way, one to stop.
    const r = 1 / duration;
    const at = f < r ? f * f / (2 * r) : f > 1 - r ? 1 - r - (1 - f) ** 2 / (2 * r) : f - r / 2;
    const pos = at * last / (1 - r), i = Math.min(last - 1, Math.floor(pos)), a = pos - i;
    const p = route[i], q = route[i + 1], behind = route[Math.max(0, i - 6)], ahead = route[Math.min(last, i + 6)];
    return { x: p[0] + (q[0] - p[0]) * a, z: p[1] + (q[1] - p[1]) * a,
      yaw: Math.atan2(ahead[0] - behind[0], ahead[1] - behind[1]), travel: pos * step,
      speed: last * step / (duration - 1) * clamp(Math.min(t, duration - t), 0, 1) };
  };
}

const call = route([arch, ...lane.slice().reverse(), [13.85, -13.3], [14, -14.95]]);
const hitch = route([[14, -14.95], [13.98, -13.65], [13.56, -12.81], [13.28, -12.56]]);
const out = route([stable, ...lane, arch]);
const home = route([arch, ...lane.slice(2).reverse(), ...ARCH_RETURN]);
const { begins, gone } = DELIVERY;
const start = begins - 53, back = gone + 26, leave = back + 9;

export function swordRun(round: { index: number; time: number }) {
  const next = round.time >= ROUND - 150;
  const index = next ? round.index + 1 : round.index;
  const t = next ? round.time - ROUND : round.time;
  if (index < 0 || index >= RUNS || armouryLoad(index) !== 'Swords' || t < -150 || t >= leave + 24) return null;
  if (t < start) return { phase: 'prepare', index, t } as const;
  if (t >= begins && t < gone) return { phase: 'castle', index, t } as const;
  const outgoing = t < begins;
  const team = outgoing ? out(t - begins + 22, 22) : home(t - gone, 26);
  if (outgoing && t < begins - 22) team.yaw = WAITS.yaw;
  if (!outgoing && t >= back) {
    const end = home(26, 26), f = clamp((t - back) / 6, 0, 1);
    team.x += (WAITS.x - end.x) * smooth(f);
    team.z += (WAITS.z - end.z) * smooth(f);
    team.yaw += (WAITS.yaw - end.yaw) * smooth(f);
    team.travel -= 2.52 * smooth(f);
    team.speed = -2.52 * f * (1 - f);
  }
  const check = outgoing && t < begins - 26;
  const walking = t < start + 21 || t >= leave + 3;
  const handler = t < start + 21 ? call(t - start, 21)
    : t >= leave + 3 ? call(leave + 24 - t, 21)
    : check ? call(21, 21)
    : t < begins - 22 ? hitch(t - begins + 26, 4)
    : t >= leave ? hitch(leave + 3 - t, 3) : null;
  if (handler && t >= leave) handler.yaw += Math.PI;
  if (handler && !walking && check) handler.yaw = -1.88;
  return { phase: 'street', index, t, team, handler, check: check && !walking, loaded: outgoing } as const;
}
