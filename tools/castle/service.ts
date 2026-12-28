// Follow both ends of the stream, using the actual drawn spout and the liquid in each cup.
import { KEEP_HANDS, KEEP_PLACES, SERVING_CUP } from '../../src/data/castleKeep';
import { Node, Quat, Raycaster, Vec3, World, type Mesh } from '../../src/engine/api/index.ts';
import { fistOn, preloadHands } from '../../src/entities/models/hands';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import type { Body } from '../../src/world/castle/folk';
import { pitcherShelf, SHELF } from '../../src/world/castle/galleryService';
import { HallDoor, HALL_STEP } from '../../src/world/castle/hallDoor';
import { hallTable } from '../../src/world/castle/hallPieces';
import { castleMats } from '../../src/world/castle/mats';
import { keepRelief } from '../../src/world/castle/storey';
import { CLOTH_DOWN, DRAPE } from '../../src/world/castle/tableService';
import { setRelief } from '../../src/world/ground';
import { transitions } from './transitions';

/** Follow the pitcher, linen and cups over a complete round of service. */
export function hallService(room: Node) {
  const upper = upperService(room);
  const page = room.children.find(n => n.name === 'castle page')!;
  const setting = tableWork(room, page);
  const jug = page.getObjectByName('serving pitcher')!;
  const hand = page.getObjectByName('pitcher hand')!;
  const head = page.getObjectByName('head pivot')!;
  const eye = new Vec3(), sight = new Vec3();
  let looking = 0, error = 0, closest = Infinity, towards = '', left = Infinity, right = -Infinity;
  let wrist = 0, bent = '', serving = 0;
  const fingers = ['right index', 'right middle'].map(digit => page.getObjectByName(digit + ' fingertip')!);
  let handGap = Infinity, handAt = '';
  let steadied = 0, support = 0, offset = 0, deepest = Infinity;
  const stream = page.getObjectByName('pouring water')!;
  const cups = ['west', 'east'].map(side => ({
    side, liquid: room.getObjectByName(side + ' cup')!, pulses: 0, frames: 0, low: Infinity, high: -Infinity,
    radius: 0, start: 0, end: 0, spill: 0,
  }));
  // The most drawn-out vertex is at the centre of the pitcher's pinched lip.
  const spout = new Vec3(), v = new Vec3(), center = new Vec3(), lip = new Vec3(), foot = new Vec3();
  const outline: Vec3[] = [];
  let clearance = Infinity, when = '';
  jug.traverse(node => {
    if (!(node as Mesh).isMesh) return;
    const p = (node as Mesh).geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      jug.worldToLocal(node.localToWorld(v.set(p.getX(i), p.getY(i), p.getZ(i))));
      if (v.z > 0.05) outline.push(v.clone());
      if (v.y > 0.12 && v.z > spout.z) spout.copy(v);
    }
  });
  if (spout.z < 0.17) throw Error('Missing pitcher lip');
  let pouring = false, leak = 0;
  function sample() {
    upper.sample();
    setting.sample();
    const cup = cups[Number(page.position.x > 0)];
    v.set(0, -1, 0).applyQuaternion(hand.quaternion).applyQuaternion(hand.parent!.quaternion);
    const angle = Math.acos(Math.max(-1, Math.min(1, -v.y))) * 180 / Math.PI;
    if (page.userData.action === 'serve') serving = Math.max(serving, angle);
    for (const finger of fingers) {
      jug.worldToLocal(finger.localToWorld(v.set(0, -finger.userData.length, 0)));
      const radius = Math.hypot(v.x, v.z - 0.1);
      const distance = Math.max(radius - 0.088, v.y - 0.136, -0.12 - v.y) - finger.userData.radius;
      if (page.userData.action === 'knot') {
        deepest = Math.min(deepest, distance);
        if (page.userData.phase >= 0.36 && page.userData.phase <= 0.64) {
          steadied++;
          support = Math.max(support, Math.abs(-0.12 - v.y - finger.userData.radius));
          offset = Math.max(offset, radius);
        }
        continue;
      }
      if (distance < handGap) {
        handGap = distance;
        handAt = page.userData.task + ' ' + page.userData.phase.toFixed(3);
      }
    }
    if (angle > wrist) {
      wrist = angle;
      bent = page.userData.task + ' ' + page.userData.phase.toFixed(3);
    }
    cup.liquid.getWorldPosition(center);
    if (page.userData.action === 'inspect' && page.userData.phase > 0.31 && page.userData.phase < 0.76) {
      head.localToWorld(eye.set(0, 0.1, 0.062));
      sight.set(0, 0, 1).transformDirection(head.matrixWorld);
      v.copy(center).y = SERVING_CUP.level;
      const miss = sight.angleTo(v.sub(eye)) * 180 / Math.PI;
      if (miss > error) {
        error = miss;
        towards = page.userData.phase.toFixed(3);
      }
      closest = Math.min(closest, miss);
      const yaw = (Math.atan2(sight.x, -sight.z) - Math.atan2(v.x, -v.z)) * 180 / Math.PI;
      left = Math.min(left, yaw);
      right = Math.max(right, yaw);
      looking++;
    }
    cup.low = Math.min(cup.low, center.y);
    cup.high = Math.max(cup.high, center.y);
    if (page.userData.action === 'serve') {
      jug.updateWorldMatrix(true, false);
      for (const vertex of outline) {
        v.copy(vertex).applyMatrix4(jug.matrixWorld);
        const dr = Math.hypot(v.x - center.x, v.z - center.z) - SERVING_CUP.radius;
        const dy = v.y - SERVING_CUP.level - 0.004;
        const distance = Math.max(dr, dy);
        if (distance < clearance) {
          clearance = distance;
          when = cup.side + ' ' + page.userData.phase.toFixed(3);
        }
      }
    }
    if (stream.visible) {
      if (page.userData.action !== 'serve') leak++;
      if (!pouring) cup.pulses++;
      cup.frames++;
      jug.localToWorld(lip.copy(spout));
      if (jug.localToWorld(v.set(0, 0.13, 0.1)).y < lip.y + 0.04) leak++;
      cup.start = Math.max(cup.start, stream.localToWorld(v.set(0, 0.5, 0)).distanceTo(lip));
      stream.localToWorld(foot.set(0, -0.5, 0));
      cup.end = Math.max(cup.end, Math.abs(foot.y - center.y));
      cup.radius = Math.max(cup.radius, Math.hypot(foot.x - center.x, foot.z - center.z));
      // Check the stream where it passes the rim, including the width of the stream.
      const fraction = (SERVING_CUP.level + 0.004 - foot.y) / (lip.y - foot.y);
      v.copy(foot).lerp(lip, fraction);
      cup.spill = Math.max(cup.spill, Math.hypot(v.x - center.x, v.z - center.z) + 0.009 * stream.scale.x);
    }
    pouring = stream.visible;
  }
  function report(measured: string[], faults: string[]) {
    upper.report(measured, faults);
    setting.report(measured, faults);
    for (const c of cups) {
      measured.push(`Service ${c.side} ${c.pulses} pours, ${c.frames} frames, liquid ${c.low.toFixed(3)} to ${
        c.high.toFixed(3)}, gap ${c.start.toFixed(4)} / ${c.end.toFixed(4)}, rim ${c.spill.toFixed(3)}`);
      if (c.pulses !== 1 || c.frames < 15 || c.start > 0.002 || c.end > 0.002 || c.radius > 0.022
        || c.spill > SERVING_CUP.radius - 0.006
        || c.high > SERVING_CUP.level + 0.001 || c.high - c.low < 0.032) faults.push('Spill or unfilled cup ' + c.side);
    }
    measured.push(`Service pitcher clearance ${clearance.toFixed(4)} ${when}`);
    measured.push(`Service rim gaze ${looking}, error ${closest.toFixed(1)} to ${error.toFixed(1)} at ${
      towards}, yaw ${left.toFixed(1)} to ${right.toFixed(1)}`);
    if (looking < 32 || error > 19 || left < -12
      || right > 12) faults.push('Page looked away from the cup during inspection');
    measured.push(`Service wrist ${wrist.toFixed(1)} during ${bent}, filling ${serving.toFixed(1)}`);
    measured.push(`Service free hand clearance ${handGap.toFixed(4)} at ${handAt}`);
    measured.push(`Service base ${steadied}, gap ${support.toFixed(4)}, radius ${offset.toFixed(4)}, clearance ${
      deepest.toFixed(4)}`);
    if (steadied < 28 || support > 0.004 || offset > 0.05 || deepest < -0.003) faults.push('Loose pitcher inspection');
    if (!(wrist > 0 && wrist < 65 && serving < 45) || handGap < 0.006) faults.push('Serving wrist or free hand');
    if (clearance < 0.008 || !Number.isFinite(clearance)) faults.push('Pitcher through cup');
    if (leak) faults.push('Flow during walk or with the spout up');
  }
  return { sample, report, spout };
}

