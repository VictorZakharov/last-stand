// Two rounds among the beds and livestock. Local work follows the shared village clock. Longer journeys use
// the same walk grid as a click across the river, and start at the hour of the host's day.
import { LitMaterial, Mesh, Vec3 } from '../engine/api/index.ts';
import { sphere } from '../engine/api/shapes/index.ts';
import { farmSounds } from '../core/sounds/farm';
import { bedSounds } from '../audio/neighbourSpeech';
import { EMPTY, release, SCOOP, SET_DOWN, SPILL } from '../data/farmWater';
import { ripple, splash, waterDeep } from '../world/river/water';
import { FARM, FARM_HOME, WORKERS, farmObjects, onFarm, workBeat, type Chore, type Worker } from '../data/farmLife';
import { conversations, FROM_BENCH, STORY_SECONDS, SUPPER_IN, SUPPER_SECONDS, TO_BENCH } from '../data/farmConversation';
import { supperAt, type Supper } from '../data/farmSupper';
import { guestAtSupper, openSupper, showSupper } from './farmInn';
import { HERO_RADIUS } from '../data/balance';
import type { Spot } from '../data/village';
import { insideOf, outsideOf } from '../data/houses';
import { bedPlace, progress, RISE } from '../world/cottageBed';
import { crossing, farmDoors, moveDoors, type Crossing } from '../world/neighbourDoors';
import { isCoop } from '../net/role';
import { BEDS, GARDEN, GATE, SHED } from '../data/garden';
import { farmBody, prepareWorker, type FarmBody } from '../entities/models/farmWorker';
import { atHeroDetail, heroDetail } from '../entities/models/detail';
import { G } from '../state';
import { villageClock } from '../net/villageLink';
import { groundHeight } from '../world/ground';
import { FOOTBRIDGE } from '../world/villageLand';
import { walkPath, walkLength } from '../world/walkPath';
import { roamers } from '../world/places/oddments';
import { buildLater } from './behind';
import { heldHour, hourNow } from './clock';
import { calledOver } from './village';
import { feedStock } from './villageAnimals';

const workers = new Map<Worker, FarmBody>();
// Hob still draws water at the ford. Linnet's wooden landing has a fixed dry approach.
function stockmanFord(): void {
  for (const stop of FARM.stockman.round) {
    if (stop.chore !== 'fill') continue;
    const [x, z] = stop.at;
    for (let n = 0; n <= 36; n++) {
      const sx = x + Math.sin(stop.face) * n * 0.05, sz = z + Math.cos(stop.face) * n * 0.05;
      if (waterDeep(sx, sz) < 0.215) continue;
      stop.at = [sx, sz];
      break;
    }
  }
}
export const farmActor = (id: Worker) => workers.get(id)?.root;
export const farmGuestBody = (id: Worker) => workers.get(id);
/** The lab can hold a particular moment in a round, independently of the daylight. */
export const farmStudy = { seconds: null as number | null };
let asked = false;
export function queueWorkers(): void {
  if (asked) return;
  asked = true;
  stockmanFord();
  const detail = heroDetail();
  for (const id of WORKERS) {
    void prepareWorker(id, detail).then(() => buildLater(id, atHeroDetail(farmBody(id), detail), (body) => {
      body.root.visible = false;
      workers.set(id, body);
    }));
  }
}

interface Stop { at: Spot; chore: Chore; seconds: number; face: number }
interface Visit { place: 'outside' | 'tavern' | 'gardener' | 'bed'; door?: Crossing; lift?: number; at: Spot; face: number; chore: Chore; reach: number; supper?: Supper }
const distance = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const heading = (a: Spot, b: Spot) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const gate: Spot = [GARDEN.x + GATE.x, GARDEN.z - GARDEN.halfZ - 1];
const shed: Spot = [GARDEN.x + SHED.x - 0.5, GARDEN.z];
const door = outsideOf(FARM_HOME);
const home: Spot = [door.x, door.z];
// The river is fordable. Aim for the plank bridge on the morning walk instead of wading straight to work.
const bridgeEnd = (side: number): Spot => {
  const d = (FOOTBRIDGE.half + 1) * side;
  return [FOOTBRIDGE.x + d * FOOTBRIDGE.way[0], FOOTBRIDGE.z + d * FOOTBRIDGE.way[1]];
};
const villageBank = bridgeEnd(-1), farmBank = bridgeEnd(1);
const asleep: Visit = { place: 'bed', at: home, face: door.facing, chore: 'look', reach: 0 };
const bar = outsideOf('tavern'), inn: Spot = [bar.x, bar.z];

