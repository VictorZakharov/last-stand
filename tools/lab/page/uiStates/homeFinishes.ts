// Matched pictures of the default ground floor and the finishes shelf.
import { caught, type Steps } from '../uiKit';
import { closeCuriosState, openCuriosState, SCREEN_CANARY, screenShown } from '../uiScreens';

const control = (id: string) => document.querySelector<HTMLButtonElement>('#arrange [data-action="' + id + '"]')!;
const state: Steps = {
  order: 342,
  screen: '1366x768@1',
  async open(lab) {
    await openCuriosState(lab);
    await lab.clickOn(document.querySelector('#curios .cu-arrange')!);
    await lab.step(10);
  },
  async check(canary, lab) {
    return screenShown('homeFinishes', {
      named: 'Arrange Home', root: '#arrange', box: '#arrange .ar-tools',
      controls: '#arrange footer button, #arrange nav button', least: 5,
    }, canary, lab);
  },
  async pictures(lab) {
    await lab.clickOn(control('more'));
    await lab.step(4);
    await lab.clickOn(control('finish'));
    await lab.step(6);
    if (document.querySelector('#arrange .ar-finishes')!.classList.contains('hidden'))
      throw Error('Finishes shelf did not open');
    const shelf = await lab.screen('finish-shelf');
    await lab.clickOn(control('more'));
    await lab.step(4);
    return [shelf];
  },
  close: closeCuriosState,
  canary: caught(SCREEN_CANARY),
};
export default state;
