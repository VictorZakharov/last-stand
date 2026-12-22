// The crowds the engine draws a kind's foes in, for the fight with nothing drawn: no foe ever joins one, and nothing
// of a body is drawn as one (models/bodyAsOne.ts, which this build swaps too).
import type * as Real from '../../../../entities/models/crowd';

export const joinCrowd: typeof Real.joinCrowd = () => false;
// eslint-disable-next-line require-yield
export const mergeAhead: typeof Real.mergeAhead = function* none() { return; };
export const leaveCrowd: typeof Real.leaveCrowd = () => undefined;
export const inCrowd: typeof Real.inCrowd = () => false;
export const crowdSlots: typeof Real.crowdSlots = () => [];
export const crowdFar: typeof Real.crowdFar = () => undefined;
