// Isolate the paired and single carries. The palms and the cylinders on each
// load are measured separately. A detached hand must fail even on a still frame.
import { COURT } from '../../src/data/castlePlan';
import { type InstancedMesh, Mat4, Node, Quat, Vec3, World } from '../../src/engine/api/index.ts';
import { preloadHands } from '../../src/entities/models/hands';
import { G } from '../../src/state';
import type { Body } from '../../src/world/castle/folk';
import { CART } from '../../src/world/castle/freightCart';
import { DELIVERY } from '../../src/world/castle/freightRoute';
import { lading } from '../../src/world/castle/lading';
import { castleMats } from '../../src/world/castle/mats';
import { porters, type Load, type Porters } from '../../src/world/castle/porter';
import { startOf, unloading } from '../../src/world/castle/unload';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';
import { checkBayWatch } from './bayWatch';
import { porterAttachments } from './porterAttachments';
import { porterObstacles, tailoringCheck } from './porterObstacles';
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
  const obstacles = porterObstacles(pair.crew);
  const wheel = wheelCheck(people);
  const object = pair.cargo[load];
  const anchor = new Vec3();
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
  supportCanary(next.value.crew[0], hz);
  for (const load of ['chest', 'sack', 'basket', 'barrel'] as const) {
    checkLoad(next.value, load, hz, measured, faults);
  }
  checkLoad(next.value, 'basket', hz, measured, faults, true);
  cameraStep(next.value, hz, measured, faults);
  await checkBayWatch(mats, hz, measured, faults);
  return { measured, faults };
}