/** The last metre at the garden gate is narrower than the pathfinder's margin. Walk down the middle of the path. */
function rowToGate(at: Spot): Spot[] {
  const aisle = GARDEN.x + GATE.x;
  return [[at[0], GARDEN.z], [aisle, GARDEN.z], gate];
}

const journeys = new Map<string, Spot[]>();
function road(a: Spot, b: Spot): Spot[] {
  const key = a.join() + '/' + b.join();
  const known = journeys.get(key);
  if (known) return known;
  if (!Number.isFinite(walkLength(...a, ...b, HERO_RADIUS))) return [];
  const path = [a, ...walkPath(...a, ...b, HERO_RADIUS)];
  journeys.set(key, path);
  return path;
}

/** A walk sampled by metres along it, so an arrival partway through a trip sees the same crossing. */
function along(points: Spot[], metres: number, chore: Chore = 'walk'): Visit | null {
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1], b = points[k], length = distance(a, b);
    if (length > metres) {
      const f = metres / length;
      return { at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], face: heading(a, b),
        place: 'outside', chore, reach: 0 };
    }
    metres -= length;
  }
  return null;
}

function working(id: Worker, t: number, span: number): Visit {
  const { pace, round } = FARM[id];
  const next = (k: number) => round[(k + 1) % round.length];
  const duration = (stop: Stop, k: number) => stop.seconds + distance(stop.at, next(k).at) / pace;
  const period = round.reduce((sum, stop, k) => sum + duration(stop, k), 0);
  // Fit whole rounds between appointments so every departure starts where the last circuit ended.
  let at = (t * Math.round(span / period) * period / span) % period;
  for (const [k, stop] of round.entries()) {
    if (at < stop.seconds) {
      const collecting = next(k).chore === 'empty';
      const left = stop.seconds - at;
      if (collecting && left < 2.38) {
        return { place: 'outside', at: stop.at, face: stop.face, chore: 'empty', reach: 1 - left / 1.19 };
      }
      const beat = workBeat(id, at);
      const reach = stop.chore === 'fill' ? at : stop.chore === 'pour' ? 3.5 + at :
        stop.chore === 'look' ? 0 : beat * Math.min(1, left - (collecting ? 2.38 : 0));
      return { place: 'outside', at: stop.at, face: stop.face, chore: stop.chore, reach };
    }
    const chore = stop.chore === 'fill' || stop.chore === 'full' ? 'full' :
      stop.chore === 'empty' || next(k).chore === 'empty' ? 'empty' : 'walk';
    const walk = along([stop.at, next(k).at], (at - stop.seconds) * pace, chore);
    // One short backward step from the leaves to the pail, still facing the bed.
    if (walk && stop.chore === 'tend' && next(k).chore === 'look') walk.face = stop.face;
    if (walk && chore === 'empty') walk.reach = 1;
    if (walk) return walk;
    at -= duration(stop, k);
  }
  return { place: 'outside', ...round[0], reach: 0 };
}

// With ?hour=20&story=1..10 open on that conversation, then follow them home.
const requested = Number(new URLSearchParams(location.search).get('story'));
const delivery = 11.5;
let evening: number | undefined;

