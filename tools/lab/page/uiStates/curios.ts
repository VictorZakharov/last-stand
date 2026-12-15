// `lab ui`'s `curios` state (`../uiKit.ts` `Steps`): the curios' placement menu, in the hero's house
// (`../uiScreens.ts`).
import { closeCuriosState, CURIOS, openCuriosState, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 242,
  async open(lab) {
    await openCuriosState(lab);
    const drawing = lab.drawing;
    lab.drawing = true;
    for (let i = 0; i < 90; i++) {
      const cards = document.querySelectorAll<HTMLImageElement>('#curios .cu-pieces img');
      if (!document.querySelector('#curios .making') && [...cards].every(image => image.naturalWidth)) break;
      await lab.step(2);
      await window.__labClock.realFrame();
    }
    lab.drawing = drawing;
    const images = [...document.querySelectorAll<HTMLImageElement>('.cu-pieces img')];
    if (!images.length || images.some(img => !img.getAttribute('src'))) throw new Error('Missing owned curio portrait');
    await Promise.all(images.map(img => img.decode()));
    await lab.step(4);
  },
  close: closeCuriosState,
  check: (canary, lab) => screenShown('curios', CURIOS, canary, lab),
  async pictures(lab) {
    await closeCuriosState(lab);
    await openCuriosState(lab, true);
    await lab.step(6);
    return [await lab.screen('curios-empty')];
  },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
