// `lab insights`'s reads of the scroll shelf's menu (#964, ui/screens/study/): its Study and Insights tabs in one
// window. From Kenneth's play: the list and the Insights "combined into one menu" at the shelf, Study first, the window
// the same size on both tabs so nothing shifts, the tabs by the keyboard and by touch. Opened by E at the shelf, it's
// read on Study as it opens, switched to Insights by 2, back by a finger's tap, and over again by the arrow keys on the
// focused tab; the window's box is read on each; on Insights a switch that's on is flipped off and on again.
import { realWait, type Lab, type Pictured } from './lab';
import { activeInsights } from '../../../src/game/insights';
import { villageObject } from '../../../src/game/village';
import { INSIGHTS } from '../../../src/data/insights';
import { G } from '../../../src/state';
import { tabPlant } from '../../../src/ui/screens/study/study';
import { switchPlant } from '../../../src/ui/screens/study/insightsTab';
import { barTapped, barsShown } from './insightsBars';

/** how far the window's box may move or change size between the tabs (css px: the browser's rounding) */
const SAME_BOX = 1;
/** frames the menu is given after an input to be drawn */
const SETTLE = 6;

const el = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;

/** The tab the menu shows: the one marked selected, and whether its panel alone is shown. */
function tabShown(): { selected: string; panelShown: boolean } {
  const selected = document.querySelector<HTMLElement>('#study .sd-tab[aria-selected="true"]')?.dataset.tab ?? 'none';
  const panel = document.querySelector<HTMLElement>(`#sd-${selected}`);
  const others = [...document.querySelectorAll<HTMLElement>('#study .sd-panel')].filter((p) => p !== panel);
  const visible = (p: HTMLElement) => {
    const style = getComputedStyle(p);
    return style.visibility !== 'hidden' && style.display !== 'none';
  };
  return { selected, panelShown: !!panel && visible(panel) && others.every((p) => !visible(p)) };
}

/** The window's box, rounded, as a line says it. */
const boxSaid = (r: DOMRect): string =>
  `${Math.round(r.width)}x${Math.round(r.height)} at ${Math.round(r.left)},${Math.round(r.top)}`;

/** Whether two boxes stand alike within `SAME_BOX`. */
const sameBox = (a: DOMRect, b: DOMRect): boolean =>
  [a.left - b.left, a.top - b.top, a.width - b.width, a.height - b.height].every((d) => Math.abs(d) <= SAME_BOX);

/** The left edges of each row's cell `selector` (one edge: the column lines up). */
function columnStarts(rows: HTMLElement[], selector: string): Set<number> {
  return new Set(rows.map((r) => Math.round(r.querySelector<HTMLElement>(selector)!.getBoundingClientRect().left)));
}

