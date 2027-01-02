// `npm run castle -- motion`: every tool followed through its strokes and every walker through his round.
import { Mat4, Vec3, type InstancedMesh, type Mesh, type Node } from '../../src/engine/api/index.ts';
import { holdCutFades } from '../../src/core/cutFade';
import { fistAxisLocal } from '../../src/entities/models/hands';
import {
  ANVIL_AT, CASTLE_FOLK, CASTLE_HANDS, FOLK_THERE, INNER_WATCH, KEEP_DOOR, PLACES, type CastleSpeaker, type Stop,
} from '../../src/data/castle';
import { GARDEN_FOLK } from '../../src/data/castleGarden';
import { duty, supperSpot } from '../../src/data/castleHours';
import { COURT, FRONT, FRONT_FOOT, fromFrame, groundAt, POSTERN, POSTERN_AT, within } from '../../src/data/castlePlan';
import { INSIDE, KEEP_FOLK, KEEP_HANDS, KEEP_PLACES, SERVING_CUP, UPPER } from '../../src/data/castleKeep';
import { holdHour } from '../../src/game/clock';
import { HERO_RADIUS } from '../../src/data/balance';
import { stands, walkLength, walkPath } from '../../src/world/walkPath';
import { G } from '../../src/state';
import type { Room } from '../../src/world/rooms';
import { countsOf } from '../lab/page/studio';
import { swordWork } from './armour';
import { paperwork } from './chancery';
import { hallService } from './service';
import { SPOUT } from '../../src/world/castle/serving';
import { clearance } from './blade';
import { breadWork } from './bread';
import { Gestures } from './gestures';
import { hallTraffic } from './hallTraffic';
import { block, falconry } from './hawking';
import { Grooming } from './grooming';
import { ledger } from './ledger';
import { followLinen } from './linen';
import { freeSpace, visits } from './rounds';
import { waterRound } from './pails';
import { transitions } from './transitions';
import { wardQueue } from './wardQueue';

/** the day's step (s) */
export const STEP = 1 / 30;
/** The place whose day is followed, whether it's the keep, and its day stepped on by `seconds`. */
export interface Day { room: Room; inside: boolean; run(seconds: number): void }

/** How much longer than a stroke's own check every worker is followed, long enough for all ten of their tasks (s). */
const ROUND = 145;
/** the hours a visit is taken through: supper, the evening's watch, midnight, the small hours, the morning */
const HOURS = [18.25, 18.75, 0, 4, 11];

/** From the landing the gallery is coming into sight or going, either way; on a floor it's whole or not drawn. */
function galleryFades(room: Room, upper: Node, faults: string[]): void {
  for (const y of [0, 2.2, UPPER.top, 2.2]) {
    G.player.obj.position.y = y;
    room.update(0, G.time);
    room.cutAway(new Vec3(0, 14, 8), false);
    let fading = false;
    upper.traverse((node) => {
      const { material } = node as Mesh;
      if (Array.isArray(material) || !material?.userData.inLayers) return;
      if (material.opacity > 0 && material.opacity < 1) fading = true;
    });
    if (fading !== (y === 2.2)) faults.push('Incorrect gallery fade at ' + y);
  }
}

/** The postern's arch stays over him through the wall from his own eyes, and opens over him from above. */
function posternCuts(room: Room, faults: string[]): void {
  const hero = G.player.pos;
  const feet = G.player.obj.position;
  const [was, stood] = [hero.clone(), feet.clone()];
  const cut = (): boolean => room.cutNow().some((name) => name.includes('postern'));
  // (each stand is a moment of its own: a part in the way thins at once, not once it's been so for a while)
  holdCutFades(true);
  for (const way of [-1, 1]) {
    for (let k = -8; k <= 8; k++) {
      const along = 0.26 * k * way;
      const [him, behind, far] = [along, along - way * 2, along - way * 6].map((out) => within(POSTERN_AT, 0, out));
      hero.set(him.x, 0, him.z);
      feet.set(him.x, COURT, him.z);
      room.cutAway(new Vec3(behind.x, COURT + 1.63, behind.z), true);
      if (cut()) faults.push('Arch cut in the tunnel');
      room.cutAway(new Vec3(far.x, 14, far.z), false);
      if (Math.abs(k) < 6 && !cut()) faults.push('Arch hiding the hero from above');
    }
  }
  holdCutFades(false);
  hero.copy(was);
  feet.copy(stood);
  room.showAll();
}

/** Whether the two watches share the guards out: all of them by day, one watch till two, the other till ten. */
function watchesShared(out: ReadonlyMap<number, number>, guards: number, faults: string[]): void {
  const [evening, small] = [out.get(18.25)!, out.get(4)!];
  const told = [...out].map(([hour, count]) => `${count} at ${hour}`).join(', ');
  const steady = out.get(18.75) === evening && out.get(0) === evening;
  if (out.get(11) !== guards || !steady || evening + small !== guards) faults.push('Wrong watch: ' + told);
  if (Math.min(evening, small) < guards / 3) faults.push('One watch does it all: ' + told);
}

