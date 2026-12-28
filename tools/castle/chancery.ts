// The castellan's desk, isolated for short rounds and sampled again with the whole ward.
import { CASTLE_FOLK } from '../../src/data/castle';
import { groundAt } from '../../src/data/castlePlan';
import { Node, Raycaster, Vec3, World, type Mesh } from '../../src/engine/api/index.ts';
import { fistAxisLocal, fistOn, preloadHands, type Hand } from '../../src/entities/models/hands';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { castellansTable, DESK, POINTER } from '../../src/world/castle/castellan';
import { Company } from '../../src/world/castle/company';
import { castleMats } from '../../src/world/castle/mats';
import { castleTalk } from '../../src/world/castle/talking';
import { wardRelief } from '../../src/world/castle/wardFloors';
import { setRelief } from '../../src/world/ground';
import { transitions } from './transitions';
import { writingGrip, writtenWords } from './quill';

/** Follow the nib, pages, wax impression and pointer at the writing desk. */
export function paperwork(room: Node) {
  const isolde = room.getObjectByName('castle castellan')!;
  const paper = room.getObjectByName('gate returns')!;
  const letter = room.getObjectByName('duty orders')!;
  const pen = room.getObjectByName('writing quill')!;
  const tripod = writingGrip(isolde, pen);
  const words = writtenWords(room.getObjectByName('ledger ink') as Mesh, pen);
  const seal = room.getObjectByName('signet')!;
  const right: Hand = isolde.userData.motionRig.hands.R;
  const wax = room.getObjectByName('sealing wax')!;
  const pointer = room.getObjectByName('map pointer')!;
  const left: Hand = isolde.userData.motionRig.hands.L;
  const fingertips = [right.thumb, ...right.f, left.thumb, ...left.f];
  let checked = 0, clearance = Infinity, closest = '';
  let grasped = 0, handleGap = 0, bend = 0, curl = Infinity, tilt = 0;
  const pass = room.getObjectByName('pass road')!;
  let following = 0, hits = 0, nearest = Infinity, farthest = -Infinity, off = 0, where = '';
  let from = Infinity, to = -Infinity, floor = Infinity, rest = 0;
  const startAt = new Vec3(POINTER.x, DESK.top + POINTER.y, POINTER.z);
  const weights = [-0.42, 0.42].flatMap(x => [-0.29, 0.29].map(z => pass.parent!.localToWorld(new Vec3(x, 0.035, z))));
  const handle = new Vec3(), shaft = new Vec3(), delta = new Vec3();
  const support = isolde.getObjectByName('right middle fingertip')!;
  let clear = Infinity, knuckle = 0, edgeAt = '', handleStep = 0, tipStep = 0;
  const lastTip = new Vec3(), lastHandle = new Vec3();
  const star = room.getObjectByName('pressed star')!;
  const middle = isolde.getObjectByName('left middle fingertip')!;
  const size = new Vec3();
  const leaf = isolde.getObjectByName('turning leaf')! as Mesh;
  const vertices = leaf.geometry.attributes.position;
  const fingers = ['index', 'thumb'].map(name => isolde.getObjectByName('left ' + name + ' fingertip')!);
  const edge = new Vec3();
  let corner = -1;
  for (let i = 0; i < vertices.count; i++) {
    if (Math.abs(vertices.getX(i) - 0.125) < 0.001 && vertices.getZ(i) < -0.179) corner = i;
  }
  if (corner < 0) throw Error('No near edge on the duty sheet');
  let carried = 0, slip = 0, start = 0, end = 0, flat = 0, at = '';
  let marked = 0, premature = false, hovering = 0;
  const ink = wax.getWorldPosition(new Vec3());
  ink.x += DESK.ink[0] - DESK.wax[0];
  ink.z += DESK.ink[1] - DESK.wax[1];
  ink.y += 0.048;
  const center = new Vec3(), here = new Vec3();
  const ray = new Raycaster(), point = new Vec3(), down = new Vec3(0, -1, 0);
  let strokes = 0, writing = 0, vertical = 0, lift = 0, first = Infinity, second = Infinity;
  let pressing = 0, stamped = 0, gap = Infinity;
  let held = 0, loose = 0;
  let miss = 0, depth = 0, jump = 0, when = '', parked = 0, visits = 0;
  const tools = [pen, seal].map(tool => ({ tool, previous: new Vec3(), tip: tool === pen ? 0.16 : 0.084 }));
  function above(sheet: Node): number {
    ray.set(point.addScaledVector(down, -0.12), down);
    return (ray.intersectObject(sheet)[0]?.distance ?? Infinity) - 0.12;
  }
  function sample() {
    const { action, phase } = isolde.userData;
    tripod.sample(action === 'write' && phase >= 0.048 || action === 'read' && phase <= 0.32);
    words.sample(action, phase);
    // The signet and the turning leaf are on opposite sides of the
    // inkwell. Sample the pads and the knuckles passing the parked pen.
    if (action === 'stamp' || action === 'turnPage' || action === 'trace') {
      for (const [i, finger] of fingertips.entries()) {
        for (let joint = 0; joint <= 3; joint++) {
          const bone = finger.j[Math.min(joint, 2)];
          pen.worldToLocal(bone.localToWorld(point.set(0, joint < 3 ? 0 : -finger.len[2], 0)));
          const r = finger.r * size.setFromMatrixScale(bone.matrixWorld).x / pen.scale.x;
          const end = Math.max(0, point.y - 0.16, -0.04 - point.y);
          // Bound the feather too, including its 52 mm curve and 17 mm half width.
          const feather = Math.max(0, point.y - 0.02, -0.27 - point.y);
          const gap = Math.min(Math.hypot(point.x, point.z, end) - 0.004,
            Math.hypot(point.x, point.z, feather) - 0.069) - r;
          checked++;
          if (gap < clearance) {
            clearance = gap;
            closest = `${action}@${phase.toFixed(3)} finger ${i} joint ${joint}`;
          }
        }
      }
    }
    // Support the sheet through the final pinch. The last 12% is the
    // withdrawal over the edge, measured on all ten fingers in transitions.
    if ((action === 'trace' && phase > 0.23) || (action === 'turnPage' && phase <= 0.88)) {
      support.localToWorld(point.set(0, -support.userData.length, 0));
      const height = point.y - support.userData.radius * size.setFromMatrixScale(support.matrixWorld).x - ink.y + 0.05;
      const error = Math.max(Math.abs(height), point.z - (ink.z - DESK.ink[1] + 0.525));
      if (error > knuckle) {
        knuckle = error;
        edgeAt = action + ' ' + phase.toFixed(3);
      }
    }
    pointer.localToWorld(point.set(0, POINTER.length, 0));
    pointer.getWorldPosition(handle);
    if (lastTip.lengthSq()) {
      tipStep = Math.max(tipStep, point.distanceTo(lastTip));
      handleStep = Math.max(handleStep, handle.distanceTo(lastHandle));
    }
    lastTip.copy(point);
    lastHandle.copy(handle);
    if (action === 'trace') {
      if (phase >= 0.11 && phase <= 0.89) {
        const grip = fistOn(left, pointer, POINTER.radius);
        handleGap = Math.max(handleGap, Math.hypot(grip.off, grip.along));
        curl = Math.min(curl, grip.curl);
        tilt = Math.max(tilt, grip.across);
        const axis = delta.copy(down).applyQuaternion(left.vis.quaternion).applyQuaternion(left.vis.parent!.quaternion);
        bend = Math.max(bend, axis.angleTo(down) * 180 / Math.PI);
        grasped++;
      }
      shaft.subVectors(point, handle).normalize();
      for (const center of weights) {
        delta.subVectors(center, handle);
        const along = Math.max(-0.071, Math.min(POINTER.length, delta.dot(shaft)));
        clear = Math.min(clear, delta.addScaledVector(shaft, -along).length() - 0.057);
      }
      const high = point.y - (ink.y - 0.05);
      if (high < floor) floor = high;
      if (phase > 0.36 && phase < 0.64) {
        from = Math.min(from, point.x);
        to = Math.max(to, point.x);
        const error = above(pass) - 0.009;
        following++;
        nearest = Math.min(nearest, error);
        farthest = Math.max(farthest, error);
        if (Math.abs(error) < 0.004) hits++;
        if (Math.abs(error) > off) {
          off = Math.abs(error);
          where = phase.toFixed(3);
        }
      }
    } else rest = Math.max(rest, pointer.position.distanceTo(startAt));
    if (action === 'turnPage' && leaf.visible) {
      leaf.localToWorld(edge.set(vertices.getX(corner), vertices.getY(corner), vertices.getZ(corner)));
      if (phase < 0.2 || phase > 0.8) {
        point.copy(edge).z -= 0.003;
        flat = Math.max(flat, Math.abs(above(paper)));
      }
      if (phase >= 0.23 && phase <= 0.77) {
        carried++;
        if (phase < 0.25) start = edge.x;
        if (phase > 0.75) end = edge.x;
        for (const finger of fingers) {
          finger.localToWorld(point.set(0, -finger.userData.length, 0));
          const error = Math.abs(point.distanceTo(edge) - finger.userData.radius
            * size.setFromMatrixScale(finger.matrixWorld).x);
          if (error > slip) {
            slip = error;
            at = finger.name + ' ' + phase.toFixed(2);
          }
        }
      }
    }
    for (const { tool, previous, tip } of tools) {
      tool.localToWorld(here.set(0, tip, 0));
      if (previous.lengthSq() && previous.distanceTo(here) > jump) {
        jump = previous.distanceTo(here);
        when = tool.name + ' ' + action + '@' + phase.toFixed(3);
      }
      previous.copy(here);
    }
    if (action === 'inspect' || action === 'stamp' || action === 'turnPage') {
      visits++;
      if (pen.visible && pen.localToWorld(point.set(0, 0.16, 0)).distanceTo(ink) < 0.002) parked++;
    }
    if (action === 'write') {
      if (star.visible) premature = true;
      if (phase > 0.2) {
        middle.localToWorld(point.set(0, -middle.userData.length, 0));
        hovering = Math.max(hovering, Math.abs(above(paper) - middle.userData.radius
          * size.setFromMatrixScale(middle.matrixWorld).x));
      }
      pen.localToWorld(point.set(0, 0.16, 0));
      const z = point.z;
      const height = above(paper);
      if (phase > 0.45 && phase < 0.55) lift = Math.max(lift, height);
      if ((phase > 0.09 && phase < 0.42) || (phase > 0.58 && phase < 0.93)) {
        if (phase < 0.5) first = Math.min(first, z);
        else second = Math.min(second, z);
        vertical = Math.max(vertical, Math.abs(height));
        strokes++;
        if (pen.visible && Math.abs(height) < 0.003) writing++;
      }
    }
    if (action === 'stamp' && phase >= 0.08 && phase <= 0.92) {
      right.vis.localToWorld(fistAxisLocal(right, 0.017, point));
      seal.localToWorld(center.set(0, -0.022, 0));
      loose = Math.max(loose, center.distanceTo(point));
      held++;
    }
    if (action === 'stamp' && phase > 0.63 && star.visible) marked++;
    if (action === 'stamp' && phase > 0.43 && phase < 0.57) {
      if (star.visible) premature = true;
      seal.localToWorld(point.set(0, 0.084, 0));
      wax.localToWorld(center.set(0, 0.009, 0));
      miss = Math.max(miss, point.distanceTo(center));
      depth = Math.max(depth, Math.abs(above(wax)));
      seal.localToWorld(point.set(0, 0.084, 0));
      const height = above(letter);
      gap = Math.min(gap, height);
      pressing++;
      if (seal.visible && height >= 0.003 && height <= 0.012) stamped++;
    }
  }
  function report(measured: string[], faults: string[]) {
    tripod.report(measured, faults);
    words.report(measured, faults);
    measured.push(`Inkwell clearance ${checked} samples, ${clearance.toFixed(4)} m ${closest}`);
    if (!checked || !(clearance >= -0.001)) faults.push('Fingers through parked quill');
    measured.push(`Map grip ${grasped}, bend ${bend.toFixed(1)}, gap ${handleGap.toFixed(4)} m, curl ${
      curl.toFixed(2)}, slant ${tilt.toFixed(2)} rad`);
    if (grasped < 90 || !(bend < 65 && handleGap < 0.002 && curl > 0.5 && tilt < 0.45))
      faults.push('Map pointer grip or wrist');
    measured.push(`Pass road ${hits}/${following}, gap ${nearest.toFixed(4)} to ${farthest.toFixed(4)} at ${
      where}, span ${(to - from).toFixed(3)}, floor ${floor.toFixed(4)}, rest ${rest.toFixed(4)}`);
    measured.push(`Map weights clearance ${clear.toFixed(3)}, support ${knuckle.toFixed(4)} ${
      edgeAt}, step handle ${handleStep.toFixed(3)}, tip ${tipStep.toFixed(3)}`);
    if (clear < 0 || knuckle > 0.006 || handleStep > 0.1
      || tipStep > 0.105) faults.push('Pointer clearance or free hand');
    if (following < 30 || hits !== following || to - from < 0.33 || floor < 0.014
      || rest > 0.002) faults.push('Pointer off road');
    measured.push(`Gate returns ${writing}/${strokes} nib gap ${vertical.toFixed(4)} m, lines ${(second
      - first).toFixed(3)} m, lift ${lift.toFixed(3)} m`);
    measured.push(`Seal on orders ${stamped}/${pressing}, above letter ${gap.toFixed(4)} m`);
    measured.push(`Signet in hand ${held} frames, neck gap ${loose.toFixed(4)} m`);
    measured.push(`Seal off center ${miss.toFixed(4)} m, wax gap ${depth.toFixed(4)} m, max step ${jump.toFixed(
      3)} m ${when}`);
    measured.push(`Quill returned to the ink ${parked}/${visits}`);
    measured.push(`Printed star ${marked}, supporting finger gap ${hovering.toFixed(4)} m`);
    measured.push(`Duty sheet ${carried}, travel ${(start
      - end).toFixed(3)}, seated ${flat.toFixed(4)}, slip ${slip.toFixed(4)} m ${at}`);
    if (carried < 60 || Math.abs(start - end - 0.25) > 0.004 || slip > 0.006
      || flat > 0.003) faults.push('Loose duty sheet');
    if (premature || marked < 25 || hovering > 0.008) faults.push('Seal impression or supporting hand');
    if (visits < 120 || parked !== visits) faults.push('Missing quill or quill in hand away from desk');
    if (miss > 0.003 || depth > 0.002 || jump > 0.07) faults.push('Loose tool or seal off wax');
    if (strokes < 80 || writing !== strokes || !(second - first > 0.018 && lift > 0.018
      && lift < 0.06)) faults.push('Gate returns off paper');
    if (pressing < 14 || pressing !== stamped) faults.push('Seal missed orders');
    if (held < 80 || loose > 0.002) faults.push('Loose grip on the signet');
  }
  return { sample, report };
}