/** The tab `name`'s button as a finger taps it. */
async function tapTab(lab: Lab, name: string): Promise<void> {
  const r = el(`#sd-tab-${name}`).getBoundingClientRect();
  await lab.touchDown({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  await lab.touchUp();
  await realWait(30);
  await lab.step(SETTLE);
}

/** The Insights tab's rows: lined up, the switches still off greyed with five on, inside the window; one switch that's
 *  on flipped off and back on by clicks, each read by its own state and the Insights on. */
async function insightsTabRead(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  const rows = [...document.querySelectorAll<HTMLElement>('#sd-insights .in-foe')];
  const columns = ['.in-name', '.in-bonus', '.in-left', '.in-switch'];
  const aligned = rows.length > 0 && columns.every((sel) => columnStarts(rows, sel).size === 1);
  const greyed = rows.filter((r) => r.querySelector<HTMLButtonElement>('.in-toggle')?.disabled).length;
  lines.push(`the Insights tab: ${rows.length} rows, ${el('#sd-insights .in-count').textContent}, ${greyed} `
    + `switch(es) greyed, columns ${aligned ? 'aligned' : 'apart'}`);
  if (!aligned) problems.push("the Insights tab's columns don't line up");
  if (activeInsights().length >= INSIGHTS.mostOn && greyed < 1) problems.push('with five on, no switch is greyed');
  const onSwitch = () => document.querySelector<HTMLButtonElement>('#sd-insights .in-toggle[aria-checked="true"]');
  const first = onSwitch();
  const id = first?.closest<HTMLElement>('.in-foe')?.dataset.id;
  if (!first || !id) {
    problems.push('the Insights tab shows no switch that is on');
    return;
  }
  const switchOf = () =>
    document.querySelector<HTMLButtonElement>(`#sd-insights .in-foe[data-id="${id}"] .in-toggle`)!;
  const before = activeInsights().length;
  await lab.clickOn(first);
  await lab.step(SETTLE);
  const offState = switchOf().getAttribute('aria-checked');
  const offCount = activeInsights().length;
  await lab.clickOn(switchOf());
  await lab.step(SETTLE);
  const backState = switchOf().getAttribute('aria-checked');
  const backCount = activeInsights().length;
  lines.push(`its switch for ${id} clicked: ${offState === 'false' ? 'off' : 'still on'} (${before} on, then `
    + `${offCount}), clicked again: ${backState === 'true' ? 'on' : 'still off'} (${backCount})`);
  if (offState !== 'false' || offCount !== before - 1) {
    problems.push(`the Insights tab's switch for ${id} switched nothing off`);
  }
  if (backState !== 'true' || backCount !== before) {
    problems.push(`the Insights tab's switch for ${id} switched nothing back on`);
  }
}

/** The menu by E at the scroll shelf: Study as it opens, Insights by 2, Study by a tap, Insights by the arrow key on
 *  the focused tab, the window's box alike on each and inside the window, the Insights tab's switch flipped. The
 *  canary: the menu opened on Insights, the tab not shown taken out of the layout, a switch that switches nothing. */
export async function menuTabs(lab: Lab, lines: string[], problems: string[], canary: boolean): Promise<Pictured[]> {
  tabPlant.opensOnInsights = tabPlant.sizeFollows = switchPlant.dead = canary;
  const moments: Pictured[] = [];
  try {
    const shelf = villageObject('studyShelf')!;
    G.player.walkTo = null;
    G.player.place(G.player.pos.clone().set(shelf.stand[0], G.player.pos.y, shelf.stand[1]), -Math.PI / 2);
    await lab.step(SETTLE);
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.step(SETTLE);
    if (document.querySelector('#study')?.classList.contains('hidden')) {
      problems.push('E at the scroll shelf opened no menu');
      return moments;
    }
    const opened = tabShown();
    moments.push(await lab.screen('insights-menu-study', ['the scroll shelf\'s menu as it opens: its Study tab']));
    await lab.step(1, () => ({ keys: ['2'] }));
    await lab.step(SETTLE);
    const byKey = tabShown();
    moments.push(await lab.screen('insights-menu-insights', ['its Insights tab, by 2: six learnt, five on']));
    await insightsTabRead(lab, lines, problems);
    moments.push(...(await barsShown(lab, lines, problems, canary)));
    await tapTab(lab, 'study');
    const byTap = tabShown();
    // (read on Study by the tap and on Insights by the arrow after it, both in touch mode, the tap's: read as it
    // opened, on the wrong tab both boxes were read on Insights, and read across the tap a finger's taller tabs
    // passed for a change of size)
    const onStudy = el('#study .sd-box').getBoundingClientRect();
    moments.push(...(await barTapped(lab, lines, problems, canary)));
    el('#sd-tab-study').focus();
    await lab.press('ArrowRight');
    await lab.step(SETTLE);
    const byArrow = tabShown();
    const onInsights = el('#study .sd-box').getBoundingClientRect();
    lines.push(`the menu: opened on ${opened.selected}${opened.panelShown ? '' : ' (its panel not shown alone)'}, `
      + `2 to ${byKey.selected}, a tap to ${byTap.selected}, the arrow to ${byArrow.selected}; its window `
      + `${boxSaid(onStudy)} on Study, ${boxSaid(onInsights)} on Insights`);
    if (opened.selected !== 'study') problems.push(`the menu opened on its ${opened.selected} tab, not Study`);
    if (byKey.selected !== 'insights') problems.push('2 did not show the Insights tab');
    if (byTap.selected !== 'study') problems.push('a tap on Study did not show it');
    if (byArrow.selected !== 'insights') problems.push('the arrow key on the tabs did not move to Insights');
    if (![opened, byKey, byTap, byArrow].every((t) => t.panelShown)) problems.push("a tab's panel was not shown alone");
    if (!sameBox(onStudy, onInsights)) problems.push('the menu\'s window changes size or place between its tabs');
    const inside = (r: DOMRect) =>
      r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
    if (!inside(onStudy) || !inside(onInsights)) problems.push('the menu leaves the window');
    el('#study .sd-close').click();
    await lab.step(SETTLE);
  } finally {
    tabPlant.opensOnInsights = tabPlant.sizeFollows = switchPlant.dead = false;
  }
  return moments;
}
