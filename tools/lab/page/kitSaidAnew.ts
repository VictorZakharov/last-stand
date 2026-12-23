// `lab kit`'s line said anew: a short line in the middle of a wide column, longer words said on it, then shorter ones.
// It must stand one line tall as the frame's followers read it (`onFrame`), from the first frame. Its new words were
// laid out at the last ones' width and broken again only as the frame's panels were brought up to date, after its
// followers: longer ones read two lines tall there, and what follows a layout acted on it (the pause menu's foot as it
// asks for the newest build: What's new above it read its list 15 px shorter and worked its columns out twice as the
// menu opened, `newsAhead.ts`). Read once the frame is done, it was never seen. The canary lays them out so
// (`RUNS_FIT.anew` off).
import type { Lab } from './lab';
import * as panels from '../../../src/ui/kit/panel';
import { SheetTree, type Sheet } from '../../../src/ui/kit/sheet';
import { drawnFor } from '../../../src/ui/kit/press';

/** what's said on it, one after another */
const SAID = ['Latest version', 'Checking for updates now', 'Up to date'];
const INK = '#ff00ff';
const SHEET: Sheet = [
  { at: '#lab-kit-said', flex: true, box: { direction: 'column', alignItems: 'center', padding: 8, border: 1 },
    look: { fill: '#000', border: INK }, text: { size: 16, line: 1.35, color: INK } },
];
/** the frames the line is given to be made, laid out and drawn before other words are said */
const SETTLE = 6;
/** the frames read after they're said */
const READ = 4;
/** how much taller than its one line by rounding (css px) */
const SLACK = 0.5;

/** The line inside `room`, its height read within each frame after its words change; what's wrong in `problems`. */
export async function saidAnew(lab: Lab, room: panels.Panel, canary: boolean, lines: string[],
  problems: string[]): Promise<void> {
  const card = document.createElement('div');
  card.id = 'lab-kit-said';
  card.className = 'kit-mirror';
  card.innerHTML = '<div class="said"></div>';
  const line = card.querySelector<HTMLElement>('.said')!;
  line.textContent = SAID[0];
  document.body.append(card);
  // (a commit without it is judged as it stands)
  const fit = 'RUNS_FIT' in panels ? panels.RUNS_FIT : { anew: true };
  fit.anew = !canary;
  let tree: SheetTree | null = null;
  let stop: (() => void) | null = null;
  try {
    tree = new SheetTree(card, SHEET, 'ui', room);
    await lab.step(SETTLE);
    const one = drawnFor(line)?.rect()?.h;
    if (!one) throw new Error('lab: kit: the line said anew isn\'t drawn');
    let heights: number[] = [];
    // (after the sheet's own, which says the words)
    stop = panels.onFrame(() => heights.push(drawnFor(line)?.rect()?.h ?? 0));
    for (const words of SAID.slice(1)) {
      line.textContent = words;
      heights = [];
      await lab.step(READ);
      const tallest = Math.max(...heights);
      lines.push(`said anew: "${words}" ${Math.round(tallest)} px tall at most in its first ${READ} frames, `
        + `one line ${Math.round(one)}`);
      if (tallest > one + SLACK) {
        const frame = heights.indexOf(tallest) + 1;
        problems.push(`said: "${words}" stands ${Math.round(tallest)} px tall in frame ${frame}, `
          + `not its line's ${Math.round(one)}`);
      }
      await lab.step(SETTLE);
    }
  } finally {
    fit.anew = true;
    stop?.();
    tree?.remove();
    card.remove();
  }
}
