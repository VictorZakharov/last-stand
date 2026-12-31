// The server has no HUD or viewing camera.
import type * as Text from '../../src/ui/floaters';
import type * as Layer from '../../src/ui/overlay/layer';
import type * as Glyphs from '../../src/ui/overlay/glyphs';
import type * as Meter from '../../src/ui/damageMeter';
import type * as Fade from '../../src/core/seeThrough';
import type * as Sight from '../../src/core/sight';
export { thinsByBlending } from '../../src/core/seeThroughMarks';

const skip = () => undefined;
// Preserve both offsets and the horizontal velocity in the shared random stream, without
// allocating and checkpointing a pool of labels for every hit.
export const floatText: typeof Text.floatText = () => { Math.random(); Math.random(); Math.random(); };
export const clearFloaters: typeof Text.clearFloaters = skip;
export const anchorLabel = (): Pick<Layer.Label, 'show' | 'showParts' | 'remove'> => new Label();
export const removeLabel: typeof Text.removeLabel = skip;
export const ORDER: Pick<typeof Layer.ORDER, 'bar' | 'float'> = { bar: 1, float: 3 };
export class Label implements Pick<Layer.Label, 'show' | 'showParts' | 'remove'> {
  show() {}
  showParts() {}
  remove() {}
}
export const layoutLabels: typeof Layer.layoutLabels = skip;
export const isNumericFloater: typeof Glyphs.isNumericFloater = () => true;
const empty = (): Layer.LabelParts => ({ w: 0, h: 0, quads: [] });
export const numericFloatParts: typeof Glyphs.numericFloatParts = empty;
export const labelledFloatParts: typeof Glyphs.labelledFloatParts = empty;
// (nothing is painted ahead of the first hit: none is painted at all)
export const readyDigits: typeof Glyphs.readyDigits = () => true;
export const readyLabelled: typeof Glyphs.readyLabelled = () => true;
export const FOE_BAR = {}, HERO_FOE_BAR = {}, GUARD_BAR = {}, FOE_NAME = {};
export const createBarParts = () => ({ parts: empty() });
export const updateBarShare = skip;
export const gaugeArt = skip;

// Enemy tests for the presence of a meter to decide whether a dummy can die.
export class DamageMeter implements Pick<Meter.DamageMeter, 'record' | 'update' | 'dispose'> {
  record() {}
  update() {}
  dispose() {}
}

// Only the unblended prop and foliage kinds occur in the two arenas. Preserve the actual material,
// including the side, blending and alpha test the wall uses to choose its collision surfaces.
export const seeThrough: typeof Fade.seeThrough = material => material;
export const seeThroughFade: typeof Fade.seeThroughFade = material => material;
export const seeValue = skip;
export const propFadeAt: typeof Fade.propFadeAt = () => 0;
export const inTheFog: typeof Sight.inTheFog = () => false;
