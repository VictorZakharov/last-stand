// Isolate the paired and single carries. The palms and the cylinders on each
// load are measured separately. A detached hand must fail even on a still frame.
import { COURT } from '../../src/data/castlePlan';
import { type InstancedMesh, Mat4, Node, Quat, Vec3, World } from '../../src/engine/api/index.ts';
import { preloadHands } from '../../src/entities/models/hands';
import { G } from '../../src/state';
import type { Body } from '../../src/world/castle/folk';
import { BayQueue } from '../../src/world/castle/bayQueue';
import { ISSUE } from '../../src/world/castle/dayBook';
import { CART } from '../../src/world/castle/freightCart';
import { DELIVERY, droverAt, freightAt } from '../../src/world/castle/freightRoute';
import { lading, YARD_POSTS, YARD_WORK_END } from '../../src/world/castle/lading';
import { castleMats } from '../../src/world/castle/mats';
import { porters, type Load, type Porters } from '../../src/world/castle/porter';
import { MILL_REACH } from '../../src/world/castle/porterMill';
import { startOf, unloading } from '../../src/world/castle/unload';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';
import { checkBayWatch } from './bayWatch';
import { porterAttachments } from './porterAttachments';
import { bodyProbes, porterObstacles, tailoringCheck } from './porterObstacles';
import { porterSupport, supportCanary } from './porterSupport';
import { transitions } from './transitions';

const degrees = 180 / Math.PI;

/** Clearance from the cart tyres at the pickup. Sample both elbow-to-wrist
 * segments as well as the fingers to catch a sleeve reaching through a wheel. */
function wheelCheck(crew: Node[]) {
  const point = new Vec3(), from = new Vec3(), to = new Vec3();
  const result = { gap: Infinity, when: '' };
  function near(radius: number, part: string) {
    const side = Math.abs(Math.abs(point.x - DELIVERY.x) - CART.track) - 0.031;
    const rim = Math.hypot(point.y - COURT - CART.wheel, point.z - DELIVERY.z + CART.axle) - CART.wheel;
    const gap = Math.hypot(Math.max(0, side), Math.max(0, rim)) - radius;
    if (gap < result.gap) {
      result.gap = gap;
      result.when = `${part}@${G.time.toFixed(2)} side ${side.toFixed(3)} radial ${rim.toFixed(3)}`;
    }
  }
  return () => {
    for (const node of crew) {
      const { hands, j } = node.userData.motionRig as Body;
      for (const hand of [hands.L, hands.R]) {
        const elbow = hand.s > 0 ? j.elbowL : j.elbowR;
        elbow.getWorldPosition(from);
        hand.vis.parent!.getWorldPosition(to);
        for (let i = 0; i <= 12; i++) {
          point.copy(from).lerp(to, i / 12);
          near(0.052, 'forearm');
        }
        for (const finger of hand.f) {
          finger.j[2].localToWorld(point.set(0, -finger.len[2], 0));
          near(finger.r, 'finger');
        }
      }
      for (const knee of [j.kneeL, j.kneeR]) {
        knee.getWorldPosition(point);
        near(0.085, 'knee');
      }
      for (const boot of [j.ankleL, j.ankleR]) {
        boot.localToWorld(point.set(0, 0, 0.174));
        near(0.054, 'toe');
      }
    }
    return result;
  };
}

