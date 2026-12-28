// Check the short end of the bar against the guard's actual glove. The long
// end has to stay off the whole opening while the party walks through.
import { Node, Quat, Vec3 } from '../../src/engine/api/index.ts';
import { fistOn } from '../../src/entities/models/hands';
import { COURT } from '../../src/data/castlePlan';
import { bayWatch, EAST_POST } from '../../src/world/castle/bayWatch';
import type { Body } from '../../src/world/castle/folk';
import type { CastleMats } from '../../src/world/castle/mats';
import { HANDLE_RADIUS } from '../../src/world/castle/porterCargo';
import { BAY, startOf, unloading } from '../../src/world/castle/unload';

/** Sample the loaded arrival, release, empty-handed walk back, and closing stroke. */
export async function checkBayWatch(mats: CastleMats, hz: number, measured: string[], faults: string[]) {
  const group = new Node();
  const steps = bayWatch(group, mats);
  let next = steps.next();
  while (!next.done) {
    await next.value;
    next = steps.next();
  }
  const worker = group.getObjectByName('receiving watch')!;
  const arm = group.getObjectByName('receiving barrier')!;
  const grip = group.getObjectByName('receiving crank')!;
  const { hands, j } = worker.userData.motionRig as Body;
  const hand = hands.L;
  const previous = new Quat(), turn = new Quat();
  const point = new Vec3(), last = new Vec3(), end = new Vec3();
  const down = new Vec3(0, -1, 0);
  let worst = '', gap = 0, slip = 0, bend = 0, speed = 0, highest = 0, spare = Infinity;
  let seated = 0, open = 0, curl = Infinity, swinging = 0, loose = 0, free = 0;
  for (let i = 0; i <= 24 * hz; i++) {
    const t = 13 + i / hz;
    const { gate, crank } = unloading(0, startOf('chest') + t);
    next.value.update(1 / hz, t, gate, crank);
    const check = fistOn(hand, grip, HANDLE_RADIUS / worker.scale.x);
    const distance = Math.hypot(check.off, check.along);
    if (gate > 0 && crank < 1) loose++;
    if (crank === 0 && distance > 0.25) free++;
    if (crank === 1 && distance > gap) {
      gap = distance;
      worst = t.toFixed(3);
    }
    const wrist = point.copy(down).applyQuaternion(hand.vis.quaternion).angleTo(down);
    bend = Math.max(bend, wrist * 180 / Math.PI);
    if (crank === 1) curl = Math.min(curl, check.curl);
    hand.vis.getWorldQuaternion(turn);
    hand.vis.getWorldPosition(point);
    if (i > 0) {
      speed = Math.max(speed, previous.angleTo(turn) * hz * 180 / Math.PI);
      slip = Math.max(slip, point.distanceTo(last) * hz);
    }
    previous.copy(turn);
    last.copy(point);
    arm.localToWorld(end.set(2.69, -0.063, 0));
    if (gate === 0 && Math.abs(end.x - EAST_POST) < 0.002 && Math.abs(end.y - COURT - 1.067) < 0.002) seated++;
    if (gate > 0 && gate < 1) swinging++;
    if (t >= 18.45 && t <= 31.3) {
      if (gate === 1 && end.y - COURT > 2.25 && end.x <= BAY.x - 1.225) open++;
      const wristX = j.handL.getWorldPosition(point).x;
      const elbowX = j.elbowL.getWorldPosition(point).x;
      spare = Math.min(spare, BAY.x - 1.225 - 0.08 - Math.max(wristX, elbowX));
    }
    highest = Math.max(highest, j.handR.getWorldPosition(point).y - COURT);
  }
  measured.push(`Receiving watch gap ${gap.toFixed(5)} m at ${worst}, wrist ${bend.toFixed(1)}°, `
    + `speed ${slip.toFixed(2)} m/s, turn ${speed.toFixed(0)}°/s, margin ${spare.toFixed(3)} m`);
  if (loose || free < hz) faults.push('Guard failed to grip or let go of the crank');
  if (!(open >= 12.8 * hz && seated >= 5 * hz && swinging > 2.7 * hz)) faults.push('Receiving bar timing');
  if (!(gap < 0.003 && curl > 0.55 && bend < 40 && slip < 1 && speed < 400)) faults.push('Receiving crank grip');
  if (!(spare > 0 && highest < 1.12)) faults.push('Receiving watch obstructs the lane');
}
