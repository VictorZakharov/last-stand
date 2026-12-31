// A desktop pick should show the current hero, never move the menu or
// persist on another page. Read the matted picture the engine displays.
import { G } from '../../../../src/state';
import { chooseColour } from '../../../../src/net/session';
import { drawnFor } from '../../../../src/ui/kit/press';
import { finishMotion } from '../../../../src/ui/kit/motion';
import { pauseTab } from '../../../../src/ui/menus';
import { uiScales } from '../../../../src/ui/scale';
import { boxOf, realWait, type Lab } from '../lab';
import { closePause, openPause } from '../uiPause';
import { caught, type Steps } from '../uiKit';

const hidden = { name: 'preview missing', what: 'a colour preview with no visible picture' };
const menu = () => document.querySelector<HTMLElement>('#pause')!;
/** Find the rendered hero in the dye menu preview. */
export const preview = () => drawnFor(menu())?.parent?.inside.find(p => p.said.startsWith('pause-colour-'));
// Unlike a synchronous kit layout, the portrait needs a GPU readback
// and a task on the matte worker before a picture can be put on screen.
export async function waitForPicture(lab: Lab, colour: string): Promise<void> {
  for (let frame = 0; frame < 180; frame++) {
    await lab.step(1);
    if (preview()?.said.endsWith(colour)) return;
    await realWait(6);
  }
  throw Error('preview missing after choosing ' + colour + ', worn ' + G.player.colour);
}
const STATE: Steps = {
  order: 412,
  inRun: true,
  open: () => openPause('settings', false),
  close: closePause,
  async check(canary, lab) {
    const box = boxOf(menu().querySelector('.pause-box')!);
    if (box.left / uiScales.ui < 150 || document.body.classList.contains('touch')) {
      return { lines: ['  no desktop margin for the preview'], problems: [] };
    }
    const colour = G.player.colour;
    const problems: string[] = [];
    const swatch = (id: string) => menu().querySelector<HTMLButtonElement>('[data-colour="' + id + '"]')!;
    try {
      await lab.clickOn(swatch('purple'));
      await waitForPicture(lab, 'purple');
      await lab.step(3);
      const panel = preview()!;
      const rect = panel.rect()!;
      if (canary) panel.show(false);
      if (!panel.seen || !panel.said.endsWith('purple')) problems.push(hidden.name);
      if (rect.x < 0 || rect.x + rect.w > box.left) problems.push('preview outside the left margin');
      if (panel.opacity !== 1) problems.push('dim preview');
      if (!canary) {
        const front = panel.said;
        const a = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
        const b = { ...a, x: a.x + rect.w * .48 };
        await lab.mouseTo(a);
        await lab.step(3);
        if (!panel.inside.some(p => p.seen)) problems.push('rotation hint missing');
        await lab.mouseDown(a);
        await lab.mouseTo(b);
        await lab.mouseUp(b);
        for (let i = 0; i < 100 && panel.said === front; i++) {
          await lab.step(1);
          await realWait(6);
        }
        if (panel.said === front) problems.push('preview did not rotate');
      }
      await lab.clickOn(swatch('blue'));
      await waitForPicture(lab, 'blue');
      await lab.reduceMotion(false);
      pauseTab('performance');
      await lab.step(8);
      const fading = preview()?.opacity ?? 0;
      if (!(fading > 0 && fading < 1)) problems.push('preview failed to fade on tab switch');
      await lab.step(22);
      if (preview()) problems.push('preview remained on Performance');
      return { lines: ['  preview beside Settings, opacity on tab change ' + fading], problems };
    } finally {
      await lab.reduceMotion(true);
      pauseTab('settings');
      chooseColour(colour);
    }
  },
  async pictures(lab) {
    await lab.step(4);
    const box = boxOf(menu().querySelector('.pause-box')!);
    if (box.left / uiScales.ui < 150 || document.body.classList.contains('touch')) return [];
    const colour = G.player.colour;
    try {
      await lab.clickOn(menu().querySelector('[data-colour="purple"]')!);
      await waitForPicture(lab, 'purple');
      await lab.step(4);
      const rect = preview()!.rect()!;
      const middle = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
      await lab.mouseTo(middle);
      await lab.step(3);
      const picture = await lab.screenNow('pause-colour');
      const side = { x: middle.x - rect.w / 2, y: middle.y };
      const front = preview()!.said;
      await lab.mouseDown(middle);
      await lab.mouseTo(side);
      await lab.mouseUp(side);
      for (let i = 0; i < 90 && preview()?.said === front; i++) {
        await lab.step(1);
        await realWait(6);
      }
      if (preview()?.said === front) throw Error('colour preview did not turn');
      await lab.step(3);
      const turned = await lab.screenNow('pause-turned');
      const wheel = menu().querySelector<HTMLElement>('.cc-wheel-open')!;
      await lab.clickOn(wheel);
      await lab.step(6);
      const open = await lab.screenNow('pause-wheel');
      await lab.clickOn(wheel);
      finishMotion();
      await lab.step(3);
      if (preview()) throw Error('preview remained after its timeout');
      return [picture, turned, open];
    } finally {
      chooseColour(colour);
    }
  },
  canary: caught(hidden),
};
export default STATE;
