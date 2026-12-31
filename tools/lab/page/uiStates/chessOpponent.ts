// The invitation at the shop, with the shopkeeper's reward but no item preview.
import { openingText } from '../uiVillagerChess';
import type { Pictured } from '../lab';
import { useOf } from '../../../../src/game/villageUses';
import { villageObject } from '../../../../src/game/village';
import { goInto, goOut, SETTLE, standAt } from '../decorStand';
import { caught, type Steps } from '../uiKit';
import { SCREEN_CANARY, screenShown } from '../uiScreens';

let opening: Pictured;
const problems: string[] = [];
const STATE: Steps = {
  order: 264,
  async open(lab) {
    await goInto(lab, 'merchant');
    const board = villageObject('merchantChess')!;
    await standAt(lab, ...board.stand, Math.PI);
    await lab.reduceMotion(false);
    useOf(board.use).use(board);
    problems.length = 0;
    opening = await openingText(lab, 'chessOpponent', '.ch-title,.ch-name,.ch-what,.ch-reward', problems);
    document.querySelector<HTMLElement>('#chess [data-view="room"]')!.click();
    await lab.step(SETTLE * 6);
    if (document.querySelector('#chess .ch-reward')?.textContent !== 'Win Legendary gear' ||
        document.querySelector('#chess .ch-won:not(.hidden)')) throw new Error('Wrong reward preview');
  },
  pictures: async () => [opening],
  closed: () => ({ lines: [], problems }),
  check: (canary, lab) =>
    screenShown(
      'chess',
      {
        named: 'Choose an opponent',
        root: '#chess',
        box: '#chess .ch-box',
        controls:
          '#chess .ch-eye, #chess .ch-min, #chess .ch-x, #chess .ch-view, #chess .ch-card, #chess .ch-close',
        least: 5,
      },
      canary,
      lab
    ),
  canary: caught(SCREEN_CANARY),
  async close(lab) {
    await lab.reduceMotion(true);
    document.querySelector<HTMLElement>('#chess .ch-close')!.click();
    await goOut(lab);
  },
};
export default STATE;
