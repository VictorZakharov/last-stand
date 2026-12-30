// The page owns the fall. Skills can still push living enemies, but fields
// acting on the fallen need neither a registry nor a per-step update here.
import type * as Real from '../../../entities/corpse';

const skip = () => undefined;
export const addField: typeof Real.addField = () => skip;
export const blastCorpses: typeof Real.blastCorpses = skip;

// Fail loudly if a future server death path tries to build a ragdoll.
export class Corpse {
  constructor() { throw Error('A server tried to animate a corpse'); }
}