// A worker crosses a sill at t = 0. A shared doorway can be in use by both
// schedules, so a second arrival may hold it open but never slam it shut.
const returnTrip = 76;
const unload = 100, leaveInn = 160;
function threshold(house: 'gardener' | 'tavern', t: number, entering: boolean, carry = false): Visit {
  const step = crossing(house, t, entering);
  return { place: entering === (t < 0) ? 'outside' : house, at: [step.x, step.z], face: step.facing,
    chore: carry ? 'carry' : 'walk', reach: 0, door: step.door, lift: step.lift };
}

function timedWalk(path: Spot[], elapsed: number, duration: number, chore: Chore = 'walk') {
  let metres = 0;
  for (let k = 1; k < path.length; k++) metres += distance(path[k - 1], path[k]);
  return along(path, Math.max(0, Math.min(0.999999, elapsed / duration)) * metres, chore);
}

// Both halves of a visit are functions of the village clock. No indoor view
// needs to search the outdoor navigation grid, even when joining mid-journey.
const HOME_WALK = 7;
function farmhouse(id: Worker, hour: number, fromInn: number, scale: number): Visit {
  const leaving = (hour - FARM[id].rise) * 3600;
  const returning = fromInn - returnTrip;
  const morning = hour < 12;
  const t = morning ? -leaving : returning;
  if (t < 0) return asleep;
  if (t < 2) return threshold(FARM_HOME, morning ? -t : t, !morning);
  if (t >= HOME_WALK) return asleep;
  const member = Number(id === WORKERS[1]), side = member ? 1 : -1;
  const aisle = bedPlace(FARM_HOME, member, scale, RISE);
  const entry = insideOf(FARM_HOME);
  const path: Spot[] = [[entry.x, entry.z], [side * 1.3, 1.35], [aisle.x, aisle.z]];
  const left = HOME_WALK - t, duration = HOME_WALK - 2;
  // Slow the final step as the feet plant by the mattress, keeping the
  // clock at the door unchanged. Walk the same curve in reverse at dawn.
  const edge = 0.94;
  const distance = (left < edge ? left * left / (2 * edge) : left - edge / 2) / (duration - edge / 2);
  const step = timedWalk(morning ? path.reverse() : path, morning ? distance : 1 - distance, 1);
  if (!step) return asleep;
  const face = aisle.facing + wrap(step.face - aisle.facing) * progress(left, 0, 1.41);
  return { ...step, face, place: FARM_HOME };
}