function tableWork(room: Node, page: Node) {
  const west = room.getObjectByName('west setting')!;
  if (room.getObjectByName('folded wiper')) throw Error('Duplicate table cloth');
  const plate = room.getObjectByName('east trencher')!;
  let angle = plate.rotation.y, turn = 0, spin = 0, missed = 0, checks = 0, worst = 0, where = '';
  let aligned = false, revisits = 0;
  const napkin = page.getObjectByName('napkin')! as Mesh;
  const jug = page.getObjectByName('serving pitcher')!;
  let vessel = Infinity, closest = '';
  const p = napkin.geometry.attributes.position;
  const tips = ['right index', 'right middle'].map(name => page.getObjectByName(name + ' fingertip')!);
  const v = new Vec3(), size = new Vec3(), down = new Vec3(0, -1, 0), ray = new Raycaster();
  const last = new Vec3(), centre = new Vec3();
  let transfer = 0, detached = 0, loose = '';
  let wiped = 0, touched = 0, low = Infinity, high = -Infinity, side = 0, end = 0, when = '';
  let napkinGap = Infinity, edge = '', travel = 0, jump = 0, dragged = 0;
  function sample() {
    const { action, phase } = page.userData;
    napkin.localToWorld(centre.set(0, 0.066, 0));
    const step = centre.distanceTo(last);
    last.copy(centre);
    const east = page.position.x > 0;
    const rotation = Math.abs(plate.rotation.y - angle);
    angle = plate.rotation.y;
    if (rotation > 0.001 && (action !== 'wipe' || !east || aligned || phase < 0.2 || phase > 0.8)) dragged++;
    const item = east ? plate : napkin;
    const table = east ? plate.parent! : west.parent!;
    if (action === 'wipe' && !east) {
      transfer = Math.max(transfer, step);
      const { j } = page.userData.motionRig;
      const rest = j.elbowL.localToWorld(v.set(0, -j.P.foreL * DRAPE, 0));
      rest.y += 0.066 * page.scale.y;
      const arm = rest.distanceTo(centre);
      const underside = page.userData.pageHands[1].vis.localToWorld(v.set(0, -0.125, -0.043));
      const gap = Math.min(arm, underside.distanceTo(centre));
      if (gap > detached) {
        detached = gap;
        loose = phase.toFixed(3);
      }
    }
    napkin.updateWorldMatrix(true, false);
    table.getWorldPosition(size);
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(napkin.matrixWorld).sub(size);
      const distance = Math.max(Math.abs(v.z) - 3.195, v.y - 0.85, Math.abs(v.x) - 0.525);
      jug.worldToLocal(v.add(size));
      const clearance = Math.max(Math.hypot(v.x, v.z - 0.1) - 0.089, v.y - 0.136, -0.12 - v.y);
      if (clearance < vessel) {
        vessel = clearance;
        closest = G.time.toFixed(2);
      }
      if (napkinGap > distance) {
        napkinGap = distance;
        edge = action + ' ' + G.time.toFixed(2);
      }
    }
    if (action !== 'wipe') return;
    const margin = east ? 0.2 : CLOTH_DOWN;
    if (!east && phase >= margin && phase <= 1 - margin) {
      travel += step;
      jump = Math.max(jump, step);
    }
    turn += rotation;
    spin = Math.max(spin, rotation);
    if (east && phase > 0.8 && Math.abs(angle) < 0.001) aligned = true;
    if (phase < margin || phase > 1 - margin) return;
    for (const tip of tips) {
      tip.localToWorld(v.set(0, -tip.userData.length, 0));
      const radius = size.setFromMatrixScale(tip.matrixWorld).x * tip.userData.radius;
      v.y += 0.09;
      ray.set(v, down);
      const gap = (ray.intersectObject(item, true)[0]?.distance ?? Infinity) - 0.09 - radius;
      if (east) {
        checks++;
        if (aligned) revisits++;
        if (Math.abs(gap) > worst) {
          worst = Math.abs(gap);
          where = tip.name + ' ' + phase.toFixed(3);
        }
        if (Math.abs(gap) > 0.003) missed++;
        continue;
      }
      napkin.worldToLocal(v);
      side = Math.max(side, Math.abs(v.x));
      end = Math.max(end, Math.abs(v.z));
      if (gap > high) when = tip.name + ' ' + phase.toFixed(3);
      low = Math.min(low, gap);
      high = Math.max(high, gap);
      wiped++;
      if (Math.abs(gap) < 0.003) touched++;
    }
  }
  function report(measured: string[], faults: string[]) {
    measured.push(`Service cloth ${touched}/${wiped}, gap ${low.toFixed(4)} to ${high.toFixed(4)} at ${
      when}, span ${side.toFixed(3)}/${end.toFixed(3)}`);
    measured.push(`Service wipe ${travel.toFixed(3)} m, step ${jump.toFixed(4)}, napkin clearance ${
      napkinGap.toFixed(4)} at ${edge}`);
    measured.push(`Service trencher ${checks
      - missed}/${checks}, gap ${worst.toFixed(4)} at ${where}, turn ${turn.toFixed(3)}, step ${spin.toFixed(
        4)}, return ${revisits}`);
    measured.push(`Service transfer step ${transfer.toFixed(3)}, centre to hand or sleeve ${detached.toFixed(
      3)} at ${loose}`);
    measured.push(`Service cloth to pitcher ${vessel.toFixed(4)} at ${closest}`);
    if (vessel < 0 || transfer > 0.055 || detached > 0.025) faults.push('Napkin clipped pitcher, jumped or lost hand');
    if (touched !== wiped || wiped < 155 || napkinGap < -0.001 || travel < 0.49 || jump > 0.026
      || dragged) faults.push('Missed wiping cloth or napkin through table');
    if (!aligned || checks < 96 || missed || turn < 0.34 || turn > 0.45 || revisits < 96
      || spin > 0.023) faults.push('Plate moved without the hand or turned twice');
  }
  return { sample, report };
}

