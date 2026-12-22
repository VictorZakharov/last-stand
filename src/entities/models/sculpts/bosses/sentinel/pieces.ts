// The Stone Sentinel: the Deepstone Guardian's build (../deepstone/), lesser, in green slate edged in silver.
import { Material } from '../../../../../engine/api/index.ts';
import type { Pieces } from '../../../form/pieces';
import { guardianPieces } from '../deepstone/pieces';
import { guardianRig, type GuardianRig } from '../deepstone/rig';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: GuardianRig = guardianRig('sentinel', new Material())): Pieces => guardianPieces('sentinel', rig);
