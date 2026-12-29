// The two guests share a story clock, even when someone enters halfway through a reply.
import { clamp, smooth } from '../util';
import { BAR, TABLES, TAVERN_HALF_DEPTH } from './tavern';
import type { Worker } from './farmLife';
import type { Spot } from './village';
import { converse, FROM_BENCH, quiet, STORY_SECONDS, TO_BENCH } from './farmConversation';

export const PEG_RAIL = TAVERN_HALF_DEPTH - 0.035;
export const HAT_Z = PEG_RAIL - 0.119;
export const pegX = (her: boolean) => her ? 1.83 : 1.12;
export type Stop = 'enter' | 'hook' | 'approach' | 'order' | 'carry' | 'sit' | 'story' | 'rise' | 'return' | 'leave';
export interface Supper extends ReturnType<typeof quiet> {
  stop: Stop; at: Spot; face: number; hat: number; seat: number; order: number;
  cup: 'none' | 'serve' | 'carry' | 'table' | 'return'; slide: number;
}
const ease = (t: number) => smooth(clamp(t, 0, 1));
const course = (path: Spot[], k: number): Pick<Supper, 'at' | 'face'> => {
  const lengths = path.slice(1).map(([x, z], i) => Math.hypot(x - path[i][0], z - path[i][1]));
  let rest = lengths.reduce((a, b) => a + b, 0) * clamp(k, 0, 1);
  for (const [i, len] of lengths.entries()) {
    if (rest <= len || i === lengths.length - 1) {
      const [x, z] = path[i], dx = path[i + 1][0] - x, dz = path[i + 1][1] - z;
      return { at: [x + dx * rest / len, z + dz * rest / len], face: Math.atan2(dx, dz) };
    }
    rest -= len;
  }
  throw new Error('Supper walk needs two ends');
};

// Start at the door and go round the chess stools. Approach each long bench from its open end.
// The last part runs these same paths backwards, including the stop to give back the cup.
export function supperAt(id: Worker, elapsed: number, duration: number, first = 0): Supper | null {
  const her = id === 'marketGardener', s = her ? -1 : 1;
  const t = elapsed - (her ? 0 : 5.5), left = duration - elapsed - (her ? 5.5 : 0);
  if (t < 0 || left < 0) return null;
  const door: Spot = [0.08, TAVERN_HALF_DEPTH - 0.02], peg: Spot = [pegX(her) + 0.21, HAT_Z - 0.486];
  const tap: Spot = [BAR.x - 0.74, her ? -0.7 : 0.24];
  const { x, z } = TABLES.longTable;
  const spot: Spot = [x + s * 0.74, z - 0.06];
  const leaving = left < 24.5;
  // In reverse the visit to the counter is shorter than waiting for a drink.
  const p = leaving ? left + (left > 10 ? 5 : 0) : t;
  const v: Supper = { stop: 'enter', at: peg, face: 0, hat: 0, seat: 0, order: 0, cup: 'none', slide: 0,
    ...quiet(), fill: leaving ? 0 : 1, age: t };
  const walk = (stop: Stop, points: Spot[], k: number) => {
    const path = course(points, k);
    v.stop = stop;
    v.at = path.at;
    v.face = path.face + (leaving ? Math.PI : 0);
    return v;
  };
  if (p < 2.4) return walk(leaving ? 'leave' : 'enter', [door, [peg[0], peg[1] - 0.33], peg], p / 2.4);
  v.hat = clamp(p - 2.6, 0, 2.1);
  if (p < 4.9) { v.stop = 'hook'; return v; }
  if (p < 9.2) return walk('approach', [peg, [2.08, 2.39], [2.08, tap[1]], tap], (p - 4.9) / 4.3);
  if (p < 16.4) {
    v.at = tap;
    v.face = Math.PI / 2;
    v.stop = leaving ? 'return' : 'order';
    if (!leaving && p > 9.6 && p < 13.7) {
      v.line = her ? 'A cider, please, Bertram.' : 'A small ale for me, Bert.';
      v.age = p - 9.6;
      v.remaining = 13.7 - p;
      v.say = ease(v.age * 3) * ease(13.7 - p);
      v.order = ease(v.age * 2) * ease(12.6 - p);
    }
    if (p > 13.7 || leaving) {
      v.slide = leaving ? ease((p - 9.2) / 0.8) : ease((p - 13.7) / 1.14);
      v.cup = leaving && p <= 10 ? 'return' : p > 15 ? 'carry' : 'serve';
      v.lift = ease((p - 15) / 1.3);
    }
    return v;
  }
  v.cup = 'carry';
  v.lift = 1;
  if (p < 25.4) {
    const end: Spot = [x + s * 0.58, 0.56];
    return walk('carry', [tap, [1.77, tap[1]], [1.65, 1.86], [-1.5, 1.81], [-1.96, -0.06], [end[0], -0.06], end],
      (p - 16.4) / 9);
  }
  v.at = spot;
  v.face = -s * Math.PI / 2;
  v.seat = ease((p - 25.62) / 1.13);
  v.at[0] -= s * 0.16 * (1 - v.seat);
  v.at[1] -= 0.78 * (1 - ease((p - 26.22) / 1.5));
  v.stop = leaving ? 'rise' : 'sit';
  v.lift = 1 - ease((p - 27.74) / 0.94);
  if (p <= 28.68) return v;
  v.cup = 'table';
  v.reach = ease((29.42 - p) / 0.74);
  if (elapsed < TO_BENCH) return v;
  if (elapsed >= duration - FROM_BENCH) {
    v.fill = 0;
    const goodbye = elapsed - (duration - FROM_BENCH);
    const age = goodbye - (her ? 0 : 3.4);
    if (age >= 0 && age < 3.1) {
      v.age = age;
      v.remaining = 3.1 - age;
      v.line = her ? 'Ready for home?' : 'Aye. Early start tomorrow.';
      v.say = ease(age * 3) * ease(3.1 - age);
    } else if (goodbye > 0 && goodbye < 6.5) v.listen = 0.7;
    return v;
  }
  v.stop = 'story';
  converse(v, id, elapsed - TO_BENCH, (duration - FROM_BENCH - TO_BENCH) / STORY_SECONDS, first);
  return v;
}
