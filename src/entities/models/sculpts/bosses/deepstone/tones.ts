// The guardians' colours, linear shares of their materials' white: the Guardian's charcoal slate with a blue cast, its
// edges rubbed pale, gold; the Sentinel's green slate and silver. A stone's tone lies under its veins' map, which is
// some 0.6 of white between them.
import type { Tone } from '../../../form/bodyForm';
import type { Metal } from '../../../form/armour';
import type { Guardian } from './rig';

export interface Tones {
  /** what share of the triangles named for it each plate is given: a Sentinel stands half the Guardian's height, and
   *  several stand in a fight */
  detail: number;
  /** its plates, the lames under them, and the deep of a joint */
  slate: Tone;
  dark: Tone;
  deep: Tone;
  /** an edge knocked pale */
  worn: Tone;
  /** a swirl carved in relief: its face, its lit edge, the cut round its foot */
  swirl: Metal;
  metal: Metal;
}

export const TONES: Record<Guardian, Tones> = {
  deepstone: {
    detail: 1,
    slate: [0.108, 0.118, 0.152], dark: [0.05, 0.055, 0.073], deep: [0.018, 0.02, 0.028], worn: [0.43, 0.43, 0.45],
    swirl: { flat: [0.215, 0.225, 0.26], worn: [0.4, 0.405, 0.43], deep: [0.035, 0.038, 0.05] },
    metal: { flat: [0.56, 0.3, 0.075], worn: [0.88, 0.56, 0.2], deep: [0.16, 0.075, 0.02] },
  },
  sentinel: {
    detail: 0.7,
    slate: [0.118, 0.17, 0.156], dark: [0.056, 0.086, 0.081], deep: [0.02, 0.03, 0.03], worn: [0.42, 0.49, 0.46],
    swirl: { flat: [0.2, 0.275, 0.255], worn: [0.36, 0.45, 0.42], deep: [0.03, 0.045, 0.042] },
    metal: { flat: [0.4, 0.43, 0.44], worn: [0.72, 0.76, 0.76], deep: [0.1, 0.115, 0.12] },
  },
};

export const BLUE: { root: Tone; tip: Tone } = { root: [0.02, 0.13, 0.27], tip: [0.16, 0.52, 0.74] };
export const VIOLET: { root: Tone; tip: Tone } = { root: [0.09, 0.012, 0.25], tip: [0.4, 0.13, 0.68] };
