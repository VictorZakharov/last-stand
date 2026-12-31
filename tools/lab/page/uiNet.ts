// `lab ui`'s network overlay (the pause menu's, down the screen's left: `src/ui/netLogPanels.ts`): its words as
// drawn held to their own widths. The kit draws a panel's words across its box, so a line said by a panel wider
// than its words is stretched: from play on a phone, "bottom left corner, boss panes messed up", the overlay's
// "Server" and "Partners" drawn across its whole width, said by the full-width panel that draws the rule over them.
// Its canary says a heading by such a panel, which must be found.
import * as netPanels from '../../../src/ui/netLogPanels';
import { setNetHud } from '../../../src/ui/netHud';
import { Panel } from '../../../src/ui/kit/panel';
import { DIM } from '../../../src/ui/diagFrame';
import { uiScales } from '../../../src/ui/scale';
import type { Lab } from './lab';
import type { Found, Planted } from './uiKit';

/** the frames the overlay is given to follow the page's and be laid out */
const FRAMES = 4;
/** how much wider than its words a line may be drawn (a share of their own width, and px over it) */
const STRETCH_MOST = 1.1;
const SLACK = 2;
/** the headings the overlay always has: found among its words, or nothing of it was read */
const HEADINGS = ['Server', 'Partners'];

/** the canary's heading and what plants it */
const CANARY_WORDS = 'Canary heading';
/** Faults planted in the network overlay. */
export const NET_PLANTED: Planted[] = [{ name: CANARY_WORDS, what: 'heading said by a panel as wide as the overlay' }];

/** A line of words as drawn: what it says, its own width and its drawn one (px of the overlay's layout). */
interface Words {
  said: string;
  own: number;
  drawn: number;
}

/** The overlay's body as drawn; null in a tree that doesn't hand it over (an A/B's other commit). */
function netBody(): Panel | null {
  const handed = netPanels as { netBodyShown?: () => Panel | null };
  return handed.netBodyShown?.() ?? null;
}

/** Every line of one style said inside `panel`, with its own width and its drawn one. */
function wordsIn(panel: Panel, into: Words[] = []): Words[] {
  const own = (panel as { wordsWide?: number | null }).wordsWide ?? null;
  const box = own === null ? null : panel.rect();
  if (own !== null && box) into.push({ said: panel.said, own, drawn: box.w / uiScales.ui });
  for (const inside of panel.inside) wordsIn(inside, into);
  return into;
}

/** The overlay shown and laid out. */
export async function openNet(lab: Lab): Promise<void> {
  setNetHud(true, false);
  await lab.step(FRAMES);
}

/** The overlay put away. */
export async function closeNet(lab: Lab): Promise<void> {
  setNetHud(false, false);
  await lab.step(1);
}

/** The network overlay's words, none drawn wider than written. */
export async function netShown(canary: boolean, lab: Lab): Promise<Found> {
  const body = netBody();
  if (!body) return { lines: ['  no network overlay\'s body handed over in this tree'], problems: [] };
  const planted = canary ? new Panel(body).say(CANARY_WORDS, DIM) : null;
  if (planted) await lab.step(FRAMES);
  try {
    const words = wordsIn(body);
    const problems: string[] = [];
    const missing = HEADINGS.filter((heading) => !words.some((line) => line.said === heading));
    if (missing.length) problems.push(`net: its ${missing.join(' and ')} heading wasn't read among its words`);
    let widest = 0;
    for (const line of words) {
      const stretch = line.drawn / line.own;
      widest = Math.max(widest, stretch);
      if (line.drawn > line.own * STRETCH_MOST + SLACK) {
        problems.push(`net: "${line.said}" is drawn ${line.drawn.toFixed(0)} px wide, its words `
          + `${line.own.toFixed(0)} (stretched ×${stretch.toFixed(2)})`);
      }
    }
    const lines = [`  network overlay: ${words.length} lines of words read, the widest drawn ×${widest.toFixed(2)} `
      + 'its own width'];
    return { lines, problems };
  } finally {
    planted?.remove();
  }
}
