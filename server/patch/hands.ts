// The road outlaws still curl their fingers and seat the weapon on the
// wrist. The fight needs those joints but never sculpts or skins a glove.
import { jointsOf, type buildHand as build } from '../../src/entities/models/hands';

export function buildHand(...[hand, side, , , scale, , shape]: Parameters<typeof build>) {
  return jointsOf(hand, side, scale, shape);
}
