// Odo's stand before a conversation, with both the close-up and its price card in view.
import { closeDecorState, DECOR_LOOK, openDecorLook, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught, type Steps } from '../uiKit';
import { shopDecor } from '../../../../src/world/shopDecor';
import { DECOR, SHOP_SPOT_DEFS } from '../../../../src/data/decor';
import { shot } from '../decorShots';
import { Vec3 } from '../sceneApi';

const STATE: Steps = {
  order: 255,
  open: openDecorLook,
  close: closeDecorState,
  check: (canary, lab) => screenShown('decorLook', DECOR_LOOK, canary, lab),
  async pictures(lab) {
    const shop = shopDecor()!;
    const views = [];
    // Next from the snuff box, in the same order as the four stands around the room.
    for (const [spot, id] of [[3, 'illuminatedBook'], [2, 'anchor'], [0, 'windmill'], [1, 'fan']] as const) {
      shop.show(spot, id);
      await lab.clickOn(document.querySelector('.dl-next')!);
      await lab.step(86);
      if (document.querySelector('#dl-name')?.textContent !== DECOR[id].name) {
        throw new Error('Expected to inspect ' + id + ' on stand ' + spot);
      }
      views.push(await lab.screen('stand-' + id));
      // Keep the model comparison independent of the game's inspection camera and the piece's bounds.
      if (id === 'anchor' || id === 'illuminatedBook') {
        const holder = shop.holderAt(spot), scale = SHOP_SPOT_DEFS[spot].scale ?? 1;
        const at = holder.getWorldPosition(new Vec3());
        at.y += (id === 'anchor' ? .13 : .10) * scale;
        const from = new Vec3(.18, .29, 1).transformDirection(holder.matrixWorld);
        views.push(shot(lab, 'model-' + id, [], { detail: { at, from, distance: .56 * scale, fov: 34 } }));
      }
    }
    return views;
  },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
