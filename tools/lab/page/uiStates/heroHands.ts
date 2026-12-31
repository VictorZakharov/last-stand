// The free hand of each hero at rest in selection, including the Ranger's string hand.
import { focusHall, hallSlots } from '../../../../src/game/hall';
import { makeItem } from '../../../../src/loot/items';
import { handAtRest } from '../hands';
import type { Pictured } from '../lab';
import { closeHeroes, openHeroes } from '../uiHeroes';
import { asked, caught, type Steps } from '../uiKit';

const hands: Pictured[] = [];
const missed = { name: 'missing hand', what: 'a hero did not show a free hand' };
const STATE: Steps = {
  order: 66,
  whenNamed: true,
  screen: '1280x720@1',
  async open(lab) {
    hands.length = 0;
    await openHeroes(lab);
    for (const [i, { hero, profile }] of hallSlots().entries()) {
      if (!hero || (asked.canary && hero.id === 'ranger')) continue;
      focusHall(i, true);
      hero.due = Infinity;
      const { player, id } = hero;
      const gear = { ...profile.equipped };
      delete gear.offhand;
      delete gear.hands;
      if (id === 'warrior') gear.weapon = makeItem({ cls: player.cls, slot: 'weapon', base: 'Sword' });
      player.recomputeStats(gear);
      await lab.step(60);
      const hand = player.model.hands?.[id === 'ranger' ? 'R' : 'L'];
      if (hand && !hero.cast && !hand.holds) hands.push(await handAtRest(lab, hand, id));
    }
  },
  close: closeHeroes,
  check: () => ({ lines: hands.map(h => h.label), problems: hands.length === 3 ? [] : [missed.name] }),
  pictures: async () => hands,
  canary: caught(missed),
};
export default STATE;
