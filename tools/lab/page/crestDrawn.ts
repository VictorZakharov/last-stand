// Who draws the village's crest as it goes (`lab crest`): the engine alone (src/ui/crestPanel.ts). The page drew it
// for those moments, and `lab ui` failed on whichever state happened to be read then (`pauseRebound`). Each blow is
// read as it runs for what the page paints of the crest, and each way it goes (faded, by the wind) is held at one
// moment, read again and pictured: there the engine's crest must show, against the same place once it has gone.
import { crestNow, updateCrestBlow } from '../../../src/ui/crestBlow';
import { G } from '../../../src/state';
import { tileOf } from './decorShots';
import type { Clip, Lab, Pictured } from './lab';
import { describe } from './uiKit';
import { paintedByPage } from './pagePaints';
import { changedShare, decoded } from './rustPixels';

/** the moment a blow is held at (ms into its animations): the crest half faded, the wind's cut into its letters */
const HELD_MS = 170;
/** the frames a blow may take to begin, some at a time, the browser let go between them */
const BEGIN_FRAMES = 60 * 8;
const BEGIN_STEP = 4;
/** the browser's frames its fade is waited out for once it's let go */
const GONE_FRAMES = 240;
/** the least share of the pixels round the crest that must change as it goes, over what the world changes there */
const SHOWN_LEAST = 0.02;
/** how far round the letters is pictured (shares of their box) */
const ROUND = { x: 0.1, y: 0.4 };
/** the class of what the engine draws in the page's place */
const GHOST = 'kit-ghost';

const crestOf = (): HTMLElement => document.querySelector<HTMLElement>('.menu-crest')!;
/** The name's steel letters, on the page. */
export const lettersOf = (): SVGSVGElement => crestOf().querySelector<SVGSVGElement>('.logo-art svg:not(.logo-glow)')!;

/** The parts of the crest the page paints itself now, named. With `canary` the page is given its letters back, as it
 *  had them while they blew. */
export function crestByPage(canary: boolean): string[] {
  const letters = lettersOf();
  if (canary) letters.classList.remove(GHOST);
  const painted = paintedByPage().filter((element) => element.closest('.menu-crest'));
  if (canary) letters.classList.add(GHOST);
  return painted.map(describe);
}

/** the frames the engine may take to have the letters gathered from the loading screen as its own */
const TAKEN_OVER_FRAMES = 10;

/** The world held still and frames drawn till the page paints none of the crest: the frames it took, and what the page
 *  paints still, where it goes on (`lab wind`, as the loading screen's letters have gathered into the crest). */
export async function takenOver(lab: Lab): Promise<{ frames: number; painted: string[] }> {
  const { paused } = G;
  G.paused = true;
  let frames = 0;
  while (crestByPage(false).length && frames < TAKEN_OVER_FRAMES) {
    await lab.step(1);
    frames++;
  }
  // (a frame more, for the picture taken of it next)
  await lab.step(1);
  G.paused = paused;
  return { frames, painted: crestByPage(false) };
}

/** The place round the crest's letters (css px). */
function roundCrest(): Clip {
  const box = lettersOf().getBoundingClientRect();
  return {
    x: box.left - box.width * ROUND.x,
    y: box.top - box.height * ROUND.y,
    width: box.width * (1 + 2 * ROUND.x),
    height: box.height * (1 + 2 * ROUND.y),
  };
}

/** What a held blow gave: its lines, what was wrong, its picture. */
export interface HeldBlow {
  lines: string[];
  problems: string[];
  moment: Pictured;
}

/** The crest put back up and stepped until it begins to go, its animations each held at `HELD_MS` as it starts: its
 *  fade, and by the `wind` its letters' cut too, which comes some frames after. */
async function heldAsItGoes(lab: Lab, name: string, wind: boolean): Promise<Animation[]> {
  updateCrestBlow(0, false);
  const held: Animation[] = [];
  for (let frame = 0; frame < BEGIN_FRAMES; frame += BEGIN_STEP) {
    await lab.step(BEGIN_STEP);
    await window.__labClock.realFrame();
    if (crestNow().state !== 'blowing') continue;
    for (const animation of crestOf().getAnimations({ subtree: true })) {
      if (held.includes(animation)) continue;
      animation.pause();
      animation.currentTime = HELD_MS;
      held.push(animation);
    }
    if (held.length && (!wind || lettersOf().getAnimations().length)) return held;
  }
  throw new Error(`lab: crest: it never began to go, ${name} (${JSON.stringify(crestNow())})`);
}

/** The crest let go on from where it was held, till it has gone. */
async function letGo(lab: Lab, held: Animation[]): Promise<void> {
  for (const animation of held) animation.finish();
  for (let frame = 0; crestNow().state !== 'gone'; frame++) {
    if (frame >= GONE_FRAMES) throw new Error('lab: crest: held as it went, it never finished');
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  await lab.step(1);
}

/** The crest held as it goes, `name` the way it does: the page paints none of it, and the engine's shows. The world is
 *  held still, and no frame run past the one it's held at: the wind goes on by the lab's clock, and had the crest gone
 *  by the picture. (Its dust fades by an animation of its own, which a picture brings to its end.) */
export async function crestHeld(lab: Lab, name: string, wind: boolean, canary: boolean): Promise<HeldBlow> {
  const problems: string[] = [];
  const held = await heldAsItGoes(lab, name, wind);
  const { paused } = G;
  G.paused = true;
  await lab.step(1);
  const place = roundCrest();
  const pictured = async (): Promise<ImageData> => decoded(await lab.screenNow(name, [], place));
  const painted = crestByPage(canary);
  const shown = await pictured();
  await letGo(lab, held);
  const lines = [`  ${name}, held ${HELD_MS} ms in: the page paints ${painted.length} of it`];
  if (painted.length) problems.push(`the page paints the crest ${name} (${painted.join(', ')}), not the engine`);
  const gone = await pictured();
  await lab.step(1);
  const later = await pictured();
  const world = changedShare(gone.data, later.data);
  const share = changedShare(shown.data, gone.data);
  lines.push(`    ${(share * 100).toFixed(1)}% of the pixels round it change as it goes,`
    + ` ${(world * 100).toFixed(1)}% with it gone`);
  if (share < world + SHOWN_LEAST) problems.push(`the crest ${name} isn't drawn: it changes nothing as it goes`);
  G.paused = paused;
  return { lines, problems, moment: { label: name, tiles: [tileOf(shown, 'held')], notes: [] } };
}
