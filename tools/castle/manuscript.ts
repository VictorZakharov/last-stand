import { supperSpot } from '../../src/data/castleHours';
import { KEEP_FOLK, KEEP_PLACES } from '../../src/data/castleKeep';
import { Node, Vec3, type Mesh } from '../../src/engine/api/index.ts';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import type { Body } from '../../src/world/castle/folk';
import { muniments } from '../../src/world/castle/keepRooms';
import { castleMats } from '../../src/world/castle/mats';
import { castleTalk } from '../../src/world/castle/talking';
import { ledger } from './ledger';
import { writingGrip } from './quill';
import { transitions } from './transitions';

/** One round in the archive, pausing the pen, page and volume for visitors. */
export async function manuscript(hz: number) {
  const group = new Node(), storey = new Node();
  group.add(storey);
  const yard = { group, storey, mats: castleMats(true), obstacles: [], updaters: [] };
  for (const step of muniments(yard)) void step;
  const company = new Company(yard);
  for (const wait of company.seating([], KEEP_FOLK.filter(p => p.id === 'chronicler'))) await wait;
  const clerk = group.getObjectByName('castle chronicler')!;
  const pen = clerk.getObjectByName('writing quill')!;
  const work = ledger(clerk, pen, group.getObjectByName('riders register')!,
    group.getObjectByName('riders volume') as Mesh, group.getObjectByName('ledger ink') as Mesh);
  const movement = transitions(clerk);
  const measured: string[] = [], faults: string[] = [];
  const interruptions = new Set([
    'write', 'dip', 'read', 'trace', 'smooth', 'turnPage', 'measure', 'shelve', 'inspect',
  ]);
  const eye = new Vec3(), nib = new Vec3(), hand = new Vec3(), point = new Vec3();
  const index = clerk.getObjectByName('left index fingertip')!;
  const wrist = clerk.getObjectByName('left wrist')!, previousWrist = new Vec3();
  let slide = 0;
  let frames = 0, max = 0, when = '', lost = 0, stops = 0, idle = 0, reach = 0, at = '';
  function tick() {
    G.time = ++frames / hz;
    company.update(1 / hz, G.time);
    clerk.worldToLocal(wrist.getWorldPosition(point));
    const { action, phase } = clerk.userData;
    const step = previousWrist.distanceTo(point);
    if (action === 'smooth' || action === 'trace') slide = Math.max(slide, step);
    if ((action === 'measure' || action === 'shelve') && step > reach) {
      reach = step;
      at = action + '@' + phase.toFixed(3);
    }
    previousWrist.copy(point);
    movement.sample(G.time);
    work.sample();
  }
  // Continue through the next approach to the desk after the bookcase.
  for (let frame = 0; frame < 70 * hz; frame++) {
    tick();
    const { action, phase } = clerk.userData;
    if (phase < 0.41 || !interruptions.delete(action)) continue;
    pen.localToWorld(nib.set(0, 0.16, 0));
    index.getWorldPosition(hand);
    clerk.localToWorld(eye.set(-1.3, 1.65, 1.2));
    const previous = castleTalk.with, camera = G.talkEye;
    try {
      castleTalk.with = 'chronicler';
      G.talkEye = eye;
      stops++;
      for (let n = 0; n < Math.round(hz * 0.7); n++) {
        tick();
        if (clerk.userData.action !== action || clerk.userData.phase !== phase) lost++;
        const left = index.getWorldPosition(point).distanceTo(hand);
        // The free hand continues to sway while the pen is held up to the window.
        if (action === 'inspect') idle = Math.max(idle, left);
        const motion = Math.max(pen.localToWorld(point.set(0, 0.16, 0)).distanceTo(nib),
          action === 'inspect' ? 0 : left);
        if (motion > max) {
          max = motion;
          when = action;
        }
      }
    } finally {
      castleTalk.with = previous;
      G.talkEye = camera;
    }
  }
  measured.push(`Archive talks ${stops}, lost ${lost} frames, drift ${max.toFixed(4)} m ${when}`);
  measured.push(`Resting arm ${idle.toFixed(4)} m, shelf step ${reach.toFixed(4)} m ${at}`);
  measured.push(`Reading hand step ${slide.toFixed(4)} m`);
  if (slide * hz > 0.45) faults.push('Abrupt reach across a line');
  if (lost || max > 0.02 || idle > 0.04 || interruptions.size) faults.push('Interrupted manuscript work');
  if (reach * hz > 2.85) faults.push('Abrupt reach for volume');
  work.report(measured, faults, hz);
  movement.report(measured, faults, hz);
  // Keep the actual furniture in the walk grid. Without it a shortcut
  // straight to supper carries the free arm through the desk corner.
  G.arena = { place: 'studio', room: 'castleKeep', obstacles: yard.obstacles,
    wall: { most: 20, clearInterior() {}, standsIn: () => true } } as unknown as typeof G.arena;
  G.player.pos.z = -10;
  for (const stop of ['write', 'measure']) penBreak(company, clerk, pen, stop, hz, measured, faults);
  return { measured, faults };
}

/** Interrupt one line and one pull at the shelf. Hold the same pen through
 * the handover into the inkwell and the first line of the new shift. */
