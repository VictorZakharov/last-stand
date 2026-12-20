// Odo's stand before a conversation, with both the close-up and its price card in view.
import { closeDecorState, DECOR_LOOK, openDecorLook, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught, type Steps } from '../uiKit';
import { shopDecor } from '../../../../src/world/shopDecor';

const STATE: Steps = {
  order: 255,
  open: openDecorLook,
  close: closeDecorState,
  check: (canary, lab) => screenShown('decorLook', DECOR_LOOK, canary, lab),
  async pictures(lab) {
    const shop = shopDecor()!;
    const views = [];
    for (const [spot, id] of [[3, 'illuminatedBook'], [2, 'anchor']] as const) {
      shop.show(spot, id);
      await lab.clickOn(document.querySelector('.dl-next')!);
      await lab.step(86);
      views.push(await lab.screen('stand-' + id));
    }
    return views;
  },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
