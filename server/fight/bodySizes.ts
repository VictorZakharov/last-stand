// How far each foe's body reaches, with nothing sculpted on it to read that from (bodies.ts): as the game's own
// models measured while the server was built (gameBodies.ts). No ray meets a surface here, so whatever judges a shot
// by one reads the body's circle and height.
import type * as Hulls from '../../src/entities/models/hulls';
import { measuredBody } from '../../src/headless/contacts';

export type { HullHit, Hulls, Reach } from '../../src/entities/models/hulls';

export const reachOf: typeof Hulls.reachOf = (root) => {
  const { scale, top, out, crown } = measuredBody(root.userData.model as string);
  const size = root.scale.x / scale;
  return { top: top * size, out: out * size, crown: crown * size };
};
export const readyHulls: typeof Hulls.readyHulls = () => undefined;
export const hullHit: typeof Hulls.hullHit = () => null;
export const bodyHit: typeof Hulls.bodyHit = () => null;
export const hullsOf: typeof Hulls.hullsOf = () => ({ body: null, rest: [] });
export const keepPoses: typeof Hulls.keepPoses = () => undefined;
