// What moved its version since the stage last asked (src/engine/api/changes.ts), with no stage to ask: nothing is
// noted. Noted and never taken, every geometry and material a room had ever made was held there for its whole life:
// 27 MB of buffers once a crypt was built, and more with each foe that came.
import type * as Real from '../../../../engine/api/changes';

const NOTHING: ReadonlySet<object> = new Set();

export const noteChanged: typeof Real.noteChanged = () => undefined;
export const noteGlow: typeof Real.noteGlow = () => undefined;
export const takeGlows: typeof Real.takeGlows = () => NOTHING;
export const takeChanged: typeof Real.takeChanged = () => NOTHING;