/** Check the desk actions with conversation interruptions. */
export async function chancery() {
  G.scene = new World();
  G.player = { pos: { x: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castle' } as unknown as typeof G.arena;
  holdHour(10);
  const floor = wardRelief();
  let step = floor.next();
  while (!step.done) step = floor.next();
  setRelief(step.value);
  await preloadHands();
  const group = new Node();
  const yard = { group, mats: castleMats(), obstacles: [], updaters: [], floorAt: groundAt };
  castellansTable(yard);
  const company = new Company(yard);
  for (const wait of company.seating([], CASTLE_FOLK.filter(person => person.id === 'castellan'))) await wait;
  const isolde = group.getObjectByName('castle castellan')!;
  const work = paperwork(group);
  const movement = transitions(isolde);
  const measured: string[] = [], faults: string[] = [];
  let last = '';
  // Interrupt the reach and release too. Neither prop is off the desk yet at pickup.
  const pauses = new Map([
    ['write', [0.036, 0.36]], ['read', [0.308, 0.37]], ['stamp', [0.047, 0.36, 0.945]],
    ['trace', [0.083, 0.36, 0.958]], ['turnPage', [0.36]],
  ]);
  const fingers = ['left', 'right'].map(side => isolde.getObjectByName(side + ' index fingertip')!);
  const start = new Vec3(), now = new Vec3();
  let drift = 0, worst = '', visits = 0;
  let elapsed = 0;
  function tick() {
    G.time = ++elapsed / 30;
    company.update(1 / 30, G.time);
    work.sample();
    movement.sample(G.time);
  }
  for (let frame = 1; frame <= 27 * 30; frame++) {
    tick();
    if (isolde.userData.task !== last) {
      last = isolde.userData.task;
      if (last) measured.push(`${G.time.toFixed(2)} s  ${last}`);
    }
    const { action, phase } = isolde.userData;
    const times = pauses.get(action);
    if (!times?.length || phase < times[0]) continue;
    times.shift();
    const finger = fingers[action === 'trace' || action === 'turnPage' ? 0 : 1];
    finger.getWorldPosition(start);
    visits++;
    const previous = castleTalk.with;
    try {
      castleTalk.with = 'castellan';
      for (let i = 0; i < 24; i++) {
        tick();
        const travel = finger.getWorldPosition(now).distanceTo(start);
        if (travel > drift) {
          drift = travel;
          worst = action + '@' + phase.toFixed(3);
        }
      }
      if (isolde.userData.phase !== phase || isolde.userData.action !== action)
        faults.push('Lost place during ' + action + '@' + phase.toFixed(3));
    } finally {
      castleTalk.with = previous;
    }
  }
  measured.push(`Desk visits ${visits}, finger drift ${drift.toFixed(4)} m ${worst}`);
  if ([...pauses.values()].some(times => times.length)) faults.push('Skipped interruption');
  if (drift > 0.025) faults.push('Lost working hand during conversation');
  work.report(measured, faults);
  // Her first frame starts already at the table. Walk the round and
  // measure the next approach too, with both hands coming out of swing.
  let returned = 0;
  for (let i = 0; i < 65 * 30 && returned < 45; i++) {
    G.time = ++elapsed / 30;
    company.update(1 / 30, G.time);
    movement.sample(G.time);
    if (isolde.userData.action === 'write') returned++;
  }
  if (returned !== 45) faults.push('Missing the return to the desk');
  movement.report(measured, faults);
  return { measured, faults };
}
