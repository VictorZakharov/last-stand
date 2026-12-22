// The Hollow Husk's colours, linear shares of its materials' white: warm old ivory, brown rags, linen, rope.
import type { Tone } from '../../form/bodyForm';
import type { BoneTones } from '../../form/bones';

export const BONE: Tone = [0.84, 0.49, 0.3];
/** a joint's end and a tooth, worn paler; the gristle at a rib's front; a crack's and a socket's dark */
export const WORN: Tone = [0.92, 0.6, 0.36];
export const GRISTLE: Tone = [0.4, 0.27, 0.15];
export const GRIME: Tone = [0.27, 0.14, 0.07];
export const DARK: Tone = [0.02, 0.012, 0.01];
export const BONES: BoneTones = { bone: BONE, end: WORN, gristle: GRISTLE };
export const TOOTH: Tone = [0.95, 0.69, 0.43];
export const LINEN: Tone = [0.56, 0.47, 0.35];
export const LINEN_EDGE: Tone = [0.27, 0.2, 0.13];
export const SHAWL: Tone = [0.155, 0.062, 0.03];
/** the yarn at its hems, paler and redder than the cloth */
export const YARN: Tone = [0.3, 0.105, 0.035];
/** a crack's inside, lit: the skull's own shade, deep */
export const CRACK: Tone = [0.085, 0.045, 0.022];
export const ROPE: Tone = [0.4, 0.26, 0.125];
/** the skin of its sockets, brown before the dark behind */
export const SOCKET: Tone = [0.095, 0.045, 0.02];
