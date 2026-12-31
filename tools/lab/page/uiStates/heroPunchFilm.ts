// Record the selection screen's empty-handed alternative to the Greatsword cut at 20 fps.
import { G } from '../../../../src/state';
import { hallFocus, hallSlots } from '../../../../src/game/hall';
import type { Pictured } from '../lab';
import { closeHeroes, openHeroes } from '../uiHeroes';
import { asked, caught, type Steps } from '../uiKit';

const frames: Pictured[] = [];
const missed = { name: 'punch missed', what: 'the unarmed showcase never started' };
let punched = false;
const STATE: Steps = {
  order: 65,
  whenNamed: true,
  screen: '1280x720@1',
  async open(lab) {
    frames.length = 0;
    punched = false;
    const gear = G.profile.equipped;
    delete gear.weapon;
    delete gear.offhand;
    delete gear.head;
    await openHeroes(lab);
    const hero = hallSlots()[hallFocus()].hero!;
    if (hero.id !== 'warrior' || hero.player.weaponStyle !== 'bare') throw new Error('Expected empty hands');
    hero.due = Infinity;
    for (let i = 0; i < 5; i++) await lab.wheel({ x: 385, y: 330 }, -100);
    for (let i = 0; i < 66; i++) {
      if (i === 16 && !asked.canary) hero.due = G.time;
      await lab.step(3);
      if (i === 26) punched = !!hero.cast && hero.player.wary;
      if (!asked.canary) frames.push(await lab.screenNow('punch-' + String(i).padStart(3, '0')));
    }
    if (hero.cast) throw new Error('Punch did not finish');
  },
  async close(lab) {
    await closeHeroes(lab);
  },
  check: () => ({ lines: [frames.length + ' frames at 20 fps'], problems: punched ? [] : [missed.name] }),
  pictures: async () => frames,
  canary: caught(missed),
};
export default STATE;
