// The rough grass at the feet of the castle's walls and about its garden.
import { COURT } from '../../data/castlePlan';
import { piece } from '../solids';
import { Planting, type GreenMats } from './greenery';
import type { Yard } from './kit';
import { roughGround, wallFeet } from './land';

// Wall-foot grass uses instance transforms that aren't part of the static transfer.
export function* outskirts(yard: Yard, green: GreenMats): Generator<void> {
  const rough = piece(yard.group, 'rough ground');
  rough.position.y = -COURT;
  rough.userData.mergeApart = true;
  const tussocks = new Planting(145);
  yield;
  roughGround(rough, tussocks, yard.mats);
  yield;
  wallFeet(tussocks);
  yield* tussocks.steps(rough, green);
  rough.traverse((one) => { one.castShadow = false; });
}
