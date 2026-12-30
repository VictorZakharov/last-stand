// The model registry, for the fight's server: the foes' builders alone. It holds each hero as a partner's copy
// (../../../heroCopy.ts) and builds no hero's body: his models, hands and head were some 0.4 MB of every room's code.
import { combatBody } from '../../../contacts';
import { inOneStep } from '../../../../entities/models/steps';
import { MODEL_BUILDERS } from '../../../../entities/foeKit';
import '../../../../entities/allFoes';
import type * as Real from '../../../../entities/models/index';

export const MODELS: typeof Real.MODELS = MODEL_BUILDERS;

export const buildModel: typeof Real.buildModel = (id) => {
  const builder = MODELS[id];
  if (!builder) throw new Error(`the fight's server builds no model "${id}" (src/headless: a hero is a partner's copy)`);
  return combatBody(id, builder());
};

export const modelSteps: typeof Real.modelSteps = (id) => inOneStep(() => buildModel(id));
