// The labels kept through a window's move to a coarser screen (tools/lab `labels`): painted on a phone's screen, three
// pixels a point, then shown on a desktop's, one, and the atlas packed again there at once, as a full one is. Each
// must keep a slot: packed at the desktop's size, the atlas had no room for the phone's pixels, and what found none was
// drawn blank till the rest were painted again, eight a frame (`lab decor`, on its way back from a phone's screen:
// "the label atlas is full (4096 px, 64% of it shown now...)").
import * as atlas from '../../../src/ui/overlay/atlas';
import { atlasPlant, repackNow, type Label } from '../../../src/ui/overlay/layer';
import type { Lab, Screen } from './lab';
import type { Found } from './uiKit';

const FINE: Screen = { width: 844, height: 390, ratio: 3 };
const COARSE: Screen = { width: 1920, height: 1080, ratio: 1 };
const said = (screen: Screen): string => `${screen.width}x${screen.height}@${screen.ratio}`;
/** the share of the labels that filled the fine screen's atlas kept for the coarse one's */
const KEPT = 0.6;
/** the frames watched after the atlas is packed again */
const WATCHED = 12;

/** The labels laid in by `fill` on a phone's screen carried to a desktop's: how many had no slot there, at worst (the
 *  `canary` sizes the atlas by the desktop's screen alone, and must leave some out). */
export async function keptOnCoarser(lab: Lab, fill: () => Promise<Label[]>, canary = false): Promise<Found> {
  await lab.showOn(FINE);
  await lab.step(2);
  const fillers = await fill();
  const laid = fillers.filter((label) => label.slot);
  const kept = laid.slice(0, Math.round(laid.length * KEPT));
  const keeps = new Set(kept);
  for (const label of fillers) if (!keeps.has(label)) label.remove();
  const from = atlas.atlasSide();
  await lab.showOn(COARSE);
  await lab.step(1);
  atlasPlant.sizedByRatio = canary;
  repackNow();
  const to = atlas.atlasSide();
  const blank = kept.filter((label) => !label.slot).length;
  atlasPlant.sizedByRatio = false;
  const after = await lab.step(WATCHED, undefined, () => kept.filter((label) => !label.slot).length);
  const most = Math.max(blank, ...after);
  for (const label of kept) label.remove();
  await lab.step(1);
  const lines = [`${kept.length} labels painted at ${said(FINE)} (an atlas of ${from} px), shown at ${said(COARSE)} `
    + `(${to} px): ${most} with no slot at worst`];
  const problems: string[] = [];
  if (most > 0 && !canary) problems.push(`${most} labels drawn blank as the window moved to a coarser screen`);
  if (most === 0 && canary) problems.push('the canary (the atlas sized by the screen alone) left no label out');
  if (kept.length < 100) problems.push(`only ${kept.length} labels laid in on the fine screen`);
  return { lines, problems };
}
