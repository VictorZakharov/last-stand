// Motion while the hands exchange equipment for the map. All paths meet at the same lowered pose.
import type { Gear, Model } from '../types';

export type Stow = 'bow' | 'staff' | 'heavy' | 'light';

export function stowFor(gear: Gear, model: Model): Stow {
  if (gear.weapon && model.arrowHead) return 'bow';
  if (gear.weapon && gear.school) return 'staff';
  return gear.twoHanded ? 'heavy' : 'light';
}

/** Cant about the sight line in radians. The bow turns on the left, a long haft tucks on the right. */
export function cantAt(stow: Stow, left: boolean, down: number): number {
  const arc = Math.sin(Math.PI * down) ** 2;
  if (left) return stow === 'bow' ? 0.68 * arc : 0;
  if (stow === 'staff') return -0.26 * arc;
  return stow === 'heavy' ? -0.16 * arc : 0;
}

/** Speed as a function of position, so reversing midway never jumps to another pose. */
export function raiseSpeed(stow: Stow, down: number): number {
  const weight = stow === 'heavy' ? 0.81 : stow === 'staff' ? 0.88 : 1;
  const rest = Math.min(1, down / 0.28);
  return weight * (0.64 + 0.36 * rest * rest * (3 - 2 * rest));
}