// Keep sampling as the greeting gives way to listening. Solving a palm
// before its forearm has risen used to rotate the wrist 40° in one tick.
function greeting(page: Node) {
  const { j, hands } = page.userData.motionRig as Body;
  const guard = KEEP_HANDS.find(h => h.livery === 'guard' && h.up)!;
  const [x, z] = guard.round[0].at;
  const target = new Vec3(x, guard.up! + 1.52, z);
  const point = new Vec3(), other = new Vec3(), now = new Quat(), down = new Vec3(0, -1, 0);
  const arms = [hands.L, hands.R].map(hand => ({
    hand, before: new Quat(), spot: new Vec3(), speed: 0, step: 0, bend: 0, when: '',
  }));
  let ticks = 0, tail = 0, waves = 0, aimed = 0, nearest = Infinity;
  function sample() {
    const wave = page.userData.action === 'wave', phase = Number(page.userData.phase);
    if (wave) {
      tail = 12;
      waves++;
    }
    for (const arm of arms) {
      const hand = arm.hand.vis, wrist = hand.parent!;
      hand.getWorldQuaternion(now);
      page.worldToLocal(wrist.getWorldPosition(point));
      if (tail && ticks) {
        const angle = arm.before.angleTo(now) * 180 / Math.PI;
        if (angle > arm.speed) {
          arm.speed = angle;
          arm.when = page.userData.action + '@' + phase.toFixed(3);
        }
        arm.step = Math.max(arm.step, arm.spot.distanceTo(point));
        other.copy(down).applyQuaternion(hand.quaternion).applyQuaternion(wrist.quaternion);
        arm.bend = Math.max(arm.bend, other.angleTo(down) * 180 / Math.PI);
      }
      arm.before.copy(now);
      arm.spot.copy(point);
      if (!wave || arm.hand !== hands.R) continue;
      if (phase > 0.39 && phase < 0.61) {
        const facing = point.set(0, 0, -1).applyQuaternion(now);
        const direction = other.copy(target).sub(hand.getWorldPosition(new Vec3())).normalize();
        if (facing.dot(direction) > 0.88 && arm.spot.y > 1.42) aimed++;
      }
      // Check the sleeve against the chest in its turning frame.
      const { chestW, chestD, torsoL, foreR } = j.P;
      for (let k = 0; k <= 6; k++) {
        wrist.parent!.localToWorld(point.copy(wrist.position).multiplyScalar(k / 6));
        j.chest.worldToLocal(point);
        const distance = Math.hypot(point.x / (chestW + foreR), (point.y - 0.12 * torsoL) / (0.42 * torsoL + foreR),
          point.z / (chestD + foreR));
        nearest = Math.min(nearest, (distance - 1) * (chestD + foreR));
      }
    }
    ticks++;
    if (!wave && tail) tail--;
  }
  function report(measured: string[], faults: string[]) {
    measured.push(`Gallery wave ${waves} frames, ${aimed} toward guard, sleeve ${nearest.toFixed(3)} m`);
    if (waves < 55 || aimed < waves * 0.15 || !(nearest > 0)) faults.push('Gallery signal direction or sleeve');
    for (const [i, arm] of arms.entries()) {
      measured.push(`Greeting ${i ? 'R' : 'L'} step ${(1000 * arm.step).toFixed(1)} mm, bend ${arm.bend.toFixed(1)}°, `
        + `turn ${arm.speed.toFixed(1)}° ${arm.when}`);
      if (!(arm.step < 0.07 && arm.bend < 60 && arm.speed < 24)) faults.push('Gallery greeting wrist ' + i);
    }
  }
  return { sample, report };
}

