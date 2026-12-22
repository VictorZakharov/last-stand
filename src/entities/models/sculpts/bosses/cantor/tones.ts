// The Ossuary Cantor's colours, linear shares of its materials' white: ivory bone, a robe of deep violet over umber, a
// grey-green mantle with teal at every edge, old gold, black iron, bronze.
import type { Tone } from '../../../form/bodyForm';
import type { BoneTones } from '../../../form/bones';

export const BONE: Tone = [0.62, 0.45, 0.28];
export const WORN: Tone = [0.74, 0.57, 0.38];
export const GRISTLE: Tone = [0.44, 0.31, 0.19];
export const BONES: BoneTones = { bone: BONE, end: WORN, gristle: GRISTLE };
export const TOOTH: Tone = [0.8, 0.65, 0.45];
/** a socket's inside, brown before the dark behind it; a crack; the dark of its mouth and its nose */
export const SOCKET: Tone = [0.05, 0.023, 0.01];
export const CRACK: Tone = [0.09, 0.05, 0.026];
export const DARK: Tone = [0.028, 0.015, 0.009];

export const ROBE: Tone = [0.046, 0.0245, 0.052];
export const ROBE_DEEP: Tone = [0.019, 0.01, 0.023];
/** a torn edge's bared thread */
export const FRAYED: Tone = [0.105, 0.07, 0.1];
export const UMBER: Tone = [0.15, 0.083, 0.041];
export const UMBER_DEEP: Tone = [0.075, 0.036, 0.017];
export const UMBER_FRAYED: Tone = [0.27, 0.13, 0.05];
export const MANTLE: Tone = [0.056, 0.07, 0.06];
export const MANTLE_DEEP: Tone = [0.024, 0.032, 0.029];
export const MANTLE_FRAYED: Tone = [0.075, 0.09, 0.076];
export const TEAL: Tone = [0.0135, 0.05, 0.043];
export const TEAL_THREAD: Tone = [0.03, 0.125, 0.105];
/** the grey cord either side of a band of teal */
export const CORD: Tone = [0.115, 0.13, 0.108];
export const GOLD: Tone = [0.5, 0.23, 0.03];
export const GOLD_DEEP: Tone = [0.2, 0.08, 0.012];
export const ROPE: Tone = [0.45, 0.3, 0.16];

export const IRON: Tone = [0.12, 0.11, 0.115];
export const IRON_WORN: Tone = [0.34, 0.32, 0.32];
export const BRONZE: Tone = [0.56, 0.27, 0.06];
export const BRONZE_DEEP: Tone = [0.2, 0.09, 0.022];
export const WAX: Tone = [0.8, 0.6, 0.34];
