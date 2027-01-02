// Routes in metres and seconds. A family shares a clock across the threshold, taking turns on errands.
import { HOUSES, insideOf, outsideOf, type RoomId } from '../data/houses';
import { HERO_RADIUS } from '../data/balance';
import { CAMPFIRE, NOTICE, WELL } from '../data/village';
import { passage, type Crossing } from './neighbourDoors';
import { HOMES, PEOPLE, STREETS, type Home } from '../data/neighbours';
import type { Resident } from '../data/neighbourTalk';
import { placeLife } from '../net/placeLife';
import { villageRoute } from './villageRoutes';
import { walkPath } from './walkPath';
import { LIP, fillReach } from './wellDraw';
import { WOOD_CLEARING } from '../data/littleWood';
import { LANE } from './dogGreeting';
import { bedAt, progress, RISE, type BedMotion } from './cottageBed';

export type Task = 'walk' | 'fill' | 'carry' | 'check' | 'wipe' | 'scrub' | 'stir' | 'press' | 'sew' |
  'sit' | 'stretch' | 'warm' | 'wave' | 'point' | 'listen' | 'nod' | 'order' | 'toast' | 'drink' | 'rest' |
  'read' | 'deliver' | 'unload' | 'arrange' | 'draw' | 'water' | 'trim' | 'rollWax' | 'turnClay' | 'layCloth' | 'printCloth' |
  'settle' | 'sleep' | 'wake' | 'scratch' | 'snack';
