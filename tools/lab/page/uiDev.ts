// `lab ui`'s `devPanel` state: the developer panel (F8) as the engine draws it (`src/dev/devSheet.ts`, #973), the
// page's own out of sight. The panel stands inside the window, at its left edge; every button and dropdown shown in
// it lies inside it, its words on one line and inside its box; each dropdown says its chosen option; and a click on
// the biome's dropdown where it's drawn opens the game's own list of options (`altSelectSheet.ts`), drawn by the
// engine too, under it and inside the window, which a click on an option shuts having chosen it (the page's select
// changed, its `change` heard). Its canary gives a button a label far too long for it, which must be found drawn
// past its edge, and leaves the list unopened by the click (`DEV_LIST.opens` off).
import type { Lab } from './lab';
import { boxOf } from './lab';
import { buttonRead, SPILL_SLACK } from './uiButtonRead';
import type { Found, Planted } from './uiKit';
import { drawnSeen } from '../../../src/ui/kit/press';
import { altSelectOf, closeAltSelect } from '../../../src/ui/altForms';

/** frames for the panel, or a list, to be drawn after it's asked for */
const SHOWN_FRAMES = 3;
/** the label the canary gives Reset: wider than the panel on any screen */
const LONG_LABEL = 'Reset to the loaded scene and everything else besides '.repeat(3).trim();
/** the canary's problems */
export const SPILL_CANARY: Planted = { name: 'drawn past its edge', what: 'a button\'s label too long for it' };
/** Fault in the developer panel’s open list. */
export const LIST_CANARY: Planted = { name: 'opened no list', what: 'a dropdown\'s click opening nothing' };
/** whether a dropdown's click is let open its list (the canary stops it) */
export const DEV_LIST = { opens: true };

const panel = (): HTMLElement | null => document.getElementById('dev-panel');

/** F8 pressed, as the developer mode hears it (on the window: the lab's keyboard has no F keys). */
function pressF8(): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F8', key: 'F8', bubbles: true }));
}

/** whether `inner` lies inside `outer`, to half a px */
const inside = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - 0.5
  && inner.right <= outer.right + 0.5 && inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5;

/** The panel opened by its key, as a developer opens it. */
export async function openDevPanel(lab: Lab): Promise<void> {
  if (!panel()) throw new Error('lab: ui: devPanel: no developer panel in this build');
  if (panel()!.classList.contains('hidden')) pressF8();
  await lab.step(SHOWN_FRAMES);
}

/** The panel shut by its key, and any canary's label put back. */
export async function closeDevPanel(lab: Lab): Promise<void> {
  DEV_LIST.opens = true;
  if (panel() && !panel()!.classList.contains('hidden')) pressF8();
  await lab.step(1);
}

/** The controls shown in the panel's top screenful (those the panel's scroll shows now). */
function controlsShown(within: DOMRect): HTMLElement[] {
  const all = [...panel()!.querySelectorAll<HTMLElement>('button, select')];
  return all.filter((control) => drawnSeen(control) && boxOf(control).bottom <= within.bottom + 0.5);
}

/** The panel and its controls as drawn, with `state`'s problems. */
function panelFound(state: string): Found {
  const lines: string[] = [];
  const problems: string[] = [];
  const page = panel();
  if (!page || page.classList.contains('hidden') || !drawnSeen(page)) {
    return { lines, problems: [`${state}: the developer panel isn't drawn`] };
  }
  const box = boxOf(page);
  lines.push(`  the panel: ${box.width.toFixed(0)}x${box.height.toFixed(0)} px from ${box.left.toFixed(0)}, `
    + `${box.top.toFixed(0)}`);
  if (box.left < -0.5 || box.top < -0.5 || box.right > innerWidth + 0.5 || box.bottom > innerHeight + 0.5) {
    problems.push(`${state}: the developer panel reaches past the window`);
  }
  let spilt = 0;
  const controls = controlsShown(box);
  for (const control of controls) {
    const read = buttonRead(control);
    const name = control.dataset.act ?? control.dataset.in ?? control.textContent?.trim().slice(0, 24) ?? '';
    if (!inside(read.box, box)) problems.push(`${state}: the panel's "${name}" lies outside it`);
    if (read.spill > SPILL_SLACK) {
      spilt++;
      problems.push(`${state}: the panel's "${name}" has its words drawn past its edge by ${read.spill.toFixed(0)} px`);
    }
  }
  lines.push(`  ${controls.length} controls shown, ${spilt} with words past their edge`);
  return { lines, problems };
}

