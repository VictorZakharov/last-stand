// The Thornling's colours, linear shares of its materials' white: root brown, paler where it's worn, dark in its
// furrows, moss on what faces the sky, thorns, young leaves and yellowing ones.
import type { Tone } from '../../form/bodyForm';

export const WOOD: Tone = [0.2, 0.112, 0.043];
export const PALE: Tone = [0.335, 0.205, 0.09];
export const DARK: Tone = [0.085, 0.042, 0.02];
export const INSIDE: Tone = [0.03, 0.015, 0.006];
export const TIP: Tone = [0.1, 0.052, 0.026];
export const SAP: Tone = [0.09, 0.22, 0.012];
export const MOSS: Tone = [0.035, 0.085, 0.012];
export const MOSS_TIPS: Tone[] = [[0.06, 0.15, 0.018], [0.09, 0.19, 0.022], [0.045, 0.11, 0.015]];
export const THORN: [Tone, Tone] = [[0.17, 0.085, 0.04], [0.05, 0.025, 0.015]];
export const TUSK: [Tone, Tone] = [[1.3, 0.95, 0.6], [2.4, 2.0, 1.5]];
export const LEAVES: Tone[] = [[0.18, 0.5, 0.045], [0.28, 0.66, 0.06], [0.78, 0.62, 0.06]];
