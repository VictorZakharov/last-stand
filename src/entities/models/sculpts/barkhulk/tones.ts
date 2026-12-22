// The Barkhide Hulk's colours, linear shares of its materials' white: old bark, paler and darker roots, lichen, moss from
// dark to bright, sawn wood in rings, oak leaves green and turning.
import type { Tone } from '../../form/bodyForm';

export const WOOD: Tone = [0.16, 0.104, 0.062];
export const PALE: Tone = [0.27, 0.185, 0.112];
/** its brows' boughs, weathered */
export const WORN: Tone[] = [[0.4, 0.285, 0.175], [0.29, 0.2, 0.12], [0.46, 0.34, 0.22]];
export const DARK: Tone = [0.088, 0.055, 0.032];
export const ROOTS: Tone[] = [WOOD, PALE, WOOD, DARK, PALE];
export const LICHEN: Tone = [0.24, 0.27, 0.19];
export const NAIL: Tone = [0.21, 0.125, 0.07];
export const INSIDE: Tone = [0.03, 0.017, 0.008];
export const SAWN: [Tone, Tone] = [[0.52, 0.345, 0.17], [0.27, 0.15, 0.065]];
export const MOSS: Tone = [0.075, 0.115, 0.016];
export const MOSS_TIPS: Tone[] = [[0.2, 0.28, 0.03], [0.29, 0.34, 0.045], [0.13, 0.2, 0.025]];
export const BEARD_ROOT: Tone = [0.032, 0.042, 0.009];
export const BEARD_TIPS: Tone[] = [[0.12, 0.145, 0.012], [0.19, 0.19, 0.022], [0.075, 0.1, 0.01], [0.2, 0.15, 0.04]];
export const LEAVES: Tone[] = [[0.13, 0.31, 0.045], [0.19, 0.38, 0.06], [0.56, 0.42, 0.045], [0.1, 0.24, 0.05]];
export const IVY: Tone[] = [[0.06, 0.16, 0.025], [0.1, 0.25, 0.035], [0.17, 0.32, 0.055]];
