// Routes in metres and seconds. A family shares a clock across the threshold, taking turns on errands.
import { HOUSES, insideOf, outsideOf, type RoomId } from '../data/houses';
import { HERO_RADIUS } from '../data/balance';
import { HOMES, STREETS, type Home } from '../data/neighbours';
import type { Resident } from '../data/neighbourTalk';
import { placeLife } from '../net/placeLife';
import { walkPath } from './walkPath';

export type Task = 'walk' | 'fill' | 'carry' | 'check' | 'wipe' | 'scrub' | 'stir' | 'press' | 'sew' |
  'sit' | 'stretch' | 'warm' | 'wave' | 'point' | 'listen' | 'nod' | 'order' | 'toast' | 'drink' | 'rest';
export interface Stop { x: number; z: number; facing: number }
export interface Errand extends Stop {
  task: Task; at: number; duration: number; speed: number; id: Resident; seat: boolean;
}
type Point = [number, number];
interface Route { path: Point[]; lengths: number[]; length: number }
const routes = new Map<string, Route>();
const DAYS = 340;
const INN = 79;
const BACK = 100;
const HOME = 148;
const CLOCK = 'cottageClock';
/** Hold the clock on one chore while the lab waits for a cold model build. */
export const householdStudy: { at?: number } = {};

/** Stay on one round on entering a room, including at a late join to somebody else's scene. */
export function householdClock() {
  let time = 0, beat = -1;
  const live = (dt: number) => { time += dt; };
  const life = {
    live, whole: () => time, take(t: unknown) { if (typeof t === 'number' && Number.isFinite(t) && t >= 0) time = t; },
    cue() { }, agrees: (a: unknown, b: unknown) => Math.abs(Number(a) - Number(b)) < 0.35,
    arrive() { beat = -1; },
  };
  for (const place of ['village', 'tavern', ...STREETS]) placeLife.lives(place, CLOCK, life);
  return () => {
    live(placeLife.livedBy(CLOCK));
    if (Math.floor(time / 12) !== beat) {
      beat = Math.floor(time / 12);
      placeLife.beat(CLOCK);
    }
    return householdStudy.at ?? time;
  };
}

