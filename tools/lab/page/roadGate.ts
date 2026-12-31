import { G } from '../../../src/state';
import type { Node } from './sceneApi.ts';

/** The road gate built into the village palisade. */
export function roadGate(): Node {
  const gate = G.scene.getObjectByName('Wardenhollow east gate');
  if (!gate) throw Error('No village road gate');
  return gate;
}

/** Read both movable leaves, independently of the setting that should turn them. */
export function gateOpen(): boolean {
  const leaves = roadGate().children.filter(node => node.userData.mergeWithin && node.userData.noBake);
  if (leaves.length !== 2) throw Error('Expected two gate leaves, found ' + leaves.length);
  const poses = leaves.map(({ position, rotation }) => Math.sign(position.x) * rotation.y);
  if (poses.every(angle => Math.abs(angle) < 0.001)) return false;
  if (poses.every(angle => Math.abs(angle - Math.PI / 2) < 0.001)) return true;
  throw Error('Gate leaves disagree: ' + poses.join(', '));
}
