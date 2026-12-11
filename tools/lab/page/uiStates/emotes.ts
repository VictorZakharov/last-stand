// `lab ui`'s `emotes` state (`../uiKit.ts` `Steps`): the emotes' wheel X opens in the village (src/ui/screens/emotes/,
// #993), held as `../uiScreens.ts` holds the screens: shown, its box within the window, each of its buttons within it
// and the element at its own middle. Its canary stands the wheel a window's height down.
import { SCREEN_CANARY, screenShown, type ScreenShown } from '../uiScreens';
import { caught } from '../uiKit';
import { EMOTE, EMOTES } from '../../../../src/data/emotes';
import type { Lab } from '../lab';
import type { Steps } from '../uiKit';

/** the wheel: its box centred over the screen, its five slices round it */
const LIST: ScreenShown = {
  named: 'the emotes\' wheel', root: '#emotes', box: '#emotes .em-wheel', controls: '#emotes .em-slice', least: EMOTES.length,
};

/** frames the kit takes to follow a change of the page's, and the most the wheel may take to show */
const KIT_FRAMES = 4;
const SHOWN_FRAMES = 60;

const shown = (): boolean => !(document.querySelector(LIST.root)?.classList.contains('hidden') ?? true);

/** X tapped as a player taps it, for a frame, and let go for the next: the wheel stays open for a click. */
async function pressKey(lab: Lab): Promise<void> {
  await lab.step(1, () => ({ keys: [EMOTE.key] }));
  await lab.step(1);
}

const STATE: Steps = {
  order: 249,
  async open(lab) {
    if (!shown()) await pressKey(lab);
    await lab.until(shown, SHOWN_FRAMES, `${LIST.named} never showed`);
    await lab.step(KIT_FRAMES);
  },
  async close(lab) {
    if (shown()) await pressKey(lab);
    await lab.step(KIT_FRAMES);
  },
  check: (canary, lab) => screenShown('emotes', LIST, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
