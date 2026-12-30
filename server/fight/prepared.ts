// No worker constructs a skeleton. Keep a root for placement,
// scale and the few measured combat points. Both servers use the same builders.
import { createKit } from '../../src/core/materials';
import { Material, Node } from '../../src/engine/api/index.ts';
import { hangCagePool } from '../../src/entities/models/rootCage';
import { NO_SIZE } from '../../src/entities/models/sculpts/bosses/rootmother/rig';
import { inOneStep } from '../../src/entities/models/steps';
import type { Model } from '../../src/types';
import type { Contacts } from '../../src/headless/contacts';

export { BRANCH_LENGTH, NO_SIZE } from '../../src/entities/models/sculpts/bosses/rootmother/rig';
export { STAKES, STAKE_LENGTH } from '../../src/entities/models/sculpts/bosses/stag/rig';

declare const __REACHES__: Record<string, Contacts>;

function build(id: string): Model {
  const { scale, height } = __REACHES__[id];
  const root = new Node(), kit = createKit();
  root.scale.setScalar(scale);
  // Thrown branches, breakable roots and stakes are separate obstacles or projectiles.
  // Only the cage needs surfaces for ray tests. The other objects need positions.
  function part() {
    const node = new Node();
    node.scale.setScalar(NO_SIZE);
    root.add(node);
    return node;
  }
  const { branches, stakes } = __REACHES__[id], data = root.userData;
  if (branches) {
    data.thrown = Array.from({ length: branches }, part);
    data.cage = hangCagePool(root, new Material());
    data.burrow = { sank: part(), rises: part(), ridge: part() };
    data.bury = { dive: 0, depth: 0 };
  }
  if (stakes) {
    data.stakes = Array.from({ length: stakes }, part);
    data.shed = { done: false };
  }
  return {
    root, kit, height,
    animate() { throw Error('Enemy animation in a fight worker'); },
    dispose() { kit.dispose(); },
  };
}

export const buildBellWarden = () => build('bellwarden');
export const buildCantor = () => build('cantor');
export const buildDeepstone = () => build('deepstone');
export const buildDummy = () => build('dummy');
export const buildGreatPod = () => build('bigpod');
export const buildSeedPod = () => build('seedpod');
export const buildSentinel = () => build('sentinel');
export const buildStag = () => build('stag');
export const buildTwinReliquary = () => build('twinreliquary');
export const buildTwinSlab = () => build('twinslab');
export const rootmotherSteps = () => inOneStep(() => build('rootmother'));
export const buildBrute = (id = 'brute') => build(id);
export const buildTreant = (id = 'barkhulk') => build(id);
export const bruteSteps = (id = 'brute') => inOneStep(() => build(id));
export const treantSteps = (id = 'barkhulk') => inOneStep(() => build(id));
export const huskSteps = () => inOneStep(() => build('husk'));
export const impSteps = () => inOneStep(() => build('imp'));
export const mossbackSteps = () => inOneStep(() => build('mossback'));
export const sporecallerSteps = () => inOneStep(() => build('sporecaller'));
export const thornlingSteps = () => inOneStep(() => build('thornling'));
export const witchSteps = () => inOneStep(() => build('witch'));
