// What the engine lays over its frame, for the fight with nothing drawn: no atlas, nothing painted, no rows drawn.
import type * as Real from '../../../engine/overlay';

export const OVERLAY_ROW: typeof Real.OVERLAY_ROW = 9;
export const overlayCanStream: typeof Real.overlayCanStream = () => false;
export const overlayAtlas: typeof Real.overlayAtlas = () => false;
export const overlayFree: typeof Real.overlayFree = () => undefined;
export const overlayPaint: typeof Real.overlayPaint = () => false;
export const overlayRepack: typeof Real.overlayRepack = () => undefined;
export const overlayRows: typeof Real.overlayRows = () => undefined;
