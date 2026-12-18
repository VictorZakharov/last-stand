// The last bank before grouping. The last item must be reachable with the
// Return button still in place, even when the item list needs scrolling.
import { G } from '../../../../src/state';
import { RARITIES } from '../../../../src/data/items';
import { makeItem } from '../../../../src/loot/items';
import { hideSummary, showSummary } from '../../../../src/ui/menus';
import { boxOf, middleOf } from '../lab';
import { unfolded } from '../uiDecision';
import { caught, type Steps } from '../uiKit';

const COUNT = 20;
const PLANT = { name: 'missing reward', what: 'the last item removed' };

const STATE: Steps = {
  order: 482,
  inRun: true,
  async open(lab) {
    const bag = Array.from({ length: COUNT }, (_, index) => makeItem({
      rarity: RARITIES[index % RARITIES.length].id, ilvl: 36, cls: G.player.cls,
    }));
    showSummary({ outcome: 'banked', wave: 36, score: 148170, kills: 725, bag });
    await unfolded(lab);
  },
  async check(canary, lab) {
    const list = document.querySelector('#summary .sm-items')!;
    if (canary) list.lastElementChild?.remove();
    const items = list.querySelectorAll('.chip');
    const last = items[items.length - 1];
    const problems: string[] = [];
    if (items.length !== COUNT) problems.push('missing reward');
    const button = document.getElementById('btn-summary')!;
    const before = boxOf(button);
    if (last && boxOf(last).bottom > boxOf(list).bottom + 1) {
      await lab.wheel(middleOf(list), 2000);
      await lab.step(12);
    }
    const after = boxOf(button);
    const area = boxOf(list);
    if (after.height < 1 || after.bottom > innerHeight || Math.abs(before.top - after.top) > 1) {
      problems.push('Return moved or left the screen');
    }
    if (!last || boxOf(last).height < 1 || boxOf(last).top < area.top - 1 || boxOf(last).bottom > area.bottom + 1) {
      problems.push('last item out of reach');
    }
    if (area.bottom > after.top + 1) problems.push('items cover Return');
    return { lines: [`  ${items.length} individual rewards, Return at ${Math.round(after.top)} px`], problems };
  },
  close: hideSummary,
  canary: caught(PLANT),
};
export default STATE;
