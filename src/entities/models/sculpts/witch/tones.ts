// The Rift Witch's colours, linear shares of its materials' white: deep purple robes, a skeleton of pale ivory, violet at
// her neck and belt.
import type { Tone } from '../../form/bodyForm';
import type { BoneTones } from '../../form/bones';

export const PLUM: Tone = [0.098, 0.017, 0.078];
export const MAGENTA: Tone = [0.128, 0.018, 0.084];
export const DEEP: Tone = [0.034, 0.012, 0.036];
export const SASH: Tone = [0.13, 0.022, 0.098];
export const BONE: Tone = [0.68, 0.5, 0.35];
/** a joint's worn end, a tooth; what's drawn on her skull (her brows, the crack, her smile's corners); the dark inside */
export const WORN: Tone = [0.8, 0.66, 0.5];
export const BONES: BoneTones = { bone: BONE, end: WORN, gristle: BONE };
export const TOOTH: Tone = [0.86, 0.74, 0.58];
export const DRAWN: Tone = [0.055, 0.022, 0.05];
export const INSIDE: Tone = [0.02, 0.006, 0.02];
export const CORD: Tone = [0.17, 0.045, 0.05];
/** her embroidery's thread, and the stitches along her seams */
export const THREAD: Tone = [0.36, 0.1, 0.62];
export const STITCH: Tone = [0.5, 0.075, 0.035];
export const VIOLET: Tone = [0.33, 0.07, 0.62];
export const HORN: [Tone, Tone] = [[0.6, 0.44, 0.31], [0.9, 0.79, 0.63]];
