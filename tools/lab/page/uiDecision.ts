// tools/lab ui `decision` (and `decisionTouch`'s): the choice after a wave's buttons, each label on one line. Narrowed
// on a short screen, the mouse's labels (their key beside them) wrapped onto two: "Bank spoils & / leave".
// Each button's stake (#347) is a line of its own under its label, so the label alone is counted, and the stake read
// too: on one line under it, never wrapping, as shown and at its longest (a boss near on wave 98, named by the longest
// boss's name; a co-op bank), each put in its place for the reading and taken out after.
// A canary: the choice made narrow enough to wrap them, which must be found.
// The choice is put away at once as the state closes: folded back into the wave badge on the browser's own timers,
// it was still half shown in the next state's picture.
import { hideDecision, resetDecision } from '../../../src/ui/hud';
import { BIOMES } from '../../../src/data/biomes';
import type { Lab } from './lab';
import { input } from '../../../src/core/input';

/** A box on the screen (css px). */
type Box = { x: number; y: number; w: number; h: number };
/** A button the engine draws (src/ui/decisionPanel.ts): its words and its parts' boxes. */
interface DrawnButton { label: string; stake: string; box: Box | null; labelBox: Box | null; stakeBox: Box | null;
  keyBox: Box | null; labelSize?: number }
/** The choice drawn by the engine, where the tree has it (main's is the page's: `--ab`). */
interface DecisionPanel { decisionShown(): { box: Box | null; inner: Box | null; buttons: DrawnButton[] } | null }
const PANEL = Object.values(import.meta.glob<DecisionPanel>('../../../src/ui/decisionPanel.ts', { eager: true }))[0];
/** a label's size (px of the HUD's layout), and the least it may be drawn at to fit its half of the row (#1095): one
 *  drawn smaller is what wrapped on the page */
const LABEL_SIZE = 15;
/** Minimum readable size of the post-wave choice labels. */
export const LEAST_LABEL_SIZE = 13.5;

/** What the check found: lines for its report, and its problems. */
export interface DecisionFound {
  lines: string[];
  problems: string[];
}

/** The kit's presses (src/ui/kit/press.ts): how each pressable panel shows the pointer. */
interface KitPresses { pressablesShown(): { label: string; state: string }[] }
const PRESSES = Object.values(import.meta.glob<KitPresses>('../../../src/ui/kit/press.ts', { eager: true }))[0];
/** Whether the tree draws the choice by the engine (main's is the page's): its pointer's check and canary are its. */
export const DRAWN = !!PANEL && !!PRESSES;
/** the problem the pointer's canary must raise: the Bank's page button disabled, so its panel takes no press */
export const POINTER_CANARY = { name: 'isn\'t shown on it', what: 'Bank made unpressable' };

/** the choice's width the canary sets (css px): too narrow for the buttons' labels on one line */
const CANARY_WIDTH = '300px';
/** the problem the canary must raise */
export const DECISION_CANARY = { name: 'runs onto', what: 'the choice too narrow for its labels' };

/** The lines `element`'s text is laid out on: its boxes, each starting below the line before it. */
export function linesOf(element: HTMLElement): number {
  const range = document.createRange();
  range.selectNodeContents(element);
  const rects = [...range.getClientRects()].filter((rect) => rect.width > 0).sort((a, b) => a.top - b.top);
  let lines = 0;
  let bottom = -Infinity;
  for (const rect of rects) {
    if (rect.top < bottom - 1) continue;
    lines++;
    bottom = rect.bottom;
  }
  return lines;
}

/** The button's label (or its stake) and the lines it takes, as a report's line; a problem where over one. */
function readLine(state: string, part: HTMLElement, lines: string[], problems: string[]): void {
  const text = part.textContent?.trim() ?? '';
  const count = linesOf(part);
  lines.push(`  ${text}: ${count} line${count === 1 ? '' : 's'}`);
  if (count > 1) problems.push(`${state}: the button "${text}" runs onto ${count} lines`);
}

/** Each of the choice's buttons whose label, or its stake under it, runs onto more than one line, as problems of
 *  `state`. */
