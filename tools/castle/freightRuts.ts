// Verify the actual floor the ground worker lays under the tyres, and
// clearance between the road and everyone's rounds.
import { CASTLE_FOLK, CASTLE_HANDS } from '../../src/data/castle';
import { type Node, Vec3 } from '../../src/engine/api/index.ts';
import { pressedTracks } from '../../src/world/castle/earthworks';
import { impress } from '../../src/world/castle/freightRuts';
import { isBuilt, isPaved, legAway, type Leg } from '../../src/world/castle/wardWays';

function roads() {
  const routes: Leg[] = [...CASTLE_FOLK, ...CASTLE_HANDS].filter(p => !p.up).flatMap(({ round }) =>
    round.map(({ at }, i): Leg => [at, round[(i + 1) % round.length].at]));
  return { routes };
}

/** Compare pressed centres to the actual wheel transforms in the film,
 * then replay the same soil once dry and once wet as a canary. */
export function rutCheck(hz: number, wheels: Node[]) {
  const spots = [...pressedTracks()].flat();
  const lines = roads();
  let contrast = 0, wet = 0, hard = 0, read = 0, peak = 0, apron = 0, lower = 0;
  let traffic = Infinity;
  const at = new Vec3(), sample = new Vec3();
  const previous = wheels.map(() => new Vec3());
  const samples = new Map<number, typeof spots>();
  for (const spot of spots) {
    const tick = Math.ceil(spot.t * hz);
    const batch = samples.get(tick) ?? [];
    batch.push(spot);
    samples.set(tick, batch);
    const dry = impress({ ...spot, wet: 0 }, 1);
    const damp = impress({ ...spot, wet: 1 }, 1);
    if (damp[3].light < dry[3].light && damp[1].y > dry[1].y) contrast++;
    if (spot.wet > 0.05) wet++;
    if (spot.t > 330) apron++;
    if (spot.z > 0) lower++;
    for (const point of impress(spot, 1)) {
      if (isPaved(point.x, point.z) || isBuilt(point.x, point.z)) hard++;
    }
  }
  return {
    step(tick: number) {
      for (const spot of samples.get(tick) ?? []) {
        const i = spot.side > 0 ? 0 : 1;
        wheels[i].getWorldPosition(at);
        sample.copy(previous[i]).lerp(at, spot.t * hz - tick + 1);
        peak = Math.max(peak, Math.hypot(spot.x - sample.x, spot.z - sample.z));
        read++;
      }
      for (let i = 0; i < wheels.length; i++) wheels[i].getWorldPosition(previous[i]);
      if (tick < 15 * hz || tick > 373 * hz) {
        for (const wheel of wheels) {
          wheel.getWorldPosition(at);
          for (const leg of lines.routes) traffic = Math.min(traffic, legAway(at.x, at.z, leg));
        }
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Tracks ${read} centres, ${lower} lower, ${apron} turn, ${wet} damp, ${hard} hard, `
        + `peak offset ${(peak * 1000).toFixed(2)} mm`);
      measured.push(`Lower ward rounds ${traffic.toFixed(2)} m from wheels`);
      if (read !== spots.length || !apron || peak > 0.003) faults.push('Wheel alignment');
      if (hard || !wet || contrast !== read) faults.push('Wheel marks on unsuitable ground');
      if (traffic < 1) faults.push('Gate route blocked');
    },
  };
}
