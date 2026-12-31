// `lab ui --states coopColourDrop`: Play together's colour dropdown opened as a player opens it, its palette lying
// over the hero's column as a dropdown does (from play: "why color picking causes layout shift? it should be a
// dropdown": opened in the column, it pushed the portrait's picker and all under it down). Read where the engine draws
// them: the portrait's picker under it stands where it stood, the palette is drawn under the colour's button, as wide
// as it, and inside the window. Its canary lays the palette in the column again (`COLOUR_DROP.over` off).
import { boxOf, elementUnder, type Lab } from './lab';
import { closeCoopDialog, onItsPage, openCoopDialog } from './uiCoop';
import type { Found } from './uiKit';

/** what the canary's palette in the column is found as, and what it plants */
export const COLOUR_DROP_CANARY = { name: 'the colour dropdown', what: 'colour palette laid in the column' };
/** what the canary's dropdown left open by a pick is found as, and what it plants */
export const PICKED_CANARY = {
  name: 'a picked colour left the dropdown open',
  what: "dropdown folded after the pick's render",
};
/** the frames a press takes to be drawn */
const DRAWN_FRAMES = 3;
/** how far a box may move or stand past another's edge and still count as still or inside (px) */
const SLACK = 1;

/** the portrait picker's button, where it stood before the dropdown was opened (null: not read yet) */
let before: DOMRect | null = null;

/** The canary's switch, read off the sheet's module: an older tree has none. */
async function dropSwitch(): Promise<{ over: boolean } | null> {
  const sheets = import.meta.glob<{ COLOUR_DROP?: { over: boolean } }>('../../../src/ui/colourPickerSheet.ts');
  const load = Object.values(sheets)[0];
  return load ? (await load()).COLOUR_DROP ?? null : null;
}

/** The hero's page shown and its colour's dropdown opened by its button, as a player opens it. */
async function openDrop(lab: Lab): Promise<void> {
  await openCoopDialog(lab);
  // (the hero's page shown by the portrait's picker under the colour, which no dropdown holds: asked for the colour's
  // own button, `onItsPage` opens its dropdown too)
  const portrait = await onItsPage('.portrait-picker summary', lab);
  await lab.step(DRAWN_FRAMES);
  before = portrait ? boxOf(portrait) : null;
  const summary = document.querySelector<HTMLElement>('#coop details.colour-drop summary');
  if (!summary) throw new Error('coopColourDrop: no colour dropdown in the dialog');
  await lab.clickOn(summary);
  await lab.step(DRAWN_FRAMES);
}

/** The state opened: Play together with the colour's dropdown open. */
export async function openCoopColour(lab: Lab): Promise<void> {
  await openDrop(lab);
}

/** What the open dropdown shows: the palette under its button, as wide as it, in the window, nothing moved. */
function measureDrop(): Found {
  const lines: string[] = [];
  const problems: string[] = [];
  const name = COLOUR_DROP_CANARY.name;
  const drop = document.querySelector<HTMLDetailsElement>('#coop details.colour-drop');
  const list = drop?.querySelector('.cc-drop-list');
  const summary = drop?.querySelector('summary');
  const portrait = document.querySelector('#coop .portrait-picker summary');
  if (!drop?.open || !list || !summary) return { lines, problems: [`coopColourDrop: ${name} isn't open`] };
  const button = boxOf(summary);
  const palette = boxOf(list);
  const after = portrait ? boxOf(portrait) : null;
  const moved = before && after ? Math.hypot(after.x - before.x, after.y - before.y) : 0;
  lines.push(`  button ${button.width.toFixed(0)}x${button.height.toFixed(0)}, palette `
    + `${palette.width.toFixed(0)}x${palette.height.toFixed(0)} at ${(palette.top - button.bottom).toFixed(0)} px `
    + `under it, the portrait's picker moved ${moved.toFixed(1)} px`);
  if (moved > SLACK) problems.push(`coopColourDrop: ${name} moved the portrait's picker ${moved.toFixed(0)} px`);
  if (palette.top < button.bottom - SLACK) problems.push(`coopColourDrop: ${name}'s palette isn't under its button`);
  if (Math.abs(palette.width - button.width) > SLACK) {
    problems.push(`coopColourDrop: ${name}'s palette is ${palette.width.toFixed(0)} px wide, its button `
      + `${button.width.toFixed(0)}`);
  }
  if (palette.bottom > innerHeight + SLACK || palette.right > innerWidth + SLACK) {
    problems.push(`coopColourDrop: ${name}'s palette runs past the window`);
  }
  return { lines, problems };
}

/** The pick's fold switch, read off the picker's module: an older tree has none. */
async function foldSwitch(): Promise<{ first: boolean } | null> {
  const pickers = import.meta.glob<{ PICK_FOLD?: { first: boolean } }>('../../../src/ui/colourPicker.ts');
  const load = Object.values(pickers)[0];
  return load ? (await load()).PICK_FOLD ?? null : null;
}

/** A colour the hero doesn't wear picked from the open palette by a click: the dropdown must fold, its palette
 *  gone from where it was drawn (from play: it stayed open, and on a phone stood over Create room's page, taking
 *  its presses). Returns its line and problems. */
async function foldsAsPicked(lab: Lab): Promise<Found> {
  const list = document.querySelector('#coop details.colour-drop .cc-drop-list');
  const swatch = document.querySelector<HTMLElement>('#coop details.colour-drop .cc-swatch:not(.on)');
  if (!list || !swatch)
    return { lines: [], problems: [`coopColourDrop: no colour to pick in ${COLOUR_DROP_CANARY.name}`] };
  const palette = boxOf(list);
  await lab.clickOn(swatch);
  await lab.step(DRAWN_FRAMES);
  const open = !!document.querySelector<HTMLDetailsElement>('#coop details.colour-drop')?.open;
  const under = elementUnder(palette.left + palette.width / 2, palette.top + palette.height / 2);
  const drawn = !!under?.closest('.cc-drop-list');
  const lines = [
    `  a colour picked: the dropdown ${open ? 'open' : 'folded'}, its palette ${drawn ? 'drawn' : 'gone'}`,
  ];
  const problems = open || drawn ? [`coopColourDrop: ${PICKED_CANARY.name}`] : [];
  return { lines, problems };
}

/** The dropdown checked, and with `canary` checked again with its palette laid in the column. */
export async function coopColourShown(canary: boolean, lab: Lab): Promise<Found> {
  const found = measureDrop();
  const picked = await foldsAsPicked(lab);
  found.lines.push(...picked.lines);
  found.problems.push(...picked.problems);
  if (!canary) return found;
  const drop = await dropSwitch();
  const fold = await foldSwitch();
  if (fold) {
    closeCoopDialog();
    await lab.step(DRAWN_FRAMES);
    fold.first = false;
    await openDrop(lab);
    found.problems.push(...(await foldsAsPicked(lab)).problems);
    fold.first = true;
  }
  if (!drop) return found;
  closeCoopDialog();
  await lab.step(DRAWN_FRAMES);
  drop.over = false;
  await openDrop(lab);
  const planted = measureDrop();
  drop.over = true;
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}

export { closeCoopDialog as closeCoopColour };
