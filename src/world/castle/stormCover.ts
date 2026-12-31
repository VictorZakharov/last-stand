// Keep the gate lane open. The round watches from the west jamb and Joss
// from the east. Fixed sentries stay with their doors and reliefs.
import { HERO_RADIUS } from '../../data/balance';
import { PLACES, STABLE_DEEP, type CastleSpeaker, type Livery, type Stop } from '../../data/castle';
import { byFountain, ROTUNDA } from '../../data/castleGarden';
import { GATE, inFrame } from '../../data/castlePlan';
import { wayTo } from '../walkPath';

const arch = GATE.z - GATE.deep;
const roofs: Partial<Record<CastleSpeaker | Livery, Stop>> = {
  cook: { at: inFrame(PLACES.stores, -1.36, 1.26), facing: PLACES.stores.turn, deed: 'stand', secs: Infinity },
  falconer: { at: inFrame(PLACES.mews, -0.4, 1.9), facing: PLACES.mews.turn - 0.6, deed: 'stand', secs: Infinity },
  gardener: { at: byFountain(ROTUNDA.east, 0), facing: -Math.PI / 2, deed: 'stand', secs: Infinity },
  gateSergeant: { at: [GATE.x + 1.25, arch + 0.8], facing: -2.38, deed: 'stand', secs: Infinity },
  guard: { at: [GATE.x - 1.25, arch + 0.92], facing: 2.54, deed: 'stand', secs: Infinity },
  stablehand: { at: inFrame(PLACES.stable, 4.2, STABLE_DEEP + 0.46), facing: PLACES.stable.turn - 0.47, deed: 'stand', secs: Infinity },
};

/** Walk back over the same clear ground to the interrupted leg. Never
 * substitute a straight line when the ward's pathfinder cannot reach it. */
export function shelterRoute(id: CastleSpeaker | Livery, x: number, z: number, moving: boolean) {
  const roof = roofs[id];
  if (!roof) return;
  const route = wayTo(x, z, roof.at[0], roof.at[1], HERO_RADIUS, 0);
  if (!route.found) return null;
  const turns = route.points.slice(0, -1).map((at): Stop => ({ at, facing: 0, deed: 'stand', secs: 0 }));
  const home = [...turns].reverse();
  if (moving) home.push({ at: [x, z], facing: 0, deed: 'stand', secs: 0 });
  return { out: [...turns, roof], home };
}