function upperService(room: Node) {
  const gallery = room.getObjectByName('keep upper floor')!;
  const page = gallery.getObjectByName('castle page')!;
  const signal = greeting(page);
  const jug = gallery.getObjectByName('gallery pitcher')!;
  const [left, right] = page.userData.pageHands;
  const head = page.getObjectByName('head pivot')!;
  let scans = 0, high = -Infinity, low = Infinity, turn = 0;
  const tips = ['left index', 'left middle', 'left thumb'].map(name => page.getObjectByName(name + ' fingertip')!);
  const last = jug.position.clone(), v = new Vec3(), foot = new Vec3();
  let lifted = 0, loose = 0, rise = 0, jump = 0, parked = 0, drop = 0, misplaced = 0;
  let contact = Infinity, when = '', wrist = 0, where = '';
  // Use the drawn foot so a taller vessel or a moved shelf can't pass just by returning the handle.
  jug.traverse(node => {
    if (!(node as Mesh).isMesh) return;
    const p = (node as Mesh).geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      jug.worldToLocal(node.localToWorld(v.set(p.getX(i), p.getY(i), p.getZ(i))));
      if (v.y < foot.y) foot.copy(v);
    }
  });
  if (foot.y > -0.11) throw Error('Missing gallery pitcher foot');
  function sample() {
    signal.sample();
    const raising = page.userData.action === 'toast';
    const phase = Number(page.userData.phase);
    if (page.userData.action === 'scan' && phase > 0.25 && phase < 0.8) {
      scans++;
      for (const hand of [left, right]) {
        page.worldToLocal(hand.vis.localToWorld(v.set(0, -0.115, -0.022)));
        high = Math.max(high, v.y);
      }
      head.updateWorldMatrix(true, false);
      const facing = v.set(0, 0, 1).transformDirection(head.matrixWorld).z;
      low = Math.min(low, facing);
      turn = Math.max(turn, facing);
    }
    const gap = jug.localToWorld(v.copy(foot)).y - SHELF.y;
    jump = Math.max(jump, jug.position.distanceTo(last));
    last.copy(jug.position);
    rise = Math.max(rise, gap);
    drop = Math.min(drop, gap);
    if (!jug.visible || jug.parent !== gallery) misplaced++;
    if (raising && gap > 0.004) {
      lifted++;
      const grip = fistOn(left, jug, 0.013);
      loose = Math.max(loose, grip.off, Math.abs(grip.along), grip.across);
      v.set(0, -1, 0).applyQuaternion(left.vis.quaternion).applyQuaternion(left.vis.parent.quaternion);
      const angle = Math.acos(Math.max(-1, Math.min(1, -v.y))) * 180 / Math.PI;
      if (wrist < angle) {
        wrist = angle;
        where = phase.toFixed(3);
      }
    } else if (!raising) {
      jug.localToWorld(v.set(0, 0, 0.1));
      if (Math.abs(gap) > 0.001 || Math.abs(v.z - SHELF.z) > 0.05 || Math.abs(v.x - SHELF.x) > 0.08) misplaced++;
      parked++;
    }
    for (const tip of tips) {
      tip.localToWorld(v.set(0, -tip.userData.length, 0));
      const distance = Math.max(Math.abs(v.x - SHELF.x) - SHELF.width / 2, Math.abs(v.z - SHELF.z) - SHELF.depth / 2,
        Math.abs(v.y - SHELF.y + 0.023) - 0.023) - tip.userData.radius;
      if (distance < contact) {
        contact = distance;
        when = page.userData.task + ' ' + phase.toFixed(3);
      }
    }
  }
  function report(measured: string[], faults: string[]) {
    signal.report(measured, faults);
    measured.push(`Service scan ${scans} frames, hands below ${high.toFixed(3)}, head sweep ${(turn
      - low).toFixed(3)}`);
    if (scans < 63 || high > 1.2 || turn
      - low < 0.38) faults.push('Gallery scan without a head turn or with hands raised');
    measured.push(`Service gallery ${lifted} held, ${parked} parked, ${misplaced} misplaced, grip ${
      loose.toFixed(4)}, rise ${rise.toFixed(3)}, step ${jump.toFixed(3)}, drop ${drop.toFixed(4)}`);
    measured.push(`Service shelf clearance ${contact.toFixed(4)} at ${when}, wrist ${wrist.toFixed(1)} at ${where}`);
    if (lifted < 32 || parked < 900 || misplaced || loose > 0.003 || rise < 0.34 || jump > 0.06 || drop < -0.003
      || contact < 0.002 || wrist > 65) faults.push('Loose, missing or clipped gallery pitcher');
  }
  return { sample, report };
}

