// A line with perfectly joined ends can still pass through a jaw or a sleeve.
import { Line3, type Node, type SkinnedMesh, Vec3 } from '../../src/engine/api/index.ts';
import { jointAt, type Donkey } from '../../src/entities/models/donkey';
import type { Body } from '../../src/world/castle/folk';

function clearance(label: string) {
  let least = Infinity, when = '';
  return {
    note(distance: number, t: number, part: string) {
      if (distance >= least) return;
      least = distance;
      when = part + ' at ' + t.toFixed(2) + 's';
    },
    report(measured: string[], faults: string[]) {
      measured.push(label + ' ' + (least * 1000).toFixed(1) + ' mm ' + when);
      if (!(least >= 0 && Number.isFinite(least))) faults.push(label);
    },
  };
}

/** Check both sides of the fist on turns and when the donkey lowers its head. */
export function leadClearance(donkey: Donkey, driver: Body, rope: Node[], end: Node, grip: Node) {
  const skin = donkey.root.getObjectByName('donkey hide') as SkinnedMesh;
  const pos = skin.geometry.attributes.position;
  const sample = new Map<number, number>();
  const chin = donkey.lead.clone().add(new Vec3(...jointAt('head')));
  const jaw: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (y < 0.85 || z < 0.54) continue;
    // Keep every vertex around the ring. One link can brush the underside
    // of the muzzle while the next still hangs well below the jaw.
    if (Math.hypot(x - chin.x, y - chin.y, z - chin.z) < 0.15) {
      jaw.push(i);
      continue;
    }
    const cell = Math.round(z * 55) * 10000 + Math.round(y * 55) * 100 + Math.round(x * 55);
    sample.set(cell, i);
  }
  const points = [...jaw, ...sample.values()];
  const { j } = driver;
  const parts = [...rope, grip, end].map(node => ({ node, line: new Line3(new Vec3(), new Vec3()) }));
  const face = clearance('Halter to face'), arm = clearance('Sleeve to face');
  const thigh = clearance('Lead to thigh'), staff = clearance('Drover to face');
  const loose = clearance('Free end to leg'), apron = clearance('Lead to coat');
  const v = new Vec3(), nearest = new Vec3(), knuckle = new Vec3();
  const fore = new Line3(new Vec3(), new Vec3()), waist = new Line3(new Vec3(), new Vec3());
  const hip = new Vec3(), knee = new Vec3();
  return {
    step(t: number, free: boolean) {
      for (const { node, line } of parts) {
        node.localToWorld(line.start.set(0, -0.5, 0));
        node.localToWorld(line.end.set(0, 0.5, 0));
      }
      j.handL.getWorldPosition(fore.start);
      j.elbowL.getWorldPosition(fore.end);
      j.hips.getWorldPosition(waist.start);
      j.chest.getWorldPosition(waist.end);
      // The grip stays on the cart while the merchant moves independently.
      (free ? driver.hands.L.f[1].j[0] : grip).getWorldPosition(knuckle);
      const pose = skin.poser();
      const highest = Math.max(...parts.map(({ line }) => Math.max(line.start.y, line.end.y))) + 0.1;
      for (const i of points) {
        pose(i, v).applyMatrix4(skin.matrixWorld);
        if (v.y <= highest) for (const { line, node } of parts) {
          if (v.y > Math.max(line.start.y, line.end.y) + 0.1 ||
            v.y < Math.min(line.start.y, line.end.y) - 0.1) continue;
          const gap = v.distanceTo(line.closestPointToPoint(v, true, nearest)) - 0.011;
          face.note(gap, t, node.name);
        }
        arm.note(v.distanceTo(knuckle) - 0.066, t, 'knuckles');
        arm.note(v.distanceTo(fore.closestPointToPoint(v, true, nearest)) - 0.058, t, 'cuff');
        staff.note(v.distanceTo(waist.closestPointToPoint(v, true, nearest)) - 0.185, t, 'waist');
      }
      for (const left of [true, false]) {
        (left ? j.thighL : j.thighR).getWorldPosition(hip);
        (left ? j.kneeL : j.kneeR).getWorldPosition(knee);
        for (let k = 0; k <= 8; k++) {
          v.lerpVectors(hip, knee, k / 8);
          for (const { line, node } of parts) {
            const gap = v.distanceTo(line.closestPointToPoint(v, true, nearest)) - 0.101;
            const test = node === end ? loose : thigh;
            test.note(gap, t, node.name);
          }
        }
      }
      for (const { line, node } of parts) for (let i = 0; i <= 8; i++) {
        v.lerpVectors(line.start, line.end, i / 8);
        apron.note(v.distanceTo(waist.closestPointToPoint(v, true, nearest)) - 0.196, t, node.name);
      }
    },
    report(measured: string[], faults: string[]) {
      for (const check of [face, arm, thigh, staff, loose, apron]) check.report(measured, faults);
    },
  };
}