/** One sentry stays on the landing. Follow the other two between the gate and the keep. */
function relief(room: Room, guards: Node[], faults: string[], measured: string[]): Node[] {
  const pair = guards.filter(n => Math.abs(n.position.x) < FRONT.half && n.position.z > FRONT.wall
    && n.position.z < FRONT.edge).sort((a, b) => a.position.x - b.position.x);
  if (pair.length !== 2) throw new Error('Expected two sentries on the keep landing');
  const [x, z] = INNER_WATCH.round[0].at;
  const relief = guards.find(n => n.position.x === x && n.position.z === z);
  if (!relief) throw new Error('Inner gate unattended');
  const all = [...pair, relief];
  const [west, east, gate] = all.map(n => n.position.clone());
  const shafts = all.map(n => n.getObjectByName('spear shaft')!);
  const last = all.map(n => n.position.clone());
  const walks = all.slice(1).map(transitions);
  let obstacle = '', rise = 0;
  let lowest = Infinity, highest = -Infinity, lowGrip = Infinity, highGrip = -Infinity;
  const point = new Vec3();
  let apart = Infinity, shaft = Infinity, travel = 0, together = 0;
  for (let k = 0; k < 160; k++) {
    G.time += 0.25;
    room.update(0.25, G.time);
  }
  // Put a visitor in the way once on the approach and once halfway up.
  // The body must settle with the stopped root, then finish the exchange.
  const hero = G.player.pos, feet = G.player.obj.position;
  const home = hero.clone(), stood = feet.clone(), held = new Vec3();
  let pauses = 0, waiting = 0, drift = 0, coast = 0;
  for (let k = 0; k < 70 * 30; k++) {
    const at = relief.position;
    if (!waiting && (pauses === 0 && at.distanceTo(gate) > 1 || pauses === 1 && at.z < FRONT_FOOT - 1.15)) {
      held.copy(at);
      hero.set(at.x + 0.91 * Math.sin(relief.rotation.y), 0, at.z + 0.91 * Math.cos(relief.rotation.y));
      feet.set(hero.x, groundAt(hero.x, hero.z), hero.z);
      pauses++;
      waiting = 24;
    }
    G.time += STEP;
    room.update(STEP, G.time);
    if (waiting) {
      drift = Math.max(drift, at.distanceTo(held));
      if (waiting <= 12) coast = Math.max(coast, relief.userData.motionRig.gait.speed);
      if (!--waiting) {
        hero.copy(home);
        feet.copy(stood);
      }
    }
    for (const walk of walks) walk.sample(k * STEP);
    if (relief.position.distanceTo(pair[1].position) < 1.85 &&
        Math.sin(relief.rotation.y) > 0.84 && Math.sin(pair[1].rotation.y) < -0.84) together++;
    for (const [i, n] of all.entries()) {
      const p = n.position;
      if (!n.visible || n.userData.task
        || pair[0].position.distanceTo(west) > 0.001) throw new Error('Lost sentry on landing');
      if (!room.obstacles.some(o => o.moves && o.x === p.x
        && o.z === p.z)) throw new Error('Detached sentry collision');
      if (!obstacle && !stands(p.x, p.z, 0.3, false)) obstacle = p.x.toFixed(2) + ',' + p.z.toFixed(2);
      travel = Math.max(travel, Math.hypot(last[i].x - p.x, last[i].z - p.z));
      rise = Math.max(rise, Math.abs(last[i].y - p.y));
      last[i].copy(p);
      shafts[i].getWorldPosition(point);
      const bottom = point.y - groundAt(point.x, point.z);
      lowest = Math.min(lowest, bottom);
      highest = Math.max(highest, bottom);
      lowGrip = Math.min(lowGrip, -shafts[i].position.y);
      highGrip = Math.max(highGrip, -shafts[i].position.y);
      for (const other of all) if (other !== n) {
        apart = Math.min(apart, p.distanceTo(other.position));
        shaft = Math.min(shaft, Math.hypot(point.x - other.position.x, point.z - other.position.z));
      }
    }
    if (relief.position.distanceTo(east) < 0.001 && pair[1].position.distanceTo(gate) < 0.001 && k % 30 === 29) break;
  }
  for (const walk of walks) walk.report(measured, faults);
  if (obstacle) faults.push('Relief obstructed at ' + obstacle);
  measured.push(`Visitor stops ${pauses}, root drift ${drift.toFixed(4)} m, gait after 0.4 s ${coast.toFixed(3)} m/s`);
  if (pauses !== 2 || drift > 0.001 || coast > 0.025) faults.push('Relief walked into a visitor');
  measured.push('Keep spears, floor ' + lowest.toFixed(3) + ' to ' + highest.toFixed(3)
    + ', grip ' + lowGrip.toFixed(3) + ' to ' + highGrip.toFixed(3));
  if (lowest < -0.005 || highGrip - lowGrip > 0.04) faults.push('Spear dragged or slid through fist');
  if (relief.position.distanceTo(east) > 0.001 || pair[1].position.distanceTo(gate) > 0.001
    || !(apart > 0.65 && shaft > 0.4 && travel <= STEP && rise <= STEP
      && together >= 30)) faults.push('Incomplete or unsafe relief');
  measured.push('Keep relief, minimum separation ' + apart.toFixed(3) + ' m, spear to partner ' + shaft.toFixed(3)
    + ' m, facing each other ' + (together * STEP).toFixed(2) + ' s, largest step ' + travel.toFixed(3) + ' m');
  return [pair[0], relief];
}

/** Follow the actual hinges and the two figures. A count of who was present at
 * the end of a watch used to pass when a whole man appeared outside a shut door. */
function passage(room: Room, guards: Node[], hour: number, measured: string[], observe: () => void): void {
  const west = room.group.getObjectByName('keep west hinge')!;
  const east = room.group.getObjectByName('keep east hinge')!;
  const z = west.getWorldPosition(new Vec3()).z;
  const last = guards.map(guard => ({ z: guard.position.z, visible: guard.visible }));
  let entered = 0;
  let left = 0;
  for (let frame = 0; frame < 30 * 30; frame++) {
    G.time += STEP;
    room.update(STEP, G.time);
    observe();
    const angle = west.rotation.y;
    if (Math.abs(angle + east.rotation.y) > 1e-5) throw new Error('Unpaired keep doors');
    if (!guards.some(guard => guard.visible)) throw new Error('Empty keep watch');
    for (const [index, guard] of guards.entries()) {
      const previous = last[index];
      const here = guard.position.z;
      if (guard.visible !== previous.visible) {
        if (here > z - 1.4 || angle > 0.001) throw new Error('Sentry vanished in sight');
      } else if (guard.visible) {
        if (Math.abs(here - previous.z) > STEP) throw new Error('Sentry jumped on the threshold');
        if (Math.abs(here - z) < 0.48 && angle < 1.3) throw new Error('Door closed on a sentry');
        if (here >= z && previous.z < z) entered++;
        if (here < z && previous.z >= z) left++;
      }
      previous.visible = guard.visible;
      previous.z = here;
    }
  }
  const entry = hour === 18.25 ? 0 : 1;
  const exit = hour === 11 ? 0 : 1;
  if (entered !== entry || left !== exit) throw new Error('Missed passage at ' + hour);
  measured.push('Keep threshold at ' + hour + ', arriving ' + entered + ', leaving ' + left);
}

/** A walk beginning beyond the curtain used to start outside the cached grid.
 * The gardener appeared at supper in a single frame although both endpoints were clear. */
function gardenRoute(measured: string[]): void {
  const [x, z] = GARDEN_FOLK[0].round[0].at;
  const target = supperSpot('gardener')!;
  const begin = performance.now();
  const length = walkLength(x, z, ...target, HERO_RADIUS);
  const elapsed = performance.now() - begin;
  if (!Number.isFinite(length)) throw new Error('No walk from the rose beds to the ward');
  let [left, out] = fromFrame(POSTERN_AT, x, z);
  for (const at of walkPath(x, z, ...target, HERO_RADIUS)) {
    const [next, ahead] = fromFrame(POSTERN_AT, ...at);
    if (out < 0 && ahead >= 0) {
      const offset = left + (next - left) * -out / (ahead - out);
      if (Math.abs(offset) + HERO_RADIUS > POSTERN.way) throw new Error('Gardener crossed the wall');
      measured.push(`Garden route ${length.toFixed(2)} m through postern, first search ${elapsed.toFixed(1)} ms`);
      return;
    }
    [left, out] = [next, ahead];
  }
  throw new Error('Gardener missed the postern');
}

/** Follow the same staff through curfew and the morning rush, including the
 * time spent waiting for relief. A visibility change is safe only behind shut leaves. */
