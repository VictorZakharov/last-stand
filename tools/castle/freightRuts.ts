// Verify the actual floor the ground worker lays under the tyres, and
// clearance between the new shed, the paved ways and everyone's rounds.
import { CASTLE_FOLK, CASTLE_HANDS } from '../../src/data/castle';
import { inFrame } from '../../src/data/castlePlan';
import { type Node, Vec3 } from '../../src/engine/api/index.ts';
import { pressedTracks } from '../../src/world/castle/earthworks';
import { SHED } from '../../src/world/castle/freightRoute';
import { impress } from '../../src/world/castle/freightRuts';
import { isBuilt, isPaved, legAway, turfAt, type Leg } from '../../src/world/castle/wardWays';

function roads() {
  const routes: Leg[] = [...CASTLE_FOLK, ...CASTLE_HANDS].filter(p => !p.up).flatMap(({ round }) =>
    round.map(({ at }, i): Leg => [at, round[(i + 1) % round.length].at]));
  let distance = Infinity, paved = 0, green = 0;
  for (let i = -11; i <= 11; i++) {
    for (let j = 0; j <= 50; j++) {
      const [x, z] = inFrame(SHED, i / 10, -j / 10);
      if (isPaved(x, z)) paved++;
      if (turfAt(x, z) > 0) green++;
      for (const leg of routes) distance = Math.min(distance, legAway(x, z, leg));
    }
  }
  return { distance, paved, green, routes };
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
    if (spot.t > 350) apron++;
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
      if (tick < 13 * hz || tick > 389 * hz) {
        for (const wheel of wheels) {
          wheel.getWorldPosition(at);
          for (const leg of lines.routes) traffic = Math.min(traffic, legAway(at.x, at.z, leg));
        }
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Tracks ${read} centres, ${lower} lower, ${apron} turn, ${wet} damp, ${hard} hard, `
        + `peak offset ${(peak * 1000).toFixed(2)} mm`);
      measured.push(`Shed footprint ${lines.paved} paved, ${lines.green} grass, `
        + `rounds ${lines.distance.toFixed(2)} m from shed, ${traffic.toFixed(2)} m from wheels`);
      if (read !== spots.length || !lower || !apron || peak > 0.003) faults.push('Wheel alignment');
      if (hard || !wet || contrast !== read) faults.push('Wheel marks on unsuitable ground');
      if (lines.paved || lines.green || lines.distance < 0.8 || traffic < 1) faults.push('Shed route blocked');
    },
  };
}
