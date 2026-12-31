// `lab housebar`: each house with folk entered for the first time, and its loading bar read every frame until the
// hero is inside: how full the page is told it is and how full the engine draws it (the page's own is out of sight).
import { enterRoom, roomHere, ROOM_BAR } from '../../../src/game/rooms';
import type { RoomId } from '../../../src/data/houses';
import { perfClock } from '../../../src/core/perfClock.ts';
import { boxOf, realWait } from './lab';
import type { Lab, Pictured, Report } from './lab';
import { toVillage } from './village';

/** Capture and fault settings for first entry into a house. */
export interface HouseBarOptions { canary: boolean; picture: boolean }

/** the houses whose folk are built as they're first walked into */
const HOUSES_WITH_FOLK: RoomId[] = ['tavern', 'merchant', 'library'];
/** the least the drawn bar must have reached before the room shows, and in how many rises */
const REACHED = 0.9;
const RISES = 3;
/** the longest a house may take to open (browser ms) */
const MOST_MS = 60_000;
/** a frame's wait of the browser's own, for the workers' replies and the compiles */
const FRAME_MS = 16;

/** How full the engine draws the bar now (0 to 1), or null while it draws none. */
function drawn(): number | null {
  const bar = document.querySelector('#readying .rd-bar');
  const fill = document.querySelector('#readying .rd-fill');
  if (!bar || !fill) return null;
  const across = boxOf(bar).width;
  return across ? boxOf(fill).width / across : null;
}

/** Check the loading bar on first entry into occupied houses. */
export async function houseBar(lab: Lab, { canary, picture }: HouseBarOptions): Promise<Report> {
  await toVillage(lab);
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  ROOM_BAR.reports = !canary;
  const page = document.getElementById('readying')!;
  // (the fill glides as a player sees it: under reduced motion, the lab's own, it leaps to each share)
  await lab.reduceMotion(false);
  for (const id of HOUSES_WITH_FOLK) {
    const began = perfClock.now();
    const seen: number[] = [];
    let told = 0;
    let frames = 0;
    enterRoom(id);
    while (roomHere() !== id) {
      await realWait(FRAME_MS);
      await lab.step(1);
      frames++;
      if (page.classList.contains('on')) told = Math.max(told, Number(page.style.getPropertyValue('--p')) || 0);
      const share = drawn();
      if (share !== null) seen.push(share);
      // (the first house pictured with its bar part way; the canary's, empty, at the same point of its wait)
      const partWay = canary ? seen.length === 15 : share !== null && share > 0.2 && share < 0.9;
      if (picture && !moments.length && partWay)
        moments.push(await lab.screen(`${id} bar ${canary ? 'empty' : 'filling'}`));
      if (frames * FRAME_MS > MOST_MS) throw new Error(`lab: ${id} never opened`);
    }
    const reached = Math.max(0, ...seen);
    const rises = seen.filter((share, at) => share > (seen[at - 1] ?? 0) + 0.005).length;
    const percent = (share: number): string => `${Math.round(share * 100)}%`;
    lines.push(`${id}: ${frames} frames (${Math.round(perfClock.now() - began)} ms), bar drawn in ${seen.length}, `
      + `told ${percent(told)}, drawn to ${percent(reached)} in ${rises} rises`);
    lines.push(`  as drawn: ${seen.map((share) => Math.round(share * 100)).join(' ')}`);
    // (not the pictured house: its load runs on while the screen is captured, so it opens before the bar is read)
    const pictured = moments.length === 1 && id === HOUSES_WITH_FOLK[0];
    if (!pictured && (reached < REACHED || rises < RISES)) {
      problems.push(`${id}: the bar was drawn to ${percent(reached)} in ${rises} rises before the room showed`);
    }
    await lab.step(30);
  }
  ROOM_BAR.reports = true;
  await lab.reduceMotion(true);
  if (!canary) return { text: lines.join('\n'), problems, moments };
  const caught = problems.length === HOUSES_WITH_FOLK.length - (picture ? 1 : 0);
  return { text: lines.join('\n'), problems: caught ? [] : ['canary: an empty bar went unseen'], moments };
}
