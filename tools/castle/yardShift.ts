// Exercise the real receiving crew in a single continuous visit. Probing
// either schedule alone misses a stale door queue carried across midnight.
import { COURT, FRONT, FRONT_FOOT, groundAt, KEEP_FLOOR, STEP } from '../../src/data/castlePlan';
import { Vec3, type Node } from '../../src/engine/api/index.ts';
import { heldHour, holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { supplyRound } from '../../src/world/castle/bayQueue';
import type { Body } from '../../src/world/castle/folk';
import { freightAt } from '../../src/world/castle/freightRoute';
import { CASTLE_BOOT } from '../../src/world/castle/limbwear';
import type { Room } from '../../src/world/rooms';
import { stairHands } from './stairHands';

const spot = (p: { x: number; z: number }) => p.x.toFixed(2) + ',' + p.z.toFixed(2);
const sole = [-CASTLE_BOOT.heel, 0, 0.12, CASTLE_BOOT.toe];

function worst(low = false) {
  let value = low ? Infinity : -Infinity, when = '';
  return {
    see(n: number, who: string, t: number, p: Vec3, detail = '') {
      if (low ? n >= value : n <= value) return;
      value = n;
      when = who + (t < 0 ? ' ' : ' +') + t.toFixed(2) + 's at ' + spot(p) + detail;
    },
    show(scale = 1) { return (value * scale).toFixed(scale === 1 ? 3 : 1) + ' ' + when; },
    get value() { return value; },
  };
}

function worker(node: Node, i: number) {
  const { ankleL, ankleR } = (node.userData.motionRig as Body).j;
  return {
    node, who: ['P0', 'P1', 'clerk'][i], radius: i === 2 ? 0.28 : 0.255,
    post: node.position.clone(), last: node.position.clone(), shown: node.visible,
    feet: [ankleL, ankleR], arms: stairHands(node), stones: new Set<number>(), changed: 0, crossings: 0, passed: -1,
  };
}

/** The last bell, the next dawn, and both handovers to the ordinary delivery clock.
 * Run a suspended tab at 30 Hz and the uninterrupted 05:56 watch at 60 Hz. */
export function yardShiftCheck(room: Room, hz: number, resume = hz === 30) {
  const measured: string[] = [], faults: string[] = [];
  const find = (name: string) => {
    const node = room.group.getObjectByName(name);
    if (!node) throw Error('Missing ' + name);
    return node;
  };
  const nodes = ['provision porter 0', 'provision porter 1', 'supply clerk'].map(find);
  const train = find('supply train');
  const neighbours: Node[] = [];
  room.group.traverse(n => {
    if (n.userData.motionRig && !nodes.includes(n)) neighbours.push(n);
  });
  const hinges = [find('keep west hinge'), find('keep east hinge')];
  const at = new Vec3();
  const door = hinges[0].getWorldPosition(at).z;
  const initial = heldHour();
  const dt = 1 / hz;
  const update = (hour: number, step = 0) => {
    holdHour(hour);
    G.time += step;
    room.update(step, G.time);
  };
  function attendance(hour: number, expected: boolean) {
    update(hour);
    const here = nodes.filter(n => n.visible).length;
    measured.push('Crew at ' + hour + 'h ' + here + '/3');
    if (here !== (expected ? 3 : 0)) faults.push('Yard attendance at ' + hour);
  }

  function walk(out: boolean) {
    // A suspended tab resumes with the host clock already in the first
    // loaded carry. The train must stay in the shed until all three arrive.
    const jump = out && resume;
    const name = jump ? '05:55 to 06:01:17' : out ? '05:56' : '18:00';
    const bell = out ? 6 * 3600 + (jump ? 77 : -240) : 18 * 3600;
    update(jump ? 5 + 55 / 60 : (bell - 1) / 3600);
    const crew = nodes.map(worker);
    if (crew.some(w => w.shown === out)) faults.push(name + ' wrong crew before bell');
    // The upper ramparts and moving discs (including the three walkers'
    // own blockers) do not describe a fixed obstruction on the lower floor.
    const fixed = room.obstacles.filter(o => !o.moves && !o.aloft && o.h >= 0.15 && o.r > 0);
    const pair = worst(true), obstacle = worst(true), opening = worst(true), staff = worst(true);
    const travel = worst(), rise = worst(), sink = worst(), air = worst();
    let doorFault = '', wall = '', changed = '', steps = 0, frames = 0, departure = -1;
    for (let frame = 1; frame <= 181 * hz; frame++) {
      const t = jump ? (frame - 1) / hz : frame / hz - 1;
      const hour = (bell + t) / 3600;
      update(hour, dt);
      const angle = hinges[0].rotation.y;
      if (Math.abs(angle + hinges[1].rotation.y) > 1e-5 && !doorFault) doorFault = 'hinges at ' + t.toFixed(2);
      for (const [i, person] of crew.entries()) {
        const { node, shown, who, last, radius } = person;
        const p = node.position;
        if (node.visible !== shown) {
          const seen = shown ? last : p;
          person.changed++;
          if (!changed && (node.visible !== out || angle > 0.001 || seen.z > FRONT.wall - 1.58
              || Math.abs(seen.x) > FRONT.passage.half - radius)) {
            changed = who + ' at ' + t.toFixed(2) + 's ' + spot(seen) + ' door ' + angle.toFixed(3);
          }
        }
        person.shown = node.visible;
        if (!node.visible) continue;
        if (shown) {
          travel.see(Math.hypot(p.x - last.x, p.z - last.z) * hz, who, t, p);
          rise.see(Math.abs(p.y - last.y) * hz, who, t, p);
          if ((p.z < door) !== (last.z < door) && Math.abs(p.x) < FRONT.passage.half) {
            person.crossings++;
            person.passed = t;
            if ((p.z >= door) !== out && !doorFault) doorFault = who + ' reversed at ' + t.toFixed(2);
          }
        }
        last.copy(p);
        const inArch = Math.abs(p.x) < FRONT.passage.half - radius && p.z >= FRONT.wall - FRONT.passage.depth + radius;
        if (inArch && Math.abs(p.z - door) < 0.45) opening.see(angle, who, t, p);
        // The solid keep hull deliberately seals this entrance to players.
        // Only the narrow animated passage replaces that hull for workers.
        if (!(inArch && p.z < FRONT.wall + 0.45 + radius)
            && !room.wall.standsIn(p.x, p.z, radius, 0.001) && !wall) {
          wall = who + ' at ' + t.toFixed(2) + 's ' + spot(p);
        }
        for (let k = 0; k < i; k++) {
          const other = crew[k];
          if (other.node.visible) pair.see(p.distanceTo(other.node.position) - radius - other.radius,
            who + '/' + other.who, t, p);
        }
        for (const n of neighbours) {
          if (!n.visible) continue;
          n.getWorldPosition(at);
          if (Math.abs(p.y - at.y) > 1.7) continue;
          const gap = Math.hypot(p.x - at.x, p.z - at.z) - radius - 0.28;
          if (gap < staff.value) staff.see(gap, who, t, p, ' vs ' + n.name + ' at ' + spot(at));
        }
        for (const o of fixed) {
          const dx = p.x - o.x, dz = p.z - o.z;
          if (Math.abs(dx) > o.r + 2 || Math.abs(dz) > o.r + 2) continue;
          const gap = Math.hypot(dx, dz) - o.r - radius;
          if (gap < obstacle.value) obstacle.see(gap, who, t, p, ' vs ' + spot(o) + ' r' + o.r.toFixed(2));
        }
        if (Math.abs(p.x) >= FRONT.half || p.z < FRONT.edge || p.z > FRONT_FOOT) continue;
        steps++;
        person.arms.sample();
        let low = Infinity;
        for (const foot of person.feet) for (const d of sole) {
          foot.localToWorld(at.set(0, -CASTLE_BOOT.sole, d));
          const floor = groundAt(at.x, at.z);
          const gap = at.y - floor;
          if (Math.abs(gap) < 0.009 && floor > COURT && floor < KEEP_FLOOR)
            person.stones.add(Math.round((floor - COURT) / STEP.rise));
          if (-gap > sink.value) sink.see(-gap, who, t, at, ' sole ' + d);
          low = Math.min(low, gap);
        }
        air.see(low, who, t, p);
      }
      frames++;
      if (jump && train.visible && departure < 0) {
        departure = t;
        const start = freightAt(0), p: Vec3 = train.userData.draft.donkey.root.position;
        const phase = supplyRound(hour).time;
        measured.push('First departure +' + t.toFixed(2) + 's at ' + spot(p) + ', clock ' + phase.toFixed(3));
        if (phase !== 0 || Math.hypot(p.x - start.x, p.z - start.z) > 0.001 ||
            crew.some(w => !w.shown || w.node.position.distanceTo(posts[w.who]) > 0.015))
          faults.push(name + ' train left before the crew or skipped its approach');
      }
      if (jump && departure < 0) continue;
      if (angle === 0 && crew.every(w => w.crossings && w.shown === out
          && (!out || w.node.position.distanceTo(posts[w.who]) < 0.015))) break;
    }
    if (jump && departure < 0) faults.push(name + ' train never departed');
    const crossings = crew.map(w => w.who + ' ' + w.passed.toFixed(1) + 's/' + w.stones.size + ' treads');
    measured.push(name + ' ' + frames + ' frames, ' + crossings.join(', '),
      'Door opening ' + opening.show() + ' rad, closest workers ' + pair.show() + ' m',
      'Other staff ' + staff.show() + ' m',
      'Obstacle margin ' + obstacle.show() + ' m, horizontal ' + travel.show() + ', vertical ' + rise.show() + ' m/s',
      'Stairs ' + steps + ' frames, sink ' + sink.show(1000) + ' mm, air ' + air.show(1000) + ' mm');
    if (wall) faults.push(name + ' wall ' + wall);
    if (changed) faults.push(name + ' visible switch ' + changed);
    if (doorFault || !(opening.value >= 1.3 && opening.value <= 1.35) || hinges[0].rotation.y > 0.001)
      faults.push(name + ' door ' + doorFault);
    if (!(pair.value >= 0 && obstacle.value >= -0.001)) faults.push(name + ' crew clearance');
    if (!Number.isFinite(staff.value) || staff.value < 0) faults.push(name + ' other staff');
    if (!(travel.value < 1.6 && rise.value < 0.75)) faults.push(name + ' sudden movement');
    if (!(steps > hz && sink.value < 0.015 && air.value < 0.02)) faults.push(name + ' stair contact');
    const count = Math.round((FRONT_FOOT - FRONT.edge) / FRONT.going);
    for (const w of crew) {
      w.arms.report(name + ' ' + w.who, measured, faults);
      if (w.changed !== 1 || w.crossings !== 1 || w.shown !== out || w.stones.size !== count
          || (out && w.node.position.distanceTo(posts[w.who]) > 0.015))
        faults.push(name + ' ' + w.who + ' incomplete ' + w.changed + '/' + w.crossings +
          ' at ' + spot(w.node.position));
    }
  }

  const posts: Record<string, Vec3> = {};
  try {
    attendance(10, true);
    for (const w of nodes.map(worker)) posts[w.who] = w.post;
    walk(false);
    attendance(0, false);
    walk(true);
    if (!resume) attendance(6, true);
  } finally {
    holdHour(initial);
  }
  return { measured, faults };
}
