// A visitor stays at the bar through a missed frame, then steps aside.
// Advance the body's clock throughout the wait. Freezing the whole scene
// would conceal a breathing pose that pries the handles out of the fists.
import { type Node, Vec3 } from '../../src/engine/api/index.ts';
import { fistOn } from '../../src/entities/models/hands';
import { G } from '../../src/state';
import { BayQueue } from '../../src/world/castle/bayQueue';
import type { Body } from '../../src/world/castle/folk';
import type { Porters } from '../../src/world/castle/porter';
import { HANDLE_RADIUS } from '../../src/world/castle/porterCargo';
import { startOf, unloading } from '../../src/world/castle/unload';

type Step = (dt: number, index: number, time: number, clock: number) => void;

/** Leave the clock running at each hold and check the first steps out of it too. */
export function pausedGate(group: Node, team: Porters, step: Step, hz: number, measured: string[], faults: string[]) {
  const watch = group.getObjectByName('receiving watch')!;
  const { hands } = watch.userData.motionRig as Body;
  const crank = group.getObjectByName('receiving crank')!;
  const radius = HANDLE_RADIUS / watch.scale.x;
  const at = new Vec3(), now = new Vec3();
  let samples = 0, grips = 0, missing = 0, waiting = 0, resumed = 0, drift = 0, error = 0, guard = 0;
  const dt = 1 / hz;
  for (const load of ['chest', 'sack', 'barrel', 'basket'] as const) {
    const queue = new BayQueue(), start = startOf(load), parcel = team.cargo[load];
    const mark = start + 18.4;
    // Include the previous load's closed gate in three of the jumps.
    queue.sample(start - 19, true, true);
    let previous = mark;
    for (let frame = 0; frame <= 6 * hz; frame++) {
      const held = frame <= 2 * hz;
      G.time = mark + 2 + frame / hz;
      const time = queue.sample(G.time, held, true);
      const job = unloading(8, time);
      step(frame ? dt : 0, 8, time, G.time);
      if (!frame) parcel.getWorldPosition(at);
      if (held) {
        if (time === mark) waiting++;
        drift = Math.max(drift, at.distanceTo(parcel.getWorldPosition(now)));
      } else if (Math.abs(time - previous - dt) < 1e-6) resumed++;
      const contact = fistOn(hands.L, crank, radius);
      guard = Math.max(guard, Math.hypot(contact.off, contact.along));
      const carried = team.contacts();
      const count = load === 'chest' ? 4 : 2;
      if (!parcel.visible || job.gate !== 1 || carried.length < count) missing++;
      for (const grip of carried.slice(0, count)) {
        error = Math.max(error, Math.hypot(grip.off, grip.along));
        grips++;
      }
      samples++;
      previous = time;
    }
  }
  measured.push(`Visitor held ${waiting}, resumed ${resumed}, ${grips} grips, drift ${drift.toFixed(5)} m, `
    + `hand gaps ${error.toFixed(5)} / guard ${guard.toFixed(5)} m`);
  if (missing || waiting !== 4 * (2 * hz + 1) || resumed !== 16 * hz || grips !== (6 * hz + 1) * 10 ||
      samples !== waiting + resumed || !(drift < 0.0001 && error < 0.004 && guard < 0.003)) {
    faults.push('Lost a load or crank during a visitor hold');
  }
}