/** The street legs are computed only outdoors. Indoors the same time determines who's at the bar. */
export function whereabouts(id: Worker, hour: number, t: number, indoors: boolean): Visit {
  const { rise, bed, supper, pace } = FARM[id];
  const since = (start: number) => (hour - start) * 3600;
  const her = id === 'marketGardener';
  if (hour < rise || since(bed) > SUPPER_IN) return asleep;
  const preview = heldHour() === 20 && hour === 20;
  const single = preview && Number.isInteger(requested) && requested > 0 && requested <= conversations.length;
  const atInn = preview ? t + (single ? TO_BENCH : 0) : since(supper) - SUPPER_IN;
  const duration = single ? TO_BENCH + STORY_SECONDS + FROM_BENCH : SUPPER_SECONDS;
  const fromInn = atInn - duration + (her ? 5.5 : 0);
  const entry = atInn - (her ? 0 : 5.5);
  const elapsed = since(delivery);
  // Take the vegetables through the tavern door and down the open aisle
  // to Bertram. Coming out empty-handed follows the same route in reverse.
  if (her && elapsed >= unload - 2 && elapsed < leaveInn + 2) {
    if (elapsed < unload + 2) return threshold('tavern', elapsed - unload, true, true);
    if (elapsed >= leaveInn - 2) return threshold('tavern', elapsed - leaveInn, false);
    const start = insideOf('tavern'), counter: Spot = [3.05, 0.29];
    const aisle: Spot[] = [[start.x, start.z], [2.08, 2.1], [2.08, counter[1]], counter];
    const outward = elapsed >= leaveInn - 8;
    const walking = outward ? timedWalk(aisle.reverse(), elapsed - (leaveInn - 8), 6)
      : elapsed < unload + 8 ? timedWalk(aisle, elapsed - unload - 2, 6, 'carry') : null;
    return walking ? { ...walking, place: 'tavern' }
      : { place: 'tavern', at: counter, face: Math.PI / 2, chore: elapsed < unload + 10 ? 'carry' : 'talk', reach: 0 };
  }
  if (!preview && !indoors && entry < 0 && entry >= -2) return threshold('tavern', entry, true);
  if (!preview && !indoors && fromInn >= 0 && fromInn < 2) return threshold('tavern', fromInn, false);
  if (indoors) {
    const guest = supperAt(id, atInn, duration, single ? requested - 1 : 0);
    if (!guest) return asleep;
    const sill = entry < 2 ? crossing('tavern', entry, true)
      : fromInn > -2 ? crossing('tavern', fromInn, false) : undefined;
    return { place: 'tavern', at: guest.at, face: guest.face, chore: 'talk', reach: 0, supper: guest, door: sill?.door };
  }
  const first = FARM[id].round[0].at;
  const startWork = rise + SUPPER_IN / 3600;
  const lunchEnd = delivery + 300 / 3600;
  const picked: Visit = { place: 'outside', ...FARM[id].round[0], reach: 0 };
  const lane = her ? [first, ...rowToGate(first).slice(0, -1)] : [];
  if (fromInn >= 0) { // Rejoin the road at the end of the two-second door pass.
    if (fromInn >= returnTrip) return asleep;
    if (fromInn >= returnTrip - 2) return threshold(FARM_HOME, fromInn - returnTrip, true);
    return timedWalk(road(inn, home), fromInn - (preview ? 0 : 2), returnTrip - (preview ? 2 : 4)) ?? asleep;
  }
  if (hour >= supper) {
    if (entry >= 0) return asleep;
    const duration = SUPPER_IN + (her ? 0 : 5.5) - 2;
    return timedWalk([...lane, ...road(her ? gate : first, inn)], since(supper), duration) ?? asleep;
  }
  if (since(rise) < SUPPER_IN) {
    if (since(rise) < 2) return threshold(FARM_HOME, since(rise), false);
    const trip = [...road(home, villageBank), ...road(farmBank, her ? gate : first), ...lane.reverse()];
    return along(trip, (since(rise) - 2) * pace) ?? picked;
  }
  // Before lunch Linnet collects produce in the potting shed and takes it through the tavern door.
  if (her && elapsed >= 0 && elapsed < 300) {
    const aisle: Spot = [first[0], GARDEN.z];
    const collect = [first, aisle, shed];
    const there = [shed, ...rowToGate(shed).slice(0, -1), ...road(gate, inn)];
    if (elapsed >= leaveInn + 2) {
      return along([...there.reverse(), aisle, first], (elapsed - leaveInn - 2) * pace) ?? picked;
    }
    const outbound = along(collect, elapsed * pace);
    if (outbound) return outbound;
    const collected = (distance(first, aisle) + distance(aisle, shed)) / pace;
    return timedWalk(there, elapsed - collected, unload - 2 - collected, 'carry') ?? asleep;
  }
  const start = her && hour >= lunchEnd ? lunchEnd : startWork;
  const end = her && hour < delivery ? delivery : supper;
  return working(id, heldHour() === null ? since(start) : t, (end - start) * 3600);
}

const feed = new Vec3();
const spent = new Map<Worker, number>();
const lastCue = new Map<Worker, keyof typeof farmSounds | undefined>();
const lastBedTime = new Map<Worker, number>();
const pause = new Map<Worker, number>();

// Dark patches grow through the furrows as the drops arrive and dry slowly afterwards.
const watered = new Map<number, { patch: Mesh; when: number }>();
function wetSoil(x: number, z: number, t: number): void {
  const k = BEDS.findIndex(b => Math.abs(x - GARDEN.x - b.x) < 0.9 && Math.abs(z - GARDEN.z - b.z) < 0.85);
  if (k < 0 || !roamers.node) return;
  if (!watered.has(k)) {
    const patch = new Mesh(sphere(1, 18, 8), new LitMaterial({ color: 0x26170e, roughness: 0.32 }));
    patch.position.set(x, groundHeight(x, z) + 0.209, z);
    roamers.node.add(patch);
    watered.set(k, { patch, when: t });
  }
  watered.get(k)!.when = t;
}

