// Static buildings on either side of the climbs in the ward's construction
// order. The worker and the local fallback must create the same collision ties.
import { barracks } from './barracks';
import { gatehouse, posternTower } from './gate';
import { type Raising } from './raising';
import { terrace } from './terrace';

export function* wardStone(part: 'gates' | 'quarters', inner: Raising): Generator<void> {
  if (part === 'gates') {
    gatehouse(inner);
    yield;
    posternTower(inner);
  } else {
    terrace(inner);
    yield;
    barracks(inner);
  }
  yield;
}
