// The Ossuary Twins' colours, linear shares of their materials' white. Slab: warm ivory, worn steel, umber cloth, old
// leather and rope, grey stone. Reliquary: paler bone, plain dark wool, a blue thread, bronze.
import type { Tone } from '../../../form/bodyForm';
import type { BoneTones } from '../../../form/bones';

export const BONE: Tone = [0.74, 0.485, 0.285];
export const WORN: Tone = [0.84, 0.6, 0.375];
export const GRISTLE: Tone = [0.5, 0.32, 0.18];
export const BONES: BoneTones = { bone: BONE, end: WORN, gristle: GRISTLE };
export const TOOTH: Tone = [0.93, 0.74, 0.5];
/** a socket's inside, brown before the dark behind it; the dark of a nose and a mouth; a crack */
export const SOCKET: Tone = [0.05, 0.025, 0.013];
export const DARK: Tone = [0.026, 0.015, 0.01];
export const CRACK: Tone = [0.14, 0.078, 0.04];
/** the light in his eyes: its heart, its colour */
export const HOT: Tone = [1, 0.8, 0.42];
export const EMBER: Tone = [0.8, 0.27, 0.03];

export const STEEL: Tone = [0.225, 0.23, 0.245];
export const STEEL_WORN: Tone = [0.42, 0.42, 0.43];
export const CLOTH: Tone = [0.115, 0.062, 0.042];
export const CLOTH_DEEP: Tone = [0.05, 0.026, 0.019];
/** a torn edge's bared yarn */
export const YARN: Tone = [0.22, 0.12, 0.07];
export const LEATHER: Tone = [0.13, 0.06, 0.03];
export const LEATHER_EDGE: Tone = [0.24, 0.125, 0.065];
export const WOOD: Tone = [0.125, 0.062, 0.034];
export const ROPE: Tone = [0.4, 0.235, 0.095];
export const STONE: Tone = [0.3, 0.295, 0.29];
export const STONE_PALE: Tone = [0.42, 0.41, 0.395];
/** the inside of what's carved in it */
export const CARVED: Tone = [0.1, 0.075, 0.055];