function checkLoad(pair: Porters, load: Load, hz: number, measured: string[], faults: string[], refused = false) {
  const count = load === 'chest' ? 2 : 1;
  const people = pair.crew.slice(0, count);
  const tracks = people.map(transitions);
  const feet = pair.crew.map(node => porterSupport(node, hz));
  const shadows = pair.crew[0].parent!.getObjectByName('porter sole contact') as InstancedMesh;
  const ankles = pair.crew.flatMap(node => {
    const { j } = node.userData.motionRig as Body;
    return [j.ankleL, j.ankleR];
  });
  const patch = new Mat4(), sole = new Vec3();
  let contact = 0, airborne = 0, missing = 0;
  let firstLook = -Infinity, lastLook = Infinity, maxLook = 0;
  const obstacles = porterObstacles(pair.crew);
  const wheel = wheelCheck(people);
  const object = pair.cargo[load];
  const anchor = new Vec3();
  const hip = new Vec3(), parcel = new Vec3();
  let lead = 0, release = 0, raised = 0, high = 0, low = Infinity, pivot = 0, sweep = 0;
  const last = people.flatMap(node => {
    const { hands } = node.userData.motionRig as Body;
    return [hands.L, hands.R].map(hand => ({ hand, node, at: new Vec3(), angle: new Quat() }));
  });
  const point = new Vec3(), turn = new Quat();
  let held = 0, still = 0, blocked = 0, gap = 0, worst = '', error = 0, maxWrist = 0;
  let flex = 0, flexAt = 0, swing = 0, bend = 0, closed = Infinity;
  let tyre = { gap: Infinity, when: '' };
  let canary = false;
  pair.pose(0, 0, null);
  if (shadows.visible || shadows.count) faults.push('Porter left a contact shadow behind');
  // The empty walk up to a parcel is the end of the previous round. The
  // second bearer leaves his post only once the last load has been dealt with.
  const start = -6;
  const end = load === 'basket' ? 75 : 42;
  for (let i = start * hz; i <= hz * end; i++) {
    const t = i / hz;
    G.time = startOf(load) + t;
    const job = lading(unloading(refused ? 2 : 0, G.time));
    pair.pose(1 / hz, G.time, job);
    if (load === 'sack' && t >= 2 && t < 16.65) {
      const { j } = pair.crew[1].userData.motionRig as Body;
      const yaw = (j.neck.rotation.y + j.head.rotation.y) * degrees;
      if (t < 10) firstLook = Math.max(firstLook, yaw);
      if (t > 14) lastLook = Math.min(lastLook, yaw);
      maxLook = Math.max(maxLook, Math.abs(yaw));
    }
    if (load === 'chest' && job.grip < 1 && t >= 0 && t < 26) {
      const first = t < 1.1;
      const which = first ? 0 : 1;
      if (job.crew![which].grip === 1) {
        const contacts = pair.contacts();
        const holding = first ? contacts.slice(0, 2) : contacts.slice(-2);
        if (holding.length === 2 && holding.every(c => c.curl > 0.55 && Math.hypot(c.off, c.along) < 0.003)) {
          if (first) lead++;
          else release++;
        }
      }
    }
    if (t >= 2.5 && t <= 4) raised = Math.max(raised, object.position.y - COURT);
    if (t <= 4.24) {
      hip.copy(people[0].position);
      parcel.copy(object.position);
    } else if (t < 5.91) {
      pivot = Math.max(pivot, hip.distanceTo(people[0].position));
      sweep = Math.max(sweep, Math.hypot(object.position.x - parcel.x, object.position.z - parcel.z));
    }
    if (t > 9 && t < 14) {
      low = Math.min(low, object.position.y - COURT);
      high = Math.max(high, object.position.y - COURT);
    }
    if (!shadows.visible || shadows.count < 2) missing++;
    for (let k = 0; k < shadows.count; k++) {
      shadows.getMatrixAt(k, patch);
      point.setFromMatrixPosition(patch);
      if (point.y < COURT || point.y > COURT + 0.016) airborne++;
      // Each patch must fall under the actual boot after the final brace.
      const underfoot = ankles.some(ankle => {
        ankle.worldToLocal(sole.copy(point));
        return Math.abs(sole.x) < 0.044 && sole.z > -0.08 && sole.z < 0.183 && sole.y > -0.14;
      });
      if (!underfoot) airborne++;
      contact++;
    }
    for (const foot of feet) foot.sample(t);
    obstacles.sample(t);
    tracks.forEach(track => track.sample(t));
    if (t <= 12 || t >= 43) tyre = wheel();
    for (const { hand, node, at, angle } of last) {
      // Remove the motion of the bearer himself, especially the free walk back.
      node.worldToLocal(hand.vis.getWorldPosition(point));
      hand.vis.getWorldQuaternion(turn);
      if (i > start * hz) {
        const speed = at.distanceTo(point) * hz;
        if (speed > flex) {
          flex = speed;
          flexAt = t;
        }
        swing = Math.max(swing, angle.angleTo(turn) * hz * degrees);
      }
      at.copy(point);
      angle.copy(turn);
    }
    if (job.grip !== 1) continue;
    const contacts = pair.contacts();
    if (contacts.length !== count * 2) throw Error('Missing grip on ' + load);
    held++;
    for (const contact of contacts) {
      const distance = Math.hypot(contact.off, contact.along);
      if (distance > gap) {
        gap = distance;
        worst = t.toFixed(2);
      }
      error = Math.max(error, contact.across);
      maxWrist = Math.max(maxWrist, contact.wrist * degrees);
      bend = Math.max(bend, contact.bend * degrees);
      closed = Math.min(closed, contact.curl);
    }
    if (job.blocked) {
      if (!still) anchor.copy(object.position);
      blocked = Math.max(blocked, anchor.distanceTo(object.position));
      still++;
    }
    if (!canary && job.blocked) {
      const y = object.position.y;
      object.position.y += 0.08;
      canary = pair.contacts().every(c => Math.hypot(c.off, c.along) > 0.07);
      object.position.y = y;
    }
  }
  const role = 'Porters ' + load + (refused ? ' refused' : '');
  if (load === 'sack') {
    measured.push(`At the wall, watched from ${firstLook.toFixed(1)} to ${lastLook.toFixed(1)} degrees`);
    if (!(firstLook > 46 && lastLook < -20 && maxLook < 52)) faults.push('Missed the passing bearer');
  }
  measured.push(`${role} clear ${raised.toFixed(3)}, walk ${low.toFixed(3)}–${high.toFixed(3)} m, `
    + (count === 2 ? `lead ${lead}, release ${release}` : `pivot ${pivot.toFixed(3)}, sweep ${sweep.toFixed(3)}`));
  if (!(raised - high > 0.16 && high - low > 0.012 && high < 0.72)) faults.push(role + ' held too high or stiff');
  if (count === 2 ? lead < hz * 0.9 || release < hz * 0.4 : pivot > 0.35 || sweep < 0.5)
    faults.push(role + ' missing handover or pivot');
  measured.push(role + ' contact shadows ' + contact + ', detached ' + airborne + ', missing ' + missing);
  if (!contact || airborne || missing) faults.push(role + ' contact shadow');
  measured.push(`${role} ${held} clamped, ${still} waiting, grip ${gap.toFixed(4)} m at ${worst}, `
    + `bend ${bend.toFixed(1)}°, wrist ${maxWrist.toFixed(1)}°, curl ${closed.toFixed(2)}`);
  measured.push(`${role} local hand ${flex.toFixed(2)} m/s at ${flexAt.toFixed(2)}, turn ${swing.toFixed(0)}°/s`);
  measured.push(`Wheel clearance ${tyre.gap.toFixed(4)} m, ${tyre.when}`);
  if (!canary || held < 23 * hz || still < hz || blocked > 0.0001) faults.push(role + ' incomplete hold');
  if (!(gap < 0.003 && error < 0.01 && closed > 0.55)) faults.push(role + ' grip');
  if (!(bend < 142 && maxWrist < 45 && flex < 2.8 && swing < 1120)) faults.push(role + ' arm motion');
  if (tyre.gap < 0) faults.push(role + ' wheel interference');
  obstacles.report(role, measured, faults);
  for (const track of tracks) track.report(measured, faults, hz);
  feet.forEach((foot, index) => foot.report(role + ' ' + index, measured, faults,
    !index || load === 'chest' || load === 'basket', load === 'chest' ? !!index : !index));
}