export async function labelsOnOneLine(state: string, lab: Lab): Promise<DecisionFound> {
  const drawn = PANEL?.decisionShown();
  if (drawn) {
    const found = drawnOnOneLine(state, drawn);
    await longestStakes(state, found.lines, found.problems, lab);
    return found;
  }
  const lines: string[] = [];
  const problems: string[] = [];
  for (const button of document.querySelectorAll<HTMLElement>('#decision .dc-buttons .btn')) {
    const label = button.querySelector<HTMLElement>('.bank-label, .cont-label') ?? button;
    readLine(state, label, lines, problems);
    const stake = button.querySelector<HTMLElement>('.stake');
    if (stake?.textContent) readLine(state, stake, lines, problems);
  }
  await longestStakes(state, lines, problems);
  return { lines, problems };
}

/** Whether `inner` lies within `outer`, to a pixel. */
function within(inner: Box, outer: Box): boolean {
  return inner.x >= outer.x - 1 && inner.y >= outer.y - 1 && inner.x + inner.w <= outer.x + outer.w + 1
    && inner.y + inner.h <= outer.y + outer.h + 1;
}

/** Whether `inner` lies across `outer`'s width, to a pixel. */
function across(inner: Box, outer: Box): boolean {
  return inner.x >= outer.x - 1 && inner.x + inner.w <= outer.x + outer.w + 1;
}

/** The engine's buttons read as the page's are: a label or stake is a line the engine never wraps, so one that runs
 *  past its button, or a button past the choice, is what wrapped on the page; and the longest stakes, measured as
 *  the engine lays them out, must leave both buttons on one row. */
function drawnOnOneLine(state: string, drawn: NonNullable<ReturnType<DecisionPanel['decisionShown']>>): DecisionFound {
  const lines: string[] = [];
  const problems: string[] = [];
  const room = drawn.inner;
  for (const b of drawn.buttons) {
    for (const [text, part] of [[b.label, b.labelBox], [b.stake, b.stakeBox]] as const) {
      if (!text || !part || !b.box) continue;
      const fits = within(part, b.box) && (!room || across(b.box, room));
      lines.push(`  ${text}: ${fits ? 1 : 2} line${fits ? '' : 's'}`);
      if (!fits) problems.push(`${state}: the button "${text}" runs onto 2 lines (past its button or the choice)`);
    }
    const size = b.labelSize ?? LABEL_SIZE;
    if (size < LEAST_LABEL_SIZE) {
      problems.push(`${state}: the button "${b.label}" runs onto 2 lines (drawn at ${size} px to fit its half)`);
    }
  }
  return { lines, problems };
}

/** The longest words each button's stake can say (`showDecision` in `ui/hud.ts`). */
function longestStakeTexts(): { bank: string; cont: string } {
  // (every rung's short name on every battleground's ladder)
  const names = Object.values(BIOMES).flatMap((biome) => biome.bosses.map((rung) => rung.short));
  const longest = names.reduce((a, b) => (b.length > a.length ? b : a));
  const banks = ['Keep all you carry · the run ends', 'Keep yours · the rest fight on'];
  const bank = banks.reduce((a, b) => (b.length > a.length ? b : a));
  return { bank, cont: `${longest} at wave 100 · better loot` };
}

/** Each stake put at its longest while it shows, read, and put back; the buttons must keep to one row meanwhile (on
 *  touch they wrap onto two where they can't, which made the choice taller). */
async function longestStakes(state: string, lines: string[], problems: string[], lab?: Lab): Promise<void> {
  const texts = longestStakeTexts();
  const planted: { stake: HTMLElement; shown: string }[] = [];
  try {
    for (const [selector, text] of [['.bank-stake', texts.bank], ['.cont-stake', texts.cont]] as const) {
      const stake = document.querySelector<HTMLElement>(`#decision ${selector}`);
      if (!stake?.textContent) continue;
      planted.push({ stake, shown: stake.textContent });
      stake.textContent = text;
      if (!lab) readLine(state, stake, lines, problems);
    }
    if (!planted.length) return;
    let tops: number[];
    if (lab) {
      // The kit fits each caption to its half. Adding their unfitted widths predicted a second row at 1024×700.
      await lab.step(FOLLOW_FRAMES);
      const drawn = PANEL?.decisionShown();
      const [bank, cont] = drawn?.buttons ?? [];
      if (!drawn || !bank?.box || !cont?.box || !bank.stakeBox || !cont.stakeBox
        || bank.stake !== texts.bank || cont.stake !== texts.cont) {
        problems.push(`${state}: the longest stakes were not both drawn`);
        return;
      }
      const checked = drawnOnOneLine(state, drawn);
      lines.push(...checked.lines);
      problems.push(...checked.problems);
      if (bank.box.x + bank.box.w > cont.box.x + 1) problems.push(`${state}: the choice buttons overlap`);
      tops = [bank.box.y, cont.box.y];
    } else {
      tops = [...document.querySelectorAll<HTMLElement>('#decision .dc-buttons .btn')]
        .map((button) => button.getBoundingClientRect().top);
    }
    const rows = new Set(tops.map(Math.round)).size;
    lines.push(`  the buttons with the longest stakes: ${rows} row${rows === 1 ? '' : 's'}`);
    if (rows > 1) problems.push(`${state}: with the longest stakes the buttons take ${rows} rows`);
  } finally {
    for (const { stake, shown } of planted) stake.textContent = shown;
    if (lab && planted.length) await lab.step(FOLLOW_FRAMES);
  }
}

