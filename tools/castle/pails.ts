// Follow the carrier's hands and both pails in the isolated workshop and the ward.
import { PLACES } from '../../src/data/castle';
import { COURT, fromFrame } from '../../src/data/castlePlan';
import { type InstancedMesh, Mat4, type Mesh, type Node, Vec3 } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';
import { waterFor } from '../../src/world/castle/waterRun';
import { SPOUT, WASH } from '../../src/world/castle/pailWater';
import { pailCords } from './pailCords';

// Read the middle of a drawn ring, excluding its duplicated seam.
function streamPoint(mesh: Mesh, row: number, to: Vec3) {
  const p = mesh.geometry.attributes.position;
  to.set(0, 0, 0);
  for (let v = row * 8; v < row * 8 + 7; v++) {
    to.x += p.getX(v);
    to.y += p.getY(v);
    to.z += p.getZ(v);
  }
  return mesh.localToWorld(to.multiplyScalar(1 / 7));
}

/** Measure the water level, grips and streams on a trip to the trough. */
export function waterRound(actor: Node) {
  const circuit = waterFor(actor);
  const beam = actor.getObjectByName('yoke beam')!;
  const fists: Node[] = [], pails: Node[] = [], jets: Mesh[] = [];
  const spills: Mesh[] = [], grips: Node[] = [];
  const spray: Node[] = [], wash: Node[] = [];
  actor.traverse(n => {
    if (n.name === 'well stream spray') spray.push(n);
    if (n.name === 'bucket stream spray') wash.push(n);
    if (n.name === 'bucket stream') spills.push(n as Mesh);
    if (n.name === 'sliding grip') grips.push(n);
    if (n.name === 'yoke fist') fists.push(n);
    if (n.name === 'bucket water') pails.push(n);
    if (n.name === 'well stream') jets.push(n as Mesh);
  });
  if (!beam || fists.length !== 2 || pails.length !== 2 || jets.length !== 2 || spills.length !== 2
    || grips.length !== 2 || spray.length !== 10 || wash.length !== 10) throw Error('Incomplete yoke');
  const at = new Vec3();
  const cords = pailCords(beam, pails);
  const prints = actor.parent!.getObjectByName('wet bootprints') as InstancedMesh;
  const { j, gait } = actor.userData.motionRig as Body;
  const soles = gait.legs.measureFeet();
  const step = new Mat4(), foot = new Vec3();
  let marks = 0, washed = 0, printError = 0, seen = 0;
  let rim = 0, target = 0, low = Infinity, turn = 0, falsePour = 0;
  const reaches = [0, 0], pours = [0, 0];
  let miss = 0, poses = 0;
  const last = new Vec3(), lip = new Vec3(), centre = new Vec3();
  let source = 0, outer = 0, bail = Infinity, surface = 0, dry = 0;
  const rising = [0, 0], previous = [0.016, 0.016];
  const origins = [new Vec3(), new Vec3()];
  let drift = 0, levelError = 0;
  let droplets = 0, splashes = 0, spare = Infinity, early = 0;
  // Bound the outer corners of the coping in courtFixtures.well and the pins in stores.bucket.
  const stone = Math.hypot(0.85 + 0.4 / 2, 0.57 / 2), pail = 0.173;
  let clearance = Infinity, leaving = 0, returning = 0;
  function sample() {
    cords.sample();
    if (!prints.visible && seen) washed++;
    if (!prints.visible || prints.count < seen) seen = 0;
    while (prints.visible && seen < prints.count) {
      prints.getMatrixAt(seen, step);
      const [x, z] = [step.elements[12], step.elements[14]];
      const nearest = Math.min(...[j.ankleL, j.ankleR].map((ankle, i) => {
        ankle.localToWorld(foot.set(0, -soles[i].sole, seen % 2 ? -0.029 : 0.115));
        return Math.hypot(foot.x - x, foot.z - z);
      }));
      printError = Math.max(printError, nearest);
      marks++;
      seen++;
    }
    for (const fist of fists) {
      beam.worldToLocal(fist.getWorldPosition(at));
      miss = Math.max(miss, at.distanceTo(grips[at.x > 0 ? 1 : 0].position));
    }
    poses++;
    // A bead can start only once its own stream has arrived. Check the
    // drawn centres against the staves and the inside of the trough.
    for (const [i, bead] of spray.entries()) if (bead.visible) {
      const k = Math.floor(i / 5);
      if (!jets[k].visible || actor.userData.phase < 0.15) early++;
      pails[k].parent!.worldToLocal(bead.getWorldPosition(at));
      spare = Math.min(spare, 0.11 + 0.12 * at.y - Math.hypot(at.x, at.z) - 0.005);
      droplets++;
    }
    for (const [i, bead] of wash.entries()) if (bead.visible) {
      if (!spills[Math.floor(i / 5)].visible || actor.userData.phase < 0.333) early++;
      bead.getWorldPosition(at);
      const site = circuit?.target.site ?? WASH;
      const [x, z] = fromFrame(site, at.x, at.z);
      spare = Math.min(spare, site.half - Math.abs(x) - 0.005, site.depth - Math.abs(z) - 0.005);
      splashes++;
    }
    pails.forEach((water, i) => {
      const jet = jets[i], bucket = water.parent!;
      // Both ends of the tilted cylinder sweep past the stone, even when the root clears it.
      for (const y of [0, 0.285]) {
        bucket.localToWorld(centre.set(0, y, 0));
        const radius = Math.hypot(centre.x - PLACES.well.x, centre.z - PLACES.well.z);
        clearance = Math.min(clearance, radius - stone - pail);
      }
      if (i === 0 && actor.userData.action !== 'lift') {
        const away = actor.position.x - PLACES.well.x;
        if (away > 1.55 && away < 2.4 && Math.abs(actor.position.z - PLACES.well.z) < 0.75) {
          if (water.position.y > 0.2) leaving++;
          else returning++;
        }
      }
      if (actor.userData.action === 'lift' && jet.visible) {
        bucket.getWorldPosition(centre);
        if (!origins[i].lengthSq()) origins[i].copy(centre);
        drift = Math.max(drift, origins[i].distanceTo(centre));
        const fraction = Math.max(0, Math.min(1, (actor.userData.phase - 0.15) / 0.67));
        levelError = Math.max(levelError, Math.abs(water.position.y - 0.016 - 0.204 * fraction));
      } else origins[i].set(0, 0, 0);
      const fills = water.position.y > previous[i] + 0.0001;
      previous[i] = water.position.y;
      if (!fills) return;
      if (!jet.visible) {
        dry++;
        return;
      }
      rising[i]++;
      streamPoint(jet, 0, last);
      // The tail is already in free fall during the last part of filling.
      if (actor.userData.phase < 0.73) source = Math.max(source, last.distanceTo(lip.set(PLACES.well.x + SPOUT.x,
        COURT + SPOUT.y,
        PLACES.well.z + (i ? 1 : -1) * SPOUT.z)));
      bucket.worldToLocal(last);
      for (let row = 1; row <= 12; row++) {
        bucket.worldToLocal(streamPoint(jet, row, at));
        if (at.y <= 0.27 && last.y > 0.27) {
          lip.copy(last).lerp(at, (last.y - 0.27) / (last.y - at.y));
          outer = Math.max(outer, Math.hypot(lip.x, lip.z));
        }
        if (at.y > 0.27) bail = Math.min(bail, Math.hypot(Math.hypot(at.x, at.y - 0.285) - 0.157, at.z));
        last.copy(at);
      }
      bucket.worldToLocal(water.getWorldPosition(centre));
      surface = Math.max(surface, Math.abs(centre.y - at.y));
    });
    spills.forEach((jet, i) => {
      if (!jet.visible) return;
      const { phase, action } = actor.userData;
      const bucket = pails[i].parent!, grip = Math.abs(grips[i].position.x);
      const pins = bucket.parent!;
      if (action !== 'tip' || grip >= 0.42 || pins.rotation.x < 0.30) falsePour++;
      turn = Math.max(turn, pins.rotation.x);
      if (phase < 0.525) {
        bucket.worldToLocal(streamPoint(jet, 0, at));
        rim = Math.max(rim, at.distanceTo(lip.set(0, 0.27, 0.155)));
        pours[i]++;
      }
      if (phase >= 0.34) {
        streamPoint(jet, 12, at);
        const site = circuit?.target.site ?? WASH;
        const [x, z] = fromFrame(site, at.x, at.z);
        target = Math.max(target, Math.abs(at.y - (circuit?.target.water.position.y ?? COURT + WASH.top)));
        low = Math.min(low, site.half - Math.abs(x), site.depth - Math.abs(z));
        reaches[i]++;
      }
    });
  }
  function report(measured: string[], faults: string[]) {
    cords.report(measured, faults);
    measured.push(`Spray in pails ${droplets} and wash ${splashes}, clearance ${spare.toFixed(3)} m, early ${early}`);
    if (early || !droplets || !splashes || !(spare > 0)) faults.push('Spray crossed timber or missed impact');
    measured.push('Wet steps ' + marks / 2 + ', dried ' + washed + ', offset ' + printError.toFixed(4) + ' m');
    if (marks < 8 || !washed || printError > 0.002) faults.push('Wet footprints missed the boots or failed to dry');
    measured.push('Yoke grip ' + miss.toFixed(4) + ' over ' + poses);
    measured.push('Pail clearance ' + clearance.toFixed(3) + ' m, out ' + leaving + ', back ' + returning);
    if (!(clearance > 0.03) || !leaving || !returning) faults.push('Pails must clear the well in both directions');
    measured.push('Pail drift ' + drift.toFixed(4) + ' m, fill error ' + levelError.toFixed(4) + ' m');
    if (drift > 0.003 || levelError > 0.001 || rising[0] !== rising[1]) faults.push('Uneven fill or moving pails');
    measured.push('Yoke fills ' + rising + ' source ' + source.toFixed(3) + ' rim ' + outer.toFixed(3)
      + ' bail ' + bail.toFixed(3) + ' surface ' + surface.toFixed(3) + ' dry ' + dry);
    if (dry || rising.some(n => n < 30) || source > 0.003 || outer > 0.123 || bail < 0.03 || surface > 0.006)
      faults.push('Pail filled without water passing through its opening');
    if (!poses || !(miss < 0.012)) faults.push('Lost grip on yoke');
    measured.push('Yoke pours ' + pours + ' ends ' + reaches + ' lip gap ' + rim.toFixed(3)
      + ' landing ' + target.toFixed(3) + ' inside ' + low.toFixed(3) + ' unpulled ' + falsePour);
    if (pours.some(n => n < 12) || reaches.some(n => n < 12) || rim > 0.004 || target > 0.004 ||
        low < 0.1 || turn < 1.56 || falsePour) faults.push('Missed the trough or tipped without a pull');
  }
  return { sample, report };
}
