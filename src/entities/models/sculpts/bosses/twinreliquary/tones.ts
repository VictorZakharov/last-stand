// Reliquary's colours, linear shares of its materials' white: pale old bone, plain dark wool with a trim of warm yarn
// and blue thread, hemp rope, old bronze, a cold blue light.
import type { Tone } from '../../../form/bodyForm';
import type { BoneTones } from '../../../form/bones';

export const BONE: Tone = [0.68, 0.5, 0.345];
export const WORN: Tone = [0.79, 0.62, 0.45];
export const GRISTLE: Tone = [0.46, 0.32, 0.21];
export const BONES: BoneTones = { bone: BONE, end: WORN, gristle: GRISTLE };
export const TOOTH: Tone = [0.86, 0.71, 0.52];
/** a socket's inside, the dark of its nose and mouth, a crack */
export const SOCKET: Tone = [0.034, 0.024, 0.024];
export const DARK: Tone = [0.024, 0.016, 0.013];
export const CRACK: Tone = [0.21, 0.135, 0.085];
/** its light: its heart, its colour */
export const HOT: Tone = [0.75, 0.93, 1];
export const COLD: Tone = [0.05, 0.3, 0.85];

export const CLOTH: Tone = [0.082, 0.05, 0.039];
export const CLOTH_DEEP: Tone = [0.036, 0.021, 0.017];
/** a torn edge's bared yarn, and the cord either side of a trim, and the trim's ground */
export const YARN: Tone = [0.2, 0.112, 0.068];
export const TRIM: Tone = [0.042, 0.029, 0.031];
export const THREAD: Tone = [0.13, 0.3, 0.72];
export const ROPE: Tone = [0.4, 0.26, 0.135];

export const BRONZE: Tone = [0.25, 0.118, 0.038];
export const BRONZE_WORN: Tone = [0.5, 0.262, 0.085];
export const BRONZE_DEEP: Tone = [0.16, 0.074, 0.022];