/** Run the serving motions without the rest of the keep. */
export async function service() {
  G.scene = new World();
  G.player = { pos: { x: 0, z: 0 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castleKeep', obstacles: [],
    wall: { most: 72, clearInterior() {}, standsIn: () => true } } as unknown as typeof G.arena;
  holdHour(10);
  setRelief(keepRelief());
  await preloadHands();
  const group = new Node(), mats = castleMats(true);
  for (const [i, [x, z]] of [KEEP_PLACES.tableWest, KEEP_PLACES.tableEast].entries()) {
    const node = new Node();
    group.add(node);
    node.position.set(x, 0, z);
    hallTable(node, mats, 6.4, i ? 9 : 5);
  }
  const storey = new Node();
  storey.name = 'keep upper floor';
  group.add(storey);
  pitcherShelf(storey, mats);
  const hallDoor = new HallDoor();
  const company = new Company({ group, storey, mats, obstacles: [], hallDoor });
  for (const wait of company.seating(KEEP_HANDS.filter(person => person.livery === 'page'), [])) await wait;
  const page = group.children.find(n => n.name === 'castle page')!;
  const work = hallService(group);
  const valet = storey.getObjectByName('castle page')!;
  const pages = [page, valet].map(transitions);
  const measured: string[] = [], faults: string[] = [];
  let last = '';
  let ringing = false, finish = 0, quiet = 0;
  for (let frame = 1; frame <= 83 * 30; frame++) {
    G.time = frame / 30;
    company.update(1 / 30, G.time);
    // The bridge watch leaves halfway through a greeting. Finish this
    // arc. On the next visit the same stretch of rail has no listener.
    const { action, phase } = valet.userData;
    if (!ringing && action === 'wave' && phase >= 0.5) {
      holdHour(18);
      ringing = true;
    }
    if (ringing && action === 'wave') {
      if (phase < 0.5) faults.push('Waved to an empty post');
      finish++;
    }
    if (ringing && action === 'survey' && Math.abs(valet.position.z + 4.5) < 0.05) quiet++;
    if (page.userData.task !== last) {
      last = page.userData.task;
      if (last) measured.push(`${G.time.toFixed(2)} s  ${last}`);
    }
    work.sample();
    for (const p of pages) p.sample(G.time);
  }
  work.report(measured, faults);
  measured.push(`After six, ${finish} frames finishing a wave, ${quiet} at the empty post`);
  if (finish < 27 || finish > 31 || quiet < 56) faults.push('Missed the change of gallery watch');
  for (const p of pages) p.report(measured, faults);
  // The next visit finds a full cup. Ring curfew mid-inspection too:
  // even without a stream he has to turn the spout back before leaving.
  const cups = ['west', 'east'].map(side => group.getObjectByName(side + ' cup')!);
  for (const cup of cups) cup.position.y = SERVING_CUP.level - 0.045;
  for (const full of [false, true]) {
    holdHour(10);
    curfew(company, hallDoor, page, cups, full, work.spout, measured, faults);
  }
  return { measured, faults };
}

function curfew(company: Company, hallDoor: HallDoor, page: Node, cups: Node[], full: boolean,
  spout: Vec3, measured: string[], faults: string[]) {
  const jug = page.getObjectByName('serving pitcher')!, stream = page.getObjectByName('pouring water')!;
  const [left] = page.userData.pageHands;
  const start = new Vec3(), up = new Vec3();
  const rotation = new Quat(), before = new Quat(), lip = new Vec3(), last = new Vec3();
  const visit = full ? 'full cup' : 'fresh pour';
  let turn = 0, step = 0, returned = 0;
  let bell = false, walking = 0, hidden = 0, grip = 0, tipped = 0;
  let waited = 0, drift = 0;
  for (let f = 1; f <= 70 * 30; f++) {
    G.time += 1 / 30;
    // Step into the passage as the doors open. He must hold the jug
    // steady until there is room, even after the full closing time.
    if (bell && hallDoor.open > 0.5 && waited < 60) G.player.pos.z = 11.7;
    else G.player.pos.z = 0;
    company.update(1 / 30, G.time);
    if (!bell) {
      const { action, phase } = page.userData;
      if (!page.visible || action !== 'serve') continue;
      const checking = !stream.visible && phase >= 0.45 && phase < 0.55 &&
        cups[Number(page.position.x > 0)].position.y >= SERVING_CUP.level - 0.001;
      if (full ? !checking : !stream.visible) continue;
      bell = true;
      holdHour(22);
      start.copy(page.position);
      jug.getWorldQuaternion(before);
      jug.localToWorld(last.copy(spout));
    }
    if (!page.visible) break;
    if (G.player.pos.z > 0 && hallDoor.open === 1) {
      waited++;
      drift = Math.max(drift, Math.abs(page.position.z - HALL_STEP.at[1]));
    }
    if (!jug.visible) hidden++;
    // Measure from the bell itself. A perfect grip during the walk can
    // conceal a quarter turn of the whole pitcher on the final serving frame.
    jug.getWorldQuaternion(rotation);
    jug.localToWorld(lip.copy(spout));
    turn = Math.max(turn, before.angleTo(rotation));
    step = Math.max(step, last.distanceTo(lip));
    before.copy(rotation);
    last.copy(lip);
    if (page.userData.action === 'serve') returned = page.userData.phase;
    const hand = fistOn(left, jug, 0.013);
    grip = Math.max(grip, hand.off, Math.abs(hand.along), hand.across);
    if (page.position.distanceTo(start) < 0.12) continue;
    walking++;
    up.set(0, 1, 0).transformDirection(jug.matrixWorld);
    if (stream.visible || up.y < 0.98) tipped++;
  }
  measured.push(`Curfew ${visit} ${walking} carrying, ${hidden} hidden, ${tipped} tipped, gap ${grip.toFixed(4)} m`);
  measured.push(`Pitcher return ${returned.toFixed(3)}, turn ${(turn * 180 / Math.PI).toFixed(1)}°, lip ${
    step.toFixed(4)} m`);
  const cup = cups[Number(start.x > 0)];
  if (returned < 0.95 || turn > 0.24 || step > 0.095 || Math.abs(cup.position.y - SERVING_CUP.level) > 0.001)
    faults.push('Interrupted pitcher return during ' + visit);
  if (!bell || walking < 70 || hidden || tipped || grip > 0.009 || page.visible) faults.push('Lost pitcher at curfew');
  measured.push(`Door held ${waited} frames, drift ${drift.toFixed(4)} m`);
  if (waited !== 60 || drift > 0.002 || hallDoor.open || page.position.z < 13.99) faults.push('Hall door wait');
}
