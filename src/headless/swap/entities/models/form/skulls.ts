// A little skull for the fight with nothing drawn: a box as high and wide, which the belt skulls' height off the floor
// is read from. No net is meshed for it, nor the simplifier needed.
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import type * as Real from '../../../../../entities/models/form/skulls';

export const LITTLE_EYE: typeof Real.LITTLE_EYE = { at: [0.0318, 0.073, 0.061], r: 0.0052 };
export const littleSkull: typeof Real.littleSkull = () => shapes.box(0.15, 0.172, 0.17).translate(0, 0.085, 0);
export const littleEyes: typeof Real.littleEyes = () => [];
