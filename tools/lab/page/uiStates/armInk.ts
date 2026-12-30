// `lab ui`'s `armInk` state (`../uiKit.ts` `Steps`): the runes on his bare forearms shown whole through his eyes
// (`../armInk.ts`).
import { ARM_INK_CANARY, armInkFound, armInkPictures, closeArmInk, openArmInk } from '../armInk';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 155,
  open: openArmInk,
  close: closeArmInk,
  check: armInkFound,
  pictures: armInkPictures,
  canary: caught(ARM_INK_CANARY),
};
export default STATE;