function effects(id: Worker, visit: Visit, body: FarmBody, far: number, t: number): void {
  const { chore, reach, face, at: [x, z] } = visit;
  const garden = id === 'marketGardener';
  const cue = chore === 'feed' && reach > 0.76 ? 'feed'
    : chore === 'fill' && reach >= SCOOP ? 'scoop'
    : chore === 'pour' && reach >= SET_DOWN ? 'wood'
    : chore === 'pour' && reach >= SPILL ? garden ? 'soil' : 'trough' : undefined;
  const start = cue && lastCue.get(id) !== cue;
  lastCue.set(id, cue);
  if (!cue || !start) return;
  // A distant actor can miss several frames. Never restart a full pour on
  // arriving just as the bucket runs dry.
  const since = reach - (cue === 'scoop' ? SCOOP : cue === 'wood' ? SET_DOWN : SPILL);
  if (cue === 'feed' || since < 0.32) farmSounds[cue](far);
  if (cue === 'feed') {
    feedStock(body.hand.getWorldPosition(feed), body.root.rotation.y);
  } else if (cue === 'scoop' && since < 0.32) {
    const bucket = body.root.getObjectByName('river bucket')!;
    const { x: sx, z: sz } = bucket.getWorldPosition(feed);
    ripple(sx, sz, 0.78);
    if (far < 14) splash(sx, sz, 0.4);
  } else if (cue === 'soil' && reach < EMPTY) {
    const { hit, flight } = release(SPILL, true);
    wetSoil(x + Math.sin(face) * hit, z + Math.cos(face) * hit, t + flight - since);
  }
}

