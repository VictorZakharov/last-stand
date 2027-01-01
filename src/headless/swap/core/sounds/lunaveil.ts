// Fight servers simulate the moth but never open a listener or allocate audio.
import type * as Real from '../../../../core/sounds/lunaveil';

export const lunaveilCue: typeof Real.lunaveilCue = () => undefined;
export const lunaveilImpact: typeof Real.lunaveilImpact = () => undefined;
