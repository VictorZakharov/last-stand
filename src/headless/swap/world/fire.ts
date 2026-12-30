// The bonfire's solid logs belong to the arena. Its light, embers and smoke
// belong to the page. Neither server schedules an emitter.
import { LitMaterial } from '../../../engine/api/index.ts';
import type * as Fire from '../../../world/fire';

export const buildFire: typeof Fire.buildFire = () => undefined;
export const emberMat: typeof Fire.emberMat = () => new LitMaterial();
