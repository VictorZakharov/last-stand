// Crossbow attacks still run on the server, where no sound is played.
import type * as Real from '../../../../core/sounds/crossbow';

export const crossbowSounds = new Proxy({}, { get: () => () => undefined }) as typeof Real.crossbowSounds;
