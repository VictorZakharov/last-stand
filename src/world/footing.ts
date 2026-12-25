// How high what a foot comes down on is, as it's drawn: the floor bodies walk (world/ground.ts), and over it the paving
// the village lays on it, a finger thick: stood on the floor alone, a pigeon's toes were under the cobbles.
import { groundHeight } from './ground';
import { pavedAt } from './villagePlan';

/** how far over the land the square's cobbles and the roads' are laid (m), a hair over them */
const PAVING = 0.017;

export const footing = (x: number, z: number): number => groundHeight(x, z) + (pavedAt(x, z) ? PAVING : 0);