/** A caller holds a worker in place. Resume the interrupted round from the same step. */
export function updateFarm(dt: number): void {
  farmDoors.clear();
  if (!workers.size) return;
  const room = G.arena.room, hour = hourNow(), t = villageClock();
  const inside = room === 'tavern';
  // A held eight o'clock lets the player see a whole evening, starting on first entry. Keep time on leaving.
  if (heldHour() !== 20) evening = undefined;
  else if (inside) evening ??= t;
  const seconds = farmStudy.seconds ?? (heldHour() === 20 ? t - (evening ?? t) : t);
  openSupper(inside ? G.arena.rooms.tavern?.group : undefined);
  let occupied = false;
  for (const { patch, when } of watered.values()) {
    const age = t - when, scale = Math.min(1, Math.max(0, age), Math.max(0, (135 - age) / 50));
    patch.visible = scale > 0;
    patch.scale.set(0.54 * scale, 0.034 * scale, 0.36 * scale);
  }
  for (const o of farmObjects) {
    const id = o.id as Worker, body = workers.get(id);
    if (!body) continue;
    const { root } = body;
    // Keep the same rig after the walk back, with the pillow on the window side.
    const shift = FARM[id];
    const atHome = room === FARM_HOME && G.mode === 'menu' && !G.arena.hallShown;
    const returning = (hour - shift.bed) * 3600 + (id === WORKERS[0] ? 5.5 : 0);
    const homeVisit = atHome ? farmhouse(id, hour, returning, root.scale.x) : asleep;
    const morning = hour < 12;
    const sinceWalk = (morning ? (shift.rise - hour) * 3600 : returning - returnTrip) - HOME_WALK;
    if (atHome && sinceWalk >= 0) {
      const parent = G.arena.rooms[FARM_HOME]!.group;
      if (root.parent !== parent) parent.add(root);
      const phase = Math.max(0, RISE - sinceWalk);
      const spot = bedPlace(FARM_HOME, Number(id === WORKERS[1]), root.scale.x, phase);
      root.visible = true;
      root.position.set(spot.x, spot.lift, spot.z);
      root.rotation.y = spot.facing;
      body.sleep(t, phase > 0 ? spot.bed : undefined, dt);
      if (phase > 0) {
        const at = morning ? phase : sinceWalk;
        const distance = Math.hypot(spot.x - G.player.pos.x, spot.z - G.player.pos.z);
        bedSounds(morning, distance, lastBedTime.get(id) ?? at, at);
        lastBedTime.set(id, at);
      } else lastBedTime.delete(id);
      if (import.meta.env.DEV) root.userData.chore = phase <= 0 ? 'sleep' : morning ? 'wake' : 'settle';
      onFarm.delete(id);
      lastCue.delete(id);
      continue;
    }
    lastBedTime.delete(id);
    const called = !isCoop() && !room && calledOver(id) && onFarm.has(id);
    if (called) pause.set(id, (pause.get(id) ?? 0) + dt);
    const delay = isCoop() ? 0 : pause.get(id) ?? 0;
    if (!called) pause.set(id, Math.max(0, delay - dt * 0.2));
    const visit = atHome ? homeVisit : G.mode !== 'menu' || (room && !inside) || G.arena.hallShown ? asleep
      : called ? { place: 'outside', at: o.at, face: heading(o.at, [G.player.pos.x, G.player.pos.z]), chore: 'talk', reach: 0 } as Visit
      : whereabouts(id, hour - (inside ? 0 : delay) / 3600, seconds - (inside ? 0 : delay), inside);
    const parent = atHome ? G.arena.rooms[FARM_HOME]?.group : inside ? G.arena.rooms?.tavern?.group : roamers.node;
    const here = parent && visit.place === (atHome ? FARM_HOME : inside ? 'tavern' : 'outside');
    if (here && visit.door) {
      const { house, open } = visit.door;
      farmDoors.set(house, Math.max(open, farmDoors.get(house) ?? 0));
    }
    if (here && !room) onFarm.add(id); else onFarm.delete(id);
    if (!here) { root.visible = false; lastCue.delete(id); continue; }
    const [x, z] = visit.at, moved = Math.hypot(x - root.position.x, z - root.position.z);
    const reset = root.parent !== parent || !root.visible || moved > 0.6;
    if (root.parent !== parent) parent.add(root);
    root.visible = true;
    root.position.set(x, (room ? 0 : groundHeight(x, z)) + (visit.lift ?? 0), z);
    root.rotation.y += wrap(visit.face - root.rotation.y) * (reset || atHome && sinceWalk > -1.42 ? 1 : 1 - Math.exp(-(inside ? 12 : 7) * dt));
    if (visit.supper) {
      guestAtSupper(visit.supper, body.joints.head);
      occupied ||= visit.supper.seat > 0 || visit.supper.stop === 'carry';
    }
    const dx = G.player.pos.x - x, dz = G.player.pos.z - z, far = Math.hypot(dx, dz);
    if (!room) {
      o.at[0] = x;
      o.at[1] = z;
      o.stand[0] = x + dx / (far || 1);
      o.stand[1] = z + dz / (far || 1);
    }
    if (import.meta.env.DEV) root.userData.chore = visit.supper?.stop ?? visit.chore;
    const time = (spent.get(id) ?? 0) + dt;
    if (!reset && time < (far > 25 ? 0.3 : far > 10 ? 0.08 : 0)) { spent.set(id, time); continue; }
    spent.set(id, 0);
    body.pose(Math.min(time, 0.1), t, !reset && dt > 0 ? Math.min(FARM[id].pace, moved / dt) : 0,
      visit.chore, visit.reach, reset, visit.supper, visit.door, atHome ? 1 - progress(-sinceWalk, 0, 0.47) : undefined);
    effects(id, visit, body, far, t);
  }
  if (room === FARM_HOME) moveDoors(G.arena.shownGroup(), room, farmDoors);
  showSupper(occupied, dt);
}