function staffPassage(room: Room, speakers: readonly { id: CastleSpeaker }[], faults: string[],
  guards?: (dt: number) => void) {
  let rise = 0, samples = 0, sink = 0, high = 0;
  const sole = new Vec3();
  const hinge = room.group.getObjectByName('keep west hinge')!;
  const z = hinge.getWorldPosition(new Vec3()).z;
  // Include the unvoiced yard cook and the carrier. The carrier still has
  // to park his empty beam and pass through the door on his own feet.
  const staff = [...speakers, { id: 'carrier' }, { id: 'cook' }] as const;
  const workers = staff.map(({ id }) => {
    const node = room.group.getObjectByName('castle ' + id)!;
    const { ankleL, ankleR } = node.userData.motionRig.j;
    const feet = [ankleL, ankleR];
    return { id, node, feet, visible: node.visible, last: node.position.clone(), out: 0, back: 0,
      leaving: false, onward: 0, departure: 0 };
  });
  return {
    get allOut() { return workers.every(w => w.out === 1); },
    observe(dt = STEP) {
      guards?.(dt);
      for (const person of workers) {
        const { node, visible, last } = person;
        const here = node.position.z;
        if (node.visible !== visible) {
          if (here > z - 1.4 || hinge.rotation.y > 0.001) faults.push(node.name
            + ' appeared or vanished outside at ' + here);
        } else if (visible) {
          if (Math.abs(node.position.x) < FRONT.half && here > FRONT.edge && here < FRONT_FOOT && dt > 0) {
            samples++;
            rise = Math.max(rise, Math.abs(node.position.y - last.y) / dt);
            let low = Infinity;
            for (const foot of person.feet) {
              foot.localToWorld(sole.set(0, -0.034, 0));
              low = Math.min(low, sole.y - groundAt(sole.x, sole.z));
            }
            sink = Math.max(sink, -low);
            high = Math.max(high, low);
          }
          if (Math.hypot(here - last.z, node.position.x - last.x) > dt + 1e-5) {
            const spot = (p: Vec3) => p.x.toFixed(2) + ',' + p.z.toFixed(2);
            faults.push(node.name + ' jumped on shift change from ' + spot(last) + ' to ' + spot(node.position));
          }
          if (Math.abs(node.position.x) < FRONT.passage.half) {
            if (Math.abs(here - z) < 0.48 && hinge.rotation.y < 1.3) throw new Error('Door closed on ' + node.name);
            if (here < z && last.z >= z) person.back++;
            if (here >= z && last.z < z) {
              person.out++;
              person.leaving = true;
            }
            if (person.leaving && hinge.rotation.y < 1.339 && hinge.rotation.y > 0)
              person.onward = Math.max(person.onward, here - KEEP_DOOR.stand[1]);
            if (here < last.z && here < z && hinge.rotation.y < 1.339 && hinge.rotation.y > 0) {
              const margin = Math.hypot(1.25 - Math.abs(last.x), z - last.z) - 1.25;
              if (margin < 0.55) throw Error('Leaves too close behind ' + node.name);
              person.departure += last.z - here;
            }
            if (!hinge.rotation.y) person.leaving = false;
          }
        }
        person.visible = node.visible;
        person.last.copy(node.position);
      }
    },
    /** Run until the last arrival has cleared the door and it has shut.
     * The cap catches a stalled queue. It never advances the in-game door. */
    curfew(hour: number, measured: string[]) {
      holdHour(hour);
      let ticks = 0;
      do {
        G.time += 0.25;
        room.update(0.25, G.time);
        this.observe(0.25);
        ticks++;
      } while (ticks < 600 && (hinge.rotation.y !== 0 ||
        workers.some(w => duty(w.id, hour) === 'sleep' && w.node.visible)));
      const outside = workers.filter(w => duty(w.id, hour) === 'sleep' && w.node.visible);
      if (outside.length || hinge.rotation.y !== 0)
        faults.push('Stalled curfew at ' + hour + ' ' + outside.map(w => w.id));
      const inside = workers.filter(w => !w.node.visible);
      if (inside.some(w => duty(w.id, hour) !== 'sleep')) faults.push('Worker left early at ' + hour);
      measured.push('Curfew ' + hour + ', ' + inside.length + ' inside after ' + ticks / 4 + ' s');
    },
    check(measured: string[], morning = true) {
      for (const person of workers) {
        if (person.out !== Number(morning) || person.back !== 1)
          faults.push('Missed staff passage ' + person.node.name);
        if (morning && person.onward < 0.4)
          faults.push(person.node.name + ' waited for closure on the landing ' + person.onward.toFixed(3));
        if (person.departure < 0.15) faults.push(person.node.name + ' stopped before the door closed');
      }
      if (morning) measured.push('Shortest stride past the closing doors '
        + Math.min(...workers.map(w => w.onward)).toFixed(3) + ' m');
      measured.push('Shortest evening stride as leaves close '
        + Math.min(...workers.map(w => w.departure)).toFixed(3) + ' m');
      measured.push(workers.length + (morning
        ? ' workers through the doors once in each direction' : ' simultaneous arrivals admitted'));
      measured.push(`Staff stair frames ${samples}, rise ${rise.toFixed(3)} m/s, sink ${sink.toFixed(
        3)} m, air ${high.toFixed(3)} m`);
      if (!samples || rise > 0.5 || sink > 0.015 || high > 0.02) faults.push('Uneven staff stair contact');
    },
  };
}

/** The receiving crew can be last out after a clock jump. Wait for the
 * entire flight, not just a shut door between two admissions. */
function morning(room: Room, staff: ReturnType<typeof staffPassage>, seconds: number,
  measured: string[], faults: string[]) {
  const hinge = room.group.getObjectByName('keep west hinge')!;
  const crew = ['provision porter 0', 'provision porter 1', 'supply clerk']
    .map(name => room.group.getObjectByName(name)!);
  const clear = () => staff.allOut && !hinge.rotation.y && crew.every(n => n.visible &&
    (Math.abs(n.position.x) > 1.2 || n.position.z > FRONT_FOOT));
  while (!clear() && seconds < 128) {
    G.time += 0.25;
    room.update(0.25, G.time);
    staff.observe(0.25);
    seconds += 0.25;
  }
  if (!clear()) faults.push('Morning crew held on the flight');
  measured.push('Morning queue clear after ' + seconds + ' s');
}

/** A clock seek can send the entire staff to bed at once, including the
 * carrier partway through a round. Follow every step while the queue clears. */
function simultaneousCurfew(room: Room, speakers: readonly { id: CastleSpeaker }[], faults: string[],
  measured: string[], returnTrip = false) {
  const queue = wardQueue(room);
  const rush = staffPassage(room, speakers, faults, queue.observe);
  try { rush.curfew(0, measured); }
  finally { queue.restore(); }
  queue.check(measured, faults);
  if (returnTrip) {
    holdHour(11);
    morning(room, rush, 0, measured, faults);
  }
  rush.check(measured, returnTrip);
}

