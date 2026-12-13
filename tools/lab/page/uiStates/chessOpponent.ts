// The invitation at the shop, with the shopkeeper's reward but no item preview.
import { useOf } from '../../../../src/game/villageUses';
import { villageObject } from '../../../../src/game/village';
import { goInto, goOut, SETTLE, standAt } from '../decorStand';
import { caught, type Steps } from '../uiKit';
import { SCREEN_CANARY, screenShown } from '../uiScreens';

const STATE: Steps = {
  order: 264,
  async open(lab) {
    await goInto(lab, 'merchant');
    const board = villageObject('merchantChess')!;
    await standAt(lab, ...board.stand, Math.PI);
    useOf(board.use).use(board);
    document.querySelector<HTMLElement>('#chess [data-view="room"]')!.click();
    await lab.step(SETTLE * 6);
    if (document.querySelector('#chess .ch-reward')?.textContent !== 'Win Epic gear' ||
        document.querySelector('#chess .ch-won:not(.hidden)')) throw new Error('Wrong reward preview');
  },
  check: (canary, lab) => screenShown('chess', {
    named: 'Choose an opponent', root: '#chess', box: '#chess .ch-box',
    controls: '#chess .ch-view, #chess .ch-card, #chess .ch-close', least: 7,
  }, canary, lab),
  canary: caught(SCREEN_CANARY),
  async close(lab) {
    document.querySelector<HTMLElement>('#chess .ch-close')!.click();
    await goOut(lab);
  },
};
export default STATE;
