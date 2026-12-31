// The profiler's pane as it runs (`ui/profileTab.ts` `paneShower`): every part's line written in turn as the
// profile writes it, with the time left, the pane read where the engine draws it each frame. From play: "when
// profiling... there is layout shift every few sec... on the profiling pane status", "also the content label
// overflows... in some tests": the part's line was kept to one line, sized by its words, so the bar and Cancel moved
// as the part changed and a long name ran past the pane. Its canary writes a part's line long enough for four lines.
import { boxOf, type Lab } from './lab';
import { frameParts } from '../../../src/perf/sceneParts';
import { leftLine, paneLine } from '../../../src/ui/profileTab';

/** the most a control under the part's line may move as it changes (css px) */
const MOVED_MOST = 0.5;
/** the most lines the part's line may take: what its box holds (`PART_LINES` in ui/toastSheet.ts) */
const LINES_MOST = 2;
/** frames each part is shown for, as the pane shows one for a few of the game's */
const FRAMES_A_PART = 3;

/** the problem the canary must raise */
export const PANE_CANARY = { name: 'runs to', what: 'a part\'s line long enough for four lines' };

/** What the pane's check found: lines for its report, and its problems. */
export interface PaneFound {
  lines: string[];
  problems: string[];
}

/** How many lines `text` takes at `element`'s font in a box `width` css px wide, laid out by the page. */
function linesAt(element: Element, text: string, width: number): number {
  const probe = document.createElement('div');
  const style = getComputedStyle(element);
  probe.style.cssText = `position: fixed; left: 0; top: 0; visibility: hidden; width: ${width}px; `
    + `font: ${style.font}; letter-spacing: ${style.letterSpacing}; white-space: normal`;
  probe.style.fontSize = `${parseFloat(style.fontSize) * scaleOf(element)}px`;
  probe.textContent = text;
  document.body.append(probe);
  const range = document.createRange();
  range.selectNodeContents(probe);
  const tops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
  probe.remove();
  return tops.size;
}

/** The UI's scale an element of the pane is drawn at, its box being the engine's (css px). */
function scaleOf(element: Element): number {
  const drawn = boxOf(element).height;
  const page = parseFloat(getComputedStyle(element).lineHeight) * LINES_MOST;
  return page > 0 && drawn > 0 ? drawn / page : 1;
}

/** Where the bar and Cancel stand now (css px). */
function standing(pane: Element): { bar: DOMRect; cancel: DOMRect } {
  return { bar: boxOf(pane.querySelector('.prof-bar')!), cancel: boxOf(pane.querySelector('#btn-profile-cancel')!) };
}

/** How far a box has moved from where it first stood (css px). */
const movedBy = (first: DOMRect, now: DOMRect): number =>
  Math.max(Math.abs(first.left - now.left), Math.abs(first.top - now.top), Math.abs(first.width - now.width),
    Math.abs(first.height - now.height));

/** Every part's line written in turn, the pane read each frame: nothing under it moves, and no line runs past what
 *  its box holds. */
export async function profilingPaneSteady(lab: Lab, canary: boolean): Promise<PaneFound> {
  const pane = document.querySelector('#profiling')!;
  const part = pane.querySelector<HTMLElement>('.prof-part')!;
  const left = pane.querySelector<HTMLElement>('.prof-left')!;
  const names = ['Starting...', ...frameParts().map((one) => paneLine(one.name))];
  if (canary) names.push(paneLine('the frame '.repeat(40).trim()));
  await lab.step(FRAMES_A_PART);
  const first = standing(pane);
  const width = boxOf(part).width;
  let moved = 0;
  let longest = 0;
  const problems: string[] = [];
  for (const [at, name] of names.entries()) {
    part.textContent = name;
    left.textContent = leftLine(at / names.length, (names.length - at) * 1.7);
    for (let frame = 0; frame < FRAMES_A_PART; frame++) {
      await lab.step(1);
      const now = standing(pane);
      moved = Math.max(moved, movedBy(first.bar, now.bar), movedBy(first.cancel, now.cancel));
    }
    const lines = linesAt(part, name, width);
    longest = Math.max(longest, lines);
    if (lines > LINES_MOST) problems.push(`profiling: "${name.slice(0, 40)}..." ${PANE_CANARY.name} ${lines} lines`);
  }
  if (moved > MOVED_MOST)
    problems.push(`profiling: the bar or Cancel moved ${moved.toFixed(1)} px as the part changed`);
  const lines = [
    `  ${names.length} parts' lines shown: the bar and Cancel moved ${moved.toFixed(1)} px at most, ` +
      `the longest line ${longest} lines (${LINES_MOST} held)`,
  ];
  return { lines, problems };
}