/** Track the two walkers outside the landing pair, including the spear's
 * grip mount. The shaft itself stays visible even if its parent is hidden. */
function guardPasses(room: Room, guards: Node[], measured: string[], faults: string[]) {
  const [x, z] = INNER_WATCH.round[0].at;
  const gate = guards.find(n => Math.hypot(n.position.x - x, n.position.z - z) < 0.01);
  const patrol = guards.find(n => n.userData.post === 2);
  if (!gate || !patrol) throw Error('Missing gate or patrol guard');
  const hinge = room.group.getObjectByName('keep west hinge')!;
  const door = hinge.getWorldPosition(new Vec3()).z;
  const rows = [gate, patrol].map(node => ({ node, grip: node.getObjectByName('spear shaft')!.parent!,
    visible: node.visible, last: node.position.clone(), changes: 0, crossings: 0, armed: 0 }));
  return {
    check(dt: number) {
      for (const row of rows) {
        const { node, grip, visible, last } = row;
        const p = node.position;
        if (node.visible !== visible) {
          row.changes++;
          if ((node.visible ? p : last).z > FRONT.wall - 1.58 || hinge.rotation.y > 0.001)
            throw Error('Guard appeared outside keep at ' + G.time);
        } else if (visible) {
          if (Math.hypot(p.x - last.x, p.z - last.z) > dt + 1e-5) throw Error('Guard jumped at ' + G.time);
          if ((p.z >= door) !== (last.z >= door) && Math.abs(p.x) < FRONT.passage.half) {
            row.crossings++;
            if (hinge.rotation.y < 1.3) throw Error('Guard through closed leaf at ' + G.time);
          }
        }
        if (node.visible) {
          if (!grip.visible) throw Error('Spear disappeared at ' + G.time);
          if (Math.abs(p.x) < FRONT.half && p.z > FRONT.edge && p.z < FRONT_FOOT) row.armed++;
        }
        row.visible = node.visible;
        last.copy(p);
      }
    },
    report() {
      for (const row of rows) {
        const name = row.node === gate ? 'Inner gate' : 'Ward patrol';
        measured.push(`${name} crossings ${row.crossings}, changes ${row.changes}, armed stair frames ${row.armed}`);
        if (row.crossings !== 2 || row.changes !== 2 || !row.armed) faults.push(name + ' missing passage');
      }
    },
  };
}

/** Real shifts crossed in a single visit: who's about, who drills, and nobody hidden left to talk to. */
function shifts(room: Room, inside: boolean, speakers: readonly { id: CastleSpeaker }[], faults: string[],
  measured: string[]): void {
  const everyone: Node[] = [];
  room.group.traverse((node) => {
    if (node.name.startsWith('castle ')) everyone.push(node);
  });
  const guards = everyone.filter((node) => node.name === 'castle guard');
  // The overhead camera hides the keep roof and its sentries. Count the entire
  // roster in a close view, independent of the last studio shot.
  if (!inside) room.cutAway(G.camera.position, true);
  const landing = inside ? null : relief(room, guards, faults, measured);
  if (!inside) gardenRoute(measured);
  const guardsOnFoot = inside ? null : guardPasses(room, guards, measured, faults);
  const staff = inside ? null : staffPassage(room, speakers, faults, guardsOnFoot?.check);
  const hall = inside ? hallTraffic(room) : null;
  const recruits = everyone.filter((node) => node.name === 'castle recruit');
  const out = new Map<number, number>();
  for (const hour of HOURS) {
    // Follow the scheduled departures before the midnight attendance check.
    if (staff && !hour) for (const bed of [20, 20.25, 20.5, 20.75, 21, 21.5, 23, 23.75]) staff.curfew(bed, measured);
    holdHour(hour);
    const began = performance.now();
    room.update(0, G.time);
    staff?.observe(0);
    hall?.sample(hour);
    const transition = performance.now() - began;
    const crossing = landing && (hour === 18.25 || hour === 4 || hour === 11);
    if (crossing) passage(room, landing, hour, measured, staff!.observe);
    // Follow the entire first turn, reach and opening at the recording
    // rate. A quarter-second tick can miss the raised toe or elbow.
    const tender = hour === 11 && hall;
    if (tender) for (let frame = 0; frame < 6 * 30; frame++) {
      G.time += STEP;
      room.update(STEP, G.time);
      tender.sample(hour);
    }
    for (let step = crossing ? 120 : tender ? 24 : 0; step < 330; step++) {
      G.time += 0.25;
      room.update(0.25, G.time);
      staff?.observe(0.25);
      hall?.sample(hour);
    }
    if (staff && hour === 11) morning(room, staff, 82.5, measured, faults);
    if (landing && room.group.getObjectByName('keep west hinge')!.rotation.y !== 0) {
      faults.push('Open door at ' + hour);
      for (const { id } of speakers) {
        const n = room.group.getObjectByName('castle ' + id)!;
        if (n.visible) measured.push('Still outside ' + id + ' ' + n.position.toArray().join(','));
      }
    }
    if (!inside && (hour === 18.25 || hour < 6)) {
      const distance = room.group.getObjectByName('Needle')!.position.distanceTo(block);
      if (distance > 0.002) faults.push('Needle off her block at ' + hour);
    }
    const watch = guards.filter((node) => node.visible).length;
    out.set(hour, watch);
    const drills = hour === 11 || hour === 18.25;
    if (recruits.some((node) => node.visible !== drills)) faults.push('Drilling at ' + hour);
    for (const { id } of speakers) {
      const present = room.group.getObjectByName('castle ' + id)!.visible;
      if (present !== (hour >= 11) || present !== FOLK_THERE.has(id as never)) faults.push(id + ' at ' + hour);
    }
    measured.push(`Hour ${hour}, ${watch} on watch, ${FOLK_THERE.size} awake to talk, first tick ${
      transition.toFixed(1)} ms`);
  }
  watchesShared(out, guards.length, faults);
  guardsOnFoot?.report();
  staff?.check(measured);
  hall?.report(measured, faults);
  if (staff) simultaneousCurfew(room, speakers, faults, measured);
}