/** Both men wait for the cart without shuffling or turning in unison. */
function checkIdle(pair: Porters, hz: number, measured: string[], faults: string[]) {
  pair.pose(0, 0, null);
  const idle = lading(unloading(0, 0));
  const watch = pair.crew.map(node => ({
    node, head: (node.userData.motionRig as Body).j.head, start: new Vec3(), glance: 0, when: 0,
  }));
  let moved = 0;
  for (let i = 0; i < 12 * hz; i++) {
    const t = i / hz;
    pair.pose(1 / hz, t, idle);
    for (const man of watch) {
      if (i === 0) man.start.copy(man.node.position);
      moved = Math.max(moved, man.start.distanceTo(man.node.position));
      const angle = Math.abs(man.head.rotation.y) * degrees;
      if (angle > man.glance) {
        man.glance = angle;
        man.when = t;
      }
    }
  }
  measured.push('Idle glances ' + watch.map(m => m.glance.toFixed(1) + '° at ' + m.when.toFixed(1)).join(', '));
  if (moved > 0.001 || watch.some(m => m.glance < 10 || m.glance > 24) || Math.abs(watch[0].when - watch[1].when) < 1)
    faults.push('Idle porter moved or missed glance');
}

// Check both hands, the crank and the actual approach. A man must be
// back at the same bench before the next round or the closing walk.
function milling(pair: Porters, hz: number, measured: string[], faults: string[]) {
  const full = pair.crew.map((node, i) => ({
    node, last: node.position.clone(), steps: 0, sweep: 0, start: new Vec3(), end: new Vec3(),
    crank: node.parent!.getObjectByName('kitchen quern ' + i)!.getObjectByName('quern crank')!,
    probes: bodyProbes(node),
  }));
  let bench = Infinity, where = '';
  let gap = 0, held = 0, turn = 0, pairGap = Infinity, cart = Infinity, speed = 0, wrong = 0;
  // A late basket shortens the break. Keep the animation clock running
  // normally while the job clock catches up, as receivingDay does.
  const wait = 10, gate = new BayQueue(), stop = startOf('basket') + 30;
  gate.sample(stop, true, true);
  gate.sample(stop + wait, true, true);
  const resumed = [0, 0], previous = new Vec3();
  let recovery = 0, jump = 0;
  const check = [[0, DELIVERY.arrives - 2], [DELIVERY.leaves - 1 + wait, ISSUE + 24]];
  for (const [from, to] of check) {
    pair.pose(0, 0, null);
    let lastTime = from;
    for (let i = 0; i <= hz * (to - from); i++) {
      const clock = from + i / hz;
      const t = from ? gate.sample(clock, false, true) : clock;
      const skipped = t - lastTime > 1;
      lastTime = t;
      const job = lading(unloading(0, t));
      pair.pose(1 / hz, clock, job);
      const team = freightAt(t), man = droverAt(t, team);
      const grips = pair.contacts();
      let hand = 0;
      for (const [index, member] of full.entries()) {
        const { node, crank, last } = member;
        const mark = job.crew![index];
        const { x, z } = node.position;
        if (i) speed = Math.max(speed, node.position.distanceTo(last) * hz);
        if (Math.hypot(x - YARD_POSTS[index].x, z - YARD_POSTS[index].z) >= 3) member.steps++;
        if (t < 8 || t >= YARD_WORK_END) {
          if (Math.hypot(x - YARD_POSTS[index].x, z - YARD_POSTS[index].z) > 0.001) wrong++;
        }
        last.copy(node.position);
        for (const probe of member.probes) {
          if (skipped) previous.copy(probe.pos);
          const p = probe.joint.localToWorld(probe.pos.copy(probe.local));
          if (skipped && probe.name === 'palm') {
            recovery++;
            jump = Math.max(jump, previous.distanceTo(p));
          }
          for (const mill of YARD_POSTS) {
            const x = Math.abs(p.x - mill.x), z = Math.abs(p.z - mill.z + MILL_REACH), y = p.y - COURT;
            // The men stand with their toes under the table. Probe the
            // underside, aprons, legs and central stretcher separately.
            const board = (w: number, h: number, d: number, u: number, v: number, a: number) =>
              Math.hypot(Math.max(0, Math.abs(x - u) - w / 2), Math.max(0, Math.abs(y - v) - h / 2),
                Math.max(0, Math.abs(z - a) - d / 2));
            const off = Math.min(board(0.97, 0.062, 0.6, 0, 0.779, 0),
              board(0.084, 0.75, 0.084, 0.41, 0.375, 0.215), board(0.9, 0.078, 0.055, 0, 0.714, 0.211),
              board(0.8, 0.08, 0.06, 0, 0.214, 0), board(0.066, 0.096, 0.466, 0.41, 0.198, 0)) - probe.radius;
            if (off < bench) {
              bench = off;
              where = index + ' ' + probe.name + '@' + t.toFixed(3);
            }
          }
        }
        cart = Math.min(cart, Math.hypot(x - team.ax, z - team.az) - 1, Math.hypot(x - team.x, z - team.z) - 0.83,
          Math.hypot(x - man.x, z - man.z) - 0.66);
        const amount = mark.mill?.grip ?? 0;
        if (amount < 1) {
          hand += Number(amount > 0) + Number(amount > 0.16);
          continue;
        }
        if (!member.sweep) crank.getWorldPosition(member.start);
        member.sweep = Math.max(member.sweep, crank.getWorldPosition(member.end).distanceTo(member.start), 1e-6);
        for (let k = 0; k < 2; k++) {
          const c = grips[hand++];
          if (!c || c.curl < 0.55 || c.across > 0.01) {
            wrong++;
            continue;
          }
          gap = Math.max(gap, Math.hypot(c.off, c.along));
          turn = Math.max(turn, c.wrist * degrees);
          if (t >= ISSUE) resumed[index]++;
          held++;
        }
      }
      pairGap = Math.min(pairGap, pair.crew[0].position.distanceTo(pair.crew[1].position));
    }
  }
  measured.push(`Mills ${held} samples, wrong ${wrong}, gap ${gap.toFixed(5)}, wrist ${turn.toFixed(1)}°, `
    + `crew ${pairGap.toFixed(3)}, cart ${cart.toFixed(3)} m, speed ${speed.toFixed(2)} m/s`);
  measured.push(`Table margin ${bench.toFixed(3)} m at ${where}`);
  measured.push(`Break recovery: ${recovery} palms, step ${(jump * 1000).toFixed(1)} mm, grips ${resumed.join('/')}`);
  if (recovery !== 4 || !(jump < 0.01) || resumed.some(n => n < 25 * hz)) faults.push('Mill restart after delay');
  if (!(bench >= 0)) faults.push('Miller hit table');
  if (full.some(p => p.sweep < 0.24 || p.steps < 10 * hz) || held < 50 * hz || wrong || gap > 0.003 || turn > 45)
    faults.push('Quern grip or stroke');
  if (pairGap < 0.72 || cart < 0 || speed > 1.6) faults.push('Servants crossing the lane');
}