function penBreak(company: Company, clerk: Node, pen: Node, stop: string, hz: number,
  measured: string[], faults: string[]) {
  const supper = stop === 'write';
  const [x, z] = KEEP_PLACES.desk;
  const [sx, sz] = supperSpot('chronicler')!;
  const hand = pen.parent;
  const wrist = clerk.getObjectByName('right wrist')!;
  const fingers = (clerk.userData.motionRig as Body).hands.R;
  const skin = fingers.bareSkin!;
  const grip = writingGrip(clerk, pen);
  const nib = new Vec3(), plume = new Vec3(), last = new Vec3(), lip = new Vec3();
  const elbow = new Vec3(), base = new Vec3(), offsetToArm = new Vec3();
  let called = 0, away = 0, down = 0, up = 0, parked = 0, missing = 0;
  let low = Infinity, high = 0, offset = 0, jump = 0, free = 0;
  let speed = 0, clearance = Infinity, peak = '', nearest = '';
  let table = Infinity, rim = Infinity, when = '', closest = '';
  let held = true, returned = false;
  for (let frame = 1; frame < hz * 130; frame++) {
    G.time += 1 / hz;
    company.update(1 / hz, G.time);
    const { action, phase } = clerk.userData;
    if (!called && action === stop && phase > 0.4) {
      called = frame;
      holdHour(supper ? 19 : 23.5);
    }
    if (!called) continue;
    const carrying = pen.parent === hand;
    grip.sample(carrying || held);
    pen.localToWorld(plume.set(0.052, -0.27, 0));
    pen.localToWorld(nib.set(0, 0.16, 0));
    wrist.getWorldPosition(base);
    if (frame > called && plume.distanceTo(last) * hz > speed) {
      speed = plume.distanceTo(last) * hz;
      peak = (frame / hz).toFixed(2);
    }
    if (clerk.visible && Math.abs(clerk.position.x - x) < 0.5) {
      if (!action) {
        fingers.vis.updateWorldMatrix(true, true);
        const pose = skin.poser();
        for (let k = 0; k < skin.geometry.attributes.position.count; k++) {
          pose(k, lip).applyMatrix4(skin.matrixWorld);
          const edge = Math.max(lip.y - 0.89, Math.abs(lip.z - z) - 0.475, Math.abs(lip.x - x) - 1);
          if (edge < table) {
            table = edge;
            closest = (frame / hz).toFixed(3) + ' at ' + lip.toArray().map(n => n.toFixed(3)).join(',');
          }
          const radius = Math.hypot(lip.x - x - 0.37, lip.z - z - 0.29);
          const metal = Math.hypot(radius - 0.035, lip.y - 0.966) - 0.006;
          const ceramic = Math.max(lip.y - 0.969, radius - 0.039 - Math.max(0, 0.949 - lip.y) * 0.5);
          const gap = Math.min(metal, ceramic);
          if (gap < rim) {
            rim = gap;
            when = (frame / hz).toFixed(2);
          }
        }
      }
      wrist.parent!.getWorldPosition(elbow).sub(base);
      for (const t of [0.14, 0.2, 0.27]) {
        pen.localToWorld(offsetToArm.set(t === 0.14 ? 0.012 : t === 0.2 ? 0.028 : 0.052, -t, 0)).sub(base);
        const along = Math.min(1, Math.max(0, offsetToArm.dot(elbow) / elbow.lengthSq()));
        const distance = offsetToArm.addScaledVector(elbow, -along).length();
        if (distance < clearance) {
          clearance = distance;
          nearest = (frame / hz).toFixed(2);
        }
      }
    }
    if (!pen.visible || !pen.parent || carrying && !clerk.visible) missing++;
    if (!carrying) {
      parked++;
      if (base.distanceTo(nib) > 1) free++;
      offset = Math.max(offset, Math.abs(nib.y - 0.939));
      // Measure where the shaft meets the inner edge of the bronze lip.
      lip.set(0, 1, 0).transformDirection(pen.matrixWorld);
      lip.multiplyScalar((0.968 - nib.y) / lip.y).add(nib);
      const radius = Math.hypot(lip.x - x - 0.37, lip.z - z - 0.29);
      low = Math.min(low, radius);
      high = Math.max(high, radius);
    }
    if (held !== carrying) {
      if (carrying) up++;
      else down++;
      jump = Math.max(jump, plume.distanceTo(last));
    }
    held = carrying;
    last.copy(plume);
    if (!away && (supper ? Math.hypot(clerk.position.x - sx, clerk.position.z - sz) < 0.01 : !clerk.visible)) {
      away = frame;
    }
    if (away && frame === away + hz) holdHour(supper ? 19.5 : 8);
    if (away && up && action === 'write' && phase > 0.15) {
      returned = true;
      break;
    }
  }
  grip.report(measured, faults);
  measured.push(`Quill at desk peak ${speed.toFixed(3)} m/s at ${peak}, sleeve ${clearance.toFixed(4)} at ${nearest}`);
  measured.push(`Right hand to desk ${table.toFixed(4)} m ${closest}, to inkstand ${rim.toFixed(4)} at ${when}`);
  if (!(table > 0.001 && rim > 0.001)) faults.push('Writing fingers through the desk or inkstand');
  if (speed > 1.65 || clearance < 0.077) faults.push('Abrupt quill turn or plume through sleeve');
  measured.push(`Archive ${stop} away ${away} resumed ${returned}, down/up ${down}/${up}, hidden ${missing}, `
    + `parked ${parked}, free ${free}, switch ${jump.toFixed(4)}, bottom ${offset.toFixed(4)} m, `
    + `rim ${low.toFixed(4)} to ${high.toFixed(4)} m`);
  if (!returned || up !== 1 || down !== 1 || missing || jump > 0.006 || free < hz || offset > 0.001
    || low < 0.022 || high > 0.026) faults.push('Lost quill on shift change from ' + stop);
}