/** frames for a change of the page's choice to reach the one the engine draws, and for it to be laid out again */
const FOLLOW_FRAMES = 3;

/** The kit's animations' clock (src/ui/kit/motion.ts), where the tree has it. */
interface KitMotion { finishMotion(): void }
const MOTION = Object.values(import.meta.glob<KitMotion>('../../../src/ui/kit/motion.ts', { eager: true }))[0];

/** The choice drawn by the engine unfolded whole, where the tree draws it so, as the page's animations are finished
 *  (main's is the page's, finished by the state's opening): a frame for it to begin, then its end. */
export async function unfolded(lab: Lab): Promise<void> {
  if (!PANEL || !MOTION) return;
  await lab.step(1);
  MOTION.finishMotion();
  await lab.step(FOLLOW_FRAMES);
}

/** The mouse over the Bank the engine draws: shown on it, and the game counting it over the UI, so a press there is
 *  the button's, never an attack. With the canary, Bank made unpressable first, which must be found. */
async function pointerOnBank(lab: Lab, canary: boolean): Promise<DecisionFound> {
  const bank = PANEL?.decisionShown()?.buttons[0]?.box;
  const button = document.querySelector<HTMLButtonElement>('#decision .bank');
  if (!bank || !button || !PRESSES) return { lines: [], problems: ['decision: no Bank drawn to point at'] };
  if (canary) button.disabled = true;
  // (read as the move is handled: a frame the lab steps sets the game's mouse as its own input has it; moved once
  // beside it first, as a state on touch before this one leaves the game in touch mode, which a mouse's first move
  // only ends)
  await lab.mouseTo({ x: bank.x - 4, y: bank.y - 4 });
  await lab.mouseTo({ x: bank.x + bank.w / 2, y: bank.y + bank.h / 2 });
  const shown = PRESSES.pressablesShown().find((p) => p.label.includes('Bank'))?.state ?? 'none';
  const overUi = input.mouse.overUI;
  await lab.mouseTo({ x: 4, y: innerHeight - 4 });
  if (canary) button.disabled = false;
  const lines = [`  the mouse over Bank: it shows ${shown}, the game counts it over the UI: ${overUi ? 'yes' : 'no'}`];
  const problems: string[] = [];
  if (shown !== 'hover') problems.push(`decision: the pointer over Bank isn't shown on it (${shown})`);
  if (!overUi) problems.push('decision: a press over Bank would be the world\'s (an attack)');
  return { lines, problems };
}

/** The choice's buttons checked; with the canary, again with the choice made narrow, which must be found. */
export async function decisionShown(canary: boolean, lab: Lab): Promise<DecisionFound> {
  await unfolded(lab);
  const found = await labelsOnOneLine('decision', lab);
  if (DRAWN) {
    const pointer = await pointerOnBank(lab, false);
    found.lines.push(...pointer.lines);
    found.problems.push(...pointer.problems);
  }
  if (!canary) return found;
  if (DRAWN) {
    const planted = await pointerOnBank(lab, true);
    found.lines.push(...planted.lines.map((line) => `${line} (canary)`));
    found.problems.push(...planted.problems);
  }
  const box = document.getElementById('decision')!;
  box.style.width = CANARY_WIDTH;
  if (PANEL) await lab.step(FOLLOW_FRAMES);
  const planted = await labelsOnOneLine('decision', lab);
  box.style.width = '';
  if (PANEL) await lab.step(FOLLOW_FRAMES);
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}

/** The choice put away at once, its fold back into the badge skipped. */
export function closeDecision(): void {
  hideDecision();
  resetDecision();
}
