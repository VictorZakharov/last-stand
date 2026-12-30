// `lab ui`'s `storesSortFilm` state (`../uiKit.ts` `Steps`): the sort at the chest filmed a frame of the game each,
// 60 a second, for a PR's clip: both stores out of order, the button pressed and the items gliding to their cells, then
// the cog's panel opened and item power picked, which sorts at once (`../uiSort.ts`). The stash's title is read on
// every frame: it must stand still. The canary lets the grids' heights go, which moves it.
import type { Lab, Pictured } from '../lab';
import { closeSort, heightsHeld, openSort, stashTitleTop } from '../uiSort';
import { asked, caught, type Steps } from '../uiKit';

/** how long each part is filmed, in frames: at rest, an action's glide and a look at what it left, the panel open */
const FRAMES = { still: 20, sorted: 40, panel: 30 };
/** the area filmed: from this share of the window's width to its right edge (the cog's panel reaches past the bag's) */
const FROM_X = 0.56;
/** how far the stash's title may stray (css px): a rounding */
const STILL = 1.5;
/** the canary's plant */
const HEIGHTS_PLANT = { name: 'lab-canary-heights-let-go', what: 'the grids\' heights let go as their items travel' };

const frames: Pictured[] = [];
const titles: number[] = [];

/** `count` frames of the game, each pictured as it's drawn. */
async function film(lab: Lab, count: number): Promise<void> {
  const area = { x: innerWidth * FROM_X, y: 0, width: innerWidth * (1 - FROM_X), height: innerHeight };
  for (let frame = 0; frame < count; frame++) {
    await lab.step(1);
    titles.push(stashTitleTop());
    frames.push(await lab.screenNow(`sort-${String(frames.length).padStart(3, '0')}`, [], area));
  }
}

/** The page's element `selector` clicked by the mouse. */
async function click(lab: Lab, selector: string): Promise<void> {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: ui: sort: no ${selector}`);
  await lab.clickOn(found);
}

const STATE: Steps = {
  order: 51,
  async open(lab) {
    frames.length = 0;
    titles.length = 0;
    heightsHeld(!asked.canary);
    await openSort(lab);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    await lab.reduceMotion(false);
    try {
      await film(lab, FRAMES.still);
      await click(lab, '#store-sort');
      await film(lab, FRAMES.sorted);
      await click(lab, '#stash-filter-btn');
      await film(lab, FRAMES.panel);
      await click(lab, '#stash-filter [data-order="power"]');
      await film(lab, FRAMES.sorted);
    } finally {
      heightsHeld(true);
      await lab.reduceMotion(reduced);
    }
  },
  check(canary) {
    const label = document.querySelector('#store-sort')?.getAttribute('aria-label') ?? '';
    const [first] = document.querySelectorAll<HTMLElement>('#inventory .sitem[data-item]');
    // (as planted the inventory's first item is a common, the worst of all: sorted by either order it isn't)
    const sorted = first?.dataset.item !== 'lab-carried-0' && label.includes('power');
    const strayed = Math.max(...titles) - Math.min(...titles);
    const problems = sorted ? [] : ['sort: the clip shows no sort'];
    if (strayed > STILL) {
      const planted = canary ? ` (${HEIGHTS_PLANT.name})` : '';
      problems.push(`sort: the stash's title moved ${strayed.toFixed(0)} px in the clip${planted}`);
    }
    return {
      lines: [`  sort: ${frames.length} frames filmed, 60 a second, the stash's title within ${strayed.toFixed(1)} px`],
      problems,
    };
  },
  pictures: async () => frames,
  close: closeSort,
  canary: caught(HEIGHTS_PLANT),
};
export default STATE;
