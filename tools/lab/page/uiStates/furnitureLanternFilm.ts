// Release and recall at 20 fps, separately from the bird film to bound capture memory.
import { everyFrame, furnitureState, inHome, pieceHidden } from '../furniture/uiFurnitureKit';
import { lantern } from './furnitureFlight';
import type { Steps } from '../uiKit';
const STATE: Steps = furnitureState({
  order: 221,
  screen: '896x504@1',
  run: lab =>
    inHome(lab, async () => {
      const dismiss = everyFrame(lab, () =>
        document.querySelector<HTMLButtonElement>('#perf-ask.asking .pa-later')?.click()
      );
      try {
        await lantern(lab, true);
      } finally {
        dismiss();
      }
    }),
  canary: pieceHidden('missing fireflies', 'lantern'),
});
export default STATE;
