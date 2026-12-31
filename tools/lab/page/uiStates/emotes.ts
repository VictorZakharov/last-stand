// `lab ui`'s `emotes` state (`../uiKit.ts` `Steps`): the emotes' wheel X opens in the village (src/ui/screens/emotes/,
// #993), held as `../uiScreens.ts` holds the screens: shown, its box within the window, each of its buttons within it
// and the element at its own middle. Its canary stands the wheel a window's height down.
import { SCREEN_CANARY, screenShown, type ScreenShown } from '../uiScreens';
import { caught } from '../uiKit';
import { EMOTE, EMOTES } from '../../../../src/data/emotes';
import { boxOf, type Lab } from '../lab';
import { G } from '../../../../src/state';
import { Vec3 } from '../sceneApi';
import { emotePlaying, stopEmote } from '../../../../src/game/emotes';
import type { Steps } from '../uiKit';

/** the wheel: its box centred over the screen, its five slices round it */
const LIST: ScreenShown = {
  named: "the emotes' wheel",
  root: '#emotes',
  box: '#emotes .em-wheel',
  controls: '#emotes .em-slice',
  least: EMOTES.length,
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

/** Aim at the actual controls from an off-centre start. Release over Dance, then return to
 *  the hub on the very frame X goes up. The old wheel reused the last frame's selection. */
async function checkAim(lab: Lab, canary: boolean) {
  const found = await screenShown('emotes', LIST, canary, lab);
  if (canary || found.problems.length) return found;
  const buttons = [...document.querySelectorAll<HTMLElement>(LIST.controls)];
  const at = (x: number, y: number) =>
    new Vec3((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight, 0.5).unproject(G.camera);
  const point = (button: HTMLElement) => {
    const b = boxOf(button);
    return at(b.left + b.width / 2, b.top + b.height / 2);
  };
  const dance = buttons.find((el) => el.dataset.emote === 'dance')!;
  await pressKey(lab);
  const hold = (aim: Vec3, frames = 1) => lab.step(frames, () => ({ keys: [EMOTE.key], aim }));
  await hold(at(1, 1), 22);
  for (const button of buttons) {
    await hold(point(button));
    if (
      !button.classList.contains('pick') ||
      document.querySelector('.em-hub-name')?.textContent !== emoteName(button)
    ) {
      found.problems.push(`emotes: hover missed ${button.dataset.emote}`);
    }
  }
  await lab.step(1, () => ({ aim: point(dance) }));
  if (shown() || emotePlaying() !== 'dance') found.problems.push('emotes: release over Dance did not play Dance');
  stopEmote();
  await hold(at(1, 1), 24);
  await hold(point(dance));
  await lab.step(1, () => ({ aim: at(innerWidth / 2, innerHeight / 2) }));
  if (shown() || emotePlaying()) found.problems.push('emotes: releasing X in the hub did not cancel');
  if (!found.problems.length) found.lines.push('  five hover targets, Dance on release and hub cancellation passed');
  await pressKey(lab);
  await lab.step(KIT_FRAMES);
  return found;
}

const emoteName = (button: HTMLElement) => EMOTES[Number(button.dataset.i)].name;

const previous = new Vec3();
const STATE: Steps = {
  order: 254,
  async open(lab) {
    if (!shown()) await pressKey(lab);
    await lab.until(shown, SHOWN_FRAMES, `${LIST.named} never showed`);
    await lab.step(KIT_FRAMES);
    previous.copy(lab.aim);
    const b = boxOf(document.querySelector('[data-emote="dance"]')!);
    lab.aim
      .set((b.left * 2 + b.width) / innerWidth - 1, 1 - (b.top * 2 + b.height) / innerHeight, 0.5)
      .unproject(G.camera);
    await lab.step(KIT_FRAMES);
  },
  async close(lab) {
    lab.aim.copy(previous);
    if (shown()) await pressKey(lab);
    await lab.step(KIT_FRAMES);
  },
  check: (canary, lab) => checkAim(lab, canary),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