export interface Stop { x: number; z: number; facing: number }
export interface Errand extends Stop {
  task: Task; at: number; duration: number; speed: number; id: Resident; seat: boolean;
  door?: Crossing; partner?: Resident; focus?: Stop; lift?: number; empty?: boolean; question?: number;
  waitingBehind?: Resident; direction?: number; glance?: number; indicated?: Stop;
  bed?: BedMotion; bareHead?: boolean; plantByBed?: number;
  visitDog?: number; petHead?: import('../engine/api/index.ts').Node;
}
type Point = [number, number];
interface Route { path: Point[]; lengths: number[]; length: number }
const routes = new Map<string, Route>();
const DAYS = 340;
// Walk at an indoor pace and leave a full step to turn into the aisle.
const BED_WALK = 8;
export const SETTLE_AT = 339;
export const RISE_AT = 321 - BED_WALK - RISE;
const NIGHT_FORK = SETTLE_AT - BED_WALK;
const TO_DOOR = DAYS - RISE_AT, FROM_FORK = DAYS - NIGHT_FORK;
export const PLANT_END = 0.732;
export const offsets = [0, 11, 81, 92];
// Stand close enough to press the wax or guide the pot with straight wrists.
export const WORK_STEP = 0.094;
// Pair the water rounds, leaving the other visits staggered. The second house in
// each pair sets out eleven seconds earlier. At most two callers share the lane.
const waterRound = (family: number) => family - family % 2;
function outingOf(family: number, round: number) {
  const trip = (round + family) % 4;
  return family % 2 && trip < 2 ? 1 - trip : trip;
}
export const WATER_START = 287;
export function sinceWatering(home: Home, time: number) {
  const family = STREETS.indexOf(home), round = time + offsets[family] + waterRound(family) * DAYS - WATER_START;
  return Math.min((round + DAYS * 4) % (4 * DAYS), (round + DAYS * 5.5) % (4 * DAYS));
}
const INN = 79;
const BACK = 100;
const HOME = 148;
const CLOCK = 'cottageClock';
/** Hold the clock on one chore while the lab waits for a cold model build. */
export const householdStudy: { at?: number; hour?: number; time: number; seek?: (time: number) => void } = { time: 0 };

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
  if (import.meta.env.DEV) householdStudy.seek = t => { time = t; beat = -1; };
  return () => {
    live(placeLife.livedBy(CLOCK));
    if (Math.floor(time / 12) !== beat) {
      beat = Math.floor(time / 12);
      placeLife.beat(CLOCK);
    }
    householdStudy.time = householdStudy.at ?? time;
    return householdStudy.time;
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
  if (placeLife.place === 'village') {
    path.push(...villageRoute(from.x, from.z, to.x, to.z));
  } else if (placeLife.place === 'tavern') {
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
  const edge = Math.min(0.86, duration * 0.25), left = duration - at;
  // Integrate eased acceleration so speed, planted steps and arrival agree. On long
  // routes let the pace drift over several strides without moving either endpoint.
  const ramp = Math.min(1, at / edge, left / edge);
  const near = Math.min(at, left), span = duration - edge;
  const elapsed = near < edge ? edge * ramp ** 3 * (1 - 0.5 * ramp) : near - edge / 2;
  const fraction = (at < left ? elapsed : span - elapsed) / span;
  const cycles = Math.round(duration / (6 + id.charCodeAt(0) % 4));
  const phase = id.charCodeAt(1), stride = cycles * 2 * Math.PI;
  const change = duration >= 8 ? (task === 'carry' ? 0.046 : 0.073) : 0;
  const pace = phase + stride * fraction;
  const d = route.length * (fraction + (change ? change * (Math.sin(pace) - Math.sin(phase)) / stride : 0));
  const speed = route.length / span * ease(ramp) * (1 + change * Math.cos(pace));
  const [x, z] = along(route, d), [x0, z0] = along(route, d - 0.44), [x1, z1] = along(route, d + 0.52);
  const yaw = Math.atan2(x1 - x0, z1 - z0);
  const facing = at < edge ? turn(from.facing, yaw, ease(at / edge)) : left < edge ? turn(to.facing, yaw, ease(left / edge)) : yaw;
  const [aheadX, aheadZ] = along(route, d + 1.28);
  const heading = left < edge ? to.facing : Math.atan2(aheadX - x, aheadZ - z);
  const glance = Math.atan2(Math.sin(heading - facing), Math.cos(heading - facing));
  return { id, x, z, facing, task, at, duration, seat: false, speed, direction: yaw,
    glance: Math.max(-0.54, Math.min(0.54, glance)) * ease(ramp) };
}

export const bedtime = { pip: 20, lark: 20.25, fenn: 21, mara: 21.5, ena: 22, nessa: 22.25, orrin: 22.75, bram: 23.25 };

const sinceBedtime = (id: Resident, hour: number) => ((hour < 6 ? 24 + hour : hour) - bedtime[id]) * 3600;

// What was set out at the morning wipe stays until the craft starts.
// The printed cloth and full cup then stay until the next preparation.
export function preparedFor(home: Home, time: number, hour: number) {
  const family = STREETS.indexOf(home);
  for (const member of [0, 1]) {
    const age = time + offsets[family] + member * DAYS / 2;
    const t = age % DAYS;
    if (t < 161 || t >= 277 || sinceBedtime(HOMES[home][member], hour) >= t + FROM_FORK || (hour - 6) * 3600 < t + TO_DOOR) continue;
    return outingOf(family, Math.floor(age / DAYS) + member) === 0 ? 8 : 16;
  }
  return 0;
}
// Allow a full bridge crossing from Honeycomb. Move the paired Madder
// appointment with it so the next carrier waits behind a real customer.
const waterArrival = { fenn: 42, ena: 43, mara: 45, pip: 44, nessa: 31, bram: 32, orrin: 27, lark: 26 };
const line = stop(WELL.x, LIP.z + 2.196, Math.PI);
const fillSeconds = 8, checkSeconds = 3;

/** Reserve by arrival on the shared round, never by model load order. A late join
 * or a return from indoors sees the same place in line. Skip a sleeping caller. */
function fetchWater(family: number, member: number, t: number, hour: number, door: Stop, inn: Stop): Errand {
  const id = HOMES[STREETS[family]][member], arrival = waterArrival[id];
  const draw = stop(WELL.x, LIP.z + fillReach(PEOPLE[id].cut === 'child'), Math.PI);
  let ahead: Resident | undefined, advance = arrival;
  if (family === waterRound(family)) {
    const first = HOMES[STREETS[family + 1]][member];
    const lead = offsets[family + 1] - offsets[family];
    // Do not wait behind someone who took the fork towards bed or
    // who has not yet got up and walked from their bed to the door.
    if (sinceBedtime(first, hour) < t + lead + FROM_FORK && (hour - 6) * 3600 >= t + lead + TO_DOOR) {
      ahead = first;
      advance = waterArrival[first] - lead + 1 + fillSeconds + checkSeconds + 1.65;
    }
  }
  const atWell = ahead ? advance + 2.25 : arrival;
  const fill = atWell + 1, check = fill + fillSeconds, leave = check + checkSeconds;
  const hold = (at: Stop, task: Task, start: number, end: number): Errand =>
    ({ ...at, id, task, at: t - start, duration: end - start, speed: 0, seat: false });
  if (t < arrival) return { ...walk(id, door, ahead ? line : draw, t - 2, arrival - 2, 'carry'), empty: true };
  if (t < advance) return { ...hold(line, 'carry', arrival, advance), empty: true, waitingBehind: ahead };
  if (t < atWell) return { ...walk(id, line, draw, t - advance, atWell - advance, 'carry'), empty: true };
  if (t < fill) return { ...hold(draw, 'carry', atWell, fill), empty: true };
  if (t < check) return hold(draw, 'fill', fill, check);
  if (t < leave) return hold(draw, 'check', check, leave);
  return walk(id, draw, { ...inn, facing: inn.facing + Math.PI }, t - leave, INN - 2 - leave, 'carry');
}

export function day(home: Home, member: number, time: number, room: RoomId | null, hour = 12): Errand | null {
  const family = STREETS.indexOf(home), id = HOMES[home][member];
  const age = time + offsets[family] + member * DAYS / 2;
  const t = age % DAYS;
  const action = appointment(home, member, room, hour, family, id, age, t);
  if (action && room === home) {
    // Leave outdoor hats off from waking until going out through the door.
    const fromRise = (t + DAYS - RISE_AT) % DAYS;
    const dawn = (hour - 6) * 3600;
    const headedToBed = t >= 148 && sinceBedtime(id, hour) >= t - NIGHT_FORK;
    action.bareHead = headedToBed || fromRise < TO_DOOR && dawn >= fromRise && dawn < fromRise + DAYS;
  }
  return action;
}

function appointment(home: Home, member: number, room: RoomId | null, hour: number, family: number,
  id: Resident, age: number, t: number): Errand | null {
  // Finish the current round. At the last indoor fork head to bed instead of the door.
  // The elapsed time since that fork is shared even with a player arriving mid-walk.
  const since = sinceBedtime(id, hour);
  const windingDown = (t + DAYS - NIGHT_FORK) % DAYS;
  // Waking at 06:00 must not drop a sleeper into the middle of an outing.
  // Rejoin at the next indoor walk towards the hearth, staggered by household.
  const dawn = (hour - 6) * 3600, waking = (t + DAYS - RISE_AT) % DAYS;
  const morning = dawn >= waking && dawn < waking + DAYS && waking < RISE + BED_WALK;
  if (since >= windingDown || (dawn >= 0 && dawn < waking) || morning) {
    if (room !== home) return null;
    const evening = since >= windingDown && since < windingDown + DAYS && windingDown < BED_WALK + RISE;
    if (morning && waking >= RISE || evening && windingDown < BED_WALK) {
      const side = home === 'apiary' || home === 'pottery' ? 1 : -1;
      const aisle = bedAt(home, member, RISE);
      const hearth = stop(0.89 * side, -0.14, side * 0.39);
      const start = morning ? aisle : hearth, end = morning ? hearth : aisle;
      const at = morning ? waking - RISE : windingDown;
      let step: Errand;
      if (home === 'orchard') {
        // The beds are behind the hearth stools. Take the open end of the
        // row before turning in, clear of the seat and the press handle.
        const corner = stop((member ? 1 : -1) * 2.35, -0.736, 0);
        corner.facing = Math.atan2(end.x - start.x, end.z - start.z);
        const split = member ? 3.32 : 3.85;
        const fork = morning ? split : BED_WALK - split;
        step = at < fork ? walk(id, start, corner, at, fork, 'walk') : walk(id, corner, end, at - fork, BED_WALK - fork, 'walk');
      } else step = walk(id, start, end, at, BED_WALK, 'walk');
      const distanceInTime = morning ? at : BED_WALK - at;
      // A short final leg into the rear row still needs time for a
      // half turn. Start pivoting on approach instead of spinning at rest.
      const pivot = 1.38;
      if (distanceInTime < pivot) {
        step.facing = turn(aisle.facing, step.direction!, progress(distanceInTime, 0.02, pivot));
      }
      step.plantByBed = 1 - progress(distanceInTime, 0, 0.47);
      return step;
    }
    const at = morning ? waking : evening ? windingDown - BED_WALK : 0;
    const spot = bedAt(home, member, morning ? at : evening ? RISE - at : 0);
    return { id, ...spot, task: morning ? 'wake' : evening ? 'settle' : 'sleep',
      at, duration: morning || evening ? RISE : 36000, seat: false, speed: 0 };
  }
  const outing = outingOf(family, Math.floor(age / DAYS) + member);
  const innDay = outing === 0 || outing === 3;
  if (room !== (t >= HOME ? home : !innDay || t < INN || t >= BACK ? null : 'tavern')) return null;
  const threshold = t < 2 || t >= DAYS - 2 ? passage(id, home, t < 2 ? t : t - DAYS, false)
    : Math.abs(t - HOME) < 2 ? passage(id, home, t - HOME, true)
    : innDay && Math.abs(t - INN) < 2 ? passage(id, 'tavern', t - INN, true)
    : innDay && Math.abs(t - BACK) < 2 ? passage(id, 'tavern', t - BACK, false) : null;
  if (threshold) {
    // Keep what the player sees in the resident's hands across the entire street,
    // including the steps between the sill and the start or end of the route.
    if (!room && t < 2 && outing === 1) return { ...threshold, task: 'deliver' };
    if (!room && outing === 0 && (t < 2 || t < INN && threshold.door?.house === 'tavern')) {
      return { ...threshold, task: 'carry', empty: t < 2 };
    }
    return threshold;
  }
  const act = (spot: Stop, task: Task, start: number, end: number, seat = false): Errand =>
    ({ ...spot, id, task, at: t - start, duration: end - start, speed: 0, seat });
  const go = (a: Stop, b: Stop, start: number, end: number, task: Task = 'walk') =>
    walk(id, a, b, t - start, end - start, task);
  if (!room) {
    const door = outsideOf(home), inn = outsideOf('tavern');
    const back = { ...door, facing: door.facing + Math.PI };
    if (t < INN && outing === 0) return fetchWater(family, member, t, hour, door, inn);
    const notice = stop(NOTICE.x + Math.sin(NOTICE.facing) * 1.36, NOTICE.z + Math.cos(NOTICE.facing) * 1.36,
      NOTICE.facing + Math.PI);
    const fire = stop(CAMPFIRE[0] + 1.73, CAMPFIRE[1] + 0.25, -1.71);
    const shop = outsideOf('merchant');
    const delivery = { ...shop, facing: shop.facing + Math.PI };
    const arrive = { fenn: 41, ena: 42, mara: 29, pip: 27, nessa: 34, bram: 35, orrin: 34, lark: 31 }[id];
    // Give the potters a whole afternoon for the woodland circuit from the west bank.
    if (home === 'pottery' && outing === 2) {
      const glade = stop(WOOD_CLEARING.x, WOOD_CLEARING.z, -1.14);
      if (t < 58) return go(door, glade, 2, 58);
      if (t < 68) return act(glade, 'rest', 58, 68);
      if (t < 79) return act(glade, 'snack', 68, 79);
      return go(glade, back, 79, 146);
    }
    if (outing === 1 || outing === 2) {
      // Trade runs and quiet afternoons away from the inn. Stagger the public stands.
      const trade = outing === 1, a = trade ? delivery : notice, b = trade ? notice : fire;
      const first = trade && family === 0 ? 48 : arrive + (family >= 2 || trade ? 12 : 3);
      const done = first + (trade && family === 0 ? 13 : 18);
      if (t < first) return go(door, a, 2, first, trade ? 'deliver' : 'walk');
      if (t < first + 9) return act(a, trade ? 'unload' : 'read', first, first + 9);
      if (t < done) return act(a, trade ? 'arrange' : 'draw', first + 9, done);
      if (t < 86) return go(a, b, done, 86);
      if (t < 96) return act(b, trade ? 'read' : 'warm', 86, 96);
      if (t < 104) return act(b, trade ? 'draw' : 'snack', 96, 104);
      return go(b, back, 104, 146);
    }
    if (t < INN) {
      if (t < arrive) return go(door, notice, 2, arrive);
      const draw = Math.min(arrive + 9, 45);
      if (t < draw) return act(notice, 'read', arrive, draw);
      if (t < draw + 5) return act(notice, 'draw', draw, draw + 5);
      return go(notice, { ...inn, facing: inn.facing + Math.PI }, draw + 5, 77);
    }
    if (family >= 2) {
      if (family === 3 && outing === 3) {
        const step = t < 118 ? go(inn, LANE, 102, 118) : t < 126 ? act(LANE, 'rest', 118, 126) : go(LANE, back, 126, 146);
        if (t >= 107 && t < 126) step.visitDog = t - 118;
        return step;
      }
      if (home === 'pottery') return go(inn, back, 102, 146);
      const corner = stop(5.6, -4.2, 2.8);
      if (t < 122) return go(inn, corner, 102, 122);
      return go(corner, back, 122, 146);
    }
    return go(inn, back, 102, 146);
  }
  if (room === 'tavern') {
    const door = insideOf(room), bar = stop(id === 'lark' || id === 'pip' ? 3.22 : 3.07,
      family % 2 ? -1.39 : 0.29, Math.PI / 2);
    if (t < 85) return go(door, bar, 81, 85);
    if (t < 88) return act(bar, 'order', 85, 88);
    if (t < 91) return act(bar, 'toast', 88, 91);
    if (t < 95) return act(bar, 'drink', 91, 95);
    return go(bar, { ...door, facing: 0 }, 95, 98);
  }
  const side = home === 'apiary' || home === 'pottery' ? 1 : -1;
  const door = insideOf(home), hx = HOUSES[home].half[0];
  const child = id === 'lark' || id === 'pip';
  const stepIn = !child && home !== 'orchard' ? WORK_STEP : 0;
  const bench = stop(side * (hx - (child ? 1.31 : 1.4) + stepIn), 0, side * Math.PI / 2);
  const supper = stop(-side * (hx - (child ? 1.48 : 1.58)), 0, -side * Math.PI / 2);
  const chair = stop(1.56 * side, -1.54, -side * 1.04);
  const before = stop(chair.x - 0.29 * side, chair.z + 0.17, chair.facing);
  const sit = (amount: number) => stop(before.x + (chair.x - before.x) * amount, before.z + (chair.z - before.z) * amount, chair.facing);
  const fire = stop(0, 1.68 - HOUSES[home].half[1], Math.PI);
  // The returning resident and their housemate actually face one another. The one by the
  // hearth indicates the workbench once the other has waved back, then waits for their reply.
  const talk = stop(0.89 * side, -0.14, 0);
  const greet = stop(1.42 * side, 1.14, 0);
  talk.facing = Math.atan2(greet.x - talk.x, greet.z - talk.z);
  greet.facing = talk.facing + Math.PI;
  const social = (at: Stop, task: Task, start: number, end: number, focus: Stop): Errand =>
    ({ ...act(at, task, start, end), partner: HOMES[home][1 - member], focus });
  if (t < 152) return go(door, greet, 150, 152);
  if (t < 155) return social(greet, 'wave', 152, 155, talk);
  if (t < 158) return social(greet, 'nod', 155, 158, talk);
  if (t < 161) return go(greet, bench, 158, 161);
  if (t < 166) return act(bench, home === 'dyehouse' ? 'layCloth' : 'wipe', 161, 166);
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
  // Only the round that brought water back from the well. Leave both tools
  // here when finished, then return to the usual spot before the next greeting.
  if (outing === 0 && t >= 285 && t < 304) {
    const plants = stop(bench.x + side * ((child ? 0.078 : 0.039) - stepIn), side * PLANT_END, bench.facing);
    if (t < WATER_START) return go(bench, plants, 285, WATER_START);
    if (t < 295) return act(plants, 'water', WATER_START, 295);
    if (t < 302) return act(plants, 'trim', 295, 302);
    return go(plants, bench, 302, 304);
  }
  if (t < 293) {
    const craft = home === 'apiary' ? 'rollWax' : home === 'pottery' ? 'turnClay' : home === 'dyehouse' ? 'printCloth' : 'press';
    return act(bench, craft, 277, outing === 0 ? 285 : 293);
  }
  if (t < 304) return act(bench, 'wipe', 293, 304);
  if (t < 316) return act(bench, 'rest', 304, 316);
  if (t < 321) return go(bench, talk, 316, 321);
  // Only an offer of help refers to the bench. Keep looking at the listener for small talk.
  const question = [4, 0, 3, 5][Math.floor(age / DAYS) % 4];
  if (t < 325) return { ...social(talk, 'listen', 321, 325, greet), question };
  if (t < 328) {
    const reply = social(talk, question === 4 ? 'point' : 'listen', 325, 328, greet);
    // The work itself sits beyond the place where a person stands at the bench.
    if (question === 4) reply.indicated = stop(bench.x + side * 0.53, bench.z, bench.facing);
    return reply;
  }
  if (t < 334) return act(talk, 'rest', 328, 334);
  return go(talk, { ...door, facing: 0 }, 334, 338);
}
