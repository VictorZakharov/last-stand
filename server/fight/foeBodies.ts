// Register the foe's measured attack contacts and identify its collision dimensions.
import '../../src/entities/allFoes';
import { MODEL_BUILDERS } from '../../src/entities/foeKit';
import { inOneStep } from '../../src/entities/models/steps';
import { combatBody } from '../../src/headless/contacts';
import type * as Models from '../../src/entities/models/index';

export const MODELS: typeof Models.MODELS = MODEL_BUILDERS;
export const buildModel: typeof Models.buildModel = (id) => {
  const builder = MODELS[id];
  if (!builder) throw new Error(`the fight's server builds no model "${id}" (src/headless: a hero is a partner's copy)`);
  const model = combatBody(id, builder());
  model.root.userData.model = id;
  return model;
};
export const modelSteps: typeof Models.modelSteps = (id) => inOneStep(() => buildModel(id));