/** The biome's dropdown clicked where it's drawn: its list opened under it, an option chosen by a click on it. */
async function dropdownWorks(lab: Lab, state: string): Promise<Found> {
  const select = panel()!.querySelector<HTMLSelectElement>('[data-in=rarity]')
    ?? panel()!.querySelector<HTMLSelectElement>('select')!;
  const lines: string[] = [];
  const problems: string[] = [];
  // (the gear's section opened first, if folded, so its dropdown shows)
  const details = select.closest('details');
  if (details && !details.open) {
    details.open = true;
    await lab.step(SHOWN_FRAMES);
  }
  if (!drawnSeen(select)) return { lines, problems: [`${state}: the dropdown isn't drawn`] };
  const before = select.value;
  await lab.clickOn(select);
  if (!DEV_LIST.opens) {
    closeAltSelect();
  }
  await lab.step(SHOWN_FRAMES);
  const list = document.getElementById('alt-select');
  if (!list || altSelectOf() !== select) {
    return {
      lines: ["  the dropdown's click opened no list"],
      problems: [`${state}: the dropdown's click opened no list`],
    };
  }
  const listBox = boxOf(list);
  const selectBox = boxOf(select);
  lines.push(
    `  its list: ${select.options.length} options, ${listBox.width.toFixed(0)}x${listBox.height.toFixed(0)} px ` +
      `${listBox.top >= selectBox.bottom - 0.5 ? 'under' : 'over'} it`
  );
  if (!drawnSeen(list)) problems.push(`${state}: the dropdown's list isn't drawn`);
  if (!inside(listBox, new DOMRect(0, 0, innerWidth, innerHeight)))
    problems.push(`${state}: its list reaches past the window`);
  const other = [...list.querySelectorAll<HTMLElement>('[data-option]')].find(
    option => select.options[Number(option.dataset.option)].value !== before && drawnSeen(option)
  );
  if (!other) return { lines, problems: [...problems, `${state}: no other option drawn in its list`] };
  let changed = false;
  select.addEventListener('change', () => { changed = true; }, { once: true });
  await lab.clickOn(other);
  await lab.step(SHOWN_FRAMES);
  lines.push(
    `  an option clicked: the value ${before} to ${select.value}, ${changed ? 'its change heard' : 'no change'}, ` +
      `the list ${document.getElementById('alt-select') ? 'still open' : 'shut'}`
  );
  if (select.value === before || !changed) problems.push(`${state}: a click on an option chose nothing`);
  if (document.getElementById('alt-select')) problems.push(`${state}: the list stayed open after its choice`);
  // (put back as it was)
  select.value = before;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await lab.step(1);
  return { lines, problems };
}

/** The panel checked as `state`'s; with the canary, again with a label too long for its button, and its dropdown's
 *  list left unopened. */
export async function devPanelChecked(lab: Lab, state: string, canary: boolean): Promise<Found> {
  const found = panelFound(state);
  const listed = await dropdownWorks(lab, state);
  found.lines.push(...listed.lines);
  found.problems.push(...listed.problems);
  if (!canary) return found;
  const reset = panel()!.querySelector<HTMLElement>('[data-act=reset]')!;
  const label = reset.textContent;
  reset.textContent = LONG_LABEL;
  await lab.step(SHOWN_FRAMES);
  found.problems.push(...panelFound(state).problems);
  reset.textContent = label;
  DEV_LIST.opens = false;
  found.problems.push(...(await dropdownWorks(lab, state)).problems);
  DEV_LIST.opens = true;
  await lab.step(SHOWN_FRAMES);
  return found;
}