/** A cutaway or a second camera can ask for the same instant between
 * updates. That cannot replant the boots or lose the current stride. */
function cameraStep(pair: Porters, hz: number, measured: string[], faults: string[]) {
  const rigs = pair.crew.map(node => node.userData.motionRig as Body);
  const boots = rigs.flatMap(({ j }) => [j.ankleL, j.ankleR]);
  const marks = boots.map(() => new Vec3()), point = new Vec3();
  let repeats = 0, jump = 0, travel = 0;
  pair.pose(0, 0, null);
  for (let k = 0; k <= 4 * hz; k++) {
    const t = startOf('chest') + 9 + k / hz;
    const job = lading(unloading(8, t));
    const prev = pair.crew[0].position.z;
    pair.pose(1 / hz, t, job);
    if (k === 0) continue;
    travel += Math.abs(pair.crew[0].position.z - prev);
    boots.forEach((boot, i) => boot.getWorldPosition(marks[i]));
    const before = rigs.map(({ gait }) => gait.placings);
    pair.pose(0, t, job);
    rigs.forEach(({ gait }, i) => { repeats += gait.placings - before[i]; });
    boots.forEach((boot, i) => { jump = Math.max(jump, boot.getWorldPosition(point).distanceTo(marks[i])); });
  }
  measured.push(`Second camera stride ${travel.toFixed(2)} m, replanted ${repeats}, jump ${jump.toFixed(4)} m`);
  if (travel < 2 || repeats || jump > 0.0001) faults.push('Repeated pose changed the walk');
}

/** Exercise every grip from the cart to the receiver, including a blocked walk. */
export async function portersCheck(hz: number, tailoring = false, attachments = false) {
  G.scene = new World();
  const measured: string[] = [], faults: string[] = [];
  if (attachments) {
    porterAttachments(castleMats(), measured, faults);
    return { measured, faults };
  }
  const relief = wardRelief();
  let floor = relief.next();
  while (!floor.done) floor = relief.next();
  setRelief(floor.value);
  await preloadHands();
  if (tailoring) return tailoringCheck(hz);
  const mats = castleMats();
  porterAttachments(mats, measured, faults);
  const steps = porters(new Node(), mats);
  let next = steps.next();
  while (!next.done) {
    await next.value;
    next = steps.next();
  }
  checkIdle(next.value, hz, measured, faults);
  milling(next.value, hz, measured, faults);
  supportCanary(next.value.crew[0], hz);
  for (const load of ['chest', 'sack', 'basket', 'barrel'] as const) {
    checkLoad(next.value, load, hz, measured, faults);
  }
  checkLoad(next.value, 'basket', hz, measured, faults, true);
  cameraStep(next.value, hz, measured, faults);
  await checkBayWatch(mats, hz, measured, faults);
  return { measured, faults };
}
