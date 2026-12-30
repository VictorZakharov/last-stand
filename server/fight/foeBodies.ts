// The foes' models for the server's build, their surface out (bodies.ts): each says its kind, which its size is
// looked up by (bodySizes.ts).
import '../../src/entities/allFoes';
import { MODEL_BUILDERS } from '../../src/entities/foeKit';
import { inOneStep } from '../../src/entities/models/steps';
import { buildPosed } from './prepared.ts';
import type * as Models from '../../src/entities/models/index';

export const MODELS: typeof Models.MODELS = MODEL_BUILDERS;
export const buildModel: typeof Models.buildModel = (id) => {
  const builder = MODELS[id];
  if (!builder) throw new Error(`the fight's server builds no model "${id}" (src/headless: a hero is a partner's copy)`);
  const model = buildPosed(id, builder);
  model.root.userData.model = id;
  return model;
};
export const modelSteps: typeof Models.modelSteps = (id) => inOneStep(() => buildModel(id));
