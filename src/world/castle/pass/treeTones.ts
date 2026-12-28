// What colour each of the pass's trees is: its crown's picture is painted light and near neutral, and its own tone tints it,
// near by and in the far woods' pictures alike.
import { Color } from '../../../engine/api/index.ts';
import type { Stood } from './planted';

const tint = new Color();

/** the colour a tree's crown is multiplied by, by its tone (0 to 1): a few of the leafy ones have begun to turn */
export const LEAF_LOOK = {
  leafy({ tone }: Pick<Stood, 'tone'>): Color {
    const turned = Math.max(0, tone - 0.86) * 4;
    return tint.setRGB(0.4 + tone * 0.24 + turned * 0.4, 0.44 + tone * 0.12 - turned * 0.04, 0.15 + tone * 0.08);
  },
  fir({ tone }: Pick<Stood, 'tone'>): Color {
    return tint.setRGB(0.72 + tone * 0.4, 0.86 + tone * 0.32, 0.82 + tone * 0.2);
  },
};
