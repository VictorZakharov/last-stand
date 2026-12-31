// A label kept from the world's overlays by a full atlas (tools/lab `labels`): the atlas filled with labels the size of
// a partner's name tag until a tag finds no slot, then a few of them given back (too few for the atlas to be packed
// again), and the tag must be drawn in one within a few frames. A tag that found the atlas full (a co-op fight's
// numbers) was marked painted all the same and never asked again: it wasn't drawn until its art next changed, its bar
// a step down ("name tags sometimes appear, then disappear").
import { G } from '../../../src/state';
import { Label, ORDER } from '../../../src/ui/overlay/layer';
import * as atlas from '../../../src/ui/overlay/atlas';
import { ALLY_BAR, ALLY_NAME, barArt } from '../../../src/ui/overlay/bars';
import type { Lab, Report } from './lab';
import { keptOnCoarser } from './labelsFiner';

/** the most labels laid in to fill the atlas (a 2048 px atlas holds about a thousand tags, grown once four times as
 *  many) */
const MOST_FILLERS = 8000;
/** how many are laid in a frame */
const FILLERS_A_FRAME = 500;
/** the share of the fillers given back: enough room for the tag, too little for the atlas to be packed again */
const GIVEN_BACK = 0.05;
/** the frames the tag has to be drawn in once there's room */
const DRAWN_WITHIN = 3;

/** Atlas conditions for testing world labels. */
export interface LabelsOptions {
  /** plant faults the measure must catch: no filler given back, so the tag can't be drawn, and the atlas packed again
   *  on a coarser screen at that screen's size, whatever its labels were painted at */
  canary?: boolean;
}

/** A name tag's label, as a co-op partner's is shown: placed in the middle of the screen. */
function tagLabel(name: string): Label {
  const label = new Label(ORDER.tag);
  label.show(barArt({ ...ALLY_BAR, name, nameStyle: ALLY_NAME }, 1));
  label.x = window.innerWidth / 2;
  label.y = window.innerHeight / 2;
  label.shown = true;
  return label;
}

/** the error a dev build logs as the atlas fills (src/ui/overlay/atlas.ts), which this measure fills on purpose */
const ATLAS_FULL = 'overlay: the label atlas is full';

/** Runs `fills` with the atlas's own error held back, as the fill is the measure's (said as the page's error, it
 *  failed every check's run of `labels`), any other passed on. */
async function fillingOnPurpose<T>(fills: () => Promise<T>): Promise<T> {
  const logError = console.error;
  console.error = (...args: unknown[]) => {
    if (!String(args[0]).startsWith(ATLAS_FULL)) logError(...args);
  };
  try {
    return await fills();
  } finally {
    console.error = logError;
  }
}

/** Lays in fillers until a label laid after them finds no slot; returns them, and whether the atlas filled. */
async function fillAtlas(lab: Lab): Promise<{ fillers: Label[]; full: boolean }> {
  const fillers: Label[] = [];
  while (fillers.length < MOST_FILLERS) {
    for (let i = 0; i < FILLERS_A_FRAME; i++) fillers.push(tagLabel(`Filler ${fillers.length}`));
    await lab.step(1);
    if (!fillers.some((label) => !label.slot)) continue;
    // (an atlas too small for what's shown grows once as it's next emptied, every label painted again: full only if
    // some still find no slot two frames after: the frame after a miss empties it, the next paints them)
    await lab.step(2);
    if (fillers.some((label) => !label.slot)) return { fillers, full: true };
  }
  return { fillers, full: false };
}

/** Check how world labels behave when the atlas fills. */
export async function labels(lab: Lab, options: LabelsOptions): Promise<Report> {
  const problems: string[] = [];
  const { fillers, full } = await fillingOnPurpose(() => fillAtlas(lab));
  const side = atlas.atlasSide();
  const crowdedThen = atlas.atlasCrowded();
  // (named as wide as the fillers at least: a shorter name fitted a gap at a shelf's end they were too wide for)
  const tag = tagLabel(`Partner ${fillers.length}`);
  await lab.step(1);
  const slotless = fillers.filter((label) => !label.slot).length;
  if (!full || tag.slot) problems.push(`the atlas never filled (${fillers.length} labels laid in)`);
  // (the fillers that found no slot go first: they'd take the room given back before the tag)
  for (const label of fillers.filter((filler) => !filler.slot)) label.remove();
  const placed = fillers.filter((label) => label.slot);
  const back = options.canary ? 0 : Math.max(1, Math.round(placed.length * GIVEN_BACK));
  for (const label of placed.slice(0, back)) label.remove();
  const drawnAt = (await lab.step(DRAWN_WITHIN, undefined, () => tag.slot !== null)).indexOf(true);
  for (const label of placed.slice(back)) label.remove();
  tag.remove();
  await lab.step(1);

  const ratio = G.renderer.getPixelRatio();
  const packs = crowdedThen ? ', to be packed again' : '';
  const filled = `the atlas (${side} px${packs}) filled at ratio ${ratio} by ${placed.length} tags `
    + `(${slotless} more with no slot)`;
  const drawn = drawnAt >= 0 ? `drawn ${drawnAt + 1} frames after` : `not drawn ${DRAWN_WITHIN} frames after`;
  const text = `${filled}; a tag that found it full, ${back} slots given back: ${drawn}`;
  if (drawnAt < 0 && !options.canary) {
    problems.push(`a tag that found the atlas full is ${drawn} ${back} were given back`);
  }
  if (drawnAt >= 0 && options.canary) problems.push('the canary (no slot given back) drew the tag all the same');
  const fill = async (): Promise<Label[]> => (await fillAtlas(lab)).fillers;
  const coarser = await fillingOnPurpose(() => keptOnCoarser(lab, fill, options.canary));
  return { text: [text, ...coarser.lines].join('\n'), problems: [...problems, ...coarser.problems] };
}
