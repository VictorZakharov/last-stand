// The Trials' guardians, built whole on one rig at two sizes: the Deepstone Guardian, a massive knight of carved slate
// edged in gold with crystals out of its back, and its Stone Sentinels (../sentinel/pieces.ts), lesser and edged in
// silver. Every plate is fixed to its own joint: they're stone, and nothing in them bends.
import { Material } from '../../../../../engine/api/index.ts';
import type { Pieces } from '../../../form/pieces';
import { gear } from './gear';
import { helm } from './helm';
import { limbs } from './limbs';
import { guardianRig, type Guardian, type GuardianRig } from './rig';
import { TONES } from './tones';
import { trunk } from './trunk';

/** Guardian `kind`'s pieces on `rig`. */
export function guardianPieces(kind: Guardian, rig: GuardianRig): Pieces {
  const tones = TONES[kind];
  return { ...trunk(kind, rig, tones), ...helm(kind, rig, tones), ...limbs(kind, rig, tones), ...gear(kind, rig, tones) };
}

/** The Guardian's pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: GuardianRig = guardianRig('deepstone', new Material())): Pieces => guardianPieces('deepstone', rig);