const stop = (x: number, z: number, facing: number): Stop => ({ x, z, facing });
const ease = (x: number) => x * x * (3 - 2 * x);
const turn = (a: number, b: number, w: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * w;

function road(from: Stop, to: Stop): Route {
  const key = [placeLife.place, from.x, from.z, to.x, to.z].join('/');
  const kept = routes.get(key);
  if (kept) return kept;
  // Share the hero's outdoor grid. Indoors the clear lanes end inside the grid's stand-off
  // distance (a seated hip above a stool), so lay those short paths out with the furniture.
  const path: Point[] = [[from.x, from.z]];
  if (placeLife.place === 'village' || placeLife.place === 'tavern') {
    path.push(...walkPath(from.x, from.z, to.x, to.z, HERO_RADIUS));
  } else path.push([to.x, to.z]);
  const lengths = [0];
  for (let i = 1; i < path.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  }
  const route = { path, lengths, length: lengths[lengths.length - 1] };
  routes.set(key, route);
  return route;
}

function along(route: Route, distance: number): Point {
  const { path, lengths } = route;
  if (distance <= 0) return path[0];
  for (let i = 1; i < path.length; i++) if (distance <= lengths[i]) {
    const u = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
    return [path[i - 1][0] * (1 - u) + path[i][0] * u, path[i - 1][1] * (1 - u) + path[i][1] * u];
  }
  return path[path.length - 1];
}

/** Fixed paths computed in the active place only, with eased starts, ends and turns. */
function walk(id: Resident, from: Stop, to: Stop, at: number, duration: number, task: Task): Errand {
  const route = road(from, to);
  const edge = 0.58, left = duration - at, speed = route.length / (duration - edge);
  const distance = (time: number) => speed * (time < edge ? time * time / (2 * edge) : time - edge / 2);
  const d = at < left ? distance(at) : route.length - distance(left);
  const [x, z] = along(route, d), [x0, z0] = along(route, d - 0.32), [x1, z1] = along(route, d + 0.32);
  const yaw = Math.atan2(x1 - x0, z1 - z0);
  const facing = at < edge ? turn(from.facing, yaw, ease(at / edge)) : left < edge ? turn(to.facing, yaw, ease(left / edge)) : yaw;
  return { id, x, z, facing, task, at, duration, seat: false, speed: speed * Math.min(1, at / edge, left / edge) };
}

export function day(home: Home, member: number, time: number, room: RoomId | null): Errand | null {
  const family = STREETS.indexOf(home), id = HOMES[home][member];
  const t = (time + [0, 11, 81, 92][family] + member * DAYS / 2) % DAYS;
  if (room !== (t < INN ? null : t < BACK ? 'tavern' : t < HOME ? null : home)) return null;
  const act = (spot: Stop, task: Task, start: number, end: number, seat = false): Errand =>
    ({ ...spot, id, task, at: t - start, duration: end - start, speed: 0, seat });
  const go = (a: Stop, b: Stop, start: number, end: number, task: Task = 'walk') =>
    walk(id, a, b, t - start, end - start, task);
  if (!room) {
    const door = outsideOf(home), inn = outsideOf('tavern');
    const yaw = [-0.38, -0.88, 1.4, 0.89][family] + member * 0.11;
    const well = stop(3.08 * Math.sin(yaw), 3.08 * Math.cos(yaw), yaw + Math.PI);
    if (t < 33) return go(door, well, 0, 33);
    if (t < 38) return act(well, 'wave', 33, 38);
    if (t < 44) return act(well, 'fill', 38, 44);
    if (t < 47) return act(well, 'check', 44, 47);
    if (t < INN) return go(well, { ...inn, facing: inn.facing + Math.PI }, 47, INN, 'carry');
    // Return by the square from the two cottages nearest the tavern.
    if (family >= 2) {
      const corner = family === 2 ? stop(5.6, -4.2, 2.8) : stop(5.2, 3.5, 0.8);
      if (t < 121) return go(inn, corner, BACK, 121);
      if (t < 125) return act(corner, 'wave', 121, 125);
      return go(corner, { ...door, facing: door.facing + Math.PI }, 125, HOME);
    }
    return go(inn, { ...door, facing: door.facing + Math.PI }, BACK, HOME);
  }
  if (room === 'tavern') {
    const door = insideOf(room), bar = stop(2.17, family % 2 ? -1.32 : 0.34, Math.PI / 2);
    if (t < 84) return go(door, bar, INN, 84);
    if (t < 88) return act(bar, 'order', 84, 88);
    if (t < 91) return act(bar, 'toast', 88, 91);
    if (t < 95) return act(bar, 'drink', 91, 95);
    return go(bar, { ...door, facing: 0 }, 95, BACK);
  }
  const side = home === 'apiary' || home === 'pottery' ? 1 : -1;
  const door = insideOf(home), hx = HOUSES[home].half[0];
  const child = id === 'lark' || id === 'pip';
  const bench = stop(side * (hx - (child ? 1.31 : 1.4)), 0, side * Math.PI / 2);
  const supper = stop(-side * (hx - (child ? 1.48 : 1.58)), 0, -side * Math.PI / 2);
  const chair = stop(1.56 * side, -1.54, -side * 1.04);
  const before = stop(chair.x - 0.29 * side, chair.z + 0.17, chair.facing);
  const sit = (amount: number) => stop(before.x + (chair.x - before.x) * amount, before.z + (chair.z - before.z) * amount, chair.facing);
  const fire = stop(0, 1.68 - HOUSES[home].half[1], Math.PI);
  if (t < 154) return go(door, bench, HOME, 154);
  if (t < 161) return act(bench, 'wipe', 154, 161);
  if (t < 166) return act(bench, 'nod', 161, 166);
  if (t < 170) return act(bench, 'rest', 166, 170);
  if (t < 173) return go(bench, before, 170, 173);
  if (t < 186) return act(sit(ease(Math.min(1, (t - 173) / 1.15))), 'sit', 173, 186, true);
  if (t < 203) return act(chair, 'sew', 186, 203, true);
  if (t < 210) return act(sit(ease(Math.min(1, (210 - t) / 1.25))), 'stretch', 203, 210, true);
  if (t < 213) return go(before, fire, 210, 213);
  if (t < 232) return act(fire, 'warm', 213, 232);
  if (t < 239) return go(fire, supper, 232, 239);
  if (t < 251) return act(supper, 'stir', 239, 251);
  if (t < 260) return act(supper, 'scrub', 251, 260);
  if (t < 269) return act(supper, 'rest', 260, 269);
  if (t < 277) return go(supper, bench, 269, 277);
  if (t < 293) return act(bench, 'press', 277, 293);
  if (t < 304) return act(bench, 'wipe', 293, 304);
  if (t < 316) return act(bench, 'rest', 304, 316);
  const talk = stop(side, 0.65, side * 1.92);
  if (t < 320) return go(bench, talk, 316, 320);
  if (t < 326) return act(talk, 'point', 320, 326);
  if (t < 337) return act(talk, 'listen', 326, 337);
  return go(talk, { ...door, facing: 0 }, 337, DAYS);
}
