// The foes' models with their surface out (bodies.ts), and how far each body reaches as the game's own build
// measures it (gameBodies.ts). Nothing here can be met by a ray, so a hero's shot reads a foe's circle and height. The
// AI heroes' own bodies are heroBodies.ts.
import '../../src/entities/allFoes';
import { MODEL_BUILDERS } from '../../src/entities/foeKit';
import { inOneStep } from '../../src/entities/models/steps';
import type { HullHit, Reach } from '../../src/entities/models/hulls';
import type * as Hulls from '../../src/entities/models/hulls';
import type * as Models from '../../src/entities/models/index';
import { nameBody } from './freeze.ts';
import { heroBodies } from './heroBodies.ts';

export type { HullHit, Reach };

/** each model's reach at its own size, and the scale its root is built at */
declare const __REACHES__: Record<string, Reach & { scale: number }>;

export const MODELS: typeof Models.MODELS = Object.assign(MODEL_BUILDERS, heroBodies);
export const buildModel: typeof Models.buildModel = (id) => {
  const builder = MODELS[id];
  if (!builder) throw new Error(`Patch builds no model "${id}"`);
  const model = builder();
  model.root.userData.model = id;
  return nameBody(id, model);
};
export const modelSteps: typeof Models.modelSteps = (id) => inOneStep(() => buildModel(id));

export const reachOf: typeof Hulls.reachOf = (root) => {
  const { scale, top, out, crown } = __REACHES__[root.userData.model as string];
  const size = root.scale.x / scale;
  return { top: top * size, out: out * size, crown: crown * size };
};
export const readyHulls: typeof Hulls.readyHulls = () => undefined;
export const hullHit: typeof Hulls.hullHit = () => null;
export const keepPoses: typeof Hulls.keepPoses = () => undefined;
