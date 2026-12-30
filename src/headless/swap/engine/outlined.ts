// What the engine outlines, for the fight with nothing drawn: nothing is asked for, nothing written.
import type * as Real from '../../../engine/outlined';

export type { OutlineAsked, OutlinedMesh } from '../../../engine/outlined';
export const OUTLINE_STYLES: typeof Real.OUTLINE_STYLES = 4;
export const INSTANCE_FLOATS: typeof Real.INSTANCE_FLOATS = 6;
export const beforePictures: typeof Real.beforePictures = () => undefined;
export const crowdMembers: typeof Real.crowdMembers = new Map();
export const outlineForEngine: typeof Real.outlineForEngine = () => undefined;
export const noOutlines: typeof Real.noOutlines = () => undefined;
export const outlineCrowdInstance: typeof Real.outlineCrowdInstance = () => undefined;
export const outlineCrowdInstances: typeof Real.outlineCrowdInstances = () => undefined;
export const clearCrowdOutlines: typeof Real.clearCrowdOutlines = () => undefined;
export const writeOutlined: typeof Real.writeOutlined = () => undefined;
