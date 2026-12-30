// The foes' models with their surface out, and how far each body reaches, as our own fight server has them
// (../fight/bodies.ts, ../fight/bodySizes.ts), and the AI heroes' own bodies (heroBodies.ts).
import '../../src/entities/allFoes';
import { MODEL_BUILDERS } from '../../src/entities/foeKit';
import { inOneStep } from '../../src/entities/models/steps';
import { combatBody } from '../../src/headless/contacts';
import type * as Models from '../../src/entities/models/index';
import { nameBody } from './freeze.ts';
import { heroBodies } from './heroBodies.ts';

export * from '../fight/bodySizes.ts';

declare const __MEASURING__: boolean;

export const MODELS: typeof Models.MODELS = Object.assign(MODEL_BUILDERS, heroBodies);
export const buildModel: typeof Models.buildModel = (id) => {
  const builder = MODELS[id];
  if (!builder) throw new Error(`Patch builds no model "${id}"`);
  const model = builder();
  model.root.userData.model = id;
  if (typeof __MEASURING__ !== 'undefined') return model;
  if (!(id in heroBodies)) combatBody(id, model);
  return nameBody(id, model);
};
export const modelSteps: typeof Models.modelSteps = (id) => inOneStep(() => buildModel(id));
