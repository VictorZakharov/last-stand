// Both recruits on the sand. Sweep the full blade, including both edges,
// across each shield while checking that the sword stays in its fist.
import { Quat, Vec3 } from '../../src/engine/api/index.ts';
import { fistAxisLocal } from '../../src/entities/models/hands';
import { G } from '../../src/state';
import { practiceArms } from '../../src/world/castle/acts';
import { folkSteps, type Body } from '../../src/world/castle/folk';
import { castleMats } from '../../src/world/castle/mats';
import { PRACTICE } from '../../src/world/castle/outfit';
import { Sparring } from '../../src/world/castle/spar';
import { clearance } from './blade';
import { transitions } from './transitions';

/** Sample the paired drill at the requested frame rate. */
export async function drill(hz: number) {
  const measured: string[] = [], faults: string[] = [];
  const mats = castleMats(), pair: Body[] = [];
  for (const colour of PRACTICE) {
    const steps = folkSteps('recruit', colour);
    let next = steps.next();
    while (!next.done) {
      await next.value;
      next = steps.next();
    }
    const body = next.value;
    body.root.name = 'castle recruit';
    pair.push(body);
  }
  const weapons = pair.map((body, i) => practiceArms(body, mats, !i));
  const match = new Sparring(pair, weapons);
  const tracks = pair.map(body => transitions(body.root));
  const blades = pair.map(body => body.root.getObjectByName('practice sword')!);
  const edges = [[0, 0], [-0.0255, -0.011], [-0.0255, 0.011], [0.0255, -0.011], [0.0255, 0.011]];
  const hilt = new Vec3(), base = new Vec3(), end = new Vec3();
  const contacts = new Set<string>();
  let nearest = Infinity, gap = 0, worst = '', twist = 0, bend = 0;
  const down = new Vec3(0, -1, 0), orientation = new Quat();
  const previous = pair.map(({ hands }) => hands.R.vis.quaternion.clone());
  for (let i = 1; i <= 40 * hz; i++) {
    G.time = i / hz;
    match.update(1 / hz, G.time);
    for (const [k, body] of pair.entries()) {
      tracks[k].sample(G.time);
      const { R } = body.hands, blade = blades[k], shield = weapons[1 - k].shield;
      R.vis.localToWorld(fistAxisLocal(R, 0.016, hilt));
      gap = Math.max(gap, hilt.distanceTo(blade.getWorldPosition(end)));
      for (const hand of [body.hands.L, R]) {
        const angle = end.copy(down).applyQuaternion(hand.vis.quaternion).applyQuaternion(
          hand.vis.parent!.quaternion).angleTo(down);
        bend = Math.max(bend, angle * 180 / Math.PI);
      }
      const rotation = R.vis.getWorldQuaternion(orientation);
      if (i > 1) twist = Math.max(twist, previous[k].angleTo(rotation) * hz * 180 / Math.PI);
      previous[k].copy(rotation);
      blade.localToWorld(end.set(0, 0.86, 0));
      if (end.distanceTo(shield.localToWorld(base.set(0, 0, 0.078))) < 0.06) contacts.add(body.root.userData.task);
      for (const [x, z] of edges) {
        shield.worldToLocal(blade.localToWorld(base.set(x, 0.08, z)));
        shield.worldToLocal(blade.localToWorld(end.set(x, 0.86, z)));
        const height = clearance(base, end, 0.312);
        if (height < nearest) {
          nearest = height;
          worst = body.root.userData.task + '@' + G.time.toFixed(3);
        }
      }
    }
  }
  for (const track of tracks) track.report(measured, faults);
  measured.push(`Drill ${contacts.size} hits, clearance ${nearest.toFixed(4)} at ${worst}, grip ${gap.toFixed(
    4)}, bend ${bend.toFixed(1)}, turn ${twist.toFixed(1)} deg/s`);
  if (contacts.size !== 10 || !worst || nearest < 0.015) faults.push('Missed or crossed shield');
  if (gap > 0.003 || bend > 75 || twist > 1450) faults.push('Practice sword grip');
  return { measured, faults };
}