/** Follow actual tools through several cycles. The wall and floor checks run without any folk. */
export function motionCheck({ room, inside, run }: Day, shiftsOnly = false): { measured: string[]; faults: string[] } {
  const measured: string[] = [];
  const faults: string[] = [];
  const speakers = inside ? KEEP_FOLK : [...CASTLE_FOLK, ...GARDEN_FOLK];
  if (shiftsOnly) {
    if (inside) shifts(room, inside, speakers, faults, measured);
    else simultaneousCurfew(room, speakers, faults, measured, true);
    return { measured, faults };
  }
  function named(name: string, parent = room.group): Node {
    const found = parent.getObjectByName(name);
    if (!found) throw new Error('Missing ' + name);
    return found;
  }
  function everyNamed(name: string, count: number): Node[] {
    const found: Node[] = [];
    room.group.traverse((node) => {
      if (node.name === name) found.push(node);
    });
    if (found.length !== count) throw new Error('Wanted ' + count + ' of ' + name + ', found ' + found.length);
    return found;
  }
  const pen = named('writing quill');
  const guard = named('castle guard', inside ? named('keep upper floor') : room.group);
  const spear = named('spear shaft', guard);
  const wristAt = new Vec3();
  const watch: Node[] = [];
  room.group.traverse(node => {
    if (node.name === 'castle guard' || node.name === 'castle gateSergeant') watch.push(node);
    // Measure every worker as seen close up. A stationary studio camera leaves
    // most of the ward on the 8 Hz distant update while we sample it at 30 Hz.
    else if (node.userData.motionRig) node.userData.rehearse = true;
  });
  const fixed = watch.filter(node => node.name === 'castle guard' && node.userData.post !== 2)
    .map(node => ({ node, resting: named('left wrist', node), at: node.position.clone() }));
  const bows = watch.flatMap(node => {
    const shaft = node.getObjectByName('spear shaft');
    if (!shaft?.userData.longbow) return [];
    const tips: { mesh: Mesh; point: Vec3 }[] = [];
    shaft.traverse(part => {
      const mesh = part as Mesh;
      if (!mesh.isMesh) return;
      const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) + mesh.position.y < 0.05)
          tips.push({ mesh, point: new Vec3(p.getX(i), p.getY(i), p.getZ(i)) });
      }
    });
    return [{ node, tips }];
  });
  let raised = 0, moved = 0;
  const ladle = named('cook ladle');
  const salt = inside ? named('hearth salt') : null;
  const grains = inside ? named('falling salt') as InstancedMesh : null;
  const grain = new Mat4();
  let sprinkled = 0, scooped = 0, nearestSalt = Infinity, reachSalt = 0;
  const grooming = inside ? null : new Grooming(room.group);
  const service = inside ? hallService(room.group) : null;
  const hammer = inside ? null : named('hammer head');
  const jaws = inside ? null : named('smith tongs');
  const shearing = inside ? [] : everyNamed('shears blade', 2);
  const palms = inside ? [] : everyNamed('shears palm', 2);
  const yoke = inside ? null : named('yoke beam');
  const fists = inside ? [] : everyNamed('yoke fist', 2);
  const linen = inside ? named('linen fold') : null;
  const laundry = linen && followLinen(linen, named('castle housekeeper'), named);
  const dough = inside ? named('dough') : null;
  const page = inside ? named('castle page', named('keep upper floor')) : null;
  const start = page?.position.clone();
  const polished = inside ? named('polished sword') : null;
  const bram = inside ? named('castle quartermaster') : null;
  const sword = bram && swordWork(bram);
  const cloth = inside ? named('oiling cloth') : null;
  const stream = inside ? named('pouring water', room.group.children.find(n => n.name === 'castle page')) : null;
  const pitcher = inside ? named('serving pitcher', room.group.children.find(n => n.name === 'castle page')) : null;
  const fighters = room.group.children.filter(node => node.name === 'castle recruit');
  const boots = fighters.map(f => [named('lead boot', f), named('rear boot', f)]);
  const blades = fighters.map(node => named('practice sword', node));
  const shields = fighters.map(node => named('practice shield', node));
  if (!inside && fighters.length !== 2) throw new Error('Missing one of the recruits');
  const samples = new Map<string, number[]>();
  /** the ground the castellan's table, and the cook's fire, stand on */
  const ground = inside ? 0 : groundAt(PLACES.table.x, PLACES.table.z);
  function record(name: string, n: number) {
    if (!samples.has(name)) samples.set(name, []);
    samples.get(name)!.push(n);
  }
  for (let frame = 0; frame < (inside ? 135 : 225); frame++) {
    run(STEP);
    service?.sample();
    if (frame < 90) {
      for (const { node, resting, at } of fixed) {
        raised = Math.max(raised, node.worldToLocal(resting.getWorldPosition(wristAt)).y);
        moved = Math.max(moved, node.position.distanceTo(at));
      }
      for (const node of watch) if (node.userData.task) throw new Error('Unprompted signal ' + node.userData.task);
    }
    // Start the drills before sampling their poses so a resting arm has time to reach the first mark.
    if (frame === 89) for (const node of watch) node.userData.rehearse = true;
    const tip = pen.localToWorld(new Vec3(0, 0.16, 0));
    const [across, deep] = inside ? [tip.x, tip.z] : fromFrame(PLACES.table, tip.x, tip.z);
    // Isolde starts by taking the quill out of its pot to the right of her book.
    if (inside || frame >= 23) {
      record('nib height', tip.y - ground);
      record('nib across', across);
      record('nib depth', deep);
    }
    // (a guard's body is at its own floor's height, and a bow's end stands by his foot as a spear's)
    record('spear foot', spear.getWorldPosition(new Vec3()).y - guard.position.y);
    if (frame % 10 === 0) for (const { node, tips } of bows) {
      let low = Infinity;
      for (const { mesh, point } of tips) low = Math.min(low, mesh.localToWorld(wristAt.copy(point)).y);
      record('bow horn', low - node.position.y);
    }
    if (inside) {
      if (bram!.userData.phase > 0.14) {
        const polish = polished!.worldToLocal(cloth!.getWorldPosition(new Vec3()));
        record('oil along blade', polish.y);
        record('oil from blade', Math.hypot(polish.x, polish.z));
      }
      const lip = pitcher!.localToWorld(new Vec3(0, 0.13, 0.1));
      record('pitcher lip', lip.y);
      record('pitcher reach', lip.z);
      const rim = pitcher!.localToWorld(SPOUT.clone());
      if (rim.y < lip.y - 0.047) {
        const [x, z] = KEEP_PLACES.tableWest;
        record('pitcher over cup', Math.hypot(rim.x - (x - SERVING_CUP.x), rim.z - (z + SERVING_CUP.z)));
      }
      if (stream!.visible) {
        const flow = stream!.localToWorld(new Vec3(0, 0.5, 0));
        record('stream at lip', flow.distanceTo(rim));
      }
      record('linen corner height', linen!.localToWorld(new Vec3(0.26, 0, 0)).y);
      record('dough height', dough!.localToWorld(new Vec3(0, 0.17, 0)).y);
      const bowl = ladle.localToWorld(new Vec3(0, 0.61, 0));
      if (Math.abs(bowl.x + INSIDE.x - 0.95) > 0.03 || Math.abs(bowl.y
        - 0.943) > 0.002) faults.push('Ladle left the pot during kneading');
    } else {
      for (let k = 0; k < 2; k++) {
        const soles = boots[k].map(ankle => ankle.localToWorld(new Vec3(0, -0.034, 0)));
        record('supporting foot ' + k, Math.min(soles[0].y, soles[1].y));
        record('stepping foot ' + k, Math.max(soles[0].y, soles[1].y));
        const tip = blades[k].localToWorld(new Vec3(0, 0.86, 0));
        const boss = shields[1 - k].localToWorld(new Vec3(0, 0, 0.078));
        record('blade ' + k + ' to boss', tip.distanceTo(boss));
        const local = shields[1 - k].worldToLocal(tip);
        if (Math.hypot(local.x, local.y) < 0.3) record('blade ' + k + ' clearance', local.z);
      }
      const bowl = ladle.localToWorld(new Vec3(0, 0.61, 0));
      record('ladle height', bowl.y - ground);
      record('ladle radius', Math.hypot(bowl.x - PLACES.cauldron.x, bowl.z - PLACES.cauldron.z));
      const blow = hammer!.getWorldPosition(new Vec3());
      record('hammer height', blow.y);
      if (blow.y < 0.96) record('strike offset', Math.hypot(blow.x - ANVIL_AT.x, blow.z - ANVIL_AT.z));
      const tongs = jaws!.localToWorld(new Vec3(0, 0.43, 0));
      record('tongs offset', Math.hypot(tongs.x - ANVIL_AT.x, tongs.z - ANVIL_AT.z));
      record('tongs height', tongs.y);
      grooming!.sample();
      for (const [k, blade] of shearing.entries()) {
        const palm = blade.worldToLocal(palms[k].getWorldPosition(new Vec3()));
        record('shears grip', Math.hypot(palm.x, palm.y));
        record('shears hand along', -palm.z);
      }
      record('shears open', shearing[1].rotation.y);
      for (const fist of fists) {
        const held = yoke!.worldToLocal(fist.getWorldPosition(new Vec3()));
        record('yoke in fist', Math.hypot(held.y, held.z));
      }
    }
  }
  function range(name: string, low: number, high: number, travel = 0) {
    const values = samples.get(name) ?? [];
    const min = Math.min(...values);
    const max = Math.max(...values);
    measured.push(name + ' (m) ' + min.toFixed(3) + ' to ' + max.toFixed(3));
    const within = min >= low && max <= high && max - min >= travel;
    if (!values.length || !within) faults.push('Out of range or still: ' + name);
  }
  range('spear foot', -0.005, 0.005);
  if (!inside) range('bow horn', -0.001, 0.001);
  measured.push(fixed.length + ' fixed posts, maximum wrist height ' + raised.toFixed(3) + ' m, shift '
    + moved.toFixed(3) + ' m');
  if (!(raised > 0.75 && raised < 0.98 && moved < 0.001)) faults.push('Guard left the resting stance');
  range('nib height', 0.91, 1.04, 0.025);
  range('nib across', inside ? 11.12 : 0.13, inside ? 11.68 : 0.63, 0.08);
  range('nib depth', inside ? 6.4 : -0.09, inside ? 6.8 : 0.29);
  if (page && start) {
    range('oil along blade', 0.1, 0.82, 0.2);
    range('oil from blade', 0, 0.045);
    range('pitcher reach', 3.06, 3.74, 0.07);
    range('pitcher lip', 0.94, 1.41, 0.06);
    range('pitcher over cup', 0, SERVING_CUP.radius);
    range('stream at lip', 0, 0.004);
    // (from the floor of the Marshal's chamber, up the stairs)
    range('linen corner height', UPPER.top + 0.86, UPPER.top + 1.15, 0.23);
    range('dough height', 0.99, 1.04, 0.02);
    galleryFades(room, named('keep upper floor'), faults);
    for (const up of [false, true]) {
      G.player.obj.position.y = up ? UPPER.top : 0;
      room.update(0, G.time);
      room.cutAway(new Vec3(0, 14, 8), false);
      if (named('keep upper floor').visible !== up) faults.push('Wrong floor visible');
    }
  } else {
    posternCuts(room, faults);
    for (let k = 0; k < 2; k++) {
      range('supporting foot ' + k, -0.005, 0.006);
      range('stepping foot ' + k, -0.005, 0.08, 0.047);
      range('blade ' + k + ' to boss', 0, 3.6, 1.2);
      range('blade ' + k + ' clearance', 0.015, 2.5);
      const gaps = samples.get('blade ' + k + ' to boss')!;
      const hits = gaps.filter((gap, i) => gap < 0.06 && (!i || gaps[i - 1] >= 0.06));
      if (hits.length !== 2) faults.push('Expected two shield contacts for recruit ' + k + ', got ' + hits.length);
    }
    range('ladle height', 0.49, 0.81);
    range('ladle radius', 0, 0.31, 0.08);
    range('hammer height', 0.91, 1.95, 0.765);
    range('strike offset', 0, 0.14);
    range('tongs offset', 0, 0.1);
    range('tongs height', 0.84, 0.888);
    range('shears grip', 0, 0.012);
    range('shears hand along', 0.07, 0.24);
    range('shears open', 0.3, 1.1, 0.25);
    range('yoke in fist', 0, 0.012);
  }
  // Play an entire round, including departures and the walk back. Each copy of a livery
  // is a separate walker, including the guards on the wall and both pages.
  const hands = inside ? KEEP_HANDS : CASTLE_HANDS;
  // At 11:39 the Ironbridge load has been weighed and Bram visits both
  // the bracers and the order book. Exercise both sides of the aisle.
  if (inside) holdHour(11.65);
  const walkers: { node: Node; round: ReturnType<typeof visits>; last: Vec3 }[] = [];
  const assigned = new Set<Node>();
  function follow(id: string, round: readonly Stop[], upper: boolean) {
    const parent = upper ? named('keep upper floor') : room.group;
    const node = parent.children.find(child => child.name === 'castle ' + id && !assigned.has(child));
    if (!node) throw new Error('Missing walker ' + id);
    assigned.add(node);
    if (node === bram) round = round.map((s, i) => i === 4 ? { ...s, via: round[5].via } : s);
    if (inside && round.length > 1) {
      const { gap, leg, x, z } = freeSpace(round, upper, room.obstacles);
      const run = `Round ${upper ? 'upper' : 'lower'} ${id}, leg ${leg
        + 1}, clearance ${gap.toFixed(3)} at ${x.toFixed(2)},${z.toFixed(2)}`;
      measured.push(run);
      if (gap < 0.23) faults.push(run);
    }
    const route = round.flatMap(({ at, via }) => via ? [at, ...via] : [at]);
    walkers.push({ node, round: visits(route), last: node.position.clone() });
  }
  for (const { id, round, up } of speakers) {
    if (!FOLK_THERE.has(id)) faults.push('No talk target for ' + id);
    follow(id, round, inside && !!up);
  }
  for (const { livery, round, up } of hands) follow(livery, round, inside && !!up);
  G.player.obj.position.y = 0;
  // (the walls' guards keep the watches of a few posts between them: one of each is followed)
  const posts = new Set<number>();
  const followed = [...assigned].filter((node) => {
    if (node.name !== 'castle guard') return true;
    const { post } = node.userData;
    return !posts.has(post) && posts.add(post);
  });
  const tasks = new Map([...followed, ...fighters].map((node) => [node, new Set<string>()] as const));
  const contacts = new Set<string>();
  const edges = [[0, 0], [-0.0255, -0.011], [-0.0255, 0.011], [0.0255, -0.011], [0.0255, 0.011]];
  const base = new Vec3(), end = new Vec3();
  let nearest = Infinity, atStrike = '';
  const gestures = new Gestures();
  const tracks = [...tasks.keys()].map(transitions);
  // Keep measurements outside the time charged to the simulation. Time ten steps at
  // a time to keep the clock resolution from obscuring small changes on faster hosts.
  const batches: number[] = [];
  let cost = 0;
  const scene = countsOf(room.group);
  const desk = named(inside ? 'castle chronicler' : 'castle castellan');
  const orders = inside ? null : paperwork(room.group);
  const hawking = inside ? null : falconry(room.group);
  const writing = inside && ledger(desk, pen, named('riders register'), named('riders volume') as Mesh,
    named('ledger ink') as Mesh);
  const sheet = named('turning leaf', desk);
  const work = inside ? named('castle cook') : named('castle stablehand');
  const roller = inside ? named('rolling pin') : null;
  const broth = { stir: 0, sample: 0 };
  let kettle = 0, tasting = 0, farthest = 0, lowest = Infinity, highest = -Infinity;
  let gripGap = 0, rim = Infinity;
  let freeHand = Infinity, nearestHand = '';
  const bread = inside ? breadWork(work, dough!, roller!) : null;
  const shoe = inside ? null : named('hot shoe');
  const sorrel = inside ? null : named('horse head', named('horse Sorrel'));
  const oats = inside ? null : named('oats');
  const water = inside ? null : waterRound(named('castle carrier'));
  const point = new Vec3(), target = new Vec3();
  let dip = Infinity, feed = Infinity, lift = 0, turned = 0;
  let rolled = 0;
  const incorrect = new Set<string>();
  for (let frame = 0; frame < ROUND * 30; frame++) {
    const before = performance.now();
    if (laundry) laundry.interrupt(run, STEP);
    else run(STEP);
    cost += performance.now() - before;
    if (frame % 10 === 9) {
      batches.push(cost / 10);
      cost = 0;
    }
    if (sheet.visible) turned = Math.max(turned, sheet.rotation.z);
    const action = work.userData.action;
    if (inside) {
      laundry!.sample();
      service!.sample();
      if (writing) writing.sample();
      bread!.sample();
      if (action === 'season' && work.userData.phase > 0.2 && work.userData.phase < 0.3) {
        salt!.localToWorld(point.set(0, 0.061, 0));
        let distance = 0;
        for (const name of ['left index fingertip', 'left thumb fingertip']) {
          const tip = named(name, work);
          distance = Math.max(distance, tip.localToWorld(target.set(0, -tip.userData.length, 0)).distanceTo(point));
        }
        nearestSalt = Math.min(nearestSalt, distance);
        if (distance < 0.025) scooped++;
      }
      if (grains!.visible) {
        if (action !== 'season') incorrect.add('Salt in the air after seasoning');
        for (let i = 0; i < grains!.count; i++) {
          grains!.getMatrixAt(i, grain);
          grains!.localToWorld(point.setFromMatrixPosition(grain));
          if (point.y > 0.985) continue;
          sprinkled++;
          reachSalt = Math.max(reachSalt, Math.hypot(point.x + INSIDE.x - 0.95, point.z - KEEP_PLACES.oven[1]));
        }
      }
      if ((action === 'stir' || action === 'sample') && work.userData.phase > 0.22 && work.userData.phase < 0.78) {
        ladle.localToWorld(point.set(0, 0.61, 0));
        const radius = Math.hypot(point.x + INSIDE.x - 0.95, point.z - KEEP_PLACES.oven[1]);
        farthest = Math.max(farthest, radius);
        lowest = Math.min(lowest, point.y);
        highest = Math.max(highest, point.y);
        const immersed = ladle.visible && radius < 0.23 && point.y > 0.88 && point.y < 1.01;
        if (action === 'stir') {
          kettle++;
          if (immersed) broth.stir++;
        }
        else {
          tasting++;
          if (immersed) broth.sample++;
        }
      }
      if (desk.userData.action === 'dip') {
        pen.localToWorld(point.set(0, 0.16, 0));
        dip = Math.min(dip, point.distanceTo(target.set(11.77, 0.963, 6.69)));
      }
      if (action === 'roll' && roller!.visible) {
        rolled++;
        record('roller height', roller!.getWorldPosition(point).y);
      }
      if (action === 'flour' && work.userData.phase > 0.3
        && dough!.scale.y < 0.497) incorrect.add('Flour compressing dough');
      const bowl = ladle.localToWorld(point.set(0, 0.61, 0));
      if (action !== 'stir' && action !== 'sample') {
        if (Math.abs(bowl.y - 0.943) > 0.002 || Math.abs(bowl.x + INSIDE.x
          - 0.95) > 0.03) incorrect.add('Ladle away from rim between jobs');
        if (action === 'fan' || action === 'season') {
          for (const hand of work.userData.bakerHands) {
            for (let n = 0; n <= 4; n++) {
              ladle.worldToLocal(hand.vis.localToWorld(point.set(0, -n * 0.039, 0)));
              const dist = Math.hypot(point.x, point.z, Math.max(0, -0.095 - point.y, point.y - 0.56)) - 0.013 - 0.042;
              if (dist < freeHand) {
                freeHand = dist;
                nearestHand = (hand.s === 1 ? 'left' : 'right') + ' ' + action + ' at '
                  + work.userData.phase.toFixed(2);
              }
            }
          }
        }
      } else if (work.userData.phase >= 0.14 && work.userData.phase <= 0.86) {
        const hand = work.userData.bakerHands[1];
        const grip = ladle.getWorldPosition(target);
        // An oblique shaft makes a wider section through the plane of the rim.
        const projected = 0.013 * bowl.distanceTo(grip) / (grip.y - bowl.y);
        const crossing = bowl.lerp(grip, (1.068 - bowl.y) / (grip.y - bowl.y));
        rim = Math.min(rim, 0.325 - Math.hypot(crossing.x + INSIDE.x - 0.95, crossing.z - KEEP_PLACES.oven[1])
          - projected);
        hand.vis.localToWorld(fistAxisLocal(hand, 0.013 / work.scale.x, point));
        gripGap = Math.max(gripGap, point.distanceTo(grip));
      }
      sword!.sample();
      if (!['polish', 'hone'].includes(bram!.userData.action)) {
        // The belt moves with his pelvis as his knees flex and his weight shifts.
        const { hips, P } = bram!.userData.motionRig.j;
        const hanging = hips.worldToLocal(cloth!.getWorldPosition(point));
        if (!cloth!.visible || hanging.distanceTo(target.set(-0.186, 0.98 - P.hipY,
          0.157)) > 0.001) incorrect.add('Cloth missing from belt');
      }
    } else {
      grooming!.sample();
      orders!.sample();
      hawking!.sample();
      if (oats!.visible) {
        oats!.getWorldPosition(point);
        sorrel!.localToWorld(target.set(-0.027, -0.357, 0.466));
        feed = Math.min(feed, point.distanceTo(target));
      }
      lift = Math.max(lift, shoe!.getWorldPosition(point).y - 0.855);
      water!.sample();
    }
    if (frame === 240 && page && start
      && page.position.distanceTo(start) < 0.5) faults.push('Gallery page never set off');
    for (const track of tracks) track.sample(G.time);
    for (const [node, seen] of tasks) {
      const name = node.userData.task;
      if (!name) continue;
      seen.add(name);
      gestures.sample(node, name);
    }
    if (frame < 660) {
      for (const [k, blade] of blades.entries()) {
        const tip = blade.localToWorld(new Vec3(0, 0.86, 0));
        const boss = shields[1 - k].localToWorld(new Vec3(0, 0, 0.078));
        if (tip.distanceTo(boss) < 0.06) contacts.add(fighters[k].userData.task);
        const shield = shields[1 - k];
        for (const [x, z] of edges) {
          shield.worldToLocal(blade.localToWorld(base.set(x, 0.08, z)));
          shield.worldToLocal(blade.localToWorld(end.set(x, 0.86, z)));
          const height = clearance(base, end, 0.312);
          if (height < nearest) {
            nearest = height;
            atStrike = fighters[k].userData.task + ' at ' + G.time.toFixed(2) + ' s';
          }
        }
      }
    }
    for (const { node, round, last } of walkers) {
      const p = node.position;
      if (!(last.distanceTo(p) <= 0.04)) throw new Error(node.name + ' jumped or lost its position at ' + G.time);
      last.copy(p);
      round.sample(p.x, p.z);
    }
    if (frame % 30 === 0) {
      room.group.updateMatrixWorld(true);
      for (const { node } of walkers) node.traverse(part => {
        if (part.matrixWorld.elements.every(Number.isFinite)) return;
        throw new Error('Invalid pose in ' + node.name + ' at ' + G.time);
      });
    }
  }
  for (const { node, round } of walkers) {
    if (round.reached === round.total) continue;
    faults.push(node.name + ' visited ' + round.reached + ' of ' + round.total + ' stops');
  }
  for (const track of tracks) track.report(measured, faults);
  faults.push(...incorrect);
  laundry?.report(measured, faults);
  service?.report(measured, faults);
  if (writing) writing.report(measured, faults);
  bread?.report(measured, faults);
  sword?.report(measured, faults);
  if (turned < 3) faults.push('Page failed to turn');
  if (inside) {
    measured.push('Closest dip to ink ' + dip.toFixed(3) + ' m');
    if (!(dip < 0.012)) faults.push('Missed inkwell');
    if (rolled < 20) faults.push('Roller missing');
    measured.push(`Kettle stir ${broth.stir}/${kettle}, skim ${broth.sample}/${tasting}, reach ${
      farthest.toFixed(3)}, height ${lowest.toFixed(3)} to ${highest.toFixed(3)} m`);
    if (!kettle || broth.stir !== kettle || !tasting
      || broth.sample !== tasting) faults.push('Ladle missed the keep pot');
    measured.push(`Kettle grip gap ${gripGap.toFixed(3)} m, rim clearance ${rim.toFixed(3)} m`);
    measured.push(`Kettle hand clearance ${freeHand.toFixed(3)} m, ${nearestHand}`);
    measured.push(`Kettle salt ${scooped} reached (${nearestSalt.toFixed(3)} m), ${sprinkled} landed, radius ${
      reachSalt.toFixed(3)} m`);
    if (scooped < 8 || sprinkled < 40 || reachSalt > 0.28) faults.push('Missed salt or pot');
    if (!(freeHand >= 0 && isFinite(freeHand))) faults.push('Hand through ladle');
    if (gripGap > 0.012 || rim < 0) faults.push('Kettle grip or rim');
    range('roller height', 0.739, 1.16, 0.32);
  } else {
    grooming!.check(measured, faults);
    orders!.report(measured, faults);
    hawking!.report(measured, faults);
    measured.push('Blade above shield plane ' + nearest.toFixed(3) + ' m, ' + atStrike);
    if (!atStrike || nearest < 0.015) faults.push('Blade through shield ' + atStrike);
    measured.push('Oats to muzzle ' + feed.toFixed(3)
      + ' m, shoe lift ' + lift.toFixed(3) + ' m');
    if (!(feed < 0.055)) faults.push('Feed out of reach');
    if (!(lift > 0.1)) faults.push('Shoe stayed on anvil');
    water!.report(measured, faults);
  }
  batches.sort((a, b) => a - b);
  measured.push('Simulation ms/step, median ' + batches[Math.floor(batches.length / 2)].toFixed(2)
    + ', p95 ' + batches[Math.floor(batches.length * .95)].toFixed(2)
    + ', geometry ' + JSON.stringify(scene));
  gestures.check(faults, measured);
  const unique = new Set<string>();
  for (const [node, seen] of tasks) {
    if (node === bram && (!seen.has('Inspect Ironbridge bracers') || !seen.has('Sign the stores order')))
      faults.push('Missed the inspection or requisition');
    if (seen.size !== (node === bram ? 12 : 10))
      faults.push(node.name + ' performed ' + seen.size + ' tasks: ' + [...seen].join(', '));
    for (const task of seen) {
      if (unique.has(task)) faults.push('Repeated task ' + task);
      unique.add(task);
    }
  }
  if (!inside && contacts.size !== 10) faults.push('Only ' + contacts.size + ' distinct strikes reached a shield');
  measured.push(`${tasks.size} people, ${unique.size} tasks over ${ROUND} s, ${contacts.size} sparring contacts`);
  room.group.traverse(node => { if (node.userData.motionRig) delete node.userData.rehearse; });
  // Count a complete evening and dawn from the daytime roster. Jumping
  // to the baker's closing hour first starts Nell down the stairs, then
  // rewinds the clock mid-descent and counts a second trip through the hall.
  shifts(room, inside, speakers, faults, measured);
  if (inside) {
    // Catch the baker at closing time while he still has both hands on the roller.
    for (let n = 0; n < 240 && !(work.userData.action === 'roll' && work.userData.phase > 0.3
      && work.userData.phase < 0.6); n++) run(0.25);
    if (work.userData.action !== 'roll' || roller!.position.y < 1) faults.push('Missed final roll');
    holdHour(21.51);
    for (let n = 0; n < 180; n++) run(STEP);
    if (Math.abs(roller!.position.y - 0.74) > 0.001
      || work.userData.action === 'roll') faults.push('Roller abandoned at closing time');
  }
  return { measured, faults };
}
