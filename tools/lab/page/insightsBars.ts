// `lab insights`'s reads of an Insight's budget bar (#964, ui/screens/study/budgetBar.ts): from Kenneth, "a
// slider/bar showing how much of the Insight is left. No numbers on the bar itself", and its figure "only on hover"
// ("1,240 / 3,000 damage used"), a touch path on phones. On the Insights tab three Insights are set full, half used
// and nearly gone: each bar's fill as drawn is its share left, no digit is on any bar, every bar is one size, and the
// mouse over the half one shows its figure in the tooltip, gone again as it leaves. On the Study tab by touch, a tap
// on a bar shows the figure and picks no row. Pictured: the three bars, and the tooltip over the half one.
import { type Lab, type Pictured } from './lab';
import { INSIGHT_DEFS } from '../../../src/data/insights';
import { known } from '../../../src/game/insights';
import { renderInsights } from '../../../src/ui/screens/study/insightsTab';
import { input } from '../../../src/core/input';
import { barPlant } from '../../../src/ui/screens/study/budgetBar';
import type { EnemyId } from '../../../src/data/enemies';

/** the three bars set and pictured: the share of each budget used */
const SHARES: readonly { id: EnemyId; used: number; said: string }[] = [
  { id: 'imp', used: 0, said: 'full' },
  { id: 'husk', used: 0.5, said: 'half used' },
  { id: 'witch', used: 0.94, said: 'nearly gone' },
];
/** how far a fill as drawn may stand from its share (of the bar's width: its border's pixels) */
const FILL_SLACK = 0.03;
/** frames given after an input to be drawn */
const SETTLE = 6;
/** the shortest side a phone's screen has at most (css px: the game's `PHONE_SCREEN`) */
const PHONE_SCREEN = 600;

/** A page point at the middle of `node`'s box. */
function middleOf(node: Element): { x: number; y: number } {
  const r = node.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** The tooltip's words while it shows (none: hidden). */
function tooltipSaid(): string | null {
  const tip = document.getElementById('study-tip');
  if (!tip || tip.classList.contains('hidden') || getComputedStyle(tip).display === 'none') return null;
  return tip.textContent?.trim() ?? '';
}

/** the least a tooltip's card covers what's under it (its background's alpha) */
const CARD_LEAST = 0.9;

/** What keeps the tooltip shown from being read: off the window, or its words on no card. None when it reads. */
function tipFault(): string | null {
  const card = document.getElementById('study-tip');
  if (!card) return 'no card in it';
  const box = card.getBoundingClientRect();
  if (box.width < 1 || box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    return `its box ${Math.round(box.left)},${Math.round(box.top)} to ${Math.round(box.right)},`
      + `${Math.round(box.bottom)} not within the window`;
  }
  const alpha = Number(getComputedStyle(card).backgroundColor.match(/[\d.]+(?=\))/)?.[0] ?? 1);
  const coloured = getComputedStyle(card).backgroundColor !== 'rgba(0, 0, 0, 0)';
  if (!coloured || alpha < CARD_LEAST) return 'its words on no card, over whatever lies under them';
  return null;
}

/** The figure the tooltip should say for `id`, as a player reads it. */
function figureFor(id: EnemyId): string {
  const budget = INSIGHT_DEFS[id]!.budget;
  const used = Math.round(Math.min(budget, known(id)!.used));
  return `${used.toLocaleString('en')} / ${budget.toLocaleString('en')} damage used`;
}

/** The bar of `id` in the panel `panel`. */
const barOf = (panel: string, id: EnemyId): HTMLElement | null =>
  document.querySelector<HTMLElement>(`${panel} .ib-bar[data-id="${id}"]`);

/** Each bar's fill as drawn against its share left, its words and its size. */
function barsRead(lines: string[], problems: string[]): void {
  const sizes = new Set<string>();
  const said: string[] = [];
  for (const { id, used, said: what } of SHARES) {
    const bar = barOf('#sd-insights', id);
    if (!bar) {
      problems.push(`the Insights tab shows no bar for ${id}`);
      continue;
    }
    const box = bar.getBoundingClientRect();
    const fill = bar.querySelector<HTMLElement>('.ib-fill')!.getBoundingClientRect();
    // (the fill lies inside the bar's border; the box is zoomed by the UI's scale, which its client width isn't)
    const inside = bar.offsetWidth > 0 ? box.width * (bar.clientWidth / bar.offsetWidth) : 0;
    const drawn = inside > 0 ? fill.width / inside : 0;
    sizes.add(`${Math.round(box.width)}x${Math.round(box.height)}`);
    said.push(`${id} ${what} ${drawn.toFixed(2)} drawn`);
    if (Math.abs(drawn - (1 - used)) > FILL_SLACK) {
      problems.push(`${id}'s bar, ${what}, is drawn ${drawn.toFixed(2)} full, not ${(1 - used).toFixed(2)}`);
    }
    if (/\d/.test(bar.textContent ?? '')) problems.push(`${id}'s bar has a figure on it: "${bar.textContent}"`);
  }
  lines.push(`the bars: ${said.join(', ')}; ${sizes.size} size(s) (${[...sizes].join(', ')})`);
  if (sizes.size > 1) problems.push('the bars are not one size: the column moves as one drains');
}

