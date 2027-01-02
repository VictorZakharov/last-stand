// The village side of an armoury receipt. Use the same round, including any
// delays at the gate, for the team that walks back through the arch empty.
import { VILLAGE_ARCH } from '../../data/castle';
import { ARCH_LANE as lane, WAITS } from '../../data/swordPickup';
import { clamp, smooth } from '../../util';
import { alongWay, DRAWS, type Spot, wayThrough } from '../donkeyTeam';
import { armouryLoad, ROUND, RUNS } from './dayBook';
import { axleRoad, DELIVERY, progress } from './freightRoute';

const { x, z } = VILLAGE_ARCH;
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
    const pos = at * last / (1 - r);
    return { ...alongWay(route, pos, 6), travel: pos * step,
      speed: last * step / (duration - 1) * clamp(Math.min(t, duration - t), 0, 1) };
  };
}

const call = route([arch, ...lane.slice().reverse(), [13.85, -13.3], [14, -14.95]]);
const hitch = route([[14, -14.95], [13.98, -13.65], [13.56, -12.81], [13.28, -12.56]]);
// Track the rolling axle. The saddle leads it around each bend by the length of the shafts.
const backBy = 2.52;
const yard = (d: number): Spot =>
  [WAITS.x + (d - DRAWS) * Math.sin(WAITS.yaw), WAITS.z + (d - DRAWS) * Math.cos(WAITS.yaw)];
const out = axleRoad([yard(0), yard(1.55), ...lane.slice(0, -1), [x - DRAWS, z]], WAITS.yaw, DRAWS, false);
const home = axleRoad([[x + DRAWS, z], ...lane.slice(1).reverse(), [15.15, -11.5], [15.05, -13.72],
  [14.18, -14.65], [12.9, -14.58], yard(backBy - 0.8), yard(backBy)], -Math.PI / 2, DRAWS, false);

function roll(road: typeof out, time: number, duration: number) {
  const run = progress(time, duration, road.cost);
  const p = road.at(run.distance);
  const bend = Math.atan(p.curve * DRAWS);
  return { x: p.x, z: p.z, yaw: p.yaw, travel: p.d, speed: run.speed / (p.drag * Math.cos(bend)), bend };
}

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
  const team = outgoing ? roll(out, t - begins + 22, 22) : roll(home, t - gone, 26);
  if (!outgoing && t >= back) {
    const f = clamp((t - back) / 6, 0, 1);
    const reverse = backBy * smooth(f);
    team.x -= Math.sin(WAITS.yaw) * reverse;
    team.z -= Math.cos(WAITS.yaw) * reverse;
    team.travel -= reverse;
    team.speed = -backBy * f * (1 - f);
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
