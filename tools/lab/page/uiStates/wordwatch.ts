// Exercise the tavern table through the same hit targets on a phone and desktop.
import { goInto, goOut, standAt } from '../decorStand';
import { goUse, villageObject } from '../../../../src/game/village';
import { boxOf, middleOf, type Lab } from '../lab';
import { caught, type Steps } from '../uiKit';
import { G } from '../../../../src/state';
import { checkTableMusic, pauseAtTable } from '../uiTablePause';

/** List the playable cells of the Wordwatch table. */
export const cells = () => [...document.querySelectorAll<HTMLButtonElement>('#wordwatch .ww-card')];
/** Find a named element of the Wordwatch interface. */
export const part = (id: string) => document.querySelector<HTMLElement>('#wordwatch .ww-' + id)!;

/** Move the hero into reach of the tavern table. */
export async function approach(lab: Lab): Promise<void> {
  await goInto(lab, 'tavern');
  const table = villageObject('wordwatch')!;
  await standAt(lab, ...table.stand, Math.PI / 2);
}

/** Use the village table to take a seat. */
export function sitDown(): void { goUse(villageObject(G.arena.room === 'home' ? 'homeWordwatch' : 'wordwatch')!); }

const STATE: Steps = {
  order: 236,
  async open(lab) {
    await approach(lab);
    sitDown();
    await lab.step(156);
  },
  async pictures(lab) {
    const cards = cells().map(c => c.ariaLabel);
    const paused = await pauseAtTable(lab, 'wordwatch', 'wordwatch-pause');
    if (cells().some((c, i) => c.ariaLabel !== cards[i])) throw new Error('Deal changed while paused');
    await lab.click(middleOf(part('rules')));
    await lab.step(20);
    const rules = await lab.screen('wordwatch-rules');
    if (part('cover').classList.contains('hidden')) throw Error('Rules did not open');
    await checkTableMusic(true);
    await lab.step(1, () => ({ keys: ['escape'] }));
    await lab.step(4);
    if (G.menuOpen || !part('cover').classList.contains('hidden')) throw Error('Escape did not close Rules');
    return [paused!, rules];
  },
  async check(canary, lab) {
    const problems: string[] = [];
    const cards = cells();
    if (cards.length !== 25 || !cards[0].ariaLabel) problems.push('No full deal');
    if (canary) cards[0].ariaLabel += ', Sun';
    if (cards.some(c => c.ariaLabel?.includes(','))) problems.push('Hidden seal visible');
    for (const c of cards) {
      const b = boxOf(c);
      if (
        b.width < 1 ||
        b.height < 1 ||
        b.left < -1 ||
        b.right > innerWidth + 1 ||
        b.top < boxOf(part('top')).bottom - 1 ||
        b.bottom > boxOf(part('bottom')).top + 1
      )
        problems.push('Grid outside table');
    }
    await lab.tap(middleOf(cards[12]));
    await lab.step(8);
    if (!cards[12].ariaLabel?.includes('revealed')) problems.push('Tap missed the centre card');
    return { lines: ['Wordwatch · 25 cards and a reader tap'], problems };
  },
  canary: caught({ name: 'Hidden seal visible', what: 'Sun named before the turn' }),
  async close(lab) {
    part('leave').click();
    if (G.arena.room) await goOut(lab);
    await checkTableMusic(false);
  },
};
export default STATE;
