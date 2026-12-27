// Static buildings on either side of the climbs in the ward's construction
// order. The worker and the local fallback must create the same collision ties.
import { GATE } from '../../data/castlePlan';
import { barracks } from './barracks';
import { gatehouse, posternTower, slide } from './gate';
import { framed } from './joinery';
import { kept, type Raising } from './raising';
import { terrace } from './terrace';

export function* wardStone(part: 'gates' | 'quarters', inner: Raising): Generator<void> {
  if (part === 'gates') {
    gatehouse(inner);
    yield;
    slide(framed(kept(inner, 'castle slide', { x: GATE.x, z: GATE.z + GATE.deep - 1.7, turn: Math.PI }), 0, 0, 0), inner.mats);
    yield;
    posternTower(inner);
  } else {
    terrace(inner);
    yield;
    barracks(inner);
  }
  yield;
}
