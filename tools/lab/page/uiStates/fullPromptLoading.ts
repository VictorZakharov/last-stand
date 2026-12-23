// `lab ui`'s `fullPromptLoading` state (`../uiKit.ts` `Steps`): the prompt back to the window over the loading screen,
// beside the engine's own (`../uiPromptLoading.ts`).
import { BADGE_CANARY, closePromptLoading, promptLoadingChecked, promptPictures } from '../uiPromptLoading';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 144,
  open: () => undefined,
  close: closePromptLoading,
  check: (canary, lab) => promptLoadingChecked(lab, canary),
  pictures: () => Promise.resolve(promptPictures()),
  canary: caught(BADGE_CANARY),
};
export default STATE;