/** The mouse over the half-used bar: its figure in the tooltip, gone as it leaves. */
async function hoverRead(lab: Lab, lines: string[], problems: string[], moments: Pictured[]): Promise<void> {
  const half = SHARES[1].id;
  const bar = barOf('#sd-insights', half);
  if (!bar) return;
  // (a phone's screen has no mouse: its figure is the tap's, read on the Study tab; the mouse's is a desktop's. Told
  // by the screen's short side, as the game tells a phone (`ui/landscape.ts`): the lab's headless desktop says
  // `(hover: none)`, and has touch points once a finger has been sent)
  if (Math.min(screen.width, screen.height) <= PHONE_SCREEN) {
    lines.push('hovered: none to read, a phone\'s screen has no mouse (its figure by a tap)');
    return;
  }
  // (a mouse's move first: on a touch screen the page is in touch mode, which its first move ends)
  await lab.mouseTo(middleOf(document.querySelector('#sd-insights .in-count')!));
  await lab.step(SETTLE);
  const before = tooltipSaid();
  if (input.touchMode) problems.push('the mouse moved and the page stayed in touch mode: no hover to read');
  await lab.mouseTo(middleOf(bar));
  await lab.step(SETTLE);
  const over = tooltipSaid();
  const overFault = over ? tipFault() : null;
  if (overFault) problems.push(`over ${half}'s bar the figure can't be read: ${overFault}`);
  moments.push(await lab.screen('insights-bar-hover', [`the mouse over ${half}'s bar: its figure`]));
  await lab.mouseTo(middleOf(document.querySelector('#sd-insights .in-count')!));
  await lab.step(SETTLE);
  const after = tooltipSaid();
  lines.push(`hovered: before "${before ?? 'none'}", over ${half}'s bar "${over ?? 'none'}", off it `
    + `"${after ?? 'none'}"`);
  if (before) problems.push(`a figure showed before the bar was hovered: "${before}"`);
  if (over !== figureFor(half)) {
    problems.push(`over ${half}'s bar the tooltip said "${over}", not "${figureFor(half)}"`);
  }
  if (after) problems.push(`the figure stayed after the mouse left the bar: "${after}"`);
}

/** The Insights tab with three bars set full, half used and nearly gone, read and pictured, and the mouse over the
 *  half one. The menu must be open on its Insights tab, the mouse in hand. The canary puts a figure on every bar. */
export async function barsShown(lab: Lab, lines: string[], problems: string[], canary: boolean): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  barPlant.figureOnBar = canary;
  barPlant.bareTip = canary;
  try {
    for (const { id, used } of SHARES) {
      const k = known(id);
      if (!k) {
        problems.push(`${id} isn't learnt: no bar to read`);
        return moments;
      }
      k.used = INSIGHT_DEFS[id]!.budget * used;
    }
    renderInsights();
    await lab.step(SETTLE);
    barsRead(lines, problems);
    moments.push(await lab.screen('insights-bars', SHARES.map((s) => `${s.id}: ${s.said}`)));
    await hoverRead(lab, lines, problems, moments);
  } finally {
    barPlant.figureOnBar = barPlant.bareTip = false;
  }
  return moments;
}

/** On the Study tab by touch: a tap on a bar shows its figure, pinned, and picks no row. */
export async function barTapped(lab: Lab, lines: string[], problems: string[],
  canary: boolean): Promise<Pictured[]> {
  barPlant.bareTip = canary;
  try {
    return await tapRead(lab, lines, problems);
  } finally {
    barPlant.bareTip = false;
  }
}

/** A tap on the half-used bar on the Study tab, read and pictured, the pinned figure let go after. */
async function tapRead(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const half = SHARES[1].id;
  const bar = barOf('#sd-study', half);
  if (!bar) {
    problems.push(`the Study tab shows no bar for ${half}`);
    return [];
  }
  bar.scrollIntoView({ block: 'nearest' });
  await lab.step(SETTLE);
  await lab.touchDown(middleOf(bar));
  await lab.touchUp();
  await lab.step(SETTLE);
  const said = tooltipSaid();
  const fault = said ? tipFault() : null;
  if (fault) problems.push(`a tap on ${half}'s bar showed a figure that can't be read: ${fault}`);
  const picked = document.querySelector<HTMLElement>('#sd-study .sd-foe.picked')?.dataset.id ?? 'none';
  lines.push(`tapped ${half}'s bar on the Study tab: the tooltip "${said ?? 'none'}", the row picked ${picked}`);
  if (said !== figureFor(half)) problems.push(`a tap on ${half}'s bar said "${said}", not "${figureFor(half)}"`);
  if (picked === half) problems.push(`a tap on ${half}'s bar picked its row`);
  const moments = [await lab.screen('insights-bar-tap', [`a finger's tap on ${half}'s bar: its figure, pinned`])];
  // (the pinned figure let go by a tap elsewhere)
  await lab.touchDown(middleOf(document.querySelector('#study .sm-title')!));
  await lab.touchUp();
  await lab.step(SETTLE);
  return moments;
}
